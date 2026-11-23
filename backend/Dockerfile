FROM python:3.11.18-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MODEL_PATH=/models/best.pt \
    YOLO_CONFIG_DIR=/tmp/potholeai-ultralytics \
    YOLO_AUTOINSTALL=false \
    YOLO_OFFLINE=true \
    ULTRALYTICS_SAFE_LOAD=true \
    OMP_NUM_THREADS=2 \
    MKL_NUM_THREADS=2 \
    UVICORN_HOST=0.0.0.0 \
    UVICORN_PORT=8000

WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir /models

COPY backend/requirements.txt backend/requirements.txt
# Install CPU Torch first, then use an OpenCV release with Linux Arm64 wheels.
RUN python -m pip install --no-cache-dir --only-binary=:all: \
      --index-url https://download.pytorch.org/whl/cpu torch==2.13.0+cpu torchvision==0.28.0+cpu \
    && python -m pip install --no-cache-dir --only-binary=:all: \
      -r backend/requirements.txt opencv-python==4.12.0.88 \
    && python -m pip check

COPY backend/*.py backend/
USER 10001:10001
RUN python -c 'import av, cv2, torch, torchvision, ultralytics; from backend.main import app; assert torch.version.cuda is None'

EXPOSE 8000
CMD ["python", "-m", "uvicorn", "backend.main:app", "--workers", "1", "--proxy-headers"]
