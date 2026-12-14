import type { Complex } from './bloch';
import {
  C_ONE,
  C_ZERO,
  cAbs2,
  cAdd,
  cConj,
  cMul,
  cScale,
} from './engine3Q';

/**
 * 4-qubit state vector in computational basis |A R1 R2 B>:
 * index = (a << 3) | (r1 << 2) | (r2 << 1) | b
 * Qubit 0 = A (Alice), Qubit 1 = R1 (Repeater left), Qubit 2 = R2 (Repeater right), Qubit 3 = B (Bob).
 */
export type QubitIndex4Q = 0 | 1 | 2 | 3;
export type StateVector4Q = Complex[]; // length 16

const INV_SQRT2 = Math.SQRT1_2;

/**
 * Initialize two independent Bell pairs: |Phi+>_{A,R1} ⊗ |Phi+>_{R2,B}.
 */
export function createTwoBellPairs4Q(): StateVector4Q {
  const vec: StateVector4Q = Array.from({ length: 16 }, () => ({ ...C_ZERO }));
  // |0000> (0), |0011> (3), |1100> (12), |1111> (15) each have amplitude 1/2
  const half: Complex = { re: 0.5, im: 0 };
  vec[0] = { ...half };
  vec[3] = { ...half };
  vec[12] = { ...half };
  vec[15] = { ...half };
  return vec;
}

function applySingleQubitMatrix4Q(
  state: StateVector4Q,
  qubit: QubitIndex4Q,
  m00: Complex,
  m01: Complex,
  m10: Complex,
  m11: Complex,
): StateVector4Q {
  const bitMask = 1 << (3 - qubit);
  const next = state.map((c) => ({ ...c }));

  for (let i = 0; i < 16; i += 1) {
    if ((i & bitMask) === 0) {
      const i0 = i;
      const i1 = i | bitMask;
      const v0 = state[i0];
      const v1 = state[i1];
      next[i0] = cAdd(cMul(m00, v0), cMul(m01, v1));
      next[i1] = cAdd(cMul(m10, v0), cMul(m11, v1));
    }
  }

  return next;
}

export function applyH4Q(state: StateVector4Q, qubit: QubitIndex4Q): StateVector4Q {
  const hPos: Complex = { re: INV_SQRT2, im: 0 };
  const hNeg: Complex = { re: -INV_SQRT2, im: 0 };
  return applySingleQubitMatrix4Q(state, qubit, hPos, hPos, hPos, hNeg);
}

export function applyX4Q(state: StateVector4Q, qubit: QubitIndex4Q): StateVector4Q {
  return applySingleQubitMatrix4Q(state, qubit, C_ZERO, C_ONE, C_ONE, C_ZERO);
}

export function applyZ4Q(state: StateVector4Q, qubit: QubitIndex4Q): StateVector4Q {
  return applySingleQubitMatrix4Q(state, qubit, C_ONE, C_ZERO, C_ZERO, { re: -1, im: 0 });
}

export function applyCNOT4Q(
  state: StateVector4Q,
  control: QubitIndex4Q,
  target: QubitIndex4Q,
): StateVector4Q {
  if (control === target) return state;
  const ctrlMask = 1 << (3 - control);
  const tgtMask = 1 << (3 - target);
  const next = state.map((c) => ({ ...c }));

  for (let i = 0; i < 16; i += 1) {
    if ((i & ctrlMask) !== 0 && (i & tgtMask) === 0) {
      const j = i | tgtMask;
      const tmp = next[i];
      next[i] = next[j];
      next[j] = tmp;
    }
  }

  return next;
}

export function getQubitProbabilities4Q(
  state: StateVector4Q,
  qubit: QubitIndex4Q,
): { p0: number; p1: number } {
  const bitMask = 1 << (3 - qubit);
  let p0 = 0;
  let p1 = 0;
  for (let i = 0; i < 16; i += 1) {
    const prob = cAbs2(state[i]);
    if ((i & bitMask) === 0) p0 += prob;
    else p1 += prob;
  }
  return { p0, p1 };
}

export function collapseQubit4Q(
  state: StateVector4Q,
  qubit: QubitIndex4Q,
  outcome: 0 | 1,
): StateVector4Q {
  const bitMask = 1 << (3 - qubit);
  let normSq = 0;
  const projected = state.map((amp, i) => {
    const bit = (i & bitMask) === 0 ? 0 : 1;
    if (bit === outcome) {
      normSq += cAbs2(amp);
      return { ...amp };
    }
    return { ...C_ZERO };
  });

  if (normSq < 1e-12) return state;
  const invNorm = 1 / Math.sqrt(normSq);
  return projected.map((amp) => cScale(amp, invNorm));
}

export function measureQubit4Q(
  state: StateVector4Q,
  qubit: QubitIndex4Q,
  rng: () => number = Math.random,
): { outcome: 0 | 1; nextState: StateVector4Q } {
  const { p0 } = getQubitProbabilities4Q(state, qubit);
  const outcome: 0 | 1 = rng() < p0 ? 0 : 1;
  return { outcome, nextState: collapseQubit4Q(state, qubit, outcome) };
}

export function applySwapCorrection4Q(
  state: StateVector4Q,
  bit1FromR1: 0 | 1,
  bit2FromR2: 0 | 1,
): StateVector4Q {
  let next = state;
  if (bit2FromR2 === 1) {
    next = applyX4Q(next, 3);
  }
  if (bit1FromR1 === 1) {
    next = applyZ4Q(next, 3);
  }
  return next;
}

/**
 * Compute fidelity <Phi+| rho_{A,B} |Phi+> of the outer pair (A=0, B=3)
 * tracing out the repeater qubits (R1=1, R2=2).
 */
export function outerPairBellFidelity4Q(state: StateVector4Q): number {
  let fidelity = 0;
  // Trace over (r1, r2) in {00, 01, 10, 11}: overlap with (|A=0,B=0> + |A=1,B=1>)/sqrt(2)
  for (let r = 0; r < 4; r += 1) {
    const idx00 = (0 << 3) | (r << 1) | 0;
    const idx11 = (1 << 3) | (r << 1) | 1;
    const sum = cAdd(state[idx00], state[idx11]);
    fidelity += 0.5 * cAbs2(sum);
  }
  return Math.min(1, Math.max(0, fidelity));
}

/**
 * Sample (A, B) joint measurement probabilities (00, 01, 10, 11) from the 4-qubit state.
 */
export function outerPairOutcomeProbs4Q(state: StateVector4Q): {
  p00: number;
  p01: number;
  p10: number;
  p11: number;
} {
  let p00 = 0;
  let p01 = 0;
  let p10 = 0;
  let p11 = 0;

  for (let i = 0; i < 16; i += 1) {
    const a = (i >> 3) & 1;
    const b = i & 1;
    const p = cAbs2(state[i]);
    if (a === 0 && b === 0) p00 += p;
    else if (a === 0 && b === 1) p01 += p;
    else if (a === 1 && b === 0) p10 += p;
    else p11 += p;
  }

  return { p00, p01, p10, p11 };
}

/**
 * Sample outcomes (a, b) from measuring A and B sequentially.
 */
export function sampleOuterPair4Q(
  state: StateVector4Q,
  rng: () => number = Math.random,
): [0 | 1, 0 | 1] {
  const aRes = measureQubit4Q(state, 0, rng);
  const bRes = measureQubit4Q(aRes.nextState, 3, rng);
  return [aRes.outcome, bRes.outcome];
}

/**
 * Run a fresh entanglement swap through the repeater Bell measurement WITHOUT applying
 * Bob's correction, then sample Alice (A) and Bob (B).
 */
export function runUncorrectedSwapSample4Q(
  rng: () => number = Math.random,
): [0 | 1, 0 | 1] {
  let state = applyCNOT4Q(createTwoBellPairs4Q(), 1, 2);
  state = applyH4Q(state, 1);
  const r1 = measureQubit4Q(state, 1, rng);
  const r2 = measureQubit4Q(r1.nextState, 2, rng);
  return sampleOuterPair4Q(r2.nextState, rng);
}

/* ---------- Repeater distance, noise, and purification helpers ---------- */

/**
 * Survival probability of a single photon through standard optical fibre (0.2 dB/km):
 * P(d) = 10^(-0.2 * d / 10).
 */
export function fibreSurvivalProbability(distanceKm: number): number {
  const clamped = Math.max(0, distanceKm);
  return Math.pow(10, (-0.2 * clamped) / 10);
}

/**
 * Expected number of attempts needed per link for a given survival probability.
 */
export function expectedTriesPerLink(distanceKm: number): number {
  return 1 / fibreSurvivalProbability(distanceKm);
}

/**
 * Werner parameter p = (4F - 1) / 3 for isotropic Bell-state noise.
 */
export function fidelityToWernerP(fidelity: number): number {
  return (4 * fidelity - 1) / 3;
}

export function wernerPToFidelity(p: number): number {
  return (1 + 3 * p) / 4;
}

/**
 * End-to-end fidelity after chaining `segments` identical links of quality F.
 */
export function chainSwapFidelity(linkFidelity: number, segments: number): number {
  const p = fidelityToWernerP(linkFidelity);
  const pEnd = Math.pow(p, Math.max(1, segments));
  return wernerPToFidelity(pEnd);
}

/**
 * One round of BBPSSW-style entanglement purification using two noisy pairs of fidelity F.
 */
export function purifyPairMetrics(fidelity: number): {
  q: number;
  successProb: number;
  newFidelity: number;
} {
  const q = (1 - fidelity) / 3;
  const successProb = fidelity * fidelity + 2 * fidelity * q + 5 * q * q;
  const newFidelity = (fidelity * fidelity + q * q) / successProb;
  return { q, successProb, newFidelity };
}

export function attemptPurifyPair(
  fidelity: number,
  rng: () => number = Math.random,
): { succeeded: boolean; successProb: number; newFidelity: number } {
  const { successProb, newFidelity } = purifyPairMetrics(fidelity);
  const succeeded = rng() < successProb;
  return { succeeded, successProb, newFidelity };
}

// Re-export unused complex helper cleanly only if needed later (avoid unused import warnings)
export { cConj };
