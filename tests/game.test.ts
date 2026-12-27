import { describe, expect, test } from 'vitest';
import {
  EXPERT,
  LEVELS,
  MODES,
  TYPES,
  UPGRADES,
  create,
  need,
  pick,
  pilot,
  price,
  reroll,
  scrap,
  step,
} from '../src/engine';
import type { Game, Input, UpgradeKey } from '../src/engine';

const DT = 1 / 60;
/** Only the ship: no rocks, no enemies, but the stage does not end. */
function empty(options = {}): Game {
  const g = create(1, 0, options);
  Object.assign(g, { rocks: [], foes: [], items: [], queue: [1], next: 1e9 });
  return g;
}
function hold(g: Game, input: Input, seconds: number) {
  // keep rocks away: without any, the next one would hurry
  for (let t = 0; t < seconds; t += DT) {
    g.next = 1e9;
    step(g, input, DT);
    g.rocks = [];
    g.queue = [1];
  }
}

describe('steering', () => {
  test('the nose turns the same way forward and in reverse', () => {
    for (const gas of [1, 0, -1]) {
      const g = empty(),
        before = g.ship.a;
      hold(g, { steer: 1, gas }, 0.5);
      expect(g.ship.a).toBeGreaterThan(before);
    }
  });
  test('the ship flies where the nose points', () => {
    const g = empty();
    g.ship.y = 360;
    hold(g, { steer: 1, gas: 1 }, 0.5);
    hold(g, { gas: 1 }, 0.3);
    const { vx, vy, a } = g.ship;
    expect(Math.cos(Math.atan2(vy, vx) - a)).toBeGreaterThan(0.98);
  });
  test('it stays inside the field', () => {
    const g = empty();
    hold(g, { gas: 1 }, 5);
    expect(g.ship.y).toBeGreaterThanOrEqual(18);
  });
  test('shots leave straight ahead', () => {
    const g = empty();
    step(g, { fire: true }, DT);
    expect(g.shots).toHaveLength(1);
    expect(Math.atan2(g.shots[0].vy, g.shots[0].vx)).toBeCloseTo(g.ship.a);
  });
});

describe('upgrades', () => {
  test('points fill the bar and a full bar offers three upgrades', () => {
    const g = empty();
    g.score = need(1);
    step(g, {}, DT);
    expect(g.rank).toBe(2);
    expect(new Set(g.choice).size).toBe(3);
  });
  test('the game waits for the choice, a reroll costs one', () => {
    const g = empty();
    g.score = need(1);
    step(g, {}, DT);
    const time = g.time;
    step(g, {}, DT);
    expect(g.time).toBe(time);
    expect(reroll(g)).toBe(true);
    expect(reroll(g)).toBe(false);
    const k = g.choice![0];
    pick(g, 0);
    expect(g.up[k]).toBe(1);
    expect(g.choice).toBeNull();
  });
  test('every tier has a text and costs more than the one before', () => {
    for (const k of Object.keys(UPGRADES) as UpgradeKey[])
      for (let t = 0; t < UPGRADES[k].max; t++) {
        expect(UPGRADES[k].text(t + 1)).not.toMatch(/undefined|NaN/);
        expect(price(k, t + 1)).toBeGreaterThan(price(k, t));
      }
  });
  test('homing missiles hit what the nose does not point at', () => {
    const g = empty({ up: { homing: 4 } });
    g.foes = [
      {
        kind: 'sniper',
        boss: false,
        i: 0,
        hp: 5,
        max: 5,
        r: 15,
        x: 300,
        y: 200,
        vx: 0,
        vy: 0,
        a: 0,
        t: 0,
        cool: 99,
        flash: 0,
      },
    ];
    for (let t = 0; t < 4 && g.foes.length; t += DT) step(g, { fire: true }, DT);
    expect(g.foes).toHaveLength(0);
  });
});

describe('modes', () => {
  test('quick game has 15 stages and three bosses', () => {
    const bosses = create(5).route.filter((n) => LEVELS[n].boss);
    expect(create(5).route).toHaveLength(15);
    expect(bosses).toHaveLength(3);
  });
  test('a story mission starts with the upgrades that were bought', () => {
    const g = create(1, 0, { mission: 7, up: { life: 2, bubble: 1 } });
    expect([g.L.name, g.lives, g.shield]).toEqual(['Heavy', 6, 1]);
  });
  test('a mission that is flown again pays half', () => {
    const g = create(1, 0, { mission: 2 });
    Object.assign(g, { score: 4000, win: true });
    expect(scrap(g, true)).toBeCloseTo(scrap(g, false) / 2, -1);
  });
  test('every difficulty is harder and pays more than the one before', () => {
    for (let i = 1; i < MODES.length; i++) {
      for (const k of ['rocks', 'speed', 'hp', 'dmg', 'fire', 'shot', 'pay'] as const)
        expect(MODES[i][k]).toBeGreaterThan(MODES[i - 1][k]);
      expect(MODES[i].drops).toBeLessThan(MODES[i - 1].drops);
    }
  });
  test('every captain type can start', () => {
    for (const type of Object.keys(TYPES) as (keyof typeof TYPES)[])
      expect(create(1, 0, { type }).lives).toBeGreaterThan(0);
  });
  test('the same seed gives the same flight', () => {
    const fly = () => {
      const g = create(42, 3, { hard: 1 });
      for (let i = 0; i < 900 && !g.over; i++) {
        if (g.choice) pick(g, 0);
        step(g, pilot(g, EXPERT), 1 / 30);
      }
      return [g.score, g.ship.x, g.ship.hull, g.lives];
    };
    expect(fly()).toEqual(fly());
  });
  test('every level can be flown without a broken number', () => {
    LEVELS.forEach((_, mission) => {
      const g = create(mission + 1, 0, { mission, hard: 2, up: { homing: 2, twin: 1 } });
      for (let i = 0; i < 450 && !g.over && !g.win; i++) step(g, i % 5 ? { fire: true } : pilot(g), 1 / 30);
      for (const o of [g.ship, ...g.rocks, ...g.foes, ...g.enemyShots])
        expect(Number.isFinite(o.x + o.y)).toBe(true);
    });
  });
});
