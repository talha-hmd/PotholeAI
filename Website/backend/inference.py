import os
from pathlib import Path

from pydantic import BaseModel


class Detection(BaseModel):
    class_id: int
    class_name: str
    confidence: float
    bbox: tuple[float, float, float, float]


class DetectionResult(BaseModel):
    width: int
    height: int
    count: int
    detections: list[Detection]


class ImageScanResult(DetectionResult):
    stats: dict[str, int | float | None]
    summary: list[dict[str, str]]


def load_model(model_path: Path):
    if model_path.suffix.lower() != ".pt" or not model_path.is_file():
        raise ValueError("MODEL_PATH must point to a local .pt checkpoint.")

    os.environ.setdefault("ULTRALYTICS_SAFE_LOAD", "true")
    os.environ.setdefault("YOLO_AUTOINSTALL", "false")
    os.environ.setdefault("YOLO_OFFLINE", "true")
    from ultralytics import YOLO

    model = YOLO(str(model_path), task="detect")
    if model.task != "detect":
        raise ValueError("The checkpoint must be an object detection model.")
    return model


def predict(model, image, confidence: float) -> DetectionResult:
    (result,) = model.predict(
        source=image, imgsz=800, conf=confidence, device="cpu", quantize=32, verbose=False
    )
    height, width = result.orig_shape
    boxes = result.boxes
    prediction_rows = zip(
        boxes.cls.tolist(), boxes.conf.tolist(), boxes.xyxy.tolist(), strict=True
    )
    detections = [
        Detection(
            class_id=int(class_id),
            class_name=result.names[int(class_id)],
            confidence=score,
            bbox=bbox,
        )
        for class_id, score, bbox in prediction_rows
    ]
    return DetectionResult(width=width, height=height, count=len(detections), detections=detections)
