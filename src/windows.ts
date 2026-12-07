import { S, glow, raw } from './scene';
import { type RGB, env } from './util';

// Who is at home. On the holidays the lamps are on and the people of the house can be seen through its two
// windows. Everything here is drawn in a window's own units: 46 across and 46 up from the sill.

const TAU = Math.PI * 2;

/** Set for the window being drawn. */
let ox = 0;
let oy = 0;
let k = 1;
let alpha = 1;

const X = (x: number): number => ox + x * k;
const Y = (y: number): number => oy - y * k;
const paint = (c: RGB, a = 1): string => raw(c, a * alpha);

function oval(x: number, y: number, rx: number, ry: number, c: RGB, a = 1): void {
  const { ctx } = S;
  ctx.fillStyle = paint(c, a);
  ctx.beginPath();
  ctx.ellipse(X(x), Y(y), rx * k, ry * k, 0, 0, TAU);
  ctx.fill();
}

function box(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
  S.ctx.fillStyle = paint(c, a);
  S.ctx.fillRect(X(x), Y(y + h), w * k, h * k);
}

function poly(c: RGB, pts: [number, number][], a = 1): void {
  const { ctx } = S;
  ctx.fillStyle = paint(c, a);
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(X(x), Y(y));
  ctx.fill();
}

const SKIN: RGB[] = [
  [240, 200, 170],
  [214, 164, 126],
  [246, 214, 190],
];
const GREY: RGB = [200, 200, 204];
const BROWN: RGB = [84, 54, 36];
const BLACK: RGB = [34, 28, 30];
const FAIR: RGB = [214, 170, 90];

interface Look {
  shirt: RGB;
  hair: RGB;
  skin?: number;
  /** Raise a glass. */
  toast?: boolean;
  hat?: 'witch' | 'santa';
  /** Sway from side to side, as people do when they sing. */
  sing?: boolean;
  big?: number;
}

/** Head and shoulders of somebody standing or sitting at x, with the middle of the head at height h. */
function person(x: number, h: number, look: Look, seed: number): void {
  const { ctx, time } = S;
  const b = look.big ?? 1;
  const bob = Math.sin(time * 1.6 + seed * 2.1) * 0.5;
  const sway = look.sing ? Math.sin(time * 2.2 + seed) * 1.4 : Math.sin(time * 0.7 + seed * 3) * 0.5;
  const hx = x + sway;
  const hy = h + bob;
  const skin = SKIN[look.skin ?? 0]!;
  oval(x + sway * 0.4, hy - 15 * b, 9 * b, 12 * b, look.shirt);
  box(x + sway * 0.4 - 9 * b, -2, 18 * b, Math.max(0, hy - 15 * b + 2), look.shirt);
  box(hx - 1.6 * b, hy - 7 * b, 3.2 * b, 4 * b, skin);
  oval(hx, hy, 5 * b, 5.4 * b, skin);
  ctx.fillStyle = paint(look.hair);
  ctx.beginPath();
  ctx.arc(X(hx), Y(hy + 0.8 * b), 5.4 * b * k, Math.PI, TAU);
  ctx.fill();
  // A smile, and eyes.
  ctx.fillStyle = paint([60, 36, 30]);
  ctx.fillRect(X(hx - 2.2 * b), Y(hy), 1 * b * k, 1 * b * k);
  ctx.fillRect(X(hx + 1.4 * b), Y(hy), 1 * b * k, 1 * b * k);
  ctx.strokeStyle = paint([150, 60, 50]);
  ctx.lineWidth = 0.7 * b * k;
  ctx.beginPath();
  ctx.arc(X(hx), Y(hy - 1.4 * b), 1.9 * b * k, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  if (look.hat === 'witch') {
    poly(
      [30, 24, 44],
      [
        [hx - 9 * b, hy + 3.4 * b],
        [hx + 9 * b, hy + 3.4 * b],
        [hx + 4 * b, hy + 5 * b],
        [hx + 1.5 * b, hy + 17 * b],
        [hx - 4 * b, hy + 5 * b],
      ],
    );
    box(hx - 4 * b, hy + 4.4 * b, 8 * b, 1.6 * b, [150, 80, 200]);
  } else if (look.hat === 'santa') {
    poly(
      [214, 40, 44],
      [
        [hx - 5.6 * b, hy + 3.4 * b],
        [hx + 5.6 * b, hy + 3.4 * b],
        [hx + 6.5 * b, hy + 12 * b],
      ],
    );
    box(hx - 6 * b, hy + 2.6 * b, 12 * b, 2 * b, [250, 250, 250]);
    oval(hx + 6.5 * b, hy + 12 * b, 1.8 * b, 1.8 * b, [250, 250, 250]);
  }
  if (look.toast) {
    const lift = Math.max(0, Math.sin(time * 1.3 + seed)) * 3;
    ctx.strokeStyle = paint(look.shirt);
    ctx.lineWidth = 3.4 * b * k;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(X(x + 7 * b), Y(hy - 11 * b));
    ctx.lineTo(X(x + 12 * b), Y(hy - 5 * b + lift));
    ctx.stroke();
    oval(x + 12 * b, hy - 4 * b + lift, 1.7 * b, 1.7 * b, skin);
    poly(
      [255, 236, 170],
      [
        [x + 10.6 * b, hy + 1.5 * b + lift],
        [x + 14.2 * b, hy + 1.5 * b + lift],
        [x + 12.4 * b, hy - 2 * b + lift],
      ],
    );
  }
}

function flame(x: number, y: number, seed: number): void {
  const f = 1 + 0.25 * Math.sin(S.time * 11 + seed);
  glow(X(x), Y(y + 1.5), 8 * k, [255, 200, 100], 0.6 * alpha);
  oval(x, y + 1.6, 0.9, 1.9 * f, [255, 232, 150]);
}

function table(top: number, cloth: RGB): void {
  box(-2, -2, 50, top + 2, cloth);
  box(-2, top - 1, 50, 1, [cloth[0] * 0.85, cloth[1] * 0.85, cloth[2] * 0.85]);
}

function candle(x: number, y: number, seed: number): void {
  box(x - 0.8, y, 1.6, 5, [250, 246, 232]);
  flame(x, y + 5, seed);
}

// ---------------------------------------------------------------- the days

function halloween(i: number): void {
  if (i === 0) {
    person(15, 25, { shirt: [60, 40, 90], hair: BLACK, hat: 'witch' }, 1);
    // A small ghost: somebody under a sheet.
    const bob = Math.sin(S.time * 3) * 1.2;
    poly(
      [244, 244, 250],
      [
        [26, -2],
        [26.5, 14 + bob],
        [29, 20 + bob],
        [33, 21.5 + bob],
        [37, 20 + bob],
        [39.5, 14 + bob],
        [40, -2],
      ],
    );
    oval(30.5, 15 + bob, 1.2, 1.8, BLACK);
    oval(35.5, 15 + bob, 1.2, 1.8, BLACK);
  } else {
    person(30, 27, { shirt: [120, 20, 30], hair: BLACK, skin: 2 }, 2);
    // A lantern on the sill.
    oval(11, 5, 7, 5.6, [236, 124, 30]);
    box(10.3, 10, 1.6, 2.4, [80, 110, 50]);
    const fl = 0.8 + 0.2 * Math.sin(S.time * 9);
    glow(X(11), Y(5), 16 * k, [255, 170, 60], 0.5 * alpha * fl);
    poly(
      [255, 226, 120],
      [
        [7, 6],
        [9.6, 6],
        [8.3, 8.2],
      ],
    );
    poly(
      [255, 226, 120],
      [
        [12.4, 6],
        [15, 6],
        [13.7, 8.2],
      ],
    );
    poly(
      [255, 226, 120],
      [
        [7, 4],
        [15, 4],
        [13, 2],
        [11, 3.4],
        [9, 2],
      ],
    );
  }
}

function independence(i: number): void {
  if (i === 0) {
    person(22, 27, { shirt: [236, 236, 240], hair: GREY, skin: 2 }, 3);
    return;
  }
  person(14, 27, { shirt: [200, 40, 60], hair: BROWN }, 4);
  person(33, 18, { shirt: [250, 250, 250], hair: FAIR, big: 0.8 }, 5);
  // A paper flag on a stick, waved.
  const w = Math.sin(S.time * 5) * 3;
  const { ctx } = S;
  ctx.strokeStyle = paint([120, 90, 60]);
  ctx.lineWidth = 0.8 * k;
  ctx.beginPath();
  ctx.moveTo(X(39), Y(8));
  ctx.lineTo(X(41 + w), Y(27));
  ctx.stroke();
  poly(
    [250, 250, 250],
    [
      [41 + w, 27],
      [50 + w, 26.5],
      [50 + w * 0.9, 23.6],
      [40.7 + w * 0.9, 24],
    ],
  );
  poly(
    [220, 20, 60],
    [
      [40.7 + w * 0.9, 24],
      [50 + w * 0.9, 23.6],
      [50 + w * 0.8, 20.6],
      [40.4 + w * 0.8, 21],
    ],
  );
}

function thanksgiving(i: number): void {
  if (i === 0) {
    person(9, 27, { shirt: [190, 70, 50], hair: GREY, skin: 2 }, 6);
    person(37, 26, { shirt: [70, 110, 170], hair: BROWN, skin: 1, toast: false }, 7);
    table(9, [250, 246, 236]);
    // The bird, on its dish, steaming.
    oval(23, 10, 11, 2.2, [206, 210, 216]);
    oval(23, 14.5, 8.5, 5.4, [176, 100, 44]);
    oval(21, 16, 4.5, 2.6, [214, 140, 70], 0.8);
    for (const side of [-1, 1]) {
      oval(23 + side * 8, 12.6, 3.4, 2.2, [164, 90, 40]);
      oval(23 + side * 11.6, 13.6, 1.3, 1.3, [246, 240, 226]);
    }
    const { ctx, time } = S;
    ctx.strokeStyle = paint([255, 255, 255], 0.45);
    ctx.lineWidth = 0.7 * k;
    ctx.beginPath();
    for (const dx of [-3, 1, 5]) {
      const wv = Math.sin(time * 1.7 + dx) * 1.5;
      ctx.moveTo(X(23 + dx), Y(21));
      ctx.bezierCurveTo(X(25 + dx + wv), Y(25), X(21 + dx - wv), Y(29), X(23 + dx + wv), Y(33));
    }
    ctx.stroke();
  } else {
    person(11, 27, { shirt: [90, 140, 90], hair: BLACK, skin: 1, toast: true }, 8);
    person(34, 20, { shirt: [240, 190, 60], hair: FAIR, big: 0.82 }, 9);
    table(9, [250, 246, 236]);
    candle(24, 9, 1);
    // Pie, and a dish of something orange.
    oval(8, 10.4, 5, 1.6, [214, 160, 92]);
    oval(8, 10.8, 3.8, 1.1, [206, 110, 40]);
    oval(40, 10.6, 4, 1.6, [236, 140, 50]);
  }
}

function mikolajki(i: number): void {
  if (i === 0) {
    // A child with its nose to the glass, watching the sky.
    person(23, 17, { shirt: [90, 130, 200], hair: FAIR, big: 1.25 }, 10);
    oval(13, 1.5, 2.6, 2, SKIN[0]!);
    oval(33, 1.5, 2.6, 2, SKIN[0]!);
  } else {
    person(13, 28, { shirt: [150, 90, 130], hair: BROWN, skin: 1 }, 11);
    // A boot left on the sill, already filled.
    poly(
      [110, 70, 44],
      [
        [27, 0],
        [27, 14],
        [33, 14],
        [33, 5],
        [40, 4],
        [40, 0],
      ],
    );
    box(26.4, 13, 7.2, 2, [250, 250, 250]);
    box(27.6, 15, 4, 4.6, [214, 40, 44]);
    box(29.1, 15, 1, 4.6, [250, 220, 90]);
    oval(32.6, 17, 1.6, 1.6, [250, 150, 40]);
  }
}

const LAMPS: RGB[] = [
  [255, 80, 70],
  [255, 214, 90],
  [110, 200, 255],
  [255, 255, 255],
];

function wigilia(i: number): void {
  const { time } = S;
  if (i === 0) {
    // The tree, and somebody small looking at it.
    box(31.2, 0, 2.6, 5, [90, 60, 40]);
    for (let t = 0; t < 4; t++) {
      const base = 4 + t * 9;
      const half = 13 - t * 2.6;
      poly(
        [28 + t * 6, 104 + t * 8, 60],
        [
          [32.5 - half, base],
          [32.5 + half, base],
          [32.5, base + 15],
        ],
      );
    }
    for (let n = 0; n < 16; n++) {
      const ty = 6 + ((n * 7) % 30);
      const half = 11.5 - ty * 0.29;
      const tx = 32.5 + (((n * 37) % 100) / 50 - 1) * half;
      const c = LAMPS[n % LAMPS.length]!;
      const tw = 0.55 + 0.45 * Math.sin(time * 3 + n * 1.7);
      glow(X(tx), Y(ty), 3.4 * k, c, 0.8 * alpha * tw);
      oval(tx, ty, 0.7, 0.7, c);
    }
    glow(X(32.5), Y(44), 7 * k, [255, 230, 140], 0.8 * alpha);
    poly(
      [255, 236, 150],
      [
        [32.5, 47.5],
        [33.8, 44.6],
        [36.6, 44.2],
        [34.4, 42.4],
        [35, 39.6],
        [32.5, 41.2],
        [30, 39.6],
        [30.6, 42.4],
        [28.4, 44.2],
        [31.2, 44.6],
      ],
    );
    box(6, 0, 7, 5, [214, 40, 44]);
    box(9, 0, 1.2, 5, [250, 220, 90]);
    box(14, 0, 5, 4, [70, 130, 200]);
    person(13, 19, { shirt: [200, 50, 60], hair: FAIR, big: 0.85 }, 12);
  } else {
    // The family at the table, singing.
    person(8, 27, { shirt: [60, 110, 80], hair: GREY, skin: 2, sing: true }, 13);
    person(23, 29, { shirt: [190, 40, 50], hair: BROWN, hat: 'santa', sing: true }, 14);
    person(38, 25, { shirt: [90, 110, 180], hair: BLACK, skin: 1, sing: true }, 15);
    table(9, [252, 250, 244]);
    candle(16, 9, 2);
    candle(31, 9, 3);
    oval(23.5, 10.4, 5, 1.5, [226, 226, 232]);
    oval(23.5, 11, 3.4, 1.2, [200, 140, 80]);
    // Sprigs of spruce on the cloth.
    box(4, 9.4, 6, 1, [50, 120, 70]);
    box(37, 9.4, 6, 1, [50, 120, 70]);
  }
}

const DAYS: [(d: number) => number, (i: number) => void][] = [
  [(d) => env(d, 67.05, 68, 0.3), halloween],
  [(d) => env(d, 78.05, 79, 0.3), independence],
  [(d) => env(d, 93.05, 94, 0.3), thanksgiving],
  [(d) => env(d, 103.05, 104, 0.3), mikolajki],
  [(d) => env(d, 120.6, 123, 0.4), wigilia],
];

/** Draws whoever is behind window `i` (0 the left one, 1 the right) today. The caller has clipped to the glass. */
export function drawWindowScene(i: number, left: number, sill: number, height: number): void {
  for (const [level, scene] of DAYS) {
    const a = level(S.d) * S.lights;
    if (a < 0.02) continue;
    ox = left;
    oy = sill;
    k = height / 46;
    alpha = a;
    // The room behind them, brighter than on an ordinary evening.
    S.ctx.fillStyle = paint([255, 216, 140]);
    S.ctx.fillRect(X(0), Y(46), 46 * k, 46 * k);
    box(0, 30, 46, 16, [236, 176, 110], 0.5);
    scene(i);
  }
}
