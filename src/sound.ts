import { nextSong, songsFor, type Place } from './soundtrack';
import { SOUNDTRACK } from './soundtrack.config';

/**
 * Everything runs through one Web Audio context: iPhones ignore the volume of a plain
 * audio element, so this is the only way to balance music against effects there.
 */
type Sample = 'correct' | 'miss' | 'center';

/** `from` skips recorded silence. The miss sound was recorded very quietly, hence its gain. */
const SAMPLES: Record<Sample, { src: string; from: number; length: number; gain: number }> = {
  correct: { src: '/sounds/correct_answer.mp3', from: 0.13, length: 1.6, gain: 0.7 },
  miss: { src: '/sounds/no_sound.mp3', from: 0, length: 0.22, gain: 5 },
  center: { src: '/sounds/playagain.mp3', from: 0.7, length: 3.1, gain: 1.6 },
};
const MUSIC_LEVEL = SOUNDTRACK.volume;

let ctx: AudioContext | null = null;
let level: GainNode | null = null;
let musicOff = false;
let effectsOff = false;
let wanted: Place | null = null;
let playing: Place | null = null;
/** Songs heard lately, oldest first, and those that wouldn't load. */
let played: string[] = [];
const broken = new Set<string>();
let music: HTMLAudioElement | null = null;
const buffers: Partial<Record<Sample, AudioBuffer>> = {};
let sounding: AudioBufferSourceNode[] = [];

/** Call from a tap or key press: browsers keep sound off until then. */
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    level = ctx.createGain();
    level.gain.value = MUSIC_LEVEL;
    level.connect(ctx.destination);
    for (const [name, { src }] of Object.entries(SAMPLES)) {
      fetch(src).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b))
        .then((b) => { buffers[name as Sample] = b; }).catch(() => {});
    }
  }
  if (ctx.state !== 'running') void ctx.resume();
  sync();
}

function sync() {
  if (!ctx || !level) return;
  if (musicOff || !wanted || document.hidden) return music?.pause();
  if (!music) {
    music = new Audio();
    music.onended = change;
    music.onerror = () => {
      broken.add(played.at(-1)!);
      change();
    };
    ctx.createMediaElementSource(music).connect(level);
  }
  if (playing !== wanted) {
    playing = wanted;
    broken.clear();
    return change();
  }
  if (music.paused && music.src) music.play().catch(() => {});
}

/** Goes on with another song for the same place. */
function change() {
  if (!music || !playing) return;
  const songs = songsFor(playing, broken);
  const song = nextSong(songs, played);
  if (!song) return music.removeAttribute('src');
  played = songs.every((s) => played.includes(s)) ? [song] : [...played.filter((s) => s !== song), song];
  music.loop = songs.length === 1;
  music.src = song;
  if (!musicOff && !document.hidden) music.play().catch(() => {});
}

export function setMusic(place: Place) { wanted = place; sync(); }
export function setSound(off: { musicOff: boolean; effectsOff: boolean }) {
  ({ musicOff, effectsOff } = off);
  if (effectsOff) hush();
  sync();
}
document.addEventListener('visibilitychange', sync);

/** Turns the music down (or off) for a moment so an effect stands out. */
function duck(to: number, seconds: number) {
  if (!ctx || !level) return;
  const t = ctx.currentTime;
  level.gain.cancelScheduledValues(t);
  level.gain.setTargetAtTime(MUSIC_LEVEL * to, t, 0.04);
  level.gain.setTargetAtTime(MUSIC_LEVEL, t + seconds, 0.25);
}

function hush() {
  sounding.forEach((s) => s.stop());
  sounding = [];
}

function sample(name: Sample, rate = 1, at = 0) {
  const buffer = buffers[name];
  if (!ctx || !buffer) return;
  const { from, length, gain } = SAMPLES[name];
  const source = ctx.createBufferSource();
  const volume = ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  volume.gain.value = gain;
  source.connect(volume).connect(ctx.destination);
  source.start(ctx.currentTime + at, from, length);
  source.onended = () => { sounding = sounding.filter((s) => s !== source); };
  sounding.push(source);
}

function tone(freq: number, at: number, length: number, type: OscillatorType = 'square', volume = 0.09, to = freq) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}

const EFFECTS = {
  tap: () => tone(660, 0, 0.06),
  open: () => { tone(160, 0, 0.3, 'triangle', 0.25, 420); tone(880, 0.62, 0.08); tone(1320, 0.71, 0.14); },
  close: () => { tone(420, 0, 0.32, 'triangle', 0.25, 130); tone(90, 0.66, 0.09, 'triangle', 0.4, 50); },
  /** Climbs in pitch with the streak, up to five semitones higher. Rare cards sparkle, longer the rarer they are. */
  right: (streak = 1, tier = 0) => {
    duck(0.25, tier ? 2 : 1.4);
    sample('correct', 2 ** (Math.min(streak - 1, 10) / 24));
    [1047, 1319, 1568, 2093, 2637, 3136, 4186].slice(0, tier && 1 + tier * 2).forEach((f, i) => tone(f, 0.45 + i * 0.08, 0.3, 'triangle', 0.13));
  },
  /** A pack is torn open. */
  tear: () => { duck(0.3, 2); [0, 0.07, 0.14, 0.21].forEach((at, i) => tone(180 + i * 140, at, 0.07, 'sawtooth', 0.1, 420 + i * 200)); tone(140, 0.45, 0.3, 'triangle', 0.4, 60); },
  /** Something from a pack turns over. */
  prize: (_ = 0, tier = 1) => { [784, 1047, 1319, 1568, 2093].slice(0, tier * 2 - 1).forEach((f, i) => tone(f, i * 0.08, 0.22, 'triangle', 0.18)); },
  /** Points start counting double or triple. */
  power: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.06, 0.14, 'square', 0.08)); tone(262, 0.24, 0.45, 'triangle', 0.3, 1047); },
  level: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.09, i === 5 ? 0.4 : 0.1, 'square', 0.09)); },
  /** A good streak is gone. */
  streakLost: () => tone(523, 0, 0.55, 'triangle', 0.22, 98),
  miss: () => { duck(0.4, 0.4); sample('miss'); },
  /** Second miss: a life is gone. */
  lifeLost: () => { duck(0.2, 1); sample('miss'); sample('miss', 0.75, 0.24); tone(294, 0.5, 0.35, 'triangle', 0.3, 110); },
  gameOver: () => {
    duck(0, 2.6);
    sample('miss');
    [392, 370, 349, 330].forEach((f, i) => tone(f, 0.35 + i * 0.26, 0.24, 'square', 0.1));
    tone(165, 1.4, 0.9, 'triangle', 0.35, 82);
  },
  /** The Pokémon Center jingle, with the music silent until it ends. */
  restart: () => { duck(0, 3); sample('center'); },
  hint: () => { tone(784, 0, 0.08); tone(988, 0.09, 0.14); },
  /** A ball flies, takes the card in, and wobbles. */
  throw: () => { duck(0.3, 2.6); tone(300, 0, 0.42, 'triangle', 0.2, 950); },
  suck: () => { tone(120, 0, 0.08, 'triangle', 0.4, 60); tone(1500, 0.05, 0.4, 'sine', 0.14, 220); },
  wobble: () => { tone(150, 0, 0.1, 'triangle', 0.4, 85); tone(420, 0.02, 0.05, 'square', 0.05); },
  /** Rounds of a battle: ours lands, theirs lands, or neither. */
  hit: () => { tone(170, 0, 0.16, 'triangle', 0.5, 50); tone(420, 0, 0.09, 'sawtooth', 0.09, 110); [784, 1047, 1319].forEach((f, i) => tone(f, 0.12 + i * 0.07, 0.18, 'triangle', 0.17)); },
  struck: () => { tone(150, 0, 0.2, 'triangle', 0.5, 42); tone(300, 0, 0.12, 'sawtooth', 0.09, 80); tone(330, 0.16, 0.3, 'triangle', 0.18, 165); },
  clash: () => { tone(200, 0, 0.12, 'triangle', 0.4, 90); tone(1200, 0, 0.06, 'square', 0.05, 700); },
  catch: () => { duck(0.3, 0.6); [392, 392, 523, 784].forEach((f, i) => tone(f, i * 0.12, 0.12)); },
  badge: () => { duck(0.15, 1.5); [523, 523, 523, 698, 880, 1047].forEach((f, i) => tone(f, [0, 0.1, 0.2, 0.3, 0.5, 0.7][i], i > 2 ? 0.28 : 0.09)); },
};
export type Effect = keyof typeof EFFECTS;
const BUZZ: Partial<Record<Effect, number | number[]>> = { throw: 12, suck: 45, wobble: 30, hit: [35, 40, 20], struck: [90, 40, 50], clash: [20, 30, 20], open: 20, close: 20, right: [15, 40, 25], miss: 40, lifeLost: [60, 50, 90], gameOver: [90, 60, 90, 60, 200], catch: [20, 60, 20, 60, 40], badge: [30, 50, 30, 50, 80], power: [20, 30, 20, 30, 60], tear: [15, 20, 15, 20, 60], prize: 15 };

export function play(name: Effect, streak?: number, tier?: number) {
  if (effectsOff) return;
  navigator.vibrate?.(BUZZ[name] ?? 8);
  unlock();
  // These come on top of the sound of the answer.
  if (!['power', 'streakLost', 'level'].includes(name)) hush();
  if (name === 'right' || name === 'prize') EFFECTS[name](streak, tier);
  else EFFECTS[name]();
}
