# PotholeAI complete setup and user guide

Run PotholeAI on a Windows computer from a fresh copy of the GitHub repository. Use **PowerShell** in VS Code for the commands in this guide. Sections 2–8 cover first-time setup. Section 9 explains how to use the scanner.

**Contents**

1. [Project introduction](#1-project-introduction)
2. [Requirements](#2-requirements)
3. [Download and open the project](#3-download-and-open-the-project)
4. [Obtain the trained model](#4-obtain-the-trained-model)
5. [Install the frontend dependencies](#5-install-the-frontend-dependencies)
6. [Install the backend dependencies](#6-install-the-backend-dependencies)
7. [Configure the local environment](#7-configure-the-local-environment)
8. [Run the complete project](#8-run-the-complete-project)
9. [Use the website](#9-use-the-website)
10. [How the system works](#10-how-the-system-works)
11. [Troubleshoot common errors](#11-troubleshoot-common-errors)
12. [Final verification checklist](#12-final-verification-checklist)
13. [Team handover](#13-team-handover)

## 1. Project introduction

PotholeAI is a university AI project that helps inspect road images and short videos for potholes. The website accepts JPEG, PNG, WebP, MP4, and WebM files, and can take a still photo with your camera.

The React website displays the file preview. When you scan, it sends the selected file to FastAPI on your computer. FastAPI runs the trained YOLO26m model and returns the locations and confidence scores of its predictions. The website draws the boxes and lets you compare images, review results, and download a text report.

The homepage’s animated demonstration and model validation figures provide context. Open **Scan Road** or **Scan Road Now** to run the model on your own file.

## 2. Requirements

| What you need | Recommended setup |
| --- | --- |
| Computer | 64-bit Windows 10 or 11 on an Intel or AMD PC. The verified setup used Windows x64. Windows on Arm was outside the verification scope. |
| RAM and storage | Plan for **8 GB RAM**, with **16 GB preferred** for video and other apps running at the same time. Start with **10 GB of free disk space** for packages, downloads, and temporary uploads. These are planning estimates. |
| Editor | Install VS Code. On Windows, enable the installer’s **Add to PATH** option if you want to open folders with `code .`. [VS Code download](https://code.visualstudio.com/download) |
| Git | Install Git for Windows so you can clone the repository and receive updates. [Git for Windows download](https://git-scm.com/download/win) |
| Python | Use **64-bit Python 3.11**. The local regression environment used **3.11.18**. Python.org provides a standalone Windows x64 installer for **3.11.9**. That installer was not used in the regression test. The pinned Torch and torchvision CPU wheels are published for Windows x64 and Python 3.11. [Python 3.11.9 release and installer](https://www.python.org/downloads/release/python-3119/) · [Torch CPU wheels](https://download.pytorch.org/whl/cpu/torch/) · [torchvision CPU wheels](https://download.pytorch.org/whl/cpu/torchvision/) |
| Node.js and npm | Install **Node.js 22.x** with its bundled npm. The local regression environment used **Node.js 22.23.5** and **npm 10.9.9**. Choose the Windows x64 installer for a 22.x release. [Node.js 22 downloads](https://nodejs.org/en/download/archive/v22) |
| Browser and media | Use Chrome for the walkthrough. A webcam is needed for camera capture. Use road media you have permission to process and share. [Chrome download](https://www.google.com/chrome/) |
| Internet access | Needed to clone the repository, obtain the checkpoint from the lead, and install dependencies. The scanner and model communicate locally once set up. |

After installing the tools, close and reopen VS Code. Open **Terminal → New Terminal** and choose **PowerShell** if needed. Run these commands one at a time. Each should print its version.

```powershell
code --version
git --version
py -3.11 --version
py -3.11 -c "import struct; print(struct.calcsize('P') * 8)"
node --version
npm.cmd --version
```

Expect `Python 3.11.x`, `64` for the Python bit width, and `v22.x.x` for Node.js. If `py` is unavailable and `python --version` shows Python 3.11, use `python` in place of `py -3.11` in the setup commands. If `code` is unavailable, open VS Code from the Start menu. Check Chrome under **Help → About Google Chrome**. See [troubleshooting](#11-troubleshoot-common-errors) for missing commands.

## 3. Download and open the project

These commands clone `main` into a folder named `PotholeAI` under your Windows user folder. If your team uses a private repository, sign in with the GitHub account that has been granted access. If you already have a copy, open that folder and use the [safe update instructions](#13-team-handover).

```powershell
Set-Location -LiteralPath $HOME
git clone --branch main https://github.com/talha-hmd/PotholeAI.git
Set-Location -LiteralPath (Join-Path $HOME 'PotholeAI')
code -n .
```

`git clone` downloads the source. The second `Set-Location` enters the repository. `code -n .` opens it in VS Code. You can also use **File → Open Folder** and select `PotholeAI`.

In the new VS Code terminal, check where you are.

```powershell
Set-Location -LiteralPath '.\Website'
Get-Location
git branch --show-current
Test-Path -LiteralPath '.\package.json' -PathType Leaf
Test-Path -LiteralPath '.\backend\requirements.txt' -PathType Leaf
```

Expect a path ending in `PotholeAI\Website`, branch `main`, and `True` for both files on a new clone. In this guide, **project root** means `Website/`. Run installation and startup commands there. If you cloned elsewhere, use your actual `Website` path in the startup blocks.

| What you see | What it contains |
| --- | --- |
| `src/` | The React website and its scanner. |
| `backend/` | FastAPI, model loading, video processing, and Python dependencies. |
| `public/assets/` | Website media, including `many-potholes-on-road.webp`, a sample image for testing. |
| `package.json` and `package-lock.json` | npm commands and locked frontend dependency versions. |
| `.env.example` and `backend/.env.example` | Copyable local settings for the website and API. |
| `docs/` | Guides and reference screenshots. |

## 4. Obtain the trained model

Ask the project lead for the trusted **`best.pt`** checkpoint from **`yolo26m_v2_100ep_800px`**. Git excludes the model, so a fresh clone will need this file separately. Use your team’s approved sharing method and keep the file out of GitHub.

From the project root, create the model folder.

```powershell
New-Item -ItemType Directory -Path '.\backend\models' -Force | Out-Null
```

In File Explorer, copy the checkpoint into that folder and name it `best.pt`. The final path must be **`backend/models/best.pt`**. In File Explorer, turn on **View → Show → File name extensions** if you need to confirm that the file does not end in `.pt.pt`.

```powershell
Test-Path -LiteralPath '.\backend\models\best.pt' -PathType Leaf
Get-Item -LiteralPath '.\backend\models\best.pt' | Select-Object Name, Length
Get-FileHash -Algorithm SHA256 -LiteralPath '.\backend\models\best.pt' | Select-Object -ExpandProperty Hash
git check-ignore -- backend/models/best.pt
git ls-files -- '*.pt' '*.pth'
```

Expect `True`, `best.pt`, and **44,032,281 bytes** for the verified checkpoint. Its SHA-256 checksum is shown below. `git check-ignore` should print `backend/models/best.pt`. `git ls-files` should print nothing. Ask the lead to confirm the file if its size or checksum differs.

```text
6F1D831FC60FBC04D9C8860F1CCA0ECBC32C19A11FEFF0F52424F1D43AF035A2
```

## 5. Install the frontend dependencies

Complete the Node.js installation in [step 2](#2-requirements) first. In the project root, run the following. `npm.cmd` uses the Windows command launcher, which works even when PowerShell blocks `npm.ps1`.

```powershell
node --version
npm.cmd --version
npm.cmd ci
```

`npm ci` installs the versions from `package-lock.json` into `node_modules`. Wait for it to finish and return to the prompt. Continue to the backend installation and environment setup before launching the scanner. The Vite command in [step 8](#8-run-the-complete-project) serves the website at **`http://127.0.0.1:5173/`**.

## 6. Install the backend dependencies

### 6.1 Create and activate a project environment

From the project root, create `.venv`. It keeps this project’s Python packages separate from other projects.

```powershell
py -3.11 -m venv .venv
& .\.venv\Scripts\Activate.ps1
python --version
python -m pip --version
```

Expect Python `3.11.x` and a pip location inside `.venv`. PowerShell usually also shows `(.venv)` at the start of the prompt.

If PowerShell blocks `Activate.ps1`, use the environment’s interpreter directly. In the commands below, replace the first `python` on each line with `& '.\.venv\Scripts\python.exe'`. This works without activation.

### 6.2 Install CPU PyTorch, then the remaining packages

Run these lines in order. The first pulls the CPU builds from the official PyTorch index. The second installs the rest of the pinned backend requirements, including FastAPI, Ultralytics, Pillow, and PyAV.

```powershell
python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.13.0+cpu torchvision==0.28.0+cpu
python -m pip install -r .\backend\requirements.txt
python -m pip check
python -c "import torch, torchvision, ultralytics, av; print('Torch', torch.__version__); print('Torchvision', torchvision.__version__); print('Ultralytics', ultralytics.__version__); print('PyAV', av.__version__); print('Torch CUDA build', torch.version.cuda)"
```

Expect `No broken requirements found.`, Torch `2.13.0+cpu`, torchvision `0.28.0+cpu`, Ultralytics `8.4.215`, PyAV `18.1.1`, and `Torch CUDA build None`. This setup uses the CPU and requires no NVIDIA GPU or CUDA installation. Check [step 11](#11-troubleshoot-common-errors) before changing any package version if an install fails.

## 7. Configure the local environment

Create the two local settings files from their examples. The checks in this block preserve any settings files that already exist.

```powershell
if (-not (Test-Path -LiteralPath '.\.env.local')) {
    Copy-Item -LiteralPath '.\.env.example' -Destination '.\.env.local'
}
if (-not (Test-Path -LiteralPath '.\backend\.env')) {
    Copy-Item -LiteralPath '.\backend\.env.example' -Destination '.\backend\.env'
}
```

Open the files in VS Code and confirm the values below. The leading dot is part of the filename. Save each file as plain text.

**`.env.local` in the project root**

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8000
```

**`backend/.env` inside `backend`**

```dotenv
MODEL_PATH=models/best.pt
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
SCAN_RATE_PER_IP=12
SCAN_RATE_GLOBAL=60
```

| Setting | What it controls |
| --- | --- |
| `VITE_API_BASE_URL` | The backend address used by the browser. Set the base URL without `/api/detect`. Vite reads it on startup and includes it in the browser bundle. |
| `MODEL_PATH` | The checkpoint path. `models/best.pt` is relative to `backend/`. An absolute path also works. |
| `CORS_ORIGINS` | The website addresses the API allows browsers to use. Each origin includes its scheme, host, and port. Use commas between entries and omit trailing slashes. Without this setting the API’s allowlist is empty. |
| `SCAN_RATE_PER_IP` and `SCAN_RATE_GLOBAL` | Optional positive integer limits, with defaults of 12 scan requests per IP and 60 overall in a 60-second window. |

These values suffice for local use. Restart Vite after editing `.env.local` and restart FastAPI after editing `backend/.env`. A value already set in the terminal environment can take precedence over a settings file. Keep local `.env` files and credentials out of Git. Anything prefixed with `VITE_` can be seen by the browser, so put only public values such as the local API URL there.

## 8. Run the complete project

Use two PowerShell terminals in VS Code. Leave both running while you use the scanner.

### 8.1 Terminal 1 — FastAPI backend

```powershell
Set-Location -LiteralPath (Join-Path $HOME 'PotholeAI\Website')
& .\.venv\Scripts\Activate.ps1
python -B -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --workers 1
```

This starts the API in the project environment and binds it to your computer’s loopback address. Use one worker so the model and local scan limits work as intended. The terminal should show application startup and the address `http://127.0.0.1:8000`. If activation is blocked, use this command from the project root.

```powershell
& '.\.venv\Scripts\python.exe' -B -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --workers 1
```

Open [the health check](http://127.0.0.1:8000/health) in Chrome, or run the next line in an idle terminal. Expected response `{"ready":true}`. This confirms the backend loaded the model.

```powershell
curl.exe -fsS http://127.0.0.1:8000/health
```

### 8.2 Terminal 2 — React website

Use the **+** button in the VS Code terminal panel for a second PowerShell terminal.

```powershell
Set-Location -LiteralPath (Join-Path $HOME 'PotholeAI\Website')
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

This runs the repository’s `dev` script and fixes the Vite address so it matches your CORS settings. Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) in Chrome. The API address is [http://127.0.0.1:8000](http://127.0.0.1:8000). The API also provides an interactive reference at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

## 9. Use the website

### 9.1 Scan a road photo

1. Click **Scan Road** in the navigation bar or **Scan Road Now** near the bottom of the page.
2. In **Upload**, click **Click to select files** or drag a file into the scanner. For a first test, choose `public/assets/many-potholes-on-road.webp`.
3. The first selected item scans automatically. If you added multiple files, select an item in the queue to scan it or return to its result. Remove individual files or use **Clear all** when you want a fresh queue.
4. Look for red boxes around possible potholes. The percentage beside each box is the model’s confidence for that prediction. An empty scan can show **No potholes detected**. Use your judgment when interpreting either outcome.

Use JPEG, PNG, or WebP up to **10 MiB** and **20 megapixels**. For animated images, the API analyzes the first frame.

### 9.2 Take a camera photo

1. Open the scanner and select **Camera**.
2. If Chrome asks, allow camera access for the local site. Wait for live video to appear.
3. Point the camera at a road scene or a sample road photo and press the round **Take photo** button.
4. The scanner adds a still image to the queue and scans it. Only the captured still is sent to the backend. The live preview stays in the browser.

### 9.3 Scan a short video

1. Select **Upload** and choose an MP4 or WebM video. Start with a two- to four-second clip.
2. Watch scan progress in **Results** or on the preview. Click **Cancel scan** to stop. Use **Scan video** to start the scan again, or **Retry scan** after an error.
3. After the scan, use the inline player to play or seek. Boxes follow the latest processed frame at or before the current playback time. The report lists timestamps in seconds. Results describe the sampled frames, so a pothole seen in several frames can appear several times in the report.

| Video limit | Current value |
| --- | --- |
| Container type | MP4 or WebM with one supported video track. The file must also decode correctly. |
| File size | Up to **25 MiB**. |
| Duration and frame rate | Up to **60 seconds** and **60 fps**, with a maximum of **3,600 decoded frames**. |
| Resolution | Longest side up to **1,920 pixels**, with at most **2,073,600 pixels** in each frame. That fits 1920 × 1080 landscape or portrait. |
| Sampled frames | Up to **40** in Auto or **60** in Manual. |
| Processing timeout | The worker has **120 seconds** after upload staging. The scanner allows **225 seconds** for upload, processing, and response delivery. If detection completes before the export deadline, the scan results remain available even if the MP4 times out. |

Use the inline player to see the overlays. The current player has no overlay in native video fullscreen. Mirrored video orientation is unsupported.

### 9.4 Adjust settings and review results

- **Confidence Threshold.** The default is `0.45`. Increasing it keeps only higher-confidence detections. The website slider ranges from `0.10` to `0.95`. After a change, use **Scan with new threshold** for a photo or **Scan with new settings** for a video to apply it to a completed scan.
- **Frame Sampling.** New videos use **Auto (Recommended)**. The backend validates the video, then reports the interval and sample count in Settings. Auto uses the decoded frame count and includes the first and last frames. Select **Manual** to use Frame Skip. The initial value `1` checks frames 0, 2, 4, and so on. A setting of `0` checks every frame, up to the manual sample limit. If Manual exceeds the limit, switch to Auto, shorten the clip, or increase Frame Skip.
- **Before/After.** Select a scanned image, toggle **Before/After**, and drag the divider to compare the original with the view that has boxes. Video uses its inline overlays.
- **Results and Summary.** **Results** shows progress and scan details. Hover, focus, or tap a checklist item for an explanation. **Summary** shows short cards generated locally from the results. On a narrow screen, use **View Results & Settings** to reach the panel and **Back to Scanner** to return.
- **Download Results.** Use **Download Results** or the queue download icon for a text report. Video reports list detections by timestamp and give an estimated pothole count based on tracker IDs. Use **Download annotated video** in Results to save a silent MP4 with boxes. The export is temporary and may expire after 15 minutes or when newer exports replace it.

## 10. How the system works

```mermaid
flowchart LR
    Browser[React scanner in Chrome] -->|Image, camera still, or video| API[FastAPI on localhost]
    API -->|Prepared image or sampled frames| Model[YOLO26m on CPU]
    Model -->|Boxes and confidence scores| API
    API -->|Image results or video progress and results| Browser
```

1. The browser keeps previews locally and sends the selected media with the confidence setting. For video, it also sends Auto or the Manual Frame Skip value.
2. FastAPI checks the upload and starts the appropriate scan. The image model is loaded when the API starts. A video job runs in a separate process with a copy of the model.
3. YOLO26m uses an 800-pixel target for images and up to 800 pixels for video. The API returns box coordinates in the original media’s pixel space, accounting for supported orientation.
4. React scales the boxes to the preview. For video, it reads progress and frame results as newline-delimited JSON, meaning one message per line, and uses timestamps to display the boxes during playback.

| File | Role |
| --- | --- |
| [`src/main.tsx`](../src/main.tsx) and [`src/App.tsx`](../src/App.tsx) | Start React and open the scanner from the landing page. |
| [`src/components/ScannerModal.tsx`](../src/components/ScannerModal.tsx) | Handles uploads, camera capture, queue selection, playback, overlays, scan settings, and reports. |
| [`src/components/hooks/use-image-upload.ts`](../src/components/hooks/use-image-upload.ts) | Handles file picker changes and optional local preview URLs. |
| [`src/lib/scannerApi.ts`](../src/lib/scannerApi.ts) | Sends browser requests and reads image results and streamed video progress. |
| [`src/components/StatsSection.tsx`](../src/components/StatsSection.tsx) and [`src/components/PotholeDetectionDemo.tsx`](../src/components/PotholeDetectionDemo.tsx) | Show the project’s validation figures and the homepage illustration. |
| [`backend/main.py`](../backend/main.py) | Configures FastAPI, model readiness, CORS, and image detection. |
| [`backend/inference.py`](../backend/inference.py) | Loads the trusted checkpoint and runs predictions on CPU. |
| [`backend/video.py`](../backend/video.py) | Validates and samples videos, streams progress and results, and cleans up temporary video files. |
| [`backend/request_limits.py`](../backend/request_limits.py) | Enforces scan rate and concurrency limits before parsing uploads. |
| [`vite.config.ts`](../vite.config.ts) and [`package.json`](../package.json) | Define the frontend tool settings and npm commands. |
| [`backend/requirements.txt`](../backend/requirements.txt) and [`.gitignore`](../../.gitignore) | Pin the direct Python dependencies and keep local dependencies, configuration, and weights out of Git. |

## 11. Troubleshoot common errors

### 11.1 A tool or dependency will not run

| Symptom | What to do |
| --- | --- |
| `node` or `npm` is not recognized | In a new PowerShell terminal, run `Get-Command node, npm.cmd -ErrorAction SilentlyContinue`. If the Node.js installer was just run, close all VS Code windows and open it again so it picks up PATH changes. Use `npm.cmd` in PowerShell. If the commands are still missing, check the [Node.js installation](#2-requirements). |
| `npm.ps1 cannot be loaded` | Use `npm.cmd ci` or `npm.cmd run dev` to select the Windows launcher. |
| Python or `py` is not recognized | Reopen VS Code. Check `py -3.11 --version` and `python --version` in PowerShell. If only the second works and shows 3.11, use `python -m venv .venv`. If neither works, use the official Python installer and check its PATH and launcher options. |
| `.venv\Scripts\Activate.ps1` cannot run | Check that you are in the project root and `.venv` exists. If the script is blocked, call `& '.\.venv\Scripts\python.exe'` directly as shown in steps 6 and 8. |
| `ModuleNotFoundError` | Run `python -m pip --version` and confirm the path contains `.venv`. With that environment active, rerun both install lines in [step 6](#6-install-the-backend-dependencies) in order. |
| pip reports no matching wheel or a failed download | Confirm 64-bit Python 3.11, the exact version pins, and internet access to the PyTorch index and PyPI. Retry the two install lines in order. If a campus network blocks the downloads, use an approved connection or ask the lead. |
| `npm ci` fails | Confirm Node.js 22, npm, the project root, and the presence of `package-lock.json`. If npm reports a network error, check your connection. If npm reports a lockfile mismatch, make sure `package.json` and `package-lock.json` come from the same revision and ask the lead about the mismatch. |

If you already have portable Node.js, its folder must be on the current terminal’s PATH. This optional block asks for the folder containing `node.exe` and `npm.cmd`, verifies both files, and adds the folder for that PowerShell session.

```powershell
$potholeNodeFolder = Read-Host 'Paste the folder path containing node.exe and npm.cmd (without quotes)'
if ((Test-Path -LiteralPath (Join-Path $potholeNodeFolder 'node.exe')) -and (Test-Path -LiteralPath (Join-Path $potholeNodeFolder 'npm.cmd'))) {
    $env:Path = "$potholeNodeFolder;$env:Path"
    node --version
    npm.cmd --version
} else {
    Write-Output 'Both node.exe and npm.cmd must be in the folder you enter.'
}
```

### 11.2 The API or website will not connect

1. **Missing model or `{"ready":false}`.** Check the API terminal for the model-load error, confirm the filename, and verify the path and checksum in [step 4](#4-obtain-the-trained-model). A relative `MODEL_PATH` starts inside `backend/`. Run `python -m pip check` in `.venv` if the log names a missing dependency. Stop and restart the API after the correction. The health endpoint should return HTTP 200 with `{"ready":true}` when it loads successfully.
2. **Scanner API is not configured.** Confirm that the project-root file is named `.env.local` and `VITE_API_BASE_URL=http://127.0.0.1:8000` is present. Restart Vite after saving.
3. **Could not reach the scanner API.** Check both terminals and open the API’s `/health` URL. If it works, confirm that `CORS_ORIGINS` in `backend/.env` includes the scheme, host, and port from Chrome’s website address. For the default URL that is `http://127.0.0.1:5173`. Leave off any path or trailing slash. Restart FastAPI after saving. A direct API request can succeed while CORS prevents Chrome from reading the same response.
4. **Port already in use.** Open an idle PowerShell terminal and run the command below to see which process owns port `8000` or `5173`. If it is an earlier copy of PotholeAI, stop it with **Ctrl+C** in its own terminal. Leave unrelated services running. If you choose a different backend port, update `VITE_API_BASE_URL`. If you choose a different frontend port, update `CORS_ORIGINS` to match the new website URL. Restart the service that reads the changed setting.

```powershell
Get-NetTCPConnection -LocalPort 8000,5173 -State Listen -ErrorAction SilentlyContinue |
    Select-Object LocalAddress, LocalPort, OwningProcess
```

To isolate the backend, send the sample image directly from an idle terminal at the project root. The output lists the dimensions and count. The verified local run returned 1200 × 1200 and 13 detections at `0.45`.

```powershell
$potholeScan = curl.exe -fsS -F 'file=@public/assets/many-potholes-on-road.webp' -F 'confidence=0.45' http://127.0.0.1:8000/api/detect | ConvertFrom-Json
$potholeScan | Select-Object width, height, count
```

To test the browser permission separately, send the API an `OPTIONS` request with the Vite origin. Look for HTTP 200 and `access-control-allow-origin: http://127.0.0.1:5173`. `Disallowed CORS origin` means the API’s current allowlist needs checking.

```powershell
curl.exe -i -X OPTIONS -H 'Origin: http://127.0.0.1:5173' -H 'Access-Control-Request-Method: POST' http://127.0.0.1:8000/api/detect
```

### 11.3 An upload or scan fails

| Symptom | What to do |
| --- | --- |
| Image or video cannot be decoded | Try the bundled road WebP first. For your own media, export a fresh JPEG, PNG, WebP, MP4, or WebM. Renaming an extension preserves the original file format, so use the export option in your editing tool. Check the size and video limits in [step 9](#9-use-the-website). |
| Video Auto mode returns HTTP 422 | In the browser’s Network tab, open the `/api/detect-video` response. If it identifies `frame_skip` and says `auto` must be an integer, restart FastAPI from the updated checkout using [step 8](#8-run-the-complete-project). Health can still report ready while an older API is running. |
| `60 sampled frames maximum` | Select **Auto**, shorten the video, or increase the Manual **Frame Skip** value and rescan. |
| Slow scan or timeout | Try the bundled image at the default threshold. Video requires decoding, a separate model load, and export encoding, so start with a short clip at lower resolution or use Auto. The scanner waits up to 60 seconds for an image request and 225 seconds for video. The backend’s video worker has its own 120-second limit. |
| `429` or another scan is in progress | Image, camera, and video scans share one slot. Wait for the running scan or cancel it. If a request returns `429` right after cancellation, allow a moment for cleanup and retry. |
| Not enough available memory | On Windows, close memory-heavy apps and retry. The scanner checks both available physical RAM and memory the operating system can still commit. |
| Camera unavailable or permission denied | Use the local Chrome address from step 8. Check the camera option in Chrome’s site permissions, Windows camera access for desktop apps, and whether another app is using the camera. An uploaded image is an alternative way to verify detection. |

## 12. Final verification checklist

- [ ] The website opens at `http://127.0.0.1:5173/` and **Scan Road** opens the scanner.
- [ ] `http://127.0.0.1:8000/health` returns `{"ready":true}`.
- [ ] The bundled road image returns detections, and the boxes stay aligned when you resize the browser.
- [ ] A clean test image, such as a plain gray PNG, shows **No potholes detected**.
- [ ] **Camera → Take photo** adds a captured still and produces a scan result.
- [ ] An MP4 or WebM under the limits scans. Progress appears, and boxes follow the video as you play or seek.
- [ ] Increasing **Confidence Threshold** and rescanning filters out lower-confidence predictions.
- [ ] Switching to **Manual**, changing **Frame Skip**, and rescanning a video updates the sampled frame count.
- [ ] **Before/After** works on a scanned image. **Results** and **Summary** reflect that scan.
- [ ] **Download Results** produces a readable `.txt` report. On a narrow Chrome window, **View Results & Settings** lets you open the same panel.

Optional developer checks from the project root after dependencies are installed.

```powershell
& '.\node_modules\.bin\tsc.cmd' --noEmit
& '.\.venv\Scripts\python.exe' -m pip check
npm.cmd run build
```

TypeScript should complete without errors. pip should report `No broken requirements found.` Vite should finish the production build and generate `dist/` for local use.

## 13. Team handover

**What comes from GitHub.** The merged `main` branch contains the frontend, backend, dependency files, configuration examples, sample road image, and deployment configuration. This guide describes a local setup.

**What the lead provides separately.** Each teammate needs the trusted `best.pt` checkpoint from the stated experiment. Every teammate creates their own `.venv`, `node_modules`, `.env.local`, and `backend/.env` by following this guide. Keep these, credentials, and local test uploads out of Git.

**How to update.** Stop both services first. In your own project folder, check your work and update `main` only if you have no edits to preserve. If Git reports a conflicting or diverged branch, ask the lead before proceeding.

```powershell
git status --short --branch
git switch main
git pull --ff-only origin main
```

`git pull --ff-only` updates the local branch only when it can move it directly forward. If the frontend lockfile changed, rerun `npm.cmd ci`. If backend requirements changed, use the team’s updated install instructions in the project environment. Compare any changed `.env.example` values with your own settings before restarting.

**How to stop and restart.** Press **Ctrl+C** in each service terminal to stop it. To run again later, open the same project folder and follow [step 8](#8-run-the-complete-project). Dependencies, settings, and the model can be reused between runs.

**Verification scope.** The merged GitHub tree matched the local files used for this guide. The previous Windows regression verified the API, image and video scans, camera capture using Chrome’s virtual camera, and desktop and mobile viewports. A fresh install from the standalone Python.org installer, a physical webcam, and a physical mobile device were unverified when this guide was prepared.
