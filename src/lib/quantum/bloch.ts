export interface Complex {
  re: number;
  im: number;
}

export interface PolarAmplitude {
  magnitude: number;
  phaseDeg: number;
}

export interface BlochAngles {
  thetaDeg: number; // 0 (|0> north) .. 180 (|1> south)
  phiDeg: number;   // 0 .. 360 azimuthal phase
}

export interface BlochVector {
  x: number;
  y: number;
  z: number;
}

export interface BlochStateInfo {
  angles: BlochAngles;
  alpha: Complex;
  beta: Complex;
  alphaPolar: PolarAmplitude;
  betaPolar: PolarAmplitude;
  p0: number;
  p1: number;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function normalizeDeg(deg: number): number {
  const mod = ((deg % 360) + 360) % 360;
  return mod === 360 ? 0 : mod;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * Convert a polar amplitude (size at angle) to Cartesian complex form.
 */
export function polarToComplex(magnitude: number, phaseDeg: number): Complex {
  const rad = phaseDeg * DEG_TO_RAD;
  return {
    re: magnitude * Math.cos(rad),
    im: magnitude * Math.sin(rad),
  };
}

/**
 * Convert a complex number to size-and-angle polar form (angle in [0, 360)).
 */
export function complexToPolar(c: Complex): PolarAmplitude {
  const magnitude = Math.hypot(c.re, c.im);
  if (magnitude < 1e-12) {
    return { magnitude: 0, phaseDeg: 0 };
  }
  return {
    magnitude,
    phaseDeg: normalizeDeg(Math.atan2(c.im, c.re) * RAD_TO_DEG),
  };
}

/**
 * Signed real amplitudes from an angle gamma on the 2D unit circle (degrees).
 * gamma = 0 -> (1, 0); gamma = 90 -> (0, 1); gamma = 180 -> (-1, 0); gamma = 270 -> (0, -1).
 */
export function signedUnitCircleState(gammaDeg: number): {
  alpha: number;
  beta: number;
  p0: number;
  p1: number;
} {
  const rad = gammaDeg * DEG_TO_RAD;
  const alpha = Math.cos(rad);
  const beta = Math.sin(rad);
  return {
    alpha,
    beta,
    p0: alpha * alpha,
    p1: beta * beta,
  };
}

/**
 * Convert Bloch sphere angles (thetaDeg in [0,180], phiDeg in [0,360)) to qubit amplitudes.
 * Uses the convention: |psi> = cos(theta/2)|0> + e^{i*phi} sin(theta/2)|1>.
 */
export function blochToAmplitudes(angles: BlochAngles): BlochStateInfo {
  const thetaDeg = clamp(angles.thetaDeg, 0, 180);
  const phiDeg = normalizeDeg(angles.phiDeg);

  const halfTheta = (thetaDeg * DEG_TO_RAD) / 2;
  const alphaMag = Math.cos(halfTheta);
  const betaMag = Math.sin(halfTheta);

  const alpha: Complex = { re: alphaMag, im: 0 };
  const beta: Complex = polarToComplex(betaMag, phiDeg);

  const p0 = alphaMag * alphaMag;
  const p1 = Math.max(0, 1 - p0);

  return {
    angles: { thetaDeg, phiDeg },
    alpha,
    beta,
    alphaPolar: { magnitude: alphaMag, phaseDeg: 0 },
    betaPolar: { magnitude: betaMag, phaseDeg: betaMag < 1e-9 ? 0 : phiDeg },
    p0,
    p1,
  };
}

/**
 * Convert normalized (or unnormalized) complex amplitudes (alpha, beta) back to Bloch angles.
 * Global phase is removed so alpha is real non-negative.
 */
export function amplitudesToBloch(alphaIn: Complex, betaIn: Complex): BlochAngles {
  const norm = Math.hypot(alphaIn.re, alphaIn.im, betaIn.re, betaIn.im);
  if (norm < 1e-12) {
    return { thetaDeg: 0, phiDeg: 0 };
  }

  const aRe = alphaIn.re / norm;
  const aIm = alphaIn.im / norm;
  const bRe = betaIn.re / norm;
  const bIm = betaIn.im / norm;

  const alphaMag = clamp(Math.hypot(aRe, aIm), 0, 1);
  const thetaDeg = 2 * Math.acos(alphaMag) * RAD_TO_DEG;

  if (alphaMag < 1e-9 || Math.hypot(bRe, bIm) < 1e-9) {
    return { thetaDeg, phiDeg: 0 };
  }

  // Rotate beta by -arg(alpha): beta * conj(alpha) / |alpha|
  const relRe = (bRe * aRe + bIm * aIm) / alphaMag;
  const relIm = (bIm * aRe - bRe * aIm) / alphaMag;
  const phiDeg = normalizeDeg(Math.atan2(relIm, relRe) * RAD_TO_DEG);

  return { thetaDeg, phiDeg };
}

/**
 * Physics Bloch Cartesian vector: z = +1 is |0>, z = -1 is |1>.
 */
export function blochToCartesian(angles: BlochAngles): BlochVector {
  const theta = clamp(angles.thetaDeg, 0, 180) * DEG_TO_RAD;
  const phi = normalizeDeg(angles.phiDeg) * DEG_TO_RAD;
  const sinT = Math.sin(theta);
  return {
    x: sinT * Math.cos(phi),
    y: sinT * Math.sin(phi),
    z: Math.cos(theta),
  };
}

/**
 * Convert a physics Bloch Cartesian point (x, y, z) back into Bloch angles.
 */
export function cartesianToBloch(v: BlochVector): BlochAngles {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-12) {
    return { thetaDeg: 0, phiDeg: 0 };
  }
  const nx = v.x / len;
  const ny = v.y / len;
  const nz = clamp(v.z / len, -1, 1);
  const thetaDeg = Math.acos(nz) * RAD_TO_DEG;
  const xyLen = Math.hypot(nx, ny);
  const phiDeg = xyLen < 1e-6 ? 0 : normalizeDeg(Math.atan2(ny, nx) * RAD_TO_DEG);
  return { thetaDeg, phiDeg };
}

/**
 * Great-circle angular distance in degrees between two points on the Bloch sphere.
 */
export function blochAngularDistanceDeg(a: BlochAngles, b: BlochAngles): number {
  const va = blochToCartesian(a);
  const vb = blochToCartesian(b);
  const dot = clamp(va.x * vb.x + va.y * vb.y + va.z * vb.z, -1, 1);
  return Math.acos(dot) * RAD_TO_DEG;
}

/**
 * Sample a computational-basis measurement (0 or 1) from Bloch angles.
 */
export function measureBlochState(
  angles: BlochAngles,
  rng: () => number = Math.random,
): 0 | 1 {
  const { p0 } = blochToAmplitudes(angles);
  return rng() < p0 ? 0 : 1;
}
