# PotholeAI Landing Page (`idle.space` Clone), Progress & Checkpoint Tracker

## Project Configuration
- **Brand Name:** `PotholeAI`
- **Dev Server:** `http://127.0.0.1:5173/` (`npm run dev`)
- **Production Build:** `npm run build`
- **Reference Design:** `https://idle.space/` (`Funnel Sans` + `Geist Mono`, `#f9fafb` background, glassmorphic floating navbar, rounded cards with inset white highlights, `12px` / `rounded-[12px]` button radius)
- **Smooth Scroll:** `lenis` (inertial smooth wheel scrolling, hidden scrollbar track on all platforms, `data-lenis-prevent` on modal containers)
- **21st.dev Components (`src/components/ui/` & `src/components/hooks/`):**
  - `src/components/ui/slider.tsx`, `src/components/ui/tooltip.tsx`, `src/components/ui/label.tsx`, `src/components/hooks/use-slider-with-input.ts` (21st.dev `Slider` + `useSliderWithInput` hook)
  - `src/components/ui/task-steps.tsx` (21st.dev `TaskSteps` progressive step-by-step metric loader with spinning arc, shimmer label, black checkmark `Tick`, and right-aligned value)
  - `src/components/ui/shimmer-button.tsx` (21st.dev `ShimmerButton` for CTAs & `"Scan Next"`)
  - `src/components/ui/interactive-grid.tsx` (21st.dev `InteractiveGrid` subtle light-mode hover grid background across the homepage)
  - `src/components/ui/origin-button.tsx` (cursor-origin radial circle expansion on hover/press)
  - `src/components/ui/spinning-circle.tsx` (21st.dev `SpinningCircle` loading indicator)
  - `src/components/ui/backgrounds-glyph.tsx` (21st.dev `GlyphBackground` WebGL glyph wave & cloud shimmer overlay during image/video scanning)
  - `src/components/hooks/use-image-upload.ts` & `src/components/ui/use-image-upload.tsx` (21st.dev `useImageUpload` hook + drag-and-drop dropzone)
  - `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, `src/components/ui/toggle.tsx`
- **Team LinkedIn Links & Overlapping Avatars (`src/components/Footer.tsx`):**
  1. Muhammad Talha (`M`): `https://www.linkedin.com/in/muhammad-talha-hmd/`
  2. Zuhar Faisal (`Z`): `https://www.linkedin.com/in/zuhar-faisal-8851a61a5/`
  3. Ramsha Khalid Cheema (`R`): `https://www.linkedin.com/in/ramsha-khalid-cheema/`
  4. Team Member 4 (`T`): `#` (Placeholder in `src/components/Footer.tsx`)

## Completed Milestones
- [x] **Milestone 1–16:** Project setup, design system, Hero, Stats, Pothole Detection Demo, Use Cases (optimized `.webp` images & updated copy), CTA, Footer, `OriginButton`, `Before/After` slider, morphing desktop navbar, mobile circular top-right hamburger with full-screen overlay menu, Minor Third mobile typography, `SpinningCircle`, `useImageUpload`, hidden scrollbars with native modal scroll, `GlyphBackground` scan shimmer, `ShimmerButton` CTAs, `InteractiveGrid` homepage background, and desktop side panel (`Settings`, `Results`, `Summary` accordions).
- [x] **Milestone 17 (Slider Thumb Bounds Fix, Tooltip Removal, Mobile View Switcher & Accessible Touch Targets):**
  - Fixed `src/components/ui/slider.tsx` so the circular thumb stays strictly within the track bounds (`calc(${percent}% + ${(0.5 - percent / 100) * 18}px)`) and moves in 1:1 lockstep with the black range bar without clipping on the edges.
  - Removed the duplicate value tooltip popup on slider hold/click since the live value is already displayed on the right side of each slider row.
  - Added a mobile view switcher (`mobileView: 'scanner' | 'details'`) in `src/components/ScannerModal.tsx` with a `"View Results & Settings"` button below the files section that opens the 3 accordions (`Settings`, `Results`, `Summary`) and `"Download Results"` inside the same modal card, paired with a `"Back to Scanner"` button at the top.
  - Increased button and control hit areas across mobile views (`h-[42px]–h-[46px]` buttons, `min-h-[44px]` accordion headers, `38×38px` icon buttons) to meet mobile accessibility touch target guidelines.

## Next Steps for Future Sessions
- [ ] Replace the `#` placeholder in `src/components/Footer.tsx` with the 4th team member's LinkedIn URL and name when available.
