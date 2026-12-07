import { S, glow, raw } from './scene';
import { type Face, drawHairBack, drawHead } from './toon';
import { type RGB, clamp, env, lerp } from './util';

// Who is at home. On the holidays the lamps are on and the people of the house can be seen through its two
// windows, getting on with the evening: talking across the table, eating, singing, carrying things through
// the room. Nobody stands and looks out, except the child watching for St Nicholas.
// Everything here is drawn in a window's own units: about 47 across and 46 up from the sill.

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

const FAIR: RGB = [246, 212, 184];
const TAN: RGB = [222, 172, 134];
const DEEP: RGB = [172, 118, 84];

interface Cast {
  x: number;
  /** Height of the middle of the head above the sill. */
  h: number;
  r: number;
  shirt: RGB;
  face: Face;
  seed: number;
  hat?: 'witch' | 'santa';
}

type Held = 'glass' | 'fork' | 'flag' | 'dish' | 'gift' | 'spoon';

interface Act {
  /** Which way the head is turned: towards whoever they are with. */
  turn?: number;
  mouth?: 'smile' | 'talk' | 'sing' | 'grin';
  gazeY?: number;
  /** 0 arm down, 1 hand up by the face. */
  arm?: number;
  hold?: Held;
  bounce?: boolean;
  sing?: boolean;
  dx?: number;
  walk?: boolean;
}

function held(what: Held, x: number, y: number, r: number): void {
  const { ctx, time } = S;
  if (what === 'glass') {
    poly(
      [255, 240, 190],
      [
        [x - 0.9 * r * 0.4, y + 1.6],
        [x + 0.9 * r * 0.4, y + 1.6],
        [x, y - 0.4],
      ],
      0.95,
    );
    box(x - 0.12, y - 2, 0.24, 1.7, [255, 250, 230]);
  } else if (what === 'fork' || what === 'spoon') {
    box(x - 0.15, y, 0.3, 3, [214, 216, 224]);
    oval(x, y + 3.2, 0.6, 0.8, what === 'fork' ? [190, 110, 60] : [236, 150, 60]);
  } else if (what === 'flag') {
    const w = Math.sin(time * 5) * 0.8;
    box(x - 0.15, y, 0.3, 9, [140, 110, 80]);
    poly(
      [250, 250, 250],
      [
        [x, y + 9],
        [x + 8, y + 8.6 + w],
        [x + 8, y + 6.4 + w],
        [x, y + 6.8],
      ],
    );
    poly(
      [220, 20, 60],
      [
        [x, y + 6.8],
        [x + 8, y + 6.4 + w],
        [x + 8, y + 4.2 + w],
        [x, y + 4.6],
      ],
    );
  } else if (what === 'dish') {
    oval(x, y + 0.6, 4.4, 1.2, [222, 224, 230]);
    oval(x, y + 2, 3.2, 2, [190, 116, 56]);
    ctx.strokeStyle = paint([255, 255, 255], 0.5);
    ctx.lineWidth = 0.4 * k;
    ctx.beginPath();
    ctx.moveTo(X(x), Y(y + 4.4));
    ctx.quadraticCurveTo(X(x + 1 + Math.sin(time * 2)), Y(y + 6), X(x), Y(y + 8));
    ctx.stroke();
  } else {
    box(x - 3, y, 6, 5, [214, 40, 60]);
    box(x - 0.5, y, 1, 5, [255, 220, 100]);
    box(x - 3, y + 2.1, 6, 0.8, [255, 220, 100]);
    oval(x - 1, y + 5.4, 1.1, 0.8, [255, 220, 100]);
    oval(x + 1, y + 5.4, 1.1, 0.8, [255, 220, 100]);
  }
}

/** One of the household, alive: breathing, shifting, blinking, looking at whoever is talking. */
function actor(a: Cast, o: Act = {}): void {
  const { ctx, time } = S;
  const r = a.r;
  const bounce = o.bounce ? Math.abs(Math.sin(time * 4.2 + a.seed)) * 1.5 : 0;
  const stride = o.walk ? Math.abs(Math.sin(time * 6 + a.seed)) * 0.9 : 0;
  const sway = o.sing ? Math.sin(time * 2.2) * 1.5 : Math.sin(time * 0.6 + a.seed * 3) * 0.6;
  const nod = o.mouth === 'talk' ? Math.sin(time * 5 + a.seed) * 0.3 : Math.sin(time * 1.2 + a.seed * 2) * 0.35;
  const x = a.x + (o.dx ?? 0) + sway;
  const h = a.h + bounce + stride + nod;
  const turn = clamp((o.turn ?? 0) + 0.22 * Math.sin(time * 0.43 + a.seed * 5), -1, 1);
  const neck = h - r * 1.05;
  const bx = a.x + (o.dx ?? 0) + sway * 0.5;

  drawHairBack(paint, X(x), Y(h), r * k, a.face, { turn, seed: a.seed });

  // Shoulders, sloping, and the neck.
  ctx.fillStyle = paint(a.shirt);
  ctx.beginPath();
  ctx.moveTo(X(bx - r * 1.75), Y(-3));
  ctx.lineTo(X(bx - r * 1.75), Y(neck - r * 1.5));
  ctx.quadraticCurveTo(X(bx - r * 1.6), Y(neck - r * 0.3), X(bx - r * 0.45), Y(neck - r * 0.12));
  ctx.lineTo(X(bx + r * 0.45), Y(neck - r * 0.12));
  ctx.quadraticCurveTo(X(bx + r * 1.6), Y(neck - r * 0.3), X(bx + r * 1.75), Y(neck - r * 1.5));
  ctx.lineTo(X(bx + r * 1.75), Y(-3));
  ctx.fill();
  box(x - r * 0.3 + turn * r * 0.1, neck - r * 0.35, r * 0.6, r * 0.6, [
    a.face.skin[0] * 0.9,
    a.face.skin[1] * 0.88,
    a.face.skin[2] * 0.86,
  ]);

  drawHead(paint, X(x), Y(h), r * k, a.face, { turn, gazeY: o.gazeY, mouth: o.mouth, seed: a.seed });

  if (a.hat === 'witch') {
    poly(
      [38, 30, 56],
      [
        [x - r * 1.9, h + r * 0.62],
        [x + r * 1.9, h + r * 0.62],
        [x + r * 0.9, h + r * 0.95],
        [x + r * 0.5 + Math.sin(time * 1.3) * 0.4, h + r * 3.2],
        [x - r * 0.9, h + r * 0.95],
      ],
    );
    box(x - r * 0.9, h + r * 0.8, r * 1.8, r * 0.3, [150, 80, 200]);
  } else if (a.hat === 'santa') {
    const flop = Math.sin(time * 2.2) * r * 0.3;
    poly(
      [214, 40, 44],
      [
        [x - r * 1.1, h + r * 0.6],
        [x + r * 1.1, h + r * 0.6],
        [x + r * 1.5 + flop, h + r * 2.2],
      ],
    );
    box(x - r * 1.2, h + r * 0.45, r * 2.4, r * 0.4, [250, 250, 250]);
    oval(x + r * 1.5 + flop, h + r * 2.2, r * 0.34, r * 0.34, [250, 250, 250]);
  }

  // An arm, when it has something to do.
  if (o.arm !== undefined) {
    const side = turn >= 0 ? 1 : -1;
    const sx = bx + side * r * 1.35;
    const sy = neck - r * 0.75;
    const hx = bx + side * lerp(r * 2.1, r * 1.0, o.arm);
    const hy = lerp(neck - r * 1.9, h - r * 0.75, o.arm);
    ctx.strokeStyle = paint([a.shirt[0] * 0.88, a.shirt[1] * 0.88, a.shirt[2] * 0.88]);
    ctx.lineWidth = r * 0.62 * k;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(X(sx), Y(sy));
    ctx.lineTo(X(sx + side * r * 0.9), Y(Math.min(sy, hy) - r * 0.7));
    ctx.lineTo(X(hx), Y(hy));
    ctx.stroke();
    oval(hx, hy, r * 0.36, r * 0.36, a.face.skin);
    if (o.hold !== undefined) held(o.hold, hx + side * r * 0.2, hy + r * 0.2, r);
  }
}

/** Somebody crossing the room behind the others, now and then, with something in their hands. */
function passer(a: Cast, hold: Held, every: number, offset: number): void {
  const t = ((S.time + offset) % every) / every;
  const cross = 0.42; // share of the time they are in view
  if (t > cross) return;
  const p = t / cross;
  const rightward = Math.floor((S.time + offset) / every) % 2 === 0;
  actor(a, {
    dx: (rightward ? lerp(-14, 62, p) : lerp(62, -14, p)) - a.x,
    turn: rightward ? 0.9 : -0.9,
    arm: 0.35,
    hold,
    walk: true,
  });
}

/** Two or three people in conversation: one talks, the others turn to listen, and it passes round. */
function chat(cast: Cast[], extra: (i: number, talking: boolean) => Act = () => ({})): void {
  const speaker = Math.floor(Math.max(0, S.time) / 2.6) % cast.length;
  cast.forEach((a, i) => {
    const talking = i === speaker;
    const other = cast[talking ? (i + 1) % cast.length : speaker]!;
    actor(a, {
      turn: Math.sign(other.x - a.x) * (talking ? 0.55 : 0.75),
      mouth: talking ? 'talk' : 'smile',
      ...extra(i, talking),
    });
  });
}

function flame(x: number, y: number, seed: number): void {
  const f = 1 + 0.25 * Math.sin(S.time * 11 + seed);
  glow(X(x), Y(y + 1.5), 8 * k, [255, 200, 100], 0.6 * alpha);
  oval(x, y + 1.6, 0.9, 1.9 * f, [255, 232, 150]);
}

function table(top: number, cloth: RGB): void {
  box(-2, -2, 54, top + 2, cloth);
  box(-2, top - 1, 54, 1, [cloth[0] * 0.85, cloth[1] * 0.85, cloth[2] * 0.85]);
}

function candle(x: number, y: number, seed: number): void {
  box(x - 0.8, y, 1.6, 5, [250, 246, 232]);
  flame(x, y + 5, seed);
}

// ---------------------------------------------------------------- the household

const GRAN: Cast = {
  x: 9,
  h: 26,
  r: 6.6,
  shirt: [176, 84, 110],
  face: { skin: FAIR, hair: [214, 214, 222], style: 'bun', glasses: true, eye: [90, 120, 160] },
  seed: 1,
};
const GRANDPA: Cast = {
  x: 37,
  h: 27,
  r: 6.8,
  shirt: [84, 120, 96],
  face: { skin: FAIR, hair: [206, 206, 212], style: 'bald', moustache: true },
  seed: 2,
};
const MUM: Cast = {
  x: 12,
  h: 27,
  r: 6.6,
  shirt: [70, 130, 150],
  face: { skin: TAN, hair: [52, 34, 30], style: 'long', eye: [70, 110, 70] },
  seed: 3,
};
const DAD: Cast = {
  x: 37,
  h: 28,
  r: 6.8,
  shirt: [200, 110, 60],
  face: { skin: DEEP, hair: [34, 26, 26], style: 'short' },
  seed: 4,
};
const GIRL: Cast = {
  x: 33,
  h: 18,
  r: 6.2,
  shirt: [240, 190, 60],
  face: { skin: TAN, hair: [120, 66, 34], style: 'pony', eye: [70, 110, 70] },
  seed: 5,
};
const BOY: Cast = {
  x: 14,
  h: 17,
  r: 6.2,
  shirt: [90, 130, 210],
  face: { skin: FAIR, hair: [226, 176, 90], style: 'curly', eye: [70, 120, 190] },
  seed: 6,
};
const at = (c: Cast, x: number, h = c.h): Cast => ({ ...c, x, h });

// ---------------------------------------------------------------- the days

function halloween(i: number): void {
  const { time } = S;
  if (i === 0) {
    // A witch stirring something, and a small ghost that will not keep still.
    const gx = 34 + Math.sin(time * 0.9) * 5;
    const bob = Math.sin(time * 3) * 1.4;
    actor(
      { ...at(MUM, 13, 25), shirt: [70, 44, 100], hat: 'witch' },
      { turn: Math.sign(gx - 13) * 0.7, mouth: 'grin', arm: 0.25 + 0.2 * Math.sin(time * 3), hold: 'spoon' },
    );
    poly(
      [246, 246, 252],
      [
        [gx - 7, -2],
        [gx - 6.6, 14 + bob],
        [gx - 4, 21 + bob],
        [gx, 23 + bob],
        [gx + 4, 21 + bob],
        [gx + 6.6, 14 + bob],
        [gx + 7, -2],
      ],
    );
    const look = Math.sin(time * 0.9 + 1) * 0.8;
    oval(gx - 2.4 + look, 16 + bob, 1.3, 1.9, [30, 26, 40]);
    oval(gx + 2.4 + look, 16 + bob, 1.3, 1.9, [30, 26, 40]);
    oval(gx + look, 12 + bob, 1, 1.4, [30, 26, 40]);
  } else {
    // A lantern on the sill, and somebody counting out sweets for the door.
    passer({ ...at(DAD, 0), shirt: [120, 24, 34] }, 'gift', 9, 0);
    oval(11, 5, 7, 5.6, [236, 124, 30]);
    box(10.3, 10, 1.6, 2.4, [80, 110, 50]);
    const fl = 0.8 + 0.2 * Math.sin(time * 9);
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
    chat([at(GRANDPA, 12), at(GRAN, 36)]);
    return;
  }
  // A paper flag, waved, and somebody to wave it at.
  chat([at(MUM, 12), at(BOY, 34, 18)], (n) => (n === 1 ? { arm: 0.75, hold: 'flag', bounce: true } : {}));
}

function thanksgiving(i: number): void {
  const { ctx, time } = S;
  if (i === 0) {
    // More keeps arriving from the kitchen.
    passer(at(MUM, 0, 30), 'dish', 11, 0);
    chat([GRAN, GRANDPA], (n, talking) =>
      talking ? {} : { arm: Math.max(0, Math.sin(time * 1.5 + n * 2)) ** 3, hold: 'fork' },
    );
    table(9, [250, 246, 236]);
    // The bird, on its dish, steaming.
    oval(23, 10, 11, 2.2, [206, 210, 216]);
    oval(23, 14.5, 8.5, 5.4, [176, 100, 44]);
    oval(21, 16, 4.5, 2.6, [214, 140, 70], 0.8);
    for (const side of [-1, 1]) {
      oval(23 + side * 8, 12.6, 3.4, 2.2, [164, 90, 40]);
      oval(23 + side * 11.6, 13.6, 1.3, 1.3, [246, 240, 226]);
    }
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
    // A toast at one end of the table; at the other, somebody who has seen the pie.
    const toast = Math.max(0, Math.sin(time * 0.9)) ** 2;
    actor(at(DAD, 12), { turn: 0.7, mouth: toast > 0.5 ? 'grin' : 'talk', arm: 0.3 + 0.6 * toast, hold: 'glass' });
    actor(GIRL, { turn: -0.6 + Math.sin(time * 0.8) * 0.4, mouth: 'grin', bounce: true, gazeY: 0.6 });
    table(9, [250, 246, 236]);
    candle(24, 9, 1);
    oval(8, 10.4, 5, 1.6, [214, 160, 92]);
    oval(8, 10.8, 3.8, 1.1, [206, 110, 40]);
    oval(41, 10.6, 4, 1.6, [236, 140, 50]);
  }
}

function mikolajki(i: number): void {
  const { time } = S;
  if (i === 0) {
    // A child at the glass, searching the sky, breath misting the pane.
    const scan = Math.sin(time * 0.5);
    actor({ ...BOY, x: 23, h: 19, r: 8.4 }, { turn: scan * 0.7, gazeY: -1, mouth: scan > 0.6 ? 'grin' : 'smile' });
    oval(11, 2, 3, 2.4, FAIR);
    oval(35, 2, 3, 2.4, FAIR);
    oval(23 + scan * 4, 9, 6 + Math.sin(time * 1.4) * 1.5, 4, [255, 255, 255], 0.22);
  } else {
    // Behind the child's back, somebody on tiptoe with a parcel; and a boot on the sill, already filled.
    passer(at(DAD, 0), 'gift', 10, 3);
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
    // The tree; presents arriving under it; and two who cannot wait.
    box(33.2, 0, 2.6, 5, [90, 60, 40]);
    for (let t = 0; t < 4; t++) {
      const base = 4 + t * 9;
      const half = 13 - t * 2.6;
      poly(
        [28 + t * 6, 104 + t * 8, 60],
        [
          [34.5 - half, base],
          [34.5 + half, base],
          [34.5, base + 15],
        ],
      );
    }
    for (let n = 0; n < 16; n++) {
      const ty = 6 + ((n * 7) % 30);
      const half = 11.5 - ty * 0.29;
      const tx = 34.5 + (((n * 37) % 100) / 50 - 1) * half;
      const c = LAMPS[n % LAMPS.length]!;
      const tw = 0.55 + 0.45 * Math.sin(time * 3 + n * 1.7);
      glow(X(tx), Y(ty), 3.4 * k, c, 0.8 * alpha * tw);
      oval(tx, ty, 0.7, 0.7, c);
    }
    glow(X(34.5), Y(44), 7 * k, [255, 230, 140], 0.8 * alpha);
    poly(
      [255, 236, 150],
      [
        [34.5, 47.5],
        [35.8, 44.6],
        [38.6, 44.2],
        [36.4, 42.4],
        [37, 39.6],
        [34.5, 41.2],
        [32, 39.6],
        [32.6, 42.4],
        [30.4, 44.2],
        [33.2, 44.6],
      ],
    );
    passer(at(MUM, 0, 29), 'gift', 12, 1);
    box(24, 0, 6, 5, [70, 130, 200]);
    box(26.5, 0, 1, 5, [250, 220, 90]);
    actor({ ...at(BOY, 9, 17), shirt: [200, 50, 60] }, { turn: 0.8, gazeY: -0.8, mouth: 'grin', bounce: true });
    actor(at(GIRL, 19, 15), {
      turn: 0.5 + Math.sin(time * 0.7) * 0.4,
      gazeY: -0.6,
      arm: 0.7 + 0.2 * Math.sin(time * 3),
    });
  } else {
    // Carols at the table, swaying together, the candles lit.
    actor(at(GRAN, 8), { turn: 0.5, mouth: 'sing', sing: true });
    actor({ ...at(DAD, 24, 30), hat: 'santa' }, { turn: Math.sin(time * 0.5) * 0.6, mouth: 'sing', sing: true });
    actor(at(GRANDPA, 40, 26), { turn: -0.5, mouth: 'sing', sing: true });
    table(9, [252, 250, 244]);
    candle(16, 9, 2);
    candle(32, 9, 3);
    oval(24, 10.4, 5, 1.5, [226, 226, 232]);
    oval(24, 11, 3.4, 1.2, [200, 140, 80]);
    box(4, 9.4, 6, 1, [50, 120, 70]);
    box(38, 9.4, 6, 1, [50, 120, 70]);
    // Notes rising off the singing.
    const { ctx } = S;
    ctx.textAlign = 'center';
    ctx.font = `${5 * k}px system-ui, sans-serif`;
    for (let n = 0; n < 3; n++) {
      const t = (time * 0.3 + n / 3) % 1;
      ctx.fillStyle = paint([255, 255, 255], (1 - t) * 0.8);
      ctx.fillText('♪', X(10 + n * 14 + Math.sin(t * 6 + n) * 2), Y(36 + t * 9));
    }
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
    // The room behind them, brighter than on an ordinary evening, with a picture rail.
    S.ctx.fillStyle = paint([255, 216, 140]);
    S.ctx.fillRect(X(-2), Y(48), 56 * k, 50 * k);
    box(-2, 31, 56, 17, [236, 176, 110], 0.5);
    box(-2, 30.4, 56, 0.8, [200, 140, 90], 0.6);
    scene(i);
  }
}
