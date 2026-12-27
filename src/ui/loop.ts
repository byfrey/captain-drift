// Runs the flights 60 times a second and turns what happens in them into sparks and numbers.
import { EXPERT, TAU, pick, pilot, step, watch } from '../engine';
import type { EventKind, GameEvent } from '../engine';
import { app, demo, playing } from './app';
import type { View } from './app';
import { $ } from './dom';
import { colourOf, paint } from './draw';
import { choose } from './levelup';

const COLOURS: Partial<Record<EventKind, string>> = {
  hurt: '#ff7b7b',
  bubble: '#9fe8ff',
  block: '#9fe8ff',
  repair: '#7dffb2',
  reroll: '#ffd166',
  hit: '#ffffff',
};
const jitter = (n: number) => (Math.random() - 0.5) * n;

function order(v: View) {
  const { g } = v;
  if (playing()) {
    const k = app.keys;
    v.ai = {
      steer: (k.right ? 1 : 0) - (k.left ? 1 : 0),
      gas: (k.up ? 1 : 0) - (k.down ? 1 : 0),
      fire: k.fire || app.mouse,
    };
    if (app.mode === 'show' && v.ticks % 8 === 0) {
      const note = watch(g, v.ai);
      if (note && note.i >= 0) app.notes.push(note);
    }
  } else if (v.brain && v.ticks % (v.brain === EXPERT ? 6 : 9) === 0) v.ai = pilot(g, v.brain);
  v.ticks++;
}

function burst(v: View, e: GameEvent) {
  const c = COLOURS[e.kind] ?? colourOf(v.g, 72);
  if (e.kind === 'boom' && e.n >= 12)
    v.waves.push({ x: e.x, y: e.y, r: 24 + e.n * 2.4, t: 0.45, m: 0.45, c });
  if (e.kind === 'hurt') v.shake = 0.35;
  else if (e.n > 60) v.shake = 0.5;
  if (e.d)
    v.nums.push({
      x: e.x + jitter(14),
      y: e.y - 8,
      t: 0.55,
      s: String(Math.round(e.d * 10) / 10),
      c: '#fff',
    });
  if (e.kind === 'repair') v.nums.push({ x: e.x, y: e.y, t: 1, s: '+20 hull', c });
  if (e.kind === 'reroll') v.nums.push({ x: e.x, y: e.y, t: 1.6, s: '+1 reroll', c });
  for (let i = 0; i < e.n; i++) {
    const a = Math.random() * TAU,
      s = 30 + Math.random() * 210;
    v.parts.push({
      x: e.x,
      y: e.y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      t: 0.3 + Math.random() * 0.6,
      c,
      k: 2 + Math.random() * 2.5,
    });
  }
}

function exhaust(v: View) {
  const p = v.g.ship;
  for (const s of v.g.shots)
    if (s.rocket)
      v.parts.push({
        x: s.x - Math.cos(s.a) * 12,
        y: s.y - Math.sin(s.a) * 12,
        vx: jitter(26),
        vy: jitter(26),
        t: 0.45,
        s: 0.45,
        k: 2,
        c: 'rgba(170,176,205,.45)',
      });
  if (p.dead > 0 || p.gas <= 0) return;
  const a = p.a + Math.PI + jitter(0.5);
  v.parts.push({
    x: p.x - Math.cos(p.a) * 11,
    y: p.y - Math.sin(p.a) * 11,
    vx: Math.cos(a) * 140,
    vy: Math.sin(a) * 140,
    t: 0.4,
    s: 0.4,
    k: 2.2,
    c: Math.random() < 0.4 ? '#ffb347' : 'rgba(150,160,200,.5)',
  });
}

function fade(v: View, dt: number) {
  for (const q of v.parts) {
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.t -= dt;
  }
  for (const q of v.nums) {
    q.y -= 38 * dt;
    q.t -= dt;
  }
  for (const q of v.waves) q.t -= dt;
  v.parts = v.parts.filter((q) => q.t > 0).slice(-600);
  v.nums = v.nums.filter((q) => q.t > 0).slice(-40);
  v.waves = v.waves.filter((q) => q.t > 0);
  v.shake -= dt;
}

function tick(v: View, dt: number) {
  const { g } = v;
  order(v);
  step(g, v.ai, dt);
  v.bank += ((v.ai.steer || 0) - v.bank) * Math.min(1, dt * 9);
  for (const e of g.events) burst(v, e);
  g.events.length = 0;
  if (!g.choice) exhaust(v);
  fade(v, dt);
  if (!g.choice) return;
  if (!playing()) pick(g, Math.floor(g.rnd() * 3));
  else if ($('pick').hidden) choose();
}

function finish(seconds: number) {
  const done = (v: View) => v.limit != null && v.g.time >= v.limit;
  if (app.mode === 'ab') {
    for (const v of app.views) if (v.g.over || done(v)) v.stopped = true;
    if (app.views.every((v) => v.stopped)) $('ask').hidden = false;
    return;
  }
  const v = app.views[0];
  if (!done(v)) {
    if (!v.g.over && !v.g.win) return;
    if ((v.over += seconds) < 1.5) return; // time to see the last explosion
  }
  if (v.ended) v.ended(v.g);
  else app.views = [demo()];
}

const DT = 1 / 60;
let last = 0,
  due = 0;
export function frame(now: number) {
  const seconds = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (app.mode !== 'pause' && !app.paused) {
    due +=
      seconds * (app.mode === 'relax' ? 0.7 : app.mode === 'idle' ? 0.6 : app.mode === 'fly' ? app.speed : 1);
    for (; due >= DT; due -= DT) for (const v of app.views) if (!v.stopped) tick(v, DT);
    finish(seconds);
  }
  paint(app.views);
  requestAnimationFrame(frame);
}
