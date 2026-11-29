import React from 'react';
import { motion } from 'framer-motion';
import { Camera } from 'lucide-react';
import { ShimmerButton } from '@/components/ui/shimmer-button';

interface CtaSectionProps {
  onOpenScanner: () => void;
}

export const CtaSection: React.FC<CtaSectionProps> = ({ onOpenScanner }) => {
  return (
    <section
      id="scan-cta"
      className="flex flex-col items-center overflow-x-clip scroll-mt-[110px] md:scroll-mt-[140px] mt-[144px] md:mt-[220px] px-4 md:px-6"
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
          Ready to test the road?
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="text-[15px] md:text-[16px] font-[360] text-center leading-[22px] md:leading-6 tracking-[-0.15px] md:tracking-[-0.16px] max-w-[340px] md:max-w-[540px]"
          style={{ color: 'color(display-p3 0.4155 0.4471 0.5105)' }}
        >
          Take a quick photo with your camera, or upload a road video from your device to spot
          potholes right away and open the full dashboard.
        </motion.p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
        whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        viewport={{ once: false, amount: 0.3 }}
        transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="mt-[44px] md:mt-[64px] flex flex-col items-center"
      >
        <ShimmerButton
          borderRadius="12px"
          onClick={onOpenScanner}
          className="h-[52px] px-[28px] py-0 text-[16px] font-medium shadow-[0_10px_30px_-8px_rgba(10,10,10,0.35)]"
        >
          <Camera className="w-[20px] h-[20px] stroke-[2]" />
          <span>Scan Road Now</span>
        </ShimmerButton>
      </motion.div>
    </section>
  );
};
