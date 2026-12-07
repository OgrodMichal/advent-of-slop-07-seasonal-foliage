import type { RGB } from './util';

/** Everything the drawing code shares for the frame being drawn. */
export const S = {
  ctx: null as unknown as CanvasRenderingContext2D,
  W: 0,
  H: 0,
  /** Size of one design unit in pixels. */
  u: 1,
  /** Y of the horizon. */
  hy: 0,
  /** Seconds since the page opened. */
  time: 0,
  /** Beats of the party music, for anything that dances. */
  beat: 0,
  /** Days since 25 August, fractional. */
  d: 0,
  /** Colour of the light falling on the garden, multiplied into every surface. */
  amb: [1, 1, 1] as RGB,
  /** Height of the sun: 0 on the horizon, negative below. */
  e: 0,
  night: 0,
  /** How much the lamps and windows are on, 0..1. */
  lights: 0,
  /** Snow lying on the ground, 0..1. */
  snow: 0,
  overcast: 0,
  wind: 0,
  sunX: 0,
  sunY: 0,
  moonX: 0,
  moonY: 0,
  moonA: 0,
};

/** A surface colour, as lit by the current light. */
export const css = (c: RGB, a = 1): string => {
  const m = S.amb;
  const r = Math.min(255, c[0] * m[0]) | 0;
  const g = Math.min(255, c[1] * m[1]) | 0;
  const b = Math.min(255, c[2] * m[2]) | 0;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
};

/** A colour that makes its own light, or the sky. */
export const raw = (c: RGB, a = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** Y on the ground for a depth of 0 (horizon) to 1 (at the viewer's feet). */
export const gy = (f: number): number => S.hy + (S.H - S.hy) * f;

/** Size of things standing at that depth. */
export const sc = (f: number): number => S.u * (0.6 + 0.8 * f);

/** Additive halo of light. */
export const glow = (x: number, y: number, r: number, c: RGB, a: number): void => {
  if (a <= 0.003 || r <= 0) return;
  const { ctx } = S;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, raw(c, a));
  g.addColorStop(0.35, raw(c, a * 0.35));
  g.addColorStop(1, raw(c, 0));
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'source-over';
};

export const WHITE: RGB = [255, 255, 255];
export const SNOW: RGB = [236, 241, 250];
