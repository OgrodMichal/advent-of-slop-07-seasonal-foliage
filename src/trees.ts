import { S, SNOW, css, glow, gy, raw, sc } from './scene';
import { type RGB, clamp, env, lerp, mix, rng, scale, smooth } from './util';

interface Species {
  green: RGB;
  autumn: [RGB, RGB];
  bark: RGB;
  /** Day the first leaves start to turn, how long the tree takes, and how long a turned leaf hangs on. */
  turn: number;
  span: number;
  hold: number;
  spread: number;
  up: number;
  birch?: boolean;
}

const SPECIES = {
  maple: {
    green: [70, 126, 46],
    autumn: [
      [206, 58, 34],
      [236, 124, 30],
    ],
    bark: [74, 58, 48],
    turn: 27,
    span: 20,
    hold: 20,
    spread: 0.56,
    up: 0.1,
  },
  birch: {
    green: [100, 150, 60],
    autumn: [
      [240, 200, 50],
      [224, 168, 38],
    ],
    bark: [226, 222, 210],
    turn: 31,
    span: 17,
    hold: 18,
    spread: 0.4,
    up: 0.2,
    birch: true,
  },
  oak: {
    green: [58, 108, 44],
    autumn: [
      [176, 98, 40],
      [150, 78, 44],
    ],
    bark: [62, 50, 42],
    turn: 42,
    span: 20,
    hold: 30,
    spread: 0.68,
    up: 0.06,
  },
  linden: {
    green: [82, 136, 52],
    autumn: [
      [232, 184, 48],
      [204, 140, 38],
    ],
    bark: [70, 60, 52],
    turn: 25,
    span: 18,
    hold: 20,
    spread: 0.52,
    up: 0.12,
  },
} satisfies Record<string, Species>;

const YELLOWGREEN: RGB = [156, 166, 54];
const BROWN: RGB = [104, 72, 44];

interface Leaf {
  x: number;
  y: number;
  c: number;
  s: number;
  r: number;
  turn: number;
  fall: number;
  bright: number;
  hue: number;
  lx: number;
  ly: number;
  lc: number;
  ls: number;
  phase: number;
  sway: number;
  fallen: boolean;
  landed: boolean;
}

interface Seg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface Tree {
  sp: Species;
  x: number;
  y: number;
  f: number;
  unit: number;
  levels: { w: number; segs: Seg[] }[];
  marks: Seg[];
  /** Soft shapes behind the leaves: the depth of the crown you cannot see leaf by leaf. */
  masses: { x: number; y: number; r: number }[];
  stage: number;
  leaves: Leaf[];
  buckets: Leaf[][];
  cx: number;
  cy: number;
  cr: number;
  /** Share of the leaves still on the tree. */
  full: number;
}

interface Faller {
  leaf: Leaf | null;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t0: number;
  dur: number;
  rot: number;
  spin: number;
  amp: number;
  r: number;
  col: RGB;
}

const STAGES = 14;
const GROUND = 5;
const VARS = 6; // 3 depths of shade times 2 hues
const DEPTH = 7;
const SHADE = [0.6, 0.84, 1.08];

const PLAN: { sp: Species; x: number; f: number; size: number; seed: number }[] = [
  { sp: SPECIES.birch, x: 0.63, f: 0.21, size: 1.4, seed: 11 },
  { sp: SPECIES.maple, x: 0.45, f: 0.3, size: 1.42, seed: 23 },
  { sp: SPECIES.oak, x: 0.93, f: 0.5, size: 1.3, seed: 37 },
  { sp: SPECIES.linden, x: 0.055, f: 0.56, size: 1.28, seed: 41 },
];

export let trees: Tree[] = [];
const fallers: Faller[] = [];
let prevD = -1;

function buildTree(p: (typeof PLAN)[number]): Tree {
  const r = rng(p.seed);
  const unit = sc(p.f) * p.size;
  const x = p.x * S.W;
  const y = gy(p.f);
  const levels: Tree['levels'] = [];
  for (let i = 0; i <= DEPTH; i++) levels.push({ w: 21 * unit * 0.66 ** i, segs: [] });
  const leaves: Leaf[] = [];
  const marks: Seg[] = [];
  const masses: Tree['masses'] = [];

  const addLeaf = (lx: number, ly: number, spreadR: number): void => {
    const a = r() * Math.PI * 2;
    const rad = Math.sqrt(r()) * spreadR;
    const rot = r() * Math.PI;
    leaves.push({
      x: lx + Math.cos(a) * rad,
      y: ly + Math.sin(a) * rad * 0.85,
      c: Math.cos(rot),
      s: Math.sin(rot),
      r: (5.2 + r() * 2.6) * unit * 0.8,
      turn: 0,
      fall: 0,
      bright: 0,
      hue: r() < 0.5 ? 0 : 1,
      lx: 0,
      ly: 0,
      lc: 0,
      ls: 0,
      phase: r() * 6.28,
      sway: 0,
      fallen: false,
      landed: false,
    });
  };

  const grow = (x1: number, y1: number, ang: number, len: number, depth: number): void => {
    const x2 = x1 + Math.cos(ang) * len;
    const y2 = y1 + Math.sin(ang) * len;
    levels[depth]!.segs.push({ x1, y1, x2, y2 });
    if (p.sp.birch && depth <= 2) {
      const n = depth === 0 ? 9 : 4;
      for (let i = 0; i < n; i++) {
        const t = r();
        const w = levels[depth]!.w * (0.2 + r() * 0.3);
        const mx = lerp(x1, x2, t) + (r() - 0.5) * levels[depth]!.w * 0.5;
        const my = lerp(y1, y2, t);
        marks.push({ x1: mx - w, y1: my, x2: mx + w, y2: my + (r() - 0.5) * 2 });
      }
    }
    if (depth >= 4) {
      const n = depth === DEPTH ? 7 : 3;
      for (let i = 0; i < n; i++) {
        const t = depth === DEPTH ? 0.4 + r() * 0.7 : r();
        addLeaf(lerp(x1, x2, t), lerp(y1, y2, t), 25 * unit);
      }
      if (depth === 5 || depth === 6) {
        masses.push({ x: x2 + (r() - 0.5) * 14 * unit, y: y2 + (r() - 0.5) * 14 * unit, r: (15 + r() * 11) * unit });
      }
    }
    if (depth === DEPTH) return;
    const n = depth === 0 ? 2 : r() < 0.38 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      let a = ang + (i - (n - 1) / 2) * p.sp.spread * (depth === 0 ? 1.15 : 1) + (r() - 0.5) * 0.5;
      a = lerp(a, -Math.PI / 2, p.sp.up);
      grow(x2, y2, a, len * (0.7 + r() * 0.14), depth + 1);
    }
  };
  grow(x, y, -Math.PI / 2 + (r() - 0.5) * 0.12, 105 * unit, 0);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const l of leaves) {
    minX = Math.min(minX, l.x);
    maxX = Math.max(maxX, l.x);
    minY = Math.min(minY, l.y);
    maxY = Math.max(maxY, l.y);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cr = Math.max(maxX - minX, maxY - minY) / 2;

  for (const l of leaves) {
    // Leaves on top and towards the sun catch the light, and they are also the first to turn.
    const lit = (-(l.y - cy) / cr) * 0.75 + ((l.x - cx) / cr) * 0.4 + (r() - 0.5) * 0.8;
    l.bright = lit < -0.22 ? 0 : lit < 0.3 ? 1 : 2;
    l.sway = (1.5 + 3 * clamp((y - l.y) / (cr * 2))) * unit;
    const early = r() < 0.04 ? -14 : 0;
    l.turn = p.sp.turn + r() * p.sp.span - lit * 4 + early;
    l.fall = l.turn + 9 + r() * r() * p.sp.hold * 1.6 + (r() < 0.03 ? 14 : 0);
    const g = (r() + r() + r() - 1.5) * 1.5;
    l.lx = x + g * cr * 0.95 - 26 * unit;
    l.ly = clamp(y + (r() - 0.3) * cr * 0.36, S.hy + 6, S.H + 10);
    const rot = r() * Math.PI;
    l.lc = Math.cos(rot);
    l.ls = Math.sin(rot);
  }

  const buckets: Leaf[][] = [];
  for (let i = 0; i < (STAGES + 1 + GROUND + 1) * VARS; i++) buckets.push([]);
  return { sp: p.sp, x, y, f: p.f, unit, levels, marks, masses, stage: 0, leaves, buckets, cx, cy, cr, full: 1 };
}

export function buildTrees(): void {
  trees = PLAN.map(buildTree);
  fallers.length = 0;
  prevD = -1;
  buildSpruce();
}

const leafColour = (sp: Species, stage: number, hue: number, bright: number): RGB => {
  const base =
    stage < 0.45
      ? mix(sp.green, YELLOWGREEN, (stage / 0.45) * 0.8)
      : mix(mix(sp.green, YELLOWGREEN, 0.8), sp.autumn[hue as 0 | 1], (stage - 0.45) / 0.55);
  return scale(base, SHADE[bright]!);
};

const groundColour = (sp: Species, age: number, hue: number, bright: number): RGB =>
  scale(mix(sp.autumn[hue as 0 | 1], BROWN, 0.25 + age * 0.75), 0.62 + bright * 0.14);

function leafPath(x: number, y: number, c: number, s: number, r: number, squash: number): void {
  const { ctx } = S;
  const ax = c * r;
  const ay = s * r * squash;
  const px = -s * r;
  const py = c * r * squash;
  ctx.moveTo(x + ax, y + ay);
  ctx.quadraticCurveTo(x + px, y + py, x - ax, y - ay);
  ctx.quadraticCurveTo(x - px, y - py, x + ax, y + ay);
}

/** Decides where every leaf is today, and lets go of the ones whose day has come. */
export function updateLeaves(): void {
  const { d, time } = S;
  const animate = prevD >= 0 && Math.abs(d - prevD) < 1.5;
  for (const t of trees) {
    for (const b of t.buckets) b.length = 0;
    let on = 0;
    let stages = 0;
    for (const l of t.leaves) {
      if (d >= l.fall) {
        if (!l.fallen) {
          l.fallen = true;
          if (animate && fallers.length < 420) {
            l.landed = false;
            const dist = l.ly - l.y;
            fallers.push({
              leaf: l,
              x0: l.x,
              y0: l.y,
              x1: l.lx,
              y1: l.ly,
              t0: time + Math.random() * 0.8,
              dur: clamp(dist / (95 * S.u), 1.6, 6) * (0.8 + Math.random() * 0.5),
              rot: Math.random() * 6.28,
              spin: (Math.random() - 0.5) * 14,
              amp: (14 + Math.random() * 26) * t.unit,
              r: l.r,
              col: leafColour(t.sp, 1, l.hue, 2),
            });
          } else l.landed = true;
        }
        if (l.landed) {
          const age = Math.round(clamp((d - l.fall) / 22) * GROUND);
          t.buckets[(STAGES + 1 + age) * VARS + l.bright * 2 + l.hue]!.push(l);
        }
      } else {
        if (l.fallen) {
          l.fallen = false;
          l.landed = false;
        }
        on++;
        const stage = Math.round(clamp((d - l.turn) / 12) * STAGES);
        stages += stage;
        t.buckets[stage * VARS + l.bright * 2 + l.hue]!.push(l);
      }
    }
    t.full = on / t.leaves.length;
    t.stage = on > 0 ? stages / on / STAGES : 1;
  }
  prevD = d;

  // Even with the page still, an autumn tree keeps dropping the odd leaf.
  const rate = 5 * env(d, 30, 90, 10);
  if (Math.random() < rate / 60 && fallers.length < 460) {
    const t = trees[(Math.random() * trees.length) | 0]!;
    for (let i = 0; i < 6; i++) {
      const l = t.leaves[(Math.random() * t.leaves.length) | 0]!;
      if (l.fallen || d - l.turn < 7) continue;
      fallers.push({
        leaf: null,
        x0: l.x,
        y0: l.y,
        x1: l.lx + (Math.random() - 0.5) * 60 * t.unit,
        y1: l.ly,
        t0: time,
        dur: clamp((l.ly - l.y) / (95 * S.u), 1.6, 6) * (0.8 + Math.random() * 0.5),
        rot: Math.random() * 6.28,
        spin: (Math.random() - 0.5) * 14,
        amp: (14 + Math.random() * 26) * t.unit,
        r: l.r,
        col: leafColour(t.sp, 1, l.hue, 2),
      });
      break;
    }
  }
}

/** Fallen leaves lying on the lawn, under all the trees at once. */
export function drawLitter(): void {
  const { ctx } = S;
  const cover = 1 - S.snow * 0.97;
  if (cover <= 0.02) return;
  ctx.globalAlpha = cover;
  for (const t of trees) {
    for (let age = 0; age <= GROUND; age++) {
      for (let v = 0; v < VARS; v++) {
        const b = t.buckets[(STAGES + 1 + age) * VARS + v]!;
        if (b.length === 0) continue;
        ctx.fillStyle = css(groundColour(t.sp, age / GROUND, v & 1, v >> 1));
        ctx.beginPath();
        for (const l of b) leafPath(l.lx, l.ly, l.lc, l.ls, l.r * 0.95, 0.42);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

export function drawTreeShadows(): void {
  const { ctx } = S;
  const day = smooth(-0.02, 0.12, S.e) * (1 - S.overcast * 0.7);
  for (const t of trees) {
    const k = 0.35 + 0.65 * t.full;
    // Contact shadow, always there; cast shadow, growing as the sun sinks.
    const len = t.cr * clamp(0.5 / Math.max(S.e, 0.07), 0.8, 5);
    ctx.fillStyle = raw([10, 20, 20], 0.2 * k);
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + 3 * t.unit, t.cr * 0.75, t.cr * 0.11, 0, 0, 6.3);
    ctx.fill();
    if (day > 0.02) {
      const dir = clamp((t.x - S.sunX) / S.W, -1, 1);
      ctx.fillStyle = raw([8, 22, 24], 0.2 * day * k);
      ctx.beginPath();
      ctx.ellipse(
        t.x + dir * len * 0.8,
        t.y + len * 0.2 + 6 * t.unit,
        t.cr * 0.7 + len * 0.25,
        t.cr * 0.1 + len * 0.16,
        dir * 0.5,
        0,
        6.3,
      );
      ctx.fill();
    }
  }
}

export function drawTree(t: Tree): void {
  const { ctx } = S;
  const { sp } = t;
  ctx.lineCap = 'round';
  // Wood, thickest first.
  for (let i = 0; i < t.levels.length; i++) {
    const lv = t.levels[i]!;
    const pale = sp.birch && i <= 3;
    ctx.strokeStyle = css(pale ? sp.bark : sp.birch ? [70, 60, 56] : scale(sp.bark, 1 - i * 0.03));
    ctx.lineWidth = Math.max(lv.w, 0.7);
    ctx.beginPath();
    for (const s of lv.segs) {
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
    }
    ctx.stroke();
    if (i === 0) {
      // The foot of the trunk spreads into the ground.
      const s = lv.segs[0]!;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.moveTo(s.x1 - lv.w * 1.05, s.y1 + 2 * t.unit);
      ctx.quadraticCurveTo(s.x1 - lv.w * 0.5, s.y1 - lv.w * 0.4, s.x1 - lv.w * 0.5, s.y1 - lv.w * 1.6);
      ctx.lineTo(s.x1 + lv.w * 0.5, s.y1 - lv.w * 1.6);
      ctx.quadraticCurveTo(s.x1 + lv.w * 0.5, s.y1 - lv.w * 0.4, s.x1 + lv.w * 1.05, s.y1 + 2 * t.unit);
      ctx.fill();
    }
    if (i <= 2) {
      // Light along the sunny side of the trunk, shade along the other.
      ctx.lineWidth = lv.w * 0.3;
      ctx.strokeStyle = css(pale ? [255, 255, 250] : mix(sp.bark, [190, 150, 110], 0.45), 0.6);
      ctx.beginPath();
      for (const s of lv.segs) {
        ctx.moveTo(s.x1 + lv.w * 0.24, s.y1);
        ctx.lineTo(s.x2 + lv.w * 0.24, s.y2);
      }
      ctx.stroke();
      ctx.strokeStyle = raw([0, 0, 10], 0.22);
      ctx.beginPath();
      for (const s of lv.segs) {
        ctx.moveTo(s.x1 - lv.w * 0.3, s.y1);
        ctx.lineTo(s.x2 - lv.w * 0.3, s.y2);
      }
      ctx.stroke();
    }
  }
  if (t.marks.length > 0) {
    ctx.strokeStyle = css([40, 36, 36], 0.85);
    ctx.lineWidth = 2.2 * t.unit;
    ctx.beginPath();
    for (const m of t.marks) {
      ctx.moveTo(m.x1, m.y1);
      ctx.lineTo(m.x2, m.y2);
    }
    ctx.stroke();
  }
  if (S.snow > 0.02) {
    ctx.strokeStyle = css(SNOW, S.snow * 0.95);
    for (let i = 0; i <= 5; i++) {
      const lv = t.levels[i]!;
      ctx.lineWidth = Math.max(lv.w * 0.38, 1);
      ctx.beginPath();
      for (const s of lv.segs) {
        if (Math.abs(s.x2 - s.x1) < Math.abs(s.y2 - s.y1) * 0.35) continue;
        ctx.moveTo(s.x1, s.y1 - lv.w * 0.36);
        ctx.lineTo(s.x2, s.y2 - lv.w * 0.36);
      }
      ctx.stroke();
    }
  }

  // The inside of the crown, thinning as the leaves go.
  const tm = S.time;
  const gust = S.wind;
  const body = clamp(t.full * 1.25) ** 0.8;
  if (body > 0.02) {
    const inner = leafColour(sp, t.stage, 0, 0);
    ctx.fillStyle = css(scale(inner, 0.86), 0.42 * body);
    ctx.beginPath();
    for (const m of t.masses) {
      const mx = m.x + gust * 3 * t.unit;
      ctx.moveTo(mx + m.r, m.y);
      ctx.arc(mx, m.y, m.r, 0, 6.3);
    }
    ctx.fill();
  }
  // Leaves, the shaded ones first so that the lit ones lie over them.
  for (let bright = 0; bright < 3; bright++) {
    for (let stage = 0; stage <= STAGES; stage++) {
      for (let hue = 0; hue < 2; hue++) {
        const b = t.buckets[stage * VARS + bright * 2 + hue]!;
        if (b.length === 0) continue;
        ctx.fillStyle = css(leafColour(sp, stage / STAGES, hue, bright));
        ctx.beginPath();
        for (const l of b) {
          const dx = (Math.sin(tm * 1.4 + l.phase) * 0.6 + gust) * l.sway;
          leafPath(l.x + dx, l.y + Math.cos(tm * 1.1 + l.phase) * l.sway * 0.25, l.c, l.s, l.r, 1);
        }
        ctx.fill();
      }
    }
  }
}

export function drawFallers(): void {
  const { ctx, time } = S;
  for (let i = fallers.length - 1; i >= 0; i--) {
    const f = fallers[i]!;
    const p = (time - f.t0) / f.dur;
    if (f.leaf !== null && !f.leaf.fallen) {
      fallers.splice(i, 1);
      continue;
    }
    if (p >= 1) {
      if (f.leaf !== null) f.leaf.landed = true;
      fallers.splice(i, 1);
      continue;
    }
    if (p < 0) continue;
    const drift = Math.sin(p * 9 + f.rot) * f.amp * (1 - p);
    const x = lerp(f.x0, f.x1, p) + drift;
    const y = lerp(f.y0, f.y1, p * (0.55 + 0.45 * p)) - Math.abs(Math.cos(p * 9 + f.rot)) * f.amp * 0.18 * (1 - p);
    const rot = f.rot + f.spin * p;
    ctx.globalAlpha = f.leaf === null ? clamp((1 - p) * 6) : 1;
    ctx.fillStyle = css(f.col);
    ctx.beginPath();
    leafPath(x, y, Math.cos(rot), Math.sin(rot), f.r, 0.45 + 0.55 * Math.abs(Math.sin(rot * 1.7)));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The spruce: the one tree that keeps its green, and gets the lights in December.

interface Tier {
  y: number;
  w: number;
  h: number;
  jag: number[];
}

const spruce = {
  x: 0,
  y: 0,
  unit: 1,
  top: 0,
  tiers: [] as Tier[],
  lamps: [] as { x: number; y: number; c: number; ph: number }[],
};
export const SPRUCE_F = 0.15;
export const SPRUCE_X = 0.78;

const LAMPS: RGB[] = [
  [255, 70, 60],
  [255, 196, 70],
  [90, 220, 120],
  [90, 150, 255],
  [255, 240, 210],
];

function buildSpruce(): void {
  const r = rng(77);
  const unit = sc(SPRUCE_F) * 1.5;
  spruce.unit = unit;
  spruce.x = SPRUCE_X * S.W;
  spruce.y = gy(SPRUCE_F);
  spruce.tiers = [];
  spruce.lamps = [];
  const n = 11;
  const height = 330 * unit;
  spruce.top = spruce.y - height;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const y = spruce.y - 22 * unit - k * (height - 60 * unit);
    const w = (92 - 74 * k) * unit;
    const h = (74 - 26 * k) * unit;
    const jag: number[] = [];
    for (let j = 0; j <= 10; j++) jag.push(r());
    spruce.tiers.push({ y, w, h, jag });
    const lamps = Math.round(7 - 4 * k);
    for (let j = 0; j < lamps; j++) {
      const a = (j + 0.5 + (r() - 0.5) * 0.6) / lamps;
      spruce.lamps.push({
        x: spruce.x + (a * 2 - 1) * w * 0.82,
        y: y - (1 - Math.abs(a * 2 - 1)) * h * 0.08 + (r() - 0.5) * 8 * unit - (i % 2) * 4 * unit,
        c: (r() * LAMPS.length) | 0,
        ph: r() * 6.28,
      });
    }
  }
}

function tierPath(t: Tier, x: number, kw: number, kh: number): void {
  const { ctx } = S;
  const top = t.y - t.h;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.quadraticCurveTo(x - t.w * 0.35 * kw, t.y - t.h * 0.45, x - t.w * kw, t.y - t.h * (1 - kh));
  const n = t.jag.length - 1;
  for (let j = 0; j <= n; j++) {
    const a = j / n;
    const px = x + (a * 2 - 1) * t.w * kw;
    const droop = (1 - (a * 2 - 1) ** 2) * t.h * 0.12;
    const py = t.y - t.h * (1 - kh) + droop + (j % 2 === 0 ? 0 : -t.h * 0.16 * (0.5 + t.jag[j]!));
    ctx.lineTo(px, py);
  }
  ctx.quadraticCurveTo(x + t.w * 0.35 * kw, t.y - t.h * 0.45, x, top);
}

export function drawSpruce(): void {
  const { ctx, d } = S;
  const { x, y, unit } = spruce;
  ctx.fillStyle = raw([8, 18, 20], 0.22);
  ctx.beginPath();
  ctx.ellipse(x, y + 2 * unit, 80 * unit, 10 * unit, 0, 0, 6.3);
  ctx.fill();
  ctx.fillStyle = css([64, 46, 36]);
  ctx.fillRect(x - 7 * unit, y - 40 * unit, 14 * unit, 42 * unit);
  const sway = S.wind * 2 * unit;
  spruce.tiers.forEach((t, i) => {
    const k = i / (spruce.tiers.length - 1);
    const sx = x + sway * k;
    ctx.fillStyle = css(mix([20, 52, 40], [38, 84, 56], k * 0.6));
    tierPath(t, sx, 1, 1);
    ctx.fill();
    // The sunny half.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = css([70, 120, 74], 0.4);
    ctx.fillRect(sx + t.w * 0.1, t.y - t.h, t.w, t.h * 1.2);
    ctx.fillStyle = raw([0, 10, 10], 0.28);
    ctx.fillRect(sx - t.w, t.y - t.h * 0.12, t.w * 2, t.h * 0.3);
    ctx.restore();
    if (S.snow > 0.02) {
      ctx.fillStyle = css(SNOW, S.snow * 0.9);
      tierPath(t, sx, 0.9, 0.62);
      ctx.fill();
    }
  });

  // Fairy lights from St Nicholas' day on, and a star on Christmas Eve.
  const on = smooth(102.5, 106, d);
  if (on > 0.01) {
    for (const l of spruce.lamps) {
      const tw = 0.65 + 0.35 * Math.sin(S.time * 2.2 + l.ph);
      const c = LAMPS[l.c]!;
      glow(l.x, l.y, 13 * unit, c, 0.75 * on * tw);
      ctx.fillStyle = raw(mix(c, [255, 255, 255], 0.5), on);
      ctx.beginPath();
      ctx.arc(l.x, l.y, 1.7 * unit, 0, 6.3);
      ctx.fill();
    }
    glow(x, y - 150 * unit, 210 * unit, [255, 190, 110], 0.1 * on);
  }
  const star = smooth(118, 121, d);
  if (star > 0.01) {
    const sy = spruce.top - 4 * unit;
    glow(x, sy, 46 * unit, [255, 226, 140], 0.8 * star);
    ctx.fillStyle = raw([255, 240, 190], star);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = (i % 2 === 0 ? 11 : 4.6) * unit;
      ctx.lineTo(x + Math.cos(a) * rad, sy + Math.sin(a) * rad);
    }
    ctx.fill();
  }
}

/** Seeds for the other files, so the wind in the trees and in the grass is one wind. */
export const gust = (t: number): number => Math.sin(t * 0.45) * 0.5 + Math.sin(t * 0.83 + 1.7) * 0.3;
