// The rules of the game. No drawing and no browser: the same code runs in the tests.
import {
  BOSSES,
  DEPTH,
  H,
  LEVELS,
  MIDDLE,
  MODES,
  QUICK,
  TAU,
  TYPES,
  UPGRADES,
  W,
  rocketDamage,
  rocketTime,
} from './data';
import { angD, clamp, dist, random } from './maths';
import type {
  Body,
  DifficultyFactor,
  EventKind,
  Foe,
  FoeKind,
  Game,
  Input,
  Moving,
  Options,
  Point,
  Rock,
  Rocket,
  Ship,
  ShipType,
  Size,
  Stats,
  UpgradeKey,
} from './types';

// How much a difficulty changes one value at this point of the run.
const mode = (g: Game, k: DifficultyFactor) =>
  1 +
  (MODES[g.hard][k] - 1) *
    (0.6 + 0.8 * (g.story ? g.n / (LEVELS.length - 1) : g.level / (g.route.length - 1)));

// A new run. Without options it is a quick game on Normal.
export function create(seed: number, level = 0, o: Options = {}): Game {
  const rnd = random(seed || 1),
    T: Partial<ShipType> = o.type ? TYPES[o.type] : {},
    story = o.mission != null;
  const g = {
    rnd,
    story,
    hard: o.hard && MODES[o.hard] ? o.hard : 0,
    level,
    score: 0,
    rank: 1,
    lives: 5 + (T.lives || 0),
    lost: 0,
    hurt: { rock: 0, shot: 0, enemy: 0, hole: 0 },
    dropped: 0,
    got: 0,
    time: 0,
    over: false,
    win: false,
    choice: null,
    up: { ...(o.up || T.up || {}) },
    slow: T.slow || 1,
    rerolls: 1 + (T.rerolls || 0),
    events: [],
    shotsFired: 0,
    shotsHit: 0,
  } as unknown as Game; // startLevel() fills in the rest
  g.route =
    o.mission != null
      ? [o.mission]
      : QUICK.map((n) => (n < 0 ? MIDDLE[Math.floor(random((seed || 1) + 99)() * 3)] : n));
  g.rerollLevel = story ? -1 : 1 + Math.floor(rnd() * 12); // floats by once, between level 2 and 13
  if (story) g.lives = 4 + tier(g, 'life');
  startLevel(g);
  return g;
}
// Quick game: points fill the bar, a full bar is a level up. need(r): points for rank r + 1.
export const need = (r: number) => Math.round((350 * r + 110 * r * r) / 50) * 50;
const tier = (g: Game, k: UpgradeKey) => g.up[k] || 0;
function stats(g: Game): Stats {
  const t = (k: UpgradeKey) => tier(g, k);
  return {
    dmg: 1 + 0.22 * t('power'),
    cool: 0.24 / (1 + 0.13 * t('rapid')) / g.slow,
    shots: 1 + t('twin'),
    pierce: t('pierce'),
    shot: 640 * (1 + 0.12 * t('rail')),
    turn: 3.1 * (1 + 0.1 * t('turn')),
    still: 0.75 + 0.05 * t('turn'),
    grip: 9 * (1 + 0.12 * t('turn')),
    gas: 420 * (1 + 0.08 * t('speed')),
    max: 300 * (1 + 0.07 * t('speed')),
    size: 1 + 0.6 * t('big'),
    rocket: t('homing') ? rocketTime(t('homing')) : 0,
    armor: 1 - 0.08 * t('armor'),
    drone: 0.6 * t('drone'),
    magnet: [0, 140, 270, 480][t('magnet')],
  };
}
function newShip(): Ship {
  return {
    x: W / 2,
    y: H * 0.68,
    vx: 0,
    vy: 0,
    a: -Math.PI / 2,
    r: 13,
    cool: 0,
    safe: 2,
    dead: 0,
    hull: 100,
    gas: 0,
    flash: 0,
  };
}
function startLevel(g: Game) {
  g.n = g.route[g.level];
  g.L = LEVELS[g.n];
  g.depth = g.story ? g.n * DEPTH : g.level;
  const L = g.L,
    d = g.depth,
    queue: Size[] = [];
  L.rocks.forEach((n, i) => {
    for (let k = 0; k < Math.round(n * 1.6 * mode(g, 'rocks')); k++) queue.push((i + 1) as Size);
  });
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(g.rnd() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  const hull = g.ship && g.ship.dead <= 0 ? Math.min(100, g.ship.hull + 15) : 100;
  // the ship flies on into the next stage, only a black hole needs a fresh start
  const old = g.ship,
    keep = old && old.dead <= 0 && !L.hole;
  if (keep) old.safe = Math.max(old.safe, 2);
  Object.assign(g, {
    ship: keep ? old : newShip(),
    shots: [],
    enemyShots: [],
    rocks: [],
    foes: [],
    items: keep ? g.items : [],
    hole: null,
    queue,
    next: 1,
    intro: 1.8,
    shield: tier(g, 'bubble'),
    stats: stats(g),
    levelTime: 0,
  });
  g.ship.hull = hull;
  if (L.hole) g.hole = { x: W / 2, y: H * 0.36, vx: 0, vy: 0, r: 24, pull: g.level > 8 ? 3000000 : 2200000 };
  const hp = (1 + d * 0.12 + d * d * 0.012) * mode(g, 'hp');
  let i = 0;
  const crew: [FoeKind, number | undefined, number, number][] = [
    ['hunter', L.hunters, 5, 18],
    ['rammer', L.rammers, 4, 16],
    ['bomber', L.bombers, 6, 20],
    ['sniper', L.snipers, 4, 15],
  ];
  for (const [kind, n, h, r] of crew) for (let k = 0; k < (n || 0); k++) foe(g, kind, i++, h * hp, r);
  (L.boss || []).forEach((k, j) =>
    foe(g, k, j, BOSSES[k].hp * (0.75 + d * 0.025) * mode(g, 'hp'), BOSSES[k].r),
  );
  if (g.level === g.rerollLevel)
    g.items.push({ kind: 'reroll', x: -20, y: 130 + g.rnd() * 420, vx: 58, vy: 8, r: 15 });
}
function foe(g: Game, kind: FoeKind, i: number, hp: number, r: number) {
  const boss = kind in BOSSES,
    left = i % 2 === 0;
  g.foes.push({
    kind,
    boss,
    i,
    hp,
    max: hp,
    r,
    x: boss ? W / 2 + (kind === 'twin' ? (left ? -260 : 260) : 0) : left ? 70 : W - 70,
    y: boss ? 150 : 80 + ((i * 97) % 560),
    vx: 0,
    vy: 0,
    a: 0,
    t: i * 1.7,
    cool: 2 + i * 0.7,
    flash: 0,
  });
}
function addRock(g: Game, x: number, y: number, size: Size, v: number, a: number) {
  const shape: number[] = [];
  for (let i = 0; i < 11; i++) shape.push(0.78 + g.rnd() * 0.3);
  const hp = [0, 1, 3, 7][size] * (1 + g.depth * 0.1 + g.depth * g.depth * 0.009) * mode(g, 'hp');
  g.rocks.push({
    x,
    y,
    size,
    r: [0, 15, 29, 46][size],
    hp,
    max: hp,
    vx: Math.cos(a) * v,
    vy: Math.sin(a) * v,
    rot: g.rnd() * TAU,
    spin: (g.rnd() - 0.5) * 1.4,
    shape,
    flash: 0,
    inside: false,
  });
}
function arrive(g: Game, size: Size) {
  // from outside, across the field. What leaves is gone.
  const side = Math.floor(g.rnd() * 4),
    k = g.rnd(),
    m = 50;
  const x = side === 0 ? -m : side === 1 ? W + m : k * W,
    y = side === 2 ? -m : side === 3 ? H + m : k * H;
  const at = g.rnd() < 0.5,
    tx = at ? g.ship.x : W * (0.2 + g.rnd() * 0.6),
    ty = at ? g.ship.y : H * (0.2 + g.rnd() * 0.6),
    L = g.L;
  addRock(
    g,
    x,
    y,
    size,
    L.speed *
      1.35 *
      mode(g, 'speed') *
      (1 + g.depth * 0.008) *
      (0.75 + g.rnd() * 0.6) *
      (size === 3 ? 0.8 : 1),
    Math.atan2(ty - y, tx - x),
  );
}
function pull(g: Game, o: Moving, dt: number) {
  if (!g.hole) return;
  const dx = g.hole.x - o.x,
    dy = g.hole.y - o.y,
    d2 = Math.max(dx * dx + dy * dy, 2500),
    d = Math.sqrt(d2),
    a = Math.min(g.hole.pull / d2, 200);
  o.vx += (dx / d) * a * dt;
  o.vy += (dy / d) * a * dt;
}
// A and D always turn the nose the same way, with gas, brake or reverse. The flight path follows the nose with only a short slide.
export function drive(g: Game, p: Body, steer: number, gas: number, dt: number) {
  const s = g.stats;
  let c = Math.cos(p.a),
    n = Math.sin(p.a),
    f = p.vx * c + p.vy * n,
    side = -p.vx * n + p.vy * c;
  if (gas > 0) f += s.gas * gas * dt;
  else if (gas < 0) f += (f > 0 ? 1.7 : 0.7) * s.gas * gas * dt;
  else f *= Math.exp(-0.9 * dt);
  f = clamp(f, -140, s.max);
  side *= Math.exp(-s.grip * dt);
  const grip = s.still + (1 - s.still) * Math.min(1, Math.abs(f) / 170);
  p.a += steer * s.turn * grip * dt;
  p.vx = f * c - side * n;
  p.vy = f * n + side * c;
  pull(g, p, dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.x < 18 || p.x > W - 18) {
    p.x = clamp(p.x, 18, W - 18);
    p.vx *= -0.35;
  }
  if (p.y < 18 || p.y > H - 18) {
    p.y = clamp(p.y, 18, H - 18);
    p.vy *= -0.35;
  }
}
const boom = (g: Game, o: Point, n: number, kind: EventKind = 'boom') => {
  g.events.push({ x: o.x, y: o.y, n, kind });
};
function hurtShip(g: Game, dmg: number, by: keyof Game['hurt']) {
  const p = g.ship;
  if (p.safe > 0 || p.dead > 0) return;
  g.hurt[by]++;
  if (g.shield > 0) {
    g.shield--;
    p.safe = 1.2;
    boom(g, p, 24, 'bubble');
    return;
  }
  p.hull -= dmg * mode(g, 'dmg') * (1 + g.depth * 0.025) * g.stats.armor;
  p.flash = 0.2;
  p.safe = 0.8;
  boom(g, p, 14, 'hurt');
  if (p.hull <= 0) {
    p.hull = 0;
    boom(g, p, 44);
    g.lives--;
    g.lost++;
    p.dead = 1.4;
    if (g.lives <= 0) g.over = true;
  }
}
function damage(g: Game, o: Rock | Foe, d: number, s: Point) {
  o.hp -= d;
  o.flash = 0.1;
  g.events.push({ x: s.x, y: s.y, n: 4, kind: 'hit', d });
}
function drop(g: Game, o: Point, chance: number) {
  if (g.rnd() < chance * mode(g, 'drops')) {
    g.dropped++;
    g.items.push({
      kind: 'repair',
      x: o.x,
      y: o.y,
      vx: (g.rnd() - 0.5) * 40,
      vy: (g.rnd() - 0.5) * 40,
      r: 10,
      t: 11,
    });
  }
}
function foeShot(g: Game, h: Foe, a: number, v: number) {
  v *= mode(g, 'shot');
  g.enemyShots.push({
    x: h.x + Math.cos(a) * h.r,
    y: h.y + Math.sin(a) * h.r,
    vx: Math.cos(a) * v,
    vy: Math.sin(a) * v,
    r: 5,
  });
}

export function step(g: Game, input: Input, dt: number) {
  if (g.over || g.win || g.choice) return;
  g.time += dt;
  g.levelTime += dt;
  if (g.intro > 0) g.intro -= dt;
  const p = g.ship,
    st = g.stats;
  if (p.dead > 0) {
    p.dead -= dt;
    if (p.dead <= 0) {
      g.ship = newShip();
      g.enemyShots = [];
    }
  } else {
    p.hull = Math.min(100, p.hull + st.drone * dt);
    p.safe -= dt;
    p.cool -= dt;
    p.flash -= dt;
    p.gas = input.gas || 0;
    drive(g, p, input.steer || 0, p.gas, dt);
    if (input.fire && p.cool <= 0) {
      p.cool = st.cool;
      g.shotsFired++; // the gun is fixed: shots leave where the nose points
      for (let i = 0; i < st.shots; i++) {
        const a = p.a + (i - (st.shots - 1) / 2) * 0.09;
        g.shots.push({
          x: p.x + Math.cos(a) * 17,
          y: p.y + Math.sin(a) * 17,
          vx: Math.cos(a) * st.shot,
          vy: Math.sin(a) * st.shot,
          left: st.pierce,
          seen: [],
          r: (2.5 + tier(g, 'power') * 0.5) * st.size,
          dmg: st.dmg,
        });
      }
    }
    p.load = (p.load || 0) - dt; // missiles leave straight ahead too, then they turn towards a target
    if (input.fire && st.rocket && p.load <= 0) {
      p.load = st.rocket;
      g.shots.push({
        rocket: true,
        counted: true,
        a: p.a,
        t: 3.2,
        x: p.x + Math.cos(p.a) * 18,
        y: p.y + Math.sin(p.a) * 18,
        vx: Math.cos(p.a) * 260,
        vy: Math.sin(p.a) * 260,
        left: 0,
        seen: [],
        r: 6,
        dmg: rocketDamage(tier(g, 'homing')),
      });
    }
  }
  // arrivals
  g.next -= dt;
  const L = g.L;
  if (g.next <= 0 && g.queue.length) {
    arrive(g, g.queue.pop()!);
    g.next = ((L.gap * 0.55) / mode(g, 'rocks')) * (0.7 + g.rnd() * 0.6);
  }
  if (!g.rocks.length && g.queue.length && !g.foes.length) g.next = Math.min(g.next, 0.4);
  const gone = (o: Point, m: number) => o.x < -m || o.x > W + m || o.y < -m || o.y > H + m;
  for (const r of g.rocks) {
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.rot += r.spin * dt;
    r.flash -= dt;
    if (gone(r, 60)) r.out = true;
  }
  for (const b of g.shots) if (b.rocket) seek(g, b, dt);
  for (const b of g.shots) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (gone(b, 5)) b.out = true;
  }
  for (const b of g.enemyShots) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.t != null && (b.t -= dt) <= 0) b.out = true;
    if (gone(b, 10)) b.out = true;
  }
  for (const h of g.foes) foeMove(g, h, dt);
  // pickups
  for (const i of g.items) {
    if (i.t != null) {
      i.t -= dt;
      if (i.t <= 0) i.out = true;
    }
    const d = dist(i, p);
    if (p.dead <= 0 && d < st.magnet) {
      i.vx += ((p.x - i.x) / d) * 900 * dt;
      i.vy += ((p.y - i.y) / d) * 900 * dt;
      i.vx *= 0.97;
      i.vy *= 0.97;
    }
    i.x += i.vx * dt;
    i.y += i.vy * dt;
    if (gone(i, 40)) i.out = true;
    if (p.dead <= 0 && d < i.r + 20) {
      i.out = true;
      if (i.kind === 'reroll') g.rerolls++;
      else {
        g.got++;
        p.hull = Math.min(100, p.hull + 20);
      }
      g.score += 25;
      boom(g, i, 12, i.kind);
    }
  }
  // hits
  for (const s of g.shots) {
    for (const m of g.enemyShots)
      if (m.mine && !m.out && !s.out && dist(s, m) < m.r + s.r) {
        m.out = s.out = true;
        g.score += 15;
        boom(g, m, 14);
        if (!s.counted) {
          s.counted = true;
          g.shotsHit++;
        }
      }
    for (const o of [...g.rocks, ...g.foes]) {
      if (s.out || o.hp <= 0 || o.out || s.seen.includes(o) || dist(s, o) > s.r + o.r) continue;
      if (o.kind === 'warden' && Math.abs(angD(Math.atan2(s.y - o.y, s.x - o.x) - o.a)) > GAP) {
        s.out = true;
        g.events.push({ x: s.x, y: s.y, n: 3, kind: 'block' });
        continue;
      }
      s.seen.push(o);
      if (!s.counted) {
        s.counted = true;
        g.shotsHit++;
      }
      damage(g, o, s.dmg, s);
      if (o.size) {
        o.vx += (s.vx * 0.012) / o.size;
        o.vy += (s.vy * 0.012) / o.size;
      }
      if (s.left-- <= 0) s.out = true;
      if (o.hp > 0) continue;
      if (o.size) {
        g.score += o.size * 25;
        boom(g, o, 6 + o.size * 6);
        drop(g, o, 0.03 * o.size);
        if (o.size > 1) {
          const v = Math.hypot(o.vx, o.vy) * 1.15 + 15,
            a = Math.atan2(o.vy, o.vx),
            d = 0.35 + g.rnd() * 0.5;
          for (const k of [d, -d]) addRock(g, o.x, o.y, (o.size - 1) as Size, v, a + k);
        }
      } else {
        g.score += o.boss ? 1500 : 250;
        boom(g, o, o.boss ? 90 : 26);
        drop(g, o, o.boss ? 1 : 0.35);
        if (o.boss) g.enemyShots = [];
      }
    }
  }
  if (p.dead <= 0 && p.safe <= 0 && g.ship === p) {
    for (const r of g.rocks)
      if (r.hp > 0 && dist(p, r) < p.r * 0.8 + r.r * 0.9) {
        hurtShip(g, [0, 25, 40, 60][r.size], 'rock');
        r.hp -= 4;
        r.flash = 0.1;
        if (r.hp <= 0) boom(g, r, 12);
        break;
      }
    for (const s of g.enemyShots)
      if (dist(p, s) < p.r * 0.8 + s.r) {
        s.out = true;
        hurtShip(g, s.mine ? 40 : 25, 'shot');
      }
    for (const h of g.foes)
      if (h.hp > 0 && dist(p, h) < p.r * 0.8 + h.r) hurtShip(g, h.boss ? 50 : 30, 'enemy');
    if (g.hole && dist(p, g.hole) < g.hole.r + 6) hurtShip(g, 100, 'hole');
  }
  const live = (o: { out?: boolean; hp?: number }) => !o.out && (o.hp == null || o.hp > 0);
  g.rocks = g.rocks.filter(live);
  g.foes = g.foes.filter(live);
  g.shots = g.shots.filter(live);
  g.enemyShots = g.enemyShots.filter(live);
  g.items = g.items.filter(live);
  if (L.boss && !g.foes.length) {
    g.queue = [];
  }
  if (!g.over && !g.rocks.length && !g.foes.length && !g.queue.length && p.dead <= 0) {
    g.score += 200;
    if (g.level === g.route.length - 1) g.win = true;
    else {
      g.level++;
      startLevel(g);
    }
  }
  if (!g.story && !g.win && !g.over && p.dead <= 0 && g.score >= need(g.rank)) {
    g.rank++;
    offer(g);
  }
}
function seek(g: Game, b: Rocket, dt: number) {
  if ((b.t -= dt) <= 0) {
    b.out = true;
    boom(g, b, 6, 'hit');
    return;
  }
  let best: Rock | Foe | null = null,
    m = 1e9;
  for (const o of [...g.foes, ...g.rocks]) {
    if (o.hp <= 0 || o.out || o.x < 0 || o.x > W || o.y < 0 || o.y > H) continue;
    const c = dist(o, b) + Math.abs(angD(Math.atan2(o.y - b.y, o.x - b.x) - b.a)) * 110 - (o.size ? 0 : 160);
    if (c < m) {
      m = c;
      best = o;
    }
  }
  if (best) b.a += clamp(angD(Math.atan2(best.y - b.y, best.x - b.x) - b.a), -4.2 * dt, 4.2 * dt);
  const v = Math.min(430, Math.hypot(b.vx, b.vy) + 260 * dt);
  b.vx = Math.cos(b.a) * v;
  b.vy = Math.sin(b.a) * v;
}
export const GAP = 1.05; // half the opening in the warden's shield
function foeMove(g: Game, h: Foe, dt: number) {
  const p = g.ship,
    to = Math.atan2(p.y - h.y, p.x - h.x),
    up = p.dead <= 0;
  h.t += dt;
  h.cool -= dt * mode(g, 'fire');
  h.flash -= dt;
  const ox = h.x,
    oy = h.y;
  if (h.kind === 'hunter') {
    h.x += Math.cos(h.t * 0.5 + h.i * 2) * 95 * dt;
    h.y += Math.sin(h.t * 1.1 + h.i) * 70 * dt;
    h.x = clamp(h.x, 40, W - 40);
    h.y = clamp(h.y, 40, H - 40);
    if (h.cool <= 0 && up) {
      h.cool = 1.7;
      foeShot(g, h, to + (g.rnd() - 0.5) * 0.3, 270);
    }
  } else if (h.kind === 'rammer') {
    if (h.dash && h.dash > 0) {
      h.dash -= dt;
      h.x += Math.cos(h.a) * 430 * dt;
      h.y += Math.sin(h.a) * 430 * dt;
      if (h.dash <= 0) h.cool = 2.4 + g.rnd();
    } else {
      h.a += clamp(angD(to - h.a), -4 * dt, 4 * dt);
      if (h.cool > 0.7) {
        h.x += Math.cos(h.a) * 45 * dt;
        h.y += Math.sin(h.a) * 45 * dt;
      }
      if (h.cool <= 0 && up) h.dash = 1;
    }
    h.x = clamp(h.x, 30, W - 30);
    h.y = clamp(h.y, 30, H - 30);
  } else if (h.kind === 'bomber') {
    h.x += (h.i % 2 ? -1 : 1) * Math.cos(h.t * 0.32) * 130 * dt;
    h.y += Math.sin(h.t * 0.7 + h.i * 2) * 55 * dt;
    h.x = clamp(h.x, 40, W - 40);
    h.y = clamp(h.y, 40, H - 40);
    if (h.cool <= 0 && up) {
      h.cool = 2.6;
      g.enemyShots.push({
        x: h.x,
        y: h.y,
        vx: (g.rnd() - 0.5) * 60,
        vy: (g.rnd() - 0.5) * 60,
        r: 11,
        t: 8,
        mine: true,
      });
    }
  } else if (h.kind === 'sniper') {
    // locks a line, then fires along it
    if (h.cool > 0.8) {
      h.a = to;
      h.y += Math.sin(h.t * 0.6 + h.i) * 60 * dt;
      h.x += ((h.i % 2 ? W - 70 : 70) - h.x) * dt;
      h.y = clamp(h.y, 40, H - 40);
    }
    if (h.cool <= 0) {
      h.cool = 2.8;
      if (up) foeShot(g, h, h.a, 620);
    }
  } else {
    const angry = h.hp < h.max / 2;
    h.a += dt * (angry ? 0.9 : 0.5) * (h.kind === 'carrier' ? 0 : 1);
    if (h.kind === 'twin') {
      const s = h.i ? -1 : 1;
      h.x = W / 2 + s * Math.cos(h.t * 0.5) * 380;
      h.y = H * 0.35 + s * Math.sin(h.t) * 120;
    } else {
      h.x = W / 2 + Math.sin(h.t * 0.4) * (h.kind === 'eater' ? 400 : h.kind === 'warden' ? 240 : 330);
      h.y = H * 0.3 + Math.sin(h.t * 0.7) * 80;
    }
    if (h.cool <= 0 && up) {
      h.cool = angry ? 1.3 : 2;
      if (h.kind === 'core') for (let i = 0; i < 8; i++) foeShot(g, h, h.a + (i / 8) * TAU, 175);
      if (h.kind === 'warden') for (const k of [-0.5, 0, 0.5]) foeShot(g, h, h.a + k, 210);
      if (h.kind === 'carrier') {
        h.n = (h.n || 0) + 1;
        for (const k of [-0.2, 0.2]) foeShot(g, h, to + k, 240);
        if (h.n % 3 === 1 && g.foes.length < 4) {
          foe(g, 'rammer', g.foes.length, 4 * (1 + g.depth * 0.12), 16);
          const f = g.foes[g.foes.length - 1];
          f.x = h.x;
          f.y = h.y + 40;
        }
      }
      if (h.kind === 'twin') for (const k of [-0.25, 0, 0.25]) foeShot(g, h, to + k, 230);
      if (h.kind === 'eater') {
        h.n = (h.n || 0) + 1;
        if (h.n % 2) for (let i = 0; i < 12; i++) foeShot(g, h, h.a + (i / 12) * TAU, 165);
        else for (const k of [-0.3, -0.1, 0.1, 0.3]) foeShot(g, h, to + k, 260);
        if (h.n % 3 === 0 && g.rocks.length < 6) addRock(g, h.x, h.y, 2, 120, to);
      }
    }
  }
  h.vx = (h.x - ox) / dt;
  h.vy = (h.y - oy) / dt;
}
// upgrades: one of three with every level up
function offer(g: Game) {
  const pool = (Object.keys(UPGRADES) as UpgradeKey[]).filter((k) => tier(g, k) < UPGRADES[k].max),
    out: UpgradeKey[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(g.rnd() * pool.length), 1)[0]);
  g.choice = out.length ? out : null;
}
export function reroll(g: Game) {
  if (!g.choice || g.rerolls < 1) return false;
  g.rerolls--;
  offer(g);
  return true;
}
export function pick(g: Game, i: number) {
  const k = g.choice && g.choice[i];
  if (!k) return;
  g.up[k] = tier(g, k) + 1;
  if (k === 'life') g.lives++;
  if (k === 'bubble') g.shield++;
  g.stats = stats(g);
  g.choice = null;
  g.ship.safe = Math.max(g.ship.safe, 1); // a second to find your way back in
}

// story mode: scrap for a mission. A lost one still pays for what was shot.
export function scrap(g: Game, again: boolean) {
  return (
    Math.round(((g.score / 40 + (g.win ? 40 + g.n * 7 : 0)) * (again ? 0.5 : 1) * MODES[g.hard].pay) / 5) * 5
  );
}
