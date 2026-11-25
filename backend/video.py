import json
import logging
import multiprocessing as mp
import shutil
import struct
from asyncio import get_running_loop
from collections.abc import AsyncIterator
from dataclasses import dataclass
from math import ceil
from multiprocessing.connection import Connection
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic
from typing import Annotated, Literal

import av
import numpy as np
from anyio import CancelScope, to_thread
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import Field

from .inference import load_model, predict

MAX_VIDEO_BYTES = 25 * 1024 * 1024
MAX_DURATION = 60
MAX_SIDE = 1920
MAX_PIXELS = 1920 * 1080
MAX_FPS = 60
MAX_FRAMES = MAX_DURATION * MAX_FPS
MAX_SAMPLES = 60
AUTO_SAMPLES = 30
VIDEO_TIMEOUT_SECONDS = 90
FrameSkip = Annotated[int, Field(ge=0, le=10)] | Literal["auto"]

router = APIRouter()
logger = logging.getLogger(__name__)
process_context = mp.get_context("spawn")


class VideoError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


@dataclass
class VideoInfo:
    width: int
    height: int
    duration: float
    rotation: int
    frame_interval: int
    samples: list[tuple[int, float]]


def media_format(header: bytes) -> str:
    if header.startswith(b"\x1a\x45\xdf\xa3") and b"\x42\x82\x84webm" in header:
        return "webm"
    if header[4:8] == b"ftyp":
        size = min(int.from_bytes(header[:4], "big"), len(header))
        brands = [header[8:12], *(header[i:i+4] for i in range(16, size - 3, 4))]
        if any(brand in (b"isom", b"mp41", b"mp42", b"avc1", b"M4V ", b"dash")
               or (brand.startswith(b"iso") and brand[3:].isdigit()) for brand in brands):
            return "mp4"
    raise VideoError(415, "Upload an MP4 or WebM video.")


def open_video(path: Path, format_name: str):
    options = {"protocol_whitelist": "file"}
    if format_name == "mp4":
        options["enable_drefs"] = "0"
    return av.open(str(path), format=format_name, options=options)


def decoder(container):
    if len(container.streams.video) != 1:
        raise VideoError(422, "A video must contain one video track.")
    stream = container.streams.video[0]
    stream.thread_count = 2
    # Allow codec padding around the visible pixels, which are checked separately.
    stream.codec_context.options = {"max_pixels": str(MAX_PIXELS + MAX_SIDE * 128)}
    return stream


def validate_size(width: int, height: int) -> None:
    if width <= 0 or height <= 0:
        raise VideoError(422, "The video has invalid dimensions.")
    if max(width, height) > MAX_SIDE or width * height > MAX_PIXELS:
        raise VideoError(413, "Video resolution exceeds the 1080p pixel limit.")


def inspect_video(path: Path, format_name: str, frame_skip: FrameSkip) -> VideoInfo:
    stride = None if frame_skip == "auto" else frame_skip + 1
    with open_video(path, format_name) as container:
        stream = decoder(container)
        width, height = stream.width, stream.height
        validate_size(width, height)
        declared_duration = (container.duration or 0) / av.time_base
        if declared_duration > MAX_DURATION:
            raise VideoError(413, f"Trim the video to {MAX_DURATION} seconds or less.")
        rate = float(stream.average_rate or 0)
        if rate > MAX_FPS or stream.frames > MAX_FRAMES:
            raise VideoError(413, f"Video exceeds the {MAX_FPS} fps or {MAX_FRAMES:,}-frame limit.")

        origin = None if container.start_time is None else container.start_time / av.time_base
        rotation = 0
        last_time = -1.0
        samples = []
        for index, frame in enumerate(container.decode(stream)):
            validate_size(frame.width, frame.height)
            if frame.is_corrupt or (frame.width, frame.height) != (width, height) or frame.time is None:
                raise VideoError(422, "The video has damaged frames, changing resolution, or missing timestamps.")
            if origin is None:
                origin = frame.time
            timestamp = max(0.0, frame.time - origin)
            if timestamp <= last_time:
                raise VideoError(422, "The video has invalid playback timestamps.")
            if index >= MAX_FRAMES or timestamp >= MAX_DURATION:
                raise VideoError(413, f"Video exceeds the {MAX_DURATION}-second or {MAX_FRAMES:,}-frame limit.")
            if index == 0:
                rotation = frame.rotation % 360
                matrix = frame.side_data.get("DISPLAYMATRIX")
                if matrix is not None:
                    a, b, _, c, d, *_ = struct.unpack("=9i", bytes(matrix))
                    if a * d - b * c < 0:
                        raise VideoError(422, "Mirrored video orientation is unsupported. Export the clip again.")
                if rotation % 90:
                    raise VideoError(422, "The video uses an unsupported display rotation.")
            if stride is None or index % stride == 0:
                if stride is not None and len(samples) >= MAX_SAMPLES:
                    raise VideoError(413, f"Use Auto sampling, a shorter clip, or a higher Frame Skip ({MAX_SAMPLES} sampled frames maximum).")
                samples.append((index, timestamp))
            frame_duration = float(frame.duration * frame.time_base) if frame.duration and frame.time_base else 0
            last_time = timestamp

        if not samples:
            raise VideoError(422, "The upload contains no decodable video frames.")
        duration = max(declared_duration, last_time + (frame_duration or (1 / rate if rate else 0)))
        if duration > MAX_DURATION + 0.000001:
            raise VideoError(413, f"Trim the video to {MAX_DURATION} seconds or less.")
        if duration <= 0 or (index + 1) > MAX_FPS * duration + 1:
            raise VideoError(422, "The video has invalid timing or exceeds 60 fps.")
        if rotation % 180:
            width, height = height, width
        if stride is None:
            # Use the decoded frame count and retain timestamps, not pixel data.
            # Reserve room for the final frame so samples cover the full clip.
            stride = max(1, ceil((len(samples) - 1) / (AUTO_SAMPLES - 1)))
            last_sample = samples[-1]
            samples = samples[::stride]
            if samples[-1] != last_sample:
                samples.append(last_sample)
        return VideoInfo(width, height, duration, rotation, stride, samples)


def video_worker(
    sender: Connection, path: Path, format_name: str, model_path: Path, confidence: float, frame_skip: FrameSkip
) -> None:
    with sender:
        try:
            info = inspect_video(path, format_name, frame_skip)
            total = len(info.samples)
            progress = {"type": "progress", "total": total, "frame_interval": info.frame_interval}
            sender.send({**progress, "processed": 0})
            model = load_model(model_path)
            frames = []
            with open_video(path, format_name) as container:
                stream = decoder(container)
                for index, frame in enumerate(container.decode(stream)):
                    next_index, timestamp = info.samples[len(frames)]
                    if index != next_index:
                        continue
                    pixels = frame.to_ndarray(format="bgr24")
                    if info.rotation:
                        pixels = np.ascontiguousarray(np.rot90(pixels, info.rotation // 90))
                    result = predict(model, pixels, confidence)
                    frames.append({
                        "timestamp": timestamp,
                        "detections": [detection.model_dump(mode="json") for detection in result.detections],
                    })
                    sender.send({**progress, "processed": len(frames)})
                    if len(frames) == total:
                        break
            if len(frames) != total:
                raise VideoError(422, "Some sampled frames could not be decoded.")
            sender.send({"type": "result", "result": {
                "width": info.width,
                "height": info.height,
                "duration": info.duration,
                "frame_interval": info.frame_interval,
                "frames": frames,
            }})
        except VideoError as error:
            sender.send({"type": "error", "status": error.status, "message": str(error)})
        except av.FFmpegError:
            sender.send({"type": "error", "status": 422, "message": "The video is corrupt or uses an unreadable codec."})
        except Exception:
            logger.exception("Video inference failed.")
            sender.send({"type": "error", "status": 500, "message": "Video inference failed."})


def receive_event(reader: Connection, wait: float):
    return reader.recv() if reader.poll(wait) else None


class VideoJob:
    def __init__(self, slot):
        self.slot = slot
        self.reader, self.sender = process_context.Pipe(duplex=False)
        self.directory = TemporaryDirectory(prefix="potholeai-video-")
        self.path = Path(self.directory.name) / "upload"
        self.process = None
        self.watchdog = None
        self.deadline = 0.0
        self.finished = False

    def start(self, format_name: str, model_path: Path, confidence: float, frame_skip: FrameSkip):
        self.process = process_context.Process(
            target=video_worker,
            args=(self.sender, self.path, format_name, model_path, confidence, frame_skip),
            daemon=True,
        )
        self.deadline = monotonic() + VIDEO_TIMEOUT_SECONDS
        self.process.start()
        self.sender.close()
        self.watchdog = get_running_loop().call_later(
            max(0, self.deadline - monotonic()), self.expire
        )

    def expire(self):
        # Enforce the deadline even if the client stops reading the response.
        if self.process.is_alive():
            self.process.kill()

    async def event(self, request: Request):
        while True:
            remaining = self.deadline - monotonic()
            if remaining <= 0:
                raise VideoError(504, "Video scan timed out. Try a shorter clip or a higher Frame Skip.")
            if await request.is_disconnected():
                raise VideoError(499, "Video scan cancelled.")
            try:
                event = await to_thread.run_sync(receive_event, self.reader, min(remaining, 0.1))
            except EOFError as error:
                if monotonic() >= self.deadline:
                    raise VideoError(504, "Video scan timed out. Try a shorter clip or a higher Frame Skip.") from error
                raise VideoError(500, "The video processor stopped unexpectedly.") from error
            if event is not None:
                return event

    def close(self):
        if self.process is not None:
            if self.process.pid is not None:
                if self.process.is_alive():
                    self.process.terminate()
                    self.process.join(1)
                    if self.process.is_alive():
                        self.process.kill()
                self.process.join()
            self.process.close()
        self.reader.close()
        self.sender.close()
        self.directory.cleanup()

    async def finish(self):
        if self.finished:
            return
        self.finished = True
        if self.watchdog is not None:
            self.watchdog.cancel()
        with CancelScope(shield=True):
            try:
                await to_thread.run_sync(self.close)
            finally:
                self.slot.release()


async def video_job(request: Request) -> AsyncIterator[VideoJob]:
    slot = request.app.state.video_slot
    if slot.locked():
        raise HTTPException(429, "Another video is being scanned. Try again when it finishes.")
    await slot.acquire()
    try:
        job = VideoJob(slot)
    except Exception:
        slot.release()
        raise
    try:
        yield job
    finally:
        await job.finish()


def stage_video(source, destination: Path):
    with destination.open("wb") as target:
        shutil.copyfileobj(source, target)


@router.post(
    "/api/detect-video",
    max_body_size=MAX_VIDEO_BYTES + 64 * 1024,
    form_limits={"max_files": 1, "max_fields": 2, "max_part_size": 128},
    response_class=StreamingResponse,
    responses={200: {"content": {"application/x-ndjson": {}}}},
)
async def detect_video(
    request: Request,
    job: Annotated[VideoJob, Depends(video_job)],
    file: Annotated[UploadFile, File(description="One MP4 or WebM video")],
    confidence: Annotated[float, Form(ge=0, le=1)] = 0.45,
    frame_skip: Annotated[FrameSkip, Form()] = 2,
):
    if request.app.state.model is None:
        raise HTTPException(503, "Model is not ready.")
    if file.size is not None and file.size > MAX_VIDEO_BYTES:
        raise HTTPException(413, "Video exceeds 25 MiB.")

    try:
        format_name = media_format(await file.read(4096))
        await file.seek(0)
        await to_thread.run_sync(stage_video, file.file, job.path)
        await file.close()
        job.start(format_name, request.app.state.model_path, confidence, frame_skip)
        first = await job.event(request)
        if first["type"] == "error":
            raise VideoError(first["status"], first["message"])
    except VideoError as error:
        raise HTTPException(error.status, str(error)) from error

    async def stream():
        event = first
        while True:
            if event["type"] != "progress":
                await job.finish()
                yield json.dumps(event) + "\n"
                return
            yield json.dumps(event) + "\n"
            try:
                event = await job.event(request)
            except VideoError as error:
                event = {"type": "error", "status": error.status, "message": str(error)}

    return StreamingResponse(stream(), media_type="application/x-ndjson", headers={"Cache-Control": "no-store"})
