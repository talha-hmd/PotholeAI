import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  Upload,
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Download,
  Film,
  Check,
  ImagePlus,
  SlidersHorizontal,
  ArrowLeft,
} from 'lucide-react';
import { OriginButton } from '@/components/ui/origin-button';
import { ShimmerButton } from '@/components/ui/shimmer-button';
import { SpinningCircle } from '@/components/ui/spinning-circle';
import { GlyphBackground } from '@/components/ui/backgrounds-glyph';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { TaskSteps, type TaskStep } from '@/components/ui/task-steps';
import { useImageUpload } from '@/components/hooks/use-image-upload';
import { useSliderWithInput } from '@/components/hooks/use-slider-with-input';
import { cn } from '@/lib/utils';

interface ScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface QueuedMediaItem {
  id: string;
  name: string;
  sizeLabel: string;
  url: string;
  type: 'image' | 'video';
  status: 'pending' | 'scanning' | 'scanned';
  potholeCount: number;
  metrics: {
    map50: string;
    precision: string;
    recall: string;
    f1: string;
  };
  boxes: Array<{
    left: string;
    top: string;
    width: string;
    height: string;
    confidence: string;
  }>;
}

interface SummaryCardItem {
  id: string;
  heading: string;
  statement: string;
}

const SUMMARY_CARDS: SummaryCardItem[] = [
  {
    id: 'map50',
    heading: 'Overall Accuracy',
    statement:
      'Spots and frames road potholes with 61.1% mAP50 accuracy across every street.',
  },
  {
    id: 'precision',
    heading: 'Pothole Precision',
    statement:
      '69.2% of red boxes drawn by the AI are real potholes rather than road shadows.',
  },
  {
    id: 'recall',
    heading: 'Hazard Recall',
    statement:
      'Catches 58.4% of damaged road spots on the first pass at 15ms per frame.',
  },
  {
    id: 'f1',
    heading: 'Model Balance',
    statement:
      'Maintains a 63.3% F1-score for steady, reliable pothole detection in real time.',
  },
];

const DEFAULT_METRICS: QueuedMediaItem['metrics'] = {
  map50: '61.1%',
  precision: '69.2%',
  recall: '58.4%',
  f1: '63.3%',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(2)}KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)}MB`;
}

export const ScannerModal: React.FC<ScannerModalProps> = ({ isOpen, onClose }) => {
  const [mode, setMode] = useState<'camera' | 'upload'>('upload');
  const [mobileView, setMobileView] = useState<'scanner' | 'details'>('scanner');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [queue, setQueue] = useState<QueuedMediaItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  // Before/After comparison state (for images only)
  const [beforeAfterEnabled, setBeforeAfterEnabled] = useState<boolean>(false);
  const [sliderPos, setSliderPos] = useState<number>(50);
  const [isDraggingSlider, setIsDraggingSlider] = useState<boolean>(false);
  const [isHandleHovered, setIsHandleHovered] = useState<boolean>(false);

  // Side Panel Accordions State — ALL HIDDEN INITIALLY; Results opens automatically when scan runs
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [resultsOpen, setResultsOpen] = useState<boolean>(false);
  const [summaryOpen, setSummaryOpen] = useState<boolean>(false);

  // TaskSteps progression index (0..4) for the Results accordion
  const [metricStepIndex, setMetricStepIndex] = useState<number>(0);

  // 21st.dev Slider + useSliderWithInput for Confidence Threshold & Frame Skip
  const confidenceControl = useSliderWithInput({
    minValue: 0.1,
    maxValue: 0.95,
    initialValue: [0.45],
    defaultValue: [0.45],
  });
  const frameSkipControl = useSliderWithInput({
    minValue: 0,
    maxValue: 10,
    initialValue: [2],
    defaultValue: [2],
  });

  const confidenceThreshold = confidenceControl.sliderValue[0] ?? 0.45;
  const frameSkip = frameSkipControl.sliderValue[0] ?? 2;

  // Summary Card Carousel Index
  const [summaryIndex, setSummaryIndex] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const stepIntervalRef = useRef<number | null>(null);
  const comparisonContainerRef = useRef<HTMLDivElement>(null);

  const clearScanTimers = useCallback(() => {
    if (scanTimerRef.current) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (stepIntervalRef.current) {
      window.clearInterval(stepIntervalRef.current);
      stepIntervalRef.current = null;
    }
  }, []);

  const scanItemAtIndex = useCallback(
    (targetIdx: number) => {
      clearScanTimers();

      // Open Results accordion automatically and start stepping through the 4 metrics with TaskSteps
      setResultsOpen(true);
      setMetricStepIndex(0);

      setQueue((prev) =>
        prev.map((item, idx) =>
          idx === targetIdx && item.status === 'pending'
            ? { ...item, status: 'scanning' }
            : item
        )
      );

      let stepCount = 0;
      stepIntervalRef.current = window.setInterval(() => {
        stepCount += 1;
        setMetricStepIndex(stepCount);
        if (stepCount >= 4 && stepIntervalRef.current) {
          window.clearInterval(stepIntervalRef.current);
          stepIntervalRef.current = null;
        }
      }, 420);

      scanTimerRef.current = window.setTimeout(() => {
        setMetricStepIndex(4);
        setQueue((prev) =>
          prev.map((item, idx) =>
            idx === targetIdx && (item.status === 'scanning' || item.status === 'pending')
              ? { ...item, status: 'scanned' }
              : item
          )
        );
      }, 1750);
    },
    [clearScanTimers]
  );

  const addFilesToQueue = useCallback(
    (files: File[]) => {
      const validFiles = files.filter(
        (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
      );
      if (validFiles.length === 0) return;

      const addedItems: QueuedMediaItem[] = validFiles.map((file, i) => {
        const isVideo = file.type.startsWith('video/');
        return {
          id: `file-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          sizeLabel: formatFileSize(file.size),
          url: URL.createObjectURL(file),
          type: isVideo ? 'video' : 'image',
          status: 'pending',
          potholeCount: isVideo ? 4 : 2 + (i % 2),
          metrics: { ...DEFAULT_METRICS },
          boxes: [
            { left: '38%', top: '60%', width: '35%', height: '25%', confidence: '93%' },
            { left: '14%', top: '48%', width: '24%', height: '14%', confidence: '89%' },
          ],
        };
      });

      setQueue((prev) => {
        const firstNewIdx = prev.length;
        const nextQueue = [...prev, ...addedItems];
        setActiveIndex(firstNewIdx);
        window.setTimeout(() => scanItemAtIndex(firstNewIdx), 20);
        return nextQueue;
      });
      setMode('upload');
    },
    [scanItemAtIndex]
  );

  // 21st.dev useImageUpload hook integration
  const { fileInputRef, handleThumbnailClick, handleFileChange } = useImageUpload({
    onFilesUpload: addFilesToQueue,
  });

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera is not available in this browser. Switch to Upload.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraError(
        'Camera access is turned off or no camera was found. You can upload road photos or videos instead.'
      );
    }
  }, [facingMode, stopCamera]);

  useEffect(() => {
    if (!isOpen) {
      setMobileView('scanner');
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && mode === 'camera' && mobileView === 'scanner') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen, mode, mobileView, startCamera, stopCamera]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      clearScanTimers();
    };
  }, [clearScanTimers]);

  const updateSliderFromClientX = useCallback((clientX: number) => {
    const container = comparisonContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const rawPercent = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(4, Math.min(96, rawPercent)));
  }, []);

  useEffect(() => {
    if (!isDraggingSlider) return;
    const handlePointerMove = (e: PointerEvent) => {
      updateSliderFromClientX(e.clientX);
    };
    const handlePointerUp = () => {
      setIsDraggingSlider(false);
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDraggingSlider, updateSliderFromClientX]);

  const activeItem = queue[activeIndex] ?? null;
  const hasAnyImage = queue.some((item) => item.type === 'image');
  const canUseBeforeAfter = Boolean(
    mode === 'upload' && hasAnyImage && activeItem && activeItem.type === 'image'
  );
  const isBeforeAfterActive = canUseBeforeAfter && beforeAfterEnabled;
  const showBeforeAfterView = isBeforeAfterActive && activeItem?.status === 'scanned';

  const handleSelectIndex = (idx: number) => {
    if (idx < 0 || idx >= queue.length) return;
    setActiveIndex(idx);
    setSliderPos(50);
    const target = queue[idx];
    if (target && target.status === 'pending') {
      scanItemAtIndex(idx);
    } else if (target && target.status === 'scanned') {
      setMetricStepIndex(4);
    }
  };

  const handleCapturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

    const newItem: QueuedMediaItem = {
      id: `capture-${Date.now()}`,
      name: `camera-shot-0${queue.length + 1}.jpg`,
      sizeLabel: '840.20KB',
      url: dataUrl,
      type: 'image',
      status: 'pending',
      potholeCount: 2,
      metrics: { ...DEFAULT_METRICS },
      boxes: [
        { left: '36%', top: '58%', width: '36%', height: '24%', confidence: '92%' },
        { left: '15%', top: '46%', width: '24%', height: '14%', confidence: '88%' },
      ],
    };

    const nextIdx = queue.length;
    setQueue((prev) => [...prev, newItem]);
    setActiveIndex(nextIdx);
    setMode('upload');
    scanItemAtIndex(nextIdx);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFilesToQueue(Array.from(e.dataTransfer.files));
    }
  };

  const handleRemoveItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setQueue((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (activeIndex >= next.length) {
        setActiveIndex(Math.max(0, next.length - 1));
      }
      if (next.length === 0) {
        setMetricStepIndex(0);
      }
      return next;
    });
  };

  const handleRemoveAll = () => {
    clearScanTimers();
    setQueue([]);
    setActiveIndex(0);
    setMetricStepIndex(0);
    setBeforeAfterEnabled(false);
  };

  const handleDownloadResult = (item?: QueuedMediaItem | null) => {
    const target = item ?? activeItem;
    const metrics = target?.metrics ?? DEFAULT_METRICS;
    const reportLines = [
      '====================================================',
      'POTHOLEAI ROAD INSPECTION & ANALYTICS REPORT',
      '====================================================',
      `Timestamp:            ${new Date().toISOString()}`,
      `File Name:            ${target ? target.name : 'road-inspection-batch'}`,
      `Media Type:           ${target ? target.type.toUpperCase() : 'IMAGE/VIDEO'}`,
      `File Size:            ${target ? target.sizeLabel : 'N/A'}`,
      `Detected Potholes:    ${target ? target.potholeCount : 0}`,
      '----------------------------------------------------',
      'SCANNER SETTINGS',
      `Confidence Threshold: ${confidenceThreshold.toFixed(2)}`,
      `Frame Skip:           ${frameSkip} frames`,
      '----------------------------------------------------',
      'DETECTION METRICS',
      `mAP50:                ${metrics.map50}`,
      `Precision:            ${metrics.precision}`,
      `Recall:               ${metrics.recall}`,
      `F1-Score:             ${metrics.f1}`,
      '----------------------------------------------------',
      'METRIC SUMMARY',
      ...SUMMARY_CARDS.map((c) => `- ${c.heading}: ${c.statement}`),
      '====================================================',
    ].join('\n');

    const blob = new Blob([reportLines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const baseName = target ? target.name.replace(/\.[^/.]+$/, '') : 'metrics-report';
    link.href = url;
    link.download = `potholeai-results-${baseName}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const hasNext = activeIndex < queue.length - 1;
  const hasPrev = activeIndex > 0;
  const handleActive = isHandleHovered || isDraggingSlider;

  const isScannedActive = activeItem?.status === 'scanned';
  const activeMetrics = activeItem?.metrics ?? DEFAULT_METRICS;
  const currentSummaryCard = SUMMARY_CARDS[summaryIndex]!;

  const taskStepsList: TaskStep[] = [
    { id: 'map50', label: 'mAP50', meta: activeMetrics.map50 },
    { id: 'precision', label: 'Precision', meta: activeMetrics.precision },
    { id: 'recall', label: 'Recall', meta: activeMetrics.recall },
    { id: 'f1', label: 'F1-Score', meta: activeMetrics.f1 },
  ];

  const effectiveTaskStep = !activeItem
    ? -1
    : activeItem.status === 'scanned'
      ? 4
      : metricStepIndex;

  /**
   * Shared Settings, Results, and Summary Accordions + Outline Download Results Button
   * Rendered in the desktop right-hand panel AND in the mobile "details" view
   */
  const renderAccordionsContent = () => (
    <div className="flex flex-col justify-between flex-1">
      <div className="flex flex-col divide-y divide-[#e5e7eb]">
        {/* 1. SETTINGS ACCORDION (21st.dev Slider without duplicate tooltip) */}
        <div className="pb-2">
          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            className="flex w-full min-h-[44px] py-1.5 items-center gap-2 border-0 bg-transparent px-0 text-left cursor-pointer group"
          >
            <motion.span
              animate={{ rotate: settingsOpen ? 90 : 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="flex items-center justify-center text-[#6a7282] group-hover:text-black"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.2]" />
            </motion.span>
            <span className="text-[15px] font-semibold tracking-[-0.3px] text-[#111111]">
              Settings
            </span>
          </button>

          <AnimatePresence initial={false}>
            {settingsOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-2.5 pb-2 flex flex-col gap-5 px-0.5">
                  {/* Slider 1: Confidence Threshold */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label>Confidence Threshold</Label>
                      <motion.span
                        key={confidenceThreshold.toFixed(2)}
                        initial={{ opacity: 0.55, y: -2 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16 }}
                        className="text-[13px] font-semibold text-[#111111] tabular-nums"
                      >
                        {confidenceThreshold.toFixed(2)}
                      </motion.span>
                    </div>
                    <Slider
                      className="grow"
                      value={confidenceControl.sliderValue}
                      onValueChange={confidenceControl.handleSliderChange}
                      min={0.1}
                      max={0.95}
                      step={0.01}
                      aria-label="Confidence Threshold"
                    />
                  </div>

                  {/* Slider 2: Frame Skip */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label>Frame Skip</Label>
                      <motion.span
                        key={frameSkip}
                        initial={{ opacity: 0.55, y: -2 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16 }}
                        className="text-[13px] font-semibold text-[#111111] tabular-nums"
                      >
                        {frameSkip} {frameSkip === 1 ? 'frame' : 'frames'}
                      </motion.span>
                    </div>
                    <Slider
                      className="grow"
                      value={frameSkipControl.sliderValue}
                      onValueChange={frameSkipControl.handleSliderChange}
                      min={0}
                      max={10}
                      step={1}
                      aria-label="Frame Skip"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 2. RESULTS ACCORDION (21st.dev TaskSteps: No grey background, spinning arc -> black checkmark -> result on right) */}
        <div className="py-2">
          <button
            type="button"
            onClick={() => setResultsOpen((prev) => !prev)}
            className="flex w-full min-h-[44px] py-1.5 items-center gap-2 border-0 bg-transparent px-0 text-left cursor-pointer group"
          >
            <motion.span
              animate={{ rotate: resultsOpen ? 90 : 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="flex items-center justify-center text-[#6a7282] group-hover:text-black"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.2]" />
            </motion.span>
            <span className="text-[15px] font-semibold tracking-[-0.3px] text-[#111111]">
              Results
            </span>
          </button>

          <AnimatePresence initial={false}>
            {resultsOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-1.5 pb-2">
                  <TaskSteps
                    steps={taskStepsList}
                    current={effectiveTaskStep}
                    label="Detection metrics progress"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 3. SUMMARY ACCORDION */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setSummaryOpen((prev) => !prev)}
            className="flex w-full min-h-[44px] py-1.5 items-center gap-2 border-0 bg-transparent px-0 text-left cursor-pointer group"
          >
            <motion.span
              animate={{ rotate: summaryOpen ? 90 : 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="flex items-center justify-center text-[#6a7282] group-hover:text-black"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.2]" />
            </motion.span>
            <span className="text-[15px] font-semibold tracking-[-0.3px] text-[#111111]">
              Summary
            </span>
          </button>

          <AnimatePresence initial={false}>
            {summaryOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-2 pb-1">
                  <div className="rounded-[18px] border border-[#e5e7eb] bg-[#f8fafc] p-5 flex flex-col justify-between min-h-[190px]">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentSummaryCard.id}
                        initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <p className="text-[13px] font-semibold tracking-[-0.2px] text-[#6a7282]">
                          {currentSummaryCard.heading}
                        </p>

                        <h4 className="mt-3 text-[19px] font-semibold tracking-[-0.55px] leading-[1.32] text-[#111111]">
                          {currentSummaryCard.statement}
                        </h4>
                      </motion.div>
                    </AnimatePresence>

                    {/* Bottom Segmented Indicator Lines + Accessible Backward/Forward Arrows */}
                    <div className="mt-5 flex items-center justify-between gap-3">
                      <div className="grid grid-cols-4 gap-1.5 flex-1">
                        {SUMMARY_CARDS.map((card, cIdx) => {
                          const active = cIdx === summaryIndex;
                          return (
                            <button
                              key={card.id}
                              type="button"
                              aria-label={`Summary card ${cIdx + 1}`}
                              onClick={() => setSummaryIndex(cIdx)}
                              className="py-2 w-full bg-transparent border-0 p-0 cursor-pointer flex items-center"
                            >
                              <span className="h-[3px] w-full rounded-full bg-[#e2e5ec] overflow-hidden block">
                                <motion.span
                                  initial={false}
                                  animate={{
                                    width: active ? '100%' : '0%',
                                  }}
                                  transition={{ duration: 0.25, ease: 'easeOut' }}
                                  className="block h-full rounded-full bg-[#111111]"
                                />
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <OriginButton
                          variant="default"
                          aria-label="Previous summary card"
                          onClick={() =>
                            setSummaryIndex((prev) =>
                              prev > 0 ? prev - 1 : SUMMARY_CARDS.length - 1
                            )
                          }
                          className="w-9 h-9 sm:w-8 sm:h-8 p-0 rounded-[9px]"
                        >
                          <ChevronLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </OriginButton>
                        <OriginButton
                          variant="default"
                          aria-label="Next summary card"
                          onClick={() =>
                            setSummaryIndex((prev) =>
                              prev < SUMMARY_CARDS.length - 1 ? prev + 1 : 0
                            )
                          }
                          className="w-9 h-9 sm:w-8 sm:h-8 p-0 rounded-[9px]"
                        >
                          <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </OriginButton>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Download Results Button (Outline by default, black radial fill on hover) */}
      <div className="mt-5 pt-4 border-t border-[#e5e7eb] flex justify-end">
        <OriginButton
          variant="default"
          disabled={!isScannedActive}
          onClick={() => handleDownloadResult(activeItem)}
          className="w-full h-[44px] sm:h-10 px-4 rounded-[12px] text-[14px] sm:text-[13px] font-medium"
          contentClassName="gap-2"
        >
          <Download className="w-4 h-4" />
          <span>Download Results</span>
        </OriginButton>
      </div>
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="scanner-modal-backdrop"
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/70 backdrop-blur-[4px] overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          {/* Side-by-Side Wrapper: Main Scanner Modal on Left + Settings/Results/Summary Panel on Right */}
          <div
            data-lenis-prevent
            className="flex flex-col lg:flex-row items-start justify-center gap-4 w-full max-w-[960px] my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* LEFT CARD: Main Road Scanner Modal (Switches between Scanner and Details on Mobile < lg) */}
            <motion.div
              key="scanner-modal-card"
              data-lenis-prevent
              initial={{ opacity: 0, y: 120, scale: 0.94, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: 90, scale: 0.96, filter: 'blur(6px)' }}
              transition={{
                type: 'spring',
                stiffness: 320,
                damping: 28,
                mass: 0.85,
              }}
              className="relative w-full lg:w-[560px] max-h-[88vh] overflow-y-auto rounded-[24px] bg-white p-5 sm:p-7 border border-[#e5e7eb] shadow-[0_24px_60px_-15px_rgba(10,10,10,0.45)] shrink-0"
            >
              {/* MOBILE DETAILS VIEW (< lg only when mobileView === 'details') */}
              {mobileView === 'details' ? (
                <div className="lg:hidden flex flex-col">
                  <div className="flex items-center justify-between gap-3 pb-4 mb-2 border-b border-[#e5e7eb]">
                    <OriginButton
                      variant="default"
                      onClick={() => setMobileView('scanner')}
                      className="h-[42px] px-3.5 rounded-[12px] text-[14px] font-medium"
                      contentClassName="gap-1.5"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back to Scanner</span>
                    </OriginButton>

                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close scanner"
                      className="flex w-[42px] h-[42px] items-center justify-center rounded-[12px] border border-[#e5e7eb] bg-white text-[#111111] hover:bg-[#f3f4f6] cursor-pointer transition-colors shrink-0"
                    >
                      <X className="w-4 h-4 stroke-[2]" />
                    </button>
                  </div>

                  {renderAccordionsContent()}
                </div>
              ) : null}

              {/* MAIN SCANNER VIEW (Always shown on lg+, or on mobile when mobileView === 'scanner') */}
              <div className={cn(mobileView === 'details' ? 'hidden lg:block' : 'block')}>
                {/* Header without logo */}
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-[20px] font-semibold tracking-[-0.5px] text-[#111111] leading-snug">
                      Scan road footage
                    </h3>
                    <p className="text-[14px] font-[360] text-[#6a7282] mt-1 leading-relaxed">
                      Drop road photos or videos below, or switch to your live camera.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close scanner"
                    className="flex w-[42px] h-[42px] sm:w-9 sm:h-9 items-center justify-center rounded-[10px] border-0 bg-transparent text-[#6a7282] hover:bg-[#f3f4f6] hover:text-black cursor-pointer transition-colors shrink-0"
                  >
                    <X className="w-4 h-4 stroke-[2]" />
                  </button>
                </div>

                {/* Hidden File Input wired to 21st.dev useImageUpload hook */}
                <Input
                  type="file"
                  multiple
                  accept="image/*,video/*"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={(e) => {
                    handleFileChange(e);
                    e.target.value = '';
                  }}
                />

                {/* Single Uncluttered Control Bar: Mode Switcher on Left + Before/After on Right */}
                <div className="mt-5 flex items-center justify-between gap-2">
                  <div className="inline-flex p-1 rounded-[12px] bg-[#f3f4f6] border border-[#e5e7eb]">
                    <button
                      type="button"
                      onClick={() => setMode('upload')}
                      className={cn(
                        'flex items-center gap-1.5 h-[38px] sm:h-8 px-3.5 sm:px-3 rounded-[9px] text-[13px] font-medium cursor-pointer transition-all border-0',
                        mode === 'upload'
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'bg-transparent text-[#6a7282] hover:text-[#111111]'
                      )}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode('camera')}
                      className={cn(
                        'flex items-center gap-1.5 h-[38px] sm:h-8 px-3.5 sm:px-3 rounded-[9px] text-[13px] font-medium cursor-pointer transition-all border-0',
                        mode === 'camera'
                          ? 'bg-white text-[#111111] shadow-xs'
                          : 'bg-transparent text-[#6a7282] hover:text-[#111111]'
                      )}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Camera</span>
                    </button>
                  </div>

                  <OriginButton
                    variant={isBeforeAfterActive ? 'dark' : 'default'}
                    disabled={!canUseBeforeAfter}
                    onClick={() => setBeforeAfterEnabled((prev) => !prev)}
                    className="h-[42px] sm:h-9 px-3.5 rounded-[10px] text-[13px]"
                    contentClassName="gap-1.5"
                  >
                    {isBeforeAfterActive && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    <span>Before/After</span>
                  </OriginButton>
                </div>

                {/* Main Content Area */}
                <div className="mt-4">
                  {mode === 'camera' ? (
                    <div className="relative w-full aspect-[16/10] rounded-[16px] overflow-hidden bg-[#0a0a0a] border border-[#e5e7eb] flex items-center justify-center select-none">
                      {cameraActive && (
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                        />
                      )}

                      {!cameraActive && !cameraError && (
                        <SpinningCircle message="Starting camera..." />
                      )}

                      {cameraError && (
                        <div className="flex flex-col items-center text-center px-6 max-w-[380px] text-white">
                          <Camera className="w-8 h-8 text-white/40 mb-2.5" />
                          <p className="text-[13px] text-white/80 leading-relaxed">{cameraError}</p>
                          <OriginButton
                            variant="default"
                            onClick={() => {
                              setMode('upload');
                              handleThumbnailClick();
                            }}
                            className="mt-4 h-[42px] sm:h-9 px-4 text-[13px]"
                          >
                            <span>Choose Files Instead</span>
                          </OriginButton>
                        </div>
                      )}

                      {cameraActive && (
                        <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-4">
                          <OriginButton
                            variant="dark"
                            onClick={() =>
                              setFacingMode((prev) =>
                                prev === 'environment' ? 'user' : 'environment'
                              )
                            }
                            title="Flip camera"
                            aria-label="Flip camera"
                            className="w-11 h-11 p-0 rounded-[10px] bg-black/70 border-white/20"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </OriginButton>

                          <button
                            type="button"
                            onClick={handleCapturePhoto}
                            aria-label="Take photo"
                            className="w-14 h-14 rounded-full bg-white p-1.5 cursor-pointer transition-transform active:scale-90 shadow-lg"
                          >
                            <span className="block w-full h-full rounded-full border-2 border-black" />
                          </button>
                        </div>
                      )}
                    </div>
                  ) : activeItem ? (
                    <div
                      ref={comparisonContainerRef}
                      onPointerDown={(e) => {
                        if (!showBeforeAfterView) return;
                        updateSliderFromClientX(e.clientX);
                        setIsDraggingSlider(true);
                      }}
                      className={cn(
                        'relative w-full aspect-[16/10] rounded-[16px] overflow-hidden bg-[#0a0a0a] border border-[#e5e7eb] select-none',
                        showBeforeAfterView && 'cursor-ew-resize'
                      )}
                    >
                      {activeItem.type === 'video' ? (
                        <video
                          key={activeItem.url}
                          src={activeItem.url}
                          controls={activeItem.status === 'scanned'}
                          autoPlay
                          loop
                          muted
                          className="w-full h-full object-contain bg-black"
                        />
                      ) : showBeforeAfterView ? (
                        <div className="relative w-full h-full overflow-hidden">
                          {/* AFTER Layer */}
                          <div
                            className="absolute inset-0 w-full h-full"
                            style={{
                              clipPath: `inset(0 0 0 ${sliderPos}%)`,
                            }}
                          >
                            <img
                              src={activeItem.url}
                              alt={`${activeItem.name} after scan`}
                              draggable={false}
                              className="w-full h-full object-cover pointer-events-none"
                            />
                            {activeItem.boxes.map((box, bIdx) => (
                              <div
                                key={bIdx}
                                className="absolute border-2 border-[#ef4444] bg-[#ef4444]/18 rounded-[6px] pointer-events-none"
                                style={{
                                  left: box.left,
                                  top: box.top,
                                  width: box.width,
                                  height: box.height,
                                }}
                              >
                                <span
                                  className="absolute -top-5 left-0 bg-[#ef4444] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-t whitespace-nowrap"
                                  style={{ fontFamily: 'var(--font-geist-mono)' }}
                                >
                                  Pothole {box.confidence}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* BEFORE Layer */}
                          <div
                            className="absolute inset-0 w-full h-full"
                            style={{
                              clipPath: `inset(0 ${100 - sliderPos}% 0 0)`,
                            }}
                          >
                            <img
                              src={activeItem.url}
                              alt={`${activeItem.name} before scan`}
                              draggable={false}
                              className="w-full h-full object-cover pointer-events-none"
                            />
                          </div>

                          {/* Vertical White Divider Line + Compact Pill Handle */}
                          <div
                            className="absolute top-0 bottom-0 z-20 pointer-events-none"
                            style={{ left: `${sliderPos}%` }}
                          >
                            <div className="absolute top-0 bottom-0 -left-[1px] w-[2px] bg-white shadow-[0_0_10px_rgba(0,0,0,0.35)]" />

                            <motion.div
                              onPointerEnter={() => setIsHandleHovered(true)}
                              onPointerLeave={() => setIsHandleHovered(false)}
                              animate={{
                                width: handleActive ? 40 : 32,
                                height: handleActive ? 28 : 32,
                                gap: handleActive ? 5 : 1,
                              }}
                              transition={{
                                type: 'spring',
                                stiffness: 440,
                                damping: 26,
                              }}
                              style={{
                                boxShadow: isDraggingSlider
                                  ? '0 0 0 2px #111111, 0 4px 14px rgba(0,0,0,0.30)'
                                  : '0 0 0 1px rgba(0,0,0,0.12), 0 4px 14px rgba(0,0,0,0.28)',
                              }}
                              className="pointer-events-auto absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full bg-white text-[#111111] cursor-ew-resize"
                            >
                              <ChevronLeft className="w-3.5 h-3.5 stroke-[2.3] shrink-0" />
                              <ChevronRight className="w-3.5 h-3.5 stroke-[2.3] shrink-0" />
                            </motion.div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <img
                            key={activeItem.url}
                            src={activeItem.url}
                            alt={activeItem.name}
                            draggable={false}
                            className="w-full h-full object-cover"
                          />

                          {activeItem.status === 'scanned' &&
                            activeItem.boxes.map((box, bIdx) => (
                              <div
                                key={bIdx}
                                className="absolute border-2 border-[#ef4444] bg-[#ef4444]/15 rounded-[6px] pointer-events-none"
                                style={{
                                  left: box.left,
                                  top: box.top,
                                  width: box.width,
                                  height: box.height,
                                }}
                              >
                                <span
                                  className="absolute -top-5 left-0 bg-[#ef4444] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-t whitespace-nowrap"
                                  style={{ fontFamily: 'var(--font-geist-mono)' }}
                                >
                                  Pothole {box.confidence}
                                </span>
                              </div>
                            ))}
                        </>
                      )}

                      {/* Top Corner Labels */}
                      {showBeforeAfterView ? (
                        <>
                          <div className="absolute top-3 left-3 z-20 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-black text-[11px] font-semibold shadow-xs pointer-events-none">
                            Before
                          </div>
                          <div className="absolute top-3 right-3 z-20 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-black text-[11px] font-semibold shadow-xs pointer-events-none">
                            After
                          </div>
                        </>
                      ) : (
                        <div className="absolute top-3 left-3 z-20 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-black text-[11px] font-semibold shadow-xs pointer-events-none">
                          File {activeIndex + 1} of {queue.length}
                        </div>
                      )}

                      {/* Gemini-Style 21st.dev GlyphBackground Overlay ONLY while Scanning */}
                      <AnimatePresence>
                        {activeItem.status === 'scanning' && (
                          <motion.div
                            key="glyph-scan-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.25 }}
                            className="absolute inset-0 bg-black/60 backdrop-blur-[2px] z-30"
                          >
                            <GlyphBackground
                              autoPulse
                              glowColor="#ffffff"
                              shapeColor="#7dd3fc"
                              fontSize={11}
                              className="w-full h-full"
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ) : (
                    /* 21st.dev useImageUpload Drag-and-Drop Empty State */
                    <div
                      onClick={handleThumbnailClick}
                      onDragOver={handleDragOver}
                      onDragEnter={handleDragEnter}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      className={cn(
                        'flex h-[220px] cursor-pointer flex-col items-center justify-center gap-3.5 rounded-[16px] border-2 border-dashed border-[#d4d8e0] bg-[#f8fafc] transition-colors hover:bg-[#f1f5f9]',
                        isDraggingOver && 'border-black bg-[#f1f5f9]'
                      )}
                    >
                      <div className="rounded-full bg-white p-3.5 shadow-xs border border-[#e5e7eb]">
                        <ImagePlus className="h-6 w-6 text-[#4b5563]" />
                      </div>
                      <div className="text-center px-4">
                        <p className="text-[14px] font-medium text-[#111111]">
                          Click to select files
                        </p>
                        <p className="text-[12px] text-[#6a7282] mt-0.5">
                          or drag and drop road photos or videos here
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Centered Previous & Scan Next (ShimmerButton) Row — Accessible touch targets */}
                {queue.length > 0 && mode === 'upload' && (
                  <div className="mt-4 flex items-center justify-center gap-2.5">
                    <OriginButton
                      variant="default"
                      disabled={!hasPrev}
                      onClick={() => handleSelectIndex(activeIndex - 1)}
                      className="h-[42px] sm:h-9 px-4 rounded-[10px] text-[14px] sm:text-[13px]"
                      contentClassName="gap-1.5"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </OriginButton>

                    <ShimmerButton
                      borderRadius="10px"
                      disabled={!hasNext}
                      onClick={() => handleSelectIndex(activeIndex + 1)}
                      className="h-[42px] sm:h-9 px-4 py-0 text-[14px] sm:text-[13px] font-medium"
                    >
                      <span>Scan Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </ShimmerButton>
                  </div>
                )}

                {/* Clean Queued Files Section */}
                {queue.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[#e5e7eb]">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-[13px] font-semibold tracking-[-0.2px] text-[#111111]">
                        Files ({queue.length})
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleThumbnailClick}
                          className="min-h-[38px] px-2.5 py-1 rounded-lg text-[13px] sm:text-[12px] font-medium text-[#111111] hover:bg-[#f3f4f6] bg-transparent border-0 cursor-pointer transition-colors"
                        >
                          + Add more
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveAll}
                          className="inline-flex min-h-[38px] px-2.5 py-1 rounded-lg items-center gap-1 text-[13px] sm:text-[12px] font-medium text-[#6a7282] hover:bg-[#f3f4f6] hover:text-black bg-transparent border-0 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear all</span>
                        </button>
                      </div>
                    </div>

                    <div
                      data-lenis-prevent
                      className="flex flex-col gap-2 max-h-[168px] overflow-y-auto"
                    >
                      {queue.map((item, idx) => {
                        const isSelected = idx === activeIndex;
                        return (
                          <div
                            key={item.id}
                            onClick={() => handleSelectIndex(idx)}
                            className={cn(
                              'flex items-center justify-between gap-3 rounded-[12px] border px-3 py-2 cursor-pointer transition-all',
                              isSelected
                                ? 'border-[#111111] bg-[#f8fafc]'
                                : 'border-[#e5e7eb] bg-white hover:border-[#cfd5df]'
                            )}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-[8px] overflow-hidden border border-[#e5e7eb] bg-[#f3f4f6] flex items-center justify-center shrink-0">
                                {item.type === 'image' ? (
                                  <img
                                    src={item.url}
                                    alt={item.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Film className="w-4 h-4 text-[#4b5563]" />
                                )}
                              </div>

                              <div className="flex flex-col min-w-0">
                                <span className="text-[13px] font-medium text-[#111111] truncate max-w-[165px] sm:max-w-[310px]">
                                  {item.name}
                                </span>
                                <span className="text-[11px] text-[#6a7282] mt-0.5">
                                  {item.sizeLabel}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {item.status === 'scanned' && (
                                <button
                                  type="button"
                                  title="Download result"
                                  aria-label={`Download result for ${item.name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDownloadResult(item);
                                  }}
                                  className="flex w-[38px] h-[38px] sm:w-8 sm:h-8 items-center justify-center rounded-lg border-0 bg-transparent text-[#6a7282] hover:bg-[#f3f4f6] hover:text-black cursor-pointer transition-colors"
                                >
                                  <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label={`Remove ${item.name}`}
                                onClick={(e) => handleRemoveItem(item.id, e)}
                                className="flex w-[38px] h-[38px] sm:w-8 sm:h-8 items-center justify-center rounded-lg border-0 bg-transparent text-[#6a7282] hover:bg-[#f3f4f6] hover:text-black cursor-pointer transition-colors"
                              >
                                <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* MOBILE ONLY (< lg): Button below Files section to open the 3 Accordions (Settings, Results, Summary) */}
                <div className="mt-5 pt-4 border-t border-[#e5e7eb] lg:hidden">
                  <OriginButton
                    variant="default"
                    onClick={() => setMobileView('details')}
                    className="w-full h-[46px] px-4 rounded-[12px] text-[14px] font-medium"
                    contentClassName="gap-2"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    <span>View Results & Settings</span>
                  </OriginButton>
                </div>
              </div>
            </motion.div>

            {/* RIGHT CARD (Desktop Side Panel): Settings, Results, and Summary Accordions + Outline Download Results Button */}
            <motion.div
              key="scanner-side-panel"
              data-lenis-prevent
              initial={{ opacity: 0, y: 120, scale: 0.94, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: 90, scale: 0.96, filter: 'blur(6px)' }}
              transition={{
                type: 'spring',
                stiffness: 310,
                damping: 28,
                mass: 0.85,
                delay: 0.05,
              }}
              className="hidden lg:flex flex-col justify-between w-[360px] max-h-[88vh] overflow-y-auto rounded-[24px] bg-white p-6 border border-[#e5e7eb] shadow-[0_24px_60px_-15px_rgba(10,10,10,0.45)] shrink-0"
            >
              {renderAccordionsContent()}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
