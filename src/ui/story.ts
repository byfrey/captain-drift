// Story: 25 missions, scrap and upgrades that stay.
import { LEVELS, UPGRADES, price, scrap } from '../engine';
import type { Game, Tiers, UpgradeKey } from '../engine';
import { make, open, seed, start, view } from './app';
import { captain } from './captain';
import { $, hit, load, store } from './dom';
import { pips } from './levelup';
import { wonGame } from './menu';

interface Story {
  /** first mission that is not done yet */
  next: number;
  scrap: number;
  up: Tiers;
}
const fresh = (): Story => ({ next: 0, scrap: 0, up: {} });
let saved: Story | undefined;
export const story = () => (saved ??= { ...fresh(), ...load<Story>('story') });
const save = () => store('story', story());

const missions = $<HTMLSelectElement>('mission');
const hint = () => ($('mhint').textContent = LEVELS[Number(missions.value)].hint);
missions.onchange = hint;

function hangar(say?: string) {
  const { next } = story();
  open('hangar');
  $('hsay').textContent =
    say ??
    (next >= LEVELS.length
      ? 'Story finished. You can replay every mission.'
      : 'Buy upgrades, then fly. Older missions pay half.');
  missions.innerHTML = LEVELS.slice(0, next + 1)
    .map((l, i) => `<option value="${i}">${i + 1} · ${l.name}${l.boss ? ' (boss)' : ''}</option>`)
    .reverse()
    .join('');
  hint();
  shop();
}
$('story').onclick = () => hangar();

function shop() {
  const s = story();
  $('scrap').textContent = `${s.scrap} scrap`;
  $('shop').innerHTML = (Object.keys(UPGRADES) as UpgradeKey[])
    .map((k) => {
      const u = UPGRADES[k],
        n = s.up[k] ?? 0,
        full = n >= u.max,
        ok = !full && price(k, n) <= s.scrap;
      return `<button data-k="${k}" ${ok ? '' : 'class="no" disabled'}><b>${u.name}</b>${pips(n, u.max)}<span>${u.text(full ? n : n + 1)}</span><em>${full ? 'Complete' : `${price(k, n)} scrap`}</em></button>`;
    })
    .join('');
}
$('shop').onclick = (e) => {
  const b = hit(e);
  if (!b || b.disabled) return;
  const s = story(),
    k = b.dataset.k as UpgradeKey,
    n = s.up[k] ?? 0;
  s.scrap -= price(k, n);
  s.up[k] = n + 1;
  save();
  $('hsay').textContent = `${UPGRADES[k].name} is now tier ${n + 1}.`;
  shop();
};

$('go').onclick = () => {
  const mission = Number(missions.value);
  start('play', [
    view(make(seed(), 0, { mission, up: story().up }), null, {
      color: captain()?.colour ?? '#f4f6ff',
      ended: (g) => settle(g, mission),
      left: () => hangar('Mission left. No scrap this time.'),
    }),
  ]);
};
function settle(g: Game, mission: number) {
  const s = story(),
    again = mission < s.next,
    pay = scrap(g, again);
  s.scrap += pay;
  if (g.win && !again) s.next++;
  save();
  if (!g.win) return hangar(`Not this time. You still bring home ${pay} scrap.`);
  const last = mission === LEVELS.length - 1,
    unlocked = last ? wonGame(g) : '';
  if (last && !again) return hangar(`Star Eater is gone. You finished the story! +${pay} scrap.${unlocked}`);
  hangar(`Mission done, +${pay} scrap.${again ? '' : ` Mission ${s.next + 1} is open.`}${unlocked}`);
}

$('wipe').onclick = () => {
  if (!confirm('Delete your story progress and all upgrades?')) return;
  saved = fresh();
  save();
  hangar('A new story.');
};
