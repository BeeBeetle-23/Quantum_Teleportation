import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Alice } from '../components/characters/Alice';
import { Bob } from '../components/characters/Bob';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ResetIcon, StarIcon } from '../components/ui/Icons';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Slider } from '../components/ui/Slider';
import { SpeechBubble } from '../components/ui/SpeechBubble';
import {
  applyCNOT4Q,
  applyH4Q,
  applySwapCorrection4Q,
  applyX4Q,
  applyZ4Q,
  attemptPurifyPair,
  chainSwapFidelity,
  createTwoBellPairs4Q,
  expectedTriesPerLink,
  fibreSurvivalProbability,
  fidelityToWernerP,
  measureQubit4Q,
  outerPairBellFidelity4Q,
  purifyPairMetrics,
  runUncorrectedSwapSample4Q,
  sampleOuterPair4Q,
  type StateVector4Q,
} from '../lib/quantum/engine4Q';
import { describeRequiredFix } from '../lib/quantum/engine3Q';
import { useReducedMotion } from '../lib/useReducedMotion';
import { CHECKPOINT_IDS, useProgressStore } from '../store/progress';

interface Ch07BeyondProps {
  onStartOver: () => void;
}

type SwapStage = 'ready' | 'measured' | 'sending' | 'arrived' | 'verified';

function formatOneInN(tries: number): string {
  if (!Number.isFinite(tries)) return '∞';
  const rounded = Math.max(1, Math.round(tries));
  return `1 in ${rounded.toLocaleString()}`;
}

export function Ch07Beyond({ onStartOver }: Ch07BeyondProps) {
  const reducedMotion = useReducedMotion();
  const envelopeTimerRef = useRef<number | null>(null);

  const stars = useProgressStore((s) => s.stars);
  const earnStar = useProgressStore((s) => s.earnStar);
  const completeSection = useProgressStore((s) => s.completeSection);

  const starOneSwap = Boolean(stars[CHECKPOINT_IDS.CH07_ONE_SWAP]);
  const starFiveChain = Boolean(stars[CHECKPOINT_IDS.CH07_FIVE_SEGMENT_CHAIN]);

  const totalCheckpoints = Object.keys(CHECKPOINT_IDS).length;
  const earnedStars = Object.values(CHECKPOINT_IDS).filter((id) => Boolean(stars[id])).length;

  // Beat 1: Distance kills (0..500 km)
  const [distanceKm, setDistanceKm] = useState(100);
  const survivalProb = useMemo(() => fibreSurvivalProbability(distanceKm), [distanceKm]);
  const expectedTries = useMemo(() => expectedTriesPerLink(distanceKm), [distanceKm]);

  // Beat 2: Entanglement swapping (4-qubit simulator)
  const [swapStage, setSwapStage] = useState<SwapStage>('ready');
  const [swapState, setSwapState] = useState<StateVector4Q>(() => createTwoBellPairs4Q());
  const [repeaterBits, setRepeaterBits] = useState<{ bit1: 0 | 1; bit2: 0 | 1 } | null>(null);
  const [swapFixes, setSwapFixes] = useState<Array<'X' | 'Z'>>([]);
  const [preFixSwapState, setPreFixSwapState] = useState<StateVector4Q | null>(null);
  const [swapSampleStats, setSwapSampleStats] = useState<{
    agreed: number;
    total: number;
    stage: SwapStage;
  } | null>(null);
  const [swapVerifyMsg, setSwapVerifyMsg] = useState<string | null>(null);

  // Beat 3: Repeater chain (1..5 segments over 500 km)
  const [segments, setSegments] = useState<number>(5);
  const [segmentLocks, setSegmentLocks] = useState<boolean[]>([false, false, false, false, false]);
  const [chainAttempts, setChainAttempts] = useState(0);
  const [chainMessage, setChainMessage] = useState<string | null>(null);

  // Beat 4: Noise & Purification
  const [baseFidelity, setBaseFidelity] = useState<number>(0.88);
  const [workingFidelity, setWorkingFidelity] = useState<number>(0.88);
  const [purifyLog, setPurifyLog] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (envelopeTimerRef.current !== null) {
        window.clearTimeout(envelopeTimerRef.current);
      }
    };
  }, []);

  // Mark Ch07 completed once both checkpoints or course end reached
  useEffect(() => {
    if (starOneSwap && starFiveChain) {
      completeSection('ch07');
    }
  }, [starOneSwap, starFiveChain, completeSection]);

  // Beat 2 handlers
  const handleResetSwap = () => {
    if (envelopeTimerRef.current !== null) {
      window.clearTimeout(envelopeTimerRef.current);
      envelopeTimerRef.current = null;
    }
    setSwapStage('ready');
    setSwapState(createTwoBellPairs4Q());
    setRepeaterBits(null);
    setSwapFixes([]);
    setPreFixSwapState(null);
    setSwapSampleStats(null);
    setSwapVerifyMsg(null);
  };

  const handleRepeaterMeasure = () => {
    if (swapStage !== 'ready') return;
    let s = applyCNOT4Q(swapState, 1, 2);
    s = applyH4Q(s, 1);
    const r1 = measureQubit4Q(s, 1);
    const r2 = measureQubit4Q(r1.nextState, 2);
    setSwapState(r2.nextState);
    setPreFixSwapState(r2.nextState);
    setRepeaterBits({ bit1: r1.outcome, bit2: r2.outcome });
    setSwapFixes([]);
    setSwapSampleStats(null);
    setSwapVerifyMsg(null);
    setSwapStage('measured');
  };

  const handleSendSwapBits = () => {
    if (swapStage !== 'measured') return;
    if (envelopeTimerRef.current !== null) {
      window.clearTimeout(envelopeTimerRef.current);
    }
    if (reducedMotion) {
      setSwapStage('arrived');
      return;
    }
    setSwapStage('sending');
    envelopeTimerRef.current = window.setTimeout(() => {
      setSwapStage('arrived');
    }, 800);
  };

  const handleSwapSample = () => {
    let agreed = 0;
    const total = 200;
    for (let i = 0; i < total; i += 1) {
      const [a, b] = swapBitsArrived
        ? sampleOuterPair4Q(swapState)
        : runUncorrectedSwapSample4Q();
      if (a === b) agreed += 1;
    }
    setSwapSampleStats({ agreed, total, stage: swapStage });
  };

  const handleBobSwapX = () => {
    if (swapStage !== 'arrived') return;
    setSwapState((s) => applyX4Q(s, 3));
    setSwapFixes((f) => [...f, 'X']);
    setSwapSampleStats(null);
  };

  const handleBobSwapZ = () => {
    if (swapStage !== 'arrived') return;
    setSwapState((s) => applyZ4Q(s, 3));
    setSwapFixes((f) => [...f, 'Z']);
    setSwapSampleStats(null);
  };

  const handleBobSwapAutoFix = () => {
    if (swapStage !== 'arrived' || !repeaterBits || !preFixSwapState) return;
    const fixed = applySwapCorrection4Q(preFixSwapState, repeaterBits.bit1, repeaterBits.bit2);
    setSwapState(fixed);
    const applied: Array<'X' | 'Z'> = [];
    if (repeaterBits.bit2 === 1) applied.push('X');
    if (repeaterBits.bit1 === 1) applied.push('Z');
    setSwapFixes(applied);
    setSwapSampleStats(null);
  };

  const handleVerifySwap = () => {
    const fid = outerPairBellFidelity4Q(swapState);
    const pct = Math.round(fid * 100);
    if (pct >= 99) {
      setSwapStage('verified');
      setSwapSampleStats(null);
      setSwapVerifyMsg(
        'Bell fidelity = 100%! Alice and Bob now share (|00⟩+|11⟩)/√2 even though their qubits never met.',
      );
      earnStar(CHECKPOINT_IDS.CH07_ONE_SWAP);
      completeSection('ch07');
    } else {
      const b1 = repeaterBits?.bit1 ?? 0;
      const b2 = repeaterBits?.bit2 ?? 0;
      setSwapVerifyMsg(
        `Bell fidelity = ${pct}%. Your bits are ${b1}${b2}, so Bob needs: ${describeRequiredFix(b1, b2)}. Then verify again!`,
      );
    }
  };

  // Beat 3 handlers
  const handleSelectSegments = (k: number) => {
    setSegments(k);
    setSegmentLocks(Array.from({ length: k }, () => false));
    setChainAttempts(0);
    setChainMessage(null);
  };

  const handleRunChainRound = () => {
    const segDist = 500 / segments;
    const pSeg = fibreSurvivalProbability(segDist);
    // Simulate a burst of up to 50 parallel photon tries per unlocked segment
    const burst = 50;
    const nextLocks = [...segmentLocks];
    let triesThisClick = 0;

    for (let i = 0; i < segments; i += 1) {
      if (nextLocks[i]) continue;
      for (let t = 0; t < burst; t += 1) {
        triesThisClick += 1;
        if (Math.random() < pSeg) {
          nextLocks[i] = true;
          break;
        }
      }
    }

    setSegmentLocks(nextLocks);
    setChainAttempts((c) => c + Math.max(1, triesThisClick));

    const lockedCount = nextLocks.filter(Boolean).length;
    if (lockedCount === segments) {
      setChainMessage(`All ${segments} segment(s) locked across 500 km!`);
      if (segments === 5) {
        earnStar(CHECKPOINT_IDS.CH07_FIVE_SEGMENT_CHAIN);
        completeSection('ch07');
      }
    } else {
      setChainMessage(
        `${lockedCount} / ${segments} segments holding a pair (${Math.round(segDist)} km each). ${
          segments <= 2
            ? 'At this distance, direct transmission almost never survives!'
            : 'Click again to keep retrying the remaining segments.'
        }`,
      );
    }
  };

  // Beat 4 handlers
  const handleBaseFidelityChange = (val: number) => {
    const f = Number((val / 100).toFixed(2));
    setBaseFidelity(f);
    setWorkingFidelity(f);
    setPurifyLog(null);
  };

  const handlePurify = () => {
    const res = attemptPurifyPair(workingFidelity);
    if (res.succeeded) {
      const prevPct = (workingFidelity * 100).toFixed(1);
      const nextPct = (res.newFidelity * 100).toFixed(1);
      setWorkingFidelity(res.newFidelity);
      setPurifyLog(
        `Success! (${Math.round(res.successProb * 100)}% chance) Quality jumped ${prevPct}% → ${nextPct}%.`,
      );
    } else {
      setPurifyLog(
        `Purification failed (${Math.round(res.successProb * 100)}% success chance)—those two pairs were discarded. Try again!`,
      );
    }
  };

  const segDistKm = 500 / segments;
  const triesPerSegment = expectedTriesPerLink(segDistKm);
  const directTries = expectedTriesPerLink(500);
  const purifyMetrics = useMemo(() => purifyPairMetrics(workingFidelity), [workingFidelity]);
  const workingP = useMemo(() => fidelityToWernerP(workingFidelity), [workingFidelity]);
  const swapBitsArrived = swapStage === 'arrived' || swapStage === 'verified';

  return (
    <section
      id="section-ch07"
      aria-label="Chapter 07: Beyond Teleportation"
      className="relative border-t-[4px] border-[#1E1B3A] bg-[#EFEAFF] py-20 sm:py-28 px-4"
    >
      <div className="max-w-4xl mx-auto space-y-12 sm:space-y-16">
        {/* HEADER */}
        <header className="text-center space-y-4">
          <div className="flex justify-center">
            <Badge color="#7B5CFF" textColor="#FFFFFF">Chapter 07 · Beyond Teleportation</Badge>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#1E1B3A]">
            Scaling up to a quantum internet
          </h2>
          <p className="text-base sm:text-lg font-bold text-[#55507A] max-w-xl mx-auto">
            Teleportation works in a room. Now let&apos;s see why fibre fights back at 500 km—and how swapping entanglement chains links across cities.
          </p>
        </header>

        {/* BEAT 1: DISTANCE KILLS */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FF5C7A">Beat 1 · Distance Kills</Badge>
            <span className="font-mono text-xs font-bold text-[#55507A]">
              Standard optical fibre (0.2 dB/km)
            </span>
          </div>

          <div className="space-y-2 mb-5">
            <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
              Photons vanish exponentially in glass
            </h3>
            <p className="text-base font-bold text-[#55507A]">
              Classical internet cables boost faded signals with repeaters that copy bits. <strong>We can&apos;t copy or amplify the qubit.</strong>
            </p>
          </div>

          <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] space-y-4 mb-4">
            <Slider
              label="Fibre distance"
              value={distanceKm}
              min={0}
              max={500}
              step={10}
              onChange={setDistanceKm}
              valueDisplay={`${distanceKm} km`}
              leftHint="0 km"
              rightHint="500 km"
              trackBackground="linear-gradient(90deg, #3DDC84 0%, #FFD23F 40%, #FF5C7A 100%)"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-[14px] bg-[#FFFFFF] border-[2.5px] border-[#1E1B3A]">
                <span className="font-mono text-xs font-bold text-[#55507A] block">
                  SURVIVAL CHANCE
                </span>
                <span className="font-display text-2xl sm:text-3xl font-bold text-[#1E1B3A]">
                  {formatOneInN(expectedTries)}
                </span>
              </div>
              <div className="p-4 rounded-[14px] bg-[#FFFFFF] border-[2.5px] border-[#1E1B3A]">
                <span className="font-mono text-xs font-bold text-[#55507A] block">
                  PERCENT SURVIVING
                </span>
                <span className="font-mono text-lg sm:text-xl font-bold text-[#1E1B3A]">
                  {survivalProb >= 0.0001
                    ? `${(survivalProb * 100).toFixed(2)}%`
                    : `${survivalProb.toExponential(1)}`}
                </span>
              </div>
            </div>
          </div>
        </Card>

        {/* BEAT 2: ENTANGLEMENT SWAPPING (4-QUBIT SIMULATOR) */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#7B5CFF" textColor="#FFFFFF">Beat 2 · Entanglement Swapping</Badge>
            <div className="flex items-center gap-2">
              <Badge color={starOneSwap ? '#3DDC84' : '#FFF1D6'}>
                <StarIcon filled={starOneSwap} className="w-4 h-4" />
                {starOneSwap ? 'Checkpoint Done!' : 'Goal: Complete one swap'}
              </Badge>
              <button
                type="button"
                onClick={handleResetSwap}
                className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2 py-1"
              >
                <ResetIcon className="w-3.5 h-3.5" />
                Reset swap
              </button>
            </div>
          </div>

          <p className="text-base font-bold text-[#55507A] mb-5">
            Alice shares a Bell pair with a middle <strong>Repeater</strong>, and the Repeater shares a separate Bell pair with Bob. Alice and Bob&apos;s qubits have never met.
          </p>

          {/* Visual 4-qubit chain */}
          <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] mb-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center text-center">
              <div className="p-3.5 rounded-[14px] bg-[#FFE8EE] border-[2.5px] border-[#1E1B3A]">
                <span className="font-display font-bold text-base text-[#1E1B3A] block">
                  Alice (Qubit A)
                </span>
                <span className="font-mono text-xs font-bold text-[#55507A]">
                  {swapStage === 'verified' ? 'Entangled with Bob!' : 'Linked to R1'}
                </span>
              </div>

              <div className="p-3.5 rounded-[14px] bg-[#E8E0FF] border-[2.5px] border-[#1E1B3A]">
                <span className="font-display font-bold text-base text-[#1E1B3A] block">
                  Repeater (R1, R2)
                </span>
                <span className="font-mono text-xs font-bold text-[#1E1B3A]">
                  {repeaterBits
                    ? `Measured bits: ${repeaterBits.bit1}${repeaterBits.bit2}`
                    : 'Holds R1 & R2'}
                </span>
              </div>

              <div className="p-3.5 rounded-[14px] bg-[#E3FAF3] border-[2.5px] border-[#1E1B3A]">
                <span className="font-display font-bold text-base text-[#1E1B3A] block">
                  Bob (Qubit B)
                </span>
                <span className="font-mono text-xs font-bold text-[#55507A]">
                  {swapStage === 'verified' ? 'Entangled with Alice!' : 'Linked to R2'}
                </span>
              </div>
            </div>

            {/* Classical envelope from Repeater to Bob */}
            <div className="relative h-10 mt-4 rounded-full bg-[#FFFFFF] border-[2.5px] border-[#1E1B3A] flex items-center justify-between px-4 overflow-hidden">
              <span className="font-mono text-xs font-bold text-[#7B5CFF]">Repeater</span>
              {swapStage === 'sending' && (
                <motion.div
                  initial={{ x: -65 }}
                  animate={{ x: 65 }}
                  transition={{ duration: 0.75, ease: 'linear' }}
                  className="px-2.5 py-0.5 rounded bg-[#FFD23F] border-[2px] border-[#1E1B3A] font-mono text-[11px] font-bold"
                >
                  Bits {repeaterBits?.bit1}{repeaterBits?.bit2} →
                </motion.div>
              )}
              {swapBitsArrived && repeaterBits && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#3DDC84] border-[2px] border-[#1E1B3A] font-mono text-[11px] font-bold">
                  Bob got bits: {repeaterBits.bit1}{repeaterBits.bit2}
                </span>
              )}
              {!swapBitsArrived && swapStage !== 'sending' && (
                <span className="font-mono text-[11px] font-bold text-[#55507A]">
                  {repeaterBits ? 'Send 2 bits to Bob' : 'Classical channel idle'}
                </span>
              )}
              <span className="font-mono text-xs font-bold text-[#14C9A0]">Bob</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2.5 mb-4">
            <Button variant="primary" size="sm" disabled={swapStage !== 'ready'} onClick={handleRepeaterMeasure}>
              1. Repeater: Bell measurement
            </Button>
            <Button variant="warning" size="sm" disabled={swapStage !== 'measured'} onClick={handleSendSwapBits}>
              2. Send 2 bits to Bob
            </Button>
            <Button variant="orange" size="sm" disabled={swapStage !== 'arrived'} onClick={handleBobSwapX}>
              Apply X
            </Button>
            <Button variant="alice" size="sm" disabled={swapStage !== 'arrived'} onClick={handleBobSwapZ}>
              Apply Z
            </Button>
            <Button variant="paper" size="sm" disabled={swapStage !== 'arrived'} onClick={handleBobSwapAutoFix}>
              Auto-apply ({repeaterBits ? `${repeaterBits.bit2 === 1 ? 'X' : ''}${repeaterBits.bit1 === 1 ? 'Z' : ''}` || 'None' : '—'})
            </Button>
            <Button variant="bob" size="sm" disabled={swapStage !== 'arrived'} onClick={handleVerifySwap}>
              Verify Bell pair
            </Button>
            <Button variant="sky" size="sm" onClick={handleSwapSample}>
              Test 200 A–B pairs
            </Button>
          </div>

          <p className="font-mono text-xs font-bold text-[#55507A] mb-3">
            Bob&apos;s fixes applied: {swapFixes.length ? swapFixes.join(' → ') : 'None'} (rule: X if bit 2 = 1, then Z if bit 1 = 1)
          </p>

          {swapSampleStats && (
            <p className="p-3 rounded-[14px] bg-[#E5F2FF] border-[2.5px] border-[#1E1B3A] font-mono text-xs sm:text-sm font-bold text-[#1E1B3A] mb-3">
              200 A–B samples: Agreed {swapSampleStats.agreed} / {swapSampleStats.total}.{' '}
              {swapSampleStats.stage === 'verified'
                ? 'Perfect match—even though A and B never met!'
                : swapSampleStats.stage === 'arrived'
                  ? 'Apply the right fix, then verify.'
                  : 'Before the bits arrive, each fresh swap gives unrelated ~50% random matches.'}
            </p>
          )}

          {swapVerifyMsg && (
            <p
              role="status"
              aria-live="polite"
              className="p-3.5 rounded-[14px] bg-[#E3FAEE] border-[2.5px] border-[#1E1B3A] text-sm font-bold text-[#1E1B3A] m-0"
            >
              {swapVerifyMsg}
            </p>
          )}
        </Card>

        {/* BEAT 3: REPEATER CHAIN (1-5 SEGMENTS OVER 500 KM) */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#3A9BFF">Beat 3 · Repeater Chain (500 km)</Badge>
            <Badge color={starFiveChain ? '#3DDC84' : '#FFF1D6'}>
              <StarIcon filled={starFiveChain} className="w-4 h-4" />
              {starFiveChain ? 'Checkpoint Done!' : 'Goal: Lock 5 segments over 500 km'}
            </Badge>
          </div>

          <p className="text-base font-bold text-[#55507A] mb-5">
            Split 500 km into shorter segments. Each segment retries on its own and holds its success—note that this <strong>assumes perfect quantum memory</strong>.
          </p>

          <div className="flex flex-wrap items-center gap-2 mb-5">
            <span className="font-display font-bold text-sm text-[#1E1B3A] mr-1">
              Segments:
            </span>
            {[1, 2, 3, 4, 5].map((k) => (
              <Button
                key={k}
                size="sm"
                variant={segments === k ? 'warning' : 'paper'}
                onClick={() => handleSelectSegments(k)}
              >
                {k} {k === 1 ? 'segment' : 'segments'}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div className="p-4 rounded-[16px] bg-[#E5F2FF] border-[2.5px] border-[#1E1B3A]">
              <span className="font-mono text-xs font-bold text-[#55507A] block">
                TRIES NEEDED PER SEGMENT ({Math.round(segDistKm)} km each)
              </span>
              <span className="font-display text-2xl font-bold text-[#1E1B3A]">
                {Math.round(triesPerSegment).toLocaleString()} tries
              </span>
            </div>

            <div className="p-4 rounded-[16px] bg-[#FFE5EA] border-[2.5px] border-[#1E1B3A]">
              <span className="font-mono text-xs font-bold text-[#55507A] block">
                DIRECT (NO REPEATERS · 500 km)
              </span>
              <span className="font-display text-2xl font-bold text-[#1E1B3A]">
                {Math.round(directTries).toLocaleString()} tries
              </span>
            </div>
          </div>

          {/* Segment link status slots */}
          <div className="p-4 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-[#55507A]">
                Assumes perfect quantum memory · Tries fired: {chainAttempts.toLocaleString()}
              </span>
              <Button variant="sky" size="sm" onClick={handleRunChainRound}>
                Retry unlocked segments
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {segmentLocks.map((locked, idx) => (
                <div
                  key={idx}
                  className={[
                    'p-3 rounded-[12px] border-[2.5px] border-[#1E1B3A] text-center font-mono text-xs font-bold',
                    locked ? 'bg-[#3DDC84] text-[#1E1B3A]' : 'bg-[#FFFFFF] text-[#55507A]',
                  ].join(' ')}
                >
                  Link {idx + 1}
                  <span className="block text-[11px] mt-0.5">
                    {locked ? 'LOCKED ✓' : 'trying...'}
                  </span>
                </div>
              ))}
            </div>

            {chainMessage && (
              <p className="text-sm font-bold text-[#1E1B3A] m-0">{chainMessage}</p>
            )}
          </div>
        </Card>

        {/* BEAT 4: NOISE & PURIFICATION */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FF9A1F">Beat 4 · Noise &amp; Purification</Badge>
            <button
              type="button"
              onClick={() => {
                setWorkingFidelity(baseFidelity);
                setPurifyLog(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2 py-1"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              Reset F
            </button>
          </div>

          <p className="text-base font-bold text-[#55507A] mb-5">
            Real links aren&apos;t perfect. Every swap multiplies the link&apos;s clean fraction <span className="font-mono text-[#1E1B3A]">p = (4F − 1) / 3</span>, so quality drops fast across a chain.
          </p>

          <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] space-y-5">
            <Slider
              label="Base link quality (F)"
              value={Math.round(baseFidelity * 100)}
              min={80}
              max={100}
              step={1}
              onChange={handleBaseFidelityChange}
              valueDisplay={`F = ${baseFidelity.toFixed(2)} (working: ${workingFidelity.toFixed(3)})`}
              leftHint="0.80"
              rightHint="1.00"
            />

            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((links) => {
                const endF = chainSwapFidelity(workingFidelity, links);
                return (
                  <ProgressBar
                    key={links}
                    label={`${links} ${links === 1 ? 'link' : 'links'} (p^${links} = ${Math.pow(workingP, links).toFixed(2)})`}
                    value={endF * 100}
                    valueText={`End F = ${endF.toFixed(3)}`}
                    color={endF > 0.75 ? '#3DDC84' : endF > 0.55 ? '#FFD23F' : '#FF5C7A'}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button variant="warning" size="sm" onClick={handlePurify} disabled={workingFidelity >= 0.999}>
                Purify (2 noisy pairs → 1 better pair)
              </Button>
              <span className="font-mono text-xs font-bold text-[#55507A]">
                Success chance: {Math.round(purifyMetrics.successProb * 100)}% → next F: {purifyMetrics.newFidelity.toFixed(3)}
              </span>
            </div>

            {purifyLog && (
              <p role="status" aria-live="polite" className="text-sm font-bold text-[#1E1B3A] m-0">
                {purifyLog}
              </p>
            )}
          </div>
        </Card>

        {/* BEAT 5: WHERE THIS GOES */}
        <Card tone="surface" className="p-5 sm:p-8 space-y-4">
          <Badge color="#14C9A0">Beat 5 · Where This Goes</Badge>
          <h3 className="font-display text-2xl font-bold text-[#1E1B3A]">
            The road to a quantum internet
          </h3>
          <p className="text-base font-bold text-[#1E1B3A] m-0">
            Putting entanglement swapping and purification together unlocks long-distance <strong>quantum key distribution (QKD)</strong>, linking distant quantum computers into larger machines, and a global <strong>quantum internet</strong>.
          </p>
          <p className="text-base font-bold text-[#55507A] m-0">
            What&apos;s still hard: building long-lived <strong>quantum memories</strong> that can hold qubits while links retry, and <strong>low-error gate operations</strong>. <strong>Practical repeater networks are not here yet.</strong>
          </p>
        </Card>

        {/* COURSE COMPLETE SCREEN */}
        <Card tone="warm" shadow="lg" className="p-6 sm:p-10 text-center space-y-6">
          <div className="flex items-center justify-center gap-6">
            <Alice expression="happy" facing="right" size={104} />
            <Bob expression="happy" facing="left" size={104} />
          </div>

          <div className="space-y-2">
            <div className="flex justify-center">
              <Badge color="#3DDC84">Course Complete!</Badge>
            </div>
            <h3 className="font-display text-3xl sm:text-4xl font-bold text-[#1E1B3A]">
              You know how qubits travel without copying
            </h3>
            <p className="text-base sm:text-lg font-bold text-[#55507A] max-w-lg mx-auto">
              From superposition and phase to Bell pairs, classical bits, and entanglement swapping—you ran the whole stack from scratch.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FFD23F] border-[3px] border-[#1E1B3A] shadow-[4px_4px_0px_#1E1B3A] font-display text-xl font-bold text-[#1E1B3A]">
            <StarIcon filled className="w-6 h-6" />
            <span>
              {earnedStars} / {totalCheckpoints} Checkpoint Stars Earned
            </span>
          </div>

          <div className="max-w-xl mx-auto">
            <SpeechBubble speaker="Alice" tail="top">
              &ldquo;Want to replay from the mystery postcard or try different states in the lab?&rdquo;
            </SpeechBubble>
          </div>

          <div>
            <Button variant="primary" size="lg" onClick={onStartOver}>
              <ResetIcon className="w-5 h-5" />
              Start over
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
