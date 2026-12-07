import { S, SNOW, css, glow, gy, raw, sc } from './scene';
import { type RGB, clamp, env, hash, lerp, mix, rng, smooth } from './util';

// Short things that happen in the garden as the weeks go by. Each one is tied to its days of the year,
// and fades in and out around them, so scrolling back brings it back.

const TAU = Math.PI * 2;

function ellipse(x: number, y: number, rx: number, ry: number, rot = 0): void {
  S.ctx.beginPath();
  S.ctx.ellipse(x, y, Math.max(rx, 0.01), Math.max(ry, 0.01), rot, 0, TAU);
}

// ---------------------------------------------------------------- in the sky

function geese(): void {
  const a = env(S.d, 27, 47, 2);
  if (a < 0.01) return;
  const { ctx, W, H, u, time } = S;
  const period = 24;
  const p = (time % period) / period;
  const x0 = lerp(W * 1.15, -W * 0.25, p);
  const y0 = H * 0.16 + Math.sin(p * 3) * H * 0.03;
  ctx.strokeStyle = raw([30, 30, 40], 0.8 * a);
  ctx.lineWidth = 1.6 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 13; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const k = Math.ceil(i / 2);
    const x = x0 + k * 17 * u;
    const y = y0 + side * k * 8 * u + Math.sin(time * 0.7 + i) * 2 * u;
    const flap = Math.sin(time * 7 + i * 1.3) * 4.5 * u;
    ctx.moveTo(x - 7 * u, y - flap);
    ctx.quadraticCurveTo(x - 3 * u, y - flap * 0.2 - 1.5 * u, x, y);
    ctx.quadraticCurveTo(x + 3 * u, y - flap * 0.2 - 1.5 * u, x + 7 * u, y - flap);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5 * u, y + 0.5 * u);
  }
  ctx.stroke();
}

function bats(): void {
  const a = env(S.d, 67.05, 68, 0.3);
  if (a < 0.01) return;
  const { ctx, W, H, u, time } = S;
  ctx.fillStyle = raw([12, 8, 20], 0.9 * a);
  for (let i = 0; i < 8; i++) {
    const t = time * (0.35 + hash(i) * 0.25) + i * 9;
    const x = W * (0.5 + 0.48 * Math.sin(t * 0.9 + i)) + Math.sin(t * 3.1) * 30 * u;
    const y = H * (0.2 + 0.14 * Math.sin(t * 1.3 + i * 2)) + Math.cos(t * 4.3) * 14 * u;
    const s = (0.7 + hash(i + 40) * 0.7) * u;
    const flap = Math.sin(time * 16 + i * 2);
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(x, y - 2 * s);
      ctx.quadraticCurveTo(x + side * 8 * s, y - (8 + flap * 7) * s, x + side * 16 * s, y - flap * 6 * s);
      ctx.quadraticCurveTo(x + side * 12 * s, y + 1 * s - flap * 2 * s, x + side * 9 * s, y + 3 * s - flap * 2 * s);
      ctx.quadraticCurveTo(x + side * 6 * s, y, x + side * 4 * s, y + 4 * s);
      ctx.quadraticCurveTo(x + side * 2 * s, y + 1 * s, x, y + 4 * s);
    }
    ctx.fill();
    ellipse(x, y, 2.4 * s, 4 * s);
    ctx.fill();
  }
}

function fireworks(): void {
  const a = env(S.d, 78.1, 79, 0.25);
  if (a < 0.01) return;
  const { ctx, W, H, u, time } = S;
  const every = 0.55;
  const now = Math.floor(time / every);
  ctx.globalCompositeOperation = 'lighter';
  for (let k = now - 5; k <= now; k++) {
    const age = time - k * every;
    const life = 2.6;
    if (age < 0 || age > life) continue;
    const cx = W * (0.12 + hash(k) * 0.76);
    const cy = H * (0.1 + hash(k + 7) * 0.26);
    const red = k % 2 === 0;
    const col: RGB = red ? [255, 60, 70] : [255, 252, 244];
    const size = (110 + hash(k + 3) * 110) * u;
    const p = age / life;
    const reach = size * (1 - Math.exp(-age * 3.2));
    const fade = clamp(1 - p) ** 1.5 * a;
    if (age < 0.25) glow(cx, cy, size * 1.6, col, 0.3 * (1 - age / 0.25) * a);
    glow(cx, cy + age * age * 18 * u, reach * 1.3, col, 0.16 * fade);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = raw(col, fade);
    ctx.strokeStyle = raw(col, fade * 0.5);
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    const n = 72;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + hash(k * 31 + i) * 0.3;
      const rr = reach * (0.55 + 0.45 * hash(k * 17 + i * 3));
      const px = cx + Math.cos(ang) * rr;
      const py = cy + Math.sin(ang) * rr + age * age * 22 * u;
      const twinkle = hash(k * 5 + i + Math.floor(time * 20)) > 0.25 ? 1 : 0.2;
      ctx.rect(px - 1.6 * u * twinkle, py - 1.6 * u * twinkle, 3.2 * u * twinkle, 3.2 * u * twinkle);
      ctx.moveTo(px, py);
      ctx.lineTo(cx + Math.cos(ang) * rr * 0.72, cy + Math.sin(ang) * rr * 0.72 + age * age * 17 * u);
    }
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  // The whole garden flickers a little with each burst.
  const flash = Math.max(0, 1 - (time % every) / 0.5);
  ctx.fillStyle = raw(now % 2 === 0 ? [255, 120, 120] : [255, 255, 255], 0.05 * flash * a);
  ctx.fillRect(0, 0, W, H);
}

function sleigh(): void {
  const a = env(S.d, 103.05, 104, 0.3);
  if (a < 0.01) return;
  const { ctx, W, u, time } = S;
  const period = 16;
  const p = (time % period) / period;
  const x0 = lerp(-W * 0.35, W * 1.3, p);
  const s = u * 0.95;
  const yAt = (x: number): number => S.moonY + ((x - S.moonX) / W) ** 2 * S.H * 0.35 - (x - S.moonX) * 0.08;
  ctx.lineWidth = 1.5 * s;
  ctx.lineCap = 'round';
  // Pale in the moonlight against the dark sky, and black where it crosses the moon itself.
  const paint = (c: RGB): void => {
    ctx.fillStyle = raw(c, a);
    ctx.strokeStyle = raw(c, a);
    // Four reindeer in a line, then the sleigh.
    for (let i = 0; i < 4; i++) {
      const x = x0 + (60 + i * 34) * s;
      const y = yAt(x) + Math.sin(time * 6 + i) * 2 * s;
      const leg = Math.sin(time * 10 + i * 1.5) * 5 * s;
      ellipse(x, y, 11 * s, 4.6 * s, -0.08);
      ctx.fill();
      ellipse(x + 13 * s, y - 7 * s, 4.4 * s, 3 * s, -0.5);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 8 * s, y - 2 * s);
      ctx.lineTo(x + 12 * s, y - 6 * s);
      ctx.moveTo(x + 7 * s, y + 3 * s);
      ctx.lineTo(x + 12 * s + leg, y + 13 * s);
      ctx.moveTo(x + 5 * s, y + 3 * s);
      ctx.lineTo(x + 6 * s - leg, y + 13 * s);
      ctx.moveTo(x - 7 * s, y + 3 * s);
      ctx.lineTo(x - 12 * s - leg, y + 13 * s);
      ctx.moveTo(x - 5 * s, y + 3 * s);
      ctx.lineTo(x - 5 * s + leg, y + 13 * s);
      ctx.moveTo(x + 13 * s, y - 9 * s);
      ctx.lineTo(x + 11 * s, y - 16 * s);
      ctx.moveTo(x + 12 * s, y - 13 * s);
      ctx.lineTo(x + 15 * s, y - 16 * s);
      ctx.moveTo(x - 10 * s, y);
      ctx.lineTo(x - 24 * s, yAt(x - 34 * s) + 1 * s);
      ctx.stroke();
    }
    const y = yAt(x0);
    ctx.beginPath();
    ctx.moveTo(x0 - 24 * s, y - 12 * s);
    ctx.lineTo(x0 - 20 * s, y + 6 * s);
    ctx.lineTo(x0 + 22 * s, y + 6 * s);
    ctx.quadraticCurveTo(x0 + 34 * s, y + 2 * s, x0 + 30 * s, y - 8 * s);
    ctx.quadraticCurveTo(x0 + 24 * s, y - 2 * s, x0 + 12 * s, y - 2 * s);
    ctx.lineTo(x0 - 12 * s, y - 2 * s);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x0 - 26 * s, y + 12 * s);
    ctx.lineTo(x0 + 26 * s, y + 12 * s);
    ctx.quadraticCurveTo(x0 + 36 * s, y + 10 * s, x0 + 34 * s, y + 3 * s);
    ctx.moveTo(x0 - 12 * s, y + 6 * s);
    ctx.lineTo(x0 - 12 * s, y + 12 * s);
    ctx.moveTo(x0 + 14 * s, y + 6 * s);
    ctx.lineTo(x0 + 14 * s, y + 12 * s);
    ctx.moveTo(x0 + 24 * s, y - 2 * s);
    ctx.lineTo(x0 + 52 * s, yAt(x0 + 52 * s));
    ctx.stroke();
    // The saint, and his sack.
    ellipse(x0 - 2 * s, y - 9 * s, 7 * s, 9 * s);
    ctx.fill();
    ellipse(x0 - 1 * s, y - 21 * s, 4.4 * s, 4.4 * s);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x0 - 5 * s, y - 23 * s);
    ctx.lineTo(x0 - 9 * s, y - 31 * s);
    ctx.lineTo(x0 + 3 * s, y - 24 * s);
    ctx.fill();
    ellipse(x0 - 16 * s, y - 10 * s, 8 * s, 10 * s);
    ctx.fill();
  };
  paint([176, 190, 228]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(S.moonX, S.moonY, 30 * u, 0, TAU);
  ctx.clip();
  paint([10, 12, 28]);
  ctx.restore();
  // A little stardust behind.
  for (let i = 0; i < 14; i++) {
    const px = x0 - (30 + i * 13 + hash(i + Math.floor(time * 8)) * 8) * s;
    glow(
      px,
      yAt(px) + (hash(i * 3 + Math.floor(time * 6)) - 0.3) * 14 * s,
      9 * s,
      [255, 236, 170],
      0.8 * a * (1 - i / 14),
    );
  }
}

export function drawSkyEvents(): void {
  geese();
  fireworks();
  sleigh();
}

// ---------------------------------------------------------------- in the air

function butterflies(): void {
  const a = env(S.d, -5, 19, 5);
  if (a < 0.01) return;
  const { ctx, W, u, time } = S;
  const cols: RGB[] = [
    [250, 250, 240],
    [246, 190, 60],
    [240, 130, 50],
    [250, 250, 240],
    [150, 190, 250],
  ];
  cols.forEach((c, i) => {
    const t = time * (0.22 + i * 0.03) + i * 4;
    const x = W * (0.2 + 0.07 * i) + Math.sin(t * 1.3 + i) * W * 0.09 + Math.sin(t * 5.3) * 12 * u;
    const y = gy(0.5) - 30 * u + Math.sin(t * 1.9 + i * 2) * 60 * u + Math.cos(t * 6.1) * 9 * u;
    const flap = Math.abs(Math.sin(time * 11 + i * 2));
    const s = 5.5 * u;
    ctx.fillStyle = css(c, a);
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + side * s * 1.5 * flap, y - s * 1.9, x + side * s * 1.25 * flap, y - s * 0.2);
      ctx.quadraticCurveTo(x + side * s * 1.2 * flap, y + s * 1.2, x, y + s * 0.4);
    }
    ctx.fill();
  });
}

function gossamer(): void {
  const a = env(S.d, 17, 36, 4) * smooth(0, 0.2, S.e);
  if (a < 0.01) return;
  const { ctx, W, H, u, time } = S;
  ctx.lineWidth = 0.8 * u;
  for (let i = 0; i < 7; i++) {
    const sp = 0.012 + hash(i) * 0.012;
    const p = (time * sp + hash(i + 9)) % 1;
    const x = lerp(-W * 0.2, W * 1.1, p);
    const y = H * (0.25 + hash(i + 3) * 0.5) + Math.sin(time * 0.4 + i) * 20 * u;
    const len = (80 + hash(i + 5) * 120) * u;
    const shine = 0.25 + 0.3 * Math.max(0, Math.sin(time * 0.9 + i * 2));
    ctx.strokeStyle = raw([255, 252, 240], shine * a);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(
      x + len * 0.3,
      y - 14 * u * Math.sin(time * 0.7 + i),
      x + len * 0.6,
      y + 16 * u * Math.cos(time * 0.6 + i),
      x + len,
      y - 6 * u,
    );
    ctx.stroke();
  }
}

export function drawAir(): void {
  bats();
  butterflies();
  gossamer();
}

// ---------------------------------------------------------------- on the ground

/** Where the bench stands: beside the path, not on it. */
export const BENCH_X = 0.585;

function bench(): void {
  const { ctx, W } = S;
  const f = 0.4;
  const s = sc(f);
  const x = W * BENCH_X;
  const y = gy(f);
  ctx.fillStyle = raw([8, 18, 20], 0.22);
  ellipse(x, y + 2 * s, 62 * s, 7 * s);
  ctx.fill();
  const wood: RGB = [136, 96, 60];
  ctx.fillStyle = css([70, 52, 40]);
  for (const side of [-1, 1]) {
    ctx.fillRect(x + side * 46 * s - 3 * s, y - 62 * s, 6 * s, 62 * s);
    ctx.fillRect(x + side * 46 * s - 3 * s + 8 * s, y - 30 * s, 5 * s, 30 * s);
  }
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = css(mix(wood, [170, 128, 84], i * 0.25));
    ctx.fillRect(x - 54 * s, y - 62 * s + i * 9.5 * s, 108 * s, 7.5 * s);
  }
  ctx.fillStyle = css([164, 122, 80]);
  ctx.beginPath();
  ctx.moveTo(x - 56 * s, y - 31 * s);
  ctx.lineTo(x + 56 * s, y - 31 * s);
  ctx.lineTo(x + 62 * s, y - 22 * s);
  ctx.lineTo(x - 62 * s, y - 22 * s);
  ctx.fill();
  ctx.fillStyle = css([104, 74, 48]);
  ctx.fillRect(x - 62 * s, y - 22 * s, 124 * s, 4 * s);
  if (S.snow > 0.02) {
    ctx.fillStyle = css(SNOW, S.snow);
    ctx.beginPath();
    ctx.moveTo(x - 57 * s, y - 29 * s);
    ctx.quadraticCurveTo(x, y - 40 * s * S.snow - 28 * s * (1 - S.snow), x + 57 * s, y - 29 * s);
    ctx.lineTo(x + 62 * s, y - 22 * s);
    ctx.lineTo(x - 62 * s, y - 22 * s);
    ctx.fill();
    ctx.fillRect(x - 54 * s, y - 66 * s, 108 * s, 5 * s * S.snow);
  }

  // Thanksgiving: a pumpkin pie left to cool.
  const pie = env(S.d, 93.04, 94.1, 0.02); // set down, and picked up again, by somebody in bringers.ts
  if (pie > 0.01) {
    const px = x - 42 * s;
    const py = y - 30 * s;
    ctx.globalAlpha = pie;
    ctx.fillStyle = css([150, 150, 158]);
    ellipse(px, py + 1 * s, 19 * s, 5.5 * s);
    ctx.fill();
    ctx.fillStyle = css([214, 160, 92]);
    ellipse(px, py - 1 * s, 18 * s, 5 * s);
    ctx.fill();
    ctx.fillStyle = css([206, 110, 40]);
    ellipse(px, py - 1.5 * s, 14 * s, 3.6 * s);
    ctx.fill();
    ctx.fillStyle = css([250, 244, 230]);
    ellipse(px, py - 2.4 * s, 3.6 * s, 1.4 * s);
    ctx.fill();
    ctx.strokeStyle = raw([255, 255, 255], 0.3 * pie);
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      const sx = px + i * 7 * s;
      const w = Math.sin(S.time * 1.6 + i) * 3 * s;
      ctx.moveTo(sx, py - 6 * s);
      ctx.bezierCurveTo(sx + 5 * s + w, py - 13 * s, sx - 5 * s - w, py - 20 * s, sx + w, py - 28 * s);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

const PUMPKINS = [
  { x: 0.385, f: 0.72, s: 1.0, face: 0 },
  { x: 0.44, f: 0.8, s: 1.35, face: 1 },
  { x: 0.485, f: 0.69, s: 0.8, face: 2 },
];

function pumpkin(p: (typeof PUMPKINS)[number]): void {
  const { ctx, d, W, time } = S;
  const grown = smooth(6, 46, d);
  // Once hollowed out a pumpkin does not keep: it sags, browns, grows mould and sinks into the lawn.
  const start = 68.4 + p.face * 1.3;
  const rot = smooth(start, start + 13, d);
  const there = 1 - smooth(start + 12, start + 17, d);
  const x = W * p.x;
  const y = gy(p.f);
  // The dark patch it leaves, for a few days more.
  const stain = smooth(start + 6, start + 14, d) * (1 - smooth(start + 18, start + 24, d));
  if (stain > 0.01) {
    ctx.fillStyle = raw([30, 22, 14], 0.4 * stain);
    ellipse(x, y, 36 * sc(p.f) * p.s, 8 * sc(p.f) * p.s);
    ctx.fill();
  }
  if (there < 0.01) return;
  const s = sc(p.f) * p.s * (0.25 + 0.75 * grown) * (1 - 0.25 * rot);
  const rx = 30 * s * (1 + 0.22 * rot);
  const ry = 23 * s * (1 - 0.62 * rot);
  const cy = y - ry * 0.9;
  ctx.globalAlpha = there;
  ctx.fillStyle = raw([8, 18, 20], 0.25);
  ellipse(x, y, rx * 1.1, ry * 0.22 + 2 * s * rot);
  ctx.fill();
  // The vine it grew on, withering once the fruit is ripe.
  const vine = 1 - smooth(40, 62, d);
  if (vine > 0.02) {
    ctx.strokeStyle = css([70, 120, 50], vine);
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(x, cy - ry);
    ctx.bezierCurveTo(x - rx, cy - ry * 1.6, x - rx * 1.6, y - ry * 0.2, x - rx * 2.4, y);
    ctx.stroke();
    ctx.fillStyle = css([76, 132, 54], vine);
    for (const [lx, ly, r] of [
      [-1.5, -0.5, 0.55],
      [-2.2, -0.25, 0.45],
      [0.9, -0.2, 0.4],
    ] as const) {
      ellipse(x + lx * rx, y + ly * ry, r * rx, r * rx * 0.55, lx * 0.2);
      ctx.fill();
    }
  }
  const skin = mix(mix([96, 142, 56], [232, 122, 28], smooth(22, 50, d)), [84, 58, 36], rot * 0.92);
  for (const [ox, k, shade] of [
    [-0.55, 0.62, 0.78],
    [0.55, 0.62, 0.94],
    [-0.28, 0.82, 0.9],
    [0.28, 0.82, 1.04],
    [0, 0.6, 1.1],
  ] as const) {
    ctx.fillStyle = css([skin[0] * shade, skin[1] * shade, skin[2] * shade]);
    ellipse(x + ox * rx, cy, rx * k * 0.75, ry);
    ctx.fill();
  }
  ctx.strokeStyle = css(mix([80, 100, 50], [60, 48, 34], rot));
  ctx.lineWidth = 4.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, cy - ry * 0.95);
  ctx.quadraticCurveTo(x + 2 * s, cy - ry * 1.3, x + (7 + 9 * rot) * s, cy - ry * (1.38 - 0.5 * rot));
  ctx.stroke();
  // Mould, in grey-white spots that spread.
  if (rot > 0.2) {
    ctx.fillStyle = css([196, 204, 190], 0.75 * smooth(0.2, 0.7, rot));
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const mx = x + (hash(i + p.face * 20) - 0.5) * rx * 1.5;
      const my = cy + (hash(i + p.face * 20 + 50) - 0.5) * ry * 1.3;
      const mr = rx * 0.11 * hash(i + 90) * smooth(0.2 + i * 0.05, 0.6 + i * 0.05, rot);
      ctx.moveTo(mx + mr, my);
      ctx.arc(mx, my, mr, 0, TAU);
    }
    ctx.fill();
  }

  // Carved for Halloween: lit that night, a dark hollow face from then on.
  const lit = env(d, 67.05, 68, 0.3);
  const carved = smooth(66.75, 67.05, d);
  if (carved > 0.01) {
    const flick = 0.8 + 0.2 * Math.sin(time * 9 + p.x * 40) * Math.sin(time * 5.3 + p.f * 20);
    glow(x, cy, rx * 4, [255, 150, 40], 0.34 * lit * flick);
    ctx.fillStyle = raw(mix([34, 18, 8], [255, 214, 96], lit * flick), carved);
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const ex = x + side * rx * 0.36;
      const ey = cy - ry * 0.25;
      if (p.face === 1) {
        ctx.moveTo(ex + rx * 0.17, ey);
        ctx.arc(ex, ey, rx * 0.17, 0, TAU);
      } else {
        ctx.moveTo(ex - rx * 0.2, ey + ry * 0.14);
        ctx.lineTo(ex + side * rx * 0.02, ey - ry * 0.26);
        ctx.lineTo(ex + rx * 0.2, ey + ry * 0.14);
      }
    }
    ctx.moveTo(x - rx * 0.07, cy + ry * 0.12);
    ctx.lineTo(x, cy - ry * 0.02);
    ctx.lineTo(x + rx * 0.07, cy + ry * 0.12);
    // A grin with teeth.
    const my = cy + ry * 0.36;
    ctx.moveTo(x - rx * 0.56, my - ry * 0.08);
    const teeth = p.face === 2 ? 4 : 6;
    for (let i = 0; i <= teeth; i++) {
      const a = i / teeth;
      ctx.lineTo(x + (a * 2 - 1) * rx * 0.56, my - ry * 0.08 + Math.sin(a * Math.PI) * ry * 0.3 + (i % 2) * ry * 0.12);
    }
    for (let i = teeth; i >= 0; i--) {
      const a = i / teeth;
      ctx.lineTo(x + (a * 2 - 1) * rx * 0.5, my - ry * 0.1 + Math.sin(a * Math.PI) * ry * 0.1 - (i % 2) * ry * 0.08);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function ghost(): void {
  const a = env(S.d, 67.15, 67.95, 0.3);
  if (a < 0.01) return;
  const { ctx, W, time } = S;
  const s = sc(0.36);
  const x = W * (0.3 + 0.2 * Math.sin(time * 0.17)) + Math.sin(time * 0.9) * 14 * s;
  const y = gy(0.36) - 96 * s + Math.sin(time * 1.3) * 12 * s;
  glow(x, y, 80 * s, [190, 220, 255], 0.14 * a);
  ctx.fillStyle = raw([232, 240, 255], 0.5 * a);
  ctx.beginPath();
  ctx.moveTo(x - 22 * s, y + 34 * s);
  ctx.bezierCurveTo(x - 26 * s, y - 40 * s, x + 26 * s, y - 40 * s, x + 22 * s, y + 34 * s);
  for (let i = 0; i < 4; i++) {
    const px = x + 22 * s - (i + 0.5) * 11 * s;
    ctx.quadraticCurveTo(px + 2.5 * s, y + (24 + Math.sin(time * 4 + i) * 4) * s, px - 5.5 * s, y + 34 * s);
  }
  ctx.fill();
  ctx.fillStyle = raw([14, 16, 40], 0.75 * a);
  ellipse(x - 8 * s, y - 6 * s, 3.4 * s, 5 * s);
  ctx.fill();
  ellipse(x + 8 * s, y - 6 * s, 3.4 * s, 5 * s);
  ctx.fill();
  ellipse(x, y + 7 * s, 3 * s, 4.4 * s);
  ctx.fill();
}

const CANDLES = (() => {
  const r = rng(5);
  const list: { x: number; f: number; c: RGB; h: number; ph: number }[] = [];
  const glass: RGB[] = [
    [200, 40, 40],
    [236, 232, 220],
    [226, 150, 50],
    [200, 40, 40],
    [80, 150, 90],
  ];
  for (let i = 0; i < 9; i++) {
    list.push({
      x: 0.705 + i * 0.022 + (r() - 0.5) * 0.008,
      f: 0.6 + (i % 3) * 0.035 + r() * 0.02,
      c: glass[i % glass.length]!,
      h: 0.8 + r() * 0.6,
      ph: r() * 6,
    });
  }
  return list.sort((a, b) => a.f - b.f);
})();

function candles(): void {
  const a = env(S.d, 68.43, 69.2, 0.03);
  if (a < 0.01) return;
  const { ctx, W, time } = S;
  for (const c of CANDLES) {
    const s = sc(c.f);
    const x = W * c.x;
    const y = gy(c.f);
    const w = 7 * s;
    const h = 20 * s * c.h;
    const flick = 0.75 + 0.25 * Math.sin(time * 8 + c.ph) * Math.sin(time * 3.1 + c.ph * 2);
    ctx.globalAlpha = a;
    ctx.fillStyle = raw([8, 12, 20], 0.3);
    ellipse(x, y, w * 1.5, w * 0.4);
    ctx.fill();
    glow(x, y - h * 0.5, 62 * s, mix(c.c, [255, 180, 90], 0.6), 0.36 * a * flick);
    ctx.fillStyle = raw(mix(c.c, [255, 200, 120], 0.35 * flick), 0.92 * a);
    ctx.beginPath();
    ctx.roundRect(x - w, y - h, w * 2, h, w * 0.5);
    ctx.fill();
    ctx.fillStyle = raw([255, 236, 170], a * flick);
    ellipse(x, y - h * 0.42, w * 0.34, h * 0.24);
    ctx.fill();
    ctx.fillStyle = css([150, 130, 70]);
    ctx.fillRect(x - w * 0.8, y - h - 3 * s, w * 1.6, 3.4 * s);
    ctx.fillRect(x - w * 0.35, y - h - 6 * s, w * 0.7, 3.4 * s);
  }
  ctx.globalAlpha = 1;
  glow(W * 0.79, gy(0.62), 260 * sc(0.6), [255, 150, 70], 0.1 * a);
}

const MUSHROOMS = (() => {
  const r = rng(9);
  const list: { x: number; f: number; s: number; red: boolean; day: number }[] = [];
  for (const [bx, bf, n] of [
    [0.63, 0.22, 6],
    [0.93, 0.53, 6],
    [0.485, 0.31, 4],
  ] as const) {
    for (let i = 0; i < n; i++) {
      list.push({
        x: bx + (r() - 0.5) * 0.09,
        f: bf + 0.015 + r() * 0.05,
        s: 0.6 + r() * 0.7,
        red: bx < 0.7 ? r() < 0.75 : r() < 0.2,
        day: 36 + r() * 12,
      });
    }
  }
  return list;
})();

function mushrooms(): void {
  const { ctx, d, W } = S;
  for (const m of MUSHROOMS) {
    const g = smooth(m.day, m.day + 9, d) * (1 - smooth(74, 84, d));
    if (g < 0.02) continue;
    const s = sc(m.f) * m.s * g;
    const x = W * m.x;
    const y = gy(m.f);
    ctx.fillStyle = css([236, 228, 206]);
    ctx.beginPath();
    ctx.moveTo(x - 2.6 * s, y);
    ctx.quadraticCurveTo(x - 1.6 * s, y - 8 * s, x - 2 * s, y - 15 * s);
    ctx.lineTo(x + 2 * s, y - 15 * s);
    ctx.quadraticCurveTo(x + 1.6 * s, y - 8 * s, x + 3 * s, y);
    ctx.fill();
    ctx.fillStyle = css(m.red ? [200, 40, 30] : [150, 100, 60]);
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, y - 13 * s);
    ctx.quadraticCurveTo(x, y - 30 * s, x + 10 * s, y - 13 * s);
    ctx.quadraticCurveTo(x, y - 16 * s, x - 10 * s, y - 13 * s);
    ctx.fill();
    if (m.red) {
      ctx.fillStyle = css([250, 246, 236]);
      ctx.beginPath();
      for (const [px, py] of [
        [-4, -17],
        [1, -20],
        [5, -16.5],
        [-1, -15.5],
      ] as const) {
        ctx.moveTo(x + px * s + 1.2 * s, y + py * s);
        ctx.arc(x + px * s, y + py * s, 1.2 * s, 0, TAU);
      }
      ctx.fill();
    }
  }
}

const FLOWERS = (() => {
  const r = rng(13);
  const heads: RGB[] = [
    [236, 96, 150],
    [250, 206, 60],
    [160, 110, 220],
    [250, 248, 240],
    [236, 120, 50],
    [220, 60, 90],
  ];
  const list: { x: number; f: number; h: number; c: RGB; ph: number; wilt: number; r: number }[] = [];
  for (let i = 0; i < 46; i++) {
    list.push({
      x: 0.12 + r() * 0.17,
      f: 0.7 + r() * 0.16,
      h: 22 + r() * 38,
      c: heads[(r() * heads.length) | 0]!,
      ph: r() * 6,
      wilt: 16 + r() * 34,
      r: 4.5 + r() * 3.5,
    });
  }
  return list.sort((a, b) => a.f - b.f);
})();

function flowers(): void {
  const { ctx, d, W, time } = S;
  for (const fl of FLOWERS) {
    const life = 1 - smooth(fl.wilt, fl.wilt + 16, d);
    const shown = 1 - smooth(0.35, 0.85, S.snow);
    if (shown < 0.02) break;
    ctx.globalAlpha = shown;
    const s = sc(fl.f);
    const x = W * fl.x;
    const y = gy(fl.f);
    const h = fl.h * s * (0.45 + 0.55 * life) * (1 - S.snow * 0.6);
    const lean = (Math.sin(time * 1.2 + fl.ph) * 0.5 + S.wind) * 5 * s + (1 - life) * 9 * s * Math.sin(fl.ph * 7);
    const tx = x + lean;
    const ty = y - h;
    ctx.strokeStyle = css(mix([120, 104, 60], [62, 118, 48], life), 1 - S.snow * 0.5);
    ctx.lineWidth = 1.7 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x, y - h * 0.6, tx, ty);
    ctx.stroke();
    const rr = fl.r * s * (0.5 + 0.5 * life);
    ctx.fillStyle = css(mix([110, 84, 54], fl.c, life));
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + fl.ph;
      const px = tx + Math.cos(a) * rr * 0.75;
      const py = ty + Math.sin(a) * rr * 0.6;
      ctx.moveTo(px + rr * 0.62, py);
      ctx.arc(px, py, rr * 0.62, 0, TAU);
    }
    ctx.fill();
    ctx.fillStyle = css(mix([70, 54, 40], [250, 214, 80], life));
    ellipse(tx, ty, rr * 0.42, rr * 0.36);
    ctx.fill();
    if (S.snow > 0.3) {
      ctx.fillStyle = css(SNOW, S.snow);
      ellipse(tx, ty - rr * 0.5, rr * 0.8, rr * 0.4);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function hedgehog(): void {
  const a = env(S.d, 46, 61, 1.2);
  if (a < 0.01) return;
  const { ctx, W, time } = S;
  const period = 34;
  const p = (time % period) / period;
  const f = 0.9;
  const s = sc(f) * 0.9;
  const x = lerp(W * 1.08, -W * 0.1, p);
  const y = gy(f) + Math.abs(Math.sin(time * 9)) * -1.2 * s;
  ctx.globalAlpha = a;
  ctx.fillStyle = raw([8, 18, 20], 0.25);
  ellipse(x, gy(f) + 2 * s, 24 * s, 4 * s);
  ctx.fill();
  ctx.strokeStyle = css([60, 44, 34]);
  ctx.lineWidth = 2.6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const lx = x - 12 * s + i * 8 * s;
    const sw = Math.sin(time * 9 + i * 1.6) * 3 * s;
    ctx.moveTo(lx, y - 3 * s);
    ctx.lineTo(lx + sw, y + 2 * s);
  }
  ctx.stroke();
  // Snout, pointing the way it walks: left.
  ctx.fillStyle = css([196, 160, 120]);
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, y - 13 * s);
  ctx.quadraticCurveTo(x - 24 * s, y - 10 * s, x - 30 * s, y - 4 * s);
  ctx.quadraticCurveTo(x - 22 * s, y - 1 * s, x - 10 * s, y - 2 * s);
  ctx.fill();
  ctx.fillStyle = css([92, 68, 48]);
  ctx.beginPath();
  ctx.moveTo(x - 18 * s, y - 3 * s);
  ctx.bezierCurveTo(x - 20 * s, y - 28 * s, x + 20 * s, y - 28 * s, x + 20 * s, y - 3 * s);
  ctx.fill();
  ctx.strokeStyle = css([170, 146, 110]);
  ctx.lineWidth = 1.1 * s;
  ctx.beginPath();
  for (let i = 0; i < 46; i++) {
    const t = hash(i) * Math.PI;
    const rr = (10 + hash(i + 50) * 9) * s;
    const bx = x + 1 * s - Math.cos(t) * rr;
    const by = y - 4 * s - Math.sin(t) * rr * 0.95;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - Math.cos(t - 0.5) * 6 * s, by - Math.sin(t - 0.5) * 6 * s);
  }
  ctx.stroke();
  ctx.fillStyle = css([20, 16, 16]);
  ellipse(x - 30 * s, y - 4.4 * s, 1.8 * s, 1.8 * s);
  ctx.fill();
  ellipse(x - 21 * s, y - 9 * s, 1.5 * s, 1.5 * s);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function turkey(): void {
  const a = env(S.d, 93.05, 94, 0.3);
  if (a < 0.01) return;
  const { ctx, W, time } = S;
  const period = 26;
  const p = (time % period) / period;
  const f = 0.94;
  const s = sc(f) * 1.15;
  const x = lerp(-W * 0.12, W * 1.12, p);
  const bob = Math.sin(time * 6) * 1.6 * s;
  const y = gy(f) - 24 * s + bob;
  ctx.globalAlpha = a;
  ctx.fillStyle = raw([6, 10, 18], 0.3);
  ellipse(x, gy(f) + 2 * s, 34 * s, 5 * s);
  ctx.fill();
  // Tail fan.
  for (let i = 0; i < 11; i++) {
    const ang = Math.PI * (0.62 + (i / 10) * 0.86);
    const len = 44 * s;
    const fx = x - 10 * s + Math.cos(ang) * len;
    const fy = y - 6 * s - Math.abs(Math.sin(ang)) * len * 1.0 + Math.cos(ang) * 6 * s;
    ctx.strokeStyle = css(i % 2 === 0 ? [110, 66, 40] : [70, 44, 32]);
    ctx.lineWidth = 9 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, y - 2 * s);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.fillStyle = css([226, 206, 170]);
    ellipse(fx, fy, 4 * s, 4 * s);
    ctx.fill();
  }
  // Legs.
  ctx.strokeStyle = css([190, 130, 70]);
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  for (const k of [0, 1]) {
    const sw = Math.sin(time * 6 + k * Math.PI) * 8 * s;
    ctx.moveTo(x - 2 * s + k * 6 * s, y + 12 * s);
    ctx.lineTo(x + sw + k * 4 * s, gy(f) - bob * 0);
    ctx.lineTo(x + sw + k * 4 * s + 6 * s, gy(f));
  }
  ctx.stroke();
  // Body, wing, neck, head.
  ctx.fillStyle = css([74, 50, 38]);
  ellipse(x, y, 24 * s, 18 * s, -0.15);
  ctx.fill();
  ctx.fillStyle = css([112, 76, 50]);
  ellipse(x - 3 * s, y + 1 * s, 14 * s, 10 * s, 0.3);
  ctx.fill();
  ctx.strokeStyle = css([86, 60, 48]);
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.moveTo(x + 17 * s, y - 8 * s);
  ctx.quadraticCurveTo(x + 27 * s, y - 16 * s, x + 23 * s + bob, y - 30 * s);
  ctx.stroke();
  ctx.fillStyle = css([110, 130, 170]);
  ellipse(x + 23 * s + bob, y - 32 * s, 5.5 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = css([226, 180, 80]);
  ctx.beginPath();
  ctx.moveTo(x + 27 * s + bob, y - 34 * s);
  ctx.lineTo(x + 35 * s + bob, y - 31 * s);
  ctx.lineTo(x + 27 * s + bob, y - 30 * s);
  ctx.fill();
  ctx.fillStyle = css([210, 40, 40]);
  ellipse(x + 28 * s + bob, y - 26 * s + Math.sin(time * 6) * s, 2.4 * s, 5 * s, 0.2);
  ctx.fill();
  ctx.fillStyle = css([10, 10, 10]);
  ellipse(x + 24.5 * s + bob, y - 33 * s, 1.1 * s, 1.1 * s);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function snowman(): void {
  const { ctx, d, W } = S;
  const b1 = smooth(104.5, 107, d);
  if (b1 < 0.01) return;
  const b2 = smooth(106.5, 109, d);
  const b3 = smooth(108.5, 110.5, d);
  const dress = smooth(110.5, 112, d);
  const f = 0.52;
  const s = sc(f);
  const x = W * 0.255;
  const y = gy(f);
  ctx.fillStyle = raw([20, 30, 60], 0.22);
  ellipse(x, y + 2 * s, 40 * s * b1, 6 * s * b1);
  ctx.fill();
  const ball = (cy: number, r: number): void => {
    if (r < 0.5) return;
    const g = ctx.createRadialGradient(x + r * 0.3, cy - r * 0.35, r * 0.1, x, cy, r);
    g.addColorStop(0, css([252, 253, 255]));
    g.addColorStop(0.75, css([206, 216, 236]));
    g.addColorStop(1, css([150, 166, 204]));
    ctx.fillStyle = g;
    ellipse(x, cy, r, r);
    ctx.fill();
  };
  const r1 = 30 * s * b1;
  const r2 = 22 * s * b2;
  const r3 = 15 * s * b3;
  const y1 = y - r1 * 0.9;
  const y2 = y1 - r1 * 0.8 - r2 * 0.75;
  const y3 = y2 - r2 * 0.75 - r3 * 0.75;
  ball(y1, r1);
  ball(y2, r2);
  if (dress > 0.01) {
    ctx.globalAlpha = dress;
    ctx.strokeStyle = css([70, 48, 34]);
    ctx.lineWidth = 2.4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r2 * 0.8, y2);
    ctx.lineTo(x - r2 * 2.1, y2 - 16 * s);
    ctx.moveTo(x - r2 * 1.7, y2 - 11 * s);
    ctx.lineTo(x - r2 * 1.9, y2 - 22 * s);
    ctx.moveTo(x + r2 * 0.8, y2);
    ctx.lineTo(x + r2 * 2.0, y2 - 20 * s);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ball(y3, r3);
  if (dress > 0.01) {
    ctx.globalAlpha = dress;
    ctx.fillStyle = css([196, 44, 50]);
    ctx.beginPath();
    ctx.roundRect(x - r3 * 0.95, y3 + r3 * 0.62, r3 * 1.9, 6 * s, 3 * s);
    ctx.fill();
    ctx.fillRect(x + r3 * 0.3, y3 + r3 * 0.8, 6 * s, 20 * s);
    ctx.fillStyle = css([26, 26, 34]);
    for (const [px, py] of [
      [-0.38, -0.2],
      [0.42, -0.2],
    ] as const) {
      ellipse(x + px * r3, y3 + py * r3, 1.8 * s, 1.8 * s);
      ctx.fill();
    }
    for (let i = 0; i < 3; i++) {
      ellipse(x + 1 * s, y2 - r2 * 0.4 + i * r2 * 0.42, 1.9 * s, 1.9 * s);
      ctx.fill();
    }
    ctx.fillStyle = css([240, 130, 40]);
    ctx.beginPath();
    ctx.moveTo(x + 1 * s, y3 + 1 * s);
    ctx.lineTo(x + 16 * s, y3 + 4 * s);
    ctx.lineTo(x + 1 * s, y3 + 5.5 * s);
    ctx.fill();
    ctx.fillStyle = css([34, 34, 44]);
    ctx.fillRect(x - r3 * 1.05, y3 - r3 * 0.82, r3 * 2.1, 3.4 * s);
    ctx.fillRect(x - r3 * 0.68, y3 - r3 * 0.82 - 17 * s, r3 * 1.36, 17 * s);
    ctx.fillStyle = css([196, 44, 50]);
    ctx.fillRect(x - r3 * 0.68, y3 - r3 * 0.82 - 5 * s, r3 * 1.36, 3.6 * s);
    ctx.globalAlpha = 1;
  }
}

/** Everything that stands on the lawn, with the depth it stands at, to be drawn far to near. */
export const actors: { f: number; draw: () => void }[] = [
  { f: 0.4, draw: bench },
  { f: 0.36, draw: ghost },
  { f: 0.52, draw: snowman },
  { f: 0.3, draw: mushrooms },
  { f: 0.62, draw: candles },
  ...PUMPKINS.map((p) => ({ f: p.f, draw: () => pumpkin(p) })),
  { f: 0.78, draw: flowers },
  { f: 0.94, draw: turkey },
  { f: 0.9, draw: hedgehog },
];
