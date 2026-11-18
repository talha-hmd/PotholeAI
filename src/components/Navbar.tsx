import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, X } from 'lucide-react';
import { ShimmerButton } from '@/components/ui/shimmer-button';

interface NavbarProps {
  onOpenScanner: () => void;
  onNavigateSection: (id: string) => void;
}

const NAV_ITEMS = [
  { id: 'stats', label: 'Stats' },
  { id: 'live-detection', label: 'Live Demo' },
  { id: 'use-cases', label: 'Use Cases' },
];

export const Navbar: React.FC<NavbarProps> = ({ onOpenScanner, onNavigateSection }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');

  const lastScrollYRef = useRef<number>(0);
  const manualOpenScrollYRef = useRef<number | null>(null);

  // Lock body scroll when full-screen mobile menu is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  // Track scroll to collapse desktop navbar into circular hamburger button on scroll down, and track active section
  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      const prevY = lastScrollYRef.current;
      const delta = currentY - prevY;

      if (currentY < 60) {
        setIsCollapsed(false);
        manualOpenScrollYRef.current = null;
      } else if (delta > 6 && currentY > 90) {
        if (
          manualOpenScrollYRef.current === null ||
          Math.abs(currentY - manualOpenScrollYRef.current) > 110
        ) {
          setIsCollapsed(true);
          manualOpenScrollYRef.current = null;
        }
      }

      lastScrollYRef.current = currentY;

      // Determine which section is active in viewport
      const viewportMiddle = window.innerHeight * 0.42;
      let currentActive = '';
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= viewportMiddle && rect.bottom >= 120) {
          currentActive = item.id;
        }
      }
      setActiveSection(currentActive);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExpandFromCircle = () => {
    setIsCollapsed(false);
    manualOpenScrollYRef.current = window.scrollY;
  };

  return (
    <>
      {/* Mobile View: Circular Hamburger Button Only on Top-Right (Aligned with page side margin) */}
      <div className="fixed top-5 right-4 z-[110] md:hidden">
        <motion.button
          type="button"
          aria-label="Open navigation menu"
          initial={{ opacity: 0, scale: 0.85, filter: 'blur(6px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          whileTap={{ scale: 0.94 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => setMobileOpen(true)}
          className="flex w-[50px] h-[50px] items-center justify-center rounded-full border-[0.5px] border-white/85 bg-[rgba(229,231,236,0.45)] shadow-[0_10px_40px_-10px_rgba(10,10,10,0.22)] backdrop-blur-[18px] cursor-pointer"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 18 18"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M15 5H3C2.5859 5 2.25 4.6641 2.25 4.25C2.25 3.8359 2.5859 3.5 3 3.5H15C15.4141 3.5 15.75 3.8359 15.75 4.25C15.75 4.6641 15.4141 5 15 5Z"
              fill="black"
            />
            <path
              d="M15 9.75H3C2.5859 9.75 2.25 9.4141 2.25 9C2.25 8.5859 2.5859 8.25 3 8.25H15C15.4141 8.25 15.75 8.5859 15.75 9C15.75 9.4141 15.4141 9.75 15 9.75Z"
              fill="black"
            />
            <path
              d="M15 14.5H3C2.5859 14.5 2.25 14.1641 2.25 13.75C2.25 13.3359 2.5859 13 3 13H15C15.4141 13 15.75 13.3359 15.75 13.75C15.75 14.1641 15.4141 14.5 15 14.5Z"
              fill="black"
            />
          </svg>
        </motion.button>
      </div>

      {/* Mobile Full-Screen Menu Overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile-fullscreen-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[150] bg-[#ffffff] flex flex-col justify-between px-6 py-6 md:hidden"
          >
            {/* Top Bar: Properly Sized PotholeAI Logo + Close X Button */}
            <div className="flex items-center justify-between w-full pt-1">
              <button
                type="button"
                aria-label="Back to top"
                onClick={() => {
                  setMobileOpen(false);
                  scrollToTop();
                }}
                className="flex items-center gap-2.5 border-0 bg-transparent p-0 cursor-pointer"
              >
                <img
                  src="/assets/icon.svg"
                  alt="PotholeAI logo"
                  className="w-[32px] h-[32px] object-contain"
                />
              </button>

              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="flex w-[42px] h-[42px] items-center justify-center border-0 bg-transparent text-[#222222] hover:text-black p-0 cursor-pointer transition-transform active:scale-90"
              >
                <X className="w-7 h-7 stroke-[1.75]" />
              </button>
            </div>

            {/* Center Vertically Stacked Large Section Links */}
            <nav className="my-auto flex flex-col items-center justify-center gap-8">
              {NAV_ITEMS.map((item, idx) => {
                const isActive = activeSection === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                    transition={{
                      duration: 0.38,
                      delay: 0.04 * idx,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    onClick={() => {
                      setMobileOpen(false);
                      onNavigateSection(item.id);
                    }}
                    className={`border-0 bg-transparent p-0 text-[30px] tracking-[-0.8px] leading-tight cursor-pointer transition-colors ${
                      isActive ? 'text-black font-medium' : 'text-[#2b2b2b] font-normal hover:text-black'
                    }`}
                  >
                    {item.label}
                  </motion.button>
                );
              })}

              <motion.button
                type="button"
                initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                transition={{
                  duration: 0.38,
                  delay: 0.04 * NAV_ITEMS.length,
                  ease: [0.22, 1, 0.36, 1],
                }}
                onClick={() => {
                  setMobileOpen(false);
                  onOpenScanner();
                }}
                className="border-0 bg-transparent p-0 text-[30px] font-normal tracking-[-0.8px] leading-tight text-[#2b2b2b] hover:text-black cursor-pointer transition-colors"
              >
                Scan Road
              </motion.button>
            </nav>

            {/* Empty bottom spacer to keep links vertically centered without any social links */}
            <div className="h-[42px]" aria-hidden="true" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Floating Glass Header — Morphs into Circular Hamburger Button on Scroll Down */}
      <motion.header
        initial={{ opacity: 0, y: -18, filter: 'blur(8px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="fixed top-7 left-0 right-0 hidden md:flex justify-center z-50 px-6 pointer-events-none"
      >
        <motion.div
          layout
          animate={{
            width: isCollapsed ? 52 : 840,
            height: isCollapsed ? 52 : 56,
            borderRadius: isCollapsed ? 9999 : 18,
          }}
          transition={{
            type: 'spring',
            stiffness: 360,
            damping: 30,
            mass: 0.85,
          }}
          className="pointer-events-auto relative flex items-center justify-center overflow-hidden border-[0.5px] border-white/85 bg-[rgba(229,231,236,0.45)] shadow-[0_10px_40px_-10px_rgba(10,10,10,0.20)] backdrop-blur-[18px]"
        >
          <AnimatePresence mode="wait" initial={false}>
            {isCollapsed ? (
              <motion.button
                key="collapsed-trigger"
                type="button"
                aria-label="Open navigation bar"
                onClick={handleExpandFromCircle}
                initial={{ opacity: 0, scale: 0.75 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.75 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="w-full h-full flex items-center justify-center bg-transparent border-0 cursor-pointer group"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 18 18"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="transition-transform duration-200 group-hover:scale-105"
                >
                  <path
                    d="M15 5H3C2.5859 5 2.25 4.6641 2.25 4.25C2.25 3.8359 2.5859 3.5 3 3.5H15C15.4141 3.5 15.75 3.8359 15.75 4.25C15.75 4.6641 15.4141 5 15 5Z"
                    fill="black"
                  />
                  <path
                    d="M15 9.75H3C2.5859 9.75 2.25 9.4141 2.25 9C2.25 8.5859 2.5859 8.25 3 8.25H15C15.4141 8.25 15.75 8.5859 15.75 9C15.75 9.4141 15.4141 9.75 15 9.75Z"
                    fill="black"
                  />
                  <path
                    d="M15 14.5H3C2.5859 14.5 2.25 14.1641 2.25 13.75C2.25 13.3359 2.5859 13 3 13H15C15.4141 13 15.75 13.3359 15.75 13.75C15.75 14.1641 15.4141 14.5 15 14.5Z"
                    fill="black"
                  />
                </svg>
              </motion.button>
            ) : (
              <motion.div
                key="expanded-bar"
                initial={{ opacity: 0, filter: 'blur(4px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, filter: 'blur(4px)' }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="w-full h-full flex items-center justify-between pl-5 pr-2.5"
              >
                {/* Brand Logo & Name */}
                <button
                  type="button"
                  aria-label="Back to top"
                  onClick={scrollToTop}
                  className="flex items-center gap-2.5 border-0 bg-transparent p-0 cursor-pointer group shrink-0"
                >
                  <img
                    src="/assets/icon.svg"
                    alt="PotholeAI logo"
                    className="w-[24px] h-[24px] object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                  <span className="text-[17px] font-semibold tracking-[-0.68px] text-black">
                    PotholeAI
                  </span>
                </button>

                {/* Animated Navigation Links */}
                <nav className="flex items-center gap-7 text-[16px]">
                  {NAV_ITEMS.map((item) => {
                    const isActive = activeSection === item.id;
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        onClick={() => onNavigateSection(item.id)}
                        animate={{
                          color: isActive ? '#000000' : '#6a7282',
                        }}
                        whileHover={{ color: '#000000', y: -1 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className={`relative bg-transparent border-0 px-1 py-1 cursor-pointer tracking-[-0.2px] ${
                          isActive ? 'font-medium' : 'font-[380]'
                        }`}
                      >
                        <span>{item.label}</span>
                        {isActive && (
                          <motion.span
                            layoutId="activeNavbarDot"
                            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                            className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-black"
                          />
                        )}
                      </motion.button>
                    );
                  })}
                </nav>

                {/* ShimmerButton CTA with balanced Camera icon */}
                <ShimmerButton
                  borderRadius="11px"
                  onClick={onOpenScanner}
                  className="h-[38px] px-3.5 py-0 text-[14px] font-normal shrink-0"
                >
                  <Camera className="w-[15px] h-[15px] stroke-[2] shrink-0" />
                  <span>Scan Road</span>
                </ShimmerButton>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.header>
    </>
  );
};
