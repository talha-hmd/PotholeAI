import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  Upload,
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Download,
  Film,
  Check,
  ImagePlus,
  SlidersHorizontal,
  ArrowLeft,
} from 'lucide-react';
import { OriginButton } from '@/components/ui/origin-button';
import { ShimmerButton } from '@/components/ui/shimmer-button';
import { SpinningCircle } from '@/components/ui/spinning-circle';
import { GlyphBackground } from '@/components/ui/backgrounds-glyph';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { TaskSteps, type TaskStep } from '@/components/ui/task-steps';
import { useImageUpload } from '@/components/hooks/use-image-upload';
import { useSliderWithInput } from '@/components/hooks/use-slider-with-input';
import { cn } from '@/lib/utils';
import {
  detectImage, detectVideo, videoExportUrl,
  type Detection, type DetectionResult, type VideoDetectionResult, type VideoProgress,
  type VideoSampling,
} from '@/lib/scannerApi';

interface ScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type CompletedScan = { status: 'scanned'; confidence: number } & (
  | { kind: 'image'; result: DetectionResult }
  | { kind: 'video'; result: VideoDetectionResult; sampling: VideoSampling }
);

type ScanState =
  | { status: 'pending' }
  | { status: 'scanning'; progress?: VideoProgress; sampling?: VideoSampling }
  | CompletedScan
  | { status: 'error'; message: string };

function matchesSettings(scan: CompletedScan, confidence: number, sampling: VideoSampling) {
  return scan.confidence === confidence && (scan.kind === 'image' || scan.sampling === sampling);
}

interface QueuedMediaItem {
  id: string;
  file: File;
  url: string;
  type: 'image' | 'video';
  samplingMode?: 'auto' | 'manual';
  scan: ScanState;
}

const VIDEO_EXTENSION = /\.(avi|m4v|mov|mp4|webm)$/i;
const IMAGE_EXTENSION = /\.(jpe?g|png|webp)$/i;
const formatConfidence = (value: number) => `${(value * 100).toFixed(1)}%`;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(2)}KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)}MB`;
}

function DetectionOverlay({ result, comparison = false, contain = false, displayAspect }: {
  result: { width: number; height: number; detections: Detection[] };
  comparison?: boolean;
  contain?: boolean;
  displayAspect?: number;
}) {
  const { width, height, detections } = result;
  const aspect = displayAspect ?? width / height;
  const fit = contain ? 'min' : 'max';

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ containerType: 'size' }}>
      {/* Match the centered image or video content inside the preview. */}
      <div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: `${fit}(100cqw, calc(100cqh * ${aspect}))`,
          height: `${fit}(100cqh, calc(100cqw / ${aspect}))`,
        }}
      >
        {detections.map(({ bbox: [x1, y1, x2, y2], class_name, confidence, track_id }, index) => (
          <div
            key={track_id == null ? `box-${index}` : `track-${track_id}`}
            className={cn(
              'absolute border-2 border-[#ef4444] rounded-[6px] pointer-events-none',
              comparison ? 'bg-[#ef4444]/18' : 'bg-[#ef4444]/15'
            )}
            style={{
              left: `${(x1 / width) * 100}%`,
              top: `${(y1 / height) * 100}%`,
              width: `${((x2 - x1) / width) * 100}%`,
              height: `${((y2 - y1) / height) * 100}%`,
            }}
          >
            <span
              className="absolute -top-5 left-0 bg-[#ef4444] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-t whitespace-nowrap"
              style={{ fontFamily: 'var(--font-geist-mono)' }}
            >
              {class_name} {contain ? `${Math.round(confidence * 100)}%` : formatConfidence(confidence)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function VideoPreview({ url, result }: { url: string; result?: VideoDetectionResult }) {
  const playerRef = useRef<HTMLVideoElement>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [displayAspect, setDisplayAspect] = useState<number>();
  const [playbackError, setPlaybackError] = useState(false);
  const syncAspect = (event: React.SyntheticEvent<HTMLVideoElement>) => {
    const { videoWidth, videoHeight } = event.currentTarget;
    if (videoWidth && videoHeight) setDisplayAspect(videoWidth / videoHeight);
  };

  const updateFrame = useCallback((time: number) => {
    const frames = result?.frames ?? [];
    const next = frames.findIndex((sample) => sample.timestamp > time + 0.000001);
    const left = frames[(next < 0 ? frames.length : next) - 1];
    const right = frames[next];
    if (!left) {
      setDetections([]);
      return;
    }
    const previous = left.overlay ?? left.detections;
    const elapsed = time - left.timestamp;
    if (elapsed < 0.00001) {
      setDetections(previous);
      return;
    }
    const gap = right ? right.timestamp - left.timestamp : Infinity;
    const following = gap <= 0.50 ? (right.overlay ?? right.detections) : [];
    const matches = new Map(following.map((box) => [box.track_id, box.bbox]));
    setDetections(previous.flatMap((box) => {
      const endpoint = box.track_id == null ? undefined : matches.get(box.track_id);
      if (!endpoint) return elapsed < (box.hold_seconds ?? 0.08) ? [box] : [];
      const blend = (value: number, index: number) => value + (endpoint[index] - value) * elapsed / gap;
      const [x1, y1, x2, y2] = box.bbox;
      return [{ ...box, bbox: [blend(x1, 0), blend(y1, 1), blend(x2, 2), blend(y2, 3)] }];
    }));
  }, [result]);

  useEffect(() => {
    const video = playerRef.current;
    if (!video) return;
    updateFrame(video.currentTime);
    if (!result || !video.requestVideoFrameCallback) return;

    let callback: number;
    const syncFrame: VideoFrameRequestCallback = (_, metadata) => {
      updateFrame(metadata.mediaTime);
      callback = video.requestVideoFrameCallback(syncFrame);
    };
    callback = video.requestVideoFrameCallback(syncFrame);
    return () => video.cancelVideoFrameCallback(callback);
  }, [result, updateFrame]);

  return (
    <>
      <video
        ref={playerRef}
        src={url}
        controls
        autoPlay
        playsInline
        loop
        muted
        onLoadedMetadata={syncAspect}
        onResize={syncAspect}
        onSeeked={(event) => updateFrame(event.currentTarget.currentTime)}
        onTimeUpdate={(event) => {
          if (!event.currentTarget.requestVideoFrameCallback) updateFrame(event.currentTarget.currentTime);
        }}
        onError={() => setPlaybackError(true)}
        className="w-full h-full object-contain bg-black"
      />
      {result && detections.length > 0 && !playbackError && (
        <DetectionOverlay result={{ width: result.width, height: result.height, detections }}
          contain displayAspect={displayAspect} />
      )}
      {playbackError && (
        <div role="status" className="absolute bottom-12 left-3 right-3 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-black text-center text-[11px] font-semibold shadow-xs pointer-events-none">
          This browser could not play this video.
        </div>
      )}
    </>
  );
}

export const ScannerModal: React.FC<ScannerModalProps> = ({ isOpen, onClose }) => {
  const [mode, setMode] = useState<'camera' | 'upload'>('upload');
  const [mobileView, setMobileView] = useState<'scanner' | 'details'>('scanner');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [queue, setQueue] = useState<QueuedMediaItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Before/After comparison state (for images only)
  const [beforeAfterEnabled, setBeforeAfterEnabled] = useState<boolean>(false);
  const [sliderPos, setSliderPos] = useState<number>(50);
  const [isDraggingSlider, setIsDraggingSlider] = useState<boolean>(false);
  const [isHandleHovered, setIsHandleHovered] = useState<boolean>(false);

  // Side Panel Accordions State — ALL HIDDEN INITIALLY; Results opens automatically when scan runs
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [resultsOpen, setResultsOpen] = useState<boolean>(false);
  const [summaryOpen, setSummaryOpen] = useState<boolean>(false);

  // 21st.dev Slider + useSliderWithInput for Confidence Threshold & Frame Skip
  const confidenceControl = useSliderWithInput({
    minValue: 0.1,
    maxValue: 0.95,
    initialValue: [0.45],
    defaultValue: [0.45],
  });
  const frameSkipControl = useSliderWithInput({
    minValue: 0,
    maxValue: 10,
    initialValue: [1],
    defaultValue: [1],
  });

  const confidenceThreshold = confidenceControl.sliderValue[0] ?? 0.45;
  const frameSkip = frameSkipControl.sliderValue[0] ?? 1;

  // Summary Card Carousel Index
  const [summaryIndex, setSummaryIndex] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const currentScanRef = useRef<{ id: string; controller: AbortController } | null>(null);
  const previewUrlsRef = useRef(new Set<string>());
  const comparisonContainerRef = useRef<HTMLDivElement>(null);

  const updateScan = useCallback((id: string, scan: ScanState) => {
    setQueue((items) => items.map((item) => item.id === id ? { ...item, scan } : item));
  }, []);

  const cancelScan = useCallback(() => {
    const request = currentScanRef.current;
    if (!request) return;
    currentScanRef.current = null;
    request.controller.abort();
    updateScan(request.id, { status: 'pending' });
  }, [updateScan]);

  const scanItem = useCallback(async (item: QueuedMediaItem) => {
    if (currentScanRef.current?.id === item.id) return;
    cancelScan();
    setResultsOpen(true);
    const controller = new AbortController();
    const request = { id: item.id, controller };
    currentScanRef.current = request;
    updateScan(item.id, { status: 'scanning' });

    // Allow the deployment proxy's 90 s upload window, the worker's 120 s
    // processing window, and 15 s for request staging and delivery.
    const timeout = window.setTimeout(() => controller.abort(), item.type === 'video' ? 225_000 : 60_000);
    try {
      let scan: CompletedScan;
      if (item.type === 'video') {
        const sampling = item.samplingMode === 'manual' ? frameSkip : 'auto';
        const result = await detectVideo(item.file, confidenceThreshold, sampling, controller.signal, (progress) => {
          if (currentScanRef.current === request) updateScan(item.id, { status: 'scanning', progress, sampling });
        });
        scan = { status: 'scanned', kind: 'video', result, confidence: confidenceThreshold, sampling };
      } else {
        const result = await detectImage(item.file, confidenceThreshold, controller.signal);
        scan = { status: 'scanned', kind: 'image', result, confidence: confidenceThreshold };
      }
      if (currentScanRef.current === request) {
        controller.signal.throwIfAborted();
        updateScan(item.id, scan);
      }
    } catch (error) {
      if (currentScanRef.current === request) {
        const message = controller.signal.aborted
          ? 'The scan timed out. Try again.'
          : error instanceof Error ? error.message : 'The file could not be scanned.';
        updateScan(item.id, { status: 'error', message });
      }
    } finally {
      window.clearTimeout(timeout);
      if (currentScanRef.current === request) currentScanRef.current = null;
    }
  }, [cancelScan, confidenceThreshold, frameSkip, updateScan]);

  const selectItem = useCallback((item: QueuedMediaItem) => {
    setActiveId(item.id);
    setSliderPos(50);
    const sampling = item.samplingMode === 'manual' ? frameSkip : 'auto';
    if (item.scan.status === 'scanned' && matchesSettings(item.scan, confidenceThreshold, sampling)) {
      cancelScan();
    } else {
      void scanItem(item);
    }
  }, [cancelScan, confidenceThreshold, frameSkip, scanItem]);

  const addFilesToQueue = useCallback((files: File[]) => {
    const media = files.filter((file) => /^(image|video)\//.test(file.type)
      || (!file.type && (IMAGE_EXTENSION.test(file.name) || VIDEO_EXTENSION.test(file.name))));
    setUploadError(media.length ? null : 'Choose a JPEG, PNG, WebP, MP4, or WebM file.');
    if (!media.length) return;

    const addedItems = media.map((file): QueuedMediaItem => {
      const type = file.type.startsWith('video/') || (!file.type && VIDEO_EXTENSION.test(file.name))
        ? 'video'
        : 'image';
      const url = URL.createObjectURL(file);
      previewUrlsRef.current.add(url);
      return { id: url, file, url, type, scan: { status: 'pending' } };
    });

    setQueue((items) => [...items, ...addedItems]);
    setMode('upload');
    selectItem(addedItems[0]);
  }, [selectItem]);

  const { fileInputRef, handleThumbnailClick, handleFileChange } = useImageUpload({
    onFilesUpload: addFilesToQueue,
    createPreview: false,
  });

  const closeScanner = useCallback(() => {
    cancelScan();
    onClose();
  }, [cancelScan, onClose]);

  useEffect(() => {
    if (!isOpen) {
      cancelScan();
      setMobileView('scanner');
    }
  }, [isOpen, cancelScan]);

  useEffect(() => {
    const video = videoRef.current;
    if (!isOpen || mode !== 'camera' || mobileView !== 'scanner' || !video) return;

    setCameraActive(false);
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera is not available in this browser. Switch to Upload.');
      return;
    }

    let cancelled = false;
    navigator.mediaDevices.getUserMedia({
      video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    }).then((stream) => {
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      video.srcObject = stream;
    }).catch(() => {
      if (!cancelled) {
        setCameraError(
          'Camera access is turned off or no camera was found. You can upload road photos or videos instead.'
        );
      }
    });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      video.srcObject = null;
    };
  }, [isOpen, mode, mobileView, facingMode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeScanner();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeScanner]);

  useEffect(() => {
    const previewUrls = previewUrlsRef.current;
    return () => {
      const request = currentScanRef.current;
      currentScanRef.current = null;
      request?.controller.abort();
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.clear();
    };
  }, []);

  const updateSliderFromClientX = useCallback((clientX: number) => {
    const container = comparisonContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const rawPercent = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(4, Math.min(96, rawPercent)));
  }, []);

  useEffect(() => {
    if (!isDraggingSlider) return;
    const handlePointerMove = (e: PointerEvent) => {
      updateSliderFromClientX(e.clientX);
    };
    const handlePointerUp = () => {
      setIsDraggingSlider(false);
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDraggingSlider, updateSliderFromClientX]);

  const activeIndex = queue.findIndex((item) => item.id === activeId);
  const activeItem = queue[activeIndex];
  const activeScan = activeItem?.scan;
  const completedScan = activeScan?.status === 'scanned' ? activeScan : null;
  const canUseBeforeAfter = mode === 'upload' && activeItem?.type === 'image';
  const isBeforeAfterActive = canUseBeforeAfter && beforeAfterEnabled;
  const showBeforeAfterView = isBeforeAfterActive && completedScan !== null;

  const handleSelectIndex = (idx: number) => {
    if (queue[idx]) selectItem(queue[idx]);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video?.videoWidth || !video.videoHeight || !stream) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (streamRef.current !== stream) return;
      if (!blob) {
        setCameraActive(false);
        setCameraError('The photo could not be captured. Choose a file instead.');
        return;
      }
      addFilesToQueue([new File([blob], `camera-shot-${queue.length + 1}.jpg`, { type: 'image/jpeg' })]);
    }, 'image/jpeg', 0.92);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFilesToQueue(Array.from(e.dataTransfer.files));
    }
  };

  const handleRemoveItem = (item: QueuedMediaItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentScanRef.current?.id === item.id) cancelScan();
    URL.revokeObjectURL(item.url);
    previewUrlsRef.current.delete(item.url);
    setQueue((items) => items.filter(({ id }) => id !== item.id));
    if (item.id === activeId) {
      const nextItem = queue[activeIndex + 1] ?? queue[activeIndex - 1];
      if (nextItem && mode === 'upload') selectItem(nextItem);
      else setActiveId(nextItem?.id ?? null);
    }
  };

  const handleRemoveAll = () => {
    cancelScan();
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
    setQueue([]);
    setActiveId(null);
    setUploadError(null);
    setBeforeAfterEnabled(false);
  };

  const handleDownloadResult = (item: QueuedMediaItem) => {
    if (item.scan.status !== 'scanned') return;
    const scan = item.scan;
    const dimensions = `${scan.result.width} × ${scan.result.height}`;
    const formatDetection = ({ class_name, confidence, bbox }: Detection) =>
      `${class_name} ${formatConfidence(confidence)} [${bbox.map((value) => value.toFixed(2)).join(', ')}]`;
    const details: string[] = [];
    if (scan.kind === 'video') {
      const stats = scan.result.stats;
      details.push(
        `Video Dimensions:     ${dimensions}`,
        `Duration:              ${scan.result.duration.toFixed(3)} seconds`,
        `Frame Sampling:        ${scan.sampling === 'auto' ? 'Auto' : 'Manual'}`,
        `Frame Interval:        ${scan.result.frame_interval}${scan.sampling === 'auto' ? ' (includes the final frame)' : ''}`,
        `Frame Skip:            ${scan.result.frame_interval - 1}`,
        `Estimated Potholes Tracked: ${stats.tracked_potholes}`,
        `Frames Checked:       ${stats.frames_checked}`,
        `Frames With Damage:   ${stats.frames_with_damage} (${stats.damage_frame_percent}%)`,
        `Worst Frame Count:    ${stats.worst_frame_count}`,
        `Average Certainty:    ${stats.average_certainty === null ? '—' : `${stats.average_certainty}%`}`,
        '----------------------------------------------------',
        'PER-FRAME DETECTIONS (x1, y1, x2, y2 in original video pixels)',
        ...scan.result.frames.flatMap(({ timestamp, detections }) => [
          `${timestamp.toFixed(3)}s — ${detections.length} detections`,
          ...detections.map(formatDetection),
        ]),
      );
    } else {
      details.push(
        `Image Dimensions:     ${dimensions}`,
        `Detected Potholes:    ${scan.result.count}`,
        `Possible Duplicate Boxes: ${scan.result.stats.possible_duplicates}`,
        `Average Certainty:    ${scan.result.stats.average_certainty === null ? '—' : `${scan.result.stats.average_certainty}%`}`,
        `Image Area Covered by Boxes: ${scan.result.stats.damage_area_percent}%`,
        '----------------------------------------------------',
        'DETECTIONS (x1, y1, x2, y2 in original image pixels)',
        ...scan.result.detections.map(formatDetection),
        ...(scan.result.count === 0 ? ['No potholes detected.'] : []),
      );
    }
    const reportLines = [
      '====================================================',
      'POTHOLEAI ROAD INSPECTION & ANALYTICS REPORT',
      '====================================================',
      `Timestamp:            ${new Date().toISOString()}`,
      `File Name:            ${item.file.name}`,
      `Media Type:           ${scan.kind.toUpperCase()}`,
      `File Size:            ${formatFileSize(item.file.size)}`,
      `Confidence Threshold: ${scan.confidence.toFixed(2)}`,
      ...details,
      '====================================================',
    ].join('\n');

    const url = URL.createObjectURL(new Blob([reportLines], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    const baseName = item.file.name.replace(/\.[^/.]+$/, '');
    link.href = url;
    link.download = `potholeai-results-${baseName}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const hasNext = activeIndex >= 0 && activeIndex < queue.length - 1;
  const hasPrev = activeIndex > 0;
  const handleActive = isHandleHovered || isDraggingSlider;
  const result = completedScan?.kind === 'image' ? completedScan.result : undefined;
  const videoScan = completedScan?.kind === 'video' ? completedScan : undefined;
  const isVideo = activeItem?.type === 'video';
  const samplingMode = activeItem?.samplingMode ?? 'auto';
  const sampling = samplingMode === 'manual' ? frameSkip : 'auto';
  const stats = videoScan?.result.stats;
  const certainty = (value: number | null) => value === null ? '—' : `${value}%`;
  const progress = activeScan?.status === 'scanning' ? activeScan.progress : undefined;
  const autoPlan = activeScan?.status === 'scanning' && activeScan.sampling === 'auto' ? progress
    : videoScan?.sampling === 'auto' ? { frame_interval: videoScan.result.frame_interval, total: videoScan.result.frames.length }
    : undefined;
  const videoProgress = progress?.exporting ? 'Preparing annotated video…'
    : progress?.processed ? `${progress.processed} / ${progress.total} sampled frames` : 'Preparing video…';
  const taskStepsList: TaskStep[] = isVideo ? [
    { id: 'scan', label: 'Scan video', description: 'The scanner checks selected frames and tries to follow the same pothole between them.' },
    { id: 'detections', label: 'Estimated potholes', meta: stats?.tracked_potholes.toString(),
      description: 'An estimate based on track IDs. A pothole that disappears and reappears can get a new ID.' },
    { id: 'damage', label: 'Frames with damage', meta: stats ? `${stats.frames_with_damage} / ${stats.frames_checked} (${stats.damage_frame_percent}%)` : undefined,
      description: 'How many checked frames contained at least one detected pothole.' },
    { id: 'maximum', label: 'Worst frame count', meta: stats?.worst_frame_count.toString(),
      description: 'The most pothole boxes the scanner found in any one checked frame.' },
    { id: 'certainty', label: 'Average certainty', meta: stats ? certainty(stats.average_certainty) : undefined,
      description: 'The average confidence score across all detections in the checked frames.' },
    { id: 'frames', label: 'Frames checked', meta: stats?.frames_checked.toString(),
      description: 'The number of frames the model analyzed. Playback can show estimated positions between those frames.' },
  ] : [
    { id: 'scan', label: 'Scan image', description: 'The scanner checks this image for potholes at your chosen confidence threshold.' },
    { id: 'detections', label: 'Potholes detected', meta: result?.count.toString(),
      description: 'The number of boxes the model returned. Each box marks a possible pothole.' },
    { id: 'duplicates', label: 'Possible duplicate boxes', meta: result?.stats.possible_duplicates.toString(),
      description: 'Counts boxes that overlap heavily or sit almost entirely inside another box. Review them to see if they mark the same pothole.' },
    { id: 'certainty', label: 'Average certainty', meta: result ? certainty(result.stats.average_certainty) : undefined,
      description: 'The average model confidence across the boxes found in this image. It can be blank when there are no detections.' },
    { id: 'area', label: 'Road area damaged', meta: result ? `${result.stats.damage_area_percent}%` : undefined,
      description: 'The share of the whole image covered by boxes. Shared space is counted once. Actual damage may cover less area.' },
  ];
  const summaryCards = completedScan?.result.summary ?? [
    { title: 'Scan Summary', text: 'Run a scan to see a short summary.' },
  ];
  const currentSummaryIndex = Math.min(summaryIndex, summaryCards.length - 1);
  const currentSummaryCard = summaryCards[currentSummaryIndex];
  const scanFailed = activeScan?.status === 'error';
  const canRescan = scanFailed || activeScan?.status === 'pending'
    || (completedScan !== null && !matchesSettings(completedScan, confidenceThreshold, sampling));
  const previewNotice = scanFailed ? 'Scan failed'
    : stats?.frames_with_damage === 0 ? 'No detections in sampled frames'
    : result?.count === 0 ? 'No potholes detected'
    : null;

  /**
   * Shared Settings, Results, and Summary Accordions + Outline Download Results Button
   * Rendered in the desktop right-hand panel AND in the mobile "details" view
   */
  const renderAccordionsContent = () => (
    <div className="flex flex-col justify-between flex-1">
      <div className="flex flex-col divide-y divide-[#e5e7eb]">
        {/* 1. SETTINGS ACCORDION (21st.dev Slider without duplicate tooltip) */}
        <div className="pb-2">
          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            className="flex w-full min-h-[44px] py-1.5 items-center gap-2 border-0 bg-transparent px-0 text-left cursor-pointer group"
          >
            <motion.span
              animate={{ rotate: settingsOpen ? 90 : 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="flex items-center justify-center text-[#6a7282] group-hover:text-black"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.2]" />
            </motion.span>
            <span className="text-[15px] font-semibold tracking-[-0.3px] text-[#111111]">
              Settings
            </span>
          </button>

          <AnimatePresence initial={false}>
            {settingsOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-2.5 pb-2 flex flex-col gap-5 px-0.5">
                  {/* Slider 1: Confidence Threshold */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label>Confidence Threshold</Label>
                      <motion.span
                        key={confidenceThreshold.toFixed(2)}
                        initial={{ opacity: 0.55, y: -2 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16 }}
                        className="text-[13px] font-semibold text-[#111111] tabular-nums"
                      >
                        {confidenceThreshold.toFixed(2)}
                      </motion.span>
                    </div>
                    <Slider
                      className="grow"
                      value={confidenceControl.sliderValue}
                      onValueChange={confidenceControl.handleSliderChange}
                      min={0.1}
                      max={0.95}
                      step={0.01}
                      aria-label="Confidence Threshold"
                    />
                  </div>

                  {isVideo && (
                    <div className="space-y-2">
                      <label className="flex flex-col gap-2 text-sm font-medium text-[#111111]">
                        Frame Sampling
                        <select
                          className="min-h-9 w-full rounded-md border border-[#e5e7eb] bg-white px-2 text-[13px]"
                          value={samplingMode}
                          onChange={(event) => {
                            const samplingMode = event.currentTarget.value === 'manual' ? 'manual' : 'auto';
                            setQueue((items) => items.map((item) => item.id === activeId ? { ...item, samplingMode } : item));
                          }}
                        >
                          <option value="auto">Auto (Recommended)</option>
                          <option value="manual">Manual</option>
                        </select>
                      </label>
                      {samplingMode === 'auto' && (
                        <p className="text-[13px] text-[#6a7282]" aria-live="polite">
                          {autoPlan
                            ? `Every ${autoPlan.frame_interval} frame(s), including the final frame · ${autoPlan.total} sampled frames`
                            : 'Up to 40 sampled frames. The interval appears after video validation.'}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Slider 2: Frame Skip */}
                  <div className="space-y-2" hidden={isVideo && samplingMode === 'auto'}>
                    <div className="flex items-center justify-between gap-2">
                      <Label title="Number of frames skipped between video samples">Frame Skip</Label>
                      <motion.span
                        key={frameSkip}
                        initial={{ opacity: 0.55, y: -2 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16 }}
                        className="text-[13px] font-semibold text-[#111111] tabular-nums"
                      >
                        {frameSkip} {frameSkip === 1 ? 'frame' : 'frames'}
                      </motion.span>
                    </div>
                    <Slider
                      className="grow"
                      value={frameSkipControl.sliderValue}
                      onValueChange={frameSkipControl.handleSliderChange}
                      min={0}
                      max={10}
                      step={1}
                      aria-label="Frame Skip"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 2. RESULTS ACCORDION (21st.dev TaskSteps: No grey background, spinning arc -> black checkmark -> result on right) */}
        <div className="py-2">
          <button
            type="button"
            onClick={() => setResultsOpen((prev) => !prev)}
            className="flex w-full min-h-[44px] py-1.5 items-center gap-2 border-0 bg-transparent px-0 text-left cursor-pointer group"
          >
            <motion.span
              animate={{ rotate: resultsOpen ? 90 : 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="flex items-center justify-center text-[#6a7282] group-hover:text-black"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.2]" />
            </motion.span>
            <span className="text-[15px] font-semibold tracking-[-0.3px] text-[#111111]">
              Results
            </span>
          </button>

          <AnimatePresence initial={false}>
            {resultsOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-1.5 pb-2">
                  <TaskSteps
                    steps={taskStepsList}
                    current={completedScan ? taskStepsList.length : scanFailed || activeScan?.status === 'scanning' ? 0 : -1}
                    failed={scanFailed}
                    label={isVideo ? 'Video scan progress' : 'Image scan progress'}
                  />
                  {isVideo && activeScan?.status === 'scanning' && (
                    <p className="mt-1 px-1 text-[13px] text-[#6a7282]">{videoProgress}</p>
                  )}
                  {activeScan?.status === 'error' && (
                    <p role="alert" className="mt-1 px-1 text-[13px] text-[#6a7282]">
                      {activeScan.message}
                    </p>
                  )}
                  {videoScan && (
                    videoScan.result.export_token
                      ? <a
                          href={videoExportUrl(videoScan.result.export_token)}
                          referrerPolicy="no-referrer"
                          className="mt-2 inline-block px-1 text-[13px] font-medium text-[#111111] underline"
                        >Download annotated video</a>
                      : <p className="mt-1 px-1 text-[13px] text-[#6a7282]">
                          {videoScan.result.export_error ?? 'Annotated video export unavailable.'}
                        </p>
                  )}
                  {canRescan && activeItem && mode === 'upload' && (
                    <OriginButton
                      onClick={() => void scanItem(activeItem)}
                      className="mt-2 h-[42px] sm:h-9 px-3.5 rounded-[10px] text-[13px] font-medium"
                    >
                      {scanFailed ? 'Retry scan' : completedScan ? (isVideo ? 'Scan with new settings' : 'Scan with new threshold') : (isVideo ? 'Scan video' : 'Scan image')}
                    </OriginButton>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 3. SUMMARY ACCORDION */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setSummaryOpen((prev) => !prev)}
            className="flex w-full min-h-[44px] py-1.5 items-center gap-2 border-0 bg-transparent px-0 text-left cursor-pointer group"
          >
            <motion.span
              animate={{ rotate: summaryOpen ? 90 : 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="flex items-center justify-center text-[#6a7282] group-hover:text-black"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.2]" />
            </motion.span>
            <span className="text-[15px] font-semibold tracking-[-0.3px] text-[#111111]">
              Summary
            </span>
          </button>

          <AnimatePresence initial={false}>
            {summaryOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-2 pb-1">
                  <div className="rounded-[18px] border border-[#e5e7eb] bg-[#f8fafc] p-5 flex flex-col justify-between min-h-[190px]">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentSummaryCard.title}
                        initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <p className="text-[13px] font-semibold tracking-[-0.2px] text-[#6a7282]">
                          {currentSummaryCard.title}
                        </p>

                        <h4 className="mt-3 text-[19px] font-semibold tracking-[-0.55px] leading-[1.32] text-[#111111]">
                          {currentSummaryCard.text}
                        </h4>
                      </motion.div>
                    </AnimatePresence>

                    {/* Bottom Segmented Indicator Lines + Accessible Backward/Forward Arrows */}
                    <div className="mt-5 flex items-center justify-between gap-3">
                      <div className="grid grid-cols-4 gap-1.5 flex-1">
                        {summaryCards.map((card, cIdx) => {
                          const active = cIdx === currentSummaryIndex;
                          return (
                            <button
                              key={card.title}
                              type="button"
                              aria-label={`Summary card ${cIdx + 1}`}
                              onClick={() => setSummaryIndex(cIdx)}
                              className="py-2 w-full bg-transparent border-0 p-0 cursor-pointer flex items-center"
                            >
                              <span className="h-[3px] w-full rounded-full bg-[#e2e5ec] overflow-hidden block">
                                <motion.span
                                  initial={false}
                                  animate={{
                                    width: active ? '100%' : '0%',
                                  }}
                                  transition={{ duration: 0.25, ease: 'easeOut' }}
                                  className="block h-full rounded-full bg-[#111111]"
                                />
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <OriginButton
                          variant="default"
                          aria-label="Previous summary card"
                          onClick={() =>
                            setSummaryIndex((prev) =>
                              (Math.min(prev, summaryCards.length - 1) + summaryCards.length - 1) % summaryCards.length
                            )
                          }
                          className="w-9 h-9 sm:w-8 sm:h-8 p-0 rounded-[9px]"
                        >
                          <ChevronLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </OriginButton>
                        <OriginButton
                          variant="default"
                          aria-label="Next summary card"
                          onClick={() =>
                            setSummaryIndex((prev) =>
                              (Math.min(prev, summaryCards.length - 1) + 1) % summaryCards.length
                            )
                          }
                          className="w-9 h-9 sm:w-8 sm:h-8 p-0 rounded-[9px]"
                        >
                          <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </OriginButton>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Download Results Button (Outline by default, black radial fill on hover) */}
      <div className="mt-5 pt-4 border-t border-[#e5e7eb] flex justify-end">
        <OriginButton
          variant="default"
          disabled={!completedScan}
          onClick={() => activeItem && handleDownloadResult(activeItem)}
          className="w-full h-[44px] sm:h-10 px-4 rounded-[12px] text-[14px] sm:text-[13px] font-medium"
          contentClassName="gap-2"
        >
          <Download className="w-4 h-4" />
          <span>Download Results</span>
        </OriginButton>
      </div>
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="scanner-modal-backdrop"
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/70 backdrop-blur-[4px] overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeScanner();
          }}
        >
          {/* Side-by-Side Wrapper: Main Scanner Modal on Left + Settings/Results/Summary Panel on Right */}
          <div
            data-lenis-prevent
            className="flex flex-col lg:flex-row items-start justify-center gap-4 w-full max-w-[960px] my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* LEFT CARD: Main Road Scanner Modal (Switches between Scanner and Details on Mobile < lg) */}
            <motion.div
              key="scanner-modal-card"
              data-lenis-prevent
              initial={{ opacity: 0, y: 120, scale: 0.94, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: 90, scale: 0.96, filter: 'blur(6px)' }}
              transition={{
                type: 'spring',
                stiffness: 320,
                damping: 28,
                mass: 0.85,
              }}
              className="relative w-full lg:w-[560px] max-h-[88vh] overflow-y-auto rounded-[24px] bg-white p-5 sm:p-7 border border-[#e5e7eb] shadow-[0_24px_60px_-15px_rgba(10,10,10,0.45)] shrink-0"
            >
              {/* MOBILE DETAILS VIEW (< lg only when mobileView === 'details') */}
              {mobileView === 'details' ? (
                <div className="lg:hidden flex flex-col">
                  <div className="flex items-center justify-between gap-3 pb-4 mb-2 border-b border-[#e5e7eb]">
                    <OriginButton
                      variant="default"
                      onClick={() => setMobileView('scanner')}
                      className="h-[42px] px-3.5 rounded-[12px] text-[14px] font-medium"
                      contentClassName="gap-1.5"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back to Scanner</span>
                    </OriginButton>

                    <button
                      type="button"
                      onClick={closeScanner}
                      aria-label="Close scanner"
                      className="flex w-[42px] h-[42px] items-center justify-center rounded-[12px] border border-[#e5e7eb] bg-white text-[#111111] hover:bg-[#f3f4f6] cursor-pointer transition-colors shrink-0"
                    >
                      <X className="w-4 h-4 stroke-[2]" />
                    </button>
                  </div>

                  {renderAccordionsContent()}
                </div>
              ) : null}

              {/* MAIN SCANNER VIEW (Always shown on lg+, or on mobile when mobileView === 'scanner') */}
              <div className={cn(mobileView === 'details' ? 'hidden lg:block' : 'block')}>
                {/* Header without logo */}
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-[20px] font-semibold tracking-[-0.5px] text-[#111111] leading-snug">
                      Scan road footage
                    </h3>
                    <p className="text-[14px] font-[360] text-[#6a7282] mt-1 leading-relaxed">
                      Drop road photos or videos below, or switch to your live camera.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={closeScanner}
                    aria-label="Close scanner"
                    className="flex w-[42px] h-[42px] sm:w-9 sm:h-9 items-center justify-center rounded-[10px] border-0 bg-transparent text-[#6a7282] hover:bg-[#f3f4f6] hover:text-black cursor-pointer transition-colors shrink-0"
                  >
                    <X className="w-4 h-4 stroke-[2]" />
                  </button>
                </div>

                {/* Hidden File Input wired to 21st.dev useImageUpload hook */}
                <Input
                  type="file"
                  multiple
                  accept="image/*,video/mp4,video/webm,.mp4,.webm"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={(e) => {
                    handleFileChange(e);
                    e.target.value = '';
                  }}
                />

                {/* Single Uncluttered Control Bar: Mode Switcher on Left + Before/After on Right */}
                <div className="mt-5 flex items-center justify-between gap-2">
                  <div className="inline-flex p-1 rounded-[12px] bg-[#f3f4f6] border border-[#e5e7eb]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('upload');
                        if (mode === 'camera' && activeItem?.scan.status === 'pending') selectItem(activeItem);
                      }}
                      className={cn(
                        'flex items-center gap-1.5 h-[38px] sm:h-8 px-3.5 sm:px-3 rounded-[9px] text-[13px] font-medium cursor-pointer transition-all border-0',
                        mode === 'upload'
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'bg-transparent text-[#6a7282] hover:text-[#111111]'
                      )}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        cancelScan();
                        setMode('camera');
                      }}
                      className={cn(
                        'flex items-center gap-1.5 h-[38px] sm:h-8 px-3.5 sm:px-3 rounded-[9px] text-[13px] font-medium cursor-pointer transition-all border-0',
                        mode === 'camera'
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'bg-transparent text-[#6a7282] hover:text-[#111111]'
                      )}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Camera</span>
                    </button>
                  </div>

                  <OriginButton
                    variant={isBeforeAfterActive ? 'dark' : 'default'}
                    disabled={!canUseBeforeAfter}
                    onClick={() => setBeforeAfterEnabled((prev) => !prev)}
                    className="h-[42px] sm:h-9 px-3.5 rounded-[10px] text-[13px]"
                    contentClassName="gap-1.5"
                  >
                    {isBeforeAfterActive && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    <span>Before/After</span>
                  </OriginButton>
                </div>

                {/* Main Content Area */}
                <div className="mt-4">
                  {mode === 'camera' ? (
                    <div className="relative w-full aspect-[16/10] rounded-[16px] overflow-hidden bg-[#0a0a0a] border border-[#e5e7eb] flex items-center justify-center select-none">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        hidden={!cameraActive}
                        onLoadedData={(event) => {
                          if (streamRef.current && event.currentTarget.srcObject === streamRef.current) {
                            setCameraActive(true);
                          }
                        }}
                        className="w-full h-full object-cover"
                      />

                      {!cameraActive && !cameraError && (
                        <SpinningCircle message="Starting camera..." />
                      )}

                      {cameraError && (
                        <div className="flex flex-col items-center text-center px-6 max-w-[380px] text-white">
                          <Camera className="w-8 h-8 text-white/40 mb-2.5" />
                          <p className="text-[13px] text-white/80 leading-relaxed">{cameraError}</p>
                          <OriginButton
                            variant="default"
                            onClick={() => {
                              setMode('upload');
                              handleThumbnailClick();
                            }}
                            className="mt-4 h-[42px] sm:h-9 px-4 text-[13px]"
                          >
                            <span>Choose Files Instead</span>
                          </OriginButton>
                        </div>
                      )}

                      {cameraActive && (
                        <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-4">
                          <OriginButton
                            variant="dark"
                            onClick={() =>
                              setFacingMode((prev) =>
                                prev === 'environment' ? 'user' : 'environment'
                              )
                            }
                            title="Flip camera"
                            aria-label="Flip camera"
                            className="w-11 h-11 p-0 rounded-[10px] bg-black/70 border-white/20"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </OriginButton>

                          <button
                            type="button"
                            onClick={handleCapturePhoto}
                            aria-label="Take photo"
                            className="w-14 h-14 rounded-full bg-white p-1.5 cursor-pointer transition-transform active:scale-90 shadow-lg"
                          >
                            <span className="block w-full h-full rounded-full border-2 border-black" />
                          </button>
                        </div>
                      )}
                    </div>
                  ) : activeItem ? (
                    <div
                      ref={comparisonContainerRef}
                      onPointerDown={(e) => {
                        if (!showBeforeAfterView) return;
                        updateSliderFromClientX(e.clientX);
                        setIsDraggingSlider(true);
                      }}
                      className={cn(
                        'relative w-full aspect-[16/10] rounded-[16px] overflow-hidden bg-[#0a0a0a] border border-[#e5e7eb] select-none',
                        showBeforeAfterView && 'cursor-ew-resize'
                      )}
                    >
                      {activeItem.type === 'video' ? (
                        <VideoPreview key={activeItem.url} url={activeItem.url} result={videoScan?.result} />
                      ) : showBeforeAfterView ? (
                        <div className="relative w-full h-full overflow-hidden">
                          {/* AFTER Layer */}
                          <div
                            className="absolute inset-0 w-full h-full"
                            style={{
                              clipPath: `inset(0 0 0 ${sliderPos}%)`,
                            }}
                          >
                            <img
                              src={activeItem.url}
                              alt={`${activeItem.file.name} after scan`}
                              draggable={false}
                              className="w-full h-full object-cover pointer-events-none"
                            />
                            {result && <DetectionOverlay result={result} comparison />}
                          </div>

                          {/* BEFORE Layer */}
                          <div
                            className="absolute inset-0 w-full h-full"
                            style={{
                              clipPath: `inset(0 ${100 - sliderPos}% 0 0)`,
                            }}
                          >
                            <img
                              src={activeItem.url}
                              alt={`${activeItem.file.name} before scan`}
                              draggable={false}
                              className="w-full h-full object-cover pointer-events-none"
                            />
                          </div>

                          {/* Vertical White Divider Line + Compact Pill Handle */}
                          <div
                            className="absolute top-0 bottom-0 z-20 pointer-events-none"
                            style={{ left: `${sliderPos}%` }}
                          >
                            <div className="absolute top-0 bottom-0 -left-[1px] w-[2px] bg-white shadow-[0_0_10px_rgba(0,0,0,0.35)]" />

                            <motion.div
                              onPointerEnter={() => setIsHandleHovered(true)}
                              onPointerLeave={() => setIsHandleHovered(false)}
                              animate={{
                                width: handleActive ? 40 : 32,
                                height: handleActive ? 28 : 32,
                                gap: handleActive ? 5 : 1,
                              }}
                              transition={{
                                type: 'spring',
                                stiffness: 440,
                                damping: 26,
                              }}
                              style={{
                                boxShadow: isDraggingSlider
                                  ? '0 0 0 2px #111111, 0 4px 14px rgba(0,0,0,0.30)'
                                  : '0 0 0 1px rgba(0,0,0,0.12), 0 4px 14px rgba(0,0,0,0.28)',
                              }}
                              className="pointer-events-auto absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full bg-white text-[#111111] cursor-ew-resize"
                            >
                              <ChevronLeft className="w-3.5 h-3.5 stroke-[2.3] shrink-0" />
                              <ChevronRight className="w-3.5 h-3.5 stroke-[2.3] shrink-0" />
                            </motion.div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <img
                            key={activeItem.url}
                            src={activeItem.url}
                            alt={activeItem.file.name}
                            draggable={false}
                            className="w-full h-full object-cover"
                          />

                          {result && <DetectionOverlay result={result} />}
                        </>
                      )}

                      {/* Top Corner Labels */}
                      {showBeforeAfterView ? (
                        <>
                          <div className="absolute top-3 left-3 z-20 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-black text-[11px] font-semibold shadow-xs pointer-events-none">
                            Before
                          </div>
                          <div className="absolute top-3 right-3 z-20 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-black text-[11px] font-semibold shadow-xs pointer-events-none">
                            After
                          </div>
                        </>
                      ) : (
                        <div className="absolute top-3 left-3 z-20 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-black text-[11px] font-semibold shadow-xs pointer-events-none">
                          File {activeIndex + 1} of {queue.length}
                        </div>
                      )}

                      {previewNotice && !showBeforeAfterView && (
                        <div role="status" className="absolute top-3 right-3 z-20 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-black text-[11px] font-semibold shadow-xs pointer-events-none">
                          {previewNotice}
                        </div>
                      )}

                      {/* Gemini-Style 21st.dev GlyphBackground Overlay ONLY while Scanning */}
                      <AnimatePresence>
                        {activeScan?.status === 'scanning' && (
                          <motion.div
                            key="glyph-scan-overlay"
                            role="status"
                            aria-label={isVideo ? 'Scanning video' : 'Scanning image'}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.25 }}
                            className="absolute inset-0 bg-black/60 backdrop-blur-[2px] z-30"
                          >
                            <GlyphBackground
                              autoPulse
                              glowColor="#ffffff"
                              shapeColor="#7dd3fc"
                              fontSize={11}
                              className="w-full h-full"
                            />
                            {isVideo && (
                              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                                <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-black">
                                  {videoProgress}
                                </span>
                                <OriginButton variant="default" onClick={cancelScan}
                                  className="h-9 px-3.5 rounded-[10px] text-[13px] font-medium">
                                  Cancel scan
                                </OriginButton>
                              </div>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ) : (
                    /* 21st.dev useImageUpload Drag-and-Drop Empty State */
                    <div
                      onClick={handleThumbnailClick}
                      onDragOver={handleDragOver}
                      onDragEnter={handleDragEnter}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      className={cn(
                        'flex h-[220px] cursor-pointer flex-col items-center justify-center gap-3.5 rounded-[16px] border-2 border-dashed border-[#d4d8e0] bg-[#f8fafc] transition-colors hover:bg-[#f1f5f9]',
                        isDraggingOver && 'border-black bg-[#f1f5f9]'
                      )}
                    >
                      <div className="rounded-full bg-white p-3.5 shadow-xs border border-[#e5e7eb]">
                        <ImagePlus className="h-6 w-6 text-[#4b5563]" />
                      </div>
                      <div className="text-center px-4">
                        <p className="text-[14px] font-medium text-[#111111]">
                          Click to select files
                        </p>
                        <p className="text-[12px] text-[#6a7282] mt-0.5">
                          {uploadError ?? 'or drag and drop road photos or videos here'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Centered Previous & Scan Next (ShimmerButton) Row — Accessible touch targets */}
                {queue.length > 0 && mode === 'upload' && (
                  <div className="mt-4 flex items-center justify-center gap-2.5">
                    <OriginButton
                      variant="default"
                      disabled={!hasPrev}
                      onClick={() => handleSelectIndex(activeIndex - 1)}
                      className="h-[42px] sm:h-9 px-4 rounded-[10px] text-[14px] sm:text-[13px]"
                      contentClassName="gap-1.5"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </OriginButton>

                    <ShimmerButton
                      borderRadius="10px"
                      disabled={!hasNext}
                      onClick={() => handleSelectIndex(activeIndex + 1)}
                      className="h-[42px] sm:h-9 px-4 py-0 text-[14px] sm:text-[13px] font-medium"
                    >
                      <span>Scan Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </ShimmerButton>
                  </div>
                )}

                {/* Clean Queued Files Section */}
                {queue.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[#e5e7eb]">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-[13px] font-semibold tracking-[-0.2px] text-[#111111]">
                        Files ({queue.length})
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleThumbnailClick}
                          className="min-h-[38px] px-2.5 py-1 rounded-lg text-[13px] sm:text-[12px] font-medium text-[#111111] hover:bg-[#f3f4f6] bg-transparent border-0 cursor-pointer transition-colors"
                        >
                          + Add more
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveAll}
                          className="inline-flex min-h-[38px] px-2.5 py-1 rounded-lg items-center gap-1 text-[13px] sm:text-[12px] font-medium text-[#6a7282] hover:bg-[#f3f4f6] hover:text-black bg-transparent border-0 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear all</span>
                        </button>
                      </div>
                    </div>

                    <div
                      data-lenis-prevent
                      className="flex flex-col gap-2 max-h-[168px] overflow-y-auto"
                    >
                      {queue.map((item, idx) => {
                        const isSelected = idx === activeIndex;
                        return (
                          <div
                            key={item.id}
                            onClick={() => handleSelectIndex(idx)}
                            className={cn(
                              'flex items-center justify-between gap-3 rounded-[12px] border px-3 py-2 cursor-pointer transition-all',
                              isSelected
                                ? 'border-[#111111] bg-[#f8fafc]'
                                : 'border-[#e5e7eb] bg-white hover:border-[#cfd5df]'
                            )}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-[8px] overflow-hidden border border-[#e5e7eb] bg-[#f3f4f6] flex items-center justify-center shrink-0">
                                {item.type === 'image' ? (
                                  <img
                                    src={item.url}
                                    alt={item.file.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Film className="w-4 h-4 text-[#4b5563]" />
                                )}
                              </div>

                              <div className="flex flex-col min-w-0">
                                <span className="text-[13px] font-medium text-[#111111] truncate max-w-[165px] sm:max-w-[310px]">
                                  {item.file.name}
                                </span>
                                <span className="text-[11px] text-[#6a7282] mt-0.5">
                                  {formatFileSize(item.file.size)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {item.scan.status === 'scanned' && (
                                <button
                                  type="button"
                                  title="Download result"
                                  aria-label={`Download result for ${item.file.name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDownloadResult(item);
                                  }}
                                  className="flex w-[38px] h-[38px] sm:w-8 sm:h-8 items-center justify-center rounded-lg border-0 bg-transparent text-[#6a7282] hover:bg-[#f3f4f6] hover:text-black cursor-pointer transition-colors"
                                >
                                  <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label={`Remove ${item.file.name}`}
                                onClick={(e) => handleRemoveItem(item, e)}
                                className="flex w-[38px] h-[38px] sm:w-8 sm:h-8 items-center justify-center rounded-lg border-0 bg-transparent text-[#6a7282] hover:bg-[#f3f4f6] hover:text-black cursor-pointer transition-colors"
                              >
                                <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* MOBILE ONLY (< lg): Button below Files section to open the 3 Accordions (Settings, Results, Summary) */}
                <div className="mt-5 pt-4 border-t border-[#e5e7eb] lg:hidden">
                  <OriginButton
                    variant="default"
                    onClick={() => setMobileView('details')}
                    className="w-full h-[46px] px-4 rounded-[12px] text-[14px] font-medium"
                    contentClassName="gap-2"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    <span>View Results & Settings</span>
                  </OriginButton>
                </div>
              </div>
            </motion.div>

            {/* RIGHT CARD (Desktop Side Panel): Settings, Results, and Summary Accordions + Outline Download Results Button */}
            <motion.div
              key="scanner-side-panel"
              data-lenis-prevent
              initial={{ opacity: 0, y: 120, scale: 0.94, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: 90, scale: 0.96, filter: 'blur(6px)' }}
              transition={{
                type: 'spring',
                stiffness: 310,
                damping: 28,
                mass: 0.85,
                delay: 0.05,
              }}
              className="hidden lg:flex flex-col justify-between w-[360px] max-h-[88vh] overflow-y-auto rounded-[24px] bg-white p-6 border border-[#e5e7eb] shadow-[0_24px_60px_-15px_rgba(10,10,10,0.45)] shrink-0"
            >
              {renderAccordionsContent()}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
