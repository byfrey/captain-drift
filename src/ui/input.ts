// Keyboard, mouse and the buttons in the top right corner.
import { BRAIN } from '../engine';
import { app, playing } from './app';
import { call } from './captain';
import { $ } from './dom';
import { canvas } from './draw';
import { take } from './levelup';
import { menu } from './menu';

const KEYS: Record<string, string> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'fire',
};
const digit = (code: string) => (/^Digit[1-9]$/.test(code) ? Number(code[5]) - 1 : -1);
const flying = () => app.mode !== 'idle' && app.mode !== 'pause';
/** The click that started the screensaver must not end it. */
const wake = () => app.mode === 'relax' && performance.now() - app.relaxAt > 600;

addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  if (wake()) return menu();
  if (!$('pick').hidden) {
    if (e.code === 'KeyR') $('re').click();
    else if (digit(e.code) >= 0) take(digit(e.code));
    return;
  }
  if (e.code === 'Escape' && flying()) return $('back').click();
  if (e.code === 'KeyP' && flying()) {
    app.paused = !app.paused;
    app.keys = {};
    return;
  }
  if (digit(e.code) >= 0) call(BRAIN[digit(e.code)]);
  const k = KEYS[e.code];
  if (k && playing()) {
    app.keys[k] = true;
    e.preventDefault();
  }
});
addEventListener('keyup', (e) => {
  if (KEYS[e.code]) app.keys[KEYS[e.code]] = false;
});
addEventListener('blur', () => {
  app.keys = {};
  app.mouse = false;
});
canvas.addEventListener('pointerdown', () => {
  if (playing()) app.mouse = true;
  else if (wake()) menu();
});
addEventListener('pointerup', () => {
  app.mouse = false;
});

$('back').onclick = () => (app.views[0].left ?? menu)();
$('see').onclick = () => {
  app.see = !app.see;
  $('see').setAttribute('aria-pressed', String(app.see));
  $('see').blur();
};
$('speed').onclick = () => {
  app.speed = app.speed === 4 ? 1 : app.speed * 2;
  $('speed').textContent = `Speed ${app.speed}×`;
  $('speed').blur();
};
