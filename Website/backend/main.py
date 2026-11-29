import logging
import os
from asyncio import Lock as AsyncLock
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock
from typing import Annotated

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps, UnidentifiedImageError
from PIL.Image import open as open_image
from .inference import ImageScanResult, load_model, predict
from .request_limits import ScanLimits
from .scan_resources import IMAGE_HEADROOM, LOW_MEMORY_MESSAGE, is_memory_error, require_memory
from .scan_stats import image_stats, image_summary
from .video import router as video_router
from .video_export import VideoExports

BACKEND_DIR = Path(__file__).resolve().parent
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_IMAGE_PIXELS = 20_000_000
IMAGE_FORMATS = ("JPEG", "PNG", "WEBP")

logger = logging.getLogger(__name__)
inference_lock = Lock()
load_dotenv(BACKEND_DIR / ".env", interpolate=False)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.model = None
    app.state.video_slot = AsyncLock()
    model_path = BACKEND_DIR / os.getenv("MODEL_PATH", "models/best.pt")
    try:
        app.state.model = load_model(model_path)
        app.state.model_path = model_path.resolve()
    except Exception:
        logger.exception("Could not load the YOLO checkpoint.")
    with TemporaryDirectory(prefix="potholeai-exports-") as folder:
        app.state.video_exports = VideoExports(folder)
        try:
            yield
        finally:
            app.state.video_exports.close()


app = FastAPI(title="PotholeAI", lifespan=lifespan)
app.include_router(video_router)
app.add_middleware(
    ScanLimits,
    per_ip=int(os.getenv("SCAN_RATE_PER_IP", "12")),
    total=int(os.getenv("SCAN_RATE_GLOBAL", "60")),
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip() for origin in os.getenv("CORS_ORIGINS", "").split(",") if origin.strip()
    ],
    allow_methods=["GET", "POST"],
    expose_headers=["Retry-After"],
)


def decode_image(upload: UploadFile) -> Image.Image:
    try:
        # Keep Pillow's decoder so Ultralytics' HEIF fallback cannot run on uploads.
        with open_image(upload.file, formats=IMAGE_FORMATS) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise HTTPException(status_code=413, detail="Image exceeds 20 megapixels.")
            image.verify()
        upload.file.seek(0)
        with open_image(upload.file, formats=IMAGE_FORMATS) as image:
            return ImageOps.exif_transpose(image).convert("RGB")
    except Image.DecompressionBombError as error:
        raise HTTPException(status_code=413, detail="Image exceeds 20 megapixels.") from error
    except UnidentifiedImageError as error:
        raise HTTPException(status_code=415, detail="Upload a valid JPEG, PNG, or WebP image.") from error
    except (OSError, SyntaxError, ValueError) as error:
        raise HTTPException(status_code=422, detail="The image could not be decoded.") from error


@app.get("/health", responses={503: {"description": "Model unavailable"}})
async def health(request: Request, response: Response) -> dict[str, bool]:
    ready = request.app.state.model is not None
    if not ready:
        response.status_code = 503
    return {"ready": ready}


@app.post(
    "/api/detect",
    max_body_size=MAX_IMAGE_BYTES + 64 * 1024,
    form_limits={"max_files": 1, "max_fields": 1, "max_part_size": 128},
    responses={
        413: {"description": "Upload or image dimensions exceed the limit"},
        415: {"description": "Unsupported image format"},
        503: {"description": "Model unavailable"},
    },
)
def detect(
    request: Request,
    file: Annotated[UploadFile, File(description="One JPEG, PNG, or WebP image")],
    confidence: Annotated[float, Form(ge=0, le=1)] = 0.45,
) -> ImageScanResult:
    model = request.app.state.model
    if model is None:
        raise HTTPException(status_code=503, detail="Model is not ready.")
    if file.size == 0:
        raise HTTPException(status_code=422, detail="The uploaded file is empty.")
    if file.size is not None and file.size > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 10 MiB.")

    # Ultralytics reuses a mutable predictor across calls.
    try:
        require_memory(IMAGE_HEADROOM)
        with inference_lock, decode_image(file) as image:
            result = predict(model, image, confidence)
    except Exception as error:
        if not is_memory_error(error):
            raise
        raise HTTPException(503, LOW_MEMORY_MESSAGE, headers={"Retry-After": "5"}) from error
    stats = image_stats(result)
    return ImageScanResult(**result.model_dump(), stats=stats, summary=image_summary(result, stats))
