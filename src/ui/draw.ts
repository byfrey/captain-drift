// Draws the game on the canvas. Light always comes from the upper left.
import { GAP, H, MODES, TAU, UPGRADES, W, need, random } from '../engine';
import type { Foe, Game, Rock, Rocket, Ship, UpgradeKey } from '../engine';
import { app } from './app';
import type { View } from './app';
import { $ } from './dom';

export const canvas = $<HTMLCanvasElement>('c');
const ctx = canvas.getContext('2d')!,
  calmUi = matchMedia('(prefers-reduced-motion:reduce)').matches;
let px = 1;
function size() {
  const d = Math.min(devicePixelRatio || 1, 2),
    k = Math.min(innerWidth / W, innerHeight / H);
  px = k * d;
  canvas.width = W * px;
  canvas.height = H * px;
  canvas.style.width = W * k + 'px';
  canvas.style.height = H * k + 'px';
}
addEventListener('resize', size);
size();
const HUES = [225, 265, 190, 335, 30];
const hue = (g: Game) => HUES[g.n % 5];
/** Every stage has its own colour. l: lightness, a: opacity */
export const colourOf = (g: Game, l: number, a = 1) => `hsla(${hue(g)},85%,${l}%,${a})`;
const rock = (g: Game, l: number, s = 46) => `hsl(${hue(g)},${s}%,${l}%)`;
const stars = Array.from({ length: 210 }, (_, i) => [(i * 733) % W, (i * 419 + i * i * 7) % H, i % 3]);

function ring(a: number, b: number, r: number) {
  ctx.beginPath();
  ctx.arc(a, b, Math.max(0, r), 0, TAU);
}
function glow(a: number, b: number, r: number, c: string, o = 1) {
  const q = ctx.createRadialGradient(a, b, 0, a, b, r);
  q.addColorStop(0, c);
  q.addColorStop(1, 'transparent');
  const m = ctx.globalCompositeOperation,
    k = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = k * o;
  ctx.fillStyle = q;
  ring(a, b, r);
  ctx.fill();
  ctx.globalCompositeOperation = m;
  ctx.globalAlpha = k;
}
function ball(a: number, b: number, r: number, hi: string, lo: string) {
  const q = ctx.createRadialGradient(a - r * 0.38, b - r * 0.45, r * 0.08, a, b, r * 1.15);
  q.addColorStop(0, hi);
  q.addColorStop(1, lo);
  return q;
}
function poly(p: number[][]) {
  ctx.beginPath();
  for (const q of p) ctx.lineTo(q[0], q[1]);
  ctx.closePath();
}
function bar(a: number, b: number, w: number, h: number, k: number, c: string) {
  ctx.fillStyle = 'rgba(0,0,0,.45)';
  ctx.fillRect(a - 1, b - 1, w + 2, h + 2);
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.fillRect(a, b, w, h);
  ctx.fillStyle = c;
  ctx.fillRect(a, b, w * Math.max(0, Math.min(1, k)), h);
}
const life = (k: number) => (k > 0.5 ? '#7dffb2' : k > 0.25 ? '#ffd166' : '#ff7b7b');
let sky: { n?: number; c?: HTMLCanvasElement } = {};
function backdrop(g: Game) {
  if (sky.n === g.n && sky.c) return sky.c;
  const c = sky.c || document.createElement('canvas');
  c.width = W;
  c.height = H;
  sky = { n: g.n, c };
  const q = c.getContext('2d')!,
    h = hue(g),
    rnd = random(g.n * 31 + 5);
  let f = q.createLinearGradient(0, 0, W, H);
  f.addColorStop(0, `hsl(${h},52%,11%)`);
  f.addColorStop(1, '#04060f');
  q.fillStyle = f;
  q.fillRect(0, 0, W, H);
  q.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const a = rnd() * W,
      b = rnd() * H,
      r = 130 + rnd() * 260;
    f = q.createRadialGradient(a, b, 0, a, b, r);
    f.addColorStop(0, `hsla(${h + (rnd() - 0.5) * 70},75%,42%,${0.05 + rnd() * 0.08})`);
    f.addColorStop(1, 'transparent');
    q.fillStyle = f;
    q.fillRect(a - r, b - r, r * 2, r * 2);
  }
  q.globalCompositeOperation = 'source-over';
  const r = 70 + rnd() * 150,
    a = rnd() < 0.5 ? rnd() * W * 0.25 : W * (0.75 + rnd() * 0.25),
    b = H * (0.55 + rnd() * 0.5);
  f = q.createRadialGradient(a - r * 0.5, b - r * 0.55, r * 0.1, a, b, r * 1.05);
  f.addColorStop(0, `hsl(${h + 25},48%,46%)`);
  f.addColorStop(0.55, `hsl(${h + 10},45%,20%)`);
  f.addColorStop(1, '#05070f');
  q.save();
  q.beginPath();
  q.arc(a, b, r, 0, TAU);
  q.fillStyle = f;
  q.fill();
  q.clip();
  q.globalAlpha = 0.13;
  for (let i = 0; i < 9; i++) {
    q.fillStyle = i % 2 ? '#000' : '#fff';
    q.beginPath();
    q.ellipse(a, b - r + i * r * 0.25, r * 1.1, r * (0.04 + rnd() * 0.07), -0.18, 0, TAU);
    q.fill();
  }
  q.restore();
  f = q.createRadialGradient(a, b, r * 0.96, a, b, r * 1.18);
  f.addColorStop(0, `hsla(${h + 20},90%,70%,.22)`);
  f.addColorStop(1, 'transparent');
  q.fillStyle = f;
  q.beginPath();
  q.arc(a, b, r * 1.18, 0, TAU);
  q.arc(a, b, r, 0, TAU, true);
  q.fill();
  f = q.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, W * 0.72);
  f.addColorStop(0, 'transparent');
  f.addColorStop(1, 'rgba(0,0,0,.5)');
  q.fillStyle = f;
  q.fillRect(0, 0, W, H);
  return c;
}
function drawRock(g: Game, r: Rock) {
  const n = r.shape.length,
    P = r.shape.map((k, i) => {
      const a = (i / n) * TAU + r.rot;
      return [Math.cos(a) * r.r * k, Math.sin(a) * r.r * k];
    });
  ctx.save();
  ctx.translate(r.x, r.y);
  poly(P);
  if (r.flash > 0) {
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = ball(0, 0, r.r, rock(g, 64), rock(g, 10));
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < (r.size > 1 ? 5 : 2); i++) {
    const k = (r.shape[i * 2] - 0.78) / 0.3,
      a = i * 2.4 + k * 2 + r.rot,
      d = r.r * (0.2 + 0.5 * r.shape[i + 1] * (i ? 1 : 0.4)),
      cr = r.r * (0.12 + k * 0.15),
      u = Math.cos(a) * d,
      w = Math.sin(a) * d;
    ctx.fillStyle = 'rgba(255,255,255,.2)';
    ring(u + cr * 0.16, w + cr * 0.18, cr);
    ctx.fill();
    ctx.fillStyle = 'rgba(4,6,18,.5)';
    ring(u, w, cr * 0.95);
    ctx.fill();
  }
  if (r.hp < r.max * 0.67) {
    ctx.strokeStyle = 'rgba(3,4,12,.75)';
    ctx.lineWidth = Math.max(1.5, r.r * 0.05);
    for (let i = 0; i < (r.hp < r.max * 0.34 ? 4 : 2); i++) {
      const a = r.rot + i * 1.7;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r.r, Math.sin(a) * r.r);
      ctx.lineTo(Math.cos(a + 0.35) * r.r * 0.55, Math.sin(a + 0.35) * r.r * 0.55);
      ctx.lineTo(Math.cos(a - 0.1) * r.r * 0.2, Math.sin(a - 0.1) * r.r * 0.2);
      ctx.stroke();
    }
  }
  ctx.restore();
  poly(P);
  const e = ctx.createLinearGradient(-r.r * 0.7, -r.r * 0.8, r.r * 0.5, r.r * 0.6);
  e.addColorStop(0, rock(g, 84, 70));
  e.addColorStop(0.6, rock(g, 34));
  e.addColorStop(1, rock(g, 14));
  ctx.strokeStyle = e;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  if (r.hp < r.max) bar(r.x - r.r * 0.8, r.y - r.r - 13, r.r * 1.6, 4, r.hp / r.max, life(r.hp / r.max));
}
/* metal: a gradient that keeps its light side while the part turns */
function metal(turn: number, size: number, hi: string, mid: string, lo: string) {
  const u = Math.cos(-2.2 - turn) * size,
    w = Math.sin(-2.2 - turn) * size,
    q = ctx.createLinearGradient(u, w, -u, -w);
  q.addColorStop(0, hi);
  q.addColorStop(0.5, mid);
  q.addColorStop(1, lo);
  return q;
}
function drawShip(g: Game, p: Ship, v: View) {
  const f = p.flash > 0,
    t = g.up,
    bank = v.bank || 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.a);
  const push = p.gas > 0 ? 1 : p.gas < 0 ? 0 : 0.35;
  if (push) {
    const l = (16 + (t.speed || 0) * 2.5) * push * (0.85 + Math.random() * 0.35);
    for (const y of [-5, 5]) {
      const q = ctx.createLinearGradient(-13, 0, -13 - l, 0);
      q.addColorStop(0, '#fff6d0');
      q.addColorStop(0.3, '#ffb347');
      q.addColorStop(1, 'transparent');
      ctx.fillStyle = q;
      ctx.beginPath();
      ctx.moveTo(-12, y - 3);
      ctx.quadraticCurveTo(-15 - l * 0.4, y - 3, -13 - l, y);
      ctx.quadraticCurveTo(-15 - l * 0.4, y + 3, -12, y + 3);
      ctx.fill();
    }
    glow(-17, 0, 20 * push + 4, 'rgba(255,150,60,.6)');
  }
  ctx.scale(1, 1 - Math.abs(bank) * 0.16);
  const c = f ? '#ff7b7b' : v.color,
    wing = metal(p.a, 18, f ? '#ffb0b0' : '#c3cbe6', f ? '#ff7b7b' : '#6b769f', '#1c2340');
  for (const y of [-1, 1]) {
    poly([
      [5, y * 4],
      [-6, y * 17],
      [-14, y * 18],
      [-11, y * 5],
    ]);
    ctx.fillStyle = wing;
    ctx.fill();
    ctx.strokeStyle = '#0c1024';
    ctx.lineWidth = 1;
    ctx.stroke();
    poly([
      [-5, y * 15],
      [-6.5, y * 17],
      [-14, y * 18],
      [-12.8, y * 14.5],
    ]);
    ctx.fillStyle = c;
    ctx.fill();
    if (t.twin) {
      ctx.fillStyle = '#8d97bd';
      ctx.fillRect(-3, y * 11 - 1.2, 13, 2.4);
    }
    ctx.fillStyle = '#262e52';
    ctx.fillRect(-14, y * 5 - 3.2, 6, 6.4);
    ctx.fillStyle = '#0b0f22';
    ctx.fillRect(-15, y * 5 - 2.2, 2, 4.4);
  }
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.bezierCurveTo(12, -6, 2, -8, -12, -6);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-12, 6);
  ctx.bezierCurveTo(2, 8, 12, 6, 22, 0);
  ctx.fillStyle = metal(p.a, 11, f ? '#ffd0d0' : '#ffffff', c, '#39426b');
  ctx.fill();
  ctx.strokeStyle = '#0c1024';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  if (t.armor) {
    ctx.strokeStyle = 'rgba(20,26,56,.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(12, -4.4);
    ctx.lineTo(12, 4.4);
    ctx.moveTo(-5, -6.6);
    ctx.lineTo(-5, 6.6);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(4, 0, 5.6, 3.2, 0, 0, TAU);
  ctx.fillStyle = metal(p.a, 6, '#d9f8ff', '#3aa7d8', '#0b2a4a');
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  const u = -2.2 - p.a;
  ctx.beginPath();
  ctx.arc(4 + Math.cos(u) * 2.4, Math.sin(u) * 1.3, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
}
function drawRocket(s: Rocket) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.a);
  const l = 16 + Math.random() * 10,
    q = ctx.createLinearGradient(-9, 0, -9 - l, 0);
  q.addColorStop(0, '#fff6d0');
  q.addColorStop(0.35, '#ffb347');
  q.addColorStop(1, 'transparent');
  ctx.fillStyle = q;
  poly([
    [-8, -3],
    [-9 - l, 0],
    [-8, 3],
  ]);
  ctx.fill();
  glow(-12, 0, 18, 'rgba(255,150,60,.7)');
  poly([
    [-4, -3],
    [-10, -8],
    [-10, 8],
    [-4, 3],
  ]);
  ctx.fillStyle = '#ff7b4a';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-9, -3.6);
  ctx.lineTo(5, -3.6);
  ctx.quadraticCurveTo(12, -2.5, 13, 0);
  ctx.quadraticCurveTo(12, 2.5, 5, 3.6);
  ctx.lineTo(-9, 3.6);
  ctx.closePath();
  ctx.fillStyle = metal(s.a, 6, '#ffffff', '#aab3d6', '#3a4470');
  ctx.fill();
  ctx.strokeStyle = '#0c1024';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}
function drawFoe(g: Game, h: Foe) {
  const hit = h.flash > 0 && !h.boss;
  ctx.save();
  ctx.translate(h.x, h.y);
  const T = (hi: string, mid: string, lo: string, a = 0, n = h.r) =>
    hit ? '#fff' : metal(a, n, hi, mid, lo);
  if (h.kind === 'hunter') {
    glow(0, 6, 30, 'rgba(255,90,120,.35)');
    ctx.beginPath();
    ctx.arc(0, -3, 11, Math.PI, 0);
    ctx.fillStyle = hit ? '#fff' : ball(0, -5, 11, '#ffe3e8', '#a52a4c');
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 9, 0, 0, TAU);
    ctx.fillStyle = T('#ffb9c6', '#a3334f', '#33091a');
    ctx.fill();
    ctx.strokeStyle = '#ff9fb0';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    for (let i = -1; i < 2; i++) {
      ctx.fillStyle = ((g.time * 4 + i) | 0) % 2 ? '#ffe08a' : '#7a2036';
      ring(i * 12, 2.5, 1.8);
      ctx.fill();
    }
  } else if (h.kind === 'rammer') {
    ctx.rotate(h.a);
    const hot = h.cool < 0.7 && !(h.dash && h.dash > 0) && (g.time * 12) % 2 < 1;
    if (h.dash && h.dash > 0) glow(-14, 0, 26, 'rgba(255,150,50,.8)');
    poly([
      [22, 0],
      [-12, 15],
      [-5, 0],
      [-12, -15],
    ]);
    ctx.fillStyle = hot ? '#fff' : T('#ffe0ae', '#c56a1f', '#3b1a04', h.a);
    ctx.fill();
    ctx.strokeStyle = '#ffc27a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    poly([
      [22, 0],
      [6, 5],
      [6, -5],
    ]);
    ctx.fillStyle = '#fff1d8';
    ctx.fill();
  } else if (h.kind === 'bomber') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 15, 0, 0, TAU);
    ctx.fillStyle = T('#d6c8ff', '#6a4bb8', '#1b1038');
    ctx.fill();
    ctx.strokeStyle = '#b9a4ff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#140b2c';
    ring(0, 5, 7);
    ctx.fill();
    ctx.fillStyle = h.cool < 0.6 ? '#ff5d7a' : '#5b3fa0';
    ring(0, 5, 4);
    ctx.fill();
  } else if (h.kind === 'sniper') {
    if (h.cool <= 0.8) {
      ctx.strokeStyle = `rgba(255,70,90,${0.25 + (0.8 - h.cool) * 0.8})`;
      ctx.lineWidth = 1.5 + (0.8 - h.cool) * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(h.a) * 1500, Math.sin(h.a) * 1500);
      ctx.stroke();
    }
    ctx.rotate(h.a);
    ctx.fillStyle = '#5b6786';
    ctx.fillRect(0, -2.5, 28, 5);
    poly([
      [10, 0],
      [0, 12],
      [-14, 8],
      [-14, -8],
      [0, -12],
    ]);
    ctx.fillStyle = T('#d8ffe9', '#2f8f6a', '#06281c', h.a);
    ctx.fill();
    ctx.strokeStyle = '#8dffcf';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    const k = h.kind;
    glow(0, 0, h.r * (h.flash > 0 ? 2.5 : 2.1), colourOf(g, h.flash > 0 ? 70 : 50, h.flash > 0 ? 0.6 : 0.35));
    if (k === 'carrier') {
      poly([
        [-h.r * 1.7, -14],
        [-h.r, -h.r * 0.6],
        [h.r, -h.r * 0.6],
        [h.r * 1.7, -14],
        [h.r * 1.3, h.r * 0.55],
        [-h.r * 1.3, h.r * 0.55],
      ]);
      ctx.fillStyle = T(colourOf(g, 60), colourOf(g, 27), colourOf(g, 6));
      ctx.fill();
      ctx.strokeStyle = colourOf(g, 78);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#05070f';
      ctx.fillRect(-30, h.r * 0.1, 60, h.r * 0.4);
      ctx.fillStyle = h.cool < 0.6 ? '#ffb35c' : colourOf(g, 40);
      ctx.fillRect(-26, h.r * 0.42, 52, 4);
      for (let i = -3; i < 4; i++) {
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(i * 22 - 2, -h.r * 0.35, 4, 4);
      }
    } else {
      ctx.save();
      ctx.rotate(h.a);
      const n = k === 'core' ? 8 : k === 'twin' ? 6 : k === 'warden' ? 10 : 14,
        P: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const m = k === 'eater' && i % 2 ? 0.76 : 1;
        P.push([Math.cos((i / n) * TAU) * h.r * m, Math.sin((i / n) * TAU) * h.r * m]);
      }
      poly(P);
      ctx.fillStyle = T(colourOf(g, 60), colourOf(g, 25), colourOf(g, 6), h.a);
      ctx.fill();
      ctx.strokeStyle = colourOf(g, 80);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(4,6,18,.5)';
      ctx.lineWidth = 2;
      P.forEach((q) => {
        ctx.beginPath();
        ctx.moveTo(q[0] * 0.5, q[1] * 0.5);
        ctx.lineTo(...q);
        ctx.stroke();
      });
      if (k === 'warden') {
        ctx.strokeStyle = '#bfefff';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, h.r + 9, GAP, TAU - GAP);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(120,220,255,.35)';
        ctx.lineWidth = 14;
        ctx.stroke();
      }
      ctx.restore();
    }
    const cr = h.r * 0.36 + Math.sin(g.time * 5) * 2;
    glow(0, 0, cr * 2.6, colourOf(g, 60, 0.9));
    ctx.fillStyle = ball(0, 0, cr, '#fff', colourOf(g, 52));
    ring(0, 0, cr);
    ctx.fill();
  }
  ctx.restore();
  if (!h.boss) bar(h.x - 22, h.y - h.r - 15, 44, 5, h.hp / h.max, life(h.hp / h.max));
}
export function draw(v: View) {
  const g = v.g,
    p = g.ship;
  ctx.save();
  if (v.shake > 0 && !calmUi)
    ctx.translate((Math.random() - 0.5) * v.shake * 26, (Math.random() - 0.5) * v.shake * 26);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(-20, -20, W + 40, H + 40);
  const px1 = (W / 2 - p.x) * 0.012,
    py1 = (H / 2 - p.y) * 0.012;
  ctx.drawImage(backdrop(g), -12 + px1, -12 + py1, W + 24, H + 24);
  for (const [a, b, l] of stars) {
    const k = [0.5, 1.3, 2.6][l],
      u = (((a - g.time * k * 5 + px1 * k * 2.4) % W) + W) % W,
      w = (((b + py1 * k * 2.4) % H) + H) % H;
    ctx.globalAlpha = [0.35, 0.6, 0.95][l];
    ctx.fillStyle = l === 2 ? '#fff' : '#c9d4ff';
    const z = [1, 1.6, 2.4][l];
    if (l === 2) {
      ring(u, w, z * 0.55);
      ctx.fill();
    } else ctx.fillRect(u, w, z, z);
  }
  ctx.globalAlpha = 1;
  ctx.lineJoin = 'round';
  if (g.hole) {
    const o = g.hole;
    glow(o.x, o.y, 175, colourOf(g, 55, 0.6));
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(
        o.x,
        o.y,
        40 + i * 13,
        12 + i * 4.5,
        0.35 + Math.sin(g.time * 0.2) * 0.1,
        g.time * (1.6 - i * 0.15),
        g.time * (1.6 - i * 0.15) + 4.4,
      );
      ctx.strokeStyle = `hsla(${hue(g) + i * 6},95%,${86 - i * 7}%,${0.75 - i * 0.09})`;
      ctx.lineWidth = 5 - i * 0.4;
      ctx.stroke();
    }
    ctx.fillStyle = '#000';
    ring(o.x, o.y, o.r);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  if (app.see && v.ai.path && p.dead <= 0) {
    ctx.strokeStyle = '#7dffb2';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    v.ai.path.forEach((q) => ctx.lineTo(...q));
    ctx.stroke();
    ctx.setLineDash([]);
    if (v.ai.target) {
      ctx.strokeStyle = '#ffd166';
      ring(v.ai.target.x, v.ai.target.y, v.ai.target.r + 12);
      ctx.stroke();
    }
  }
  for (const i of g.items) {
    const re = i.kind === 'reroll',
      c = re ? '#ffd166' : '#7dffb2';
    ctx.globalAlpha = i.t != null && i.t < 3 && (g.time * 6) % 2 < 1 ? 0.35 : 1;
    glow(i.x, i.y, i.r * 2.4, c, 0.35);
    const z = i.r + Math.sin(g.time * 5) * 1.2;
    ctx.fillStyle = ball(i.x, i.y, z, re ? '#fff3c4' : '#d6ffe8', re ? '#8a5a00' : '#0c6b3c');
    ring(i.x, i.y, z);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${re ? 18 : 17}px Inter,system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(re ? '↻' : '+', i.x, i.y + 6);
    ctx.globalAlpha = 1;
  }
  for (const r of g.rocks) drawRock(g, r);
  for (const h of g.foes) drawFoe(g, h);
  for (const q of v.parts) {
    ctx.globalAlpha = Math.min(1, q.t * 1.7);
    ctx.fillStyle = q.c;
    ring(q.x, q.y, (q.k || 3) * 0.6 * (q.s ? 1 + (q.s - q.t) * 5 : 1));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const q of v.waves) {
    const k = 1 - q.t / q.m;
    ctx.strokeStyle = q.c;
    ctx.globalAlpha = (1 - k) * 0.7;
    ctx.lineWidth = 1 + 7 * (1 - k);
    ring(q.x, q.y, q.r * k);
    ctx.stroke();
    if (k < 0.35) glow(q.x, q.y, q.r * 0.8, '#ffe9b8', 1 - k * 2.8);
  }
  ctx.globalAlpha = 1;
  const sc = g.up.pierce ? '#9fe8ff' : g.up.power ? '#ffd166' : '#ffffff';
  for (const s of g.shots) {
    if (s.rocket) {
      drawRocket(s);
      continue;
    }
    const k = Math.hypot(s.vx, s.vy),
      u = s.vx / k,
      w = s.vy / k;
    glow(s.x, s.y, s.r * 4.5, sc, 0.5);
    ctx.strokeStyle = sc;
    ctx.lineWidth = s.r * 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - u * (10 + s.r * 1.4), s.y - w * (10 + s.r * 1.4));
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  for (const s of g.enemyShots) {
    if (s.mine) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(g.time);
      ctx.strokeStyle = '#8b93b8';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 15, Math.sin(a) * 15);
        ctx.lineTo(-Math.cos(a) * 15, -Math.sin(a) * 15);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = ball(s.x, s.y, s.r, '#aeb7dc', '#171c36');
      ring(s.x, s.y, s.r);
      ctx.fill();
      const on = (g.time * (s.t! < 2 ? 9 : 3)) % 2 < 1;
      if (on) glow(s.x, s.y, 16, '#ff5d7a');
      ctx.fillStyle = on ? '#ff5d7a' : '#5b1628';
      ring(s.x, s.y, 3.5);
      ctx.fill();
    } else {
      glow(s.x, s.y, s.r * 3.4, '#ff3d63', 0.7);
      ctx.fillStyle = ball(s.x, s.y, s.r, '#ffe1e7', '#ff3d63');
      ring(s.x, s.y, s.r);
      ctx.fill();
    }
  }
  if (p.dead <= 0 && !g.over) {
    drawShip(g, p, v);
    if (g.shield > 0 || (p.safe > 0 && (p.safe > 0.8 || (g.time * 14) % 2 < 1))) {
      const z = 30 + Math.sin(g.time * 9) * 1.5,
        q = ctx.createRadialGradient(p.x - 9, p.y - 10, 3, p.x, p.y, z + 1);
      q.addColorStop(0, 'rgba(255,255,255,.35)');
      q.addColorStop(0.35, 'rgba(140,225,255,.05)');
      q.addColorStop(1, 'rgba(140,225,255,.34)');
      ring(p.x, p.y, z);
      ctx.fillStyle = q;
      ctx.fill();
      ctx.strokeStyle = '#c9f3ff';
      ctx.lineWidth = 1 + g.shield * 0.7;
      ctx.stroke();
    }
    if (p.hull < 100) bar(p.x - 22, p.y + 28, 44, 5, p.hull / 100, life(p.hull / 100));
  }
  ctx.textAlign = 'center';
  ctx.font = '700 17px Inter,system-ui,sans-serif';
  for (const n of v.nums) {
    ctx.globalAlpha = Math.min(1, n.t * 2.5);
    ctx.fillStyle = n.c;
    ctx.fillText(n.s, n.x, n.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (app.mode === 'idle' || app.mode === 'relax' || app.mode === 'pause') return;
  const F = (w: number, z: number) => `${w} ${z}px Inter,system-ui,sans-serif`,
    boss = g.foes.filter((h) => h.boss);
  if (boss.length) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef1ff';
    ctx.font = F(600, 18);
    ctx.fillText(g.L.name, W / 2, H - 42);
    boss.forEach((h, i) =>
      bar(W / 2 - 240 + i * 248, H - 30, boss.length > 1 ? 232 : 480, 10, h.hp / h.max, colourOf(g, 64)),
    );
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eef1ff';
  ctx.font = F(600, 23);
  ctx.fillText(
    `${g.story ? `Mission ${g.n + 1}` : `Stage ${g.level + 1}`} · ${g.L.name}${g.hard ? ` · ${MODES[g.hard].name}` : ''}`,
    20,
    36,
  );
  let top = 0;
  if (!g.story) {
    const a = g.rank > 1 ? need(g.rank - 1) : 0,
      k = (g.score - a) / (need(g.rank) - a);
    ctx.font = F(700, 17);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`Level ${g.rank}`, 20, 63);
    bar(92, 51, 208, 13, Math.max(0, Math.min(1, k)), '#ffd166');
    top = 28;
  }
  ctx.save();
  ctx.translate(0, top);
  bar(20, 50, 280, 12, p.hull / 100, life(p.hull / 100));
  ctx.fillStyle = '#eef1ff';
  ctx.font = F(500, 19);
  ctx.fillText(`Lives ${g.lives}${g.shield ? `  ·  Bubble ${g.shield}` : ''}  ·  ${g.score} points`, 20, 86);
  ctx.font = F(500, 15);
  ctx.fillStyle = '#b9c2ea';
  (Object.keys(g.up) as UpgradeKey[])
    .filter((k) => g.up[k])
    .forEach((k, i) => ctx.fillText(`${UPGRADES[k].name} ${g.up[k]}`, 20, 112 + i * 19));
  ctx.restore();
  if (v.caption) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dffb2';
    ctx.font = F(600, 20);
    ctx.fillText(v.caption(g), W / 2, 36);
  }
  if (app.paused) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,6,15,.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    ctx.font = F(700, 52);
    ctx.fillText('Paused', W / 2, H * 0.46);
    ctx.font = F(500, 22);
    ctx.fillText('Press P to go on', W / 2, H * 0.46 + 40);
  } else if (g.intro > 0 && !(g.choice && g.choice.length)) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, g.intro);
    ctx.fillStyle = '#fff';
    ctx.font = F(700, 58);
    ctx.fillText(g.L.name, W / 2, H * 0.44);
    ctx.font = F(500, 25);
    ctx.fillText(g.L.hint, W / 2, H * 0.44 + 42);
    ctx.globalAlpha = 1;
  }
}

// One view fills the picture, two are shown side by side.
export function paint(views: View[]) {
  ctx.setTransform(px, 0, 0, px, 0, 0);
  ctx.globalAlpha = 1;
  if (views.length < 2) return draw(views[0]);
  ctx.fillStyle = '#03040c';
  ctx.fillRect(0, 0, W, H);
  views.forEach((v, i) => {
    ctx.save();
    ctx.translate(i * (W / 2), 130);
    ctx.scale(0.5, 0.5);
    ctx.beginPath();
    ctx.rect(4, 0, W - 8, H);
    ctx.clip();
    draw(v);
    ctx.restore();
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eef1ff';
  ctx.font = '600 24px Inter,system-ui,sans-serif';
  ctx.fillText('Which flight is better?', W / 2, 60);
  ctx.font = '500 18px Inter,system-ui,sans-serif';
  ctx.fillStyle = '#b9c2ea';
  ctx.fillText('Same rocks, slightly different captain', W / 2, 92);
}
