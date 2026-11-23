<div align="center">
  <img src="public/assets/icon.svg" alt="PotholeAI Logo" width="72" height="72" />
  <h1>PotholeAI</h1>
  <p><strong>Real-Time AI Pothole Detection & Road Hazard Inspection Platform</strong></p>
  <p>
    Built with React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lenis Smooth Scroll, and custom WebGL shaders.<br />
    <em>Group 1, FAST-NUCES Lahore — AI Course Project (2026)</em>
  </p>
</div>

---

## Overview

**PotholeAI** is a computer-vision web application that detects potholes in road images, camera stills, and short videos. The React scanner sends selected media to a FastAPI server running YOLO26m on CPU.

### Key Highlights
- **YOLO26m validation** · mAP@50 **78.88%**, precision **79.21%**, recall **72.48%**, mAP@50–95 **49.79%**, and peak F1 **0.76** at confidence **0.385**. The best checkpoint was epoch 97 of 100, trained at a size of 800 px.
- **Interactive Road Scanner Modal:**
  - Drag-and-drop multi-file upload queue for both **road images and videos** (`useImageUpload`) plus live **In-App Camera** capture.
  - **Gemini-Style WebGL Glyph Shimmer (`GlyphBackground`):** Custom WebGL fragment shader rendering animated glyph clouds and wave ripples while road media is being scanned.
  - **Interactive `Before / After` Split Comparison Slider:** Compare raw road frames against AI bounding-box detections with a spring-animated pill handle.
  - **Companion Analytics & Settings Panel:** Collapsible **`Settings`** (`Confidence Threshold` and `Frame Skip`), **`Results`**, and **`Summary`** cards show detections and video sampling results with downloadable reports.
- **Motion & Micro-Interactions:**
  - Scroll-morphing glassmorphic navbar that collapses into a floating circular menu trigger on scroll down.
  - Light-mode interactive hover grid background (`InteractiveGrid`), pointer-origin radial fill buttons (`OriginButton`), and `ShimmerButton` CTAs.
  - Inertial smooth wheel scrolling powered by **Lenis**.

---

## Screenshots

### 1. Hero Section & Scroll-Morphing Glassmorphic Navbar
![Hero Section](docs/screenshots/hero.png)

### 2. Model Validation Cards

See the current validation values in Key Highlights.

### 3. Live Bounding-Box Pothole Tracking Demo
![Live Pothole Tracking](docs/screenshots/live-detection.png)

### 4. Real-World Use Cases
![Use Cases](docs/screenshots/use-cases.png)

### 5. Interactive Road Scanner & Analytics Panel (`Settings`, `Results`, `Summary`)
![Earlier scanner interface](docs/screenshots/scanner-modal.png)

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | React 19 + TypeScript 5.7 |
| **Build Tool** | Vite 6 |
| **Detection API** | FastAPI, Ultralytics YOLO26m, PyTorch CPU, PyAV |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) + `Funnel Sans` & `Geist Mono` |
| **Animations** | Framer Motion 12 + Custom WebGL Fragment Shaders (`GlyphBackground`) |
| **Smooth Scroll** | Lenis (`lenis`) |
| **UI Primitives** | Custom 21st.dev / Origin UI Components (`OriginButton`, `ShimmerButton`, `InteractiveGrid`, `TaskSteps`, `Slider`, `SpinningCircle`) |

---

## Project Structure

```text
PotholeAI/
├── backend/                     # FastAPI routes, CPU inference, and Dockerfile
├── docs/
│   ├── DEPLOYMENT.md            # Free hosting and team handoff
│   └── screenshots/              # High-resolution UI screenshots for documentation
├── public/
│   └── assets/                   # Optimized WebP illustrations, SVG brand icon & hero video
├── src/
│   ├── components/
│   │   ├── hooks/
│   │   │   ├── use-image-upload.ts
│   │   │   └── use-slider-with-input.ts
│   │   ├── ui/
│   │   │   ├── backgrounds-glyph.tsx
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── interactive-grid.tsx
│   │   │   ├── label.tsx
│   │   │   ├── origin-button.tsx
│   │   │   ├── shimmer-button.tsx
│   │   │   ├── slider.tsx
│   │   │   ├── spinning-circle.tsx
│   │   │   ├── task-steps.tsx
│   │   │   ├── toggle.tsx
│   │   │   └── tooltip.tsx
│   │   ├── CtaSection.tsx
│   │   ├── Footer.tsx
│   │   ├── HeroSection.tsx
│   │   ├── Navbar.tsx
│   │   ├── PotholeDetectionDemo.tsx
│   │   ├── ScannerModal.tsx
│   │   ├── StatsSection.tsx
│   │   └── UseCasesSection.tsx
│   ├── lib/
│   │   ├── scannerApi.ts         # Requests and video progress from FastAPI
│   │   └── utils.ts              # Tailwind class merging & deduplication utility
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
├── SECURITY.md
├── tsconfig.json
└── vite.config.ts
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20.x` (recommended `v22.x`)
- **npm** `>= 10.x`

### Installation & Local Development

```bash
# 1. Clone the repository
git clone https://github.com/talha-hmd/PotholeAI.git
cd PotholeAI

# 2. Install dependencies
npm ci

# 3. Start the Vite development server
npm run dev
```

Open **`http://127.0.0.1:5173/`** in your browser. For scanner inference, follow the [backend setup](backend/README.md) and set `VITE_API_BASE_URL` in `.env.local` using the root example. See [deployment and team handoff](docs/DEPLOYMENT.md) for the free hosting setup.

### Production Build

```bash
npm run build
npm run preview
```

---

## Team — Group 1 (FAST-NUCES Lahore)

- **[Muhammad Talha](https://www.linkedin.com/in/muhammad-talha-hmd/)**
- **[Zuhar Faisal](https://www.linkedin.com/in/zuhar-faisal-8851a61a5/)**
- **[Ramsha Khalid Cheema](https://www.linkedin.com/in/ramsha-khalid-cheema/)**
- **Team Member 4**

---

<p align="center">
  <em>© 2026 Group 1, FAST-NUCES Lahore. AI Course Project.</em>
</p>
