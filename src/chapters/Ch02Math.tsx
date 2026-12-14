import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Alice } from '../components/characters/Alice';
import { AmplitudeBars } from '../components/quantum/AmplitudeBars';
import { BlochSphereView } from '../components/quantum/BlochSphereView';
import { MeasurementHistogram } from '../components/quantum/MeasurementHistogram';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ArrowRightIcon, ResetIcon, StarIcon } from '../components/ui/Icons';
import { Slider } from '../components/ui/Slider';
import { SpeechBubble } from '../components/ui/SpeechBubble';
import {
  blochAngularDistanceDeg,
  blochToAmplitudes,
  measureBlochState,
  normalizeDeg,
  signedUnitCircleState,
  type BlochAngles,
} from '../lib/quantum/bloch';
import { sampleMeasurements } from '../lib/quantum/qubit';
import { useReducedMotion } from '../lib/useReducedMotion';
import { CHECKPOINT_IDS, useProgressStore } from '../store/progress';
import type { SectionId } from './curriculum';

gsap.registerPlugin(ScrollTrigger);

interface Ch02MathProps {
  onAdvance: (targetId: SectionId, origin?: { x: number; y: number }) => void;
  ctaLabel?: string;
}

function randomMysteryPoint(): BlochAngles {
  return {
    thetaDeg: Math.round(20 + Math.random() * 140),
    phiDeg: Math.round(Math.random() * 359),
  };
}

interface MysteryRoundResult {
  round: number;
  target: BlochAngles;
  guess: BlochAngles;
  measuredBit: 0 | 1;
  errorDeg: number;
}

export function Ch02Math({ onAdvance, ctaLabel = 'Continue to Chapter 03' }: Ch02MathProps) {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const morphTriggerRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const circleSvgRef = useRef<SVGSVGElement>(null);
  const clockSvgRef = useRef<SVGSVGElement>(null);
  const animRafRef = useRef<number | null>(null);

  const stars = useProgressStore((s) => s.stars);
  const earnStar = useProgressStore((s) => s.earnStar);
  const completeSection = useProgressStore((s) => s.completeSection);

  const starFlippedMix = Boolean(stars[CHECKPOINT_IDS.CH02_FLIPPED_MIX]);
  const starMysteryRounds = Boolean(stars[CHECKPOINT_IDS.CH02_MYSTERY_3_ROUNDS]);

  // Beat 1: 2D unit circle arrow angle (start at 37 deg -> ~ (0.80, 0.60))
  const [gammaDeg, setGammaDeg] = useState(37);
  const [draggingCircle, setDraggingCircle] = useState(false);
  const [beat1Hist, setBeat1Hist] = useState<{ zeros: number; ones: number } | null>(null);
  const [showCircleRule, setShowCircleRule] = useState(false);

  const circleState = useMemo(() => signedUnitCircleState(gammaDeg), [gammaDeg]);
  const circleP0Pct = Math.round(circleState.p0 * 100);
  const circleP1Pct = 100 - circleP0Pct;

  // Beat 2: Phase clock hand (0..360 deg) on |1> in a 50/50 mix
  const [phaseDeg, setPhaseDeg] = useState(45);
  const [draggingClock, setDraggingClock] = useState(false);
  const [beat2Hist, setBeat2Hist] = useState<{ zeros: number; ones: number } | null>(null);

  // Beat 3: Scroll-scrubbed build morph progress (0..1) + interactive Bloch sphere
  const [morphProgress, setMorphProgress] = useState(reducedMotion ? 1 : 0);
  const [blochAngles, setBlochAngles] = useState<BlochAngles>({ thetaDeg: 60, phiDeg: 30 });
  const [usedPresetNotice, setUsedPresetNotice] = useState(false);

  const blochInfo = useMemo(() => blochToAmplitudes(blochAngles), [blochAngles]);
  const blochP0Pct = Math.round(blochInfo.p0 * 100);
  const blochP1Pct = 100 - blochP0Pct;

  // Beat 4: Mystery point game (3 rounds)
  const [mysteryTarget, setMysteryTarget] = useState<BlochAngles>(() => randomMysteryPoint());
  const [mysteryBit, setMysteryBit] = useState<0 | 1 | null>(null);
  const [guessAngles, setGuessAngles] = useState<BlochAngles>({ thetaDeg: 90, phiDeg: 0 });
  const [roundRevealed, setRoundRevealed] = useState(false);
  const [mysteryHistory, setMysteryHistory] = useState<MysteryRoundResult[]>([]);

  // Scroll-scrubbed Beat 3 geometric build
  useEffect(() => {
    if (reducedMotion || !morphTriggerRef.current) {
      setMorphProgress(1);
      return;
    }

    const proxy = { p: 0 };
    const ctx = gsap.context(() => {
      gsap.to(proxy, {
        p: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: morphTriggerRef.current,
          start: 'top 80%',
          end: 'top 25%',
          scrub: 0.35,
          onUpdate: () => setMorphProgress(proxy.p),
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  useEffect(() => {
    return () => {
      if (animRafRef.current !== null) {
        window.cancelAnimationFrame(animRafRef.current);
      }
    };
  }, []);

  const checkFlippedMixCheckpoint = useCallback(
    (next: BlochAngles, manual: boolean) => {
      if (!manual) return;
      const dist = blochAngularDistanceDeg(next, { thetaDeg: 90, phiDeg: 180 });
      if (dist <= 15) {
        earnStar(CHECKPOINT_IDS.CH02_FLIPPED_MIX);
        setUsedPresetNotice(false);
      }
    },
    [earnStar],
  );

  const updateBlochManual = useCallback(
    (next: BlochAngles) => {
      if (animRafRef.current !== null) {
        window.cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
      setBlochAngles(next);
      setUsedPresetNotice(false);
      checkFlippedMixCheckpoint(next, true);
    },
    [checkFlippedMixCheckpoint],
  );

  const animateBlochTo = (target: BlochAngles, isFlippedPreset = false) => {
    if (animRafRef.current !== null) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    if (isFlippedPreset && !starFlippedMix) {
      setUsedPresetNotice(true);
    } else {
      setUsedPresetNotice(false);
    }

    if (reducedMotion) {
      setBlochAngles(target);
      return;
    }

    const start = { ...blochAngles };
    // Shortest angular path around phi
    let dPhi = target.phiDeg - start.phiDeg;
    if (dPhi > 180) dPhi -= 360;
    if (dPhi < -180) dPhi += 360;

    const startTime = performance.now();
    const duration = 360;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setBlochAngles({
        thetaDeg: start.thetaDeg + (target.thetaDeg - start.thetaDeg) * eased,
        phiDeg: normalizeDeg(start.phiDeg + dPhi * eased),
      });
      if (t < 1) {
        animRafRef.current = window.requestAnimationFrame(step);
      } else {
        animRafRef.current = null;
      }
    };
    animRafRef.current = window.requestAnimationFrame(step);
  };

  // Pointer drag helpers for Beat 1 circle & Beat 2 phase clock
  const updateAngleFromSvgPointer = (
    svg: SVGSVGElement | null,
    clientX: number,
    clientY: number,
    onAngle: (deg: number) => void,
  ) => {
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = cy - clientY; // +Y up
    if (Math.hypot(dx, dy) < 6) return;
    const deg = Math.round(normalizeDeg((Math.atan2(dy, dx) * 180) / Math.PI));
    onAngle(deg);
  };

  // Beat 1 coordinates in SVG (center 130, 130; radius 90)
  const cCenter = 130;
  const cRadius = 90;
  const arrowTipX = cCenter + circleState.alpha * cRadius;
  const arrowTipY = cCenter - circleState.beta * cRadius;

  // Beat 2 clock hand coordinates (center 110, 110; radius 75)
  const kCenter = 110;
  const kRadius = 74;
  const phaseRad = (phaseDeg * Math.PI) / 180;
  const clockTipX = kCenter + Math.cos(phaseRad) * kRadius;
  const clockTipY = kCenter - Math.sin(phaseRad) * kRadius;

  // Beat 4 handlers
  const handleMeasureMystery = () => {
    if (mysteryBit !== null) return;
    const bit = measureBlochState(mysteryTarget);
    setMysteryBit(bit);
    // Gently hint initial guess toward the measured hemisphere equator? Keep at equator default so user decides.
  };

  const handleLockGuess = () => {
    if (mysteryBit === null || roundRevealed) return;
    const errorDeg = Math.round(blochAngularDistanceDeg(mysteryTarget, guessAngles));
    const nextRound: MysteryRoundResult = {
      round: mysteryHistory.length + 1,
      target: mysteryTarget,
      guess: guessAngles,
      measuredBit: mysteryBit,
      errorDeg,
    };
    const nextHist = [...mysteryHistory, nextRound];
    setMysteryHistory(nextHist);
    setRoundRevealed(true);

    if (nextHist.length >= 3) {
      earnStar(CHECKPOINT_IDS.CH02_MYSTERY_3_ROUNDS);
    }
  };

  const handleNextMysteryRound = () => {
    setMysteryTarget(randomMysteryPoint());
    setMysteryBit(null);
    setGuessAngles({ thetaDeg: 90, phiDeg: 0 });
    setRoundRevealed(false);
  };

  const handleResetMysteryGame = () => {
    setMysteryHistory([]);
    handleNextMysteryRound();
  };

  const mysteryFinished = mysteryHistory.length >= 3 && roundRevealed;
  const averageMysteryError = mysteryHistory.length
    ? Math.round(
        mysteryHistory.reduce((acc, r) => acc + r.errorDeg, 0) / mysteryHistory.length,
      )
    : 0;

  const handleContinue = () => {
    completeSection('ch02');
    const rect = ctaRef.current?.getBoundingClientRect();
    onAdvance(
      'ch03',
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined,
    );
  };

  // Morph SVG geometry values for Beat 3 bridge
  const tiltScaleX = 1 - morphProgress * 0.42;
  const phaseRingScaleY = 0.25 + (1 - morphProgress) * 0.55;
  const quarterArcScale = 1 + morphProgress; // 1x -> 2x mapping note (g -> 2g)

  return (
    <section
      id="section-ch02"
      ref={rootRef}
      aria-label="Chapter 02: The Mathematics"
      className="relative border-t-[4px] border-[#1E1B3A] bg-[#FFF4CC] py-20 sm:py-28 px-4"
    >
      <div className="max-w-4xl mx-auto space-y-12 sm:space-y-16">
        {/* HEADER */}
        <header className="text-center space-y-4">
          <div className="flex justify-center">
            <Badge color="#FFD23F">Chapter 02 · The Mathematics</Badge>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#1E1B3A]">
            Arrows, clocks, and the sphere
          </h2>
          <p className="text-base sm:text-lg font-bold text-[#55507A] max-w-xl mx-auto">
            A qubit isn&apos;t just a percentage bar. It&apos;s a direction in space—with a hidden twist called phase.
          </p>
        </header>

        {/* BEAT 1: THE ARROW (UNIT CIRCLE WITH SIGNED REAL AMPLITUDES) */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FFD23F">Beat 1 · The Arrow</Badge>
            <button
              type="button"
              onClick={() => {
                setGammaDeg(37);
                setBeat1Hist(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              Reset (0.80, 0.60)
            </button>
          </div>

          <div className="space-y-2 mb-6">
            <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
              Amplitudes are coordinates on a circle
            </h3>
            <p className="text-base font-bold text-[#55507A]">
              Drag the arrow all the way around. Horizontal reach is the amplitude of <span className="font-mono text-[#1E1B3A]">|0&gt;</span>; vertical reach is the amplitude of <span className="font-mono text-[#1E1B3A]">|1&gt;</span>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[270px_1fr] items-center gap-6 mb-6">
            {/* Draggable Unit Circle */}
            <div className="flex flex-col items-center gap-2">
              <svg
                ref={circleSvgRef}
                viewBox="0 0 260 260"
                role="img"
                aria-label={`Unit circle arrow at ${gammaDeg} degrees, coordinates (${circleState.alpha.toFixed(2)}, ${circleState.beta.toFixed(2)})`}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDraggingCircle(true);
                  updateAngleFromSvgPointer(circleSvgRef.current, e.clientX, e.clientY, setGammaDeg);
                }}
                onPointerMove={(e) => {
                  if (!draggingCircle) return;
                  updateAngleFromSvgPointer(circleSvgRef.current, e.clientX, e.clientY, setGammaDeg);
                }}
                onPointerUp={() => setDraggingCircle(false)}
                onPointerCancel={() => setDraggingCircle(false)}
                className="w-60 h-60 rounded-[20px] border-[3px] border-[#1E1B3A] bg-[#FFF8EC] shadow-[4px_4px_0px_#1E1B3A] cursor-grab active:cursor-grabbing touch-none select-none"
              >
                {/* Axes */}
                <line x1="20" y1={cCenter} x2="240" y2={cCenter} stroke="#1E1B3A" strokeWidth="2" strokeDasharray="5 5" opacity="0.45" />
                <line x1={cCenter} y1="20" x2={cCenter} y2="240" stroke="#1E1B3A" strokeWidth="2" strokeDasharray="5 5" opacity="0.45" />

                {/* Unit circle */}
                <circle
                  cx={cCenter}
                  cy={cCenter}
                  r={cRadius}
                  fill="none"
                  stroke="#1E1B3A"
                  strokeWidth="3.5"
                />

                {/* Horizontal (|0>) and Vertical (|1>) projection legs */}
                <line
                  x1={cCenter}
                  y1={cCenter}
                  x2={arrowTipX}
                  y2={cCenter}
                  stroke="#3A9BFF"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <line
                  x1={arrowTipX}
                  y1={cCenter}
                  x2={arrowTipX}
                  y2={arrowTipY}
                  stroke="#FF9A1F"
                  strokeWidth="5"
                  strokeLinecap="round"
                />

                {/* Axis labels */}
                <text x="223" y={cCenter - 8} fontSize="12" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">|0&gt;</text>
                <text x={cCenter + 6} y="32" fontSize="12" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">|1&gt;</text>
                <text x="12" y={cCenter - 8} fontSize="11" fontWeight="700" fill="#55507A" fontFamily="JetBrains Mono">-|0&gt;</text>
                <text x={cCenter + 6} y="242" fontSize="11" fontWeight="700" fill="#55507A" fontFamily="JetBrains Mono">-|1&gt;</text>

                {/* State vector arrow */}
                <line
                  x1={cCenter}
                  y1={cCenter}
                  x2={arrowTipX}
                  y2={arrowTipY}
                  stroke="#1E1B3A"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <circle cx={cCenter} cy={cCenter} r="5" fill="#1E1B3A" />
                <circle
                  cx={arrowTipX}
                  cy={arrowTipY}
                  r="11"
                  fill="#FF5C7A"
                  stroke="#1E1B3A"
                  strokeWidth="3"
                />
              </svg>

              <span className="font-mono text-sm font-bold px-3 py-1 rounded-full bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A]">
                ({circleState.alpha.toFixed(2)}, {circleState.beta.toFixed(2)})
              </span>
            </div>

            {/* Slider + Shared Amplitude Bars + Rule */}
            <div className="space-y-4">
              <Slider
                label="Arrow angle around the circle"
                value={gammaDeg}
                min={0}
                max={360}
                step={1}
                onChange={setGammaDeg}
                valueDisplay={`${gammaDeg}°`}
                leftHint="0°"
                rightHint="360°"
                trackBackground="linear-gradient(90deg, #3A9BFF 0%, #FF9A1F 25%, #7B5CFF 50%, #FF5C7A 75%, #3A9BFF 100%)"
              />

              <AmplitudeBars
                alpha={circleState.alpha}
                beta={circleState.beta}
              />

              <div className="p-3.5 rounded-[14px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] space-y-2">
                <p className="text-sm font-bold text-[#1E1B3A] m-0">
                  The arrow always has length 1 because probabilities must add up to 100%. <strong>Amplitudes can be negative—probabilities never are.</strong>
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    aria-expanded={showCircleRule}
                    onClick={() => setShowCircleRule((v) => !v)}
                    className="font-mono text-xs font-bold underline underline-offset-4 cursor-pointer text-[#1E1B3A]"
                  >
                    {showCircleRule ? '▾ Hide math line' : '▸ See the length-1 rule'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setGammaDeg((g) => normalizeDeg(g + 180))}
                    className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-[#FFFFFF] border-[2px] border-[#1E1B3A] cursor-pointer hover:bg-[#FFD23F]"
                  >
                    Flip both signs (+180°)
                  </button>
                </div>
                {showCircleRule && (
                  <p className="font-mono text-xs font-bold text-[#55507A] m-0">
                    ({circleState.alpha.toFixed(2)})² + ({circleState.beta.toFixed(2)})² = {(circleState.p0 + circleState.p1).toFixed(2)} → {circleP0Pct}% + {circleP1Pct}% = 100%
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Histogram proving sign doesn't change measurement odds */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button
                variant="sky"
                onClick={() =>
                  setBeat1Hist(
                    sampleMeasurements(
                      { alpha: Math.abs(circleState.alpha), beta: Math.abs(circleState.beta) },
                      100,
                    ),
                  )
                }
              >
                Measure 100 times
              </Button>
              <span className="font-mono text-xs sm:text-sm font-bold text-[#55507A]">
                Expected odds: {circleP0Pct}% |0&gt; · {circleP1Pct}% |1&gt; (sign doesn&apos;t change the bars!)
              </span>
            </div>
            <MeasurementHistogram
              title={`100 measurements of (${circleState.alpha.toFixed(2)}, ${circleState.beta.toFixed(2)})`}
              zeros={beat1Hist ? beat1Hist.zeros : null}
              ones={beat1Hist ? beat1Hist.ones : null}
              emptyText='Click "Measure 100 times" (try positive & negative angles!)'
            />
          </div>
        </Card>

        {/* BEAT 2: PHASE CLOCK HAND */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#7B5CFF" textColor="#FFFFFF">Beat 2 · Phase</Badge>
            <button
              type="button"
              onClick={() => {
                setPhaseDeg(45);
                setBeat2Hist(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              Reset phase
            </button>
          </div>

          <div className="space-y-2 mb-6">
            <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
              An amplitude is a size at an angle
            </h3>
            <p className="text-base font-bold text-[#55507A]">
              Negative wasn&apos;t the whole story—that was just a 180° flip. The <span className="font-mono text-[#1E1B3A]">|1&gt;</span> amplitude can spin around a full <strong>phase clock</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] items-center gap-6 mb-6">
            {/* Draggable Phase Clock */}
            <div className="flex flex-col items-center gap-2">
              <svg
                ref={clockSvgRef}
                viewBox="0 0 220 220"
                role="img"
                aria-label={`Phase clock for |1> amplitude at ${phaseDeg} degrees`}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDraggingClock(true);
                  updateAngleFromSvgPointer(clockSvgRef.current, e.clientX, e.clientY, setPhaseDeg);
                }}
                onPointerMove={(e) => {
                  if (!draggingClock) return;
                  updateAngleFromSvgPointer(clockSvgRef.current, e.clientX, e.clientY, setPhaseDeg);
                }}
                onPointerUp={() => setDraggingClock(false)}
                onPointerCancel={() => setDraggingClock(false)}
                className="w-52 h-52 rounded-full border-[4px] border-[#1E1B3A] bg-[#FFF0DB] shadow-[4px_4px_0px_#1E1B3A] cursor-grab active:cursor-grabbing touch-none select-none"
              >
                {/* Tick marks at 0, 90, 180, 270 */}
                <circle cx={kCenter} cy={kCenter} r={kRadius} fill="#FFF8EC" stroke="#1E1B3A" strokeWidth="2.5" strokeDasharray="6 6" />
                <text x={kCenter + kRadius + 7} y={kCenter + 4} fontSize="11" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">0°</text>
                <text x={kCenter - 11} y={kCenter - kRadius - 8} fontSize="11" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">90°</text>
                <text x="4" y={kCenter + 4} fontSize="11" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">180°</text>
                <text x={kCenter - 14} y={kCenter + kRadius + 16} fontSize="11" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">270°</text>

                {/* Clock hand */}
                <line
                  x1={kCenter}
                  y1={kCenter}
                  x2={clockTipX}
                  y2={clockTipY}
                  stroke="#1E1B3A"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <circle cx={kCenter} cy={kCenter} r="6" fill="#1E1B3A" />
                <circle
                  cx={clockTipX}
                  cy={clockTipY}
                  r="11"
                  fill="#FF9A1F"
                  stroke="#1E1B3A"
                  strokeWidth="3"
                />
              </svg>
              <span className="font-mono text-xs font-bold text-[#55507A]">
                |1&gt; phase clock
              </span>
            </div>

            {/* Size-at-angle readouts + slider */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-[16px] bg-[#E5F2FF] border-[2.5px] border-[#1E1B3A]">
                  <span className="font-display font-bold text-sm text-[#55507A] block">
                    Amplitude of |0&gt;
                  </span>
                  <span className="font-mono font-bold text-lg text-[#1E1B3A]">
                    0.71 at 0°
                  </span>
                </div>
                <div className="p-3.5 rounded-[16px] bg-[#FFF0DB] border-[2.5px] border-[#1E1B3A]">
                  <span className="font-display font-bold text-sm text-[#55507A] block">
                    Amplitude of |1&gt;
                  </span>
                  <span className="font-mono font-bold text-lg text-[#1E1B3A]">
                    0.71 at {phaseDeg}°
                  </span>
                </div>
              </div>

              <Slider
                label="Turn the |1> phase dial"
                value={phaseDeg}
                min={0}
                max={360}
                step={1}
                onChange={(val) => setPhaseDeg(val === 360 ? 0 : val)}
                valueDisplay={`${phaseDeg}°`}
                leftHint="0°"
                rightHint="360°"
                trackBackground="linear-gradient(90deg, #FFD23F 0%, #FF5C7A 33%, #7B5CFF 66%, #FFD23F 100%)"
              />

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="orange"
                  onClick={() => setBeat2Hist(sampleMeasurements({ alpha: Math.SQRT1_2, beta: Math.SQRT1_2 }, 100))}
                >
                  Measure 100 times
                </Button>
                <span className="text-sm font-bold text-[#55507A]">
                  Turn the dial and measure again—watch the split.
                </span>
              </div>
            </div>
          </div>

          <MeasurementHistogram
            title={`100 measurements at phase ${phaseDeg}°`}
            zeros={beat2Hist ? beat2Hist.zeros : null}
            ones={beat2Hist ? beat2Hist.ones : null}
            emptyText='Click "Measure 100 times" at any phase angle'
          />

          <div className="mt-5 p-4 rounded-[16px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A] space-y-1">
            <p className="text-sm sm:text-base font-bold text-[#1E1B3A] m-0">
              Phase is completely invisible to a single measurement—yet it&apos;s part of the qubit&apos;s real state.
            </p>
            <p className="font-display text-base sm:text-lg font-bold text-[#1E1B3A] m-0">
              Hold on to phase. Teleportation has to carry it too.
            </p>
          </div>
        </Card>

        {/* BEAT 3: THE BLOCH SPHERE (SCROLL-SCRUBBED BUILD + 3D INTERACTIVE) */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#3A9BFF">Beat 3 · The Bloch Sphere</Badge>
            <Badge color={starFlippedMix ? '#3DDC84' : '#FFF1D6'}>
              <StarIcon filled={starFlippedMix} className="w-4 h-4" />
              {starFlippedMix ? 'Checkpoint Done!' : 'Goal: Place Flipped even mix'}
            </Badge>
          </div>

          <div className="space-y-2 mb-6">
            <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
              One map for mix and phase together
            </h3>
            <p className="text-base font-bold text-[#55507A]">
              Tilt the Beat 1 circle upright and wrap the Beat 2 phase clock around its waist. That gives you a sphere: <strong>North = |0&gt;</strong>, <strong>South = |1&gt;</strong>, height = mix, spin around = phase.
            </p>
          </div>

          {/* Scroll-scrubbed build diagram */}
          <div
            ref={morphTriggerRef}
            className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] mb-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] items-center gap-5">
              <svg
                viewBox="0 0 220 220"
                aria-label="Geometric bridge from 2D circle and phase clock to 3D Bloch sphere"
                className="w-52 h-52 mx-auto rounded-[16px] border-[2.5px] border-[#1E1B3A] bg-[#E5F2FF]"
              >
                {/* Outer vertical sphere ring */}
                <ellipse
                  cx="110"
                  cy="110"
                  rx={76 * tiltScaleX + 76 * morphProgress * 0.42}
                  ry="76"
                  fill="#FFF8EC"
                  stroke="#1E1B3A"
                  strokeWidth="3"
                />
                {/* Vertical meridian ring tilting in */}
                <ellipse
                  cx="110"
                  cy="110"
                  rx={Math.max(18, 76 * (1 - morphProgress * 0.65))}
                  ry="76"
                  fill="none"
                  stroke="#1E1B3A"
                  strokeWidth="2.5"
                  strokeDasharray="5 5"
                  opacity={0.35 + morphProgress * 0.65}
                />
                {/* Phase ring flattening into the horizontal equator */}
                <ellipse
                  cx="110"
                  cy="110"
                  rx="76"
                  ry={Math.max(20, 76 * phaseRingScaleY)}
                  fill="none"
                  stroke="#7B5CFF"
                  strokeWidth="3"
                />
                {/* Stretched quarter-circle -> pole-to-pole half ring (angle g -> 2g) */}
                <path
                  d={`M 110 34 A ${38 * quarterArcScale} 76 0 0 1 110 ${34 + 76 * quarterArcScale}`}
                  fill="none"
                  stroke="#FF5C7A"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <circle cx="110" cy="34" r="7" fill="#3A9BFF" stroke="#1E1B3A" strokeWidth="2.5" />
                <circle
                  cx={morphProgress > 0.5 ? 110 : 186}
                  cy={morphProgress > 0.5 ? 186 : 110}
                  r="7"
                  fill="#FF9A1F"
                  stroke="#1E1B3A"
                  strokeWidth="2.5"
                />
                <text x="122" y="38" fontSize="11" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">|0&gt;</text>
                <text x="122" y="191" fontSize="11" fontWeight="700" fill="#1E1B3A" fontFamily="JetBrains Mono">|1&gt;</text>
              </svg>

              <div className="space-y-3">
                <p className="text-sm sm:text-base font-bold text-[#1E1B3A] m-0">
                  Notice the clever fold: on the Beat 1 circle, <span className="font-mono">|0&gt;</span> and <span className="font-mono">|1&gt;</span> were 90° apart. On the sphere, they&apos;re opposite poles (180° apart), so the quarter-circle stretches pole-to-pole (<span className="font-mono">2g</span>) and negative amplitudes become the back half (<span className="font-mono">180° phase</span>).
                </p>
                <Slider
                  label="Inspect the circle → sphere fold"
                  value={Math.round(morphProgress * 100)}
                  min={0}
                  max={100}
                  step={1}
                  onChange={(val) => setMorphProgress(val / 100)}
                  valueDisplay={`${Math.round(morphProgress * 100)}%`}
                  leftHint="2D Circle + Clock"
                  rightHint="3D Sphere"
                />
              </div>
            </div>
          </div>

          {/* Interactive 3D Bloch Sphere + Landmarks + Sliders */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
            <BlochSphereView
              angles={blochAngles}
              onChangeAngles={updateBlochManual}
              heightClass="h-80 sm:h-96"
            />

            <div className="space-y-4">
              {/* Live Readouts */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-[14px] bg-[#E5F2FF] border-[2.5px] border-[#1E1B3A] text-center">
                  <span className="block font-mono text-[11px] font-bold text-[#55507A]">P(0)</span>
                  <span className="font-mono text-lg font-bold text-[#1E1B3A]">{blochP0Pct}%</span>
                </div>
                <div className="p-3 rounded-[14px] bg-[#FFF0DB] border-[2.5px] border-[#1E1B3A] text-center">
                  <span className="block font-mono text-[11px] font-bold text-[#55507A]">P(1)</span>
                  <span className="font-mono text-lg font-bold text-[#1E1B3A]">{blochP1Pct}%</span>
                </div>
                <div className="p-3 rounded-[14px] bg-[#F0EBFF] border-[2.5px] border-[#1E1B3A] text-center">
                  <span className="block font-mono text-[11px] font-bold text-[#55507A]">Phase</span>
                  <span className="font-mono text-lg font-bold text-[#1E1B3A]">{Math.round(blochAngles.phiDeg)}°</span>
                </div>
              </div>

              {/* Landmark Buttons */}
              <div>
                <p className="font-display font-bold text-sm text-[#1E1B3A] mb-2">
                  Jump to landmarks:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="sky"
                    size="sm"
                    onClick={() => animateBlochTo({ thetaDeg: 0, phiDeg: 0 })}
                  >
                    Always 0
                  </Button>
                  <Button
                    variant="orange"
                    size="sm"
                    onClick={() => animateBlochTo({ thetaDeg: 180, phiDeg: 0 })}
                  >
                    Always 1
                  </Button>
                  <Button
                    variant="warning"
                    size="sm"
                    onClick={() => animateBlochTo({ thetaDeg: 90, phiDeg: 0 })}
                  >
                    Even mix
                  </Button>
                  <Button
                    variant="paper"
                    size="sm"
                    onClick={() => animateBlochTo({ thetaDeg: 90, phiDeg: 180 }, true)}
                  >
                    Flipped even mix
                  </Button>
                </div>
              </div>

              {/* Keyboard / Mobile Sliders */}
              <div className="p-4 rounded-[16px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] space-y-3">
                <Slider
                  label="Polar angle (North ↔ South)"
                  value={Math.round(blochAngles.thetaDeg)}
                  min={0}
                  max={180}
                  step={1}
                  onChange={(thetaDeg) =>
                    updateBlochManual({ thetaDeg, phiDeg: blochAngles.phiDeg })
                  }
                  valueDisplay={`${Math.round(blochAngles.thetaDeg)}°`}
                  leftHint="0° |0>"
                  rightHint="180° |1>"
                />
                <Slider
                  label="Phase (Spin around equator)"
                  value={Math.round(blochAngles.phiDeg)}
                  min={0}
                  max={360}
                  step={1}
                  onChange={(phiDeg) =>
                    updateBlochManual({
                      thetaDeg: blochAngles.thetaDeg,
                      phiDeg: phiDeg === 360 ? 0 : phiDeg,
                    })
                  }
                  valueDisplay={`${Math.round(blochAngles.phiDeg)}°`}
                  leftHint="0°"
                  rightHint="360°"
                />
              </div>

              {/* Checkpoint (a) status */}
              <div
                role="status"
                aria-live="polite"
                className={[
                  'flex items-center gap-3 p-3.5 rounded-[14px] border-[2.5px] border-[#1E1B3A]',
                  starFlippedMix ? 'bg-[#E3FAEE]' : 'bg-[#FFF1D6]',
                ].join(' ')}
              >
                <StarIcon filled={starFlippedMix} className="w-6 h-6 shrink-0" />
                <p className="text-sm font-bold text-[#1E1B3A] m-0">
                  {starFlippedMix
                    ? 'Star earned! You placed Flipped even mix (equator, 180° phase) yourself.'
                    : usedPresetNotice
                      ? 'The preset showed you where it lives! Now drag the sphere or move the sliders to place Flipped even mix (90° polar, 180° phase) yourself.'
                      : 'Checkpoint A: Aim the arrow to "Flipped even mix" yourself (equator 90° ± 15°, phase 180° ± 15°).'}
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* BEAT 4: ONE COPY ONLY — MYSTERY POINT GAME */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FF5C7A">Beat 4 · One Copy Only</Badge>
            <div className="flex items-center gap-2">
              <Badge color={starMysteryRounds ? '#3DDC84' : '#FFF1D6'}>
                <StarIcon filled={starMysteryRounds} className="w-4 h-4" />
                {starMysteryRounds
                  ? 'Checkpoint Done!'
                  : `Rounds: ${mysteryHistory.length} / 3`}
              </Badge>
              {mysteryHistory.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetMysteryGame}
                  className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
                >
                  <ResetIcon className="w-3.5 h-3.5" />
                  Restart
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2 mb-6">
            <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
              Mystery point challenge (3 rounds)
            </h3>
            <p className="text-base font-bold text-[#55507A]">
              We hid a secret point on the sphere—and remember, you only get <strong>one copy</strong>. Measure it once, place your best guess, and see how close you got.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-6 items-start">
            <BlochSphereView
              angles={guessAngles}
              onChangeAngles={roundRevealed ? undefined : setGuessAngles}
              interactive={!roundRevealed}
              targetAngles={roundRevealed ? mysteryTarget : null}
              heightClass="h-72 sm:h-80"
            />

            <div className="space-y-4">
              <div className="p-4 rounded-[16px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-base text-[#1E1B3A]">
                    Round {Math.min(3, mysteryHistory.length + (roundRevealed ? 0 : 1))} of 3
                  </span>
                  {mysteryBit !== null && (
                    <Badge color={mysteryBit === 0 ? '#3A9BFF' : '#FF9A1F'}>
                      Measured: |{mysteryBit}&gt; ({mysteryBit === 0 ? 'North' : 'South'})
                    </Badge>
                  )}
                </div>

                {mysteryBit === null ? (
                  <Button variant="warning" size="lg" onClick={handleMeasureMystery}>
                    Measure mystery qubit (1 shot)
                  </Button>
                ) : !roundRevealed ? (
                  <>
                    <p className="text-sm font-bold text-[#55507A] m-0">
                      That single measurement destroyed the secret point! Place your guess on the sphere (or use the sliders) and lock it in.
                    </p>
                    <Slider
                      label="Guess polar angle"
                      value={Math.round(guessAngles.thetaDeg)}
                      min={0}
                      max={180}
                      step={1}
                      onChange={(thetaDeg) =>
                        setGuessAngles((g) => ({ ...g, thetaDeg }))
                      }
                      valueDisplay={`${Math.round(guessAngles.thetaDeg)}°`}
                    />
                    <Slider
                      label="Guess phase"
                      value={Math.round(guessAngles.phiDeg)}
                      min={0}
                      max={360}
                      step={1}
                      onChange={(phiDeg) =>
                        setGuessAngles((g) => ({
                          ...g,
                          phiDeg: phiDeg === 360 ? 0 : phiDeg,
                        }))
                      }
                      valueDisplay={`${Math.round(guessAngles.phiDeg)}°`}
                    />
                    <Button variant="alice" onClick={handleLockGuess}>
                      Lock in guess
                    </Button>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3 rounded-[14px] bg-[#E3FAEE] border-[2.5px] border-[#1E1B3A]">
                      <p className="font-mono text-sm font-bold text-[#1E1B3A] m-0">
                        True point (green): polar {mysteryTarget.thetaDeg}°, phase {mysteryTarget.phiDeg}°
                      </p>
                      <p className="font-mono text-sm font-bold text-[#1E1B3A] m-0">
                        Gap: {mysteryHistory[mysteryHistory.length - 1]?.errorDeg}° off
                      </p>
                    </div>

                    {!mysteryFinished ? (
                      <Button variant="sky" onClick={handleNextMysteryRound}>
                        Next round ({mysteryHistory.length}/3 done)
                      </Button>
                    ) : (
                      <div className="p-3.5 rounded-[14px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A] space-y-2">
                        <p className="font-display text-lg font-bold text-[#1E1B3A] m-0">
                          3 rounds complete! Average error: {averageMysteryError}°
                        </p>
                        <p className="text-sm font-bold text-[#55507A] m-0">
                          One measurement gives you one bit. A point on the sphere needs two numbers. You can&apos;t read it out, and you only get one copy.
                        </p>
                        <Button variant="paper" size="sm" onClick={handleResetMysteryGame}>
                          <ResetIcon className="w-4 h-4" />
                          Play 3 new rounds
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {mysteryHistory.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {mysteryHistory.map((item) => (
                    <span
                      key={item.round}
                      className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-[#FFFFFF] border-[2px] border-[#1E1B3A]"
                    >
                      R{item.round}: |{item.measuredBit}&gt; · {item.errorDeg}° off
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* CHAPTER 02 SUMMARY + CTA */}
        <Card tone="warm" shadow="lg" className="p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row items-center gap-5 mb-6">
            <Alice expression="happy" size={100} className="shrink-0" />
            <SpeechBubble speaker="Alice" tail="left" className="flex-1">
              &ldquo;Now we know what a single qubit really is—an arrow on a sphere, with phase hiding around the equator. Ready to link two qubits together?&rdquo;
            </SpeechBubble>
          </div>

          {(!starFlippedMix || !starMysteryRounds) && (
            <p className="font-mono text-xs sm:text-sm font-bold text-[#55507A] bg-[#FFFFFF] border-[2px] border-[#1E1B3A] rounded-[12px] px-3.5 py-2.5 mb-5">
              Optional nudge: you still have {Number(!starFlippedMix) + Number(!starMysteryRounds)} checkpoint star(s) left in Chapter 02—grab them anytime, or keep rolling!
            </p>
          )}

          <div className="flex justify-end">
            <Button ref={ctaRef} variant="warning" size="lg" onClick={handleContinue}>
              {ctaLabel}
              <ArrowRightIcon className="w-5 h-5" />
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
