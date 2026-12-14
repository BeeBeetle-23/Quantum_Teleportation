import { cartesianToBloch, type BlochAngles, type Complex } from './bloch';

/**
 * 3-qubit state vector in computational basis |M A B>:
 * index = (m << 2) | (a << 1) | b
 * Qubit 0 = M (Alice's message), Qubit 1 = A (Alice's Bell half), Qubit 2 = B (Bob's Bell half).
 */
export type QubitIndex = 0 | 1 | 2;
export type StateVector3Q = [
  Complex,
  Complex,
  Complex,
  Complex,
  Complex,
  Complex,
  Complex,
  Complex,
];

const INV_SQRT2 = Math.SQRT1_2;

export const C_ZERO: Complex = { re: 0, im: 0 };
export const C_ONE: Complex = { re: 1, im: 0 };

export function cAdd(a: Complex, b: Complex): Complex {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a: Complex, b: Complex): Complex {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a: Complex, b: Complex): Complex {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function cConj(a: Complex): Complex {
  return { re: a.re, im: -a.im };
}

export function cScale(a: Complex, s: number): Complex {
  return { re: a.re * s, im: a.im * s };
}

export function cAbs2(a: Complex): number {
  return a.re * a.re + a.im * a.im;
}

export function normalizeSingleQubit(alpha: Complex, beta: Complex): [Complex, Complex] {
  const norm = Math.sqrt(cAbs2(alpha) + cAbs2(beta));
  if (norm < 1e-12) {
    return [C_ONE, C_ZERO];
  }
  return [cScale(alpha, 1 / norm), cScale(beta, 1 / norm)];
}

export function createZeroState3Q(): StateVector3Q {
  return [C_ONE, C_ZERO, C_ZERO, C_ZERO, C_ZERO, C_ZERO, C_ZERO, C_ZERO];
}

/**
 * Initialize |psi>_M ⊗ |Phi+>_{AB} where |Phi+> = (|00> + |11>) / sqrt(2).
 */
export function createMessageBellState(alphaIn: Complex, betaIn: Complex): StateVector3Q {
  const [alpha, beta] = normalizeSingleQubit(alphaIn, betaIn);
  const aHalf = cScale(alpha, INV_SQRT2);
  const bHalf = cScale(beta, INV_SQRT2);
  return [
    aHalf, // |000>
    C_ZERO, // |001>
    C_ZERO, // |010>
    aHalf, // |011>
    bHalf, // |100>
    C_ZERO, // |101>
    C_ZERO, // |110>
    bHalf, // |111>
  ];
}

/**
 * Initialize |psi>_M ⊗ |0>_A ⊗ |0>_B.
 */
export function createMessageUncorrelatedState(alphaIn: Complex, betaIn: Complex): StateVector3Q {
  const [alpha, beta] = normalizeSingleQubit(alphaIn, betaIn);
  return [alpha, C_ZERO, C_ZERO, C_ZERO, beta, C_ZERO, C_ZERO, C_ZERO];
}

function applySingleQubitMatrix3Q(
  state: StateVector3Q,
  qubit: QubitIndex,
  m00: Complex,
  m01: Complex,
  m10: Complex,
  m11: Complex,
): StateVector3Q {
  const bitMask = 1 << (2 - qubit);
  const next: Complex[] = state.map((c) => ({ ...c }));

  for (let i = 0; i < 8; i += 1) {
    if ((i & bitMask) === 0) {
      const i0 = i;
      const i1 = i | bitMask;
      const v0 = state[i0];
      const v1 = state[i1];
      next[i0] = cAdd(cMul(m00, v0), cMul(m01, v1));
      next[i1] = cAdd(cMul(m10, v0), cMul(m11, v1));
    }
  }

  return next as StateVector3Q;
}

export function applyH3Q(state: StateVector3Q, qubit: QubitIndex): StateVector3Q {
  const hPos: Complex = { re: INV_SQRT2, im: 0 };
  const hNeg: Complex = { re: -INV_SQRT2, im: 0 };
  return applySingleQubitMatrix3Q(state, qubit, hPos, hPos, hPos, hNeg);
}

export function applyX3Q(state: StateVector3Q, qubit: QubitIndex): StateVector3Q {
  return applySingleQubitMatrix3Q(state, qubit, C_ZERO, C_ONE, C_ONE, C_ZERO);
}

export function applyZ3Q(state: StateVector3Q, qubit: QubitIndex): StateVector3Q {
  return applySingleQubitMatrix3Q(state, qubit, C_ONE, C_ZERO, C_ZERO, { re: -1, im: 0 });
}

export function applyCNOT3Q(
  state: StateVector3Q,
  control: QubitIndex,
  target: QubitIndex,
): StateVector3Q {
  if (control === target) return state;
  const ctrlMask = 1 << (2 - control);
  const tgtMask = 1 << (2 - target);
  const next: Complex[] = state.map((c) => ({ ...c }));

  for (let i = 0; i < 8; i += 1) {
    if ((i & ctrlMask) !== 0 && (i & tgtMask) === 0) {
      const j = i | tgtMask;
      const tmp = next[i];
      next[i] = next[j];
      next[j] = tmp;
    }
  }

  return next as StateVector3Q;
}

export function getQubitProbabilities3Q(
  state: StateVector3Q,
  qubit: QubitIndex,
): { p0: number; p1: number } {
  const bitMask = 1 << (2 - qubit);
  let p0 = 0;
  let p1 = 0;

  for (let i = 0; i < 8; i += 1) {
    const prob = cAbs2(state[i]);
    if ((i & bitMask) === 0) p0 += prob;
    else p1 += prob;
  }

  return { p0, p1 };
}

export function collapseQubit3Q(
  state: StateVector3Q,
  qubit: QubitIndex,
  outcome: 0 | 1,
): StateVector3Q {
  const bitMask = 1 << (2 - qubit);
  let normSq = 0;
  const projected: Complex[] = state.map((amp, i) => {
    const bit = (i & bitMask) === 0 ? 0 : 1;
    if (bit === outcome) {
      normSq += cAbs2(amp);
      return { ...amp };
    }
    return { ...C_ZERO };
  });

  if (normSq < 1e-12) {
    return state;
  }
  const invNorm = 1 / Math.sqrt(normSq);
  return projected.map((amp) => cScale(amp, invNorm)) as StateVector3Q;
}

export function measureQubit3Q(
  state: StateVector3Q,
  qubit: QubitIndex,
  rng: () => number = Math.random,
): {
  outcome: 0 | 1;
  nextState: StateVector3Q;
  p0: number;
  p1: number;
} {
  const { p0, p1 } = getQubitProbabilities3Q(state, qubit);
  const outcome: 0 | 1 = rng() < p0 ? 0 : 1;
  const nextState = collapseQubit3Q(state, qubit, outcome);
  return { outcome, nextState, p0, p1 };
}

export interface ReducedQubitView {
  p0: number;
  p1: number;
  purity: number; // 1 = pure, 0.5 = maximally entangled/mixed
  isPure: boolean;
  blochAngles: BlochAngles;
  alpha: Complex;
  beta: Complex;
}

/**
 * Compute reduced density matrix of a single qubit inside the 3-qubit system.
 * When pure (purity ~ 1), also reconstructs a clean single-qubit state and Bloch angles.
 */
export function inspectQubit3Q(state: StateVector3Q, qubit: QubitIndex): ReducedQubitView {
  const bitMask = 1 << (2 - qubit);
  let rho00 = 0;
  let rho11 = 0;
  let rho01: Complex = { ...C_ZERO };

  for (let i = 0; i < 8; i += 1) {
    if ((i & bitMask) === 0) {
      const i0 = i;
      const i1 = i | bitMask;
      const a0 = state[i0];
      const a1 = state[i1];
      rho00 += cAbs2(a0);
      rho11 += cAbs2(a1);
      rho01 = cAdd(rho01, cMul(a0, cConj(a1)));
    }
  }

  const purity = rho00 * rho00 + rho11 * rho11 + 2 * cAbs2(rho01);
  const isPure = purity > 0.995;

  const bx = 2 * rho01.re;
  const by = -2 * rho01.im;
  const bz = rho00 - rho11;
  const blochAngles = cartesianToBloch({ x: bx, y: by, z: bz });

  // Reconstruct canonical pure-state amplitudes (alpha >= 0) from Bloch vector when pure
  const halfTheta = (blochAngles.thetaDeg * Math.PI) / 360;
  const phiRad = (blochAngles.phiDeg * Math.PI) / 180;
  const alpha: Complex = { re: Math.cos(halfTheta), im: 0 };
  const betaMag = Math.sin(halfTheta);
  const beta: Complex = {
    re: betaMag * Math.cos(phiRad),
    im: betaMag * Math.sin(phiRad),
  };

  return {
    p0: rho00,
    p1: rho11,
    purity,
    isPure,
    blochAngles,
    alpha,
    beta,
  };
}

/**
 * Fidelity |<psi1 | psi2>|^2 between two single-qubit states.
 */
export function stateFidelity(
  a1: Complex,
  b1: Complex,
  a2: Complex,
  b2: Complex,
): number {
  const [na1, nb1] = normalizeSingleQubit(a1, b1);
  const [na2, nb2] = normalizeSingleQubit(a2, b2);
  const overlap = cAdd(cMul(cConj(na1), na2), cMul(cConj(nb1), nb2));
  return Math.min(1, Math.max(0, cAbs2(overlap)));
}

/**
 * Apply Bob's teleportation correction gates given classical bits (bit1 from M, bit2 from A).
 * Standard order: X if bit2 === 1, then Z if bit1 === 1.
 */
export function applyBobCorrection(
  state: StateVector3Q,
  bit1FromM: 0 | 1,
  bit2FromA: 0 | 1,
): StateVector3Q {
  let next = state;
  if (bit2FromA === 1) {
    next = applyX3Q(next, 2);
  }
  if (bit1FromM === 1) {
    next = applyZ3Q(next, 2);
  }
  return next;
}

/**
 * Human-readable fix needed by Bob for classical bits (bit1, bit2).
 */
export function describeRequiredFix(bit1: 0 | 1, bit2: 0 | 1): string {
  if (bit1 === 0 && bit2 === 0) return 'no gates (None)';
  if (bit1 === 0 && bit2 === 1) return 'X only';
  if (bit1 === 1 && bit2 === 0) return 'Z only';
  return 'X, then Z';
}

/**
 * Simulate one full teleportation run (Alice CNOT + H + measure, optional Bob fix).
 */
export function runTeleportationRun(
  alpha: Complex,
  beta: Complex,
  options: { applyCorrection?: boolean; rng?: () => number } = {},
): {
  bit1: 0 | 1;
  bit2: 0 | 1;
  finalState: StateVector3Q;
  bobView: ReducedQubitView;
  fidelity: number;
} {
  const { applyCorrection = true, rng = Math.random } = options;
  let state = createMessageBellState(alpha, beta);
  state = applyCNOT3Q(state, 0, 1);
  state = applyH3Q(state, 0);

  const mRes = measureQubit3Q(state, 0, rng);
  const aRes = measureQubit3Q(mRes.nextState, 1, rng);
  let finalState = aRes.nextState;

  if (applyCorrection) {
    finalState = applyBobCorrection(finalState, mRes.outcome, aRes.outcome);
  }

  const bobView = inspectQubit3Q(finalState, 2);
  const fidelity = stateFidelity(alpha, beta, bobView.alpha, bobView.beta);

  return {
    bit1: mRes.outcome,
    bit2: aRes.outcome,
    finalState,
    bobView,
    fidelity,
  };
}

/**
 * "Undo the recipe" check: measure Bob's qubit in {|target>, |target_perp>} basis.
 * Returns true if Bob passes the check (landed on |target>).
 */
export function measureUndoRecipePass(
  bobAlpha: Complex,
  bobBeta: Complex,
  targetAlpha: Complex,
  targetBeta: Complex,
  rng: () => number = Math.random,
): boolean {
  const passProb = stateFidelity(targetAlpha, targetBeta, bobAlpha, bobBeta);
  return rng() < passProb;
}
