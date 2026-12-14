/**
 * Real, non-negative single-qubit state helpers for Chapter 01.
 * Complex phases and multi-qubit states belong to later chapters.
 */
export interface RealQubitState {
  alpha: number;
  beta: number;
}

export interface QubitProbabilities {
  p0: number;
  p1: number;
}

/**
 * Clamp negative values to zero and normalize amplitudes so alpha^2 + beta^2 = 1.
 */
export function normalizeAmplitudes(alpha: number, beta: number): RealQubitState {
  const safeAlpha = Number.isFinite(alpha) ? Math.max(0, alpha) : 0;
  const safeBeta = Number.isFinite(beta) ? Math.max(0, beta) : 0;
  const norm = Math.hypot(safeAlpha, safeBeta);

  if (norm === 0) {
    return { alpha: 1, beta: 0 };
  }

  return {
    alpha: safeAlpha / norm,
    beta: safeBeta / norm,
  };
}

/**
 * Build a normalized real qubit state from a dial angle theta in [0, pi/2].
 * theta = 0 -> |0> (alpha=1, beta=0), theta = pi/2 -> |1> (alpha=0, beta=1).
 */
export function fromDialAngle(theta: number): RealQubitState {
  const clamped = Math.min(Math.PI / 2, Math.max(0, theta));
  return normalizeAmplitudes(Math.cos(clamped), Math.sin(clamped));
}

/**
 * Build a normalized real qubit state from a dial fraction t in [0, 1].
 * t = 0 -> |0>, t = 1 -> |1>.
 */
export function fromDialFraction(t: number): RealQubitState {
  const clamped = Math.min(1, Math.max(0, t));
  return fromDialAngle(clamped * (Math.PI / 2));
}

/**
 * Build a normalized real qubit state from a target |0> probability p0 in [0, 1].
 */
export function fromZeroProbability(p0: number): RealQubitState {
  const clamped = Math.min(1, Math.max(0, p0));
  return {
    alpha: Math.sqrt(clamped),
    beta: Math.sqrt(1 - clamped),
  };
}

/**
 * Compute Born-rule probabilities (amplitude squared) for a real qubit state.
 */
export function getProbabilities(state: RealQubitState): QubitProbabilities {
  const normalized = normalizeAmplitudes(state.alpha, state.beta);
  const p0 = normalized.alpha * normalized.alpha;
  const p1 = Math.max(0, 1 - p0);
  return { p0, p1 };
}

/**
 * Sample a single computational-basis measurement (0 or 1) from amplitudes.
 */
export function measureQubit(
  state: RealQubitState,
  rng: () => number = Math.random,
): 0 | 1 {
  const { p0 } = getProbabilities(state);
  return rng() < p0 ? 0 : 1;
}

/**
 * Sample `count` independent measurements of an identically prepared qubit state.
 */
export function sampleMeasurements(
  state: RealQubitState,
  count: number,
  rng: () => number = Math.random,
): { zeros: number; ones: number } {
  const safeCount = Math.max(0, Math.floor(count));
  let zeros = 0;
  let ones = 0;

  for (let i = 0; i < safeCount; i += 1) {
    if (measureQubit(state, rng) === 0) {
      zeros += 1;
    } else {
      ones += 1;
    }
  }

  return { zeros, ones };
}
