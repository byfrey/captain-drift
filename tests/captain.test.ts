import { describe, expect, test } from 'vitest';
import { BRAIN, EXPERT, START, create, flight, imitate, pilot, step, tip, watch } from '../src/engine';
import type { Brain, Note } from '../src/engine';

/** Average of several training flights. */
function average(b: Brain) {
  const flights = Array.from({ length: 10 }, (_, i) => flight(b, (i + 1) * 31, 60, 3));
  const mean = (k: 'lost' | 'aimed') => flights.reduce((sum, f) => sum + f[k], 0) / flights.length;
  return { lost: mean('lost'), aimed: mean('aimed') };
}
const taught = (b: Brain, k: (typeof BRAIN)[number], times: number) => {
  for (let i = 0; i < times; i++) b = tip(b, k, true);
  return b;
};

describe('tips', () => {
  test('one tip changes that skill the most and keeps every value between 0 and 1', () => {
    for (const k of BRAIN)
      for (const more of [true, false]) {
        const b = tip(START.daredevil, k, more);
        for (const q of BRAIN) expect(b[q]).toBeGreaterThanOrEqual(0);
        for (const q of BRAIN) expect(b[q]).toBeLessThanOrEqual(1);
        if (more) expect(b[k]).toBeGreaterThan(START.daredevil[k]);
        else expect(b[k]).toBeLessThanOrEqual(START.daredevil[k]);
      }
  });
  test('"Dodge more" really saves lives', () => {
    expect(average(taught(START.rookie, 'dodge', 3)).lost).toBeLessThan(average(START.rookie).lost / 2);
  });
  test('"Aim better" really hits more', () => {
    expect(average(taught(START.rookie, 'aim', 3)).aimed).toBeGreaterThan(average(START.rookie).aimed + 0.05);
  });
});

test('the pilot only uses what a player has: steer, gas and fire', () => {
  const g = create(3, 3);
  for (let i = 0; i < 300; i++) {
    const o = pilot(g, EXPERT);
    expect(Math.abs(o.steer ?? 0)).toBeLessThanOrEqual(1);
    expect([-1, 0, 1]).toContain(o.gas);
    step(g, o, 1 / 30);
  }
});

test('he copies a careful player: more dodging than before', () => {
  const g = create(9, 3),
    notes: Note[] = [];
  for (let i = 0; i < 1200 && !g.over; i++) {
    g.choice = null;
    const o = pilot(g, EXPERT),
      input = { ...o, steer: Math.sign(o.steer ?? 0) };
    const note = i % 8 ? null : watch(g, input);
    if (note && note.i >= 0) notes.push(note);
    step(g, input, 1 / 30);
  }
  expect(notes.length).toBeGreaterThan(20);
  expect(imitate(START.rookie, notes, 0.5).dodge).toBeGreaterThan(START.rookie.dodge);
});
