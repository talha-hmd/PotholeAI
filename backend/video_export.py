from asyncio import get_running_loop
from bisect import bisect_right
from dataclasses import dataclass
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
# Adjacent observations can support interpolation across a short sampling interval.
MAX_INTERPOLATION_GAP = 0.50  # seconds
MAX_MISSED_FRAMES = 3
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


@dataclass
class OverlayTrack:
    sample: int
    source_frame: int
    last_confident_frame: int
    box: dict
    tracker_id: int | None
    measured: list[float]
    velocity: list[float] | None


def near_edge(bbox, width, height):
    x1, y1, x2, y2 = bbox
    return min(x1, y1, width - x2, height - y2) <= 2


def overlap(a, b):
    intersection = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - intersection
    return intersection / union if union > 0 else 0


def reassociate(observed, available, active, width, height, timestamp, frames):
    # Require a clear one-to-one geometry match on both sides. Never reuse an
    # occupied track or extend a departing box by borrowing a new detection.
    by_observation = {}
    by_track = {}
    for position in observed:
        detection = available[position]
        box = detection["measured_bbox"]
        if near_edge(box, width, height):
            continue
        for track_id, prior in active.items():
            if "hold_seconds" in prior.box or detection["class_id"] != prior.box["class_id"]:
                continue
            elapsed = timestamp - frames[prior.sample]["timestamp"]
            predicted = prior.measured if prior.velocity is None else [
                value + elapsed * velocity for value, velocity in zip(prior.measured, prior.velocity, strict=True)
            ]
            direct = overlap(prior.measured, box)
            if near_edge(predicted, width, height):
                continue
            score = overlap(predicted, box)
            if score >= 0.65 and direct >= 0.35:
                by_observation.setdefault(position, []).append(track_id)
                by_track.setdefault(track_id, []).append(position)
    return {
        position: tracks[0] for position, tracks in by_observation.items()
        if len(tracks) == 1 and len(by_track[tracks[0]]) == 1
    }


def stabilize_overlays(frames, info, observations):
    # Keep filtered detections and statistics independent of the playback boxes.
    active: dict[int, OverlayTrack] = {}
    next_id = 0
    for index, (frame, (source_frame, timestamp), observed) in enumerate(zip(frames, info.samples, observations, strict=True)):
        detections = frame["detections"]
        confirmed = {box["track_id"] for box in detections}
        # Unconfirmed BoT-SORT boxes can still supply geometry for a display-only match.
        observed = observed + [
            {**box, "measured_bbox": box["bbox"]} for box in detections if box["track_id"] is None
        ]
        overlay = []
        frame["overlay"] = overlay
        active = {key: track for key, track in active.items()
                  if timestamp - frames[track.sample]["timestamp"] <= MAX_INTERPOLATION_GAP}
        by_tracker = {track.tracker_id: key for key, track in active.items() if track.tracker_id is not None}
        matches = {i: by_tracker[box["track_id"]] for i, box in enumerate(observed) if box["track_id"] in by_tracker}
        used = set(matches.values())
        candidates = {
            key: prior for key, prior in active.items() if key not in used and
            (index == prior.sample + 1 or source_frame - prior.source_frame <= MAX_MISSED_FRAMES + 1)
        }
        matches.update(reassociate(
            (i for i, box in enumerate(observed) if i not in matches and box["track_id"] in confirmed),
            observed, candidates, info.width, info.height, timestamp, frames,
        ))
        for position, observation in enumerate(observed):
            tracker_id = observation["track_id"]
            track_id = matches.get(position)
            measured = observation["measured_bbox"]
            box = {key: value for key, value in observation.items() if key != "measured_bbox"}
            prior = active.get(track_id)
            if prior is not None:
                interval = timestamp - frames[prior.sample]["timestamp"]
                frame_gap = source_frame - prior.source_frame
                missed_sample = index - prior.sample > 1
                if missed_sample and (
                    source_frame - prior.last_confident_frame > MAX_MISSED_FRAMES + 1 or "hold_seconds" in prior.box
                ):
                    prior = None
            confident = tracker_id in confirmed
            if not confident and (prior is None or source_frame - prior.last_confident_frame > MAX_MISSED_FRAMES):
                active.pop(track_id, None)
                continue
            if near_edge(measured, info.width, info.height) or near_edge(box["bbox"], info.width, info.height):
                # Use the measured position at the edge so EMA cannot pull a departing box inward.
                box["bbox"] = [max(0, min(bound, value)) for value, bound in
                               zip(measured, (info.width, info.height, info.width, info.height), strict=True)]
                next_time = info.timestamps[source_frame + 1] if source_frame + 1 < len(info.timestamps) else info.duration
                box["hold_seconds"] = max(0, min(0.08, next_time - timestamp))
            elif prior is not None:
                box["bbox"] = interpolate_box(prior.box["bbox"], box["bbox"], 1 - 0.15 ** frame_gap)
            x1, y1, x2, y2 = box["bbox"]
            if x1 >= x2 or y1 >= y2:
                active.pop(track_id, None)
                continue
            velocity = None
            if prior is None:
                active.pop(track_id, None)
                next_id += 1
                track_id = next_id
            box["track_id"] = track_id
            if prior is not None:
                velocity = [(current - last) / interval for current, last in zip(measured, prior.measured, strict=True)]
                weight = 0.20 if confident else 0.10
                box["confidence"] = prior.box["confidence"] + weight * (box["confidence"] - prior.box["confidence"])
                # Only bridge a short disappearance when the same ID is seen again.
                start = frames[prior.sample]["timestamp"]
                for middle in frames[prior.sample + 1:index]:
                    fraction = (middle["timestamp"] - start) / interval
                    inferred = {**prior.box, "bbox": interpolate_box(prior.box["bbox"], box["bbox"], fraction)}
                    middle["overlay"].append(inferred)
            last_confident = source_frame if prior is None or confident else prior.last_confident_frame
            active[track_id] = OverlayTrack(index, source_frame, last_confident, box, tracker_id, measured, velocity)
            overlay.append(box)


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
        return [d for d in left if elapsed < d.get("hold_seconds", 0.08)]
    fraction = elapsed / gap
    boxes = []
    for detection in left:
        other = matched_boxes[right_index].get(detection["track_id"])
        if other is not None:
            bbox = interpolate_box(detection["bbox"], other, fraction)
            boxes.append({**detection, "bbox": bbox})
        elif elapsed < detection.get("hold_seconds", 0.08):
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
