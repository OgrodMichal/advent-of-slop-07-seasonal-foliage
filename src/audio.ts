// The party band: a small disco-funk groove made from oscillators and noise, nothing recorded.
// It is our own tune, in the spirit of late-seventies funk, not a copy of anybody's song.

const BPM = 126;
const STEP = 60 / BPM / 4; // a sixteenth note
const LOOP = 64; // four bars

let ctx: AudioContext | null = null;
let master: GainNode;
let noise: AudioBuffer;
let muted = false;
let timer = 0;
let nextStep = 0;
let nextTime = 0;
let zero = 0;

const mtof = (m: number): number => 440 * 2 ** ((m - 69) / 12);

// Dm9, G13, Em7, Am7: one bar each.
const CHORDS = [
  [53, 57, 60, 64],
  [53, 59, 64, 69],
  [55, 59, 62, 66],
  [55, 60, 64, 67],
];
const ROOTS = [38, 43, 40, 45];
/** Step in the bar -> semitones above the root. */
const BASS: Record<number, number> = { 0: 0, 3: 0, 6: 12, 8: 0, 10: 12, 11: 10, 14: 7, 15: 12 };
/** The horn line: [step in the loop, note, length in steps]. */
const HORNS: [number, number, number][] = [
  [0, 74, 1],
  [2, 76, 1],
  [3, 77, 2],
  [6, 81, 3],
  [16, 79, 2],
  [19, 77, 1],
  [20, 76, 3],
  [32, 74, 1],
  [34, 76, 1],
  [35, 79, 2],
  [38, 83, 3],
  [48, 81, 2],
  [51, 79, 1],
  [52, 76, 2],
  [58, 72, 1],
  [60, 74, 2],
];

function create(): void {
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0;
  const squash = ctx.createDynamicsCompressor();
  master.connect(squash).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

function hit(t: number, type: BiquadFilterType, freq: number, gain: number, decay: number): void {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + decay);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + decay + 0.02);
}

function kick(t: number): void {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
  g.gain.setValueAtTime(0.95, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.26);
}

function voice(t: number, midi: number, dur: number, gain: number, from: number, to: number, attack = 0.005): void {
  const c = ctx!;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 2;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  f.connect(g).connect(master);
  for (const cents of [-7, 7]) {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = mtof(midi);
    o.detune.value = cents;
    o.connect(f);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}

function play(step: number, t: number): void {
  const bar = Math.floor(step / 16);
  const s = step % 16;
  if (s % 4 === 0) kick(t);
  if (s === 4 || s === 12) {
    hit(t, 'bandpass', 1700, 0.55, 0.16);
    hit(t + 0.012, 'bandpass', 1300, 0.3, 0.1);
  }
  if (s % 4 === 2) hit(t, 'highpass', 7000, 0.2, 0.16);
  else hit(t, 'highpass', 8000, s % 2 === 0 ? 0.12 : 0.06, 0.04);
  const bass = BASS[s];
  if (bass !== undefined) voice(t, ROOTS[bar]! + bass, STEP * 1.6, 0.34, 900, 220);
  if (s === 2 || s === 6 || s === 9 || s === 14) {
    for (const n of CHORDS[bar]!) voice(t, n + 12, STEP * 0.9, 0.05, 2600, 900);
  }
  for (const [at, note, len] of HORNS) {
    if (at === step) voice(t, note, STEP * len * 0.95, 0.085, 700, 2800, 0.03);
  }
}

function tick(): void {
  const c = ctx!;
  while (nextTime < c.currentTime + 0.12) {
    play(nextStep % LOOP, nextTime);
    nextStep++;
    nextTime += STEP;
  }
}

/** Browsers only let a page make sound after a click, a tap or a key: call this from one. */
export function unlock(): void {
  if (ctx === null) create();
  if (ctx!.state === 'suspended') void ctx!.resume();
}

export const canPlay = (): boolean => ctx !== null && ctx.state === 'running';

export function setMuted(m: boolean): void {
  muted = m;
}

/** How loud the party is, 0..1; called every frame. */
export function setParty(level: number): void {
  if (ctx === null || ctx.state !== 'running') return;
  const on = level > 0.01 && !muted;
  master.gain.setTargetAtTime(on ? level * 0.5 : 0, ctx.currentTime, 0.12);
  if (on && timer === 0) {
    zero = nextTime = ctx.currentTime + 0.06;
    nextStep = 0;
    timer = window.setInterval(tick, 25);
    tick();
  } else if (!on && timer !== 0) {
    window.clearInterval(timer);
    timer = 0;
  }
}

/** Beats since the band started, so the garden can dance in time; null while it is silent. */
export const beat = (): number | null =>
  ctx !== null && timer !== 0 ? Math.max(0, ctx.currentTime - zero) / (STEP * 4) : null;

export const TEMPO = BPM;
