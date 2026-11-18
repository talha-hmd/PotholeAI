import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion';

const ROTATING_WORDS = ['roads', 'streets', 'highways', 'commutes', 'drives'];

export const HeroSection: React.FC = () => {
  const [wordIndex, setWordIndex] = useState(0);
  const videoContainerRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: videoContainerRef,
    offset: ['start end', 'end start'],
  });

  const videoY = useTransform(scrollYProgress, [0, 1], [16, -20]);

  useEffect(() => {
    const interval = setInterval(() => {
      setWordIndex((prev) => (prev + 1) % ROTATING_WORDS.length);
    }, 2400);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="flex flex-col items-center pt-[124px] md:pt-[204px] px-4 md:px-6">
      <div className="flex flex-col items-center gap-[18px] md:gap-[36px] w-full max-w-[1360px]">
        {/* Mobile: Minor Third 40px bold scale (locked 92px height). Desktop: 1 fixed horizontal line (locked 88px height) */}
        <motion.h1
          initial={{ opacity: 0, y: 24, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="h-[92px] sm:h-[108px] md:h-[88px] flex flex-col md:flex-row items-center justify-center md:whitespace-nowrap text-[40px] sm:text-[48px] md:text-[62px] lg:text-[74px] font-semibold text-center tracking-[-1.6px] md:tracking-[-2.96px] text-black leading-[1.12] md:leading-none w-full max-w-none select-none"
          style={{ color: 'color(display-p3 0 0 0)' }}
        >
          <motion.span
            layout="position"
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="whitespace-nowrap"
          >
            Never fall on<span className="hidden md:inline">&nbsp;</span>
          </motion.span>
          <span className="inline-flex items-center justify-center whitespace-nowrap">
            <motion.span
              layout
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="inline-flex items-center justify-center relative"
            >
              <AnimatePresence mode="wait">
                <motion.span
                  key={ROTATING_WORDS[wordIndex]}
                  initial={{ opacity: 0, y: 12, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -12, filter: 'blur(8px)' }}
                  transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-block"
                >
                  {ROTATING_WORDS[wordIndex]}
                </motion.span>
              </AnimatePresence>
            </motion.span>
            <motion.span
              layout="position"
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            >
              &nbsp;again
            </motion.span>
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="text-[15px] md:text-[16px] font-[360] text-center leading-[22px] md:leading-6 tracking-[-0.15px] md:tracking-[-0.16px] max-w-[350px] md:max-w-[580px]"
          style={{ color: 'color(display-p3 0.4155 0.4471 0.5105)' }}
        >
          Bad roads damage cars and cause accidents every day. PotholeAI uses smart cameras to spot
          potholes early, map broken streets, and{' '}
          <strong className="font-semibold text-black">actually</strong> make your daily drive
          safer.
        </motion.p>
      </div>

      {/* Exact idle.space vertical phone container fitted with the vertical YouTube Short hero-video.mp4 */}
      <motion.div
        ref={videoContainerRef}
        style={{
          y: videoY,
          boxShadow: '0px 10px 40px -10px rgba(10, 10, 10, 0.50)',
          borderRadius: '50px',
        }}
        initial={{ opacity: 0, y: 36, scale: 0.96, filter: 'blur(10px)' }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.9, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="mt-[44px] md:mt-[68px] relative overflow-hidden bg-black border-[0.5px] border-white/80"
      >
        <div className="w-[308px] h-[548px] md:w-[402px] md:h-[715px] relative overflow-hidden rounded-[50px]">
          <video
            src="/assets/hero-video.mp4"
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover block"
          />
          <div
            className="pointer-events-none absolute inset-0 rounded-[inherit]"
            style={{ boxShadow: 'inset 0px 0px 12px 0px rgba(255, 255, 255, 0.5)' }}
          />
        </div>
      </motion.div>
    </section>
  );
};
