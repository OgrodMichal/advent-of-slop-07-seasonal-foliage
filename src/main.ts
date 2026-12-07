import './style.css';
import { TEMPO, beat, canPlay, setMuted, setParty, unlock } from './audio';
import { bringers, door } from './bringers';
import { drawWindowScene } from './windows';
import { drawPartyAir, partyActors, partyLevel } from './party';
import { actors, drawAir, drawSkyEvents } from './events';
import { S, SNOW, css, glow, gy, raw, sc } from './scene';
import {
  SPRUCE_F,
  buildTrees,
  drawFallers,
  drawLitter,
  drawSpruce,
  drawTree,
  drawTreeShadows,
  gust,
  trees,
  updateLeaves,
} from './trees';
import { type RGB, clamp, env, hash, key, keyC, lerp, mix, rng, scale, smooth } from './util';

// A garden from 25 August to 24 December. The scroll position is the date; everything in the picture is a
// function of the date (and, for what moves, of the clock), so scrolling back up turns the year back.

const DAYS = 122;
const START = Date.UTC(2026, 7, 25);

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

const canvas = document.createElement('canvas');
canvas.id = 'scene';
canvas.setAttribute('role', 'img');
canvas.setAttribute(
  'aria-label',
  'A garden with trees and a cottage. Scrolling moves the date from late summer to Christmas Eve.',
);
document.body.append(canvas);
S.ctx = canvas.getContext('2d', { alpha: false })!;
const ctx = S.ctx;

// ---------------------------------------------------------------- the calendar

/** [first day, last day, what the caption says]. The first one that matches is shown. */
const CAPTIONS: [number, number, string][] = [
  [0, 5, 'Late summer. The garden is still green.'],
  [8, 16, 'The pumpkins are swelling on the vine.'],
  [18, 26.8, 'Babie lato: gossamer threads drift on the warm air.'],
  [27, 28, '21 September. A birthday party! Do you remember the 21st night of September?'],
  [29, 30, '23 September. The first day of autumn.'],
  [31, 43, 'The wild geese are leaving.'],
  [45, 56, 'Złota polska jesień, the golden Polish autumn.'],
  [57, 65, 'A hedgehog is looking for a place to sleep.'],
  [67, 68, '31 October. Halloween.'],
  [68.3, 69.2, "1 November. All Saints' Day: candles for those remembered."],
  [71, 76, 'November rain.'],
  [78, 79, '11 November. Polish Independence Day.'],
  [81.5, 90, 'Fog settles in the garden.'],
  [93, 94, '26 November. Thanksgiving.'],
  [96.5, 100.5, 'The first snow.'],
  [103, 104, "6 December. Mikołajki: St Nicholas' Day."],
  [106, 112.5, 'Somebody has built a snowman.'],
  [118, 119, '21 December. The winter solstice, the longest night.'],
  [121, 123, '24 December. Wigilia: the first star.'],
];

/** Days that deserve more of the scroll than their share, so a flick of the wheel does not skip them. */
const SLOW: [number, number][] = [
  [27, 28],
  [66.6, 68],
  [68, 69.5],
  [77.8, 79.3],
  [92.6, 94.4],
  [102.1, 104],
  [29, 30],
  [118, 119],
  [121, 122],
];

// Scroll fraction -> day, through a table of how much scroll each tenth of a day takes.
const STEPS = DAYS * 10;
const cumulative: number[] = [0];
for (let i = 0; i < STEPS; i++) {
  const day = (i + 0.5) / 10;
  let w = 1;
  for (const [a, b] of SLOW) w += 9 * env(day, a, b, 0.25);
  cumulative.push(cumulative[i]! + w);
}
const TOTAL = cumulative[STEPS]!;

const dayAt = (t: number): number => {
  const target = clamp(t) * TOTAL;
  let lo = 0;
  let hi = STEPS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid]! <= target) lo = mid;
    else hi = mid;
  }
  const a = cumulative[lo]!;
  const b = cumulative[hi]!;
  return (lo + (target - a) / (b - a || 1)) / 10;
};
const scrollAt = (day: number): number => {
  const i = clamp(day * 10, 0, STEPS);
  const lo = Math.floor(i);
  return lerp(cumulative[lo]!, cumulative[Math.min(lo + 1, STEPS)]!, i - lo) / TOTAL;
};

// ---------------------------------------------------------------- words over the picture

const hud = document.createElement('div');
hud.className = 'hud';
const dateEl = document.createElement('div');
dateEl.className = 'date';
const captionEl = document.createElement('div');
captionEl.className = 'caption';
captionEl.setAttribute('aria-live', 'polite');
hud.append(dateEl, captionEl);

const rail = document.createElement('div');
rail.className = 'rail';
rail.setAttribute('aria-hidden', 'true');
const railFill = document.createElement('div');
railFill.className = 'fill';
const railLine = document.createElement('div');
railLine.className = 'line';
rail.append(railLine, railFill);
for (const [day, name] of [
  [7, 'Sep'],
  [37, 'Oct'],
  [68, 'Nov'],
  [98, 'Dec'],
] as const) {
  const tick = document.createElement('div');
  tick.className = 'tick';
  tick.textContent = name;
  tick.style.left = `${scrollAt(day) * 100}%`;
  rail.append(tick);
}

const hint = document.createElement('div');
hint.className = 'hint';
hint.innerHTML = 'Scroll, and the year turns<span>↓</span>';
document.body.append(hud, rail, hint);

// Sound: only the party has any, and a browser wants a click, a tap or a key before it lets a page play.
const soundEl = document.createElement('button');
soundEl.className = 'sound';
soundEl.type = 'button';
let soundOn = true;
const labelSound = (): void => {
  soundEl.textContent = soundOn ? '♪ Sound on' : '♪ Sound off';
  soundEl.setAttribute('aria-pressed', String(soundOn));
};
labelSound();
soundEl.addEventListener('click', () => {
  // The first click on a silent page is somebody asking for the music, not turning it off.
  if (canPlay()) soundOn = !soundOn;
  else soundOn = true;
  setMuted(!soundOn);
  labelSound();
});
for (const type of ['pointerdown', 'keydown', 'touchend'] as const) {
  window.addEventListener(type, unlock, { passive: true });
}
document.body.append(soundEl);

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
let shownDate = '';
let shownCaption = '';
let firstHud = true;

function updateHud(): void {
  const date = dateFormat.format(START + Math.min(Math.floor(S.d), DAYS - 1) * 86400000);
  if (date !== shownDate) {
    shownDate = date;
    dateEl.textContent = date;
  }
  let caption = '';
  for (const [a, b, text] of CAPTIONS) {
    if (S.d >= a && S.d <= b) {
      caption = text;
      break;
    }
  }
  if (caption !== shownCaption) {
    shownCaption = caption;
    if (caption !== '') captionEl.textContent = caption;
    captionEl.classList.toggle('on', caption !== '');
  }
  railFill.style.width = `${scrollAt(S.d) * 100}%`;
  if (S.d > 1.2 && hint.style.opacity !== '0') {
    if (firstHud) hint.style.transition = 'none';
    hint.style.opacity = '0';
  } else if (S.d <= 1.2 && hint.style.opacity === '0') {
    hint.style.transition = '';
    hint.style.opacity = '1';
  }
  firstHud = false;
}

// ---------------------------------------------------------------- the lie of the land

/** One tree of the forest behind the garden. */
interface Wood {
  x: number;
  base: number;
  h: number;
  w: number;
  row: number;
  fir: boolean;
  hue: number;
  turn: number;
  /** Clumps of the crown: across, up, radius. */
  puffs: [number, number, number][];
}

const land = {
  ridges: [] as number[][],
  forest: [] as Wood[],
  patches: [] as { x: number; f: number; r: number; dark: boolean }[],
  tufts: [] as { x: number; f: number; h: number; lean: number }[],
  blades: [] as { x: number; h: number; lean: number; ph: number; shade: number }[],
  stars: [] as { x: number; y: number; r: number; ph: number }[],
  clouds: [] as { x: number; y: number; s: number; v: number; puffs: [number, number, number][] }[],
  flakes: [] as { x: number; y: number; z: number; ph: number }[],
  grain: null as CanvasPattern | null,
};

function buildLand(): void {
  const { W, H, u } = S;
  const r = rng(3);
  land.ridges = [0, 1, 2].map((k) => {
    const pts: number[] = [];
    const base = S.hy - H * [0.24, 0.17, 0.1][k]!;
    const amp = H * [0.07, 0.05, 0.03][k]!;
    for (let x = 0; x <= W + 12; x += 12) {
      const a = x / (420 * u) + k * 9;
      pts.push(base - amp * (Math.sin(a) * 0.6 + Math.sin(a * 2.3 + k) * 0.3 + Math.sin(a * 5.1) * 0.1));
    }
    return pts;
  });
  // Three ranks of forest, the back one smaller and paler with distance.
  land.forest = [];
  for (let row = 0; row < 3; row++) {
    const k = 0.72 + row * 0.16;
    for (let x = -40 * u; x < W + 40 * u; x += (17 + r() * 17) * u * k) {
      const fir = r() < 0.32;
      const h = (fir ? 120 + r() * 90 : 100 + r() * 80) * u * k;
      const w = h * (fir ? 0.2 : 0.3 + r() * 0.08);
      const puffs: [number, number, number][] = [];
      for (let i = 0; i < 6; i++) {
        const up = 0.5 + r() * 0.48;
        puffs.push([(r() - 0.5) * 1.7 * (1.25 - up), up, 0.48 + r() * 0.3]);
      }
      puffs.sort((a, b) => a[1] - b[1]);
      land.forest.push({ x, base: S.hy + (row - 1.4) * 5 * u, h, w, row, fir, hue: r(), turn: 28 + r() * 26, puffs });
    }
  }
  land.patches = [];
  for (let i = 0; i < 70; i++) {
    land.patches.push({ x: r() * W, f: r() ** 1.4, r: (60 + r() * 170) * u, dark: r() < 0.55 });
  }
  land.tufts = [];
  for (let i = 0; i < 1100; i++) {
    land.tufts.push({ x: r() * W, f: 0.03 + r() ** 0.7 * 0.97, h: 4 + r() * 8, lean: (r() - 0.5) * 6 });
  }
  land.blades = [];
  const n = Math.round(W / (4.2 * u));
  for (let i = 0; i < n; i++) {
    land.blades.push({
      x: (i / n) * W + (r() - 0.5) * 8 * u,
      h: (16 + r() * r() * 62) * u,
      lean: (r() - 0.5) * 22 * u,
      ph: r() * 6.28,
      shade: (r() * 3) | 0,
    });
  }
  land.stars = [];
  for (let i = 0; i < 260; i++) {
    land.stars.push({ x: r() * W, y: r() ** 1.5 * S.hy, r: (0.5 + r() * r() * 1.5) * u, ph: r() * 6.28 });
  }
  land.clouds = [];
  for (let i = 0; i < 11; i++) {
    const puffs: [number, number, number][] = [];
    for (let j = 0; j < 7; j++) puffs.push([(r() - 0.5) * 2.2, (r() - 0.5) * 0.36, 0.5 + r() * 0.55]);
    land.clouds.push({ x: r(), y: 0.06 + r() * 0.42, s: (70 + r() * 90) * u, v: 0.004 + r() * 0.006, puffs });
  }
  land.flakes = [];
  for (let i = 0; i < 520; i++) land.flakes.push({ x: r(), y: r(), z: 0.3 + r() * 0.7, ph: r() * 6.28 });

  const g = document.createElement('canvas');
  g.width = g.height = 128;
  const gc = g.getContext('2d')!;
  const img = gc.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = r() < 0.5 ? 0 : 255;
    img.data[i + 3] = (r() * 16) | 0;
  }
  gc.putImageData(img, 0, 0);
  land.grain = ctx.createPattern(g, 'repeat');
}

// ---------------------------------------------------------------- the light

const SUN_HEIGHT: [number, number][] = [
  [0, 0.74],
  [30, 0.5],
  [50, 0.26],
  [60, 0.1],
  [67.3, 0.0],
  [70.5, -0.12],
  [76, -0.3],
];

const SKY_TOP: [number, RGB][] = [
  [-0.3, [6, 9, 24]],
  [-0.12, [18, 24, 62]],
  [0, [48, 62, 118]],
  [0.1, [70, 112, 174]],
  [0.26, [62, 122, 196]],
  [0.5, [50, 114, 200]],
];
const SKY_MID: [number, RGB][] = [
  [-0.3, [10, 15, 36]],
  [-0.12, [56, 46, 96]],
  [0, [168, 112, 128]],
  [0.1, [176, 184, 204]],
  [0.26, [140, 186, 226]],
  [0.5, [118, 174, 228]],
];
const SKY_LOW: [number, RGB][] = [
  [-0.3, [20, 27, 54]],
  [-0.12, [160, 86, 100]],
  [0, [250, 142, 76]],
  [0.1, [252, 200, 124]],
  [0.26, [238, 226, 192]],
  [0.5, [192, 222, 242]],
];
const LIGHT: [number, RGB][] = [
  [-0.3, [0.4, 0.46, 0.68]],
  [-0.12, [0.5, 0.48, 0.66]],
  [0, [0.84, 0.62, 0.55]],
  [0.1, [1.02, 0.84, 0.64]],
  [0.26, [1.02, 0.96, 0.85]],
  [0.5, [1, 1, 1]],
];
const CLOUD: [number, RGB][] = [
  [-0.3, [44, 50, 76]],
  [-0.12, [118, 88, 122]],
  [0, [255, 168, 120]],
  [0.1, [255, 228, 196]],
  [0.3, [255, 255, 255]],
];
const SUN: [number, RGB][] = [
  [-0.05, [255, 96, 50]],
  [0.03, [255, 150, 70]],
  [0.12, [255, 212, 140]],
  [0.3, [255, 246, 224]],
];

let rain = 0;
let snowing = 0;
let fog = 0;
let sky: { top: RGB; mid: RGB; low: RGB } = { top: [0, 0, 0], mid: [0, 0, 0], low: [0, 0, 0] };

function updateWorld(): void {
  const { d, W, H } = S;
  S.e = key(d, SUN_HEIGHT);
  S.night = smooth(0, -0.2, S.e);
  S.lights = smooth(0.1, -0.04, S.e);
  S.snow = Math.max(smooth(96.8, 100, d) * 0.5, smooth(96.8, 100, d) * 0.5 + smooth(102, 111, d) * 0.5);
  rain = Math.max(env(d, 71.8, 75.8, 1), env(d, 84.5, 87.5, 1) * 0.6);
  snowing = Math.max(env(d, 96.5, 100, 0.8) * 0.6, env(d, 105.5, 118.5, 1.2) * (0.65 + 0.35 * Math.sin(d * 0.9)));
  fog = Math.max(env(d, 81, 91, 2.5), rain * 0.5, snowing * 0.3);
  S.overcast = Math.max(
    env(d, 70, 76.5, 1.5),
    env(d, 82, 90, 2) * 0.8,
    env(d, 96, 118.5, 1.5) * 0.75 * (1 - env(d, 102.7, 104.3, 0.5)),
  );
  S.wind = gust(S.time) * (1 + rain);

  const grey = 1 - S.overcast * 0.55;
  const dull = (c: RGB): RGB => {
    const l = (c[0] + c[1] + c[2]) / 3;
    return mix(c, [l * 0.95, l, l * 1.06], S.overcast * 0.7);
  };
  sky = { top: dull(keyC(S.e, SKY_TOP)), mid: dull(keyC(S.e, SKY_MID)), low: dull(keyC(S.e, SKY_LOW)) };
  const light = keyC(S.e, LIGHT);
  // Snow on the ground throws the moonlight back up: winter nights are brighter than November ones.
  const lift = 1 + S.snow * 0.32 * S.night + S.moonA * 0.08;
  S.amb = [
    light[0] * lift * lerp(1, 0.86, S.overcast * (1 - S.night)),
    light[1] * lift * lerp(1, 0.9, S.overcast * (1 - S.night)),
    light[2] * lift * grey ** 0.2,
  ];

  S.sunX = W * (0.56 + 0.22 * smooth(0, 68, d));
  S.sunY = S.hy - S.e * H * 0.66;
  S.moonA = smooth(68.5, 73, d);
  S.moonX = W * (0.24 + 0.2 * smooth(69, 122, d));
  S.moonY = S.hy - H * (0.06 + 0.4 * smooth(68.5, 92, d));
}

// ---------------------------------------------------------------- sky

/** A four-pointed sparkle. */
function sparkle(x: number, y: number, r: number): void {
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
}

// The look is cut paper: flat shapes laid over one another, no soft gradients except where a lamp glows.
function drawSky(): void {
  const { W, H, u, time, d } = S;
  // Bands of colour, each a step further down the sky, with a slow wave to their edges.
  const BANDS = 9;
  for (let i = 0; i < BANDS; i++) {
    const k = i / (BANDS - 1);
    ctx.fillStyle = raw(k < 0.58 ? mix(sky.top, sky.mid, k / 0.58) : mix(sky.mid, sky.low, (k - 0.58) / 0.42));
    if (i === 0) {
      ctx.fillRect(0, 0, W, S.hy + 4);
      continue;
    }
    const y = (S.hy * i) / BANDS;
    ctx.beginPath();
    for (let x = 0; x <= W + 40; x += 40) {
      ctx.lineTo(x, y + Math.sin((x / W) * 4 + i * 1.7 + time * 0.03) * 9 * u);
    }
    ctx.lineTo(W, S.hy + 4);
    ctx.lineTo(0, S.hy + 4);
    ctx.fill();
  }

  const starA = S.night * (1 - S.overcast * 0.85);
  if (starA > 0.02) {
    for (const s of land.stars) {
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.ph);
      ctx.fillStyle = raw([240, 242, 255], starA * tw * (0.45 + (1 - s.y / S.hy) * 0.55));
      if (s.r > 1.15 * u) {
        ctx.beginPath();
        sparkle(s.x, s.y, s.r * 3.2);
        ctx.fill();
      } else ctx.fillRect(s.x, s.y, s.r * 1.3, s.r * 1.3);
    }
  }
  // Wigilia begins when the first star shows.
  const first = env(d, 121, 123, 0.6);
  if (first > 0.01) {
    const x = W * 0.215;
    const y = H * 0.13;
    const pulse = 0.85 + 0.15 * Math.sin(time * 2.4);
    glow(x, y, 80 * u * pulse, [255, 244, 210], 0.5 * first);
    ctx.fillStyle = raw([255, 252, 236], first);
    ctx.beginPath();
    sparkle(x, y, 44 * u * pulse);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    sparkle(0, 0, 17 * u * pulse);
    ctx.fill();
    ctx.restore();
  }

  if (S.moonA > 0.01) {
    const a = S.moonA * (1 - S.overcast * 0.45);
    const r = 30 * u;
    for (const [k, alpha] of [
      [4.6, 0.05],
      [3.2, 0.07],
      [2, 0.1],
    ] as const) {
      ctx.fillStyle = raw([190, 204, 250], alpha * a);
      ctx.beginPath();
      ctx.arc(S.moonX, S.moonY, r * k, 0, 6.3);
      ctx.fill();
    }
    ctx.fillStyle = raw([222, 224, 222], a);
    ctx.beginPath();
    ctx.arc(S.moonX, S.moonY, r, 0, 6.3);
    ctx.fill();
    // The lit side, as a second sheet of paper.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = raw([250, 248, 232], a);
    ctx.beginPath();
    ctx.arc(S.moonX + r * 0.28, S.moonY - r * 0.12, r * 1.02, 0, 6.3);
    ctx.fill();
    ctx.fillStyle = raw([204, 206, 208], 0.55 * a);
    for (const [mx, my, mr] of [
      [-0.2, -0.3, 0.2],
      [0.3, 0.1, 0.28],
      [-0.1, 0.45, 0.16],
      [0.5, -0.42, 0.12],
    ] as const) {
      ctx.beginPath();
      ctx.arc(S.moonX + mx * r, S.moonY + my * r, mr * r, 0, 6.3);
      ctx.fill();
    }
    ctx.restore();
  }

  if (S.e > -0.1) {
    const c = keyC(S.e, SUN);
    const a = (1 - S.overcast * 0.6) * smooth(-0.1, -0.02, S.e);
    ctx.globalCompositeOperation = 'lighter';
    // Rings of light round the sun, and rays turning slowly while it is high.
    for (const [k, alpha] of [
      [300, 0.07],
      [215, 0.09],
      [140, 0.12],
      [80, 0.16],
    ] as const) {
      ctx.fillStyle = raw(c, alpha * a);
      ctx.beginPath();
      ctx.arc(S.sunX, S.sunY, k * u, 0, 6.3);
      ctx.fill();
    }
    const rays = smooth(0.04, 0.3, S.e) * a;
    if (rays > 0.02) {
      ctx.fillStyle = raw(c, 0.06 * rays);
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + time * 0.02;
        const len = (i % 2 === 0 ? 620 : 430) * u;
        ctx.moveTo(S.sunX, S.sunY);
        ctx.lineTo(S.sunX + Math.cos(ang - 0.06) * len, S.sunY + Math.sin(ang - 0.06) * len);
        ctx.lineTo(S.sunX + Math.cos(ang + 0.06) * len, S.sunY + Math.sin(ang + 0.06) * len);
      }
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = raw(mix(c, [255, 255, 246], 0.7), a);
    ctx.beginPath();
    ctx.arc(S.sunX, S.sunY, 30 * u, 0, 6.3);
    ctx.fill();
  }

  // Clouds: flat-bottomed, two sheets each, the lower one in shade.
  const cloudiness = 0.3 + 0.7 * S.overcast;
  const cc = scale(keyC(S.e, CLOUD), 1 - S.overcast * 0.3);
  land.clouds.forEach((c, i) => {
    const a = smooth(i / land.clouds.length - 0.05, i / land.clouds.length + 0.12, cloudiness);
    if (a < 0.02) return;
    const big = 1 + S.overcast * 0.8;
    const size = c.s * big;
    const span = W + size * 5;
    const x = ((((c.x + time * c.v * (1 + rain)) % 1) + 1) % 1) * span - size * 2.5;
    const y = c.y * S.hy;
    for (const [lift, tone, shrink] of [
      [0, 0.84, 1],
      [-0.09, 1, 0.9],
    ] as const) {
      ctx.fillStyle = raw(scale(cc, tone), 0.92 * a);
      ctx.beginPath();
      ctx.roundRect(
        x - size * 1.15 * shrink,
        y - size * 0.26 + lift * size,
        size * 2.3 * shrink,
        size * 0.26,
        size * 0.13,
      );
      for (const [px, , pr] of c.puffs) {
        const r = pr * size * 0.42 * shrink;
        const cx = x + px * size * 0.42 * shrink;
        const cy = y - size * 0.2 - r * 0.45 + lift * size;
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, 6.3);
      }
      ctx.fill();
    }
  });
}

// ---------------------------------------------------------------- hills, lawn, path

function woodColour(turn: number, hue: number): RGB {
  const { d } = S;
  const green: RGB = [58 + hue * 24, 104 + hue * 22, 52];
  const gold = mix([222, 168, 48], [196, 84, 38], hue);
  const bare: RGB = [92, 80, 76];
  let c = mix(green, gold, smooth(turn, turn + 16, d));
  c = mix(c, bare, smooth(turn + 26, turn + 44, d));
  return mix(c, [214, 222, 234], S.snow * 0.8);
}

function drawHills(): void {
  const { W, H } = S;
  const haze = mix(sky.low, sky.mid, 0.35);
  land.ridges.forEach((pts, k) => {
    const wood = woodColour(38 + k * 3, 0.3 + k * 0.15);
    const c = mix(raw3(haze), scale3(wood), [0.22, 0.42, 0.66][k]!);
    ctx.fillStyle = raw(c);
    ctx.beginPath();
    ctx.moveTo(0, H);
    pts.forEach((y, i) => ctx.lineTo(i * 12, y));
    ctx.lineTo(W, H);
    ctx.fill();
  });
}

/** The forest closing the garden in: firs that stay dark, and broadleaves that each turn in their own week. */
function drawForest(): void {
  const { W, d, u } = S;
  const haze = mix(sky.low, sky.mid, 0.4);
  const far = [0.52, 0.3, 0.1];
  for (const t of land.forest) {
    const air = far[t.row]!;
    const paint = (c: RGB, a = 1): string => raw(mix(scale3(c), haze, air), a);
    const sway = S.wind * t.h * 0.012;
    if (t.fir) {
      const dark = mix([20 + t.hue * 10, 52 + t.hue * 14, 40], SNOW, S.snow * 0.5);
      const lit = mix([52, 96, 62], SNOW, S.snow * 0.75);
      ctx.fillStyle = paint([58, 44, 36]);
      ctx.fillRect(t.x - t.w * 0.07, t.base - t.h * 0.14, t.w * 0.14, t.h * 0.14);
      for (let i = 0; i < 5; i++) {
        const bottom = t.base - t.h * (0.08 + 0.18 * i);
        const top = bottom - t.h * 0.33;
        const half = t.w * (1 - 0.17 * i);
        const ax = t.x + sway * (i / 4);
        ctx.fillStyle = paint(dark);
        ctx.beginPath();
        ctx.moveTo(ax - half, bottom);
        ctx.lineTo(ax, top);
        ctx.lineTo(ax + half, bottom);
        ctx.lineTo(ax, bottom - t.h * 0.04);
        ctx.fill();
        ctx.fillStyle = paint(lit, 0.55);
        ctx.beginPath();
        ctx.moveTo(ax, top);
        ctx.lineTo(ax + half, bottom);
        ctx.lineTo(ax + half * 0.15, bottom - t.h * 0.05);
        ctx.fill();
      }
      continue;
    }
    const bare = smooth(t.turn + 24, t.turn + 42, d);
    const gold = mix([226, 172, 46], [200, 78, 36], t.hue);
    const leaf = mix([54 + t.hue * 26, 102 + t.hue * 24, 48], gold, smooth(t.turn, t.turn + 15, d));
    const bark: RGB = t.hue > 0.82 ? [214, 210, 200] : [64, 52, 46];
    ctx.strokeStyle = paint(bark);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, t.w * 0.11);
    ctx.beginPath();
    ctx.moveTo(t.x, t.base);
    ctx.lineTo(t.x + sway * 0.3, t.base - t.h * 0.62);
    ctx.stroke();
    if (bare > 0.02) {
      // Bare boughs, and a grey haze of twigs where the crown was.
      ctx.strokeStyle = paint(mix([64, 52, 46], SNOW, S.snow * 0.5), bare);
      ctx.lineWidth = Math.max(0.8, t.w * 0.05);
      ctx.beginPath();
      for (const [px, py] of t.puffs) {
        ctx.moveTo(t.x, t.base - t.h * Math.min(0.5, py * 0.6));
        ctx.lineTo(t.x + px * t.w + sway, t.base - t.h * py);
      }
      ctx.stroke();
      ctx.fillStyle = paint(mix([104, 90, 88], SNOW, S.snow * 0.6), 0.2 * bare);
      ctx.beginPath();
      for (const [px, py, pr] of t.puffs) {
        ctx.moveTo(t.x + px * t.w + pr * t.w, t.base - t.h * py);
        ctx.arc(t.x + px * t.w, t.base - t.h * py, pr * t.w, 0, 6.3);
      }
      ctx.fill();
    }
    if (bare < 0.98) {
      // Shadowed clumps first, then the side of each that faces the sun.
      ctx.fillStyle = paint(scale(leaf, 0.7), 1 - bare);
      ctx.beginPath();
      for (const [px, py, pr] of t.puffs) {
        const cx = t.x + px * t.w + sway;
        ctx.moveTo(cx + pr * t.w, t.base - t.h * py);
        ctx.arc(cx, t.base - t.h * py, pr * t.w, 0, 6.3);
      }
      ctx.fill();
      ctx.fillStyle = paint(scale(leaf, 1.08), (1 - bare) * 0.9);
      ctx.beginPath();
      for (const [px, py, pr] of t.puffs) {
        const cx = t.x + px * t.w + sway + pr * t.w * 0.2;
        const cy = t.base - t.h * py - pr * t.w * 0.24;
        ctx.moveTo(cx + pr * t.w * 0.66, cy);
        ctx.arc(cx, cy, pr * t.w * 0.66, 0, 6.3);
      }
      ctx.fill();
    }
  }
  // It is dark under the trees.
  const g = ctx.createLinearGradient(0, S.hy - 46 * u, 0, S.hy + 3 * u);
  g.addColorStop(0, 'rgba(8,20,16,0)');
  g.addColorStop(1, `rgba(8,20,16,${0.5 * (1 - S.snow * 0.5)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, S.hy - 46 * u, W, 50 * u);
}
// Hills are far enough away to take the colour of the air, so they are lit by hand here.
const scale3 = (c: RGB): RGB => [c[0] * S.amb[0], c[1] * S.amb[1], c[2] * S.amb[2]];
const raw3 = (c: RGB): RGB => c;

const LAWN: [number, RGB][] = [
  [0, [78, 136, 56]],
  [30, [96, 140, 56]],
  [58, [122, 128, 60]],
  [80, [108, 98, 62]],
  [96, [98, 90, 66]],
];

function lawn(): RGB {
  return mix(keyC(S.d, LAWN), SNOW, S.snow);
}

function pathShape(): void {
  const { W, H } = S;
  // It starts at the cottage door.
  const s = sc(COTTAGE_F) * COTTAGE_SIZE;
  const door = W * COTTAGE_X + 104 * s * 0.08;
  const y0 = gy(COTTAGE_F) - 1;
  ctx.beginPath();
  ctx.moveTo(door - 15 * s, y0);
  ctx.bezierCurveTo(door - 4 * s, gy(0.3), W * 0.5, gy(0.42), W * 0.62, H + 4);
  ctx.lineTo(W * 0.84, H + 4);
  ctx.bezierCurveTo(W * 0.62, gy(0.44), door + 60 * s, gy(0.26), door + 15 * s, y0);
  ctx.closePath();
}

function drawGround(): void {
  const { W, H, u, d } = S;
  const base = lawn();
  const g = ctx.createLinearGradient(0, S.hy, 0, H);
  g.addColorStop(0, css(mix(base, [150, 170, 150], 0.3)));
  g.addColorStop(0.25, css(base));
  g.addColorStop(1, css(scale(base, 0.74)));
  ctx.fillStyle = g;
  ctx.fillRect(0, S.hy, W, H - S.hy);

  // Uneven mowing, moss, worn places.
  for (const p of land.patches) {
    const y = gy(p.f);
    const k = 0.3 + 0.7 * p.f;
    const gr = ctx.createRadialGradient(p.x, y, 0, p.x, y, p.r * k);
    const c: RGB = p.dark ? [10, 40, 20] : [230, 230, 150];
    const a = (p.dark ? 0.16 : 0.1) * (1 - S.snow * 0.7);
    gr.addColorStop(0, raw(c, a));
    gr.addColorStop(1, raw(c, 0));
    ctx.fillStyle = gr;
    ctx.save();
    ctx.translate(p.x, y);
    ctx.scale(1, 0.26);
    ctx.translate(-p.x, -y);
    ctx.fillRect(p.x - p.r * k, y - p.r * k, p.r * k * 2, p.r * k * 2);
    ctx.restore();
  }

  // The path from the door.
  pathShape();
  ctx.fillStyle = css(mix(mix([184, 166, 138], [150, 132, 110], smooth(60, 80, d)), SNOW, S.snow * 0.94));
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = css([90, 76, 60], 0.3 * (1 - S.snow));
  for (let i = 0; i < 240; i++) {
    const f = hash(i) ** 1.2;
    ctx.fillRect(hash(i + 500) * W, gy(f), (2 + f * 4) * u, (1 + f * 1.6) * u);
  }
  ctx.restore();

  // Short grass all over the lawn.
  const grassA = 1 - S.snow * 0.92;
  if (grassA > 0.03) {
    ctx.lineWidth = 1.1 * u;
    for (const dark of [true, false]) {
      ctx.strokeStyle = css(scale(base, dark ? 0.7 : 1.22), 0.75 * grassA);
      ctx.beginPath();
      land.tufts.forEach((t, i) => {
        if ((i % 2 === 0) !== dark) return;
        const s = sc(t.f);
        const y = gy(t.f);
        ctx.moveTo(t.x, y);
        ctx.lineTo(t.x + (t.lean + S.wind * 2) * s, y - t.h * s);
      });
      ctx.stroke();
    }
  }
  // Rain leaves the path shining.
  if (rain > 0.02) {
    pathShape();
    ctx.fillStyle = raw(sky.mid, 0.3 * rain);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- cottage and fence

const COTTAGE_F = 0.095;
const COTTAGE_X = 0.2;
const COTTAGE_SIZE = 1.95;

function drawCottage(): void {
  const { W, d, time } = S;
  const s = sc(COTTAGE_F) * COTTAGE_SIZE;
  const x = W * COTTAGE_X;
  const y = gy(COTTAGE_F);
  const w = 104 * s;
  const h = 96 * s;
  const roofH = 76 * s;
  const eave = 16 * s;
  const lit = S.lights;

  ctx.fillStyle = raw([8, 18, 20], 0.25);
  ctx.beginPath();
  ctx.ellipse(x, y + 2 * s, w * 1.15, 9 * s, 0, 0, 6.3);
  ctx.fill();

  // Chimney, and smoke once the evenings are cold.
  const cx = x + w * 0.45;
  const smoke = smooth(48, 62, d);
  if (smoke > 0.02) {
    for (let i = 0; i < 9; i++) {
      const p = (time * 0.11 + i / 9) % 1;
      const px = cx + (p * 60 + Math.sin(p * 7 + i) * 9) * s * (0.5 + S.wind);
      const py = y - h - roofH * 0.9 - p * 150 * s;
      const r = (7 + p * 26) * s;
      const gr = ctx.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, css([214, 214, 220], 0.3 * smoke * (1 - p)));
      gr.addColorStop(1, css([214, 214, 220], 0));
      ctx.fillStyle = gr;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  ctx.fillStyle = css([128, 70, 56]);
  ctx.fillRect(cx - 9 * s, y - h - roofH * 0.95, 18 * s, roofH * 0.7);
  ctx.fillStyle = css([92, 52, 44]);
  ctx.fillRect(cx - 11 * s, y - h - roofH * 0.98, 22 * s, 6 * s);

  // Walls of weathered boards.
  ctx.fillStyle = css([164, 126, 88]);
  ctx.fillRect(x - w, y - h, w * 2, h);
  ctx.strokeStyle = css([120, 88, 60], 0.6);
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  for (let i = 1; i < 9; i++) {
    ctx.moveTo(x - w, y - h + (i * h) / 9);
    ctx.lineTo(x + w, y - h + (i * h) / 9);
  }
  ctx.stroke();
  const shade = ctx.createLinearGradient(x - w, 0, x + w, 0);
  shade.addColorStop(0, raw([0, 0, 20], 0.3));
  shade.addColorStop(0.6, raw([0, 0, 20], 0));
  ctx.fillStyle = shade;
  ctx.fillRect(x - w, y - h, w * 2, h);
  ctx.fillStyle = css([112, 104, 100]);
  ctx.fillRect(x - w - 2 * s, y - 8 * s, w * 2 + 4 * s, 8 * s);

  // Roof.
  const roof = (): void => {
    ctx.beginPath();
    ctx.moveTo(x - w - eave, y - h + 4 * s);
    ctx.lineTo(x - w * 0.45, y - h - roofH);
    ctx.lineTo(x + w * 0.62, y - h - roofH);
    ctx.lineTo(x + w + eave, y - h + 4 * s);
    ctx.closePath();
  };
  roof();
  ctx.fillStyle = css(mix([112, 58, 46], SNOW, S.snow * 0.96));
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = css([70, 34, 30], 0.5 * (1 - S.snow));
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  for (let i = 1; i < 8; i++) {
    ctx.moveTo(x - w * 1.3, y - h - roofH + (i * roofH) / 8);
    ctx.lineTo(x + w * 1.3, y - h - roofH + (i * roofH) / 8);
  }
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = css(mix([84, 44, 38], SNOW, S.snow));
  ctx.fillRect(x - w - eave, y - h + 1 * s, (w + eave) * 2, 5 * s + S.snow * 3 * s);

  // Door.
  const dx = x + w * 0.08;
  ctx.fillStyle = css([92, 62, 44]);
  ctx.fillRect(dx - 15 * s, y - 62 * s, 30 * s, 62 * s);
  ctx.fillStyle = css([126, 88, 60]);
  ctx.fillRect(dx - 11 * s, y - 57 * s, 22 * s, 24 * s);
  ctx.fillRect(dx - 11 * s, y - 29 * s, 22 * s, 24 * s);
  ctx.fillStyle = css([220, 190, 110]);
  ctx.fillRect(dx + 8 * s, y - 31 * s, 3 * s, 3 * s);

  // Windows: dark glass by day, lamplight from dusk.
  for (const [i, wx] of [x - w * 0.57, x + w * 0.64].entries()) {
    const ww = 56 * s;
    const wh = 54 * s;
    const wy = y - 86 * s;
    ctx.fillStyle = css([236, 230, 216]);
    ctx.fillRect(wx - ww / 2 - 4 * s, wy - 4 * s, ww + 8 * s, wh + 8 * s);
    ctx.fillStyle = raw(mix(scale3([52, 70, 90]), [255, 204, 116], lit));
    ctx.fillRect(wx - ww / 2, wy, ww, wh);
    if (lit > 0.3) {
      // Somebody's curtains, and for the last weeks a paper star.
      ctx.fillStyle = raw([255, 170, 90], 0.5 * lit);
      ctx.fillRect(wx - ww / 2, wy, ww * 0.1, wh);
      ctx.fillRect(wx + ww * 0.4, wy, ww * 0.1, wh);
    }
    // On the holidays, the people of the house.
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx - ww / 2, wy, ww, wh);
    ctx.clip();
    drawWindowScene(i, wx - ww / 2, wy + wh, wh);
    ctx.restore();
    ctx.fillStyle = css([236, 230, 216], 0.9);
    ctx.fillRect(wx - 0.7 * s, wy, 1.4 * s, wh);
    ctx.fillRect(wx - ww / 2, wy + wh * 0.3, ww, 1.4 * s);
    if (S.snow > 0.02) {
      ctx.fillStyle = css(SNOW, S.snow);
      ctx.fillRect(wx - ww / 2 - 5 * s, wy + wh + 2 * s, ww + 10 * s, 4 * s);
    }
    glow(wx, wy + wh / 2, 130 * s, [255, 180, 90], 0.3 * lit);
    glow(wx, y + 26 * s, 150 * s, [255, 170, 80], 0.1 * lit);
  }

  // 11 November: the white and red flag is out.
  const flag = env(d, 78.03, 79.1, 0.03);
  if (flag > 0.01) {
    const fx = dx + 30 * s;
    const fy = y - 84 * s;
    const tx = fx + 26 * s;
    const ty = fy - 62 * s;
    ctx.globalAlpha = flag;
    ctx.strokeStyle = css([210, 200, 180]);
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    const fw = 58 * s;
    const fh = 36 * s;
    for (const [k, c] of [
      [0, [250, 250, 250]],
      [1, [220, 20, 60]],
    ] as const) {
      ctx.fillStyle = raw(scale(c as RGB, 1 - S.night * 0.22)); // its own colours, even in the dark
      ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = i / 12;
        const wave = Math.sin(a * 5.5 - time * 4.2) * 4.5 * s * a;
        ctx.lineTo(tx + a * fw, ty + 3 * s + wave + (k * fh) / 2 + a * 5 * s);
      }
      for (let i = 12; i >= 0; i--) {
        const a = i / 12;
        const wave = Math.sin(a * 5.5 - time * 4.2) * 4.5 * s * a;
        ctx.lineTo(tx + a * fw, ty + 3 * s + wave + ((k + 1) * fh) / 2 + a * 5 * s);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // December: a string of lamps under the eaves.
  const xmas = smooth(102.5, 106, d);
  if (xmas > 0.01) {
    const n = 15;
    for (let i = 0; i <= n; i++) {
      const a = i / n;
      const lx = lerp(x - w - eave * 0.6, x + w + eave * 0.6, a);
      const ly = y - h + 9 * s + Math.sin(a * n * Math.PI) ** 2 * 4 * s;
      const c: RGB = (
        [
          [255, 80, 60],
          [255, 200, 80],
          [90, 220, 130],
          [100, 160, 255],
        ] as RGB[]
      )[i % 4]!;
      const tw = 0.6 + 0.4 * Math.sin(time * 2.6 + i * 1.9);
      glow(lx, ly, 13 * s, c, 0.8 * xmas * tw);
      ctx.fillStyle = raw(mix(c, [255, 255, 255], 0.55), xmas);
      ctx.fillRect(lx - 1.4 * s, ly - 1.4 * s, 2.8 * s, 2.8 * s);
    }
  }
}

// ---------------------------------------------------------------- in front of everything

function drawBlades(): void {
  const { H, u, time } = S;
  const base = lawn();
  const straw = mix(keyC(S.d, LAWN), [176, 160, 110], smooth(50, 85, S.d));
  const squash = 1 - S.snow * 0.5;
  ctx.lineCap = 'round';
  for (let shade = 0; shade < 3; shade++) {
    const c = mix(scale(straw, [0.5, 0.68, 0.9][shade]!), SNOW, S.snow * (0.25 + shade * 0.3));
    ctx.strokeStyle = css(c);
    ctx.lineWidth = (2.6 - shade * 0.5) * u;
    ctx.beginPath();
    for (const b of land.blades) {
      if (b.shade !== shade) continue;
      const sway = (Math.sin(time * 1.5 + b.ph) * 0.35 + S.wind) * b.h * 0.24;
      const h = b.h * squash;
      ctx.moveTo(b.x, H + 3);
      ctx.quadraticCurveTo(b.x + b.lean * 0.2, H - h * 0.6, b.x + b.lean + sway, H - h);
    }
    ctx.stroke();
  }
  if (S.snow > 0.1) {
    const g = ctx.createLinearGradient(0, H - 26 * u, 0, H);
    g.addColorStop(0, css(SNOW, 0));
    g.addColorStop(1, css(base, S.snow * 0.9));
    ctx.fillStyle = g;
    ctx.fillRect(0, H - 26 * u, S.W, 26 * u);
  }
}

function drawWeather(): void {
  const { W, H, u, time } = S;
  if (fog > 0.01) {
    const c = scale3(mix([196, 204, 214], sky.mid, 0.3));
    const g = ctx.createLinearGradient(0, S.hy - H * 0.3, 0, H);
    g.addColorStop(0, raw(c, 0));
    g.addColorStop(0.38, raw(c, 0.5 * fog));
    g.addColorStop(0.62, raw(c, 0.28 * fog));
    g.addColorStop(1, raw(c, 0.14 * fog));
    ctx.fillStyle = g;
    ctx.fillRect(0, S.hy - H * 0.3, W, H);
    // Long flat banks of it, drifting.
    ctx.fillStyle = raw(c, 0.15 * fog);
    for (let i = 0; i < 8; i++) {
      const w = (420 + hash(i + 2) * 520) * u;
      const x = ((hash(i) + time * 0.005 * (1 + hash(i + 4))) % 1) * (W + w * 2) - w * 1.5;
      const y = gy(-0.12 + hash(i + 8) * 0.7);
      const h = (26 + hash(i + 6) * 34) * u;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, h / 2);
      ctx.fill();
    }
  }
  if (rain > 0.01) {
    ctx.strokeStyle = raw([200, 214, 236], 0.3 * rain);
    ctx.lineWidth = 1.1 * u;
    ctx.beginPath();
    const n = Math.round(420 * rain);
    for (let i = 0; i < n; i++) {
      const z = 0.4 + hash(i) * 0.6;
      const x = ((hash(i + 100) + time * 0.1 * z) % 1) * (W + 200 * u) - 100 * u;
      const y = ((hash(i + 200) + time * 1.5 * z) % 1) * (H + 60 * u) - 30 * u;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 5 * u * z + S.wind * 4 * u, y + 30 * u * z);
    }
    ctx.stroke();
  }
  if (snowing > 0.01) {
    const n = Math.round(land.flakes.length * snowing);
    ctx.fillStyle = raw([246, 249, 255], 0.9);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const fl = land.flakes[i]!;
      const x = ((((fl.x + Math.sin(time * 0.5 + fl.ph) * 0.02 + time * 0.012 * S.wind) % 1) + 1) % 1) * W;
      const y = ((fl.y + time * 0.05 * fl.z) % 1) * (H + 20) - 10;
      const r = (0.9 + fl.z * 2.1) * u;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, 6.3);
    }
    ctx.fill();
  }
}

function drawLens(): void {
  const { W, H } = S;
  const v = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.hypot(W, H) * 0.62);
  v.addColorStop(0, 'rgba(0,0,10,0)');
  v.addColorStop(1, 'rgba(0,0,10,0.34)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  if (land.grain !== null) {
    ctx.fillStyle = land.grain;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------------------------------------------------------------- putting it together

let order: { f: number; draw: () => void }[] = [];

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const k = Math.min(1, Math.sqrt(4.2e6 / (w * h * dpr * dpr)));
  canvas.width = Math.round(w * dpr * k);
  canvas.height = Math.round(h * dpr * k);
  ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
  S.W = w;
  S.H = h;
  const tall = clamp((h / w - 1) / 0.8); // 0 on a wide screen, 1 on a phone held upright
  S.u = Math.max(Math.min(w / 1300, h / 760), h / 1250);
  S.hy = h * lerp(0.6, 0.52, tall);
  door.f = COTTAGE_F;
  door.x = w * COTTAGE_X + 104 * sc(COTTAGE_F) * COTTAGE_SIZE * 0.08;
  buildLand();
  buildTrees();
  order = [
    { f: COTTAGE_F, draw: drawCottage },
    { f: SPRUCE_F, draw: drawSpruce },
    ...trees.map((t) => ({ f: t.f, draw: () => drawTree(t) })),
    ...actors,
    ...partyActors,
  ].sort((a, b) => a.f - b.f);
}

const params = new URLSearchParams(location.search);
const fixedDay = params.has('d') ? Number(params.get('d')) : null;

function targetDay(): number {
  if (fixedDay !== null && !Number.isNaN(fixedDay)) return clamp(fixedDay, 0, DAYS);
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return dayAt(max > 0 ? window.scrollY / max : 0);
}

S.time = Number(params.get('t') ?? 0) || 0;
let last = performance.now();
let started = false;

function frame(now: number): void {
  const dt = clamp((now - last) / 1000, 0, 0.1); // the first frame's clock can read a hair before our start
  last = now;
  S.time += dt;
  const target = targetDay();
  S.d = started ? S.d + (target - S.d) * Math.min(1, dt * 7) : target;
  started = true;

  const party = partyLevel();
  setParty(party);
  S.beat = beat() ?? (S.time * TEMPO) / 60;
  soundEl.classList.toggle('wanted', party > 0.01 && !canPlay());

  updateWorld();
  updateLeaves();

  drawSky();
  drawSkyEvents();
  drawHills();
  drawForest();
  drawGround();
  drawTreeShadows();
  drawLitter();
  for (const o of [...order, ...bringers()].sort((a, b) => a.f - b.f)) o.draw();
  drawFallers();
  drawAir();
  drawPartyAir();
  drawBlades();
  drawWeather();
  drawLens();
  updateHud();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
