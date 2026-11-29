![PotholeAI Logo](Website/public/assets/icon.svg)

# PotholeAI — Real-Time Road Pothole Detection & Hazard Inspection Platform

**FAST-NUCES Lahore | Artificial Intelligence Course Project (Group 1 — F26-1, 2026)**  
Built with **React 19, TypeScript, Tailwind CSS v4, Framer Motion, FastAPI, and Ultralytics YOLO26m**

---

## Team Members
* **Muhammad Talha (`24L-3018`)** — Group Lead, Technical Report & Frontend UI/UX
* **Kashif Abbas (`24L-3088`)** — FastAPI Backend, Model Integration & Object Tracking
* **Ramsha Khalid (`24L-3052`)** — GitHub Repository Management & Documentation
* **Zuhar Faisal (`24L-3068`)** — System Architecture Diagrams, Demo Video & QA Testing

---

## Project Links & Deliverables
* **Demonstration Video:** [Watch Project Demo Video](PASTE_DEMO_VIDEO_LINK_HERE)
* **Final Technical Report:** [`F26-1.pdf`](F26-1.pdf)
* **Training & Evaluation Notebook:** [`F26-1.ipynb`](F26-1.ipynb)

---

## Overview
**PotholeAI** is an end-to-end computer vision web application designed to detect and track road potholes across South Asian road conditions. Users can upload road photos, capture camera stills, or scan dashcam videos (up to 60 seconds). The React frontend sends media to a local **FastAPI** backend running **YOLO26m** (`800×800`), which detects potholes, tracks unique craters across video frames without double-counting, flags overlapping boxes, and generates concise AI road-condition summary cards.

### System Architecture
![How The Model Was Built](Website/docs/ARCHITECTURE_DIAGRAM_FILENAME.png)
![How The Website Works](Website/docs/ARCHITECTURE_DIAGRAM_FILENAME.png)

---

## Key Features & Controls
* **Multi-Mode Road Scanner:** Supports road images (`.jpg`, `.png`), live camera captures, and dashcam video clips (`.mp4`) with a **Before / After** comparison toggle.
* **Smooth Per-Frame Video Tracking:** Uses Kalman-filter object tracking (`persist=True`) with two-threshold hysteresis so bounding boxes stay locked onto moving potholes and each unique pothole is counted once.
* **Smart Detection Checklists:**
  * *Image Scans:* Displays total potholes detected, possible duplicate/overlapping boxes, average certainty percentage, and percentage of road area damaged.
  * *Video Scans:* Displays unique potholes detected, frames with damage, worst frame count, average certainty, and total frames checked.
* **Interactive Inference Settings:**
  * *Confidence Threshold Slider:* Adjusts detection sensitivity live to filter out weak guesses or catch smaller distant potholes.
  * *Frame Sampling Control:* Supports **Auto (Recommended)** or manual frame steps to balance tracking smoothness and speed.
* **AI Summary Cards & Results Export:** Generates 2–4 concise, plain-English road insight cards via the Gemini API and lets users download annotated results.

### Web Application Preview
![Photo Detection Demo](Website/docs/PHOTO_DEMO_SCREENSHOT.png)

![Video Tracking Demo](Website/docs/VIDEO_DEMO_SCREENSHOT.png)

---

## Model Performance (`YOLO26m` @ 800px)
Trained for 100 epochs at **800×800** resolution on our curated **3,214-image South Asian road dataset** (`2,253` train, `642` validation, `319` unseen test images), specifically engineered to detect true potholes while ignoring manhole covers and dark shadows.

### Final Validation & Test Metrics (`YOLO26m`)
* **Validation Set (`642` images, best checkpoint Epoch 97):** `78.88%` mAP@50 • `79.21%` Precision • `72.48%` Recall • `49.79%` mAP@50–95 • Peak F1 `0.76` at `0.385` confidence.
* **Unseen Test Set (`319` images):** `77.7%` mAP@50 • `84.9%` Precision • `66.1%` Recall • `74.3%` F1 Score.

### Model Progression Across Experiments
| Model Version | Dataset Images | Resolution | Test mAP@50 | Precision | Recall | F1 Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Baseline (`YOLOv8n`) | 570 | 640×640 | 53.1% | 67.5% | 60.1% | 63.6% |
| Expanded Dataset (`YOLOv8s`) | 3,214 | 640×640 | 76.95% | 84.18% | 65.81% | 73.87% |
| **Final Model (`YOLO26m`)** | **3,214** | **800×800** | **77.7%** | **84.9%** | **66.1%** | **74.3%** |

---

## Repository Structure
```text
PotholeAI/
├── README.md                  # Project documentation, metrics & setup guide
├── F26-1.pdf                  # Final consolidated technical report
├── F26-1.ipynb                # Google Colab training & evaluation notebook
└── Website/                   # Full-stack web application
    ├── backend/               # FastAPI server, YOLO26m weights & video tracking
    ├── src/                   # React 19 + TypeScript + Tailwind CSS v4 frontend
    ├── public/assets/         # App icons & static UI assets (icon.svg)
    ├── docs/                  # Architecture diagrams & web app demo screenshots
    ├── index.html             # Frontend entry HTML
    ├── package.json           # Node.js dependencies & scripts
    └── vite.config.ts         # Vite bundler configuration
```

---

## How to Run Locally

### Prerequisites
* **Python 3.10+** (for the FastAPI + YOLO26m backend)
* **Node.js 18+** and **npm** (for the React + Vite frontend)

### 1. Clone the Repository
```bash
git clone PASTE_YOUR_GITHUB_LINK_HERE
cd PotholeAI/Website
```

### 2. Start the FastAPI Backend
1. Navigate into the backend folder and install Python dependencies:
   ```bash
   cd backend
   pip install -r requirements.txt
   ```
2. *(Optional)* Copy `.env.example` to `.env` in `Website/` (or `Website/backend/`) and add your `GEMINI_API_KEY` for AI summary cards (built-in fallback summaries work automatically without an API key).
3. Ensure the trained `YOLO26m` weights file (`best.pt`, `44.0 MB`) is placed inside `Website/backend/` as configured, then start the API server:
   ```bash
   uvicorn main:app --reload --port 8000
   ```

### 3. Start the React Frontend
1. Open a second terminal inside `PotholeAI/Website` and install Node packages:
   ```bash
   npm install
   ```
2. Launch the development server:
   ```bash
   npm run dev
   ```
3. Open the local URL shown in your terminal (typically `http://localhost:5173`), upload a road photo or dashcam video, and inspect the detections.
