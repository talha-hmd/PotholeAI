# PotholeAI detection API

Use a Python 3.11 virtual environment and keep the trained checkpoint at
`backend/models/best.pt`. Run these commands from the repository root. In the existing Windows
verification environment, use `.\.model-verification.local\Scripts\python.exe`
in place of `python` and skip the CPU wheel install.

```sh
python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.13.0+cpu torchvision==0.28.0+cpu
python -m pip install -r backend/requirements.txt
python -B -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --workers 1
```

For custom settings, copy `backend/.env.example` to `backend/.env` or set the
variables in the process environment. Process variables take precedence.

| Variable | Purpose and default |
| --- | --- |
| `MODEL_PATH` | Absolute path or path relative to `backend/`. Local default is `models/best.pt`. |
| `CORS_ORIGINS` | Comma-separated exact browser origins, including scheme and port as applicable, without trailing slashes. Defaults to an empty list. |
| `SCAN_RATE_PER_IP` | Positive integer. Defaults to 12 admitted scan requests per IP in a 60-second window. |
| `SCAN_RATE_GLOBAL` | Positive integer. Defaults to 60 admitted scan requests across all clients in the same window. |

The API worker loads one model at startup and runs CPU inference at
`imgsz=800`. Both scan routes share the rate budgets and one scan slot, including
upload and worker cleanup. API processes sharing the same local temporary
directory share the scan lock. Busy and rate-limited requests return HTTP 429
with `Retry-After`. On Windows, a new image scan needs 768 MiB of available RAM
and commit headroom, and a new video scan needs 1.5 GiB. The video worker also
checks for falling headroom and honors Windows Job Object per-process commit
limits. Low memory returns HTTP 503 or a streamed error. Health checks are
outside these limits. Run one API worker because the rate budgets are
process-local. See the [free deployment guide](../docs/DEPLOYMENT.md)
for the container and trusted proxy settings.

## Endpoints

- `GET /health` returns `{"ready": true}` when startup loads the model. It
  returns HTTP 503 and `{"ready": false}` if loading fails. Check server logs
  for the cause and restart after correcting the model configuration.
- `POST /api/detect` accepts multipart form data with one `file` and an
  optional `confidence` from 0 to 1 (default `0.45`). The response contains
  `width`, `height`, `count`, and `detections`. Each detection contains
  `class_id`, `class_name`, `confidence`, and a `bbox` in `[x1, y1, x2, y2]`
  format. Box coordinates and dimensions refer to the original image pixels
  after applying any EXIF orientation.
- `POST /api/detect-video` accepts multipart `file` (MP4 or WebM),
  `confidence` (0 to 1, default 0.45), and `frame_skip` (`auto` or 0 to 10,
  default 1 for API callers that omit it). Frame Skip 0 checks every frame and
  Frame Skip 1 checks frames 0, 2, 4, and so on. Auto samples up to 40 frames using the actual decoded frame
  count and includes the first and final frames. The response is
  `application/x-ndjson` with one JSON object per line. Progress objects have
  `type: "progress"`, `processed`, `total`, and `frame_interval` (the stride
  in decoded frames). The terminal result has `width`, `height`, `duration`,
  `frame_interval`, `frames`, `stats`, `summary`, and an optional
  `export_token`. Auto may use a shorter interval for the last sample.
  Each frame has a `timestamp` in playback seconds and `detections` in the
  same format as the image API. Video coordinates use the original video
  pixels after display rotation. Validation failures return an HTTP error.
  Errors after streaming begins are terminal objects with `type: "error"`,
  `status`, and `message`.
- `GET /api/video-export/{token}` downloads the annotated H.264 MP4. The
  silent export is available for up to 15 minutes. The service keeps at most
  four exports of up to 50 MiB each. Treat the link as private.

The API accepts JPEG, PNG, and WebP up to 10 MiB and 20 megapixels. It processes
the first frame of an animated image. Open `http://127.0.0.1:8000/docs` to try
the endpoints interactively or run this smoke test on Windows.

```sh
curl.exe http://127.0.0.1:8000/health
curl.exe -F "file=@public/assets/many-potholes-on-road.webp" -F "confidence=0.45" http://127.0.0.1:8000/api/detect
```

Video limits are **25 MiB, 60 seconds, 60 fps, 3,600 decoded frames, and up to
1920 × 1080 pixels** in landscape or portrait. The sample limit is **40 in
Auto or 60 in Manual**. Choose Auto, shorten the clip, or increase Manual Frame
Skip if its sample count is too high. Run a single
API worker to enforce the one-video-at-a-time limit for the service. The video
processor loads its own CPU copy of the model and is stopped on disconnect
or after the **120-second** processing deadline. Completed scan results are
returned even if the annotated export times out. The player uses tracked IDs
to fill short gaps. Long sample gaps can show brief periods without boxes.
Track counts are estimates. They can change if a pothole is lost and found
again. Video inference uses the clip’s longest side up to an 800-pixel target.
Summary cards are generated locally from scan statistics. Uploaded files and
exports are temporary.

```sh
curl.exe -N -F "file=@road-clip.mp4" -F "confidence=0.45" -F "frame_skip=2" http://127.0.0.1:8000/api/detect-video
```

## Connect the React scanner

1. Copy the root `.env.example` to `.env.local` and set `VITE_API_BASE_URL`
   to the API base URL, such as `http://127.0.0.1:8000`. Restart Vite after
   changing the value. Set the URL before building the frontend because Vite
   includes it in the browser bundle.
2. Copy `backend/.env.example` to `backend/.env` and include the frontend's
   exact origin in `CORS_ORIGINS`. The example includes both local Vite URLs.
   Start the backend and check `GET /health`.
3. Run `npm run dev` from the repository root and open the scanner. Choose a
   JPEG, PNG, WebP, MP4, or WebM file, or take a camera photo. To apply new scan
   settings to a completed file, use the rescan button in Results.

Scans send the selected file to the configured API. Video boxes follow the
most recent sampled frame in the inline player. Counts describe individual
frames, and the report lists their timestamps. Tracking, native fullscreen
overlays, and mirrored display transforms are outside the video scan's scope.
Animated images are analyzed using their first frame.
