import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

interface PotholeTarget {
  id: number;
  left: string;
  top: string;
  width: string;
  height: string;
  confidence: string;
  severity: string;
}

const POTHOLE_TARGETS: PotholeTarget[] = [
  {
    id: 1,
    left: '40%',
    top: '68.5%',
    width: '38%',
    height: '23.5%',
    confidence: '94%',
    severity: 'CRITICAL',
  },
  {
    id: 2,
    left: '12.5%',
    top: '53.5%',
    width: '27.5%',
    height: '10.5%',
    confidence: '91%',
    severity: 'HIGH',
  },
  {
    id: 3,
    left: '56.5%',
    top: '49.5%',
    width: '23%',
    height: '10.5%',
    confidence: '92%',
    severity: 'HIGH',
  },
  {
    id: 4,
    left: '39.5%',
    top: '45%',
    width: '16.5%',
    height: '6.2%',
    confidence: '89%',
    severity: 'MEDIUM',
  },
  {
    id: 5,
    left: '52.5%',
    top: '40.8%',
    width: '19.5%',
    height: '5.2%',
    confidence: '88%',
    severity: 'MEDIUM',
  },
  {
    id: 6,
    left: '38.5%',
    top: '35.5%',
    width: '13%',
    height: '4%',
    confidence: '85%',
    severity: 'MODERATE',
  },
  {
    id: 7,
    left: '24.5%',
    top: '38%',
    width: '11.5%',
    height: '3.8%',
    confidence: '83%',
    severity: 'MODERATE',
  },
];

export const PotholeDetectionDemo: React.FC = () => {
  const [targetIdx, setTargetIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setTargetIdx((prev) => (prev + 1) % POTHOLE_TARGETS.length);
    }, 1750);
    return () => clearInterval(timer);
  }, []);

  const currentBox = POTHOLE_TARGETS[targetIdx];

  return (
    <section
      id="live-detection"
      className="flex flex-col items-center mt-[144px] md:mt-[220px] px-4 md:px-6 scroll-mt-[120px]"
    >
      <div className="flex flex-col items-center gap-[18px] md:gap-[36px] w-full md:max-w-[1000px]">
        <motion.h2
          initial={{ opacity: 0, y: 24, filter: 'blur(10px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="text-[40px] sm:text-[48px] md:text-[76px] font-semibold text-center tracking-[-1.6px] md:tracking-[-3.04px] text-black leading-[1.12] md:leading-[80px] max-w-[340px] md:max-w-none"
          style={{ color: 'color(display-p3 0 0 0)' }}
        >
          Locks onto every hazard
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="text-[15px] md:text-[16px] font-[360] text-center leading-[22px] md:leading-6 tracking-[-0.15px] md:tracking-[-0.16px] max-w-[340px] md:max-w-[590px]"
          style={{ color: 'color(display-p3 0.4155 0.4471 0.5105)' }}
        >
          Whether it is a dry crack, a puddle-filled hole, or a broken road edge, our AI quickly
          draws a box around every pothole it sees in just milliseconds.
        </motion.p>
      </div>

      {/* Showcase Frame matching idle.space's rounded-[40px] container */}
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.97, filter: 'blur(10px)' }}
        whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        viewport={{ once: false, amount: 0.2 }}
        transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="relative mt-[44px] md:mt-[68px] w-full max-w-[366px] md:max-w-[820px]"
      >
        <div
          className="relative w-full aspect-square overflow-hidden rounded-[24px] md:rounded-[40px] border-[0.5px] border-white bg-black select-none"
          style={{
            boxShadow: '0px 10px 40px -10px rgba(10, 10, 10, 0.30)',
          }}
        >
          <img
            src="/assets/many-potholes-on-road.webp"
            alt="Road with multiple potholes being scanned by PotholeAI"
            loading="lazy"
            decoding="async"
            className="block w-full h-full object-cover pointer-events-none"
          />

          {/* Animated Red Detection Rectangle using Framer Motion */}
          <motion.div
            animate={{
              left: currentBox.left,
              top: currentBox.top,
              width: currentBox.width,
              height: currentBox.height,
            }}
            transition={{
              type: 'spring',
              stiffness: 85,
              damping: 18,
              mass: 0.9,
            }}
            className="absolute z-10 pointer-events-none rounded-[6px]"
            style={{
              border: '2.5px solid #ef4444',
              backgroundColor: 'rgba(239, 68, 68, 0.14)',
              boxShadow:
                '0 0 24px rgba(239, 68, 68, 0.55), inset 0 0 12px rgba(239, 68, 68, 0.25)',
            }}
          >
            {/* YOLO-style Detection Label Tag */}
            <div
              className="absolute -top-[24px] -left-[2px] flex items-center gap-1.5 px-2 py-0.5 rounded-t-[4px] rounded-br-[4px] bg-[#ef4444] text-white whitespace-nowrap shadow-sm"
              style={{ fontFamily: 'var(--font-geist-mono)' }}
            >
              <span className="text-[10px] md:text-[11px] font-bold tracking-[0.3px]">
                Pothole {currentBox.confidence}
              </span>
              <span className="hidden md:inline text-[9px] px-1 py-0.2 bg-black/25 rounded text-white/95">
                {currentBox.severity}
              </span>
            </div>

            {/* Corner Reticle Accents */}
            <span className="absolute -top-[2px] -left-[2px] w-2.5 h-2.5 border-t-2 border-l-2 border-white" />
            <span className="absolute -top-[2px] -right-[2px] w-2.5 h-2.5 border-t-2 border-r-2 border-white" />
            <span className="absolute -bottom-[2px] -left-[2px] w-2.5 h-2.5 border-b-2 border-l-2 border-white" />
            <span className="absolute -bottom-[2px] -right-[2px] w-2.5 h-2.5 border-b-2 border-r-2 border-white" />
          </motion.div>

          {/* Inner Glass Highlight */}
          <div
            className="pointer-events-none absolute inset-0 rounded-[inherit]"
            style={{ boxShadow: 'inset 0px 0px 12px 0px rgba(255, 255, 255, 0.5)' }}
          />
        </div>
      </motion.div>
    </section>
  );
};
