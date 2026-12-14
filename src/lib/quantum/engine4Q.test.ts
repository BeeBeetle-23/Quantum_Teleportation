import { describe, expect, it } from 'vitest';
import {
  applyCNOT4Q,
  applyH4Q,
  applySwapCorrection4Q,
  attemptPurifyPair,
  chainSwapFidelity,
  collapseQubit4Q,
  createTwoBellPairs4Q,
  fibreSurvivalProbability,
  fidelityToWernerP,
  getQubitProbabilities4Q,
  outerPairBellFidelity4Q,
  outerPairOutcomeProbs4Q,
  purifyPairMetrics,
  runUncorrectedSwapSample4Q,
  wernerPToFidelity,
} from './engine4Q';

describe('4-qubit entanglement swapping simulator', () => {
  it('swaps into |Phi+> = (|00>+|11>)/sqrt(2) across all four repeater outcomes after correction', () => {
    const start = createTwoBellPairs4Q();
    // Initially A and B are uncorrelated: 25% each for 00, 01, 10, 11
    const initProbs = outerPairOutcomeProbs4Q(start);
    expect(initProbs.p00).toBeCloseTo(0.25, 6);
    expect(initProbs.p01).toBeCloseTo(0.25, 6);
    expect(initProbs.p10).toBeCloseTo(0.25, 6);
    expect(initProbs.p11).toBeCloseTo(0.25, 6);

    // Repeater performs Bell measurement on (R1=1, R2=2)
    let state = applyCNOT4Q(start, 1, 2);
    state = applyH4Q(state, 1);

    for (const bit1 of [0, 1] as const) {
      const pR1 = getQubitProbabilities4Q(state, 1);
      expect(bit1 === 0 ? pR1.p0 : pR1.p1).toBeCloseTo(0.5, 6);
      const afterR1 = collapseQubit4Q(state, 1, bit1);

      for (const bit2 of [0, 1] as const) {
        const pR2 = getQubitProbabilities4Q(afterR1, 2);
        expect(bit2 === 0 ? pR2.p0 : pR2.p1).toBeCloseTo(0.5, 6);
        const afterR2 = collapseQubit4Q(afterR1, 2, bit2);

        const corrected = applySwapCorrection4Q(afterR2, bit1, bit2);
        expect(outerPairBellFidelity4Q(corrected)).toBeCloseTo(1, 6);

        const finalProbs = outerPairOutcomeProbs4Q(corrected);
        expect(finalProbs.p00).toBeCloseTo(0.5, 6);
        expect(finalProbs.p01).toBeCloseTo(0, 6);
        expect(finalProbs.p10).toBeCloseTo(0, 6);
        expect(finalProbs.p11).toBeCloseTo(0.5, 6);
      }
    }
  });

  it('gives roughly 50% agreement across fresh swaps when classical bits are not applied', () => {
    let seed = 2027;
    const lcg = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const runs = 2000;
    let agreed = 0;
    for (let i = 0; i < runs; i += 1) {
      const [a, b] = runUncorrectedSwapSample4Q(lcg);
      if (a === b) agreed += 1;
    }

    expect(agreed / runs).toBeGreaterThan(0.46);
    expect(agreed / runs).toBeLessThan(0.54);
  });
});

describe('repeater distance, noise, and purification formulas', () => {
  it('computes fibre survival probability 10^(-0.2 * km / 10)', () => {
    expect(fibreSurvivalProbability(0)).toBeCloseTo(1, 6);
    expect(fibreSurvivalProbability(50)).toBeCloseTo(0.1, 6);
    expect(fibreSurvivalProbability(100)).toBeCloseTo(0.01, 6);
    expect(fibreSurvivalProbability(500)).toBeCloseTo(1e-10, 16);
  });

  it('computes Werner p chaining across links accurately', () => {
    const F = 0.9;
    const p = fidelityToWernerP(F);
    expect(p).toBeCloseTo((4 * 0.9 - 1) / 3, 6);
    expect(wernerPToFidelity(p)).toBeCloseTo(0.9, 6);

    const endF2 = chainSwapFidelity(0.9, 2);
    const expected2 = (1 + 3 * p * p) / 4;
    expect(endF2).toBeCloseTo(expected2, 6);
    expect(endF2).toBeLessThan(F);

    const endF5 = chainSwapFidelity(0.9, 5);
    expect(endF5).toBeLessThan(endF2);
  });

  it('computes purification success and improved fidelity correctly', () => {
    const F = 0.85;
    const q = (1 - F) / 3;
    const expectedSuccess = F * F + 2 * F * q + 5 * q * q;
    const expectedNewF = (F * F + q * q) / expectedSuccess;

    const metrics = purifyPairMetrics(F);
    expect(metrics.q).toBeCloseTo(q, 6);
    expect(metrics.successProb).toBeCloseTo(expectedSuccess, 6);
    expect(metrics.newFidelity).toBeCloseTo(expectedNewF, 6);
    expect(metrics.newFidelity).toBeGreaterThan(F);

    const passAttempt = attemptPurifyPair(F, () => 0.1);
    expect(passAttempt.succeeded).toBe(true);
    const failAttempt = attemptPurifyPair(F, () => 0.999);
    expect(failAttempt.succeeded).toBe(false);
  });
});
