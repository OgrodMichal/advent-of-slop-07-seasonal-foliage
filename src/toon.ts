import { S } from './scene';
import type { RGB } from './util';

// Faces in the manner of hand-drawn animated films: a big head, very big eyes with a light in them,
// soft dark eyes, a blush, and hair with a sweep to it. Nobody in particular.

export type HairStyle = 'short' | 'long' | 'bun' | 'curly' | 'pony' | 'bald';

export interface Face {
  skin: RGB;
  hair: RGB;
  style: HairStyle;
  eye?: RGB;
  glasses?: boolean;
  moustache?: boolean;
}

export interface Expression {
  /** -1 looking left, 1 looking right, 0 at us. */
  turn?: number;
  /** Where the eyes go beyond the turn of the head: up is negative. */
  gazeY?: number;
  mouth?: 'smile' | 'talk' | 'sing' | 'grin';
  /** Makes each face blink and chatter at its own moments. */
  seed?: number;
}

type Paint = (c: RGB, a?: number) => string;

const TAU = Math.PI * 2;
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** 1 with the eyes open, dropping to 0 for an instant every few seconds. */
const blink = (seed: number): number => {
  const t = (S.time * 0.31 + seed * 0.37) % 1;
  return t > 0.95 ? Math.abs((t - 0.975) / 0.025) : 1;
};

/**
 * The hair that hangs behind the head: long hair, a ponytail, a bun. Draw it BEFORE the body, so that it falls
 * behind the shoulders; drawn after, it lies across the chest like a beard.
 */
export function drawHairBack(paint: Paint, x: number, y: number, r: number, face: Face, ex: Expression = {}): void {
  const { ctx, time } = S;
  const turn = ex.turn ?? 0;
  const seed = ex.seed ?? 0;
  const fx = turn * r * 0.22;
  const hairDark = shade(face.hair, 0.78);
  if (face.style === 'long') {
    ctx.fillStyle = paint(hairDark);
    ctx.beginPath();
    ctx.moveTo(x - r * 1.12, y - r * 0.2);
    ctx.bezierCurveTo(x - r * 1.45, y + r * 0.9, x - r * 1.25, y + r * 1.6, x - r * 0.9 - fx, y + r * 1.6);
    ctx.lineTo(x + r * 0.9 - fx, y + r * 1.6);
    ctx.bezierCurveTo(x + r * 1.25, y + r * 1.6, x + r * 1.45, y + r * 0.9, x + r * 1.12, y - r * 0.2);
    ctx.fill();
  } else if (face.style === 'pony') {
    const side = turn >= 0 ? -1 : 1;
    const swing = Math.sin(time * 2.4 + seed) * r * 0.12;
    ctx.fillStyle = paint(hairDark);
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.7, y - r * 0.7);
    ctx.bezierCurveTo(
      x + side * r * 1.9,
      y - r * 0.8,
      x + side * r * 1.7 + swing,
      y + r * 0.9,
      x + side * r * 1.15 + swing,
      y + r * 1.25,
    );
    ctx.bezierCurveTo(
      x + side * r * 1.2,
      y + r * 0.4,
      x + side * r * 1.0,
      y - r * 0.1,
      x + side * r * 0.7,
      y - r * 0.2,
    );
    ctx.fill();
  } else if (face.style === 'bun') {
    ctx.fillStyle = paint(hairDark);
    ctx.beginPath();
    ctx.ellipse(x - fx * 0.5, y - r * 1.2, r * 0.46, r * 0.42, 0, 0, TAU);
    ctx.fill();
  }
}

export function drawHead(paint: Paint, x: number, y: number, r: number, face: Face, ex: Expression = {}): void {
  const { ctx, time } = S;
  const turn = ex.turn ?? 0;
  const seed = ex.seed ?? 0;
  const fx = turn * r * 0.22;
  const hairDark = shade(face.hair, 0.78);
  const oval = (cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1): void => {
    ctx.fillStyle = paint(c, a);
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(rx, 0.01), Math.max(ry, 0.01), 0, 0, TAU);
    ctx.fill();
  };

  // Ears, then the face: a soft oval, a little narrower at the chin.
  for (const side of [-1, 1])
    oval(x + side * r * 0.98 - fx * 0.5, y + r * 0.12, r * 0.17, r * 0.24, shade(face.skin, 0.9));
  ctx.fillStyle = paint(face.skin);
  ctx.beginPath();
  ctx.moveTo(x - r, y - r * 0.1);
  ctx.bezierCurveTo(x - r, y - r * 1.35, x + r, y - r * 1.35, x + r, y - r * 0.1);
  ctx.bezierCurveTo(x + r, y + r * 0.75, x + r * 0.45 + fx * 0.4, y + r * 1.12, x + fx * 0.4, y + r * 1.12);
  ctx.bezierCurveTo(x - r * 0.45 + fx * 0.4, y + r * 1.12, x - r, y + r * 0.75, x - r, y - r * 0.1);
  ctx.fill();

  // Blush.
  for (const side of [-1, 1]) oval(x + side * r * 0.58 + fx, y + r * 0.5, r * 0.2, r * 0.13, [244, 130, 130], 0.3);

  // Eyes: small, dark and soft, set low on the face. No whites: at this size they only stare.
  const open = blink(seed);
  const eyeY = y + r * 0.16 + (ex.gazeY ?? 0) * r * 0.05;
  const happy = ex.mouth === 'grin';
  const ink: RGB = [58, 40, 38];
  for (const side of [-1, 1]) {
    const cx = x + side * r * 0.36 + fx + turn * r * 0.04;
    if (happy || open < 0.4) {
      // Laughing, or mid-blink: a little arch.
      ctx.strokeStyle = paint(ink);
      ctx.lineWidth = Math.max(0.7, r * 0.08);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (happy) {
        ctx.moveTo(cx - r * 0.13, eyeY + r * 0.04);
        ctx.quadraticCurveTo(cx, eyeY - r * 0.14, cx + r * 0.13, eyeY + r * 0.04);
      } else {
        ctx.moveTo(cx - r * 0.12, eyeY);
        ctx.lineTo(cx + r * 0.12, eyeY);
      }
      ctx.stroke();
    } else {
      oval(cx, eyeY, r * 0.115, r * 0.165, ink);
      oval(cx - r * 0.035, eyeY - r * 0.06, r * 0.04, r * 0.045, [255, 255, 255], 0.9);
    }
    // A light brow, lifted a little when singing.
    ctx.strokeStyle = paint(shade(face.hair, 0.7), 0.7);
    ctx.lineWidth = Math.max(0.5, r * 0.055);
    ctx.lineCap = 'round';
    const lift = ex.mouth === 'sing' ? r * 0.07 : 0;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.14, eyeY - r * 0.34 - lift);
    ctx.quadraticCurveTo(cx, eyeY - r * 0.41 - lift, cx + r * 0.14, eyeY - r * 0.34 - lift);
    ctx.stroke();
  }
  if (face.glasses) {
    ctx.strokeStyle = paint([150, 120, 110], 0.8);
    ctx.lineWidth = Math.max(0.5, r * 0.045);
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const cx = x + side * r * 0.36 + fx;
      ctx.moveTo(cx + r * 0.25, eyeY);
      ctx.arc(cx, eyeY, r * 0.25, 0, TAU);
    }
    ctx.stroke();
  }

  // Mouth: small.
  const mx = x + fx * 1.1;
  const my = y + r * 0.6;
  const mouth = ex.mouth ?? 'smile';
  if (mouth === 'talk' || mouth === 'sing') {
    const gape =
      mouth === 'sing'
        ? 0.7 + 0.3 * Math.sin(time * 2.2)
        : 0.25 + 0.75 * Math.abs(Math.sin(time * 8 + seed * 3) * Math.sin(time * 2.7 + seed));
    oval(mx, my + r * 0.04, r * (mouth === 'sing' ? 0.1 : 0.12), r * 0.14 * gape, [150, 66, 70]);
  } else {
    const wide = happy ? 0.24 : 0.17;
    ctx.strokeStyle = paint([170, 76, 76]);
    ctx.lineWidth = Math.max(0.6, r * 0.065);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx - r * wide, my - r * 0.02);
    ctx.quadraticCurveTo(mx, my + r * (happy ? 0.22 : 0.14), mx + r * wide, my - r * 0.02);
    ctx.stroke();
  }
  if (face.moustache) {
    ctx.fillStyle = paint(face.hair);
    ctx.beginPath();
    ctx.moveTo(mx, my - r * 0.22);
    ctx.quadraticCurveTo(mx + r * 0.4, my - r * 0.3, mx + r * 0.5, my - r * 0.02);
    ctx.quadraticCurveTo(mx + r * 0.2, my - r * 0.12, mx, my - r * 0.1);
    ctx.quadraticCurveTo(mx - r * 0.2, my - r * 0.12, mx - r * 0.5, my - r * 0.02);
    ctx.quadraticCurveTo(mx - r * 0.4, my - r * 0.3, mx, my - r * 0.22);
    ctx.fill();
  }

  // Hair over the brow: a cap with a sweep to one side.
  if (face.style === 'bald') {
    for (const side of [-1, 1]) oval(x + side * r * 0.98, y - r * 0.2, r * 0.2, r * 0.42, face.hair);
    return;
  }
  const part = turn >= 0 ? -1 : 1;
  ctx.fillStyle = paint(face.hair);
  ctx.beginPath();
  ctx.moveTo(x - r * 1.08, y - r * 0.02);
  ctx.bezierCurveTo(x - r * 1.2, y - r * 1.55, x + r * 1.2, y - r * 1.55, x + r * 1.08, y - r * 0.02);
  ctx.bezierCurveTo(x + r * 1.0, y - r * 0.5, x + r * 0.8, y - r * 0.72, x + part * r * 0.3 + r * 0.55, y - r * 0.78);
  ctx.quadraticCurveTo(x + part * r * 0.3 + fx, y - r * 0.38, x + part * r * 0.3 - r * 0.6, y - r * 0.74);
  ctx.bezierCurveTo(x - r * 0.85, y - r * 0.7, x - r * 1.0, y - r * 0.5, x - r * 1.08, y - r * 0.02);
  ctx.fill();
  if (face.style === 'curly') {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1.02 + (i / 6) * 0.96);
      oval(
        x + Math.cos(a) * r * 1.02,
        y - r * 0.18 + Math.sin(a) * r * 1.05,
        r * 0.36,
        r * 0.34,
        i % 2 ? face.hair : hairDark,
      );
    }
  }
  // A highlight along the sweep.
  ctx.strokeStyle = paint([255, 255, 255], 0.28);
  ctx.lineWidth = Math.max(0.6, r * 0.09);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.5, y - r * 1.0);
  ctx.quadraticCurveTo(x, y - r * 1.22, x + r * 0.5, y - r * 1.0);
  ctx.stroke();
}
