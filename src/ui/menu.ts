// Start page, screensaver, difficulty and the quick game.
import { LEVELS, MODES, TYPES } from '../engine';
import type { CaptainType, Game } from '../engine';
import { HARD, app, demo, difficulty, make, open, seed, setDifficulty, start, unlock, view } from './app';
import { shipBars } from './bars';
import { captain } from './captain';
import { $, all, hit } from './dom';
import { story } from './story';

export function menu(title = 'Captain Drift', text = 'Fly, shoot, get better.') {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  app.views = [demo()];
  open('menu', 'idle');
  $('t').textContent = title;
  $('s').textContent = text;
  const { next } = story();
  $('sinfo').textContent = next
    ? `Continue with mission ${Math.min(next + 1, LEVELS.length)} of ${LEVELS.length}. Upgrades you buy stay.`
    : `${LEVELS.length} missions, 5 bosses. Gets much harder, but upgrades you buy stay.`;
  $('quick').focus();
}
for (const b of all('[data-menu]')) b.onclick = () => menu();

$('relax').onclick = () => {
  start('relax', [demo()]);
  app.relaxAt = performance.now();
  document.documentElement.requestFullscreen?.().catch(() => {});
};

// ---- difficulty
const selects = all<HTMLSelectElement>('[data-hard]');
function showDifficulty() {
  for (const e of selects) {
    e.value = String(difficulty.value);
    e.options[2].disabled = !difficulty.unlocked;
    e.options[2].textContent = MODES[2].name + (difficulty.unlocked ? '' : ' (locked)');
  }
  $('lock').hidden = difficulty.unlocked;
  $('lock').textContent =
    'Nightmare is locked. Finish the game once on Hard to unlock it: Quick game or the last story mission.';
  for (const e of all('[data-hint]')) e.textContent = MODES[difficulty.value].hint;
}
for (const e of selects) {
  e.innerHTML = MODES.map((m, i) => `<option value="${i}">${m.name}</option>`).join('');
  e.onchange = () => {
    setDifficulty(Number(e.value));
    showDifficulty();
  };
}
showDifficulty();
/** Call after the last level was won. Returns what to tell the player. */
export function wonGame(g: Game) {
  if (g.hard !== HARD || difficulty.unlocked) return '';
  unlock();
  showDifficulty();
  return ' Nightmare is unlocked!';
}

export const result = (g: Game) =>
  `${g.win ? `finished all ${g.route.length} stages` : `reached stage ${g.level + 1} and level ${g.rank}`} with ${g.score} points${g.hard ? ` on ${MODES[g.hard].name}` : ''}.`;

// ---- quick game
$('ships').innerHTML = (Object.keys(TYPES) as CaptainType[])
  .map((k) => `<button data-t="${k}"><b>${TYPES[k].name}</b>${shipBars(k)}</button>`)
  .join('');
$('ships').onclick = (e) => {
  const b = hit(e);
  if (!b) return;
  const name = $<HTMLInputElement>('qname').value.trim() || 'Nova';
  const ended = (g: Game) =>
    menu(g.win ? 'You made it' : 'Game over', `${name} ${result(g)}${g.win ? wonGame(g) : ''}`);
  start('play', [
    view(make(seed(), 0, { type: b.dataset.t as CaptainType }), null, { ended, left: () => menu() }),
  ]);
};
$('quick').onclick = () => {
  open('setup');
  const c = captain();
  if (c && c.flight > 1) $<HTMLInputElement>('qname').value = c.name;
};
