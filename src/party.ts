import { S, css, glow, gy, raw, sc } from './scene';
import { BENCH_X } from './events';
import { type HairStyle, drawHairBack, drawHead } from './toon';
import { trees } from './trees';
import { type RGB, env, hash, lerp } from './util';

// 21 September: a birthday party in the garden, dancing to the band in audio.ts.

const TAU = Math.PI * 2;
const BRIGHT: RGB[] = [
  [240, 70, 90],
  [250, 190, 50],
  [70, 180, 240],
  [120, 210, 110],
  [190, 110, 240],
  [250, 130, 50],
];

export const partyLevel = (): number => env(S.d, 27.05, 28, 0.3);

/** 1 on the beat, falling away until the next one. */
const pulse = (): number => Math.exp(-(S.beat % 1) * 5);

function ellipse(x: number, y: number, rx: number, ry: number): void {
  S.ctx.beginPath();
  S.ctx.ellipse(x, y, Math.max(rx, 0.01), Math.max(ry, 0.01), 0, 0, TAU);
}

function bunting(x1: number, y1: number, x2: number, y2: number, sag: number, text: string, a: number): void {
  const { ctx, u, time } = S;
  const n = Math.max(text.length, Math.round(Math.hypot(x2 - x1, y2 - y1) / (26 * u)));
  const at = (t: number): [number, number] => [
    lerp(x1, x2, t),
    lerp(y1, y2, t) + sag * 4 * t * (1 - t) + Math.sin(time * 1.3 + t * 5) * 3 * u * Math.sin(t * Math.PI),
  ];
  ctx.strokeStyle = css([240, 236, 220], a);
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) ctx.lineTo(...at(i / 24));
  ctx.stroke();
  const size = Math.min(22 * u, (Math.hypot(x2 - x1, y2 - y1) / n) * 0.92);
  ctx.font = `700 ${size * 0.62}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at((i + 0.08) / n);
    const [bx, by] = at((i + 0.92) / n);
    const mx = (ax + bx) / 2 + Math.sin(time * 2 + i) * 1.5 * u;
    const my = (ay + by) / 2 + size * 1.15;
    ctx.fillStyle = css(BRIGHT[i % BRIGHT.length]!, a);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(mx, my);
    ctx.fill();
    const ch = text[i];
    if (ch !== undefined && ch !== ' ') {
      ctx.fillStyle = raw([255, 255, 255], a);
      ctx.fillText(ch, (ax + bx) / 2, (ay + by) / 2 + size * 0.36);
    }
  }
}

function balloons(x: number, y: number, s: number, seed: number, a: number): void {
  const { ctx, time } = S;
  for (let i = 0; i < 3; i++) {
    const sway = Math.sin(time * 1.1 + seed + i * 2) * 7 * s + S.wind * 8 * s;
    const bx = x + (i - 1) * 17 * s + sway;
    const by = y - (92 + (i % 2) * 20) * s + Math.cos(time * 1.4 + seed + i) * 3 * s;
    const c = BRIGHT[(seed + i * 2) % BRIGHT.length]!;
    ctx.strokeStyle = css([240, 240, 240], 0.7 * a);
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (i - 1) * 4 * s, y - 50 * s, bx, by + 20 * s);
    ctx.stroke();
    ctx.fillStyle = css(c, 0.94 * a);
    ellipse(bx, by, 15 * s, 19 * s);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx - 3 * s, by + 22 * s);
    ctx.lineTo(bx, by + 18 * s);
    ctx.lineTo(bx + 3 * s, by + 22 * s);
    ctx.fill();
    ctx.fillStyle = raw([255, 255, 255], 0.45 * a);
    ellipse(bx + 5 * s, by - 8 * s, 3.4 * s, 5.5 * s);
    ctx.fill();
  }
}

function table(): void {
  const a = partyLevel();
  if (a < 0.01) return;
  const { ctx, W, time } = S;
  const f = 0.47;
  const s = sc(f);
  const x = W * 0.69;
  const y = gy(f);
  ctx.globalAlpha = a;
  ctx.fillStyle = raw([8, 18, 20], 0.22);
  ellipse(x, y + 2 * s, 66 * s, 8 * s);
  ctx.fill();
  // Cloth.
  ctx.fillStyle = css([250, 248, 240]);
  ctx.beginPath();
  ctx.moveTo(x - 52 * s, y - 50 * s);
  ctx.lineTo(x + 52 * s, y - 50 * s);
  ctx.lineTo(x + 58 * s, y - 6 * s);
  ctx.lineTo(x - 58 * s, y - 6 * s);
  ctx.fill();
  ctx.fillStyle = css([236, 80, 100]);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const px = x - 58 * s + (i + 0.5) * 11.6 * s;
    ctx.moveTo(px + 5.8 * s, y - 6 * s);
    ctx.arc(px, y - 6 * s, 5.8 * s, 0, Math.PI);
  }
  ctx.fill();
  ctx.fillStyle = css([255, 255, 255]);
  ellipse(x, y - 50 * s, 54 * s, 7 * s);
  ctx.fill();
  // Cake: two tiers, icing, candles.
  const tier = (cy: number, w: number, h: number, c: RGB): void => {
    ctx.fillStyle = css(c);
    ctx.fillRect(x - w, cy - h, w * 2, h);
    ellipse(x, cy, w, w * 0.2);
    ctx.fill();
    ctx.fillStyle = css([255, 244, 248]);
    ellipse(x, cy - h, w, w * 0.2);
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const px = x - w + ((i + 0.5) * w) / 3;
      ctx.moveTo(px + w / 6, cy - h);
      ctx.arc(px, cy - h, w / 6, 0, Math.PI);
    }
    ctx.fill();
  };
  tier(y - 52 * s, 24 * s, 16 * s, [150, 96, 70]);
  tier(y - 70 * s, 15 * s, 13 * s, [240, 150, 180]);
  for (let i = 0; i < 5; i++) {
    const cx = x + (i - 2) * 5.6 * s;
    const cy = y - 84 * s + Math.abs(i - 2) * 0.8 * s;
    ctx.fillStyle = css(BRIGHT[i % BRIGHT.length]!);
    ctx.fillRect(cx - 1 * s, cy - 9 * s, 2 * s, 9 * s);
    const fl = 1 + 0.2 * Math.sin(time * 12 + i * 2);
    glow(cx, cy - 12 * s, 9 * s, [255, 200, 90], 0.7 * a);
    ctx.fillStyle = raw([255, 226, 120], a);
    ellipse(cx, cy - 12 * s, 1.6 * s, 3.2 * s * fl);
    ctx.fill();
  }
  // Presents under the table's edge.
  for (const [px, w, h, c, r] of [
    [-78, 18, 16, 2, 1],
    [-96, 13, 22, 4, 0],
    [76, 16, 14, 3, 5],
  ] as const) {
    ctx.fillStyle = css(BRIGHT[c]!);
    ctx.fillRect(x + (px - w) * s, y - h * s, w * 2 * s, h * s);
    ctx.fillStyle = css(BRIGHT[r]!);
    ctx.fillRect(x + (px - 2) * s, y - h * s, 4 * s, h * s);
    ctx.fillRect(x + (px - w) * s, y - h * 0.6 * s, w * 2 * s, 3.4 * s);
  }
  balloons(x + 54 * s, y - 48 * s, s, 1, 1);
  ctx.globalAlpha = 1;
}

function boombox(): void {
  const a = partyLevel();
  if (a < 0.01) return;
  const { ctx, W, time } = S;
  const f = 0.5;
  const s = sc(f);
  const x = W * 0.36;
  const y = gy(f);
  const p = pulse();
  ctx.globalAlpha = a;
  ctx.fillStyle = raw([8, 18, 20], 0.25);
  ellipse(x, y + 2 * s, 44 * s, 5 * s);
  ctx.fill();
  ctx.strokeStyle = css([60, 60, 70]);
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.roundRect(x - 26 * s, y - 50 * s, 52 * s, 16 * s, 6 * s);
  ctx.stroke();
  ctx.fillStyle = css([52, 54, 66]);
  ctx.beginPath();
  ctx.roundRect(x - 40 * s, y - 40 * s, 80 * s, 40 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = css([200, 204, 214]);
  ctx.fillRect(x - 11 * s, y - 34 * s, 22 * s, 9 * s);
  for (const side of [-1, 1]) {
    const r = (12 + p * 2.6) * s;
    ctx.fillStyle = css([24, 24, 30]);
    ellipse(x + side * 24 * s, y - 19 * s, r, r);
    ctx.fill();
    ctx.fillStyle = css([120, 124, 140]);
    ellipse(x + side * 24 * s, y - 19 * s, r * 0.42, r * 0.42);
    ctx.fill();
  }
  // Notes drifting up out of it.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 6; i++) {
    const t = (time * 0.32 + i / 6) % 1;
    ctx.font = `${(16 + (i % 3) * 5) * s}px system-ui, sans-serif`;
    ctx.fillStyle = css(BRIGHT[i % BRIGHT.length]!, (1 - t) * a);
    ctx.fillText(
      i % 2 === 0 ? '♪' : '♫',
      x + Math.sin(t * 6 + i * 2) * 26 * s + (i - 2.5) * 10 * s,
      y - 56 * s - t * 130 * s,
    );
  }
  ctx.globalAlpha = 1;
}

const DANCERS: { x: number; f: number; shirt: RGB; legs: RGB; skin: RGB; hair: RGB; ph: number; h: number }[] = [
  {
    x: 0.265,
    f: 0.63,
    shirt: [240, 70, 90],
    legs: [50, 60, 110],
    skin: [236, 190, 160],
    hair: [70, 44, 30],
    ph: 0,
    h: 1,
  },
  {
    x: 0.5,
    f: 0.57,
    shirt: [250, 190, 50],
    legs: [60, 60, 70],
    skin: [170, 118, 84],
    hair: [24, 20, 20],
    ph: 1,
    h: 1.06,
  },
  {
    x: 0.63,
    f: 0.68,
    shirt: [70, 180, 240],
    legs: [236, 236, 240],
    skin: [240, 200, 170],
    hair: [210, 160, 70],
    ph: 0.5,
    h: 0.94,
  },
  {
    x: 0.8,
    f: 0.66,
    shirt: [190, 110, 240],
    legs: [40, 80, 80],
    skin: [200, 150, 110],
    hair: [120, 60, 30],
    ph: 1.5,
    h: 1.02,
  },
  {
    x: 0.565,
    f: 0.88,
    shirt: [120, 210, 110],
    legs: [90, 60, 50],
    skin: [236, 190, 160],
    hair: [40, 30, 30],
    ph: 0.25,
    h: 0.72,
  },
];

const STYLES: HairStyle[] = ['short', 'curly', 'long', 'pony', 'short'];

function dancer(dn: (typeof DANCERS)[number]): void {
  const a = partyLevel();
  if (a < 0.01) return;
  const { ctx, W } = S;
  const s = sc(dn.f) * dn.h * 1.05;
  const b = S.beat + dn.ph;
  const bounce = Math.abs(Math.sin(b * Math.PI)) * 7 * s;
  const lean = Math.sin(b * Math.PI) * 5 * s;
  const x = W * dn.x + Math.sin(b * Math.PI * 0.5) * 10 * s;
  const y = gy(dn.f);
  const hip = y - 44 * s + bounce * 0.5;
  const neck = hip - 38 * s - bounce * 0.3;
  ctx.globalAlpha = a;
  ctx.fillStyle = raw([8, 18, 20], 0.25);
  ellipse(x, y + 2 * s, 20 * s, 4 * s);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Legs: feet stay put, knees take the bounce.
  ctx.strokeStyle = css(dn.legs);
  ctx.lineWidth = 8 * s;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(x + lean + side * 5 * s, hip);
    ctx.lineTo(x + side * (11 * s + bounce * 0.5), (hip + y) / 2);
    ctx.lineTo(x + side * 9 * s, y);
  }
  ctx.stroke();
  // Arms: one up, one out, swapping every beat.
  const up = Math.floor(b) % 2 === 0 ? 1 : -1;
  const swing = Math.sin(b * TAU) * 6 * s;
  ctx.strokeStyle = css(dn.skin);
  ctx.lineWidth = 6 * s;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const high = side === up;
    const sx = x + lean * 1.3 + side * 11 * s;
    const sy = neck + 6 * s;
    ctx.moveTo(sx, sy);
    if (high) {
      ctx.lineTo(sx + side * 12 * s, sy - 10 * s + swing);
      ctx.lineTo(sx + side * 9 * s + swing, sy - 34 * s);
    } else {
      ctx.lineTo(sx + side * 13 * s, sy + 12 * s);
      ctx.lineTo(sx + side * 24 * s + swing, sy + 6 * s - swing);
    }
  }
  ctx.stroke();
  // Hair down the back first, then the body over it, then the head.
  const hx = x + lean * 1.5;
  const hy = neck - 12 * s;
  const who = DANCERS.indexOf(dn);
  const face = { skin: dn.skin, hair: dn.hair, style: STYLES[who % STYLES.length]! };
  const turn = Math.sin(b * Math.PI * 0.5) * 0.7;
  drawHairBack(css, hx, hy, 14 * s, face, { turn, seed: who + 20 });
  const tx = x + lean * 1.3;
  ctx.fillStyle = css(dn.shirt);
  ctx.beginPath();
  ctx.moveTo(tx - 13 * s, neck + 4 * s);
  ctx.quadraticCurveTo(tx, neck - 2 * s, tx + 13 * s, neck + 4 * s);
  ctx.quadraticCurveTo(x + lean + 11 * s, (neck + hip) / 2, x + lean + 10 * s, hip + 2 * s);
  ctx.lineTo(x + lean - 10 * s, hip + 2 * s);
  ctx.quadraticCurveTo(x + lean - 11 * s, (neck + hip) / 2, tx - 13 * s, neck + 4 * s);
  ctx.fill();
  drawHead(css, hx, hy, 14 * s, face, {
    turn: Math.sin(b * Math.PI * 0.5) * 0.7,
    mouth: Math.floor(b / 4) % 2 === 0 ? 'grin' : 'smile',
    seed: who + 20,
  });
  // A party hat.
  ctx.fillStyle = css(BRIGHT[(Math.round(dn.ph * 4) + 1) % BRIGHT.length]!);
  ctx.beginPath();
  ctx.moveTo(hx - 8 * s, hy - 12 * s);
  ctx.lineTo(hx + 1 * s, hy - 38 * s);
  ctx.lineTo(hx + 9 * s, hy - 12 * s);
  ctx.fill();
  ctx.fillStyle = css([255, 255, 255]);
  ellipse(hx + 1 * s, hy - 38 * s, 3 * s, 3 * s);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Bunting, the mirror ball, its lights and the confetti: all in front of the trees. */
export function drawPartyAir(): void {
  const a = partyLevel();
  if (a < 0.01) return;
  const { ctx, W, H, u, time } = S;
  const birch = trees[0]!;
  const maple = trees[1]!;
  const oak = trees[2]!;
  const linden = trees[3]!;

  // Light thrown around by the mirror ball.
  // It hangs on a cord from a real bough of the maple: the one nearest to where we want it.
  const wantX = maple.x + 105 * maple.unit;
  const wantY = maple.y - 250 * maple.unit;
  let hookX = wantX;
  let hookY = wantY;
  let best = Infinity;
  for (const lv of maple.levels.slice(2, 5)) {
    for (const sg of lv.segs) {
      for (const t of [0.5, 1]) {
        const px = lerp(sg.x1, sg.x2, t);
        const py = lerp(sg.y1, sg.y2, t);
        const dist = Math.hypot(px - wantX, py - wantY);
        if (dist < best) {
          best = dist;
          hookX = px;
          hookY = py;
        }
      }
    }
  }
  const cord = 52 * u;
  const swing = Math.sin(time * 0.9) * 0.05 + S.wind * 0.04;
  const bx = hookX + Math.sin(swing) * cord;
  const by = hookY + Math.cos(swing) * cord;
  for (let i = 0; i < 16; i++) {
    const ang = time * 0.7 + (i / 16) * TAU;
    const far = 0.5 + 0.5 * hash(i);
    const lx = W * 0.5 + Math.cos(ang) * W * 0.46 * far;
    const ly = gy(0.5) + Math.sin(ang) * (H - S.hy) * 0.46 * far;
    const r = (30 + 26 * (0.5 + 0.5 * Math.sin(ang))) * u;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.scale(1, 0.4);
    ctx.translate(-lx, -ly);
    glow(lx, ly, r, BRIGHT[i % BRIGHT.length]!, (0.34 + 0.2 * pulse()) * a);
    ctx.restore();
  }

  bunting(linden.x, linden.y - 190 * linden.unit, maple.x, maple.y - 215 * maple.unit, 34 * u, '', a);
  bunting(maple.x, maple.y - 215 * maple.unit, birch.x, birch.y - 200 * birch.unit, 40 * u, 'HAPPY BIRTHDAY', a);
  bunting(birch.x, birch.y - 200 * birch.unit, oak.x, oak.y - 200 * oak.unit, 44 * u, '', a);

  // The ball itself.
  const r = 19 * u;
  ctx.globalAlpha = a;
  ctx.strokeStyle = css([60, 60, 60]);
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.moveTo(hookX, hookY);
  ctx.lineTo(bx, by - r);
  ctx.stroke();
  const g = ctx.createRadialGradient(bx + r * 0.35, by - r * 0.4, r * 0.1, bx, by, r);
  g.addColorStop(0, css([255, 255, 255]));
  g.addColorStop(0.5, css([176, 186, 204]));
  g.addColorStop(1, css([84, 92, 116]));
  ctx.fillStyle = g;
  ellipse(bx, by, r, r);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = raw([30, 36, 56], 0.4);
  ctx.lineWidth = 0.8 * u;
  ctx.beginPath();
  for (let i = -3; i <= 3; i++) {
    ctx.moveTo(bx - r, by + (i * r) / 3.5);
    ctx.lineTo(bx + r, by + (i * r) / 3.5);
    const off = ((i * r) / 3.5 + ((time * 9 * u) % (r / 3.5)) + r) % (2 * r);
    ctx.moveTo(bx - r + off, by - r);
    ctx.lineTo(bx - r + off, by + r);
  }
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
  for (let i = 0; i < 5; i++) {
    const k = Math.floor(time * 6 + i * 1.7);
    glow(bx + (hash(k + i) - 0.5) * r * 1.6, by + (hash(k + i * 7) - 0.5) * r * 1.6, 13 * u, [255, 255, 255], 0.8 * a);
  }

  // Confetti.
  for (let i = 0; i < 150; i++) {
    const z = 0.5 + hash(i) * 0.5;
    const x = ((hash(i + 300) + Math.sin(time * 0.6 + i) * 0.02 + 1) % 1) * W;
    const y = ((hash(i + 600) + time * 0.07 * z) % 1) * (H + 20) - 10;
    const spin = time * (2 + hash(i + 900) * 4) + i;
    const w = 7 * u * z;
    ctx.fillStyle = css(BRIGHT[i % BRIGHT.length]!, a);
    ctx.beginPath();
    ctx.ellipse(x, y, w, Math.max(0.6, w * 0.5 * Math.abs(Math.sin(spin))), spin * 0.4, 0, TAU);
    ctx.fill();
  }
}

export const partyActors: { f: number; draw: () => void }[] = [
  { f: 0.47, draw: table },
  { f: 0.5, draw: boombox },
  {
    f: 0.401,
    draw: () => {
      const a = partyLevel();
      if (a < 0.01) return;
      const s = sc(0.4);
      S.ctx.globalAlpha = a;
      balloons(S.W * BENCH_X - 58 * s, gy(0.4) - 60 * s, s, 3, 1);
      S.ctx.globalAlpha = 1;
    },
  },
  ...DANCERS.map((dn) => ({ f: dn.f, draw: () => dancer(dn) })),
];
