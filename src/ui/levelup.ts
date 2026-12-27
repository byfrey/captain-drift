// The panel with three upgrades after a level up.
import { UPGRADES, pick, reroll } from '../engine';
import { app } from './app';
import { $, hit, unfocus } from './dom';

export const pips = (n: number, max: number) =>
  `<span class="pips" aria-label="Tier ${n} of ${max}">${'●'.repeat(n)}${'○'.repeat(max - n)}</span>`;

export function choose() {
  const { g } = app.views[0];
  app.mouse = false;
  $('up').textContent = `Level ${g.rank}`;
  $('cards').innerHTML = (g.choice ?? [])
    .map((k, i) => {
      const n = (g.up[k] ?? 0) + 1,
        u = UPGRADES[k];
      return `<button data-i="${i}"><b>${u.name}</b>${pips(n, u.max)}<span>${u.text(n)}</span></button>`;
    })
    .join('');
  $('re').textContent = `Reroll (${g.rerolls} left)`;
  $<HTMLButtonElement>('re').disabled = !g.rerolls;
  $('pick').hidden = false;
}

export function take(i: number) {
  const { g } = app.views[0];
  if ($('pick').hidden || !g.choice?.[i]) return;
  $('pick').hidden = true;
  pick(g, i);
  unfocus();
}

$('cards').onclick = (e) => {
  const b = hit(e);
  if (b) take(Number(b.dataset.i));
};
$('re').onclick = () => {
  if (reroll(app.views[0].g)) choose();
};
