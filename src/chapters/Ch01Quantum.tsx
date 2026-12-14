import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Alice } from '../components/characters/Alice';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ArrowRightIcon, ResetIcon, StarIcon } from '../components/ui/Icons';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Slider } from '../components/ui/Slider';
import { SpeechBubble } from '../components/ui/SpeechBubble';
import {
  fromDialFraction,
  getProbabilities,
  measureQubit,
  sampleMeasurements,
} from '../lib/quantum/qubit';
import { useReducedMotion } from '../lib/useReducedMotion';
import { CHECKPOINT_IDS, useProgressStore } from '../store/progress';
import type { SectionId } from './curriculum';

gsap.registerPlugin(ScrollTrigger);

interface Ch01QuantumProps {
  onAdvance: (targetId: SectionId, origin?: { x: number; y: number }) => void;
}

export function Ch01Quantum({ onAdvance }: Ch01QuantumProps) {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);

  const stars = useProgressStore((s) => s.stars);
  const earnStar = useProgressStore((s) => s.earnStar);
  const completeSection = useProgressStore((s) => s.completeSection);

  const starDial75 = Boolean(stars[CHECKPOINT_IDS.CH01_DIAL_75]);
  const starNoUnmeasure = Boolean(stars[CHECKPOINT_IDS.CH01_NO_UNMEASURE]);

  // Beat 1: Classical bit state (0 or 1)
  const [classicalBit, setClassicalBit] = useState<0 | 1>(0);

  // Beat 2 & 3 & 4: Qubit dial fraction in [0, 100] (0 -> |0>, 100 -> |1>)
  // Start at 50% angle (~50/50 split) so user immediately sees superposition!
  const [dialValue, setDialValue] = useState<number>(50);
  const [whySquaredOpen, setWhySquaredOpen] = useState(false);

  // Beat 4: Measurement & collapse state
  const [collapsedOutcome, setCollapsedOutcome] = useState<0 | 1 | null>(null);
  const [measureClicksAfterCollapse, setMeasureClicksAfterCollapse] = useState(0);
  const [unmeasureAttempted, setUnmeasureAttempted] = useState(false);
  const [histogram, setHistogram] = useState<{ zeros: number; ones: number } | null>(null);

  const qubitState = useMemo(() => fromDialFraction(dialValue / 100), [dialValue]);
  const probs = useMemo(() => getProbabilities(qubitState), [qubitState]);

  const p0Percent = Math.round(probs.p0 * 100);
  const p1Percent = 100 - p0Percent;

  // Checkpoint (a): Set dial so it gives 0 about 75% of the time (+/- 5%)
  useEffect(() => {
    if (p0Percent >= 70 && p0Percent <= 80) {
      earnStar(CHECKPOINT_IDS.CH01_DIAL_75);
    }
  }, [p0Percent, earnStar]);

  // Subtle entrance reveal on beats (respecting reduced motion)
  useEffect(() => {
    if (reducedMotion || !rootRef.current) return;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('.ch01-beat');
      cards.forEach((card) => {
        gsap.fromTo(
          card,
          { y: 20 },
          {
            y: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: card,
              start: 'top 90%',
              end: 'top 60%',
              scrub: 0.35,
            },
          },
        );
      });
    }, rootRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  const handleDialChange = (next: number) => {
    setDialValue(next);
    // Changing the dial prepares a fresh state
    if (collapsedOutcome !== null) {
      setCollapsedOutcome(null);
      setMeasureClicksAfterCollapse(0);
    }
  };

  const handleMeasure = () => {
    if (collapsedOutcome !== null) {
      // Already collapsed: measuring again yields the exact same result
      setMeasureClicksAfterCollapse((c) => c + 1);
      setUnmeasureAttempted(true);
      earnStar(CHECKPOINT_IDS.CH01_NO_UNMEASURE);
      return;
    }

    const result = measureQubit(qubitState);
    setCollapsedOutcome(result);
    setMeasureClicksAfterCollapse(0);
  };

  const handleTryUnmeasure = () => {
    setUnmeasureAttempted(true);
    earnStar(CHECKPOINT_IDS.CH01_NO_UNMEASURE);
  };

  const handleResetMeasurement = () => {
    setCollapsedOutcome(null);
    setMeasureClicksAfterCollapse(0);
    setHistogram(null);
  };

  const handleRun100 = () => {
    const counts = sampleMeasurements(qubitState, 100);
    setHistogram(counts);
  };

  const handleContinue = () => {
    completeSection('ch01');
    const rect = ctaRef.current?.getBoundingClientRect();
    onAdvance(
      'ch02',
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined,
    );
  };

  // Visual orb fill based on collapsed vs superposition state
  const orbAngleDeg = (dialValue / 100) * 90;
  const activeMixStop = p0Percent;

  return (
    <section
      id="section-ch01"
      ref={rootRef}
      aria-label="Chapter 01: The Quantum World"
      className="relative border-t-[4px] border-[#1E1B3A] bg-[#E8F4FF] py-20 sm:py-28 px-4"
    >
      <div className="max-w-4xl mx-auto space-y-12 sm:space-y-16">
        {/* CHAPTER HEADER */}
        <header className="text-center space-y-4">
          <div className="flex justify-center">
            <Badge color="#3A9BFF">Chapter 01 · The Quantum World</Badge>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#1E1B3A]">
            Bits pick a side. Qubits mix.
          </h2>
          <p className="text-base sm:text-lg font-bold text-[#55507A] max-w-xl mx-auto">
            Before we can send a mystery orb without shipping it, let&apos;s crack one open and see how it works.
          </p>
        </header>

        {/* BEAT 1: CLASSICAL BIT */}
        <div className="ch01-beat">
          <Card tone="surface" className="p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <Badge color="#FFD23F">Beat 1 · The Classical Bit</Badge>
              {classicalBit === 1 && (
                <button
                  type="button"
                  onClick={() => setClassicalBit(0)}
                  className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
                >
                  <ResetIcon className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="space-y-2 max-w-md">
                <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
                  Flip the switch
                </h3>
                <p className="text-base font-bold text-[#55507A]">
                  A normal computer bit is a light switch. <span className="font-mono text-[#1E1B3A]">OFF = 0</span>, <span className="font-mono text-[#1E1B3A]">ON = 1</span>.
                </p>
                <p className="text-base font-extrabold text-[#1E1B3A]">
                  &ldquo;A bit is always one or the other.&rdquo;
                </p>
              </div>

              <div className="flex flex-col items-center gap-3 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={classicalBit === 1}
                  aria-label={`Classical bit switch, currently ${classicalBit === 0 ? 'OFF (0)' : 'ON (1)'}`}
                  onClick={() => setClassicalBit((b) => (b === 0 ? 1 : 0))}
                  className={[
                    'relative w-40 h-20 rounded-full border-[4px] border-[#1E1B3A] shadow-[4px_4px_0px_#1E1B3A]',
                    'cursor-pointer transition-colors duration-200 flex items-center px-2',
                    classicalBit === 0 ? 'bg-[#3A9BFF]' : 'bg-[#FF9A1F]',
                  ].join(' ')}
                >
                  <span className="sr-only">Toggle classical bit</span>
                  <motion.div
                    layout={!reducedMotion}
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    className={[
                      'w-14 h-14 rounded-full bg-[#FFF8EC] border-[3px] border-[#1E1B3A] shadow-[2px_2px_0px_#1E1B3A]',
                      'flex items-center justify-center font-mono text-xl font-bold text-[#1E1B3A]',
                      classicalBit === 1 ? 'ml-auto' : '',
                    ].join(' ')}
                  >
                    {classicalBit}
                  </motion.div>
                </button>
                <span className="font-mono text-sm font-bold text-[#1E1B3A]">
                  {classicalBit === 0 ? 'OFF = 0' : 'ON = 1'}
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* BEAT 2: THE QUBIT DIAL & SUPERPOSITION */}
        <div className="ch01-beat">
          <Card tone="surface" className="p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <Badge color="#3A9BFF">Beat 2 · The Qubit Dial</Badge>
              <button
                type="button"
                onClick={() => handleDialChange(50)}
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
              >
                <ResetIcon className="w-3.5 h-3.5" />
                Reset 50/50
              </button>
            </div>

            <div className="space-y-2 mb-6">
              <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
                Meet superposition
              </h3>
              <p className="text-base font-bold text-[#55507A]">
                A qubit doesn&apos;t have to pick <span className="font-mono text-[#1E1B3A] bg-[#E5F2FF] px-1.5 py-0.5 rounded border border-[#1E1B3A]">|0&gt;</span> or <span className="font-mono text-[#1E1B3A] bg-[#FFF0DB] px-1.5 py-0.5 rounded border border-[#1E1B3A]">|1&gt;</span> yet. It can hold <strong>both ingredients at once, in some mix</strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] items-center gap-6">
              {/* Chunky Dial Indicator */}
              <div className="flex flex-col items-center gap-3">
                <div className="relative w-40 h-40 rounded-full border-[4px] border-[#1E1B3A] shadow-[5px_5px_0px_#1E1B3A] overflow-hidden bg-[#FFF8EC]">
                  {/* Hard-stop split circle reflecting the current mix */}
                  <div
                    style={{
                      background: `linear-gradient(135deg, #3A9BFF 0 ${activeMixStop}%, #FF9A1F ${activeMixStop}% 100%)`,
                    }}
                    className="w-full h-full"
                  />
                  {/* Center dial needle */}
                  <div
                    style={{
                      transform: `rotate(${orbAngleDeg - 45}deg)`,
                    }}
                    className="absolute inset-0 flex items-center justify-center transition-transform duration-100"
                  >
                    <div className="w-2 h-16 -mt-8 rounded-full bg-[#1E1B3A] border-2 border-[#FFF8EC]" />
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-7 h-7 rounded-full bg-[#FFF8EC] border-[3px] border-[#1E1B3A]" />
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-[#55507A]">
                  Qubit state mix
                </span>
              </div>

              {/* Slider + Amplitude Bars */}
              <div className="space-y-5">
                <Slider
                  label="Turn the qubit dial"
                  value={dialValue}
                  min={0}
                  max={100}
                  step={1}
                  onChange={handleDialChange}
                  valueDisplay={
                    dialValue === 0
                      ? 'Pure |0>'
                      : dialValue === 100
                        ? 'Pure |1>'
                        : 'Superposition'
                  }
                  leftHint="|0> Sky"
                  rightHint="|1> Orange"
                  trackBackground="linear-gradient(90deg, #3A9BFF 0 50%, #FF9A1F 50% 100%)"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-[16px] bg-[#E5F2FF] border-[2.5px] border-[#1E1B3A]">
                    <ProgressBar
                      label="Amplitude of 0"
                      value={qubitState.alpha * 100}
                      valueText={qubitState.alpha.toFixed(2)}
                      color="#3A9BFF"
                    />
                  </div>
                  <div className="p-3.5 rounded-[16px] bg-[#FFF0DB] border-[2.5px] border-[#1E1B3A]">
                    <ProgressBar
                      label="Amplitude of 1"
                      value={qubitState.beta * 100}
                      valueText={qubitState.beta.toFixed(2)}
                      color="#FF9A1F"
                    />
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* BEAT 3: AMPLITUDE TO PROBABILITY + CHECKPOINT (A) */}
        <div className="ch01-beat">
          <Card tone="surface" className="p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <Badge color="#FF9A1F">Beat 3 · Amplitude → Odds</Badge>
              <Badge color={starDial75 ? '#3DDC84' : '#FFF1D6'}>
                <StarIcon filled={starDial75} className="w-4 h-4" />
                {starDial75 ? 'Checkpoint Done!' : 'Goal: ~75% chance of 0'}
              </Badge>
            </div>

            <div className="space-y-2 mb-6">
              <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
                Square the amplitude to get the probability
              </h3>
              <p className="text-base font-bold text-[#55507A]">
                Amplitudes aren&apos;t the odds directly—you square them. Adjust the dial below until <span className="font-mono text-[#1E1B3A]">|0&gt;</span> hits about <strong>75%</strong>.
              </p>
            </div>

            {/* Live amplitude -> probability cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
              <div className="p-4 rounded-[18px] bg-[#E5F2FF] border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A]">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-display font-bold text-lg text-[#1E1B3A]">
                    Chance of <span className="font-mono">|0&gt;</span>
                  </span>
                  <span className="font-mono font-bold text-2xl text-[#1E1B3A]">
                    {p0Percent}%
                  </span>
                </div>
                <p className="font-mono text-xs sm:text-sm font-bold text-[#55507A] m-0">
                  ({qubitState.alpha.toFixed(2)})² = {(qubitState.alpha * qubitState.alpha).toFixed(2)} → {p0Percent}%
                </p>
              </div>

              <div className="p-4 rounded-[18px] bg-[#FFF0DB] border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A]">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-display font-bold text-lg text-[#1E1B3A]">
                    Chance of <span className="font-mono">|1&gt;</span>
                  </span>
                  <span className="font-mono font-bold text-2xl text-[#1E1B3A]">
                    {p1Percent}%
                  </span>
                </div>
                <p className="font-mono text-xs sm:text-sm font-bold text-[#55507A] m-0">
                  ({qubitState.beta.toFixed(2)})² = {(qubitState.beta * qubitState.beta).toFixed(2)} → {p1Percent}%
                </p>
              </div>
            </div>

            {/* Quick fine-tune dial right inside Beat 3 */}
            <div className="p-4 rounded-[16px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] mb-4">
              <Slider
                label="Dial fine-tuner (Checkpoint: aim for 70%–80% on |0>)"
                value={dialValue}
                min={0}
                max={100}
                step={1}
                onChange={handleDialChange}
                valueDisplay={`|0>: ${p0Percent}%`}
                leftHint="100% |0>"
                rightHint="100% |1>"
                trackBackground="linear-gradient(90deg, #3A9BFF 0 50%, #FF9A1F 50% 100%)"
              />
            </div>

            {/* Checkpoint (a) feedback */}
            <div
              role="status"
              aria-live="polite"
              className={[
                'flex items-center gap-3 p-3.5 rounded-[14px] border-[2.5px] border-[#1E1B3A]',
                starDial75 ? 'bg-[#E3FAEE]' : 'bg-[#FFF1D6]',
              ].join(' ')}
            >
              <StarIcon filled={starDial75} className="w-6 h-6 shrink-0" />
              <p className="text-sm font-bold text-[#1E1B3A] m-0">
                {starDial75
                  ? `Nice! At amplitude ${qubitState.alpha.toFixed(2)}, (${qubitState.alpha.toFixed(2)})² gives ${p0Percent}% chance of 0.`
                  : `Checkpoint A: Slide the dial left until |0> lands between 70% and 80% (currently ${p0Percent}%).`}
              </p>
            </div>

            {/* Optional tiny expandable: Why squared? */}
            <div className="mt-4">
              <button
                type="button"
                aria-expanded={whySquaredOpen}
                aria-controls="why-squared-panel"
                onClick={() => setWhySquaredOpen((v) => !v)}
                className="font-mono text-xs sm:text-sm font-bold text-[#1E1B3A] underline underline-offset-4 cursor-pointer py-1"
              >
                {whySquaredOpen ? '▾ Hide: Why squared?' : '▸ Tiny detour: Why squared?'}
              </button>
              {whySquaredOpen && (
                <div
                  id="why-squared-panel"
                  className="mt-2 p-3.5 rounded-[14px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] text-sm font-bold text-[#55507A]"
                >
                  Total odds must always add up to 100% (1.0). Squaring keeps the two lengths on a circle—just like Pythagoras (<span className="font-mono text-[#1E1B3A]">a² + b² = 1</span>)—so no matter where you spin the dial, the probabilities always sum to 100%.
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* BEAT 4: MEASUREMENT COLLAPSE + 100x HISTOGRAM + CHECKPOINT (B) */}
        <div className="ch01-beat">
          <Card tone="surface" className="p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <Badge color="#3DDC84">Beat 4 · Measurement</Badge>
              <Badge color={starNoUnmeasure ? '#3DDC84' : '#FFF1D6'}>
                <StarIcon filled={starNoUnmeasure} className="w-4 h-4" />
                {starNoUnmeasure ? 'Checkpoint Done!' : 'Goal: Peek & test if mix returns'}
              </Badge>
            </div>

            <div className="space-y-2 mb-6">
              <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
                Peeking collapses the mix
              </h3>
              <p className="text-base font-bold text-[#55507A]">
                Ready to check what your qubit is? Hit <strong>MEASURE</strong>. Watch what happens if you try to measure it a second time.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] items-center gap-6 mb-6">
              {/* Qubit outcome visual */}
              <div className="flex flex-col items-center gap-3 p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A]">
                <motion.div
                  key={collapsedOutcome === null ? 'super' : `col-${collapsedOutcome}`}
                  initial={reducedMotion ? false : { scale: 0.85 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 20 }}
                  style={
                    collapsedOutcome === null
                      ? {
                          background: `linear-gradient(135deg, #3A9BFF 0 ${activeMixStop}%, #FF9A1F ${activeMixStop}% 100%)`,
                        }
                      : {
                          backgroundColor: collapsedOutcome === 0 ? '#3A9BFF' : '#FF9A1F',
                        }
                  }
                  className="w-28 h-28 rounded-full border-[4px] border-[#1E1B3A] shadow-[4px_4px_0px_#1E1B3A] flex items-center justify-center"
                >
                  <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#FFF8EC] border-[3px] border-[#1E1B3A] font-mono text-2xl font-bold text-[#1E1B3A]">
                    {collapsedOutcome === null ? '?' : `|${collapsedOutcome}>`}
                  </span>
                </motion.div>

                <span className="font-mono text-xs font-bold text-[#1E1B3A] text-center">
                  {collapsedOutcome === null
                    ? `MIX: ${p0Percent}% |0> · ${p1Percent}% |1>`
                    : `COLLAPSED TO |${collapsedOutcome}> (100%)`}
                </span>
              </div>

              {/* Action buttons + feedback */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="warning" size="lg" onClick={handleMeasure}>
                    {collapsedOutcome === null ? 'MEASURE' : 'MEASURE AGAIN'}
                  </Button>

                  <Button variant="paper" onClick={handleResetMeasurement}>
                    <ResetIcon className="w-4 h-4" />
                    RESET
                  </Button>

                  <Button variant="sky" onClick={handleRun100}>
                    Run 100 times
                  </Button>
                </div>

                {collapsedOutcome !== null && (
                  <div className="p-4 rounded-[16px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A] space-y-2">
                    <p className="text-sm sm:text-base font-bold text-[#1E1B3A] m-0">
                      {measureClicksAfterCollapse === 0
                        ? `Snap! It landed on |${collapsedOutcome}>. Try pressing MEASURE AGAIN—or try getting the mix back without pressing RESET.`
                        : `Still |${collapsedOutcome}>! Every extra peek gives |${collapsedOutcome}>. Peeking changes it permanently.`}
                    </p>
                    {!unmeasureAttempted && (
                      <button
                        type="button"
                        onClick={handleTryUnmeasure}
                        className="font-mono text-xs font-bold px-3 py-1.5 rounded-full bg-[#FFFFFF] border-[2px] border-[#1E1B3A] shadow-[2px_2px_0px_#1E1B3A] cursor-pointer hover:bg-[#FFD23F]"
                      >
                        Try to get the mix back without resetting →
                      </button>
                    )}
                  </div>
                )}

                {/* Checkpoint (b) reveal */}
                <div
                  role="status"
                  aria-live="polite"
                  className={[
                    'flex items-center gap-3 p-3.5 rounded-[14px] border-[2.5px] border-[#1E1B3A]',
                    starNoUnmeasure ? 'bg-[#E3FAEE]' : 'bg-[#FFF8EC]',
                  ].join(' ')}
                >
                  <StarIcon filled={starNoUnmeasure} className="w-6 h-6 shrink-0" />
                  <p className="text-sm font-bold text-[#1E1B3A] m-0">
                    {starNoUnmeasure
                      ? 'Once measured, the mix is gone. You can only prepare a fresh qubit with RESET.'
                      : 'Checkpoint B: Measure the qubit, then try measuring again (or getting the mix back) without resetting.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Live 100-shot Histogram */}
            <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="font-display font-bold text-base text-[#1E1B3A]">
                  100 fresh qubits prepared from your dial ({p0Percent}% / {p1Percent}%)
                </span>
                <span className="font-mono text-xs font-bold text-[#55507A]">
                  {histogram ? `n = ${histogram.zeros + histogram.ones}` : 'Click "Run 100 times"'}
                </span>
              </div>

              <div className="space-y-3">
                <ProgressBar
                  label="|0> results"
                  value={histogram ? histogram.zeros : 0}
                  valueText={histogram ? `${histogram.zeros} / 100` : '—'}
                  color="#3A9BFF"
                />
                <ProgressBar
                  label="|1> results"
                  value={histogram ? histogram.ones : 0}
                  valueText={histogram ? `${histogram.ones} / 100` : '—'}
                  color="#FF9A1F"
                />
              </div>
            </div>
          </Card>
        </div>

        {/* CHAPTER 01 SUMMARY + SOFT GATE + CTA */}
        <Card tone="warm" shadow="lg" className="p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row items-center gap-5 mb-6">
            <Alice expression="happy" size={100} className="shrink-0" />
            <SpeechBubble speaker="Alice" tail="left" className="flex-1">
              &ldquo;So a qubit&apos;s secret lives in the mix. Measure it once and the mix is gone. Remember that.&rdquo;
            </SpeechBubble>
          </div>

          {(!starDial75 || !starNoUnmeasure) && (
            <p className="font-mono text-xs sm:text-sm font-bold text-[#55507A] bg-[#FFFFFF] border-[2px] border-[#1E1B3A] rounded-[12px] px-3.5 py-2.5 mb-5">
              Optional nudge: you still have {Number(!starDial75) + Number(!starNoUnmeasure)} checkpoint star(s) left above—you can grab them anytime, or keep rolling!
            </p>
          )}

          <div className="flex justify-end">
            <Button ref={ctaRef} variant="sky" size="lg" onClick={handleContinue}>
              Continue to Chapter 02
              <ArrowRightIcon className="w-5 h-5" />
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
