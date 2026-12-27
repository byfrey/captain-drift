// What is on screen right now: the mode, the running flights and which panel is open.
import { EXPERT, create } from '../engine';
import type { Brain, Game, Note, Options, Order } from '../engine';
import { $, load, store, unfocus } from './dom';

/** idle: menu background, relax: screensaver, pause: a panel is open, play/show: the player flies, fly/ab: a captain flies */
export type Mode = 'idle' | 'relax' | 'pause' | 'play' | 'show' | 'fly' | 'ab';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  c: string;
  k: number;
  /** smoke: grows over this time */
  s?: number;
}

/** One flight on screen. */
export interface View {
  g: Game;
  /** null: the player flies */
  brain: Brain | null;
  color: string;
  ai: Order;
  parts: Particle[];
  waves: { x: number; y: number; r: number; t: number; m: number; c: string }[];
  nums: { x: number; y: number; t: number; s: string; c: string }[];
  ticks: number;
  over: number;
  shake: number;
  bank: number;
  stopped: boolean;
  /** the flight ends after this many seconds */
  limit?: number;
  caption?: (g: Game) => string;
  ended?: (g: Game) => void;
  /** the player left with the Menu button */
  left?: () => void;
}

export const seed = () => 1 + Math.floor(Math.random() * 1e9);

export function view(g: Game, brain: Brain | null, extra: Partial<View> = {}): View {
  return {
    g,
    brain,
    color: '#f4f6ff',
    ai: {},
    parts: [],
    waves: [],
    nums: [],
    ticks: 0,
    over: 0,
    shake: 0,
    bank: 0,
    stopped: false,
    ...extra,
  };
}

/** The expert flies behind the menu and in the screensaver. */
export const demo = () => view(create(seed()), EXPERT);

export const app = {
  mode: 'idle' as Mode,
  views: [demo()],
  paused: false,
  see: false,
  speed: 1,
  keys: {} as Record<string, boolean>,
  mouse: false,
  notes: [] as Note[],
  relaxAt: 0,
};

export const playing = () => app.mode === 'play' || app.mode === 'show';

const PANELS = ['menu', 'hub', 'pick', 'ask', 'crew', 'setup', 'hangar', 'bar', 'coach'];
function closeAll() {
  for (const id of PANELS) $(id).hidden = true;
}

/** Opens one panel. The flight behind it stands still. */
export function open(id: string, mode: Mode = 'pause') {
  app.mode = mode;
  app.paused = app.see = false;
  closeAll();
  $(id).hidden = false;
  document.body.style.cursor = '';
}

export function start(mode: Mode, views: View[]) {
  Object.assign(app, { mode, views, paused: false, keys: {}, mouse: false });
  closeAll();
  $('bar').hidden = mode === 'relax';
  $('see').hidden = $('speed').hidden = mode !== 'fly';
  app.see = mode === 'fly' && $('see').getAttribute('aria-pressed') === 'true';
  unfocus();
  document.body.style.cursor = mode === 'relax' ? 'none' : '';
}

// ---- difficulty: one setting for every mode. Nightmare opens after a win on Hard.
export const HARD = 1;
export const difficulty = {
  unlocked: load<boolean>('hard-won') === true,
  value: 0,
};
export function setDifficulty(value: number) {
  difficulty.value = Math.min(difficulty.unlocked ? 2 : 1, Math.max(0, Math.floor(value) || 0));
  store('difficulty', difficulty.value);
}
setDifficulty(load<number>('difficulty') ?? 0);
export function unlock() {
  difficulty.unlocked = true;
  store('hard-won', true);
}

/** A run on the chosen difficulty. */
export const make = (seed: number, level = 0, options: Options = {}) =>
  create(seed, level, { hard: difficulty.value, ...options });
