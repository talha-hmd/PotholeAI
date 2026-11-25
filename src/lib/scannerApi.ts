export interface Detection {
  class_id: number;
  class_name: string;
  confidence: number;
  bbox: [number, number, number, number];
}

export interface DetectionResult {
  width: number;
  height: number;
  count: number;
  detections: Detection[];
}

export interface VideoFrameResult {
  timestamp: number;
  detections: Detection[];
}

export interface VideoDetectionResult {
  width: number;
  height: number;
  duration: number;
  frame_interval: number;
  frames: VideoFrameResult[];
}

export interface VideoProgress {
  processed: number;
  total: number;
  frame_interval: number;
}

export type VideoSampling = 'auto' | number;

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');

async function upload(
  file: File,
  confidence: number,
  signal: AbortSignal,
  frameSkip?: VideoSampling
): Promise<Response> {
  if (!apiBaseUrl) {
    throw new Error('Scanner API is not configured. Set VITE_API_BASE_URL.');
  }

  const body = new FormData();
  body.append('file', file);
  body.append('confidence', String(confidence));
  const path = frameSkip === undefined ? '/api/detect' : '/api/detect-video';
  if (frameSkip !== undefined) body.append('frame_skip', String(frameSkip));

  const response = await fetch(`${apiBaseUrl}${path}`, { method: 'POST', body, signal })
    .catch((error: unknown) => {
      if (signal.aborted) throw error;
      throw new Error('Could not reach the scanner API. Check the connection and try again.');
    });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (typeof data?.detail === 'string') throw new Error(data.detail);
    if (response.status === 413) {
      throw new Error(frameSkip === undefined
        ? 'Upload a smaller image (up to 10 MiB and 20 megapixels).'
        : 'Upload a smaller video (up to 25 MiB).');
    }
    throw new Error(`The scanner API could not scan this file (HTTP ${response.status}).`);
  }
  return response;
}

function hasDimensions(data: { width?: number; height?: number }) {
  return Number.isSafeInteger(data.width) && (data.width ?? 0) > 0 &&
    Number.isSafeInteger(data.height) && (data.height ?? 0) > 0;
}

function validDetections(detections: unknown): detections is Detection[] {
  return Array.isArray(detections) && detections.every((detection) =>
    detection && typeof detection.class_name === 'string' &&
    Number.isInteger(detection.class_id) && Number.isFinite(detection.confidence) &&
    Array.isArray(detection.bbox) && detection.bbox.length === 4 &&
    detection.bbox.every(Number.isFinite)
  );
}

export async function detectImage(
  file: File,
  confidence: number,
  signal: AbortSignal
): Promise<DetectionResult> {
  const response = await upload(file, confidence, signal);
  const data = await response.json().catch(() => null) as DetectionResult | null;
  if (!data || !hasDimensions(data) || !validDetections(data.detections) ||
      data.count !== data.detections.length) {
    throw new Error('The scanner API returned an invalid result.');
  }
  return data;
}

export async function detectVideo(
  file: File,
  confidence: number,
  frameSkip: VideoSampling,
  signal: AbortSignal,
  onProgress: (progress: VideoProgress) => void
): Promise<VideoDetectionResult> {
  const response = await upload(file, confidence, signal, frameSkip);
  if (!response.body || !response.headers.get('content-type')?.startsWith('application/x-ndjson')) {
    throw new Error('The scanner API returned an invalid video response.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (pending + decoder.decode(value, { stream: true })).split('\n');
      pending = lines.pop() ?? '';
      for (const line of lines) {
        const event = JSON.parse(line) as
          | ({ type: 'progress' } & VideoProgress)
          | { type: 'result'; result: VideoDetectionResult }
          | { type: 'error'; message: string };
        if (event.type === 'progress') {
          if (!Number.isSafeInteger(event.processed) || !Number.isSafeInteger(event.total) ||
              event.total < 1 || event.processed < 0 || event.processed > event.total ||
              !Number.isSafeInteger(event.frame_interval) || event.frame_interval < 1) {
            throw new Error('The scanner API returned invalid video progress.');
          }
          onProgress({ processed: event.processed, total: event.total, frame_interval: event.frame_interval });
        } else if (event.type === 'error') {
          throw new Error(event.message);
        } else if (event.type === 'result') {
          const data = event.result;
          if (!data || !hasDimensions(data) || !Number.isFinite(data.duration) || data.duration <= 0 ||
              !Number.isSafeInteger(data.frame_interval) || data.frame_interval < 1 ||
              !Array.isArray(data.frames) || data.frames.length === 0 ||
              !data.frames.every((frame, index) =>
                frame && Number.isFinite(frame.timestamp) && frame.timestamp >= 0 &&
                frame.timestamp <= data.duration && (index === 0 || frame.timestamp > data.frames[index - 1].timestamp) &&
                validDetections(frame.detections)
              )) {
            throw new Error('The scanner API returned an invalid video result.');
          }
          return data;
        }
      }
    }
    throw new Error('The video scan ended before the results arrived. Try again.');
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
