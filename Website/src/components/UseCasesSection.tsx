import React from 'react';
import { motion } from 'framer-motion';

interface UseCaseCard {
  id: string;
  title: string;
  description: string;
  tag?: string;
  imageSrc: string;
  imageAlt: string;
}

const USE_CASES: UseCaseCard[] = [
  {
    id: 'municipal',
    title: 'City Road Checks',
    description:
      'Help city teams find broken streets faster and know which roads need fixing first',
    imageSrc: '/assets/placeholder-1.webp',
    imageAlt: 'City inspector checking road pothole alert on phone',
  },
  {
    id: 'commuter-alerts',
    title: 'Driver Warning Alerts',
    tag: 'Live',
    description:
      'Warn drivers about deep potholes ahead so they can slow down in time and protect their cars',
    imageSrc: '/assets/placeholder-2.webp',
    imageAlt: 'Caution potholes ahead warning sign next to damaged road',
  },
  {
    id: 'smart-city-gis',
    title: 'Community Road Maps',
    description:
      'Combine dashcam clips from everyday drivers to build a live map of road quality across the city',
    imageSrc: '/assets/placeholder-3.webp',
    imageAlt: 'City map showing pothole hazards and safer routes',
  },
  {
    id: 'pedestrian-hazards',
    title: 'Reporting Pedestrian Hazards',
    description:
      'Help identify open manholes and deep road hazards to keep everyone on the streets safe',
    imageSrc: '/assets/placeholder-4.webp',
    imageAlt: 'Illustration of an open manhole hazard on the street',
  },
];

export const UseCasesSection: React.FC = () => {
  return (
    <section
      id="use-cases"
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
          Where it makes a difference
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: false, amount: 0.3 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="text-[15px] md:text-[16px] font-[360] text-center leading-[22px] md:leading-6 tracking-[-0.15px] md:tracking-[-0.16px] max-w-[340px] md:max-w-[590px]"
          style={{ color: 'color(display-p3 0.4155 0.4471 0.5105)' }}
        >
          From everyday car dashcams to city inspection vans, PotholeAI turns normal road videos
          into helpful maps that get streets fixed faster.
        </motion.p>
      </div>

      {/* 2x2 Grid with Optimized WebP Illustrations */}
      <div className="grid grid-cols-1 md:grid-cols-2 md:gap-x-[4.1667%] gap-y-[64px] md:gap-y-[96px] mt-[44px] md:mt-[68px] w-full max-w-[960px]">
        {USE_CASES.map((item, idx) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 26, filter: 'blur(10px)' }}
            whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            viewport={{ once: false, amount: 0.2 }}
            transition={{
              duration: 0.75,
              delay: (idx % 2) * 0.1,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex flex-col items-center gap-[20px] w-full max-w-[350px] md:max-w-[460px] justify-self-center"
          >
            <motion.div
              whileHover={{ y: -6, scale: 1.01 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="relative flex w-full aspect-square items-center justify-center overflow-hidden rounded-[20px] md:rounded-[24px] border-[0.5px] border-white bg-white"
              style={{
                boxShadow: '0px 10px 40px -10px rgba(10, 10, 10, 0.15)',
              }}
            >
              <img
                src={item.imageSrc}
                alt={item.imageAlt}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover block"
              />

              <div
                className="pointer-events-none absolute inset-0 rounded-[inherit]"
                style={{ boxShadow: 'inset 0px 0px 12px 0px rgba(255, 255, 255, 0.5)' }}
              />
            </motion.div>

            <div className="flex flex-col items-center gap-[10px] md:gap-3.5">
              <div className="flex items-center gap-[8px] md:gap-2 justify-center">
                <p
                  className="text-[20px] md:text-[24px] font-semibold text-center tracking-[-0.72px] md:tracking-[-0.96px] leading-[normal]"
                  style={{ color: 'color(display-p3 0 0 0)' }}
                >
                  {item.title}
                </p>
                {item.tag && (
                  <span
                    className="flex items-center justify-center px-[6px] md:px-2 rounded-[4px] shrink-0 uppercase text-white text-[9px] font-bold leading-[18px] md:leading-5 tracking-[0.36px] bg-black"
                    style={{ fontFamily: 'var(--font-geist-mono)' }}
                  >
                    {item.tag}
                  </span>
                )}
              </div>
              <p
                className="text-[15px] md:text-[16px] font-[360] text-center leading-[22px] md:leading-6 tracking-[-0.15px] md:tracking-[-0.16px] w-[280px] md:w-[340px]"
                style={{ color: 'color(display-p3 0.4155 0.4471 0.5105)' }}
              >
                {item.description}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
};
