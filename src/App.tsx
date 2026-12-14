import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Ch01Quantum } from './chapters/Ch01Quantum';
import { Ch02Math } from './chapters/Ch02Math';
import { Ch03Entangle } from './chapters/Ch03Entangle';
import { Ch04Protocol } from './chapters/Ch04Protocol';
import { Ch05Lab } from './chapters/Ch05Lab';
import { Ch06Quiz } from './chapters/Ch06Quiz';
import { Ch07Beyond } from './chapters/Ch07Beyond';
import { CURRICULUM, type SectionId } from './chapters/curriculum';
import { Hook } from './chapters/Hook';
import {
  ChapterTransition,
  type TransitionRequest,
} from './components/transitions/ChapterTransition';
import { Button } from './components/ui/Button';
import { ResetIcon } from './components/ui/Icons';
import { ProgressPath } from './components/ui/ProgressPath';
import { GATED_NAVIGATION } from './config/features';
import { useReducedMotion } from './lib/useReducedMotion';
import { useProgressStore } from './store/progress';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const reducedMotion = useReducedMotion();
  const lenisRef = useRef<Lenis | null>(null);
  const setCurrentSection = useProgressStore((s) => s.setCurrentSection);
  const unlockedSections = useProgressStore((s) => s.unlockedSections);
  const unlockSection = useProgressStore((s) => s.unlockSection);
  const resetProgress = useProgressStore((s) => s.resetProgress);
  const [transitionRequest, setTransitionRequest] = useState<TransitionRequest | null>(null);

  const isVisible = useCallback(
    (id: SectionId) => !GATED_NAVIGATION || unlockedSections.includes(id),
    [unlockedSections],
  );

  // Sync Lenis smooth scroll with GSAP ScrollTrigger (disabled when reduced motion is preferred)
  useEffect(() => {
    if (reducedMotion) {
      lenisRef.current = null;
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  // Refresh ScrollTrigger and Lenis dimensions whenever newly unlocked chapters mount
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [unlockedSections]);

  // Track which chapter section is currently centered in the viewport
  useEffect(() => {
    const triggers = CURRICULUM.map((chapter) => {
      const el = document.getElementById(`section-${chapter.id}`);
      if (!el) return null;

      return ScrollTrigger.create({
        trigger: el,
        start: 'top 52%',
        end: 'bottom 52%',
        onEnter: () => setCurrentSection(chapter.id),
        onEnterBack: () => setCurrentSection(chapter.id),
      });
    }).filter((t): t is ScrollTrigger => t !== null);

    return () => {
      triggers.forEach((t) => t.kill());
    };
  }, [setCurrentSection, unlockedSections]);

  const scrollToSection = useCallback(
    (sectionId: SectionId, immediate = false) => {
      const el = document.getElementById(`section-${sectionId}`);
      if (!el) return;

      if (lenisRef.current && !reducedMotion) {
        lenisRef.current.scrollTo(el, { immediate });
      } else {
        el.scrollIntoView({ behavior: immediate || reducedMotion ? 'auto' : 'smooth' });
      }
      setCurrentSection(sectionId);
    },
    [reducedMotion, setCurrentSection],
  );

  const handleAdvance = useCallback(
    (targetId: SectionId, origin?: { x: number; y: number }) => {
      if (GATED_NAVIGATION) {
        unlockSection(targetId);
      }
      setTransitionRequest({
        targetId,
        origin,
        nonce: Date.now(),
      });
    },
    [unlockSection],
  );

  const handleJumpDuringTransition = useCallback(
    (targetId: SectionId) => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
      scrollToSection(targetId, true);
    },
    [scrollToSection],
  );

  const handleTransitionComplete = useCallback(() => {
    setTransitionRequest(null);
    lenisRef.current?.resize();
    ScrollTrigger.refresh();
  }, []);

  const handleStartOver = useCallback(() => {
    resetProgress();
    window.requestAnimationFrame(() => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
      scrollToSection('hook', true);
    });
  }, [resetProgress, scrollToSection]);

  const gatedCtaLabel = GATED_NAVIGATION ? 'Show me more' : undefined;

  return (
    <div className="min-h-screen bg-[#FFF8EC] text-[#1E1B3A]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 px-4 py-2 rounded-full bg-[#FFD23F] border-[3px] border-[#1E1B3A] font-display font-bold text-sm text-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A]"
      >
        Skip to course content
      </a>

      <ProgressPath
        onNavigate={(id) => scrollToSection(id, false)}
        onStartOver={handleStartOver}
      />

      <main id="main-content" tabIndex={-1}>
        {isVisible('hook') && <Hook onAdvance={handleAdvance} ctaLabel={gatedCtaLabel} />}
        {isVisible('ch01') && <Ch01Quantum onAdvance={handleAdvance} ctaLabel={gatedCtaLabel} />}
        {isVisible('ch02') && <Ch02Math onAdvance={handleAdvance} ctaLabel={gatedCtaLabel} />}
        {isVisible('ch03') && <Ch03Entangle onAdvance={handleAdvance} ctaLabel={gatedCtaLabel} />}
        {isVisible('ch04') && <Ch04Protocol onAdvance={handleAdvance} ctaLabel={gatedCtaLabel} />}
        {isVisible('ch05') && <Ch05Lab onAdvance={handleAdvance} ctaLabel={gatedCtaLabel} />}
        {isVisible('ch06') && <Ch06Quiz onAdvance={handleAdvance} ctaLabel={gatedCtaLabel} />}
        {isVisible('ch07') && <Ch07Beyond onStartOver={handleStartOver} />}
      </main>

      <footer className="border-t-[3px] border-[#1E1B3A] bg-[#FFF1D6] py-8 px-4 text-center space-y-3">
        <p className="font-display font-semibold text-sm text-[#55507A] m-0">
          Teleport Canvas · Interactive Quantum Communication Course
        </p>
        {GATED_NAVIGATION && (
          <div>
            <Button variant="paper" size="sm" onClick={handleStartOver}>
              <ResetIcon className="w-4 h-4" />
              Start over
            </Button>
          </div>
        )}
      </footer>

      <ChapterTransition
        request={transitionRequest}
        onJumpToSection={handleJumpDuringTransition}
        onComplete={handleTransitionComplete}
      />
    </div>
  );
}
