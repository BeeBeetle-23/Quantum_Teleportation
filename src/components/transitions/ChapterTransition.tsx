import { useEffect, useRef, useState } from 'react';
import { CHAPTER_BY_ID, type SectionId } from '../../chapters/curriculum';
import { useReducedMotion } from '../../lib/useReducedMotion';
import { Badge } from '../ui/Badge';

export interface TransitionRequest {
  targetId: SectionId;
  origin?: { x: number; y: number };
  nonce: number;
}

interface ChapterTransitionProps {
  request: TransitionRequest | null;
  onJumpToSection: (targetId: SectionId) => void;
  onComplete: () => void;
}

type Phase = 'idle' | 'arm' | 'in' | 'hold' | 'out';

export function ChapterTransition({
  request,
  onJumpToSection,
  onComplete,
}: ChapterTransitionProps) {
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('idle');
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    finishedRef.current = false;

    if (!request) {
      setPhase('idle');
      return;
    }

    if (reducedMotion) {
      onJumpToSection(request.targetId);
      onComplete();
      return;
    }

    setPhase('arm');
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = window.requestAnimationFrame(() => {
        setPhase('in');
      });
    });

    // Scroll to target once screen is covered
    const jumpTimer = window.setTimeout(() => {
      setPhase('hold');
      onJumpToSection(request.targetId);
    }, 260);

    // Begin wipe out after ~0.9s hold (total <= 1.45s)
    const outTimer = window.setTimeout(() => {
      setPhase('out');
    }, 1140);

    const endTimer = window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        setPhase('idle');
        onComplete();
      }
    }, 1440);

    timersRef.current = [jumpTimer, outTimer, endTimer];

    const skipTransition = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      onJumpToSection(request.targetId);
      setPhase('idle');
      onComplete();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'PageDown') {
        skipTransition();
      }
    };

    window.addEventListener('wheel', skipTransition, { passive: true, once: true });
    window.addEventListener('touchmove', skipTransition, { passive: true, once: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      window.removeEventListener('wheel', skipTransition);
      window.removeEventListener('touchmove', skipTransition);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [request, reducedMotion, onJumpToSection, onComplete]);

  if (!request || phase === 'idle' || reducedMotion) {
    return null;
  }

  const meta = CHAPTER_BY_ID[request.targetId];
  const originX = request.origin?.x ?? window.innerWidth / 2;
  const originY = request.origin?.y ?? window.innerHeight * 0.75;

  const clipPath =
    phase === 'arm'
      ? `circle(0px at ${originX}px ${originY}px)`
      : phase === 'in' || phase === 'hold'
        ? `circle(155vmax at ${originX}px ${originY}px)`
        : `circle(0px at 50% 0%)`;

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={() => {
        timersRef.current.forEach((id) => window.clearTimeout(id));
        onJumpToSection(request.targetId);
        setPhase('idle');
        onComplete();
      }}
      style={{
        backgroundColor: meta.accentColor,
        clipPath,
        transition: 'clip-path 260ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-6 cursor-pointer"
    >
      <div
        className={[
          'max-w-lg w-full bg-[#FFF8EC] border-[4px] border-[#1E1B3A] rounded-[24px] p-6 sm:p-8',
          'shadow-[8px_8px_0px_#1E1B3A] text-center transition-all duration-200',
          phase === 'hold' ? 'opacity-100 scale-100' : 'opacity-90 scale-95',
        ].join(' ')}
      >
        <div className="flex justify-center mb-3">
          <Badge color={meta.accentColor}>{meta.levelBadge}</Badge>
        </div>
        <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#1E1B3A] mb-2">
          {meta.title}
        </h2>
        <p className="text-base sm:text-lg font-bold text-[#55507A] mb-4">
          {meta.teaser}
        </p>
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#55507A]">
          Scroll or click to skip
        </p>
      </div>
    </div>
  );
}
