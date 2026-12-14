import { describe, expect, it } from 'vitest';
import {
  fromDialFraction,
  fromZeroProbability,
  getProbabilities,
  measureQubit,
  normalizeAmplitudes,
  sampleMeasurements,
} from './qubit';

describe('real qubit helpers', () => {
  it('normalizes positive amplitudes to unit length and clamps negatives', () => {
    const state = normalizeAmplitudes(3, 4);
    expect(state.alpha).toBeCloseTo(0.6, 6);
    expect(state.beta).toBeCloseTo(0.8, 6);

    const clamped = normalizeAmplitudes(-2, 5);
    expect(clamped).toEqual({ alpha: 0, beta: 1 });

    const fallback = normalizeAmplitudes(0, 0);
    expect(fallback).toEqual({ alpha: 1, beta: 0 });
  });

  it('computes probabilities as amplitude squared', () => {
    const state = normalizeAmplitudes(0.6, 0.8);
    const probs = getProbabilities(state);
    expect(probs.p0).toBeCloseTo(0.36, 6);
    expect(probs.p1).toBeCloseTo(0.64, 6);
    expect(probs.p0 + probs.p1).toBeCloseTo(1, 6);
  });

  it('maps dial endpoints cleanly to |0> and |1>', () => {
    expect(getProbabilities(fromDialFraction(0))).toEqual({ p0: 1, p1: 0 });
    const end = getProbabilities(fromDialFraction(1));
    expect(end.p0).toBeCloseTo(0, 6);
    expect(end.p1).toBeCloseTo(1, 6);
  });

  it('samples 0 or 1 according to p0 threshold', () => {
    const state = fromZeroProbability(0.75);
    expect(measureQubit(state, () => 0.1)).toBe(0);
    expect(measureQubit(state, () => 0.7499)).toBe(0);
    expect(measureQubit(state, () => 0.7501)).toBe(1);
    expect(measureQubit(state, () => 0.99)).toBe(1);
  });

  it('samples exact batch counts matching deterministic rng sequence', () => {
    const state = fromZeroProbability(0.5);
    const values = [0.1, 0.2, 0.8, 0.9, 0.4];
    let idx = 0;
    const result = sampleMeasurements(state, values.length, () => {
      const next = values[idx];
      idx += 1;
      return next;
    });

    expect(result).toEqual({ zeros: 3, ones: 2 });
  });
});
