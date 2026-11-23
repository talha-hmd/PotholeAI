import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, animate } from 'framer-motion';

interface StatItemProps {
  target: number | string;
  decimals: number;
  suffix: string;
  label: string;
  delay?: number;
}

const AnimatedStat: React.FC<StatItemProps> = ({
  target,
  decimals,
  suffix,
  label,
  delay = 0,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: false, amount: 0.35 });
  const [displayValue, setDisplayValue] = useState<string>((0).toFixed(decimals));

  useEffect(() => {
    if (typeof target === 'string') return;
    if (!isInView) {
      setDisplayValue((0).toFixed(decimals));
      return;
    }

    const controls = animate(0, target, {
      duration: 1.9,
      delay: delay + 0.1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        setDisplayValue(latest.toFixed(decimals));
      },
    });

    return () => controls.stop();
  }, [isInView, target, decimals, delay]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24, filter: 'blur(10px)' }}
      animate={
        isInView
          ? { opacity: 1, y: 0, filter: 'blur(0px)' }
          : { opacity: 0, y: 24, filter: 'blur(10px)' }
      }
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col items-center justify-center py-8 md:py-10 px-6 text-center"
    >
      <div
        className="text-[52px] md:text-[72px] font-normal tracking-[-2.2px] md:tracking-[-3px] text-black leading-none select-none tabular-nums"
        style={{ fontFamily: 'var(--font-sans)', color: 'color(display-p3 0 0 0)' }}
      >
        {typeof target === 'string' ? target : displayValue}
        <span>{suffix}</span>
      </div>
      <p
        className="mt-4 md:mt-5 text-[15px] md:text-[16px] font-[360] text-center leading-[22px] md:leading-6 tracking-[-0.15px] md:tracking-[-0.16px]"
        style={{ color: 'color(display-p3 0.4155 0.4471 0.5105)' }}
      >
        {label}
      </p>
    </motion.div>
  );
};

export const StatsSection: React.FC = () => {
  return (
    <section
      id="stats"
      className="flex flex-col items-center mt-[144px] md:mt-[220px] px-4 md:px-6 scroll-mt-[120px]"
    >
      <div className="flex flex-col items-center gap-[18px] md:gap-[36px] w-full md:max-w-[1200px]">
        <motion.h2
          initial={{ opacity: 0, y: 24, filter: 'blur(10px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="text-[40px] sm:text-[48px] md:text-[76px] font-semibold text-center tracking-[-1.6px] md:tracking-[-3.04px] text-black leading-[1.12] md:leading-[80px] max-w-[340px] md:max-w-none"
          style={{ color: 'color(display-p3 0 0 0)' }}
        >
          Our stats don’t lie.
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="text-[15px] md:text-[16px] font-[360] text-center leading-[22px] md:leading-6 tracking-[-0.15px] md:tracking-[-0.16px] max-w-[340px] md:max-w-[600px]"
          style={{ color: 'color(display-p3 0.4155 0.4471 0.5105)' }}
        >
          YOLO26m validation · Best epoch 97/100 · 800 px training size.
          Recall 72.48%, mAP@50–95 49.79%, peak F1 0.76 at confidence 0.385.
        </motion.p>
      </div>

      {/* Inspired by inspiration-1-numbers.jpeg: 3 clean columns with vertical dividers */}
      <div className="mt-[44px] md:mt-[68px] w-full max-w-[1000px]">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#d1d5dc]">
          <AnimatedStat
            target={78.88}
            decimals={2}
            suffix="%"
            label="validation mAP@50"
            delay={0.05}
          />
          <AnimatedStat
            target={79.21}
            decimals={2}
            suffix="%"
            label="validation precision"
            delay={0.18}
          />
          <AnimatedStat
            target="CPU"
            decimals={0}
            suffix=""
            label="image and video detection"
            delay={0.3}
          />
        </div>
      </div>
    </section>
  );
};
