// Train your captain: he flies a short course, you tell him what to do better.
// Three tips per flight, during the flight or after it. The course stays the same, so flights can be compared.
import { BRAIN, START, TYPES, clamp, imitate, tip, vary } from '../engine';
import type { Brain, CaptainType, Game, Skill } from '../engine';
import { app, make, open, seed, start, view } from './app';
import { brainBars } from './bars';
import { $, all, hit, load, store, unfocus } from './dom';
import { menu, result } from './menu';
import { SKILLS } from './skills';

interface Captain {
  name: string;
  colour: string;
  char: CaptainType;
  /** number of the next training flight */
  flight: number;
  /** tips left for this flight */
  tips: number;
  course: number;
  brain: Brain;
  log: { flight: number; text: string; tips: boolean }[];
  scores: number[];
  last: { score: number; hard: number; seen: string[] } | null;
}
const TIPS = 3,
  SECONDS = 60,
  WATCHING = 40,
  STAGE = 3;

let me: Captain | null = load<Captain>('captain');
if (!me?.brain || !me.scores || !START[me.char]) me = null;
export const captain = () => me;
/** Only call where a captain exists: on his page and in his flights. */
const c = () => me as Captain;
const save = () => store('captain', me);
let chosen: Skill = 'dodge';

// ---- choosing one
$('types').innerHTML = (Object.keys(START) as CaptainType[])
  .map((k) => `<button data-t="${k}"><b>${TYPES[k].name}</b>${brainBars(START[k])}</button>`)
  .join('');
$('types').onclick = (e) => {
  const b = hit(e);
  if (!b) return;
  const char = b.dataset.t as CaptainType;
  me = {
    name: me?.name ?? 'Nova',
    colour: me?.colour ?? '#7dffb2',
    char,
    flight: 1,
    tips: 0,
    course: seed() % 1e6,
    brain: { ...START[char] },
    log: [],
    scores: [],
    last: null,
  };
  save();
  hub();
};
$('cap').onclick = () => (me ? hub() : open('crew'));
$('fresh').onclick = () => open('crew');
$('quit').onclick = () => menu();

// ---- his page
function hub(say?: string) {
  open('hub');
  $<HTMLInputElement>('name').value = c().name;
  $<HTMLSelectElement>('colour').value = c().colour;
  show();
  $('say').textContent =
    say ??
    (!c().last
      ? `Let ${c().name} fly for a minute. Tell him what to do better while you watch.`
      : c().tips
        ? 'What should he do better?'
        : 'Let him fly again, on the same course.');
}
const left = () => `${c().tips} tip${c().tips > 1 ? 's' : ''} left`;

function show() {
  const m = c();
  $('hn').textContent = `Captain ${m.name}`;
  $('lvl').textContent = m.scores.length
    ? `After ${m.flight - 1} training flight${m.flight > 2 ? 's' : ''}`
    : 'First flight';
  $('left').textContent = m.tips ? left() : '';
  const box = $('skill');
  for (const k of BRAIN) {
    let b = box.querySelector<HTMLButtonElement>(`[data-k=${k}]`);
    if (!b) {
      b = document.createElement('button');
      b.dataset.k = k;
      box.append(b);
    }
    const from = START[m.char][k] * 100,
      now = m.brain[k] * 100,
      diff = Math.round(now - from);
    b.setAttribute('aria-pressed', String(chosen === k));
    b.innerHTML = `<span>${SKILLS[k].name}</span><i><b class="s" style="width:${Math.min(from, now)}%"></b><b class="${diff < 0 ? 'd' : 'u'}" style="left:${Math.min(from, now)}%;width:${Math.abs(now - from)}%"></b></i><em class="${diff > 0 ? '' : 'm'}">${signed(diff)}</em>`;
  }
  const q = SKILLS[chosen];
  $('info').innerHTML = `<b>${q.name}</b><br>More: ${q.good}<br>But: ${q.bad}`;
  for (const b of all<HTMLButtonElement>('[data-more]')) b.disabled = !m.tips;
  $('seen').innerHTML = (m.last?.seen ?? []).map((t) => `<li>${t}</li>`).join('');
  $('seen').hidden = !m.last;
  $('log').innerHTML = m.log.map((l) => `<li><b>Flight ${l.flight}</b> ${l.text}</li>`).join('');
  $('chart').hidden = !m.scores.length;
  if (m.scores.length) chart(m.scores);
}
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '');

function chart(scores: number[]) {
  const canvas = $<HTMLCanvasElement>('chart'),
    q = canvas.getContext('2d')!,
    d = Math.min(devicePixelRatio || 1, 2),
    w = canvas.clientWidth || 400,
    h = 96;
  canvas.width = w * d;
  canvas.height = h * d;
  q.scale(d, d);
  q.font = '500 12px Inter,system-ui,sans-serif';
  q.fillStyle = '#b9c2ea';
  q.fillText('Flight score: points minus 300 for every lost life', 2, 12);
  q.textAlign = 'center';
  q.font = '600 11px Inter,system-ui,sans-serif';
  const top = Math.max(1, ...scores),
    bw = Math.min(46, (w - 4) / scores.length);
  scores.forEach((v, i) => {
    const b = (v / top) * 56,
      newest = i === scores.length - 1;
    q.fillStyle = newest ? '#7dffb2' : '#4a5cff';
    q.fillRect(i * bw + 2, 94 - b, bw - 4, b);
    if (bw <= 30 && !newest) return;
    q.fillStyle = '#eef1ff';
    q.fillText(String(v), i * bw + bw / 2, 90 - b);
  });
}

$('name').oninput = () => {
  c().name = $<HTMLInputElement>('name').value.trim() || 'Nova';
  $('hn').textContent = `Captain ${c().name}`;
  save();
};
$('colour').onchange = () => {
  c().colour = $<HTMLSelectElement>('colour').value;
  save();
};
$('skill').onclick = (e) => {
  const b = hit(e);
  if (!b) return;
  chosen = b.dataset.k as Skill;
  show();
};

// ---- tips
function note(text: string, tips: boolean) {
  const m = c(),
    newest = m.log[0];
  if (tips && newest?.tips && newest.flight === m.flight) newest.text += `, ${text}`;
  else m.log = [{ flight: m.flight, text, tips }, ...m.log].slice(0, 4);
}
function advise(k: Skill, more: boolean) {
  const m = c();
  if (!m.tips) return false;
  m.brain = tip(m.brain, k, more);
  m.tips--;
  note(more ? SKILLS[k].tip : `${SKILLS[k].name} less`, true);
  save();
  return true;
}
for (const b of all('[data-more]'))
  b.onclick = () => {
    const more = b.dataset.more === '1';
    if (!advise(chosen, more)) return;
    show();
    $('say').textContent =
      `${c().name}: “${SKILLS[chosen][more ? 'yes' : 'less']}”${c().tips ? '' : ' Now let him fly again.'}`;
  };

function tipButtons() {
  $('tips').innerHTML = BRAIN.map(
    (k, i) => `<button data-k="${k}" ${c().tips ? '' : 'disabled'}>${i + 1} ${SKILLS[k].tip}</button>`,
  ).join('');
}
/** A tip during the flight. He follows it at once. */
export function call(k: Skill | undefined) {
  if (!k || $('coach').hidden || !advise(k, true)) return;
  app.views[0].brain = c().brain;
  $('heard').textContent =
    `${c().name}: “${SKILLS[k].yes}” ${c().tips ? left() : 'That is enough for one flight.'}`;
  tipButtons();
}
$('tips').onclick = (e) => {
  call(hit(e)?.dataset.k as Skill | undefined);
  unfocus();
};

// ---- flights
const countdown = (label: string, limit: number) => (g: Game) =>
  `${label}: ${Math.max(0, Math.ceil(limit - g.time))} s`;

$('fly').onclick = () => {
  const m = c();
  m.tips = TIPS;
  save();
  start('fly', [
    view(make(m.course, STAGE, { type: m.char }), m.brain, {
      color: m.colour,
      limit: SECONDS,
      caption: countdown('Training flight', SECONDS),
      ended: landed,
      left: () => hub(),
    }),
  ]);
  $('coach').hidden = false;
  $('heard').textContent = `Watch ${m.name} and tell him what to do better.`;
  tipButtons();
};
$('full').onclick = () =>
  start('fly', [
    view(make(seed(), 0, { type: c().char }), c().brain, {
      color: c().colour,
      ended: (g) => hub(`${c().name} ${result(g)}`),
      left: () => hub(),
    }),
  ]);

function landed(g: Game) {
  const m = c(),
    before = m.last,
    score = Math.max(0, g.score - 300 * g.lost),
    causes = [
      [g.hurt.rock, 'rocks'],
      [g.hurt.shot, 'shots'],
      [g.hurt.enemy, 'enemies'],
      [g.hurt.hole, 'the black hole'],
    ]
      .filter(([n]) => n)
      .map(([n, by]) => `${n}× by ${by}`)
      .join(', ');
  m.last = {
    score,
    hard: g.hard,
    seen: [
      `${g.score} points, ${g.lost} ${g.lost === 1 ? 'life' : 'lives'} lost${g.over ? `, down after ${Math.round(g.time)} seconds` : ''}`,
      causes ? `Hit ${causes}` : 'Not hit once',
      `${g.shotsFired ? Math.round((g.shotsHit / g.shotsFired) * 100) : 0}% of ${g.shotsFired} shots on target`,
      g.dropped ? `${g.got} of ${g.dropped} repairs picked up` : 'No repairs came by',
    ],
  };
  m.flight++;
  m.scores = [...m.scores, score].slice(-14);
  save();
  let change = '';
  if (before && before.hard === g.hard) {
    const d = score - before.score;
    change =
      d > 0
        ? `, ${d} more than last time`
        : d < 0
          ? `, ${-d} fewer than last time`
          : ', the same as last time';
  }
  hub(`Flight score ${score}${change}.${m.tips ? ' What should he do better?' : ''}`);
}

// ---- other ways to teach him
function learned(brain: Brain, how: string) {
  const m = c(),
    changes = BRAIN.map((k) => ({ k, d: Math.round((brain[k] - m.brain[k]) * 100) }))
      .filter((q) => Math.abs(q.d) > 3)
      .sort((p, q) => Math.abs(q.d) - Math.abs(p.d))
      .slice(0, 2)
      .map((q) => `${SKILLS[q.k].name} ${signed(q.d)}`);
  m.brain = brain;
  note(`${how}: ${changes.join(', ') || 'small changes'}`, false);
  save();
  hub(`${m.name} learned something. Let him fly to see it.`);
}

// Better or worse: two opposite variations of him on the same course.
let pair: [Brain, Brain];
$('ab').onclick = () => {
  const s = seed(),
    one = vary(c().brain, 0.6, Math.random),
    other = { ...one };
  for (const k of BRAIN) other[k] = clamp(2 * c().brain[k] - one[k] + 0.04, 0, 1);
  pair = [one, other];
  start(
    'ab',
    pair.map((b) => view(make(s, STAGE), b, { color: c().colour, limit: 16, left: () => hub() })),
  );
};
for (const b of all('[data-ab]'))
  b.onclick = () => {
    const better = pair[Number(b.dataset.ab)];
    if (!better) return hub('No difference, so he stays as he is.');
    const brain = { ...c().brain };
    for (const k of BRAIN) brain[k] += (better[k] - brain[k]) * 0.8;
    learned(brain, 'Your choice');
  };

// Show him: the player flies, he copies.
$('show').onclick = () => {
  app.notes = [];
  start('show', [
    view(make(seed(), STAGE), null, {
      color: c().colour,
      limit: WATCHING,
      caption: countdown(`${c().name} is watching`, WATCHING),
      ended: (g) =>
        app.notes.length < 20
          ? hub('That flight was too short to learn from. Try again.')
          : learned(
              imitate(c().brain, app.notes, g.shotsFired > 8 ? g.shotsHit / g.shotsFired : null),
              'You showed him',
            ),
      left: () => hub(),
    }),
  ]);
};
