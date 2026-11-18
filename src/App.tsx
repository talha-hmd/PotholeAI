import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { StatsSection } from './components/StatsSection';
import { PotholeDetectionDemo } from './components/PotholeDetectionDemo';
import { UseCasesSection } from './components/UseCasesSection';
import { CtaSection } from './components/CtaSection';
import { Footer } from './components/Footer';
import { ScannerModal } from './components/ScannerModal';
import { InteractiveGrid } from './components/ui/interactive-grid';

export const App: React.FC = () => {
  const [scannerOpen, setScannerOpen] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.25,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
    });
    lenisRef.current = lenis;

    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (scannerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [scannerOpen]);

  const handleNavigateSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { offset: -110, duration: 1.3 });
    } else {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="relative min-h-screen bg-[#f9fafb] text-black overflow-x-clip">
      {/* Subtle 21st.dev Light-Mode Interactive Hover Grid Background */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <InteractiveGrid
          cellSize={44}
          className="[mask-image:radial-gradient(ellipse_85%_80%_at_50%_45%,black_55%,transparent_100%)]"
        />
      </div>

      <Navbar
        onOpenScanner={() => setScannerOpen(true)}
        onNavigateSection={handleNavigateSection}
      />

      <main className="relative z-10">
        <HeroSection />
        <StatsSection />
        <PotholeDetectionDemo />
        <UseCasesSection />
        <CtaSection onOpenScanner={() => setScannerOpen(true)} />
      </main>

      <div className="relative z-10">
        <Footer />
      </div>

      <ScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
};

export default App;
