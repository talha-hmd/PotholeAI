from asyncio import get_running_loop
from bisect import bisect_right
from fractions import Fraction
from pathlib import Path
from uuid import uuid4

import av
import cv2
import numpy as np

from .scan_resources import WORKER_HEADROOM, require_worker_memory


EXPORT_TTL = 15 * 60
MAX_EXPORTS = 4
MAX_EXPORT_BYTES = 50 * 1024 * 1024
MAX_INTERPOLATION_GAP = 0.35  # seconds
VIDEO_TIME_BASE = Fraction(1, 90_000)


class VideoExports:
    def __init__(self, folder: str):
        self.folder = Path(folder)
        self.entries = {}
        self.expiring = set()

    def expire(self, token: str):
        self.expiring.add(token)
        path = self.folder / (token + ".mp4")
        try:
            path.unlink(missing_ok=True)
        except PermissionError:
            # Windows can keep the file open until an in-flight download completes.
            self.entries[token].cancel()
            self.entries[token] = get_running_loop().call_later(30, self.expire, token)
        else:
            self.entries.pop(token).cancel()
            self.expiring.discard(token)

    def publish(self, staged: Path):
        if len(self.entries) >= MAX_EXPORTS:
            self.expire(next(iter(self.entries)))
        if len(self.entries) >= MAX_EXPORTS:
            return None
        token = uuid4().hex
        staged.replace(self.folder / (token + ".mp4"))
        self.entries[token] = get_running_loop().call_later(EXPORT_TTL, self.expire, token)
        return token

    def find(self, token: str):
        return self.folder / (token + ".mp4") if token in self.entries and token not in self.expiring else None

    def close(self):
        for handle in self.entries.values():
            handle.cancel()
        self.entries.clear()
        self.expiring.clear()


def display_pixels(frame, rotation):
    pixels = frame.to_ndarray(format="bgr24")
    return np.ascontiguousarray(np.rot90(pixels, rotation // 90)) if rotation else pixels


def interpolate_box(left, right, fraction):
    return [a + (b - a) * fraction for a, b in zip(left, right, strict=True)]


def bridge_short_gaps(frames):
    # Fill playback-only gaps once a matching ID reappears. Reported detections
    # still describe only model observations.
    previous = {}
    for index, frame in enumerate(frames):
        for detection in frame["detections"]:
            track_id = detection["track_id"]
            if track_id is None:
                continue
            if track_id in previous:
                earlier, left = previous[track_id]
                start, end = frames[earlier]["timestamp"], frame["timestamp"]
                if end - start <= MAX_INTERPOLATION_GAP:
                    for middle in frames[earlier + 1:index]:
                        fraction = (middle["timestamp"] - start) / (end - start)
                        inferred = {**left, "bbox": interpolate_box(left["bbox"], detection["bbox"], fraction)}
                        middle.setdefault("overlay", []).append(inferred)
            previous[track_id] = (index, detection)
    for frame in frames:
        if "overlay" in frame:
            frame["overlay"].extend(frame["detections"])


def playback_boxes(timestamp, frames, times, matched_boxes):
    index = bisect_right(times, timestamp) - 1
    if index < 0:
        return []
    left = frames[index].get("overlay", frames[index]["detections"])
    elapsed = timestamp - times[index]
    if elapsed < 1e-5:
        return left
    right_index = index + 1
    gap = times[right_index] - times[index] if right_index < len(times) else float("inf")
    if gap > MAX_INTERPOLATION_GAP:
        return left if elapsed <= 0.08 else []
    fraction = elapsed / gap
    boxes = []
    for detection in left:
        other = matched_boxes[right_index].get(detection["track_id"])
        if other is not None:
            bbox = interpolate_box(detection["bbox"], other, fraction)
            boxes.append({**detection, "bbox": bbox})
        elif elapsed <= 0.08:
            boxes.append(detection)
    return boxes


def write_annotated_video(path, decoded_frames, info, frames):
    times = [frame["timestamp"] for frame in frames]
    tracked = [
        {d["track_id"]: d["bbox"] for d in frame.get("overlay", frame["detections"]) if d["track_id"] is not None}
        for frame in frames
    ]
    with av.open(str(path), "w", format="mp4", options={"movflags": "+faststart"}) as output:
        stream = output.add_stream("libx264", rate=info.fps)
        stream.width = info.width + info.width % 2
        stream.height = info.height + info.height % 2
        stream.pix_fmt = "yuv420p"
        stream.codec_context.thread_count = 2
        stream.codec_context.time_base = VIDEO_TIME_BASE
        stream.options = {"preset": "ultrafast", "crf": "23", "maxrate": "5M", "bufsize": "5M", "tune": "zerolatency"}
        for index, (frame, timestamp) in enumerate(zip(decoded_frames, info.timestamps, strict=True)):
            if index % 30 == 0:
                require_worker_memory(WORKER_HEADROOM)
            boxes = playback_boxes(timestamp, frames, times, tracked)
            if boxes or info.rotation or info.width % 2 or info.height % 2:
                pixels = display_pixels(frame, info.rotation)
                for detection in boxes:
                    x1, y1, x2, y2 = (round(value) for value in detection["bbox"])
                    cv2.rectangle(pixels, (x1, y1), (x2, y2), (68, 68, 239), 2)
                    caption = f"Pothole {detection['confidence']:.0%}"
                    cv2.putText(pixels, caption, (x1, max(14, y1 - 4)), cv2.FONT_HERSHEY_SIMPLEX,
                                0.45, (68, 68, 239), 1, cv2.LINE_AA)
                if (stream.height, stream.width) != pixels.shape[:2]:
                    pixels = cv2.copyMakeBorder(pixels, 0, stream.height - info.height, 0,
                                                stream.width - info.width, cv2.BORDER_REPLICATE)
                encoded = av.VideoFrame.from_ndarray(pixels, format="bgr24")
            else:
                encoded = frame.reformat(format="yuv420p")
                encoded.pict_type = 0
            encoded.pts = round(timestamp / VIDEO_TIME_BASE)
            encoded.time_base = VIDEO_TIME_BASE
            output.mux(stream.encode(encoded))
            if index % 30 == 0 and path.exists() and path.stat().st_size > MAX_EXPORT_BYTES:
                raise ValueError("The annotated export exceeded its size limit.")
        output.mux(stream.encode())
    if path.stat().st_size > MAX_EXPORT_BYTES:
        raise ValueError("The annotated export exceeded its size limit.")
