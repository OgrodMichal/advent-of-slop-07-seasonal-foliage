export type RGB = [number, number, number];

export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Smooth 0..1 step as x goes from a to b (a may be greater than b). */
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 1 between a and b, fading in and out over `fade` on either side. */
export const env = (x: number, a: number, b: number, fade: number): number =>
  smooth(a - fade, a, x) * (1 - smooth(b, b + fade, x));

export const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const scale = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

/** Piecewise linear lookup; points ascending in x. */
export const key = (x: number, pts: readonly (readonly [number, number])[]): number => {
  let prev = pts[0]!;
  if (x <= prev[0]) return prev[1];
  for (const p of pts) {
    if (x <= p[0]) return lerp(prev[1], p[1], (x - prev[0]) / (p[0] - prev[0] || 1));
    prev = p;
  }
  return prev[1];
};

export const keyC = (x: number, pts: readonly (readonly [number, RGB])[]): RGB => {
  let prev = pts[0]!;
  if (x <= prev[0]) return prev[1];
  for (const p of pts) {
    if (x <= p[0]) return mix(prev[1], p[1], (x - prev[0]) / (p[0] - prev[0] || 1));
    prev = p;
  }
  return prev[1];
};

/** Seeded random numbers, so the garden is the same garden on every visit and after every resize. */
export const rng = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** A number in 0..1 from an integer, without state. */
export const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
