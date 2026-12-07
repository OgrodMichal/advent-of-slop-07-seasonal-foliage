import { S, css, glow, gy, raw, sc } from './scene';

import { BENCH_X } from './events';
import { type Face, drawHairBack, drawHead } from './toon';
import { SPRUCE_F, SPRUCE_X } from './trees';
import { type RGB, env, lerp, smooth } from './util';

// Things that people make do not just appear: somebody comes out of the cottage carrying them, sets them
// down, and goes back in. (What grows, grows by itself.) Like everything else this follows the date, so
// scrolling walks them, and scrolling back walks them backwards.

const TAU = Math.PI * 2;

/** People out at night are picked out a little by the light from the windows, or they would be lost. */
const lit = (c: RGB, a = 1): string =>
  css([c[0] * (1 + S.night * 0.9), c[1] * (1 + S.night * 0.8), c[2] * (1 + S.night * 0.6)], a);

/** Where the cottage door is; main.ts keeps it up to date. */
export const door = { x: 0, f: 0 };

type Item = 'pie' | 'lantern' | 'candle' | 'flag' | 'lights';

interface Leg {
  from: number;
  to: number;
  /** Walking out to the spot, or back to the door. */
  out: boolean;
  carrying: boolean;
}

interface Errand {
  /** The way there from the door, as [share of the width, depth]: it keeps to the path and round the trees. */
  via: [number, number][];
  /** The spot: x in pixels, depth. */
  spot: () => [number, number];
  item: Item;
  coat: RGB;
  legs: Leg[];
}

const leg = (from: number, to: number, out: boolean, carrying: boolean): Leg => ({ from, to, out, carrying });

const ERRANDS: Errand[] = [
  {
    // Somebody lights the pumpkins: down the path, then across the lawn to stand beside them.
    via: [
      [0.255, 0.2],
      [0.33, 0.3],
      [0.413, 0.4],
      [0.47, 0.5],
      [0.4, 0.63],
    ],
    spot: () => [S.W * 0.335, 0.735],
    item: 'candle',
    coat: [150, 70, 160],
    legs: [leg(66.6, 67.02, true, true), leg(67.1, 67.45, false, false)],
  },
  {
    // Candles for All Saints', and their glasses collected afterwards.
    via: [
      [0.255, 0.2],
      [0.33, 0.3],
      [0.413, 0.4],
      [0.487, 0.5],
      [0.56, 0.6],
    ],
    spot: () => [S.W * 0.672, 0.645],
    item: 'lantern',
    coat: [70, 80, 110],
    legs: [
      leg(68.02, 68.42, true, true),
      leg(68.5, 68.85, false, false),
      leg(69.0, 69.2, true, false),
      leg(69.22, 69.5, false, true),
    ],
  },
  {
    // The flag goes up by the door, and comes down the next evening.
    via: [],
    spot: () => [door.x + 40 * sc(door.f) * 1.95, door.f + 0.012],
    item: 'flag',
    coat: [180, 50, 60],
    legs: [
      leg(77.82, 78.02, true, true),
      leg(78.08, 78.24, false, false),
      leg(78.96, 79.1, true, false),
      leg(79.12, 79.3, false, true),
    ],
  },
  {
    // The Thanksgiving pie, put out on the end of the bench to cool and fetched in again.
    via: [
      [0.255, 0.2],
      [0.33, 0.3],
      [0.413, 0.4],
    ],
    spot: () => [S.W * BENCH_X - 78 * sc(0.4), 0.415],
    item: 'pie',
    coat: [200, 110, 60],
    legs: [
      leg(92.6, 93.03, true, true),
      leg(93.1, 93.45, false, false),
      leg(93.86, 94.1, true, false),
      leg(94.12, 94.4, false, true),
    ],
  },
  {
    // A box of fairy lights for the spruce: along the back of the garden, behind the maple and the birch.
    via: [
      [0.24, 0.135],
      [0.45, 0.15],
    ],
    spot: () => [S.W * SPRUCE_X - 100 * sc(SPRUCE_F) * 1.5, 0.165],
    item: 'lights',
    coat: [60, 130, 110],
    legs: [leg(102.1, 102.5, true, true), leg(102.95, 103.3, false, false)],
  },
];

function ellipse(x: number, y: number, rx: number, ry: number): void {
  S.ctx.beginPath();
  S.ctx.ellipse(x, y, Math.max(rx, 0.01), Math.max(ry, 0.01), 0, 0, TAU);
}

function drawItem(item: Item, x: number, y: number, s: number): void {
  const { ctx, time } = S;
  if (item === 'pie') {
    ctx.fillStyle = lit([150, 150, 158]);
    ellipse(x, y + 1 * s, 15 * s, 4.4 * s);
    ctx.fill();
    ctx.fillStyle = lit([214, 160, 92]);
    ellipse(x, y - 1 * s, 14 * s, 4 * s);
    ctx.fill();
    ctx.fillStyle = lit([206, 110, 40]);
    ellipse(x, y - 1.4 * s, 11 * s, 2.8 * s);
    ctx.fill();
  } else if (item === 'lantern' || item === 'candle') {
    const flick = 0.8 + 0.2 * Math.sin(time * 9);
    glow(x, y - 8 * s, 46 * s, [255, 170, 80], 0.4 * flick);
    if (item === 'lantern') {
      ctx.fillStyle = raw([214, 60, 50], 0.95);
      ctx.beginPath();
      ctx.roundRect(x - 6 * s, y - 18 * s, 12 * s, 18 * s, 3 * s);
      ctx.fill();
    } else {
      ctx.fillStyle = raw([250, 246, 232]);
      ctx.fillRect(x - 2 * s, y - 10 * s, 4 * s, 10 * s);
    }
    ctx.fillStyle = raw([255, 236, 170], flick);
    ellipse(x, y - (item === 'lantern' ? 8 : 14) * s, 2 * s, 4 * s);
    ctx.fill();
  } else if (item === 'flag') {
    // Furled round its pole.
    ctx.strokeStyle = lit([210, 200, 180]);
    ctx.lineWidth = 2.4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 14 * s);
    ctx.lineTo(x + 4 * s, y - 56 * s);
    ctx.stroke();
    ctx.lineWidth = 7 * s;
    ctx.strokeStyle = raw([240, 240, 240]);
    ctx.beginPath();
    ctx.moveTo(x + 2.4 * s, y - 28 * s);
    ctx.lineTo(x + 3.9 * s, y - 54 * s);
    ctx.stroke();
    ctx.lineWidth = 3.4 * s;
    ctx.strokeStyle = raw([214, 24, 60]);
    ctx.beginPath();
    ctx.moveTo(x + 4.4 * s, y - 28 * s);
    ctx.lineTo(x + 5.9 * s, y - 54 * s);
    ctx.stroke();
  } else {
    ctx.fillStyle = lit([170, 128, 84]);
    ctx.fillRect(x - 13 * s, y - 14 * s, 26 * s, 16 * s);
    ctx.fillStyle = lit([130, 96, 62]);
    ctx.fillRect(x - 13 * s, y - 14 * s, 26 * s, 3 * s);
    const lamps: RGB[] = [
      [255, 80, 60],
      [255, 200, 80],
      [90, 220, 130],
      [100, 160, 255],
    ];
    lamps.forEach((c, i) => {
      const lx = x - 9 * s + i * 6 * s;
      const ly = y - 17 * s - (i % 2) * 3 * s;
      glow(lx, ly, 9 * s, c, 0.6 + 0.3 * Math.sin(time * 3 + i * 2));
      ctx.fillStyle = raw(c);
      ellipse(lx, ly, 1.8 * s, 1.8 * s);
      ctx.fill();
    });
  }
}

interface Pose {
  x: number;
  f: number;
  dir: number;
  /** How far they have walked, in strides: drives the legs. */
  step: number;
  carrying: boolean;
  alpha: number;
}

/** The point a share `k` of the way along a route, and which way the walker faces there. */
function along(pts: [number, number][], k: number): [number, number, number, number] {
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const len = Math.hypot(b[0] - a[0], (b[1] - a[1]) * (S.H - S.hy));
    lens.push(len);
    total += len;
  }
  let want = k * total;
  for (let i = 0; i < lens.length; i++) {
    const len = lens[i]!;
    if (want <= len || i === lens.length - 1) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const t = len > 0 ? Math.min(1, want / len) : 0;
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), b[0] >= a[0] ? 1 : -1, total];
    }
    want -= len;
  }
  const p = pts[0]!;
  return [p[0], p[1], 1, total];
}

function pose(e: Errand): Pose | null {
  const { d } = S;
  const first = e.legs[0]!;
  const last = e.legs[e.legs.length - 1]!;
  if (d < first.from - 0.03 || d > last.to + 0.03) return null;
  const route: [number, number][] = [
    [door.x, door.f + 0.006],
    ...e.via.map(([x, f]): [number, number] => [x * S.W, f]),
    e.spot(),
  ];
  for (let i = 0; i < e.legs.length; i++) {
    const l = e.legs[i]!;
    const next = e.legs[i + 1];
    if (d <= l.to) {
      // Indoors between two trips.
      if (d < l.from && l.out && i > 0) return null;
      const t = smooth(l.from, l.to, d);
      // An even pace, easing only into and out of the walk.
      const [x, f, dir, total] = along(route, l.out ? t : 1 - t);
      const atDoor = l.out ? smooth(l.from - 0.03, l.from + 0.02, d) : 1 - smooth(l.to - 0.02, l.to + 0.03, d);
      return { x, f, dir: l.out ? dir : -dir, step: (t * total) / (20 * S.u), carrying: l.carrying, alpha: atDoor };
    }
    if (next !== undefined && d < next.from) {
      if (!l.out) return null;
      // Standing at the spot, having just put it down (or about to pick it up).
      const [x, f, dir] = along(route, 1);
      return { x, f, dir, step: 0, carrying: false, alpha: 1 };
    }
  }
  return null;
}

function figure(
  x: number,
  y: number,
  s: number,
  dir: number,
  step: number,
  coat: RGB,
  alpha: number,
): [number, number] {
  const { ctx } = S;
  const swing = Math.sin(step * Math.PI);
  const bob = Math.abs(Math.cos(step * Math.PI)) * 2 * s;
  const hip = y - 40 * s - bob;
  const neck = hip - 36 * s;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = raw([8, 14, 20], 0.25);
  ellipse(x, y + 2 * s, 18 * s, 3.6 * s);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = lit([52, 56, 84]);
  ctx.lineWidth = 8 * s;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const reach = side * swing * 11 * s * dir;
    ctx.moveTo(x, hip);
    ctx.lineTo(x + reach * 0.5 + dir * 2 * s, (hip + y) / 2);
    ctx.lineTo(x + reach, y - Math.max(0, side * Math.cos(step * Math.PI)) * 4 * s);
  }
  ctx.stroke();
  const hx = x + dir * 3 * s;
  const hy = neck - 11 * s;
  const r = 13 * s;
  const face: Face = {
    skin: [240, 200, 170],
    hair: coat[0] > 150 ? [60, 40, 32] : [150, 90, 44],
    style: coat[1] > 100 ? 'pony' : 'short',
  };
  drawHairBack(lit, hx, hy, r, face, { turn: dir * 0.75, seed: coat[0] });
  ctx.strokeStyle = lit(coat);
  ctx.lineWidth = 21 * s;
  ctx.beginPath();
  ctx.moveTo(x, hip - 4 * s);
  ctx.lineTo(x + dir * 2 * s, neck + 9 * s);
  ctx.stroke();
  drawHead(lit, hx, hy, r, face, { turn: dir * 0.75, seed: coat[0] });
  // A woolly hat once it is cold.
  if (S.d > 60) {
    ctx.fillStyle = lit([196, 60, 64]);
    ctx.beginPath();
    ctx.arc(hx, hy - r * 0.3, r * 1.1, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = lit([240, 236, 226]);
    ctx.fillRect(hx - r * 1.14, hy - r * 0.42, r * 2.28, r * 0.3);
    ellipse(hx, hy - r * 1.45, r * 0.28, r * 0.28);
    ctx.fill();
  }
  return [neck, hip];
}

function drawErrand(e: Errand, p: Pose): void {
  const { ctx } = S;
  const s = sc(p.f) * 1.05;
  const y = gy(p.f);
  const [neck] = figure(p.x, y, s, p.dir, p.step, e.coat, p.alpha);
  // Arms: out in front around what is carried, or swinging.
  ctx.strokeStyle = lit([e.coat[0] * 0.85, e.coat[1] * 0.85, e.coat[2] * 0.85]);
  ctx.lineWidth = 6.4 * s;
  ctx.beginPath();
  const sy = neck + 12 * s;
  if (p.carrying) {
    ctx.moveTo(p.x, sy);
    ctx.lineTo(p.x + p.dir * 9 * s, sy + 12 * s);
    ctx.lineTo(p.x + p.dir * 19 * s, sy + 9 * s);
  } else {
    const swing = Math.sin(p.step * Math.PI) * 9 * s;
    ctx.moveTo(p.x, sy);
    ctx.lineTo(p.x - swing * p.dir, sy + 24 * s);
  }
  ctx.stroke();
  if (p.carrying) drawItem(e.item, p.x + p.dir * 22 * s, sy + 8 * s, s);
  ctx.globalAlpha = 1;
}

/** Whoever is building the snowman, for as long as it takes. */
function builder(): void {
  const a = env(S.d, 104.5, 111.6, 0.2);
  if (a < 0.01) return;
  const { ctx, d } = S;
  const f = 0.53;
  const s = sc(f) * 0.8;
  const busy = 1 - smooth(110.6, 111.2, d);
  const x = S.W * 0.255 + (46 + Math.sin(d * 9) * 5 * busy) * sc(f);
  const y = gy(f);
  const coat: RGB = [70, 150, 200];
  const [neck] = figure(x, y, s, -1, d * 6 * busy, coat, a);
  ctx.strokeStyle = lit([60, 128, 170]);
  ctx.lineWidth = 6.4 * s;
  ctx.beginPath();
  const reach = Math.sin(d * 18) * 4 * s * busy;
  ctx.moveTo(x, neck + 12 * s);
  ctx.lineTo(x - 13 * s, neck + (16 - 14 * (1 - busy)) * s + reach);
  ctx.lineTo(x - 24 * s, neck + (10 - 30 * (1 - busy)) * s - reach);
  ctx.stroke();
  // Mittens.
  ctx.fillStyle = lit([220, 70, 70]);
  ellipse(x - 24 * s, neck + (10 - 30 * (1 - busy)) * s - reach, 4 * s, 4 * s);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** The people out on errands right now, each with the depth they are at, for sorting among the trees. */
export function bringers(): { f: number; draw: () => void }[] {
  const out: { f: number; draw: () => void }[] = [{ f: 0.531, draw: builder }];
  for (const e of ERRANDS) {
    const p = pose(e);
    if (p !== null && p.alpha > 0.01) out.push({ f: p.f, draw: () => drawErrand(e, p) });
  }
  return out;
}
