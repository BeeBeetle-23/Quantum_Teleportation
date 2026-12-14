import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Alice } from '../components/characters/Alice';
import { Bob } from '../components/characters/Bob';
import { MeasurementHistogram } from '../components/quantum/MeasurementHistogram';
import { QubitDial } from '../components/quantum/QubitDial';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ArrowRightIcon, ResetIcon, StarIcon } from '../components/ui/Icons';
import { Slider } from '../components/ui/Slider';
import { SpeechBubble } from '../components/ui/SpeechBubble';
import { fromDialFraction, getProbabilities } from '../lib/quantum/qubit';
import {
  productProbabilities,
  sampleBellPair,
  sampleBellPairs,
  type BellBatchResult,
} from '../lib/quantum/twoQubit';
import { useReducedMotion } from '../lib/useReducedMotion';
import { CHECKPOINT_IDS, useProgressStore } from '../store/progress';
import type { SectionId } from './curriculum';

interface Ch03EntangleProps {
  onAdvance: (targetId: SectionId, origin?: { x: number; y: number }) => void;
  ctaLabel?: string;
}

const TARGET_A = { p00: 24, p01: 36, p10: 16, p11: 24 };
const TARGET_B = { p00: 50, p01: 0, p10: 0, p11: 50 };

export function Ch03Entangle({ onAdvance, ctaLabel = 'Continue to Chapter 04' }: Ch03EntangleProps) {
  const reducedMotion = useReducedMotion();
  const ctaRef = useRef<HTMLButtonElement>(null);
  const envelopeTimerRef = useRef<number | null>(null);

  const stars = useProgressStore((s) => s.stars);
  const earnStar = useProgressStore((s) => s.earnStar);
  const completeSection = useProgressStore((s) => s.completeSection);

  const starGrid = Boolean(stars[CHECKPOINT_IDS.CH03_GRID_CHALLENGE]);
  const star100Pairs = Boolean(stars[CHECKPOINT_IDS.CH03_RUN_100_PAIRS]);
  const starNotTelephone = Boolean(stars[CHECKPOINT_IDS.CH03_NOT_TELEPHONE]);

  // Beat 1: Independent dials (default ~70% |0> for Alice, ~40% |0> for Bob -> 28% on 00)
  const [b1AliceDial, setB1AliceDial] = useState(37);
  const [b1BobDial, setB1BobDial] = useState(56);
  const [selectedTile, setSelectedTile] = useState<'00' | '01' | '10' | '11'>('00');

  const b1AliceProb = useMemo(
    () => getProbabilities(fromDialFraction(b1AliceDial / 100)),
    [b1AliceDial],
  );
  const b1BobProb = useMemo(
    () => getProbabilities(fromDialFraction(b1BobDial / 100)),
    [b1BobDial],
  );
  const b1Grid = useMemo(
    () => productProbabilities(b1AliceProb.p0, b1BobProb.p0),
    [b1AliceProb.p0, b1BobProb.p0],
  );

  // Beat 2: Target grid challenge
  const [b2AliceDial, setB2AliceDial] = useState(50);
  const [b2BobDial, setB2BobDial] = useState(50);
  const [activeTarget, setActiveTarget] = useState<'A' | 'B'>('A');
  const [targetAMatched, setTargetAMatched] = useState(false);
  const [targetBAttempts, setTargetBAttempts] = useState(0);
  const [whyRevealed, setWhyRevealed] = useState(false);
  const [targetStatusMsg, setTargetStatusMsg] = useState<string | null>(null);

  const b2AliceP0 = useMemo(
    () => getProbabilities(fromDialFraction(b2AliceDial / 100)).p0,
    [b2AliceDial],
  );
  const b2BobP0 = useMemo(
    () => getProbabilities(fromDialFraction(b2BobDial / 100)).p0,
    [b2BobDial],
  );
  const b2Grid = useMemo(() => productProbabilities(b2AliceP0, b2BobP0), [b2AliceP0, b2BobP0]);

  const b2CurrentPct = {
    p00: Math.round(b2Grid.p00 * 100),
    p01: Math.round(b2Grid.p01 * 100),
    p10: Math.round(b2Grid.p10 * 100),
    p11: Math.round(b2Grid.p11 * 100),
  };

  // Beat 3: Shared coin (Bell pair)
  const [pairOutcome, setPairOutcome] = useState<[0 | 1, 0 | 1]>(() => sampleBellPair());
  const [aliceMeasured, setAliceMeasured] = useState(false);
  const [bobMeasured, setBobMeasured] = useState(false);
  const [pairBatch100, setPairBatch100] = useState<BellBatchResult | null>(null);

  // Beat 4: Not a telephone (200 fresh Bell pairs)
  const [aliceMode, setAliceMode] = useState<'measure' | 'leave'>('leave');
  const [triedMeasureMode, setTriedMeasureMode] = useState(false);
  const [triedLeaveMode, setTriedLeaveMode] = useState(true);
  const [stream200, setStream200] = useState<BellBatchResult>(() => sampleBellPairs(200));
  const [notesState, setNotesState] = useState<'idle' | 'sending' | 'arrived'>('idle');

  useEffect(() => {
    return () => {
      if (envelopeTimerRef.current !== null) {
        window.clearTimeout(envelopeTimerRef.current);
      }
    };
  }, []);

  // Auto-detect Target A match within +/- 3%
  useEffect(() => {
    if (activeTarget !== 'A' || targetAMatched) return;
    const ok =
      Math.abs(b2CurrentPct.p00 - TARGET_A.p00) <= 3 &&
      Math.abs(b2CurrentPct.p01 - TARGET_A.p01) <= 3 &&
      Math.abs(b2CurrentPct.p10 - TARGET_A.p10) <= 3 &&
      Math.abs(b2CurrentPct.p11 - TARGET_A.p11) <= 3;

    if (ok) {
      setTargetAMatched(true);
      setTargetStatusMsg('Target A matched! Now switch to Target B.');
    }
  }, [activeTarget, b2CurrentPct.p00, b2CurrentPct.p01, b2CurrentPct.p10, b2CurrentPct.p11, targetAMatched]);

  // Checkpoint (a): Target A matched AND (Target B attempted >= 3 times OR Why pressed)
  useEffect(() => {
    if (targetAMatched && (targetBAttempts >= 3 || whyRevealed)) {
      earnStar(CHECKPOINT_IDS.CH03_GRID_CHALLENGE);
    }
  }, [targetAMatched, targetBAttempts, whyRevealed, earnStar]);

  // Checkpoint (c): Tried both Alice modes and used Compare notes
  useEffect(() => {
    if (triedMeasureMode && triedLeaveMode && notesState === 'arrived') {
      earnStar(CHECKPOINT_IDS.CH03_NOT_TELEPHONE);
    }
  }, [triedMeasureMode, triedLeaveMode, notesState, earnStar]);

  const handleCheckTarget = () => {
    if (activeTarget === 'A') {
      const ok =
        Math.abs(b2CurrentPct.p00 - TARGET_A.p00) <= 3 &&
        Math.abs(b2CurrentPct.p01 - TARGET_A.p01) <= 3 &&
        Math.abs(b2CurrentPct.p10 - TARGET_A.p10) <= 3 &&
        Math.abs(b2CurrentPct.p11 - TARGET_A.p11) <= 3;
      if (ok) {
        setTargetAMatched(true);
        setTargetStatusMsg('Target A matched! Ready for Target B.');
      } else {
        setTargetStatusMsg('Not quite yet—hint: try Alice near 60% |0> and Bob near 40% |0>.');
      }
      return;
    }

    const nextAttempts = targetBAttempts + 1;
    setTargetBAttempts(nextAttempts);
    if (nextAttempts >= 3) {
      setWhyRevealed(true);
      setTargetStatusMsg('Three tries and still stuck—because Target B is impossible with two separate dials!');
    } else {
      setTargetStatusMsg(
        `Nope—01 is ${b2CurrentPct.p01}% and 10 is ${b2CurrentPct.p10}%. Keep trying (${nextAttempts}/3) or click "Why?".`,
      );
    }
  };

  const handleResetPair = () => {
    setPairOutcome(sampleBellPair());
    setAliceMeasured(false);
    setBobMeasured(false);
  };

  const handleRun100Pairs = () => {
    const res = sampleBellPairs(100);
    setPairBatch100(res);
    earnStar(CHECKPOINT_IDS.CH03_RUN_100_PAIRS);
  };

  const handleSelectAliceMode = (mode: 'measure' | 'leave') => {
    if (envelopeTimerRef.current !== null) {
      window.clearTimeout(envelopeTimerRef.current);
      envelopeTimerRef.current = null;
    }
    setAliceMode(mode);
    setNotesState('idle');
    setStream200(sampleBellPairs(200));
    if (mode === 'measure') setTriedMeasureMode(true);
    else setTriedLeaveMode(true);
  };

  const handleCompareNotes = () => {
    if (aliceMode !== 'measure') return;
    if (envelopeTimerRef.current !== null) {
      window.clearTimeout(envelopeTimerRef.current);
    }
    if (reducedMotion) {
      setNotesState('arrived');
      return;
    }
    setNotesState('sending');
    envelopeTimerRef.current = window.setTimeout(() => {
      setNotesState('arrived');
    }, 700);
  };

  const handleContinue = () => {
    completeSection('ch03');
    const rect = ctaRef.current?.getBoundingClientRect();
    onAdvance(
      'ch04',
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined,
    );
  };

  // Beat 1 tile details
  const b1A0 = Math.round(b1AliceProb.p0 * 100);
  const b1A1 = 100 - b1A0;
  const b1B0 = Math.round(b1BobProb.p0 * 100);
  const b1B1 = 100 - b1B0;

  const tilesMeta = [
    { key: '00' as const, aPct: b1A0, bPct: b1B0, prob: Math.round(b1Grid.p00 * 100), color: '#3A9BFF' },
    { key: '01' as const, aPct: b1A0, bPct: b1B1, prob: Math.round(b1Grid.p01 * 100), color: '#7B5CFF' },
    { key: '10' as const, aPct: b1A1, bPct: b1B0, prob: Math.round(b1Grid.p10 * 100), color: '#FF5C7A' },
    { key: '11' as const, aPct: b1A1, bPct: b1B1, prob: Math.round(b1Grid.p11 * 100), color: '#FF9A1F' },
  ];
  const activeTileInfo = tilesMeta.find((t) => t.key === selectedTile) ?? tilesMeta[0];

  const targetDisplay = activeTarget === 'A' ? TARGET_A : TARGET_B;

  return (
    <section
      id="section-ch03"
      aria-label="Chapter 03: Entanglement"
      className="relative border-t-[4px] border-[#1E1B3A] bg-[#EFEAFF] py-20 sm:py-28 px-4"
    >
      <div className="max-w-4xl mx-auto space-y-12 sm:space-y-16">
        {/* HEADER */}
        <header className="text-center space-y-4">
          <div className="flex justify-center">
            <Badge color="#7B5CFF" textColor="#FFFFFF">Chapter 03 · Entanglement</Badge>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#1E1B3A]">
            Two qubits, one shared coin
          </h2>
          <p className="text-base sm:text-lg font-bold text-[#55507A] max-w-xl mx-auto">
            Teleportation needs a special link between Alice and Bob. Let&apos;s see what makes two qubits inseparable—and what that link can and can&apos;t do.
          </p>
        </header>

        {/* BEAT 1: TWO QUBITS, FOUR OUTCOMES */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#7B5CFF" textColor="#FFFFFF">Beat 1 · Two Qubits, Four Outcomes</Badge>
            <button
              type="button"
              onClick={() => {
                setB1AliceDial(37);
                setB1BobDial(56);
                setSelectedTile('00');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              Reset dials
            </button>
          </div>

          <div className="space-y-2 mb-6">
            <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
              Independent dials just multiply
            </h3>
            <p className="text-base font-bold text-[#55507A]">
              Give Alice one qubit and Bob another. Together there are four pairs: <span className="font-mono text-[#1E1B3A]">00, 01, 10, 11</span>. Hover or tap any tile to see the math.
            </p>
          </div>

          {/* Two dials side by side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="p-4 rounded-[18px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A]">
              <div className="flex items-center justify-between mb-3">
                <Badge color="#FF5C7A">Alice&apos;s Qubit</Badge>
                <span className="font-mono text-xs font-bold text-[#1E1B3A]">
                  {b1A0}% |0&gt; · {b1A1}% |1&gt;
                </span>
              </div>
              <QubitDial
                size="sm"
                p0Percent={b1A0}
                needleDeg={(b1AliceDial / 100) * 90 - 45}
                dialValue={b1AliceDial}
                onChange={setB1AliceDial}
                sliderLabel="Alice's dial"
                valueDisplay={`${b1A0}% |0>`}
                caption=""
              />
            </div>

            <div className="p-4 rounded-[18px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A]">
              <div className="flex items-center justify-between mb-3">
                <Badge color="#14C9A0">Bob&apos;s Qubit</Badge>
                <span className="font-mono text-xs font-bold text-[#1E1B3A]">
                  {b1B0}% |0&gt; · {b1B1}% |1&gt;
                </span>
              </div>
              <QubitDial
                size="sm"
                p0Percent={b1B0}
                needleDeg={(b1BobDial / 100) * 90 - 45}
                dialValue={b1BobDial}
                onChange={setB1BobDial}
                sliderLabel="Bob's dial"
                valueDisplay={`${b1B0}% |0>`}
                caption=""
              />
            </div>
          </div>

          {/* 2x2 Outcome Grid */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-4">
            {tilesMeta.map((tile) => {
              const isSelected = selectedTile === tile.key;
              return (
                <button
                  key={tile.key}
                  type="button"
                  onMouseEnter={() => setSelectedTile(tile.key)}
                  onFocus={() => setSelectedTile(tile.key)}
                  onClick={() => setSelectedTile(tile.key)}
                  aria-label={`Outcome ${tile.key}: ${tile.prob} percent (${tile.aPct}% times ${tile.bPct}%)`}
                  className={[
                    'relative text-left p-4 rounded-[18px] border-[3px] border-[#1E1B3A] bg-[#FFFFFF] overflow-hidden cursor-pointer transition-transform',
                    isSelected
                      ? 'shadow-[5px_5px_0px_#1E1B3A] -translate-y-0.5'
                      : 'shadow-[3px_3px_0px_#1E1B3A]',
                  ].join(' ')}
                >
                  {/* Live probability fill */}
                  <div
                    style={{
                      width: `${tile.prob}%`,
                      backgroundColor: tile.color,
                      opacity: 0.28,
                    }}
                    className="absolute inset-y-0 left-0 transition-[width] duration-150"
                  />
                  <div className="relative flex items-center justify-between gap-2">
                    <span className="font-mono text-xl sm:text-2xl font-bold text-[#1E1B3A]">
                      |{tile.key}&gt;
                    </span>
                    <span className="font-mono text-lg sm:text-xl font-bold text-[#1E1B3A]">
                      {tile.prob}%
                    </span>
                  </div>
                  <p className="relative font-mono text-xs font-bold text-[#55507A] mt-1 mb-0">
                    {tile.aPct}% × {tile.bPct}% = {Math.round((tile.aPct * tile.bPct) / 100)}%
                  </p>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-[14px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] font-mono text-xs sm:text-sm font-bold text-[#1E1B3A]">
            Selected tile |{activeTileInfo.key}&gt;: Alice&apos;s {activeTileInfo.aPct}% × Bob&apos;s {activeTileInfo.bPct}% = {Math.round((activeTileInfo.aPct * activeTileInfo.bPct) / 100)}%
          </div>
        </Card>

        {/* BEAT 2: THE GRID YOU CAN'T BUILD */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FFD23F">Beat 2 · The Grid You Can&apos;t Build</Badge>
            <Badge color={starGrid ? '#3DDC84' : '#FFF1D6'}>
              <StarIcon filled={starGrid} className="w-4 h-4" />
              {starGrid ? 'Checkpoint Done!' : 'Goal: Match A, test B'}
            </Badge>
          </div>

          <div className="space-y-2 mb-5">
            <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
              Challenge: match the target grid using two dials
            </h3>
            <p className="text-base font-bold text-[#55507A]">
              Try Target A first—then try Target B. Notice what happens when two separate dials try to zero out <span className="font-mono text-[#1E1B3A]">01</span> and <span className="font-mono text-[#1E1B3A]">10</span>.
            </p>
          </div>

          {/* Target switcher */}
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <Button
              variant={activeTarget === 'A' ? 'sky' : 'paper'}
              size="sm"
              onClick={() => {
                setActiveTarget('A');
                setTargetStatusMsg(null);
              }}
            >
              Target A {targetAMatched ? '(Matched!)' : ''}
            </Button>
            <Button
              variant={activeTarget === 'B' ? 'alice' : 'paper'}
              size="sm"
              onClick={() => {
                setActiveTarget('B');
                setTargetStatusMsg(null);
              }}
            >
              Target B (50 / 0 / 0 / 50)
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-5">
            {/* Controls + Your Grid */}
            <div className="p-4 rounded-[18px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] space-y-4">
              <Slider
                label="Alice's dial"
                value={b2AliceDial}
                min={0}
                max={100}
                step={1}
                onChange={setB2AliceDial}
                valueDisplay={`${Math.round(b2AliceP0 * 100)}% |0>`}
              />
              <Slider
                label="Bob's dial"
                value={b2BobDial}
                min={0}
                max={100}
                step={1}
                onChange={setB2BobDial}
                valueDisplay={`${Math.round(b2BobP0 * 100)}% |0>`}
              />

              <div className="grid grid-cols-2 gap-2.5">
                {(['00', '01', '10', '11'] as const).map((k) => {
                  const key = `p${k}` as keyof typeof b2CurrentPct;
                  return (
                    <div
                      key={k}
                      className="p-3 rounded-[14px] bg-[#FFFFFF] border-[2.5px] border-[#1E1B3A] flex items-center justify-between"
                    >
                      <span className="font-mono font-bold text-sm text-[#55507A]">|{k}&gt;</span>
                      <span className="font-mono font-bold text-base text-[#1E1B3A]">
                        {b2CurrentPct[key]}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Target Grid */}
            <div className="p-4 rounded-[18px] bg-[#F2EDFF] border-[2.5px] border-[#1E1B3A] flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-display font-bold text-lg text-[#1E1B3A]">
                    Target {activeTarget}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#55507A]">
                    {activeTarget === 'A' ? 'Tolerance ±3%' : 'Impossible with 2 dials'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['00', '01', '10', '11'] as const).map((k) => {
                    const key = `p${k}` as keyof typeof TARGET_A;
                    const diff = Math.abs(b2CurrentPct[key] - targetDisplay[key]);
                    const close = diff <= 3;
                    return (
                      <div
                        key={k}
                        className={[
                          'p-3 rounded-[14px] border-[2.5px] border-[#1E1B3A] flex items-center justify-between',
                          close ? 'bg-[#E3FAEE]' : 'bg-[#FFFFFF]',
                        ].join(' ')}
                      >
                        <span className="font-mono font-bold text-sm text-[#1E1B3A]">|{k}&gt;</span>
                        <span className="font-mono font-bold text-base text-[#1E1B3A]">
                          {targetDisplay[key]}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="warning" onClick={handleCheckTarget}>
                  Check Target {activeTarget}
                </Button>
                {activeTarget === 'B' && !whyRevealed && (
                  <Button variant="paper" onClick={() => setWhyRevealed(true)}>
                    Why is B impossible?
                  </Button>
                )}
              </div>
            </div>
          </div>

          {targetStatusMsg && (
            <p
              role="status"
              aria-live="polite"
              className="p-3.5 rounded-[14px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A] text-sm font-bold text-[#1E1B3A] mb-4"
            >
              {targetStatusMsg}
            </p>
          )}

          {whyRevealed && (
            <div className="p-4 sm:p-5 rounded-[18px] bg-[#E8E0FF] border-[3px] border-[#1E1B3A] shadow-[4px_4px_0px_#1E1B3A] space-y-2">
              <div className="flex items-center gap-2">
                <Badge color="#7B5CFF" textColor="#FFFFFF">Entangled!</Badge>
                <span className="font-display font-bold text-lg text-[#1E1B3A]">
                  Meet the Bell pair
                </span>
              </div>
              <p className="text-sm sm:text-base font-bold text-[#1E1B3A] m-0">
                If Alice&apos;s dial can ever give <span className="font-mono">0</span> and Bob&apos;s can ever give <span className="font-mono">1</span>, then <span className="font-mono">01</span> must be possible—so two separate dials can never rule out <span className="font-mono">01</span> and <span className="font-mono">10</span> while keeping <span className="font-mono">00</span> and <span className="font-mono">11</span>.
              </p>
              <p className="text-sm sm:text-base font-bold text-[#55507A] m-0">
                That means this pair cannot be described as two separate qubits. They&apos;re <strong>entangled</strong>—and this 50/0/0/50 state is called a <strong>Bell pair</strong>.
              </p>
            </div>
          )}
        </Card>

        {/* BEAT 3: THE SHARED COIN */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#7B5CFF" textColor="#FFFFFF">Beat 3 · The Shared Coin</Badge>
            <div className="flex items-center gap-2">
              <Badge color={star100Pairs ? '#3DDC84' : '#FFF1D6'}>
                <StarIcon filled={star100Pairs} className="w-4 h-4" />
                {star100Pairs ? 'Checkpoint Done!' : 'Goal: Run 100 pairs'}
              </Badge>
              <button
                type="button"
                onClick={handleResetPair}
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
              >
                <ResetIcon className="w-3.5 h-3.5" />
                Fresh pair
              </button>
            </div>
          </div>

          <div className="space-y-2 mb-6">
            <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
              Random on each side, locked together
            </h3>
            <p className="text-base font-bold text-[#55507A]">
              Alice and Bob each hold half of a pre-made Bell pair, linked by the violet thread. Measure either side first—then measure the other.
            </p>
          </div>

          {/* Alice & Bob connected by violet entanglement thread */}
          <div className="p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] mb-6">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-5">
              {/* Alice */}
              <div className="flex flex-col items-center gap-3">
                <div className="flex items-center gap-3">
                  <Alice expression={aliceMeasured ? 'happy' : 'neutral'} size={84} />
                  <div
                    style={{
                      backgroundColor: !aliceMeasured
                        ? undefined
                        : pairOutcome[0] === 0
                          ? '#3A9BFF'
                          : '#FF9A1F',
                    }}
                    className={[
                      'w-16 h-16 rounded-full border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A] flex items-center justify-center font-mono text-xl font-bold',
                      !aliceMeasured ? 'bg-superposition' : '',
                    ].join(' ')}
                  >
                    <span className="w-9 h-9 rounded-full bg-[#FFF8EC] border-[2px] border-[#1E1B3A] flex items-center justify-center">
                      {aliceMeasured ? `|${pairOutcome[0]}>` : '?'}
                    </span>
                  </div>
                </div>
                <Button
                  variant="alice"
                  size="sm"
                  onClick={() => setAliceMeasured(true)}
                  disabled={aliceMeasured}
                >
                  {aliceMeasured ? `Alice got |${pairOutcome[0]}>` : 'MEASURE Alice'}
                </Button>
              </div>

              {/* Violet entanglement thread */}
              <div className="flex flex-col items-center gap-1.5">
                <svg viewBox="0 0 140 44" aria-hidden="true" className="w-36 h-10">
                  <motion.path
                    d="M 6 22 Q 24 6, 42 22 T 78 22 T 114 22 T 134 22"
                    fill="none"
                    stroke="#7B5CFF"
                    strokeWidth="6"
                    strokeLinecap="round"
                    animate={
                      !reducedMotion && (aliceMeasured || bobMeasured)
                        ? { strokeWidth: [6, 9, 6] }
                        : { strokeWidth: 6 }
                    }
                    transition={{ duration: 0.35 }}
                  />
                </svg>
                <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#7B5CFF] text-[#FFFFFF] border-[2px] border-[#1E1B3A]">
                  Bell pair thread
                </span>
              </div>

              {/* Bob */}
              <div className="flex flex-col items-center gap-3">
                <div className="flex items-center gap-3">
                  <div
                    style={{
                      backgroundColor: !bobMeasured
                        ? undefined
                        : pairOutcome[1] === 0
                          ? '#3A9BFF'
                          : '#FF9A1F',
                    }}
                    className={[
                      'w-16 h-16 rounded-full border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A] flex items-center justify-center font-mono text-xl font-bold',
                      !bobMeasured ? 'bg-superposition' : '',
                    ].join(' ')}
                  >
                    <span className="w-9 h-9 rounded-full bg-[#FFF8EC] border-[2px] border-[#1E1B3A] flex items-center justify-center">
                      {bobMeasured ? `|${pairOutcome[1]}>` : '?'}
                    </span>
                  </div>
                  <Bob expression={bobMeasured ? 'happy' : 'neutral'} size={84} />
                </div>
                <Button
                  variant="bob"
                  size="sm"
                  onClick={() => setBobMeasured(true)}
                  disabled={bobMeasured}
                >
                  {bobMeasured ? `Bob got |${pairOutcome[1]}>` : 'MEASURE Bob'}
                </Button>
              </div>
            </div>

            {aliceMeasured && bobMeasured && (
              <p className="text-center font-mono text-sm font-bold text-[#1E1B3A] mt-4 mb-0">
                Both landed on |{pairOutcome[0]}&gt;—same random answer! Click &ldquo;Fresh pair&rdquo; to try another.
              </p>
            )}
          </div>

          {/* Run 100 pairs */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button variant="warning" onClick={handleRun100Pairs}>
                Run 100 pairs
              </Button>
              <Badge color={pairBatch100 ? '#3DDC84' : '#FFF1D6'}>
                Agreed: {pairBatch100 ? `${pairBatch100.agreed} / 100` : '— / 100'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <MeasurementHistogram
                title="Alice's 100 halves"
                zeros={pairBatch100 ? pairBatch100.aliceZeros : null}
                ones={pairBatch100 ? pairBatch100.aliceOnes : null}
                emptyText='Click "Run 100 pairs"'
              />
              <MeasurementHistogram
                title="Bob's 100 halves"
                zeros={pairBatch100 ? pairBatch100.bobZeros : null}
                ones={pairBatch100 ? pairBatch100.bobOnes : null}
                emptyText='Click "Run 100 pairs"'
              />
            </div>

            <p className="text-sm sm:text-base font-bold text-[#55507A] m-0">
              Each side alone looks like a 50/50 fair coin. The match between them is the magic.
            </p>
          </div>
        </Card>

        {/* BEAT 4: NOT A TELEPHONE */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FF5C7A">Beat 4 · Not a Telephone</Badge>
            <Badge color={starNotTelephone ? '#3DDC84' : '#FFF1D6'}>
              <StarIcon filled={starNotTelephone} className="w-4 h-4" />
              {starNotTelephone
                ? 'Checkpoint Done!'
                : 'Goal: Try both modes & Compare notes'}
            </Badge>
          </div>

          <div className="space-y-2 mb-6">
            <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
              Why Alice can&apos;t use this to text Bob faster than light
            </h3>
            <p className="text-base font-bold text-[#55507A]">
              Suppose Alice tries to send a signal across 200 fresh Bell pairs. Toggle Alice&apos;s action and compare Bob&apos;s stream.
            </p>
          </div>

          {/* Alice mode controls */}
          <div className="p-4 rounded-[18px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] mb-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-display font-bold text-base text-[#1E1B3A]">
                  Alice&apos;s choice:
                </span>
                <Button
                  variant={aliceMode === 'measure' ? 'alice' : 'paper'}
                  size="sm"
                  aria-pressed={aliceMode === 'measure'}
                  onClick={() => handleSelectAliceMode('measure')}
                >
                  Measure my half {triedMeasureMode ? '✓' : ''}
                </Button>
                <Button
                  variant={aliceMode === 'leave' ? 'sky' : 'paper'}
                  size="sm"
                  aria-pressed={aliceMode === 'leave'}
                  onClick={() => handleSelectAliceMode('leave')}
                >
                  Leave it alone {triedLeaveMode ? '✓' : ''}
                </Button>
              </div>

              <Button
                variant="warning"
                size="sm"
                disabled={aliceMode !== 'measure' || notesState === 'sending'}
                onClick={handleCompareNotes}
              >
                {notesState === 'sending'
                  ? 'Envelope in transit...'
                  : notesState === 'arrived'
                    ? 'Notes compared! (100% match)'
                    : 'Compare notes'}
              </Button>
            </div>

            {/* Classical envelope track */}
            <div className="relative h-10 rounded-full bg-[#FFFFFF] border-[2.5px] border-[#1E1B3A] flex items-center justify-between px-4 overflow-hidden">
              <span className="font-mono text-xs font-bold text-[#FF5C7A]">Alice</span>
              {notesState === 'sending' && (
                <motion.div
                  initial={{ x: -80 }}
                  animate={{ x: 80 }}
                  transition={{ duration: 0.65, ease: 'easeInOut' }}
                  className="px-2.5 py-0.5 rounded-md bg-[#FFD23F] border-[2px] border-[#1E1B3A] font-mono text-[11px] font-bold text-[#1E1B3A]"
                >
                  Alice&apos;s 200 bits →
                </motion.div>
              )}
              {notesState === 'arrived' && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#3DDC84] border-[2px] border-[#1E1B3A] font-mono text-[11px] font-bold text-[#1E1B3A]">
                  Notes arrived! 200 / 200 aligned
                </span>
              )}
              {notesState === 'idle' && (
                <span className="font-mono text-[11px] font-bold text-[#55507A]">
                  {aliceMode === 'measure'
                    ? 'Click "Compare notes" to mail Alice’s list at normal speed'
                    : 'Switch to "Measure my half" to record a list'}
                </span>
              )}
              <span className="font-mono text-xs font-bold text-[#14C9A0]">Bob</span>
            </div>
          </div>

          {/* 200-bit stream visual */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
            {/* Bob's stream (always ~50/50 noise alone) */}
            <div className="p-4 rounded-[18px] bg-[#FFFFFF] border-[3px] border-[#1E1B3A]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="font-display font-bold text-base text-[#1E1B3A]">
                  Bob&apos;s 200 outcomes
                </span>
                <span className="font-mono text-xs font-bold text-[#55507A]">
                  {stream200.bobZeros}×0 ({Math.round((stream200.bobZeros / 200) * 100)}%) · {stream200.bobOnes}×1 ({Math.round((stream200.bobOnes / 200) * 100)}%)
                </span>
              </div>
              <div
                aria-label={`Bob's 200 outcomes: ${stream200.bobZeros} zeros and ${stream200.bobOnes} ones`}
                className="grid grid-cols-20 gap-1"
              >
                {stream200.pairs.map(([, b], idx) => (
                  <span
                    key={idx}
                    className={[
                      'block h-2.5 rounded-[3px] border border-[#1E1B3A]',
                      b === 0 ? 'bg-[#3A9BFF]' : 'bg-[#FF9A1F]',
                    ].join(' ')}
                  />
                ))}
              </div>
            </div>

            {/* Alice's stream (hidden until Compare notes arrives) */}
            <div className="p-4 rounded-[18px] bg-[#FFFFFF] border-[3px] border-[#1E1B3A]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="font-display font-bold text-base text-[#1E1B3A]">
                  {notesState === 'arrived'
                    ? "Alice's 200 outcomes (aligned!)"
                    : "Alice's half (invisible to Bob)"}
                </span>
                <span className="font-mono text-xs font-bold text-[#55507A]">
                  {notesState === 'arrived'
                    ? `Match: ${stream200.agreed} / 200`
                    : aliceMode === 'measure'
                      ? 'Measured locally'
                      : 'Untouched'}
                </span>
              </div>

              {notesState === 'arrived' ? (
                <div
                  aria-label={`Alice's 200 outcomes matching Bob 100 percent`}
                  className="grid grid-cols-20 gap-1"
                >
                  {stream200.pairs.map(([a], idx) => (
                    <span
                      key={idx}
                      className={[
                        'block h-2.5 rounded-[3px] border border-[#1E1B3A]',
                        a === 0 ? 'bg-[#3A9BFF]' : 'bg-[#FF9A1F]',
                      ].join(' ')}
                    />
                  ))}
                </div>
              ) : (
                <div className="h-24 rounded-[12px] bg-[#FFF8EC] border-[2px] border-dashed border-[#55507A] flex items-center justify-center px-4 text-center font-mono text-xs font-bold text-[#55507A]">
                  {aliceMode === 'measure'
                    ? 'Alice has her list—press "Compare notes" to send it to Bob.'
                    : 'Alice left her qubits alone. Bob still just sees 50/50 noise!'}
                </div>
              )}
            </div>
          </div>

          <div className="p-4 rounded-[16px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A]">
            <p className="text-sm sm:text-base font-bold text-[#1E1B3A] m-0">
              Alone, Bob sees noise. The pattern only shows up when Alice sends her results the ordinary way, at ordinary speed.
            </p>
          </div>
        </Card>

        {/* CHAPTER 03 SUMMARY + CTA */}
        <Card tone="warm" shadow="lg" className="p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row items-center gap-5 mb-6">
            <Bob expression="confused" size={100} className="shrink-0" />
            <SpeechBubble speaker="Bob" tail="left" className="flex-1">
              &ldquo;So we share a secret coin... but how do you make one of these, and where does my qubit come in?&rdquo;
            </SpeechBubble>
          </div>

          {(!starGrid || !star100Pairs || !starNotTelephone) && (
            <p className="font-mono text-xs sm:text-sm font-bold text-[#55507A] bg-[#FFFFFF] border-[2px] border-[#1E1B3A] rounded-[12px] px-3.5 py-2.5 mb-5">
              Optional nudge: you still have {Number(!starGrid) + Number(!star100Pairs) + Number(!starNotTelephone)} checkpoint star(s) left in Chapter 03—grab them anytime, or keep going!
            </p>
          )}

          <div className="flex justify-end">
            <Button ref={ctaRef} variant="alice" size="lg" onClick={handleContinue}>
              {ctaLabel}
              <ArrowRightIcon className="w-5 h-5" />
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
