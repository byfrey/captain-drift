// The autopilot and how he learns.
import { H, W } from './data';
import { create, drive, pick, step } from './game';
import { angD, clamp, dist, random } from './maths';
import type {
  Brain,
  CaptainType,
  Game,
  Input,
  Moving,
  Note,
  Order,
  Plan,
  Random,
  Route,
  Skill,
  Target,
} from './types';

// He has the same controls as a player: steer, gas, brake, fire ahead. He looks at 21 short routes and rates each one. Learning changes how much each reason counts (0 to 1).
export const BRAIN: Skill[] = ['dodge', 'hunt', 'space', 'calm', 'collect', 'aim', 'trigger'];
const PLANS: Plan[] = [];
for (const steer of [0, -1, 1])
  for (const gas of [1, 0, -1]) for (const hold of [0.25, 0.7]) PLANS.push({ steer, gas, hold });
for (const gas of [1, 0, -1]) PLANS.push({ steer: 0, gas, hold: 0.7, track: true }); // turn the nose onto the target and keep it there
export const START: Record<CaptainType, Brain> = {
  rookie: { dodge: 0.03, hunt: 0.35, space: 0.05, calm: 0.1, collect: 0.05, aim: 0.15, trigger: 0.3 },
  daredevil: { dodge: 0.02, hunt: 0.8, space: 0, calm: 0, collect: 0.2, aim: 0.3, trigger: 0.9 },
  careful: { dodge: 0.25, hunt: 0.05, space: 0.3, calm: 0.4, collect: 0, aim: 0.1, trigger: 0.1 },
};
export const EXPERT: Brain = {
  dodge: 0.9,
  hunt: 0.4,
  space: 0.5,
  calm: 0.15,
  collect: 0.35,
  aim: 1,
  trigger: 1,
};
const SCALE = [4, 1.1, 2.2, 0.8, 1.2];
function target(g: Game, lead: number): Target | null {
  const p = g.ship;
  let best: Target | null = null,
    m = 1e9;
  for (const o of [...g.foes, ...g.rocks]) {
    if (o.x < 0 || o.x > W || o.y < 0 || o.y > H) continue;
    const d = dist(o, p) - o.r,
      turn = Math.abs(angD(Math.atan2(o.y - p.y, o.x - p.x) - p.a)),
      cost = d + turn * 130 + (o.boss ? 120 : 0) - (o === p.tg ? 90 : 0);
    if (cost < m) {
      const t = (d / g.stats.shot) * lead;
      m = cost;
      best = { o, d, t, a: Math.atan2(o.y + o.vy * t - p.y, o.x + o.vx * t - p.x) };
    }
  }
  p.tg = (best as Target | null)?.o;
  return best;
}
// steering that turns the nose by err, as short taps would
const toward = (g: Game, err: number, dt: number) => clamp(err / (g.stats.turn * 0.8 * dt), -1, 1);
function look(g: Game, tg: Target | null, sight: number): Route[] {
  // features of every route: danger, distance to target, edge, restlessness, distance to pickups
  const p = g.ship,
    dt = 0.08,
    near: number[][] = [],
    far = 0.1 + 1.2 * sight; // sight: how early he notices danger
  const add = (o: Moving, r: number) => {
    if (dist(o, p) < 90 + 370 * sight) near.push([o.x, o.y, o.vx, o.vy, r]);
  };
  g.rocks.forEach((r) => add(r, r.r));
  g.enemyShots.forEach((s) => add(s, s.r));
  g.foes.forEach((h) => add(h, h.r + 8));
  if (g.hole) add(g.hole, g.hole.r + 26);
  const item = g.items.slice().sort((a, b) => dist(a, p) - dist(b, p))[0];
  return PLANS.map((c) => {
    const q = { x: p.x, y: p.y, vx: p.vx, vy: p.vy, a: p.a },
      path: [number, number][] = [];
    let risk = 0,
      edge = 0,
      off = 0,
      slow = 0,
      k = 0;
    for (let t = dt; t <= 1.3; t += dt) {
      const on = t <= c.hold,
        err = tg
          ? angD(Math.atan2(tg.o.y + tg.o.vy * (t + tg.t) - q.y, tg.o.x + tg.o.vx * (t + tg.t) - q.x) - q.a)
          : 0;
      off += Math.min(1, Math.abs(err) / 1.6);
      slow += Math.max(0, 1 - Math.hypot(q.vx, q.vy) / 150);
      k++;
      drive(g, q, c.track ? toward(g, err, dt * 2) : on ? c.steer : 0, on ? c.gas : 0, dt);
      path.push([q.x, q.y]);
      if (t <= far)
        for (const n of near) {
          const gap = Math.hypot(n[0] + n[2] * t - q.x, n[1] + n[3] * t - q.y) - n[4] - 14;
          if (gap < 0) risk += 2.4 * (1.6 - t);
          else if (gap < 55) risk += (1 - gap / 55) * 0.25 * (1.6 - t);
        }
      const e = Math.min(q.x, W - q.x, q.y, H - q.y);
      if (e < 130) edge += (1 - e / 130) * dt;
    }
    return {
      ...c,
      path,
      slow: slow / k,
      f: [
        Math.min(risk, 8) / 2,
        tg ? (off / k) * 1.6 + Math.abs(dist(q, tg.o) - 230) / 700 : 0,
        edge,
        (Math.abs(c.steer) + (c.gas !== 0 ? 1 : 0)) * c.hold,
        item ? dist(q, item) / 350 : 0,
      ],
    };
  });
}
const cost = (b: Brain, f: number[]) => {
  let s = 0;
  for (let i = 0; i < 5; i++) s += b[BRAIN[i]] * SCALE[i] * f[i];
  return s;
};
export function pilot(g: Game, b: Brain = EXPERT, rnd: Random = g.rnd): Order {
  const p = g.ship;
  if (p.dead > 0) return { steer: 0, gas: 0, fire: false };
  const tg = target(g, b.aim),
    routes = look(g, tg, b.dodge);
  let best = routes[0],
    m = 1e9;
  for (const r of routes) {
    const c = cost(b, r.f) + r.slow * 0.7 + rnd() * (0.7 - 0.6 * b.dodge);
    if (c < m) {
      m = c;
      best = r;
    }
  }
  // fires when the nose points at something. A poor shot pulls the trigger too early.
  const range = 180 + 620 * b.trigger,
    slack = 0.03 + (1 - b.aim) * 0.3;
  const lined = [...g.foes, ...g.rocks].some((o) => {
    const d = dist(o, p),
      t = d / g.stats.shot;
    return (
      o.x > -o.r &&
      o.x < W + o.r &&
      o.y > -o.r &&
      o.y < H + o.r &&
      d - o.r < range &&
      Math.abs(angD(Math.atan2(o.y + o.vy * t - p.y, o.x + o.vx * t - p.x) - p.a)) <
        Math.atan2(o.r, d) + slack
    );
  });
  const err = tg ? angD(tg.a - p.a) + (rnd() - 0.5) * (1 - b.aim) * 0.7 : 0;
  return {
    steer: best.track ? toward(g, err, 0.13) : best.steer,
    gas: best.gas,
    path: best.path,
    target: tg?.o,
    fire: lined,
  };
}
// Show him: move the reasons so that the player's own choice becomes the likeliest one.
export function watch(g: Game, input: Input): Note | null {
  if (g.ship.dead > 0) return null;
  const tg = target(g, 1),
    routes = look(g, tg, 1).filter((r) => !r.track);
  const i = routes.findIndex(
    (r) => r.steer === Math.sign(input.steer || 0) && r.gas === Math.sign(input.gas || 0) && r.hold < 0.5,
  );
  return {
    f: routes.map((r) => r.f),
    i,
    fire: !!input.fire,
    near: !!tg && tg.d < 500 && Math.abs(angD(tg.a - g.ship.a)) < 0.35,
  };
}
export function imitate(b: Brain, notes: Note[], accuracy: number | null): Brain {
  b = { ...b };
  const N = notes.length;
  if (!N) return b;
  for (let round = 0; round < 25; round++) {
    const grad = [0, 0, 0, 0, 0];
    for (const n of notes) {
      const c = n.f.map((f) => Math.exp(-cost(b, f))),
        z = c.reduce((a, v) => a + v, 0);
      for (let k = 0; k < 5; k++) {
        let e = 0;
        n.f.forEach((f, j) => {
          e += (c[j] / z) * f[k];
        });
        grad[k] += (e - n.f[n.i][k]) * SCALE[k];
      }
    }
    for (let k = 0; k < 5; k++) b[BRAIN[k]] = clamp(b[BRAIN[k]] + (grad[k] / N) * 0.35, 0, 1);
  }
  const close = notes.filter((n) => n.near);
  if (close.length) b.trigger += (close.filter((n) => n.fire).length / close.length - b.trigger) * 0.6;
  if (accuracy != null) b.aim = clamp(b.aim + (Math.min(1, accuracy * 1.6) - b.aim) * 0.5, 0, 1);
  return b;
}
export function vary(b: Brain, amount: number, rnd: Random): Brain {
  const n = { ...b };
  for (const k of BRAIN) if (rnd() < 0.6) n[k] = clamp(n[k] + (rnd() + rnd() + rnd() - 1.5) * amount, 0, 1);
  return n;
}
// A tip from the player: more (or less) of one thing. Going for one thing costs a little attention for the rest.
export function tip(b: Brain, key: Skill, more: boolean): Brain {
  const n = { ...b };
  for (const k of BRAIN)
    n[k] = k !== key ? b[k] * (more ? 0.97 : 1) : more ? b[k] + (1 - b[k]) * 0.22 : b[k] * 0.75;
  return n;
}
export function flight(b: Brain, seed: number, seconds: number, level = 0) {
  // one flight without drawing
  const g = create(seed, level),
    rnd = random(seed * 7 + 1);
  let ai: Input = {},
    n = 0;
  while (!g.over && !g.win && g.time < seconds) {
    if (g.choice) pick(g, 0);
    if (n++ % 5 === 0) ai = pilot(g, b, rnd);
    step(g, ai, 1 / 30);
    g.events.length = 0;
  }
  return {
    time: g.time,
    aimed: g.shotsHit / Math.max(1, g.shotsFired),
    score: g.score,
    level: g.level + 1,
    lost: g.lost,
  };
}
