import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Alice } from '../components/characters/Alice';
import { Bob } from '../components/characters/Bob';
import { BlochSphereView } from '../components/quantum/BlochSphereView';
import { MeasurementHistogram } from '../components/quantum/MeasurementHistogram';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ArrowRightIcon, ResetIcon, StarIcon } from '../components/ui/Icons';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Slider } from '../components/ui/Slider';
import { SpeechBubble } from '../components/ui/SpeechBubble';
import { blochToAmplitudes, type BlochAngles } from '../lib/quantum/bloch';
import {
  applyCNOT3Q,
  applyH3Q,
  applyX3Q,
  applyZ3Q,
  createMessageBellState,
  createMessageUncorrelatedState,
  describeRequiredFix,
  inspectQubit3Q,
  measureQubit3Q,
  measureUndoRecipePass,
  runTeleportationRun,
  stateFidelity,
  type StateVector3Q,
} from '../lib/quantum/engine3Q';
import { useReducedMotion } from '../lib/useReducedMotion';
import { CHECKPOINT_IDS, useProgressStore } from '../store/progress';
import type { SectionId } from './curriculum';

interface Ch05LabProps {
  onAdvance: (targetId: SectionId, origin?: { x: number; y: number }) => void;
  ctaLabel?: string;
}

type LabStep =
  | 'choose'
  | 'shared'
  | 'cnot'
  | 'hadamard'
  | 'measured'
  | 'sending'
  | 'arrived'
  | 'checked';

const SECRET_PRESETS: Array<{ label: string; angles: BlochAngles }> = [
  { label: 'Tilted 75/25', angles: { thetaDeg: 60, phiDeg: 45 } },
  { label: 'Even mix (0°)', angles: { thetaDeg: 90, phiDeg: 0 } },
  { label: 'Flipped mix (180°)', angles: { thetaDeg: 90, phiDeg: 180 } },
  { label: 'Mostly |0⟩ (90/10)', angles: { thetaDeg: 37, phiDeg: 220 } },
];

export function Ch05Lab({
  onAdvance,
  ctaLabel = 'Continue to Chapter 06',
}: Ch05LabProps) {
  const reducedMotion = useReducedMotion();
  const ctaRef = useRef<HTMLButtonElement>(null);
  const envelopeTimerRef = useRef<number | null>(null);

  const stars = useProgressStore((s) => s.stars);
  const earnStar = useProgressStore((s) => s.earnStar);
  const completeSection = useProgressStore((s) => s.completeSection);

  const starTeleportSuccess = Boolean(stars[CHECKPOINT_IDS.CH05_TELEPORT_SUCCESS]);
  const starSkipBits = Boolean(stars[CHECKPOINT_IDS.CH05_SKIP_BITS]);

  // 1. User-chosen secret state on Bloch sphere
  const [secretAngles, setSecretAngles] = useState<BlochAngles>({ thetaDeg: 60, phiDeg: 45 });
  const secretAmps = useMemo(() => blochToAmplitudes(secretAngles), [secretAngles]);

  // 2. Step-by-step live 3-qubit simulator state
  const [step, setStep] = useState<LabStep>('choose');
  const [simState, setSimState] = useState<StateVector3Q>(() =>
    createMessageUncorrelatedState(secretAmps.alpha, secretAmps.beta),
  );
  const [classicalBits, setClassicalBits] = useState<{ bit1: 0 | 1; bit2: 0 | 1 } | null>(null);
  const [bobFixesApplied, setBobFixesApplied] = useState<Array<'X' | 'Z'>>([]);
  const [preFixBobState, setPreFixBobState] = useState<StateVector3Q | null>(null);
  const [checkedFidelity, setCheckedFidelity] = useState<number | null>(null);

  // 4. Skip-the-classical-bits 200-run experiment
  const [skipBitsEnabled, setSkipBitsEnabled] = useState(true);
  const [skipExperiment, setSkipExperiment] = useState<{
    zeros: number;
    ones: number;
    skipped: boolean;
  } | null>(null);

  // 5. Undo-the-recipe 100-run fidelity check
  const [undoWithFixes, setUndoWithFixes] = useState<number | null>(null);
  const [undoSkippedBits, setUndoSkippedBits] = useState<number | null>(null);

  useEffect(() => {
    return () => {
      if (envelopeTimerRef.current !== null) {
        window.clearTimeout(envelopeTimerRef.current);
      }
    };
  }, []);

  // Keep initial 'choose' state synced with Bloch sphere changes
  const handleChangeSecret = (next: BlochAngles) => {
    setSecretAngles(next);
    if (step === 'choose') {
      const amps = blochToAmplitudes(next);
      setSimState(createMessageUncorrelatedState(amps.alpha, amps.beta));
    }
  };

  const resetLab = (angles = secretAngles) => {
    if (envelopeTimerRef.current !== null) {
      window.clearTimeout(envelopeTimerRef.current);
      envelopeTimerRef.current = null;
    }
    const amps = blochToAmplitudes(angles);
    setStep('choose');
    setSimState(createMessageUncorrelatedState(amps.alpha, amps.beta));
    setClassicalBits(null);
    setBobFixesApplied([]);
    setPreFixBobState(null);
    setCheckedFidelity(null);
  };

  const handleSharePair = () => {
    setSimState(createMessageBellState(secretAmps.alpha, secretAmps.beta));
    setStep('shared');
  };

  const handleStepCnot = () => {
    setSimState((s) => applyCNOT3Q(s, 0, 1));
    setStep('cnot');
  };

  const handleStepH = () => {
    setSimState((s) => applyH3Q(s, 0));
    setStep('hadamard');
  };

  const handleAliceMeasures = () => {
    const mRes = measureQubit3Q(simState, 0);
    const aRes = measureQubit3Q(mRes.nextState, 1);
    setSimState(aRes.nextState);
    setPreFixBobState(aRes.nextState);
    setClassicalBits({ bit1: mRes.outcome, bit2: aRes.outcome });
    setBobFixesApplied([]);
    setStep('measured');
  };

  const handleSendBits = () => {
    if (envelopeTimerRef.current !== null) {
      window.clearTimeout(envelopeTimerRef.current);
    }
    if (reducedMotion) {
      setStep('arrived');
      return;
    }
    setStep('sending');
    envelopeTimerRef.current = window.setTimeout(() => {
      setStep('arrived');
    }, 900);
  };

  const handleBobApplyX = () => {
    if (step !== 'arrived') return;
    setSimState((s) => applyX3Q(s, 2));
    setBobFixesApplied((prev) => [...prev, 'X']);
  };

  const handleBobApplyZ = () => {
    if (step !== 'arrived') return;
    setSimState((s) => applyZ3Q(s, 2));
    setBobFixesApplied((prev) => [...prev, 'Z']);
  };

  const handleResetBobFixes = () => {
    if (!preFixBobState) return;
    setSimState(preFixBobState);
    setBobFixesApplied([]);
    setCheckedFidelity(null);
    setStep('arrived');
  };

  const handleCheckBob = () => {
    const bobView = inspectQubit3Q(simState, 2);
    const fid = stateFidelity(
      secretAmps.alpha,
      secretAmps.beta,
      bobView.alpha,
      bobView.beta,
    );
    const fidPct = Math.round(fid * 100);
    setCheckedFidelity(fidPct);
    setStep('checked');
    if (fidPct >= 99) {
      earnStar(CHECKPOINT_IDS.CH05_TELEPORT_SUCCESS);
    }
  };

  const handleRunSkipBitsExperiment = (skip: boolean) => {
    setSkipBitsEnabled(skip);
    let zeros = 0;
    let ones = 0;
    for (let i = 0; i < 200; i += 1) {
      const res = runTeleportationRun(secretAmps.alpha, secretAmps.beta, {
        applyCorrection: !skip,
      });
      const meas = measureQubit3Q(res.finalState, 2);
      if (meas.outcome === 0) zeros += 1;
      else ones += 1;
    }
    setSkipExperiment({ zeros, ones, skipped: skip });
    if (skip) {
      earnStar(CHECKPOINT_IDS.CH05_SKIP_BITS);
    }
  };

  const handleRunUndoTest = (withFixes: boolean) => {
    let passes = 0;
    for (let i = 0; i < 100; i += 1) {
      const res = runTeleportationRun(secretAmps.alpha, secretAmps.beta, {
        applyCorrection: withFixes,
      });
      if (
        measureUndoRecipePass(
          res.bobView.alpha,
          res.bobView.beta,
          secretAmps.alpha,
          secretAmps.beta,
        )
      ) {
        passes += 1;
      }
    }
    if (withFixes) setUndoWithFixes(passes);
    else setUndoSkippedBits(passes);
  };

  const mView = useMemo(() => inspectQubit3Q(simState, 0), [simState]);
  const aView = useMemo(() => inspectQubit3Q(simState, 1), [simState]);
  const bView = useMemo(() => inspectQubit3Q(simState, 2), [simState]);

  const bitsArrived = step === 'arrived' || step === 'checked';
  const aliceHasMeasured =
    step === 'measured' || step === 'sending' || step === 'arrived' || step === 'checked';

  const secretP0Pct = Math.round(secretAmps.p0 * 100);
  const secretIsFiftyFifty = secretP0Pct >= 40 && secretP0Pct <= 60;

  const handleContinue = () => {
    completeSection('ch05');
    const rect = ctaRef.current?.getBoundingClientRect();
    onAdvance(
      'ch06',
      rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined,
    );
  };

  return (
    <section
      id="section-ch05"
      aria-label="Chapter 05: Teleportation Lab"
      className="relative border-t-[4px] border-[#1E1B3A] bg-[#E3FAF3] py-20 sm:py-28 px-4"
    >
      <div className="max-w-4xl mx-auto space-y-12 sm:space-y-16">
        {/* HEADER */}
        <header className="text-center space-y-4">
          <div className="flex justify-center">
            <Badge color="#14C9A0">Chapter 05 · Teleportation Lab</Badge>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#1E1B3A]">
            Run the full teleportation bench
          </h2>
          <p className="text-base sm:text-lg font-bold text-[#55507A] max-w-xl mx-auto">
            Pick a secret state, walk the protocol one move at a time, and test what happens if you try to skip the classical message.
          </p>
        </header>

        {/* STEP 1: CHOOSE SECRET STATE */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#14C9A0">Step 1 · Pick a Secret State</Badge>
            <span className="font-mono text-xs font-bold text-[#55507A]">
              {step === 'choose' ? 'Editable now' : 'Locked during run (Reset lab to change)'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-6 items-start">
            <BlochSphereView
              angles={secretAngles}
              onChangeAngles={step === 'choose' ? handleChangeSecret : undefined}
              interactive={step === 'choose'}
              heightClass="h-72 sm:h-80"
            />

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {SECRET_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    variant="paper"
                    size="sm"
                    disabled={step !== 'choose'}
                    onClick={() => handleChangeSecret(preset.angles)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>

              <div className="p-4 rounded-[16px] bg-[#FFF8EC] border-[2.5px] border-[#1E1B3A] space-y-3">
                <Slider
                  label="Secret polar angle"
                  value={Math.round(secretAngles.thetaDeg)}
                  min={0}
                  max={180}
                  step={1}
                  onChange={(thetaDeg) =>
                    step === 'choose' &&
                    handleChangeSecret({ thetaDeg, phiDeg: secretAngles.phiDeg })
                  }
                  valueDisplay={`${Math.round(secretAngles.thetaDeg)}°`}
                />
                <Slider
                  label="Secret phase"
                  value={Math.round(secretAngles.phiDeg)}
                  min={0}
                  max={360}
                  step={1}
                  onChange={(phiDeg) =>
                    step === 'choose' &&
                    handleChangeSecret({
                      thetaDeg: secretAngles.thetaDeg,
                      phiDeg: phiDeg === 360 ? 0 : phiDeg,
                    })
                  }
                  valueDisplay={`${Math.round(secretAngles.phiDeg)}°`}
                />
              </div>

              <div className="p-3 rounded-[14px] bg-[#E5F2FF] border-[2.5px] border-[#1E1B3A] font-mono text-xs sm:text-sm font-bold text-[#1E1B3A]">
                Target secret: {Math.round(secretAmps.p0 * 100)}% |0⟩ · {Math.round(secretAmps.p1 * 100)}% |1⟩ · phase {Math.round(secretAngles.phiDeg)}°
              </div>
            </div>
          </div>
        </Card>

        {/* STEP 2 & 3: STEP-BY-STEP PROTOCOL + ENVELOPE */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FF5C7A">Step 2 · Run the Protocol</Badge>
            <div className="flex items-center gap-2">
              <Badge color={starTeleportSuccess ? '#3DDC84' : '#FFF1D6'}>
                <StarIcon filled={starTeleportSuccess} className="w-4 h-4" />
                {starTeleportSuccess ? 'Teleported!' : 'Goal: Teleport 100%'}
              </Badge>
              <button
                type="button"
                onClick={() => resetLab()}
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2.5 py-1.5 rounded-lg border-[2px] border-transparent hover:border-[#1E1B3A]"
              >
                <ResetIcon className="w-3.5 h-3.5" />
                Reset lab
              </button>
            </div>
          </div>

          {/* Action sequence */}
          <div className="flex flex-wrap gap-2.5 mb-5">
            <Button variant="warning" size="sm" disabled={step !== 'choose'} onClick={handleSharePair}>
              1. Share Bell pair {step !== 'choose' ? '✓' : ''}
            </Button>
            <Button variant="sky" size="sm" disabled={step !== 'shared'} onClick={handleStepCnot}>
              2. CNOT (M→A) {['cnot', 'hadamard', 'measured', 'sending', 'arrived', 'checked'].includes(step) ? '✓' : ''}
            </Button>
            <Button variant="orange" size="sm" disabled={step !== 'cnot'} onClick={handleStepH}>
              3. H on M {['hadamard', 'measured', 'sending', 'arrived', 'checked'].includes(step) ? '✓' : ''}
            </Button>
            <Button variant="alice" size="sm" disabled={step !== 'hadamard'} onClick={handleAliceMeasures}>
              4. Alice measures {aliceHasMeasured ? '✓' : ''}
            </Button>
            <Button variant="primary" size="sm" disabled={step !== 'measured'} onClick={handleSendBits}>
              5. Send 2 bits {bitsArrived ? '✓' : ''}
            </Button>
          </div>

          {/* Classical envelope travel bar */}
          <div className="relative h-12 rounded-full bg-[#FFF8EC] border-[3px] border-[#1E1B3A] flex items-center justify-between px-4 mb-6 overflow-hidden">
            <span className="font-mono text-xs font-bold text-[#FF5C7A]">Alice</span>
            {step === 'sending' && (
              <motion.div
                initial={{ x: -95 }}
                animate={{ x: 95 }}
                transition={{ duration: 0.85, ease: 'linear' }}
                className="px-3 py-1 rounded-md bg-[#FFD23F] border-[2.5px] border-[#1E1B3A] font-mono text-xs font-bold text-[#1E1B3A]"
              >
                Bits: {classicalBits?.bit1}{classicalBits?.bit2} →
              </motion.div>
            )}
            {bitsArrived && classicalBits && (
              <span className="px-3 py-1 rounded-full bg-[#3DDC84] border-[2px] border-[#1E1B3A] font-mono text-xs font-bold text-[#1E1B3A]">
                Envelope arrived: {classicalBits.bit1}{classicalBits.bit2}
              </span>
            )}
            {!bitsArrived && step !== 'sending' && (
              <span className="font-mono text-xs font-bold text-[#55507A]">
                {classicalBits
                  ? `Bits ${classicalBits.bit1}${classicalBits.bit2} ready—press "5. Send 2 bits"`
                  : 'Classical channel waiting'}
              </span>
            )}
            <span className="font-mono text-xs font-bold text-[#14C9A0]">Bob</span>
          </div>

          {/* Three Qubits + What Each Person Knows */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="p-4 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] space-y-2">
              <div className="flex items-center gap-2.5">
                <Alice expression={aliceHasMeasured ? 'shocked' : 'neutral'} size={56} />
                <div>
                  <Badge color="#FF5C7A">M · Message</Badge>
                  <p className="font-mono text-xs font-bold text-[#55507A] m-0 mt-1">
                    {aliceHasMeasured && classicalBits
                      ? `Collapsed to bit ${classicalBits.bit1}`
                      : mView.isPure
                        ? `P(0)=${Math.round(mView.p0 * 100)}% · ${Math.round(mView.blochAngles.phiDeg)}°`
                        : 'Mixed with A & B'}
                  </p>
                </div>
              </div>
              <p className="text-xs font-bold text-[#1E1B3A] m-0">
                Alice knows: {aliceHasMeasured && classicalBits
                  ? `Got bit ${classicalBits.bit1}. Original state on M is gone.`
                  : 'Unknown secret qubit (she never reads it directly).'}
              </p>
            </div>

            <div className="p-4 rounded-[18px] bg-[#F2EDFF] border-[3px] border-[#1E1B3A] space-y-2">
              <Badge color="#7B5CFF" textColor="#FFFFFF">A · Alice&apos;s Bell Half</Badge>
              <p className="font-mono text-xs font-bold text-[#55507A] m-0">
                {aliceHasMeasured && classicalBits
                  ? `Collapsed to bit ${classicalBits.bit2}`
                  : step === 'choose'
                    ? 'Waiting for Bell pair'
                    : `Entangled (50/50 alone · purity ${aView.purity.toFixed(2)})`}
              </p>
              <p className="text-xs font-bold text-[#1E1B3A] m-0">
                Alice knows: {aliceHasMeasured && classicalBits
                  ? `Got bit ${classicalBits.bit2}. Sends "${classicalBits.bit1}${classicalBits.bit2}" at normal speed.`
                  : 'Linked to Bob’s half via the shared Bell pair.'}
              </p>
            </div>

            <div className="p-4 rounded-[18px] bg-[#E6FBF5] border-[3px] border-[#1E1B3A] space-y-2">
              <div className="flex items-center gap-2.5">
                <Bob expression={checkedFidelity === 100 ? 'happy' : checkedFidelity !== null ? 'confused' : 'neutral'} size={56} />
                <div>
                  <Badge color="#14C9A0">B · Bob&apos;s Half</Badge>
                  <p className="font-mono text-xs font-bold text-[#55507A] m-0 mt-1">
                    {step === 'choose'
                      ? 'Not shared yet'
                      : !bitsArrived
                        ? 'Looks 50/50 random to Bob'
                        : `P(0)=${Math.round(bView.p0 * 100)}% · ${Math.round(bView.blochAngles.phiDeg)}°`}
                  </p>
                </div>
              </div>
              <p className="text-xs font-bold text-[#1E1B3A] m-0">
                Bob knows: {!bitsArrived
                  ? 'Nothing yet—until the two bits arrive, Bob sees pure noise.'
                  : checkedFidelity === null
                    ? `Received "${classicalBits?.bit1}${classicalBits?.bit2}"! Apply fixes below.`
                    : checkedFidelity >= 99
                      ? '100% match! His qubit now holds the teleported state.'
                      : `Only ${checkedFidelity}% match—wrong fix applied!`}
              </p>
            </div>
          </div>

          {/* Bob's Correction Controls (disabled until envelope arrives!) */}
          <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF8EC] border-[3px] border-[#1E1B3A] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display font-bold text-lg text-[#1E1B3A]">
                6. Bob&apos;s Correction Bench {classicalBits && bitsArrived ? `(Bits: ${classicalBits.bit1}${classicalBits.bit2})` : ''}
              </span>
              {bitsArrived && (
                <button
                  type="button"
                  onClick={handleResetBobFixes}
                  className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#55507A] hover:text-[#1E1B3A] cursor-pointer px-2 py-1"
                >
                  <ResetIcon className="w-3.5 h-3.5" />
                  Retry Bob&apos;s fix
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button variant="orange" size="sm" disabled={step !== 'arrived'} onClick={handleBobApplyX}>
                Apply X
              </Button>
              <Button variant="alice" size="sm" disabled={step !== 'arrived'} onClick={handleBobApplyZ}>
                Apply Z
              </Button>
              <Button variant="bob" size="sm" disabled={step !== 'arrived'} onClick={handleCheckBob}>
                Check Bob&apos;s qubit
              </Button>
              <span className="font-mono text-xs font-bold text-[#55507A]">
                Applied: {bobFixesApplied.length ? bobFixesApplied.join(' → ') : 'None'}
              </span>
            </div>

            {!bitsArrived && (
              <p className="font-mono text-xs font-bold text-[#55507A] m-0">
                Bob&apos;s fix buttons stay locked until Alice&apos;s classical envelope arrives.
              </p>
            )}

            {checkedFidelity !== null && (
              <div
                role="status"
                aria-live="polite"
                className={[
                  'p-3.5 rounded-[14px] border-[2.5px] border-[#1E1B3A]',
                  checkedFidelity >= 99 ? 'bg-[#E3FAEE]' : 'bg-[#FFE5EA]',
                ].join(' ')}
              >
                <p className="font-mono text-sm font-bold text-[#1E1B3A] m-0">
                  {checkedFidelity >= 99
                    ? `Success! Fidelity = ${checkedFidelity}%. Bob rebuilt the exact state (and Alice's original copy was destroyed in Step 4).`
                    : `Mismatch! Fidelity = ${checkedFidelity}%. Your bits are ${classicalBits?.bit1 ?? 0}${classicalBits?.bit2 ?? 0}, so Bob needs: ${describeRequiredFix(classicalBits?.bit1 ?? 0, classicalBits?.bit2 ?? 0)}. Click "Retry Bob's fix" to correct it!`}
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* STEP 4: SKIP THE CLASSICAL BITS (200 RUNS) */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#7B5CFF" textColor="#FFFFFF">Experiment · Skip the Classical Bits</Badge>
            <Badge color={starSkipBits ? '#3DDC84' : '#FFF1D6'}>
              <StarIcon filled={starSkipBits} className="w-4 h-4" />
              {starSkipBits ? 'Checkpoint Done!' : 'Goal: Run skip-bits test'}
            </Badge>
          </div>

          <p className="text-base font-bold text-[#55507A] mb-4">
            What if Bob measures his qubit <strong>without waiting for Alice&apos;s two bits</strong>? Run 200 teleportations of your chosen secret state (<span className="font-mono text-[#1E1B3A]">{secretP0Pct}% |0⟩</span>) with the classical bits skipped vs included.
          </p>

          {secretIsFiftyFifty && (
            <p className="mb-4 p-3 rounded-[14px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A] text-sm font-bold text-[#1E1B3A]">
              This state is already 50/50 up/down, so pick Tilted 75/25 to see the difference.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 mb-5">
            <Button
              variant={skipBitsEnabled ? 'alice' : 'paper'}
              onClick={() => handleRunSkipBitsExperiment(true)}
            >
              Skip the classical bits (200 runs)
            </Button>
            <Button
              variant={!skipBitsEnabled ? 'bob' : 'paper'}
              onClick={() => handleRunSkipBitsExperiment(false)}
            >
              Use the classical bits (200 runs)
            </Button>
          </div>

          <MeasurementHistogram
            title={
              skipExperiment
                ? skipExperiment.skipped
                  ? "Bob's 200 outcomes (bits skipped)"
                  : "Bob's 200 outcomes (bits used + fixed)"
                : '200-run Bob output'
            }
            zeros={skipExperiment ? skipExperiment.zeros : null}
            ones={skipExperiment ? skipExperiment.ones : null}
            total={200}
            emptyText='Click "Skip the classical bits (200 runs)"'
          />

          <p className="mt-4 p-3.5 rounded-[14px] bg-[#FFF1D6] border-[2.5px] border-[#1E1B3A] font-display text-base sm:text-lg font-bold text-[#1E1B3A] mb-0">
            Without the two bits, Bob learns nothing. So nothing beats light.
          </p>
        </Card>

        {/* STEP 5: FIDELITY CHECK ("UNDO THE RECIPE", 100 RUNS) */}
        <Card tone="surface" className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <Badge color="#FFD23F">Fidelity Check · Undo the Recipe (100 runs)</Badge>
          </div>

          <p className="text-base font-bold text-[#55507A] mb-4">
            How do we verify Bob actually got the full arrow—including phase—and not just a lucky 0 or 1? The lab runs the secret state&apos;s reverse recipe on Bob&apos;s qubit and checks if it lands back on &ldquo;match&rdquo; across 100 runs.
          </p>

          <div className="flex flex-wrap gap-3 mb-5">
            <Button variant="bob" onClick={() => handleRunUndoTest(true)}>
              Run 100 checks (with right fixes)
            </Button>
            <Button variant="alice" onClick={() => handleRunUndoTest(false)}>
              Run 100 checks (bits skipped)
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div className="p-4 rounded-[16px] bg-[#E3FAEE] border-[2.5px] border-[#1E1B3A]">
              <ProgressBar
                label="With right fixes"
                value={undoWithFixes ?? 0}
                valueText={undoWithFixes !== null ? `${undoWithFixes} / 100` : '—'}
                color="#3DDC84"
              />
            </div>
            <div className="p-4 rounded-[16px] bg-[#FFE5EA] border-[2.5px] border-[#1E1B3A]">
              <ProgressBar
                label="With bits skipped"
                value={undoSkippedBits ?? 0}
                valueText={undoSkippedBits !== null ? `${undoSkippedBits} / 100` : '—'}
                color="#FF5C7A"
              />
            </div>
          </div>

          <p className="font-mono text-xs sm:text-sm font-bold text-[#55507A] bg-[#FFF8EC] border-[2px] border-[#1E1B3A] rounded-[12px] px-3.5 py-2.5 m-0">
            Note: this test is only possible because the simulator knows the original state—in real life, Alice doesn&apos;t know her mystery qubit.
          </p>
        </Card>

        {/* CHAPTER 05 SUMMARY + CTA */}
        <Card tone="warm" shadow="lg" className="p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row items-center gap-5 mb-6">
            <Bob expression="happy" size={100} className="shrink-0" />
            <SpeechBubble speaker="Bob" tail="left" className="flex-1">
              &ldquo;Nothing copied, nothing mailed, and nothing faster than light—yet your qubit state now lives on my bench.&rdquo;
            </SpeechBubble>
          </div>

          {(!starTeleportSuccess || !starSkipBits) && (
            <p className="font-mono text-xs sm:text-sm font-bold text-[#55507A] bg-[#FFFFFF] border-[2px] border-[#1E1B3A] rounded-[12px] px-3.5 py-2.5 mb-5">
              Optional nudge: you still have {Number(!starTeleportSuccess) + Number(!starSkipBits)} checkpoint star(s) left in Chapter 05—grab them anytime!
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
