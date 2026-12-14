import { useMemo, useRef, useState } from 'react';
import { Alice } from '../components/characters/Alice';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ArrowRightIcon, ResetIcon, StarIcon } from '../components/ui/Icons';
import { SpeechBubble } from '../components/ui/SpeechBubble';
import { blochToAmplitudes, type BlochAngles } from '../lib/quantum/bloch';
import {
  applyBobCorrection,
  applyCNOT3Q,
  applyH3Q,
  applyX3Q,
  applyZ3Q,
  createMessageBellState,
  createZeroState3Q,
  inspectQubit3Q,
  measureQubit3Q,
  stateFidelity,
  type StateVector3Q,
} from '../lib/quantum/engine3Q';
import { CHECKPOINT_IDS, useProgressStore } from '../store/progress';
import type { SectionId } from './curriculum';

interface Ch04ProtocolProps {
  onAdvance: (targetId: SectionId, origin?: { x: number; y: number }) => void;
  ctaLabel?: string;
}

const MESSAGE_PRESETS: Array<{ label: string; angles: BlochAngles }> = [
  { label: 'Tilted 70/30', angles: { thetaDeg: 66, phiDeg: 40 } },
  { label: 'Even mix (0°)', angles: { thetaDeg: 90, phiDeg: 0 } },
  { label: 'Flipped mix (180°)', angles: { thetaDeg: 90, phiDeg: 180 } },
];

type GateTab = 'H' | 'X' | 'Z' | 'CNOT';

const BOB_TABLE_ROWS: Array<{
  bits: '00' | '01' | '10' | '11';
  mBit: 0 | 1;
  aBit: 0 | 1;
  fixLabel: string;
  why: string;
}> = [
  { bits: '00', mBit: 0, aBit: 0, fixLabel: 'None (do nothing)', why: 'Bob already holds the exact state.' },
  { bits: '01', mBit: 0, aBit: 1, fixLabel: 'Apply X', why: '0 and 1 swapped—X flips them back.' },
  { bits: '10', mBit: 1, aBit: 0, fixLabel: 'Apply Z', why: 'Phase flipped by 180°—Z flips phase back.' },
  { bits: '11', mBit: 1, aBit: 1, fixLabel: 'Apply X, then Z', why: 'Both swapped and phase-flipped—undo both.' },
];

export function Ch04Protocol({
  onAdvance,
  ctaLabel = 'Continue to Chapter 05',
}: Ch04ProtocolProps) {
  const ctaRef = useRef<HTMLButtonElement>(null);

  const stars = useProgressStore((s) => s.stars);
  const earnStar = useProgressStore((s) => s.earnStar);
  const completeSection = useProgressStore((s) => s.completeSection);

  const starPredictHH = Boolean(stars[CHECKPOINT_IDS.CH04_PREDICT_HH]);
  const starBobsFix = Boolean(stars[CHECKPOINT_IDS.CH04_BOBS_FIX]);

  // Beat 1: Meet the 3 qubits
  const [presetIdx, setPresetIdx] = useState(0);
  const activePreset = MESSAGE_PRESETS[presetIdx];
  const presetAmps = useMemo(() => blochToAmplitudes(activePreset.angles), [activePreset.angles]);
  const beat1State = useMemo(
    () => createMessageBellState(presetAmps.alpha, presetAmps.beta),
    [presetAmps.alpha, presetAmps.beta],
  );
  const beat1M = useMemo(() => inspectQubit3Q(beat1State, 0), [beat1State]);

  // Beat 2: Gate toolbox (powered by engine3Q)
  const [activeGate, setActiveGate] = useState<GateTab>('H');
  // H demo state (counts H applications on |0>)
  const [hStepCount, setHStepCount] = useState(0);
  const [hDemoState, setHDemoState] = useState<StateVector3Q>(() => createZeroState3Q());
  const [coinTwiceResult, setCoinTwiceResult] = useState<string | null>(null);
  const [hhPrediction, setHhPrediction] = useState<'random' | 'zero' | 'one' | null>(null);
  // X demo state
  const [xDemoState, setXDemoState] = useState<StateVector3Q>(() => createZeroState3Q());
  // Z demo state (starts in |+> = H|0>)
  const [zDemoState, setZDemoState] = useState<StateVector3Q>(() => applyH3Q(createZeroState3Q(), 0));
  // CNOT demo state (Qubit 0 = control, Qubit 1 = target)
  const [cnotControl, setCnotControl] = useState<0 | 1>(1);
  const [cnotDemoState, setCnotDemoState] = useState<StateVector3Q>(() => applyX3Q(createZeroState3Q(), 0));

  const hDemoView = useMemo(() => inspectQubit3Q(hDemoState, 0), [hDemoState]);
  const xDemoView = useMemo(() => inspectQubit3Q(xDemoState, 0), [xDemoState]);
  const zDemoView = useMemo(() => inspectQubit3Q(zDemoState, 0), [zDemoState]);
  const cnotCtrlView = useMemo(() => inspectQubit3Q(cnotDemoState, 0), [cnotDemoState]);
  const cnotTgtView = useMemo(() => inspectQubit3Q(cnotDemoState, 1), [cnotDemoState]);

  // Beat 3: Alice's move walkthrough (0 = ready, 1 = CNOT done, 2 = H done, 3 = measured)
  const [aliceStep, setAliceStep] = useState<0 | 1 | 2 | 3>(0);
  const [walkState, setWalkState] = useState<StateVector3Q>(() =>
    createMessageBellState(presetAmps.alpha, presetAmps.beta),
  );
  const [aliceBits, setAliceBits] = useState<{ m: 0 | 1; a: 0 | 1 } | null>(null);

  const walkMView = useMemo(() => inspectQubit3Q(walkState, 0), [walkState]);
  const walkAView = useMemo(() => inspectQubit3Q(walkState, 1), [walkState]);
  const walkBView = useMemo(() => inspectQubit3Q(walkState, 2), [walkState]);

  // Beat 4: Bob's fix table + checkpoint quiz (2 pairs: '01' and '11')
  const [selectedTableRow, setSelectedTableRow] = useState<number>(0);
  const [quizAnswers, setQuizAnswers] = useState<{ q1: string | null; q2: string | null }>({
    q1: null,
    q2: null,
  });

  const handleSelectPrediction = (choice: 'random' | 'zero' | 'one') => {
    setHhPrediction(choice);
    if (choice === 'zero') {
      earnStar(CHECKPOINT_IDS.CH04_PREDICT_HH);
    }
  };

  const handleResetWalkthrough = (idx = presetIdx) => {
    const amps = blochToAmplitudes(MESSAGE_PRESETS[idx].angles);
    setWalkState(createMessageBellState(amps.alpha, amps.beta));
    setAliceStep(0);
    setAliceBits(null);
  };

  const handleWalkCnot = () => {
    if (aliceStep !== 0) return;
    setWalkState((s) => applyCNOT3Q(s, 0, 1));
    setAliceStep(1);
  };

  const handleWalkH = () => {
    if (aliceStep !== 1) return;
    setWalkState((s) => applyH3Q(s, 0));
    setAliceStep(2);
  };

  const handleWalkMeasure = () => {
    if (aliceStep !== 2) return;
    const mRes = measureQubit3Q(walkState, 0);
    const aRes = measureQubit3Q(mRes.nextState, 1);
    setWalkState(aRes.nextState);
    setAliceBits({ m: mRes.outcome, a: aRes.outcome });
    setAliceStep(3);
  };

  const activeTableRow = BOB_TABLE_ROWS[selectedTableRow];
  const tableDemoFidelity = useMemo(() => {
    // Run engine3Q deterministically on the selected (mBit, aBit) branch
    let s = createMessageBellState(presetAmps.alpha, presetAmps.beta);
    s = applyCNOT3Q(s, 0, 1);
    s = applyH3Q(s, 0);
    const mCollapsed = measureQubit3Q(s, 0, () => (activeTableRow.mBit === 0 ? 0.1 : 0.9)).nextState;
    const aCollapsed = measureQubit3Q(mCollapsed, 1, () => (activeTableRow.aBit === 0 ? 0.1 : 0.9)).nextState;
    const fixed = applyBobCorrection(aCollapsed, activeTableRow.mBit, activeTableRow.aBit);
    const bob = inspectQubit3Q(fixed, 2);
    return Math.round(stateFidelity(presetAmps.alpha, presetAmps.beta, bob.alpha, bob.beta) * 100);
  }, [activeTableRow.aBit, activeTableRow.mBit, presetAmps.alpha, presetAmps.beta]);

  const handleQuizAnswer = (question: 'q1' | 'q2', choice: string) => {
    const next = { ...quizAnswers, [question]: choice };
    setQuizAnswers(next);
    if (next.q1 === 'X' && next.q2 === 'XZ') {
      earnStar(CHECKPOINT_IDS.CH04_BOBS_FIX);
    }
  };

  const handleContinue = () => {
    completeSection('ch04');
    const rect = ctaRef.current?.getBoundingClientRect();
    onAdvance(
      'ch05',
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined,
    );
  };

  return (
    <section
      id="section-ch04"
      aria-label="Chapter 04: The Protocol"
      className="relative border-t-[4px] border-[#1E1B3A] bg-[#FFE8EE] py-20 sm:py-28 px-4"
    >
      <div className="max-w-4xl mx-auto space-y-12 sm:space-y-16">
        {/* HEADER */}
        <header className="text-center space-y-4">
          <div className="flex justify-center">
            <Badge color="#FF5C7A">Chapter 04 · The Protocol</Badge>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#1E1B3A]">
            The recipe for teleporting a qubit
          </h2>
          <p className="text-base sm:text-lg font-bold text-[#55507A] max-w-xl mx-auto">
            Three qubits, four simple gates, and two ordinary bits. Here is how Alice moves a quantum state to Bob without ever shipping or copying it.
          </p>
        </header>

        {/* BEAT 1: MEET THE THREE QUBITS */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FF5C7A">Beat 1 · Meet the Three Qubits</Badge>
            <div className="flex flex-wrap gap-1.5">
              {MESSAGE_PRESETS.map((preset, idx) => (
                <Button
                  key={preset.label}
                  variant={presetIdx === idx ? 'warning' : 'paper'}
                  size="sm"
                  onClick={() => {
                    setPresetIdx(idx);
                    handleResetWalkthrough(idx);
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          <p className="text-base font-bold text-[#55507A] mb-6">
            Alice starts with <strong>two</strong> qubits: her unknown message <span className="font-mono text-[#1E1B3A]">M</span> and her half of a shared Bell pair <span className="font-mono text-[#1E1B3A]">A</span>. Bob holds the matching half <span className="font-mono text-[#1E1B3A]">B</span>.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A]">
              <div className="flex items-center justify-between mb-2">
                <Badge color="#FF5C7A">Qubit M</Badge>
                <span className="font-mono text-xs font-bold text-[#55507A]">With Alice</span>
              </div>
              <p className="font-display font-bold text-lg text-[#1E1B3A] mb-1">
                The Message
              </p>
              <p className="font-mono text-xs font-bold text-[#55507A] m-0">
                P(0)={Math.round(beat1M.p0 * 100)}% · phase {Math.round(beat1M.blochAngles.phiDeg)}°
              </p>
            </div>

            <div className="p-4 rounded-[18px] bg-[#F2EDFF] border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A]">
              <div className="flex items-center justify-between mb-2">
                <Badge color="#7B5CFF" textColor="#FFFFFF">Qubit A</Badge>
                <span className="font-mono text-xs font-bold text-[#55507A]">With Alice</span>
              </div>
              <p className="font-display font-bold text-lg text-[#1E1B3A] mb-1">
                Bell Half A
              </p>
              <p className="font-mono text-xs font-bold text-[#55507A] m-0">
                Entangled with B (50/50 alone)
              </p>
            </div>

            <div className="p-4 rounded-[18px] bg-[#E6FBF5] border-[3px] border-[#1E1B3A] shadow-[3px_3px_0px_#1E1B3A]">
              <div className="flex items-center justify-between mb-2">
                <Badge color="#14C9A0">Qubit B</Badge>
                <span className="font-mono text-xs font-bold text-[#55507A]">With Bob</span>
              </div>
              <p className="font-display font-bold text-lg text-[#1E1B3A] mb-1">
                Bell Half B
              </p>
              <p className="font-mono text-xs font-bold text-[#55507A] m-0">
                Entangled with A (50/50 alone)
              </p>
            </div>
          </div>
        </Card>

        {/* BEAT 2: GATE TOOLBOX (H, X, Z, CNOT) + CHECKPOINT (A) */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FFD23F">Beat 2 · Gate Toolbox</Badge>
            <Badge color={starPredictHH ? '#3DDC84' : '#FFF1D6'}>
              <StarIcon filled={starPredictHH} className="w-4 h-4" />
              {starPredictHH ? 'Checkpoint Done!' : 'Goal: Predict H twice on |0>'}
            </Badge>
          </div>

          <p className="text-base font-bold text-[#55507A] mb-5">
            Gates are moves that reshape qubits without peeking at them. Test all four tools used in the protocol.
          </p>

          <div className="flex flex-wrap gap-2.5 mb-5" role="tablist" aria-label="Quantum gates">
            {(['H', 'X', 'Z', 'CNOT'] as const).map((g) => (
              <Button
                key={g}
                role="tab"
                aria-selected={activeGate === g}
                variant={activeGate === g ? 'sky' : 'paper'}
                size="sm"
                onClick={() => setActiveGate(g)}
              >
                {g} Gate
              </Button>
            ))}
          </div>

          {activeGate === 'H' && (
            <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#1E1B3A] m-0">
                    H (Hadamard): Mix—and un-mix!
                  </h3>
                  <p className="text-sm font-bold text-[#55507A] m-0">
                    Turns <span className="font-mono">|0&gt;</span> into a 50/50 mix. Apply it <strong>twice</strong> and it always snaps back to <span className="font-mono">|0&gt;</span>!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHDemoState(createZeroState3Q());
                    setHStepCount(0);
                    setCoinTwiceResult(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2 py-1"
                >
                  <ResetIcon className="w-3.5 h-3.5" />
                  Reset |0&gt;
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-[14px] bg-[#FFFFFF] border-[2.5px] border-[#1E1B3A] space-y-3">
                  <span className="font-mono text-xs font-bold text-[#55507A] block">
                    QUBIT AFTER {hStepCount}× H
                  </span>
                  <p className="font-mono text-lg font-bold text-[#1E1B3A] m-0">
                    P(0) = {Math.round(hDemoView.p0 * 100)}% · P(1) = {Math.round(hDemoView.p1 * 100)}%
                  </p>
                  <Button
                    variant="sky"
                    size="sm"
                    onClick={() => {
                      setHDemoState((s) => applyH3Q(s, 0));
                      setHStepCount((c) => c + 1);
                    }}
                  >
                    {hStepCount % 2 === 0 ? 'Apply H' : 'Apply H again'}
                  </Button>
                </div>

                <div className="p-4 rounded-[14px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A] space-y-3">
                  <span className="font-mono text-xs font-bold text-[#55507A] block">
                    CLASSICAL COIN FLIPPED TWICE
                  </span>
                  <p className="font-mono text-lg font-bold text-[#1E1B3A] m-0">
                    {coinTwiceResult ?? 'Still 50/50 random!'}
                  </p>
                  <Button
                    variant="orange"
                    size="sm"
                    onClick={() =>
                      setCoinTwiceResult(
                        Math.random() < 0.5 ? 'Heads (random!)' : 'Tails (random!)',
                      )
                    }
                  >
                    Flip coin twice
                  </Button>
                </div>
              </div>

              <p className="text-sm font-bold text-[#1E1B3A] m-0">
                A coin flipped twice is still random, but a <span className="font-mono">|0&gt;</span> qubit put through <span className="font-mono">H</span> twice always comes back to <span className="font-mono">0</span>. So superposition is not a hidden coin flip!
              </p>
            </div>
          )}

          {activeGate === 'X' && (
            <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] space-y-3">
              <h3 className="font-display text-xl font-bold text-[#1E1B3A] m-0">
                X (Bit Flip): Swaps |0&gt; and |1&gt;
              </h3>
              <p className="text-sm font-bold text-[#55507A] m-0">
                Like a classical NOT gate—flips North pole ↔ South pole.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <span className="font-mono text-base font-bold px-3 py-1.5 rounded-[12px] bg-[#FFFFFF] border-[2.5px] border-[#1E1B3A]">
                  Current: {Math.round(xDemoView.p0 * 100)}% |0&gt; · {Math.round(xDemoView.p1 * 100)}% |1&gt;
                </span>
                <Button variant="warning" size="sm" onClick={() => setXDemoState((s) => applyX3Q(s, 0))}>
                  Apply X
                </Button>
              </div>
            </div>
          )}

          {activeGate === 'Z' && (
            <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] space-y-3">
              <h3 className="font-display text-xl font-bold text-[#1E1B3A] m-0">
                Z (Phase Flip): Spins the equator by 180°
              </h3>
              <p className="text-sm font-bold text-[#55507A] m-0">
                Leaves <span className="font-mono">|0&gt;</span> alone and flips <span className="font-mono">|1&gt;</span>&apos;s phase by 180°. Here we start in a 50/50 mix:
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <span className="font-mono text-base font-bold px-3 py-1.5 rounded-[12px] bg-[#FFFFFF] border-[2.5px] border-[#1E1B3A]">
                  50/50 mix · Phase: {Math.round(zDemoView.blochAngles.phiDeg)}°
                </span>
                <Button variant="alice" size="sm" onClick={() => setZDemoState((s) => applyZ3Q(s, 0))}>
                  Apply Z
                </Button>
              </div>
            </div>
          )}

          {activeGate === 'CNOT' && (
            <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] space-y-3">
              <h3 className="font-display text-xl font-bold text-[#1E1B3A] m-0">
                CNOT (Controlled-NOT): Conditional bit flip
              </h3>
              <p className="text-sm font-bold text-[#55507A] m-0">
                If the <strong>Control</strong> qubit is <span className="font-mono">|1&gt;</span>, it flips the <strong>Target</strong> qubit. If Control is <span className="font-mono">|0&gt;</span>, Target stays put.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  variant="paper"
                  size="sm"
                  onClick={() => {
                    const nextCtrl: 0 | 1 = cnotControl === 1 ? 0 : 1;
                    setCnotControl(nextCtrl);
                    const base = createZeroState3Q();
                    setCnotDemoState(nextCtrl === 1 ? applyX3Q(base, 0) : base);
                  }}
                >
                  Toggle Control (currently |{cnotControl}&gt;)
                </Button>
                <Button variant="bob" size="sm" onClick={() => setCnotDemoState((s) => applyCNOT3Q(s, 0, 1))}>
                  Apply CNOT
                </Button>
                <span className="font-mono text-sm font-bold px-3 py-1.5 rounded-[12px] bg-[#FFFFFF] border-[2.5px] border-[#1E1B3A]">
                  Control: |{Math.round(cnotCtrlView.p1)}&gt; → Target: |{Math.round(cnotTgtView.p1)}&gt;
                </span>
              </div>
            </div>
          )}

          {/* Checkpoint (a): Predict H applied twice */}
          <div className="mt-5 p-4 rounded-[16px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A] space-y-3">
            <div className="flex items-center gap-2">
              <StarIcon filled={starPredictHH} className="w-5 h-5 shrink-0" />
              <span className="font-display font-bold text-base text-[#1E1B3A]">
                Checkpoint A: If you start with |0&gt; and apply H twice, what do you get?
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={hhPrediction === 'random' ? 'alice' : 'paper'}
                size="sm"
                onClick={() => handleSelectPrediction('random')}
              >
                Random 50/50
              </Button>
              <Button
                variant={hhPrediction === 'zero' ? 'bob' : 'paper'}
                size="sm"
                onClick={() => handleSelectPrediction('zero')}
              >
                Always |0&gt;
              </Button>
              <Button
                variant={hhPrediction === 'one' ? 'orange' : 'paper'}
                size="sm"
                onClick={() => handleSelectPrediction('one')}
              >
                Always |1&gt;
              </Button>
            </div>
            {hhPrediction && (
              <p role="status" aria-live="polite" className="text-sm font-bold text-[#1E1B3A] m-0">
                {hhPrediction === 'zero'
                  ? 'Spot on! H undoes itself—the amplitudes interfere back to 100% |0>.'
                  : 'Not quite—try clicking "Apply H" twice in the H Gate tab above to see what happens!'}
              </p>
            )}
          </div>
        </Card>

        {/* BEAT 3: ALICE'S MOVE */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FF5C7A">Beat 3 · Alice&apos;s Move</Badge>
            <button
              type="button"
              onClick={() => handleResetWalkthrough(presetIdx)}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
            >
              <ResetIcon className="w-3.5 h-3.5" />
              Reset run
            </button>
          </div>

          <p className="text-base font-bold text-[#55507A] mb-5">
            Step through Alice&apos;s three moves on <span className="font-mono text-[#1E1B3A]">({activePreset.label})</span>: <strong>CNOT (M → A)</strong>, <strong>H (M)</strong>, then <strong>Measure M &amp; A</strong>.
          </p>

          <div className="flex flex-wrap gap-2.5 mb-5">
            <Button variant="warning" size="sm" disabled={aliceStep !== 0} onClick={handleWalkCnot}>
              1. CNOT (M → A) {aliceStep > 0 ? '✓' : ''}
            </Button>
            <Button variant="sky" size="sm" disabled={aliceStep !== 1} onClick={handleWalkH}>
              2. H on M {aliceStep > 1 ? '✓' : ''}
            </Button>
            <Button variant="alice" size="sm" disabled={aliceStep !== 2} onClick={handleWalkMeasure}>
              3. Measure M &amp; A {aliceStep > 2 ? '✓' : ''}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="p-4 rounded-[16px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A]">
              <span className="font-mono text-xs font-bold text-[#FF5C7A] block mb-1">
                ALICE · QUBIT M
              </span>
              <p className="font-mono text-sm font-bold text-[#1E1B3A] m-0">
                {aliceStep === 3 && aliceBits
                  ? `Collapsed to bit ${aliceBits.m} (original mix gone!)`
                  : walkMView.isPure
                    ? `P(0)=${Math.round(walkMView.p0 * 100)}%, phase ${Math.round(walkMView.blochAngles.phiDeg)}°`
                    : 'Entangled with A & B'}
              </p>
            </div>

            <div className="p-4 rounded-[16px] bg-[#F2EDFF] border-[2.5px] border-[#1E1B3A]">
              <span className="font-mono text-xs font-bold text-[#7B5CFF] block mb-1">
                ALICE · QUBIT A
              </span>
              <p className="font-mono text-sm font-bold text-[#1E1B3A] m-0">
                {aliceStep === 3 && aliceBits
                  ? `Collapsed to bit ${aliceBits.a}`
                  : `50/50 (entangled, purity ${walkAView.purity.toFixed(2)})`}
              </p>
            </div>

            <div className="p-4 rounded-[16px] bg-[#E6FBF5] border-[2.5px] border-[#1E1B3A]">
              <span className="font-mono text-xs font-bold text-[#14C9A0] block mb-1">
                BOB · QUBIT B
              </span>
              <p className="font-mono text-sm font-bold text-[#1E1B3A] m-0">
                {aliceStep === 3 && aliceBits
                  ? `Pure! P(0)=${Math.round(walkBView.p0 * 100)}%, phase ${Math.round(walkBView.blochAngles.phiDeg)}°`
                  : '50/50 (looks random so far)'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-[14px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A]">
            <p className="text-sm font-bold text-[#1E1B3A] m-0">
              {aliceStep === 3 && aliceBits
                ? `Alice got bits "${aliceBits.m}${aliceBits.a}". Her original quantum state on M was destroyed by the measurement—so no-cloning is completely safe!`
                : 'Watch Qubit M: once Alice measures, her original state is gone, leaving behind only two classical bits.'}
            </p>
          </div>
        </Card>

        {/* BEAT 4: BOB'S FIX TABLE + CHECKPOINT (B) */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#14C9A0">Beat 4 · Bob&apos;s Fix</Badge>
            <Badge color={starBobsFix ? '#3DDC84' : '#FFF1D6'}>
              <StarIcon filled={starBobsFix} className="w-4 h-4" />
              {starBobsFix ? 'Checkpoint Done!' : 'Goal: Pick 2 right fixes'}
            </Badge>
          </div>

          <p className="text-base font-bold text-[#55507A] mb-5">
            Alice sends her two classical bits (<span className="font-mono text-[#1E1B3A]">bit 1</span> from M, <span className="font-mono text-[#1E1B3A]">bit 2</span> from A). Tap any row to test Bob&apos;s fix in the simulator.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            {BOB_TABLE_ROWS.map((row, idx) => {
              const selected = selectedTableRow === idx;
              return (
                <button
                  key={row.bits}
                  type="button"
                  onClick={() => setSelectedTableRow(idx)}
                  className={[
                    'text-left p-4 rounded-[16px] border-[3px] border-[#1E1B3A] cursor-pointer transition-transform',
                    selected
                      ? 'bg-[#E3FAEE] shadow-[5px_5px_0px_#1E1B3A] -translate-y-0.5'
                      : 'bg-[#FFF8EC] shadow-[3px_3px_0px_#1E1B3A]',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-base font-bold px-2.5 py-0.5 rounded-full bg-[#FFFFFF] border-[2px] border-[#1E1B3A]">
                      Bits: {row.bits}
                    </span>
                    <span className="font-display font-bold text-base text-[#1E1B3A]">
                      {row.fixLabel}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#55507A] m-0">{row.why}</p>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-[14px] bg-[#E6FBF5] border-[2.5px] border-[#1E1B3A] font-mono text-xs sm:text-sm font-bold text-[#1E1B3A] mb-5">
            Simulated outcome {activeTableRow.bits} + {activeTableRow.fixLabel} → Match with original: {tableDemoFidelity}%
          </div>

          {/* Checkpoint (b): Two quick bit-pair picks */}
          <div className="p-4 rounded-[16px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A] space-y-4">
            <div className="flex items-center gap-2">
              <StarIcon filled={starBobsFix} className="w-5 h-5 shrink-0" />
              <span className="font-display font-bold text-base text-[#1E1B3A]">
                Checkpoint B: Pick the right fix for both bit pairs
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <p className="font-mono text-xs sm:text-sm font-bold text-[#1E1B3A] mb-1.5">
                  1) Alice sends bits <strong>01</strong> (bit 1 = 0, bit 2 = 1):
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'none', label: 'None' },
                    { id: 'X', label: 'Apply X' },
                    { id: 'Z', label: 'Apply Z' },
                    { id: 'XZ', label: 'Apply X then Z' },
                  ].map((opt) => (
                    <Button
                      key={opt.id}
                      size="sm"
                      variant={
                        quizAnswers.q1 === opt.id
                          ? opt.id === 'X'
                            ? 'bob'
                            : 'alice'
                          : 'paper'
                      }
                      onClick={() => handleQuizAnswer('q1', opt.id)}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-mono text-xs sm:text-sm font-bold text-[#1E1B3A] mb-1.5">
                  2) Alice sends bits <strong>11</strong> (bit 1 = 1, bit 2 = 1):
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'none', label: 'None' },
                    { id: 'X', label: 'Apply X' },
                    { id: 'Z', label: 'Apply Z' },
                    { id: 'XZ', label: 'Apply X then Z' },
                  ].map((opt) => (
                    <Button
                      key={opt.id}
                      size="sm"
                      variant={
                        quizAnswers.q2 === opt.id
                          ? opt.id === 'XZ'
                            ? 'bob'
                            : 'alice'
                          : 'paper'
                      }
                      onClick={() => handleQuizAnswer('q2', opt.id)}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            {starBobsFix && (
              <p className="text-sm font-bold text-[#1E1B3A] m-0">
                Nailed both! Now you know every move of the teleportation recipe.
              </p>
            )}
          </div>
        </Card>

        {/* CHAPTER 04 SUMMARY + CTA */}
        <Card tone="warm" shadow="lg" className="p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row items-center gap-5 mb-6">
            <Alice expression="happy" size={100} className="shrink-0" />
            <SpeechBubble speaker="Alice" tail="left" className="flex-1">
              &ldquo;My original state vanishes when I measure, and Bob only rebuilds it after my two ordinary bits arrive. Ready to run the full lab yourself?&rdquo;
            </SpeechBubble>
          </div>

          {(!starPredictHH || !starBobsFix) && (
            <p className="font-mono text-xs sm:text-sm font-bold text-[#55507A] bg-[#FFFFFF] border-[2px] border-[#1E1B3A] rounded-[12px] px-3.5 py-2.5 mb-5">
              Optional nudge: you still have {Number(!starPredictHH) + Number(!starBobsFix)} checkpoint star(s) left in Chapter 04—grab them anytime, or head into the lab!
            </p>
          )}

          <div className="flex justify-end">
            <Button ref={ctaRef} variant="bob" size="lg" onClick={handleContinue}>
              {ctaLabel}
              <ArrowRightIcon className="w-5 h-5" />
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
