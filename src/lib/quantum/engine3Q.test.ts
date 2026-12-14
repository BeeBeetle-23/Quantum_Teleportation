import { describe, expect, it } from 'vitest';
import { blochToAmplitudes } from './bloch';
import {
  applyBobCorrection,
  applyCNOT3Q,
  applyH3Q,
  applyX3Q,
  applyZ3Q,
  collapseQubit3Q,
  createMessageBellState,
  createZeroState3Q,
  getQubitProbabilities3Q,
  inspectQubit3Q,
  measureQubit3Q,
  measureUndoRecipePass,
  runTeleportationRun,
  stateFidelity,
} from './engine3Q';

function makeRng(seedStart = 42): () => number {
  let seed = seedStart;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe('3-qubit complex state-vector simulator', () => {
  it('returns |0> when H is applied twice to |0>', () => {
    const start = createZeroState3Q();
    const afterH1 = applyH3Q(start, 0);
    expect(getQubitProbabilities3Q(afterH1, 0).p0).toBeCloseTo(0.5, 6);
    const afterH2 = applyH3Q(afterH1, 0);
    expect(getQubitProbabilities3Q(afterH2, 0).p0).toBeCloseTo(1, 6);
    expect(getQubitProbabilities3Q(afterH2, 0).p1).toBeCloseTo(0, 6);
  });

  it('teleports many random input states to fidelity 1 across all 4 measurement outcomes', () => {
    const rng = makeRng(999);

    for (let i = 0; i < 25; i += 1) {
      const thetaDeg = rng() * 180;
      const phiDeg = rng() * 360;
      const { alpha, beta } = blochToAmplitudes({ thetaDeg, phiDeg });

      let state = createMessageBellState(alpha, beta);
      state = applyCNOT3Q(state, 0, 1);
      state = applyH3Q(state, 0);

      for (const mBit of [0, 1] as const) {
        const mProb = getQubitProbabilities3Q(state, 0);
        expect(mBit === 0 ? mProb.p0 : mProb.p1).toBeCloseTo(0.5, 6);
        const afterM = collapseQubit3Q(state, 0, mBit);

        for (const aBit of [0, 1] as const) {
          const aProb = getQubitProbabilities3Q(afterM, 1);
          // Conditional probability of A given M is also 0.5 -> joint 0.25 for each (m, a)
          expect(aBit === 0 ? aProb.p0 : aProb.p1).toBeCloseTo(0.5, 6);

          const afterMA = collapseQubit3Q(afterM, 1, aBit);
          const corrected = applyBobCorrection(afterMA, mBit, aBit);
          const bob = inspectQubit3Q(corrected, 2);

          expect(bob.isPure).toBe(true);
          expect(stateFidelity(alpha, beta, bob.alpha, bob.beta)).toBeCloseTo(1, 6);
        }
      }
    }
  });

  it('produces each of the 4 outcomes ~25% of the time and 50/50 Bob marginal before correction', () => {
    const rng = makeRng(2026);
    // Pick a very skewed input state (near |0>) to prove Bob's marginal is STILL 50/50!
    const { alpha, beta } = blochToAmplitudes({ thetaDeg: 18, phiDeg: 127 });

    // 1) Exact reduced state before correction: Bob's marginal must be 50/50
    let preMeasure = createMessageBellState(alpha, beta);
    preMeasure = applyCNOT3Q(preMeasure, 0, 1);
    preMeasure = applyH3Q(preMeasure, 0);
    const bobPre = inspectQubit3Q(preMeasure, 2);
    expect(bobPre.p0).toBeCloseTo(0.5, 6);
    expect(bobPre.p1).toBeCloseTo(0.5, 6);

    // 2) Empirical sampling across 2,000 runs without correction
    const counts = { '00': 0, '01': 0, '10': 0, '11': 0 };
    let bobZeros = 0;
    let undoPasses = 0;
    const runs = 2000;

    for (let i = 0; i < runs; i += 1) {
      const res = runTeleportationRun(alpha, beta, { applyCorrection: false, rng });
      const key = `${res.bit1}${res.bit2}` as keyof typeof counts;
      counts[key] += 1;

      const bobMeas = measureQubit3Q(res.finalState, 2, rng);
      if (bobMeas.outcome === 0) bobZeros += 1;

      if (measureUndoRecipePass(res.bobView.alpha, res.bobView.beta, alpha, beta, rng)) {
        undoPasses += 1;
      }
    }

    for (const k of ['00', '01', '10', '11'] as const) {
      expect(counts[k] / runs).toBeGreaterThan(0.21);
      expect(counts[k] / runs).toBeLessThan(0.29);
    }

    // Bob's uncorrected measurement outcomes are ~50/50 despite skewed input
    expect(bobZeros / runs).toBeGreaterThan(0.46);
    expect(bobZeros / runs).toBeLessThan(0.54);

    // Undo-the-recipe without classical bits passes ~50% of the time
    expect(undoPasses / runs).toBeGreaterThan(0.46);
    expect(undoPasses / runs).toBeLessThan(0.54);
  });

  it('applies X and Z gates cleanly as single-qubit flips', () => {
    const z0 = createZeroState3Q();
    const x1 = applyX3Q(z0, 2);
    expect(getQubitProbabilities3Q(x1, 2).p1).toBeCloseTo(1, 6);

    const plus = applyH3Q(z0, 2);
    const minus = applyZ3Q(plus, 2);
    const view = inspectQubit3Q(minus, 2);
    expect(view.blochAngles.thetaDeg).toBeCloseTo(90, 5);
    expect(view.blochAngles.phiDeg).toBeCloseTo(180, 5);
  });
});
