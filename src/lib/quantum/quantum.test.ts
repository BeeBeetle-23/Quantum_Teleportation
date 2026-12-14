import { describe, expect, it } from 'vitest';
import {
  amplitudesToBloch,
  blochAngularDistanceDeg,
  blochToAmplitudes,
  blochToCartesian,
  cartesianToBloch,
  complexToPolar,
  polarToComplex,
  signedUnitCircleState,
} from './bloch';
import { productProbabilities, sampleBellPair, sampleBellPairs } from './twoQubit';

describe('Bloch sphere & polar amplitude helpers', () => {
  it('converts polar size-and-angle to complex and back', () => {
    const c = polarToComplex(0.6, 135);
    const p = complexToPolar(c);
    expect(p.magnitude).toBeCloseTo(0.6, 6);
    expect(p.phaseDeg).toBeCloseTo(135, 6);
  });

  it('keeps probabilities summing to 1 across signed circle angles and Bloch angles', () => {
    for (const gamma of [0, 37, 140, 225, 315]) {
      const s = signedUnitCircleState(gamma);
      expect(s.p0 + s.p1).toBeCloseTo(1, 6);
      expect(s.p0).toBeGreaterThanOrEqual(0);
      expect(s.p1).toBeGreaterThanOrEqual(0);
    }

    for (const thetaDeg of [0, 45, 90, 127, 180]) {
      for (const phiDeg of [0, 60, 180, 275]) {
        const info = blochToAmplitudes({ thetaDeg, phiDeg });
        expect(info.p0 + info.p1).toBeCloseTo(1, 6);
      }
    }
  });

  it('performs an accurate Bloch <-> amplitudes round trip for interior points', () => {
    const cases = [
      { thetaDeg: 35, phiDeg: 40 },
      { thetaDeg: 90, phiDeg: 180 },
      { thetaDeg: 120, phiDeg: 295 },
    ];

    for (const original of cases) {
      const state = blochToAmplitudes(original);
      const recovered = amplitudesToBloch(state.alpha, state.beta);
      expect(recovered.thetaDeg).toBeCloseTo(original.thetaDeg, 5);
      expect(recovered.phiDeg).toBeCloseTo(original.phiDeg, 5);
    }
  });

  it('performs a Bloch <-> Cartesian round trip and measures angular distance', () => {
    const a = { thetaDeg: 90, phiDeg: 0 };
    const b = { thetaDeg: 90, phiDeg: 180 };
    expect(blochAngularDistanceDeg(a, b)).toBeCloseTo(180, 5);

    const north = { thetaDeg: 0, phiDeg: 0 };
    expect(blochAngularDistanceDeg(north, a)).toBeCloseTo(90, 5);

    const pt = { thetaDeg: 62, phiDeg: 215 };
    const back = cartesianToBloch(blochToCartesian(pt));
    expect(back.thetaDeg).toBeCloseTo(pt.thetaDeg, 5);
    expect(back.phiDeg).toBeCloseTo(pt.phiDeg, 5);
  });
});

describe('Two-qubit product grid and Bell-pair sampler', () => {
  it('computes product grid as exact outer product summing to 1', () => {
    const grid = productProbabilities(0.7, 0.4);
    expect(grid.p00).toBeCloseTo(0.28, 6);
    expect(grid.p01).toBeCloseTo(0.42, 6);
    expect(grid.p10).toBeCloseTo(0.12, 6);
    expect(grid.p11).toBeCloseTo(0.18, 6);
    expect(grid.p00 + grid.p01 + grid.p10 + grid.p11).toBeCloseTo(1, 6);
  });

  it('Bell sampler always returns equal bits with ~50/50 split over 10,000 samples', () => {
    // Deterministic LCG so the test is 100% reproducible while testing statistical behavior
    let seed = 1337;
    const lcg = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const single0 = sampleBellPair(() => 0.1);
    const single1 = sampleBellPair(() => 0.9);
    expect(single0).toEqual([0, 0]);
    expect(single1).toEqual([1, 1]);

    const batch = sampleBellPairs(10000, lcg);
    expect(batch.agreed).toBe(10000);
    expect(batch.aliceZeros).toBe(batch.bobZeros);
    expect(batch.aliceOnes).toBe(batch.bobOnes);
    expect(batch.aliceZeros).toBeGreaterThan(4750);
    expect(batch.aliceZeros).toBeLessThan(5250);
  });
});
