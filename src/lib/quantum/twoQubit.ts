import { clamp } from './bloch';

export interface TwoQubitGridProbabilities {
  p00: number;
  p01: number;
  p10: number;
  p11: number;
}

/**
 * Outer product of two independent single-qubit probability distributions.
 */
export function productProbabilities(
  pAliceZero: number,
  pBobZero: number,
): TwoQubitGridProbabilities {
  const a0 = clamp(pAliceZero, 0, 1);
  const a1 = 1 - a0;
  const b0 = clamp(pBobZero, 0, 1);
  const b1 = 1 - b0;

  return {
    p00: a0 * b0,
    p01: a0 * b1,
    p10: a1 * b0,
    p11: a1 * b1,
  };
}

/**
 * Sample one maximally entangled Bell pair |Phi+> = (|00> + |11>) / sqrt(2).
 * Both Alice and Bob always observe the exact same random bit.
 */
export function sampleBellPair(rng: () => number = Math.random): [0 | 1, 0 | 1] {
  const bit: 0 | 1 = rng() < 0.5 ? 0 : 1;
  return [bit, bit];
}

export interface BellBatchResult {
  count: number;
  aliceZeros: number;
  aliceOnes: number;
  bobZeros: number;
  bobOnes: number;
  agreed: number;
  pairs: Array<[0 | 1, 0 | 1]>;
}

/**
 * Sample `count` independent Bell pairs.
 */
export function sampleBellPairs(
  count: number,
  rng: () => number = Math.random,
): BellBatchResult {
  const safeCount = Math.max(0, Math.floor(count));
  let aliceZeros = 0;
  let aliceOnes = 0;
  let bobZeros = 0;
  let bobOnes = 0;
  let agreed = 0;
  const pairs: Array<[0 | 1, 0 | 1]> = [];

  for (let i = 0; i < safeCount; i += 1) {
    const [a, b] = sampleBellPair(rng);
    pairs.push([a, b]);
    if (a === 0) aliceZeros += 1;
    else aliceOnes += 1;
    if (b === 0) bobZeros += 1;
    else bobOnes += 1;
    if (a === b) agreed += 1;
  }

  return {
    count: safeCount,
    aliceZeros,
    aliceOnes,
    bobZeros,
    bobOnes,
    agreed,
    pairs,
  };
}
