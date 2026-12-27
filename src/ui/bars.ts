// Bars that show what a ship or a captain can do.
import { BRAIN, create } from '../engine';
import type { Brain, CaptainType } from '../engine';
import { SKILLS } from './skills';

const line = (name: string, width: number, value: string | number, css = '') =>
  `<span class="st ${css}">${name}<i><u style="width:${Math.min(100, width)}%"></u></i><em>${value}</em></span>`;
export const brainBars = (b: Brain) =>
  BRAIN.map((k) => line(SKILLS[k].name, b[k] * 100, Math.round(b[k] * 100), 'mind')).join('');
export function shipBars(type: CaptainType) {
  const g = create(1, 0, { type }),
    s = g.stats,
    normal = create(1).stats,
    damage = s.dmg / normal.dmg,
    rate = normal.cool / s.cool,
    armour = 1 - s.armor,
    pct = (v: number) => `${Math.round(v * 100)}%`;
  return [
    line('Damage', (damage - 0.5) * 110, pct(damage)),
    line('Fire rate', (rate - 0.5) * 110, pct(rate)),
    line('Armour', armour * 800, pct(armour)),
    line('Shield', g.shield * 70, g.shield),
    line('Lives', (g.lives / 7) * 100, g.lives),
    line('Rerolls', (g.rerolls / 2.5) * 100, g.rerolls),
  ].join('');
}
