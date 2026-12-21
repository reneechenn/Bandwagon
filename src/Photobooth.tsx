import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { buzz, deletePhoto, getPhoto, memberName, newId, prizeText, savePhoto, useStore, winnerOf, type Memory, type PhotoRec } from './store';
import { useNav } from './ui';
import { shareImage, sharesImagesNatively } from './native';

/*
  The photobooth: after the debrief, the night's best shots get "taken" in a
  booth, then a film strip prints out of the slot. The strip is saved as a
  memory and exported as a story-sized image for Instagram / TikTok.
*/

const CREAM = '#F7E8D3';
const CHERRY = '#B3121B';
const INK = '#0E0E0E';

const fmtDate = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();

function grain(g: CanvasRenderingContext2D, w: number, h: number, alpha = 0.06) {
  const n = Math.round((w * h) / 90);
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() > 0.5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
  }
}

/* ── strip designs ── */
export type StripDesign = 'classic' | 'film' | 'gazette' | 'memories' | 'lace';
export const STRIP_DESIGNS: { id: StripDesign; name: string }[] = [
  { id: 'classic', name: 'Classic' },
  { id: 'film', name: 'Negative' },
  { id: 'gazette', name: 'Gazette' },
  { id: 'memories', name: 'Memories' },
  { id: 'lace', name: 'Lace' },
];
interface Info { crew: string; date: string; stops: string[]; rating: number; caption: string }
type Rect = { x: number; y: number; w: number; h: number };
const LAYOUT: Record<StripDesign, { pad: number; top: number; bottom: number; gap: number }> = {
  classic: { pad: 48, top: 150, bottom: 170, gap: 44 },
  film: { pad: 74, top: 70, bottom: 170, gap: 36 },
  gazette: { pad: 60, top: 150, bottom: 200, gap: 34 },
  memories: { pad: 84, top: 96, bottom: 330, gap: 24 },
  lace: { pad: 84, top: 130, bottom: 180, gap: 46 },
};
const FILTER: Record<StripDesign, string> = {
  classic: 'grayscale(1) contrast(1.28) brightness(1.06) sepia(0.08)',
  film: 'contrast(1.1) saturate(0.85) sepia(0.18)',
  gazette: 'grayscale(1) contrast(1.2) sepia(0.28)',
  memories: 'grayscale(1) contrast(1.3)',
  lace: 'grayscale(0.7) contrast(1.15) sepia(0.12)',
};
/** Seeded random, so a strip draws the same way every time it is opened. */
function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/* ── the hand-drawn kit ──
   Nothing on a strip is a clean vector. Every line goes through pen(), which
   bows and trembles like a hand and goes back over itself once, the way a
   felt tip does. Closed shapes overshoot where they started. Text is set a
   letter at a time, each one a little tipped, sized and off its baseline. */
let rand = rng(1);
const jit = (a: number) => (rand() - 0.5) * 2 * a;
type P = [number, number];
interface Pen { w?: number; c?: string; wob?: number; passes?: number; closed?: boolean; alpha?: number }

function pen(g: CanvasRenderingContext2D, pts: P[], o: Pen = {}) {
  const { w = 3, c = INK, wob = 1.4, passes = 2, closed = false, alpha = 0.92 } = o;
  if (pts.length < 2) return;
  const src = closed ? [...pts, pts[0]] : pts;
  const res: P[] = [];
  for (let i = 0; i < src.length - 1; i++) {
    const [x0, y0] = src[i], [x1, y1] = src[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 5));
    for (let k = 0; k < n; k++) res.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  res.push(src[src.length - 1]);
  const bow = wob + Math.min(3.5, res.length * 5 * 0.005);
  if (closed) res.push(...res.slice(1, 3 + Math.floor(rand() * 4)));
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = c;
  for (let p = 0; p < passes; p++) {
    const a1 = rand() * 6.3, a2 = rand() * 6.3, f1 = 0.04 + rand() * 0.04, f2 = 0.16 + rand() * 0.1, ox = jit(wob * 0.8), oy = jit(wob * 0.8);
    g.globalAlpha = alpha * (p ? 0.5 : 1);
    g.lineWidth = w * (p ? 0.55 : 1) * (0.88 + rand() * 0.24);
    g.beginPath();
    res.forEach(([x, y], i) => {
      const nx = x + ox + Math.sin(i * f1 + a1) * bow + Math.sin(i * f2 + a2) * wob * 0.35 + jit(wob * 0.12);
      const ny = y + oy + Math.cos(i * f1 + a2) * bow + Math.cos(i * f2 + a1) * wob * 0.35 + jit(wob * 0.12);
      if (i) g.lineTo(nx, ny); else g.moveTo(nx, ny);
    });
    g.stroke();
  }
  g.restore();
}
const turn = ([x, y]: P, cx: number, cy: number, a: number): P => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
/** A lopsided oval: no hand draws a true circle. */
function ellPts(cx: number, cy: number, rx: number, ry: number, a = 0, n = 32): P[] {
  const kx = 1 + jit(0.08), ky = 1 + jit(0.08), start = rand() * 6.3;
  return Array.from({ length: n }, (_, i) => { const t = start + (i / n) * Math.PI * 2; return turn([cx + Math.cos(t) * rx * kx, cy + Math.sin(t) * ry * ky], cx, cy, a); });
}
function starPts(cx: number, cy: number, R: number, a = 0, inner = 0.45): P[] {
  return Array.from({ length: 10 }, (_, i) => { const t = a - Math.PI / 2 + (i * Math.PI) / 5, rr = (i % 2 ? R * inner : R) * (0.84 + rand() * 0.3); return [cx + Math.cos(t) * rr, cy + Math.sin(t) * rr] as P; });
}
function heartPts(cx: number, cy: number, s: number, a = 0): P[] {
  const k = s / 34, lean = jit(0.12);
  return Array.from({ length: 34 }, (_, i) => {
    const t = (i / 34) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3 * (1 + (Math.sin(t) > 0 ? lean : -lean)), y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    return turn([cx + x * k, cy + y * k], cx, cy, a);
  });
}
/** A frame drawn as four strokes that run past the corners. */
function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, o: Pen = {}) {
  const os = () => 3 + rand() * 10;
  pen(g, [[x - os(), y + jit(2)], [x + w + os(), y + jit(2)]], o);
  pen(g, [[x + w + jit(2), y - os()], [x + w + jit(2), y + h + os()]], o);
  pen(g, [[x + w + os(), y + h + jit(2)], [x - os(), y + h + jit(2)]], o);
  pen(g, [[x + jit(2), y + h + os()], [x + jit(2), y - os()]], o);
}
function trace(g: CanvasRenderingContext2D, pts: P[]) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
function fillPts(g: CanvasRenderingContext2D, pts: P[], c: string) { trace(g, pts); g.fillStyle = c; g.fill(); }
/** Felt-tip shading: loose parallel strokes kept inside a shape. */
function hatch(g: CanvasRenderingContext2D, pts: P[], gap: number, angle: number, o: Pen = {}) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const R = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 4;
  g.save(); trace(g, pts); g.clip();
  for (let d = -R; d <= R; d += gap * (0.75 + rand() * 0.5)) pen(g, [turn([cx - R, cy + d], cx, cy, angle), turn([cx + R, cy + d + jit(gap * 0.4)], cx, cy, angle)], { passes: 1, wob: 0.8, ...o });
  g.restore();
}
/** Paper torn by hand: every edge chewed a little. */
function torn(x: number, y: number, w: number, h: number, t = 3): P[] {
  const out: P[] = [];
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 6)), nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny);
    for (let i = 0; i < n; i++) { const k = i / n, d = jit(t); out.push([x0 + (x1 - x0) * k + (nx / l) * d, y0 + (y1 - y0) * k + (ny / l) * d]); }
  };
  edge(x, y, x + w, y); edge(x + w, y, x + w, y + h); edge(x + w, y + h, x, y + h); edge(x, y + h, x, y);
  return out;
}
/** Masking tape: see-through, with ripped ends. */
function tape(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, a: number, c = 'rgba(232,218,186,.8)') {
  g.save(); g.translate(cx, cy); g.rotate(a);
  const pts: P[] = [];
  for (let i = 0; i <= 8; i++) pts.push([-w / 2 + (i / 8) * w, -h / 2 + jit(0.6)]);
  for (let i = 0; i <= 5; i++) pts.push([w / 2 + (i % 2 ? 4 : -2) + jit(2), -h / 2 + (i / 5) * h]);
  for (let i = 8; i >= 0; i--) pts.push([-w / 2 + (i / 8) * w, h / 2 + jit(0.6)]);
  for (let i = 5; i >= 0; i--) pts.push([-w / 2 + (i % 2 ? -4 : 2) + jit(2), -h / 2 + (i / 5) * h]);
  fillPts(g, pts, c);
  g.strokeStyle = 'rgba(120,100,70,.12)'; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const yy = -h / 2 + 3 + rand() * (h - 6); g.beginPath(); g.moveTo(-w / 2 + 4, yy); g.lineTo(w / 2 - 4, yy + jit(1)); g.stroke(); }
  g.restore();
}
/** Writing, a letter at a time. */
function handText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, o: { font?: string; c?: string; align?: 'center' | 'left'; maxW?: number; bold?: boolean; tilt?: number } = {}) {
  const { font = '"Nanum Pen Script"', c = INK, align = 'center', maxW = 9999, bold = false, tilt = 0 } = o;
  let s = size;
  g.font = `${s}px ${font}`;
  let wTot = g.measureText(text).width;
  if (wTot > maxW) { s = Math.max(size * 0.55, (s * maxW) / wTot); g.font = `${s}px ${font}`; wTot = g.measureText(text).width; }
  while (wTot > maxW && text.length > 4) { text = text.slice(0, -2).trimEnd() + '…'; wTot = g.measureText(text).width; }
  g.save(); g.translate(x, y); g.rotate(tilt); g.fillStyle = c; g.textAlign = 'left';
  let px = align === 'center' ? -wTot / 2 : 0, drift = 0;
  for (const ch of text) {
    const cw = g.measureText(ch).width;
    drift = drift * 0.7 + jit(s * 0.025);
    g.save(); g.translate(px + cw / 2, drift); g.rotate(jit(0.07)); const k = 0.93 + rand() * 0.14; g.scale(k, k);
    g.fillText(ch, -cw / 2, 0);
    if (bold) { g.globalAlpha = 0.7; g.fillText(ch, -cw / 2 + s * 0.022, s * 0.012); }
    g.restore();
    px += cw;
  }
  g.restore();
  return wTot;
}
/** A wavy underline, flicked off at the end. */
function squiggle(g: CanvasRenderingContext2D, x0: number, x1: number, y: number, o: Pen = {}) {
  const pts: P[] = [];
  for (let x = x0; x <= x1; x += 6) pts.push([x, y + Math.sin((x - x0) / 13) * 4 + ((x - x0) / (x1 - x0)) * -6]);
  pts.push([x1 + 14, y - 16]);
  pen(g, pts, { passes: 1, ...o });
}
/** Paper: an uneven tone, a few fibres, then fine grit. */
function paper(g: CanvasRenderingContext2D, x: number, y: number, W: number, H: number, base: string, dark = false) {
  g.fillStyle = base; g.fillRect(x, y, W, H);
  const tint = dark ? '255,255,255' : '90,60,30';
  for (let i = 0; i < 26; i++) {
    const cx = x + rand() * W, cy = y + rand() * H, R = 80 + rand() * 260, gr = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    gr.addColorStop(0, `rgba(${tint},${0.018 + rand() * 0.03})`); gr.addColorStop(1, `rgba(${tint},0)`);
    g.fillStyle = gr; g.fillRect(x, y, W, H);
  }
  g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip();
  g.strokeStyle = `rgba(${tint},${dark ? 0.05 : 0.07})`; g.lineWidth = 0.8;
  for (let i = 0; i < 260; i++) { const fx = x + rand() * W, fy = y + rand() * H, a = rand() * 6.3, l = 4 + rand() * 14; g.beginPath(); g.moveTo(fx, fy); g.quadraticCurveTo(fx + Math.cos(a) * l * 0.5 + jit(3), fy + Math.sin(a) * l * 0.5 + jit(3), fx + Math.cos(a) * l, fy + Math.sin(a) * l); g.stroke(); }
  g.restore();
}
/** Small margin doodles. */
function doodle(g: CanvasRenderingContext2D, kind: 'star' | 'heart' | 'sparkle' | 'swirl' | 'arrow', x: number, y: number, s: number, c: string, fill = false) {
  const o: Pen = { c, w: Math.max(2, s / 9), wob: Math.max(0.8, s / 22) };
  if (kind === 'star') { const p = starPts(x, y, s, jit(0.4)); if (fill) hatch(g, p, 4, 0.8 + jit(0.3), { c, w: 2 }); pen(g, p, { ...o, closed: true }); }
  if (kind === 'heart') { const p = heartPts(x, y, s * 2, jit(0.35)); if (fill) hatch(g, p, 4, -0.7 + jit(0.3), { c, w: 2 }); pen(g, p, { ...o, closed: true }); }
  if (kind === 'sparkle') { for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4 + jit(0.15), l = i % 2 ? s * 0.5 : s; pen(g, [[x - Math.cos(a) * l, y - Math.sin(a) * l], [x + Math.cos(a) * l, y + Math.sin(a) * l]], { ...o, passes: 1 }); } }
  if (kind === 'swirl') { const p: P[] = []; for (let t = 0; t < 14; t += 0.35) p.push([x + Math.cos(t) * t * s * 0.07, y + Math.sin(t) * t * s * 0.07]); pen(g, p, { ...o, passes: 1 }); }
  if (kind === 'arrow') {
    const p: P[] = []; for (let t = 0; t <= 1; t += 0.08) p.push([x + t * s * 2, y + Math.sin(t * Math.PI) * -s * 0.6]);
    pen(g, p, { ...o, passes: 1 });
    const [ex, ey] = p[p.length - 1];
    pen(g, [[ex - s * 0.45, ey - s * 0.35], [ex, ey], [ex - s * 0.15, ey + s * 0.5]], { ...o, passes: 1 });
  }
}
/** A lipstick kiss: pressed, so the colour breaks up along the creases. */
function kiss(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, rot: number) {
  const k = document.createElement('canvas'); k.width = 120; k.height = 80;
  const q = k.getContext('2d')!;
  const J = () => jit(3);
  q.translate(10, 8); q.fillStyle = '#A8121E';
  q.beginPath(); q.moveTo(0, 30 + J()); q.bezierCurveTo(15 + J(), 6 + J(), 32 + J(), 2 + J(), 50 + J(), 17 + J()); q.bezierCurveTo(68 + J(), 2 + J(), 85 + J(), 8 + J(), 100, 30 + J()); q.bezierCurveTo(80, 34, 64, 35, 50, 32); q.bezierCurveTo(36, 35, 20, 34, 0, 30); q.fill();
  q.beginPath(); q.moveTo(3, 35); q.bezierCurveTo(22, 40, 36, 41, 50, 39); q.bezierCurveTo(64, 41, 78, 40, 97, 35); q.bezierCurveTo(84 + J(), 56 + J(), 66 + J(), 63 + J(), 50 + J(), 63 + J()); q.bezierCurveTo(34 + J(), 63 + J(), 15 + J(), 55 + J(), 3, 35); q.fill();
  q.globalCompositeOperation = 'destination-out';
  q.lineCap = 'round';
  for (let i = 0; i < 34; i++) { const x = 4 + rand() * 92, top = rand() < 0.5; q.lineWidth = 0.6 + rand() * 1; q.beginPath(); q.moveTo(x, top ? 6 + rand() * 12 : 40 + rand() * 6); q.quadraticCurveTo(x + jit(3), top ? 22 : 50, x + jit(4), top ? 30 : 60 + rand() * 4); q.stroke(); }
  for (let i = 0; i < 60; i++) { q.globalAlpha = 0.3 + rand() * 0.7; q.beginPath(); q.arc(rand() * 100, rand() * 64, 0.6 + rand() * 2.4, 0, 7); q.fill(); }
  g.save(); g.translate(cx, cy); g.rotate(rot); g.globalAlpha = 0.86; g.drawImage(k, -s / 2, -s / 3, s, (s * 80) / 120); g.restore();
}
/** A loose lace flower: petals as separate looped strokes. */
function flower(g: CanvasRenderingContext2D, cx: number, cy: number, R: number, petals: number, rot: number, c: string, w = 1.4) {
  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * Math.PI * 2 + jit(0.15), d = R * (0.5 + jit(0.08));
    pen(g, ellPts(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (0.46 + jit(0.08)), R * (0.26 + jit(0.05)), a, 14), { c, w, wob: 0.6, passes: 1, closed: true });
  }
  pen(g, ellPts(cx, cy, R * 0.16, R * 0.16, 0, 10), { c, w, wob: 0.4, passes: 1, closed: true });
}
/** The points of a scalloped edge, each bump a slightly different size. */
function scallopPts(o: Rect, r: number): P[] {
  const pts: P[] = [];
  const side = (x0: number, y0: number, x1: number, y1: number, out: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / (r * 2))), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = uy * out, ny = -ux * out;
    for (let i = 0; i < n; i++) {
      const bump = (L / n / 2) * (0.85 + rand() * 0.3);
      for (let t = 0; t <= 8; t++) { const a = (t / 8) * Math.PI, along = (i + 0.5) * (L / n) - Math.cos(a) * (L / n / 2); pts.push([x0 + ux * along + nx * Math.sin(a) * bump, y0 + uy * along + ny * Math.sin(a) * bump]); }
    }
  };
  side(o.x, o.y, o.x + o.w, o.y, 1); side(o.x + o.w, o.y, o.x + o.w, o.y + o.h, 1); side(o.x + o.w, o.y + o.h, o.x, o.y + o.h, 1); side(o.x, o.y + o.h, o.x, o.y, 1);
  return pts;
}
function ratingStars(g: CanvasRenderingContext2D, n: number, x: number, y: number, s: number, c: string) {
  for (let i = 0; i < n; i++) doodle(g, 'star', x + i * s * 2.5, y + jit(1.5), s, c, true);
}
/** Date and star rating on one line, centred. */
function metaLine(g: CanvasRenderingContext2D, info: Info, cx: number, y: number, size: number, c: string) {
  g.font = `${size}px Gaegu`;
  const tw = g.measureText(info.date.toLowerCase()).width, sw = info.rating ? 14 + info.rating * size * 1.05 : 0, x = cx - (tw + sw) / 2;
  handText(g, info.date.toLowerCase(), x, y, size, { font: 'Gaegu', c, align: 'left' });
  if (info.rating) ratingStars(g, info.rating, x + tw + 14 + size * 0.45, y - size * 0.32, size * 0.42, c);
}

function background(g: CanvasRenderingContext2D, d: StripDesign, W: number, H: number) {
  if (d === 'classic') { paper(g, 0, 0, W, H, CREAM); return; }
  if (d === 'film') {
    paper(g, 0, 0, W, H, '#1D1311', true);
    for (let y = 18; y < H; y += 54) for (const x of [16, W - 46]) {
      const p: P[] = []; const bx = x + jit(1.5), by = y + jit(1.5);
      for (let i = 0; i < 20; i++) { const t = (i / 20) * Math.PI * 2, cx = Math.cos(t) > 0 ? bx + 24 : bx + 6, cy = Math.sin(t) > 0 ? by + 18 : by + 6; p.push([cx + Math.cos(t) * 6 + jit(0.5), cy + Math.sin(t) * 6 + jit(0.5)]); }
      fillPts(g, p, '#EDE6DA');
    }
    return;
  }
  if (d === 'gazette') {
    paper(g, 0, 0, W, H, '#EEE2C8');
    // a letter in someone's hand, under everything
    const letter = ['dearest, i owe you a drink', 'and an apology for the', 'karaoke. you were right', 'about the second bar and', 'wrong about the third.', 'meet me where we met?', 'same booth, same song,', 'bring the girls. bring', 'cash this time. xx', 'p.s. i still have your', 'lipstick in my bag', 'p.p.s. keep the jacket'];
    let li = 0;
    for (let y = 46; y < H; y += 30 + rand() * 4) handText(g, letter[li++ % letter.length], 22 + jit(6), y, 25, { font: '"Nanum Pen Script"', c: `rgba(70,46,30,${0.24 + rand() * 0.08})`, align: 'left', tilt: jit(0.012) });
    const notes = ['mon amour', 'à bientôt', 'xoxo', 'last call', 'yours always'];
    for (let i = 0; i < 5; i++) handText(g, notes[i], 120 + rand() * (W - 240), 360 + (i * (H - 700)) / 4, 40 + rand() * 12, { c: 'rgba(150,30,36,.45)', tilt: jit(0.3) });
    for (let i = 0; i < 7; i++) kiss(g, rand() < 0.5 ? 40 + rand() * 70 : W - 40 - rand() * 70, 120 + (i * (H - 260)) / 6 + rand() * 60, 150 + rand() * 70, jit(0.6));
    return;
  }
  if (d === 'memories') {
    g.fillStyle = '#0B0B0B'; g.fillRect(0, 0, W, H);
    const inner = torn(40, 40, W - 80, H - 80, 1.2);
    g.save(); trace(g, inner); g.clip(); paper(g, 0, 0, W, H, '#FAF8F2'); g.restore();
    return;
  }
  // lace: charcoal, with white flowers drawn creeping in from the left
  paper(g, 0, 0, W, H, '#1A191B', true);
  for (let i = 0; i < 40; i++) {
    const x = rand() * 120 - 10, y = rand() * H, R = 10 + rand() * 20;
    flower(g, x, y, R, 5 + Math.floor(rand() * 3), rand() * 6, 'rgba(236,232,224,.55)');
    if (rand() < 0.7) { const p: P[] = []; for (let t = 0; t <= 1; t += 0.1) p.push([x + t * (24 + rand() * 4), y + R * 0.6 + t * (34 + rand() * 4) + Math.sin(t * 3) * 6]); pen(g, p, { c: 'rgba(236,232,224,.35)', w: 1.2, wob: 0.6, passes: 1 }); doodle(g, 'swirl', p[p.length - 1][0], p[p.length - 1][1], 10, 'rgba(236,232,224,.3)'); }
  }
  for (let i = 0; i < 10; i++) flower(g, W - rand() * 50, rand() * H, 7 + rand() * 9, 6, rand() * 6, 'rgba(236,232,224,.18)', 1);
}

function under(g: CanvasRenderingContext2D, d: StripDesign, f: Rect) {
  if (d === 'gazette') {
    const p = torn(f.x - 13, f.y - 13, f.w + 26, f.h + 26, 0.7);
    g.save(); g.shadowColor = 'rgba(40,20,10,.25)'; g.shadowBlur = 9; g.shadowOffsetY = 4; fillPts(g, p, '#FFFDF8'); g.restore();
  }
  if (d === 'lace') {
    const o = { x: f.x - 30, y: f.y - 30, w: f.w + 60, h: f.h + 60 }, edge = scallopPts(o, 15);
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 12; fillPts(g, edge, '#2B282B'); g.restore();
    g.save(); trace(g, edge); g.clip();
    const net: Pen = { c: 'rgba(205,198,205,.22)', w: 1, wob: 0.9, passes: 1 };
    for (let k = -o.h; k < o.w; k += 9) { pen(g, [[o.x + k, o.y - 4], [o.x + k + o.h, o.y + o.h + 4]], net); pen(g, [[o.x + k + o.h, o.y - 4], [o.x + k, o.y + o.h + 4]], net); }
    const ink = 'rgba(240,236,240,.5)';
    for (let t = 0.06; t < 1; t += 0.125) { flower(g, o.x + o.w * t, o.y + 15, 7, 4, 0.4 + jit(0.3), ink, 1.1); flower(g, o.x + o.w * t, o.y + o.h - 15, 7, 4, 0.4 + jit(0.3), ink, 1.1); }
    for (let t = 0.2; t < 0.9; t += 0.2) { flower(g, o.x + 15, o.y + o.h * t, 7, 4, jit(0.4), ink, 1.1); flower(g, o.x + o.w - 15, o.y + o.h * t, 7, 4, jit(0.4), ink, 1.1); }
    g.restore();
    pen(g, edge, { c: '#F2EFEA', w: 2.6, wob: 0.9, closed: true });
  }
}
function over(g: CanvasRenderingContext2D, d: StripDesign, f: Rect, i: number, n: number) {
  if (d === 'classic') box(g, f.x - 7, f.y - 7, f.w + 14, f.h + 14, { c: INK, w: 2.8, wob: 2.2 });
  if (d === 'film') {
    const num = String(n * 2 - i * 2 + 2);
    handText(g, num, 58, f.y + f.h * 0.3, 52, { c: '#E9A23B', tilt: -Math.PI / 2 });
    handText(g, num + 'A', 600 - 58, f.y + f.h * 0.82, 44, { c: '#E9A23B', tilt: Math.PI / 2 });
    // grease pencil, like a contact sheet someone has been through
    const grease: Pen = { c: 'rgba(246,240,232,.85)', w: 5, wob: 3 };
    if (i === 0) pen(g, ellPts(f.x + f.w / 2, f.y + f.h / 2, f.w * 0.56, f.h * 0.56, jit(0.05), 40), { ...grease, closed: true });
    if (i === 1 && n > 1) { pen(g, [[f.x + 10, f.y + f.h - 20], [f.x + 10, f.y + f.h - 6], [f.x + 34, f.y + f.h - 6]], grease); pen(g, [[f.x + f.w - 10, f.y + 20], [f.x + f.w - 10, f.y + 6], [f.x + f.w - 34, f.y + 6]], grease); }
    if (i === 2) doodle(g, 'star', f.x + f.w - 26, f.y + f.h - 26, 18, 'rgba(246,240,232,.85)');
  }
  if (d === 'lace') { box(g, f.x - 2, f.y - 2, f.w + 4, f.h + 4, { c: '#0D0C0D', w: 4, wob: 0.8, passes: 1 }); box(g, f.x - 10, f.y - 10, f.w + 20, f.h + 20, { c: 'rgba(225,219,225,.45)', w: 1.4, wob: 1.1, passes: 1 }); }
  if (d === 'gazette' && i % 2 === 0) tape(g, f.x + (i ? f.w - 12 : 22), f.y - 8, 100, 30, i ? 0.5 + jit(0.1) : -0.4 + jit(0.1));
  if (d === 'gazette' && i % 2 === 1) tape(g, f.x + f.w / 2 + jit(30), f.y + f.h + 6, 90, 28, jit(0.15));
  if (d === 'memories') box(g, f.x - 1, f.y - 1, f.w + 2, f.h + 2, { c: '#111', w: 2, wob: 0.8, passes: 1 });
}
function decor(g: CanvasRenderingContext2D, d: StripDesign, frames: Rect[], W: number, H: number) {
  const f0 = frames[0], fl = frames[frames.length - 1], mid = frames[Math.min(1, frames.length - 1)];
  if (d === 'classic') {
    doodle(g, 'heart', f0.x + f0.w - 6, f0.y - 4, 20, CHERRY, true);
    doodle(g, 'sparkle', f0.x + f0.w + 24, f0.y + 34, 12, CHERRY);
    doodle(g, 'star', fl.x + 8, fl.y + fl.h + 4, 18, CHERRY, true);
    doodle(g, 'sparkle', fl.x - 22, fl.y + fl.h - 30, 10, INK);
    if (frames.length > 2) {
      doodle(g, 'heart', mid.x + mid.w - 104, mid.y + mid.h - 22, 9, CHERRY, true);
      handText(g, 'us!!', mid.x + mid.w - 40, mid.y + mid.h - 4, 52, { c: CHERRY, bold: true, tilt: -0.12 });
    }
  }
  if (d === 'memories') {
    // a doodled heart chain looping off the first photo
    for (const [dy, sag] of [[0, 30], [36, 24]]) {
      const x0 = f0.x - 30, y0 = f0.y + 140 + dy, x1 = f0.x + 260 + dy * 0.6, y1 = f0.y - 30 + dy * 0.6;
      const line: P[] = [];
      for (let t = 0; t <= 1; t += 0.05) line.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag]);
      pen(g, line, { c: '#333', w: 1.6, wob: 1, passes: 1 });
      for (let t = 0.04; t < 1; t += 0.09) { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag, p = heartPts(x, y + 3, 20, Math.atan2(y1 - y0, x1 - x0) + jit(0.4)); fillPts(g, p, '#FAF8F2'); if (rand() < 0.4) hatch(g, p, 3, 0.7, { c: '#333', w: 1.3 }); pen(g, p, { c: '#222', w: 2, wob: 0.6, closed: true, passes: 1 }); }
    }
    // a paperclip drawn in two passes of pencil
    const px = W - 128, py = mid.y + mid.h - 60, h = 200, clip: P[] = [];
    const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => { for (let k = 0; k <= 10; k++) { const a = a0 + ((a1 - a0) * k) / 10; clip.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    clip.push([22, 34]); arc(13, h - 22, 9, 0, Math.PI); arc(17, 14, 13, Math.PI, Math.PI * 2); clip.push([30, h - 34]);
    pen(g, clip.map((p) => turn([px + p[0], py + p[1]], px, py, 0.08)), { c: '#4A4A50', w: 3.4, wob: 1 });
    // stars, inked and shaded
    for (const [x, y, s] of [[130, fl.y - 10, 44], [196, fl.y - 66, 28]]) { const p = starPts(x, y, s, jit(0.3), 0.5); fillPts(g, p, '#FAF8F2'); hatch(g, p, 4.5, 0.9, { c: '#222', w: 1.6 }); pen(g, p, { c: '#111', w: 3, wob: 1.2, closed: true }); }
    // ransom-note letters on torn magazine scraps
    const word = 'memories', tiles = ['#F4F1EA', '#BDB9B2', '#E6E0D2', '#2A2A2A', '#D8D3C8'], fonts = ['54px Anton', 'bold 52px Georgia, serif', 'bold 50px "Space Mono", monospace', '62px Gaegu', 'italic bold 52px Georgia, serif'];
    const base = H - 220;
    word.split('').forEach((ch, i) => {
      const x = 98 + i * 52, y = base + (i % 2 ? 36 : -6) + rand() * 10, tile = tiles[(i * 3) % tiles.length];
      g.save(); g.translate(x, y); g.rotate(jit(0.16));
      g.save(); g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 3; g.shadowOffsetY = 1; fillPts(g, torn(-24 + jit(3), -38 + jit(3), 48 + jit(4), 68 + jit(4), 2.2), tile); g.restore();
      g.fillStyle = tile === '#2A2A2A' ? '#F4F1EA' : '#111111'; g.font = fonts[i % fonts.length]; g.textAlign = 'center';
      g.fillText(i % 3 === 0 ? ch.toUpperCase() : ch, 0, 16);
      g.restore();
    });
    doodle(g, 'star', W - 120, base - 34, 26, '#111', true);
    doodle(g, 'star', 96, H - 92, 26, '#111', true);
    doodle(g, 'sparkle', 150, H - 60, 12, '#111');
    doodle(g, 'heart', W - 100, H - 80, 14, '#111');
  }
  if (d === 'gazette') doodle(g, 'sparkle', f0.x - 18, f0.y + 50, 12, CHERRY);
  if (d === 'lace') { doodle(g, 'sparkle', W - 40, f0.y - 40, 12, 'rgba(242,239,234,.7)'); doodle(g, 'heart', W - 50, fl.y + fl.h + 40, 14, '#E9B7C0'); }
}
function words(g: CanvasRenderingContext2D, d: StripDesign, info: Info, W: number, H: number, by: number) {
  const line = info.caption || info.stops.join(' → ');
  const caption = (c: string, y: number) => { if (line) handText(g, line, W / 2, y, 38, { c, maxW: W - 110, tilt: jit(0.02) }); };
  const title = (c: string, y: number, size = 96) => { const w = handText(g, 'Bandwagon', W / 2, y, size, { c, bold: true, tilt: -0.04 }); squiggle(g, W / 2 - w / 2 + 6, W / 2 + w / 2 - 20, y + 16, { c, w: 3.2 }); };
  const crew = (c: string, y: number) => handText(g, info.crew.toUpperCase(), W / 2, y, 44, { font: 'Gaegu', c, bold: true, maxW: W - 90, tilt: jit(0.02) });
  if (d === 'classic') {
    title(CHERRY, 104);
    crew(INK, by + 28); metaLine(g, info, W / 2, by + 66, 26, INK); caption(CHERRY, by + 108);
  } else if (d === 'film') {
    g.fillStyle = 'rgba(233,162,59,.85)'; g.font = 'bold 15px "Space Mono", monospace'; g.textAlign = 'center'; g.fillText('BANDWAGON 400  ▷  ' + info.date, W / 2, 46);
    crew('#F3EEE5', by + 32); metaLine(g, info, W / 2, by + 68, 24, '#E9A23B'); caption('#F3EEE5', by + 110);
  } else if (d === 'gazette') {
    title(CHERRY, 104);
    const card = torn(W / 2 - 220, by - 6, 440, 136, 2.4);
    g.save(); g.translate(W / 2, by + 60); g.rotate(-0.025); g.translate(-W / 2, -(by + 60)); g.shadowColor = 'rgba(0,0,0,.2)'; g.shadowBlur = 8; fillPts(g, card, '#FFFDF6'); g.restore();
    tape(g, W / 2 - 200, by - 2, 70, 24, -0.6); tape(g, W / 2 + 200, by + 126, 70, 24, -0.6);
    crew(INK, by + 40); metaLine(g, info, W / 2, by + 74, 24, INK); caption(CHERRY, by + 112);
  } else if (d === 'memories') {
    handText(g, info.crew.toLowerCase(), W / 2, H - 98, 30, { font: 'Gaegu', c: '#111', bold: true, maxW: W - 260 });
    metaLine(g, info, W / 2, H - 66, 20, '#444');
  } else {
    title('#F2EFEA', 96, 88);
    crew('#F2EFEA', by + 34); metaLine(g, info, W / 2, by + 70, 24, 'rgba(242,239,234,.8)'); caption('#E9B7C0', by + 112);
  }
}

/** The strip itself: 600 × 1800, one to four frames, in the chosen design. */
export async function drawStrip(blobs: Blob[], info: Info, design: StripDesign = 'classic', preview = false) {
  const W = 600, H = 1800, L = LAYOUT[design];
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  await Promise.all(['76px "Pinyon Script"', '34px "Nanum Pen Script"', '40px Anton', '22px "Space Mono"', '30px Gaegu', 'bold 30px Gaegu'].map((f) => document.fonts.load(f).catch(() => null)));
  await document.fonts.ready;
  // the same night always draws the same way; a different night, a little differently
  rand = rng(hash(design + (preview ? '' : info.crew + info.date)));
  background(g, design, W, H);
  const n = blobs.length ? Math.min(4, blobs.length) : 4;
  const fw = W - L.pad * 2, area = H - L.top - L.bottom;
  const fh = Math.min(fw * 0.8, (area - L.gap * (n - 1)) / n), total = n * fh + L.gap * (n - 1), y0 = L.top + (area - total) / 2;
  const frames: Rect[] = Array.from({ length: n }, (_, i) => ({ x: L.pad, y: y0 + i * (fh + L.gap), w: fw, h: fh }));
  const tilt = { classic: 0.018, film: 0, gazette: 0.035, memories: 0.012, lace: 0.01 }[design];
  for (let i = 0; i < n; i++) {
    const f = frames[i];
    g.save();
    g.translate(f.x + f.w / 2, f.y + f.h / 2); g.rotate(jit(tilt)); g.translate(-(f.x + f.w / 2), -(f.y + f.h / 2));
    under(g, design, f);
    g.fillStyle = '#1A1412'; g.fillRect(f.x, f.y, f.w, f.h);
    const b = blobs[i];
    if (b) {
      const img = await createImageBitmap(b);
      const s = Math.max(f.w / img.width, f.h / img.height);
      g.save();
      g.beginPath(); g.rect(f.x, f.y, f.w, f.h); g.clip();
      g.filter = FILTER[design];
      g.drawImage(img, f.x + (f.w - img.width * s) / 2, f.y + (f.h - img.height * s) / 2, img.width * s, img.height * s);
      g.filter = 'none';
      const v = g.createRadialGradient(f.x + f.w / 2, f.y + f.h / 2, f.h * 0.3, f.x + f.w / 2, f.y + f.h / 2, f.h * 0.85);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.35)');
      g.fillStyle = v; g.fillRect(f.x, f.y, f.w, f.h);
      g.restore();
    } else if (preview) {
      g.fillStyle = '#4A4246'; g.fillRect(f.x, f.y, f.w, f.h);
      hatch(g, [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.h], [f.x, f.y + f.h]], 14, -0.6, { c: 'rgba(255,255,255,.06)', w: 2 });
    } else {
      handText(g, ['no photos', 'just vibes', 'what a night', '♡'][i], W / 2, f.y + f.h / 2 + 18, 58, { c: CREAM, tilt: jit(0.05) });
    }
    over(g, design, f, i, n);
    g.restore();
  }
  decor(g, design, frames, W, H);
  if (!preview) words(g, design, info, W, H, H - L.bottom + 30);
  else words(g, design, { crew: 'your crew', date: 'TONIGHT', stops: [], rating: 0, caption: '' }, W, H, H - L.bottom + 30);
  grain(g, W, H, 0.04);
  return c;
}

/** A 1080 × 1920 story with the strip taped onto cherry. */
async function drawStory(strip: HTMLCanvasElement, line: string) {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#A8111A'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(247,232,211,.08)'; g.lineWidth = 2;
  for (let x = -H; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H, H); g.stroke(); }
  g.fillStyle = CREAM; g.font = '64px "Nanum Pen Script"'; g.textAlign = 'center';
  g.fillText(line, W / 2, 150);
  const sh = 1500, sw = sh / 3;
  g.save();
  g.translate(W / 2, 220 + sh / 2); g.rotate((-3 * Math.PI) / 180);
  g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 40; g.shadowOffsetY = 20;
  g.drawImage(strip, -sw / 2, -sh / 2, sw, sh);
  g.shadowColor = 'transparent';
  tape(g, -sw / 2 + 30, -sh / 2 + 10, 150, 44, -0.5);
  tape(g, sw / 2 - 30, -sh / 2 + 10, 150, 44, 0.5);
  g.restore();
  g.fillStyle = CREAM; g.font = '110px "Pinyon Script"';
  g.fillText('Bandwagon', W / 2, H - 70);
  grain(g, W, H, 0.04);
  return c;
}

const toBlob = (c: HTMLCanvasElement, type = 'image/png') => new Promise<Blob>((res) => c.toBlob((b) => res(b!), type, 0.92));

export async function shareOrSave(blob: Blob, name: string) {
  if (sharesImagesNatively) {
    try { await shareImage(blob, name, 'Our night'); return 'shared'; } catch { return 'cancelled'; }
  }
  const file = new File([blob], name, { type: blob.type });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Our night' }); return 'shared'; }
  } catch { return 'cancelled'; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  return 'saved';
}

export function Photobooth({ onClose }: { onClose: () => void }) {
  const { s, d } = useStore();
  const { toast } = useNav();
  // best-rated four to start with; players can swap in whichever they like
  const best: PhotoRec[] = [...s.photos].sort((a, b) => b.rating - a.rating || a.takenAt - b.takenAt).slice(0, 4).sort((a, b) => a.takenAt - b.takenAt);
  const [picks, setPicks] = useState<string[]>(() => best.map((p) => p.id));
  const [design, setDesign] = useState<StripDesign>(() => (localStorage.getItem('bw-strip-design') as StripDesign) || 'classic');
  const [phase, setPhase] = useState<'pick' | 'enter' | 'count' | 'flash' | 'develop' | 'print' | 'done'>('pick');
  const [n, setN] = useState(3);
  const [frame, setFrame] = useState(-1);
  const [stripUrl, setStripUrl] = useState<string | null>(null);
  const story = useRef<Blob | null>(null);

  const started = useRef(false);

  useEffect(() => {
    if (phase !== 'enter' || started.current) return;
    started.current = true;
    localStorage.setItem('bw-strip-design', design);
    (async () => {
      const blobs = (await Promise.all(picks.map((id) => getPhoto(id)))).filter((b): b is Blob => !!b);

      const at = s.night.endedAt ?? Date.now();
      const winner = winnerOf(s);
      const strip = await drawStrip(blobs, { crew: s.crew.name, date: fmtDate(at), stops: s.crawl.stops, rating: s.debrief.nightRating, caption: s.debrief.caption }, design);
      const stripBlob = await toBlob(strip);
      story.current = await toBlob(await drawStory(strip, `${s.crew.name} · ${fmtDate(at).toLowerCase()}`));
      const stripId = 'strip-' + newId();
      await savePhoto(stripId, stripBlob);
      const memory: Memory = {
        id: 'night-' + (s.night.startedAt ?? at), at, crew: s.crew.name, stops: s.crawl.stops, photoIds: s.photos.map((p) => p.id), stripId,
        rating: s.debrief.nightRating, winner: winner ? memberName(s, winner) : null, prize: s.prize.revealed ? prizeText(s, winner) : null, caption: s.debrief.caption, pts: s.earned,
      };
      const prev = s.memories.find((m) => m.id === memory.id);
      if (prev && prev.stripId !== stripId) deletePhoto(prev.stripId);
      d({ t: 'saveMemory', memory });
      d({ t: 'saveRecap' });
      setStripUrl(URL.createObjectURL(stripBlob));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // step in → 3-2-1 → four flashes → develop → the strip drops out of the slot
  useEffect(() => {
    if (phase === 'enter') {
      const t = setTimeout(() => setPhase('count'), 1900);
      return () => clearTimeout(t);
    }
    if (phase === 'count') {
      if (n === 0) { setPhase('flash'); setFrame(0); return; }
      const t = setTimeout(() => { setN(n - 1); buzz(10); }, 750);
      return () => clearTimeout(t);
    }
    if (phase === 'flash') {
      buzz(40);
      const t = setTimeout(() => (frame + 1 < 4 ? setFrame(frame + 1) : setPhase('develop')), 1100);
      return () => clearTimeout(t);
    }
    if (phase === 'develop') {
      const t = setTimeout(() => setPhase('print'), 2600);
      return () => clearTimeout(t);
    }
    if (phase === 'print' && stripUrl) {
      buzz([30, 30, 30, 30, 30, 30, 30]);
      const t = setTimeout(() => setPhase('done'), 3800);
      return () => clearTimeout(t);
    }
  }, [phase, n, frame, stripUrl]);

  const share = async () => {
    if (!story.current) return;
    const r = await shareOrSave(story.current, 'bandwagon-photobooth.png');
    if (r !== 'cancelled') toast(r === 'shared' ? 'off to the group chat ♡' : 'saved to your downloads ♡');
  };

  if (phase === 'pick') return <Pick picks={picks} setPicks={setPicks} design={design} setDesign={setDesign} onGo={() => setPhase('enter')} onClose={onClose} />;

  const flashing = phase === 'flash';
  const lit = phase !== 'enter';
  const caption =
    phase === 'enter' ? 'squeeze in, close the curtain…'
    : phase === 'count' ? (n > 0 ? 'look at the little red light' : '')
    : phase === 'flash' ? ['pose one', 'pose two', 'now a silly one', 'last one, kiss the camera'][frame] ?? ''
    : phase === 'develop' ? 'developing… don’t wander off'
    : phase === 'print' ? 'here it comes!' : '';

  return (
    <motion.div className="screen" style={{ background: '#0B0605', zIndex: 70, color: CREAM, alignItems: 'center', overflow: 'hidden' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {/* the room: a dark hallway, brick on the side, warm spill on the floor */}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 70% 45% at 50% 30%, rgba(255,160,90,.16), transparent 70%), linear-gradient(#140B08, #070403)' }} />
      <div aria-hidden="true" style={{ position: 'absolute', right: 0, top: 0, bottom: '18%', width: 26, background: 'repeating-linear-gradient(0deg, #3A2219 0 9px, #2A1711 9px 11px), #3A2219', opacity: 0.7, boxShadow: 'inset 8px 0 14px rgba(0,0,0,.7)' }} />
      <motion.div aria-hidden="true" animate={{ opacity: flashing ? [0, 0.55, 0] : 0 }} transition={{ duration: 0.5 }} key={'room' + frame + phase}
        style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 50% at 50% 62%, rgba(255,255,255,.9), transparent 70%)', pointerEvents: 'none', zIndex: 3 }} />

      <button className="iconbtn" aria-label="Close the photobooth" onClick={onClose} style={{ position: 'absolute', right: 10, top: 'max(10px, env(safe-area-inset-top))', color: CREAM, zIndex: 6, fontSize: 22 }}>×</button>

      <AnimatePresence mode="wait">
        {phase !== 'done' && (
          <motion.p key={caption} className="hand" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            style={{ position: 'absolute', top: 'max(18px, env(safe-area-inset-top))', left: 50, right: 50, margin: 0, textAlign: 'center', fontSize: 24, color: '#F3C9A0', zIndex: 4 }}>{caption}</motion.p>
        )}
      </AnimatePresence>

      <motion.div animate={phase === 'done' ? { scale: 0.62, y: -150, opacity: 0.18, filter: 'blur(2px)' } : { scale: 1, y: 0, opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 0.9, ease: 'easeInOut' }}
        style={{ position: 'relative', marginTop: 58, width: 'min(330px, 88vw)', aspectRatio: '330 / 560', flex: 'none' }}>
        <Booth lit={lit} flashing={flashing} frame={frame} count={phase === 'count' ? n : null} busy={phase === 'flash' || phase === 'count' || phase === 'develop'} printing={phase === 'print'} stripUrl={stripUrl} />
      </motion.div>

      {/* the finished strip, lifted out of the slot */}
      <AnimatePresence>
        {phase === 'done' && stripUrl && (
          <motion.img key="strip" src={stripUrl} alt="Your photobooth strip" initial={{ x: 110, y: 120, scale: 0.25, rotate: 0 }} animate={{ x: 0, y: 0, scale: 1, rotate: -3 }} transition={{ type: 'spring', stiffness: 110, damping: 15 }}
            style={{ position: 'absolute', top: 'max(26px, env(safe-area-inset-top))', left: '50%', marginLeft: -110, width: 220, height: 'auto', maxHeight: 'calc(100% - 170px)', objectFit: 'contain', boxShadow: '0 18px 40px rgba(0,0,0,.6)', zIndex: 4 }} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === 'done' && (
          <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }}
            style={{ position: 'absolute', left: 20, right: 20, bottom: 'max(18px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 8, zIndex: 5 }}>
            <p className="hand" style={{ margin: 0, textAlign: 'center', fontSize: 22, color: CREAM }}>saved to your memories ♡</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="cta red" onClick={share} style={{ flex: 2, justifyContent: 'center', border: `2px solid ${CREAM}`, fontSize: 20, whiteSpace: 'nowrap' }}>POST TO STORY ↗</button>
              <button className="pill" onClick={onClose} style={{ flex: 1, background: CREAM, color: INK }}>DONE</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** Before the booth: choose up to four shots and a strip design. */
function Pick({ picks, setPicks, design, setDesign, onGo, onClose }: { picks: string[]; setPicks: (v: string[]) => void; design: StripDesign; setDesign: (d: StripDesign) => void; onGo: () => void; onClose: () => void }) {
  const { s } = useStore();
  const { toast } = useNav();
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [previews, setPreviews] = useState<Partial<Record<StripDesign, string>>>({});
  const photos = [...s.photos].sort((a, b) => a.takenAt - b.takenAt);
  useEffect(() => {
    let alive = true;
    const made: string[] = [];
    (async () => {
      for (const p of photos) {
        const b = await getPhoto(p.id);
        if (!b || !alive) continue;
        const u = URL.createObjectURL(b); made.push(u);
        setThumbs((t) => ({ ...t, [p.id]: u }));
      }
    })();
    (async () => {
      for (const d of STRIP_DESIGNS) {
        const c = await drawStrip([], { crew: '', date: '', stops: [], rating: 0, caption: '' }, d.id, true);
        if (!alive) return;
        const u = URL.createObjectURL(await toBlob(c, 'image/jpeg')); made.push(u);
        setPreviews((p) => ({ ...p, [d.id]: u }));
      }
    })();
    return () => { alive = false; made.forEach((u) => URL.revokeObjectURL(u)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggle = (id: string) => {
    if (picks.includes(id)) setPicks(picks.filter((x) => x !== id));
    else if (picks.length >= 4) toast('four fit on a strip. tap one to take it off');
    else { setPicks([...picks, id]); buzz(8); }
  };
  return (
    <motion.div className="screen" style={{ background: '#0B0605', zIndex: 70, color: CREAM, overflowY: 'auto' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button className="iconbtn" aria-label="Close the photobooth" onClick={onClose} style={{ position: 'absolute', right: 10, top: 'max(10px, env(safe-area-inset-top))', color: CREAM, zIndex: 6, fontSize: 22 }}>×</button>
      <div style={{ padding: 'max(22px, env(safe-area-inset-top)) 18px 130px' }}>
        <p className="mono" style={{ margin: 0, color: '#E8433F' }}>the photobooth</p>
        <h2 className="h1" style={{ margin: '4px 0 0', fontSize: 46, color: CREAM }}>PICK YOUR SHOTS</h2>
        <p className="serif-i" style={{ margin: '2px 0 14px', fontSize: 16, color: '#C9B9A6' }}>
          {photos.length ? `up to four, in the order you tap · ${picks.length}/4` : 'no proof photos tonight. the strip will just be vibes.'}
        </p>
        {photos.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {photos.map((p, n) => {
              const at = picks.indexOf(p.id);
              return (
                <motion.button key={p.id} whileTap={{ scale: 0.94 }} onClick={() => toggle(p.id)} aria-pressed={at >= 0} aria-label={`Photo ${n + 1}${at >= 0 ? `, frame ${at + 1} on the strip` : ''}`}
                  style={{ position: 'relative', aspectRatio: '1', padding: 0, border: `2px solid ${at >= 0 ? CHERRY : 'transparent'}`, borderRadius: 8, overflow: 'hidden', background: '#2A1F1C' }}>
                  {thumbs[p.id] && <img src={thumbs[p.id]} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', filter: at >= 0 ? 'none' : 'brightness(.7)' }} />}
                  {at >= 0 && <span style={{ position: 'absolute', top: 5, left: 5, width: 24, height: 24, borderRadius: '50%', background: CHERRY, color: CREAM, fontFamily: 'var(--anton)', fontSize: 14, display: 'grid', placeItems: 'center' }}>{at + 1}</span>}
                  {p.rating > 0 && <span className="mono" style={{ position: 'absolute', bottom: 4, right: 6, fontSize: 9, color: '#F3C9A0' }}>{'★'.repeat(p.rating)}</span>}
                </motion.button>
              );
            })}
          </div>
        )}
        <p className="mono" style={{ margin: '22px 0 10px' }}>the strip</p>
        <div role="radiogroup" aria-label="Strip design" style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '6px 4px 8px' }}>
          {STRIP_DESIGNS.map((d) => {
            const on = design === d.id;
            return (
              <motion.button key={d.id} role="radio" aria-checked={on} whileTap={{ scale: 0.95 }} onClick={() => setDesign(d.id)}
                style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 0, border: 'none', background: 'none', color: on ? '#F3C9A0' : CREAM }}>
                <span style={{ width: 70, height: 210, borderRadius: 4, outline: on ? `3px solid ${CHERRY}` : '1px solid rgba(247,232,211,.2)', outlineOffset: 3, background: '#222', overflow: 'hidden', transform: on ? 'rotate(-2deg)' : 'none', transition: 'transform .2s' }}>
                  {previews[d.id] && <img src={previews[d.id]} alt="" style={{ width: '100%', height: '100%', display: 'block' }} />}
                </span>
                <span className="mono" style={{ fontSize: 9 }}>{d.name.toUpperCase()}</span>
              </motion.button>
            );
          })}
        </div>
      </div>
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '14px 20px max(18px, env(safe-area-inset-bottom))', background: 'linear-gradient(transparent, #0B0605 30%)' }}>
        <button className="cta red" onClick={onGo} style={{ width: '100%', justifyContent: 'center', border: `2px solid ${CREAM}` }}><span>STEP INTO THE BOOTH</span></button>
      </div>
    </motion.div>
  );
}

/* ── the booth itself, drawn in CSS: 330 × 560 units, laid out in % ── */
const WOOD = 'linear-gradient(90deg, rgba(0,0,0,.25), rgba(0,0,0,0) 12%, rgba(0,0,0,0) 88%, rgba(0,0,0,.3)), repeating-linear-gradient(90deg, rgba(255,255,255,.025) 0 2px, transparent 2px 7px, rgba(0,0,0,.05) 7px 8px, transparent 8px 13px), linear-gradient(#5B2A1A, #43190F)';
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const X = (v: number) => pct(v, 330), Y = (v: number) => pct(v, 560);

function Booth({ lit, flashing, frame, count, busy, printing, stripUrl }: { lit: boolean; flashing: boolean; frame: number; count: number | null; busy: boolean; printing: boolean; stripUrl: string | null }) {
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      {/* transom window */}
      <div aria-hidden="true" style={{ position: 'absolute', left: X(14), right: X(14), top: 0, height: Y(70), background: '#2A120B', border: '4px solid #2A120B', display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gridTemplateRows: 'repeat(2, 1fr)', gap: 3, boxShadow: '0 2px 0 #170805' }}>
        {Array.from({ length: 16 }, (_, i) => <span key={i} style={{ background: `linear-gradient(${160 + (i % 3) * 10}deg, rgba(255,214,150,${lit ? 0.32 : 0.12}), rgba(120,70,40,.25))`, transition: 'background 1s' }} />)}
      </div>
      {/* frame */}
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: Y(70), height: Y(14), background: '#3A160C', boxShadow: '0 3px 6px rgba(0,0,0,.5)' }} />
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, width: X(14), top: Y(70), bottom: Y(22), background: WOOD }} />
      <div aria-hidden="true" style={{ position: 'absolute', right: 0, width: X(14), top: Y(70), bottom: Y(22), background: WOOD }} />

      {/* the cream header with the lightbox */}
      <div aria-hidden="true" style={{ position: 'absolute', left: X(14), right: X(14), top: Y(84), height: Y(78), background: 'linear-gradient(#E9DCC2, #D6C6A6)', boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.15)' }} />
      <motion.div aria-label="Photos sign" initial={{ opacity: 0.25 }} animate={lit ? { opacity: [0.25, 1, 0.4, 1, 0.85, 1] } : { opacity: 0.3 }} transition={{ duration: 1.2, times: [0, 0.15, 0.25, 0.4, 0.5, 1] }}
        style={{ position: 'absolute', left: X(52), right: X(52), top: Y(94), height: Y(56), background: 'linear-gradient(#D0202A, #A8121A)', border: '3px solid #F4EBDD', borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: lit ? '0 0 26px rgba(255,60,50,.55), 0 0 60px rgba(255,80,60,.25), inset 0 0 18px rgba(255,200,180,.35)' : 'none' }}>
        <span style={{ fontFamily: 'var(--anton)', fontSize: 'clamp(26px, 9vw, 36px)', letterSpacing: '.06em', color: '#FFF4E4', textShadow: lit ? '0 0 8px rgba(255,240,220,.8)' : 'none' }}>PHOTOS</span>
      </motion.div>

      {/* lower body: wood panels */}
      <div aria-hidden="true" style={{ position: 'absolute', left: X(14), right: X(14), top: Y(162), bottom: Y(22), background: WOOD, borderTop: '3px solid #2A100A' }} />

      {/* poster, left */}
      <div aria-hidden="true" style={{ position: 'absolute', left: X(24), width: X(78), top: Y(190), height: Y(118), background: '#1C1A1E', border: '3px solid #120A08', boxShadow: '0 4px 8px rgba(0,0,0,.5)', padding: '6px 6px', display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontFamily: 'var(--anton)', fontSize: 'clamp(7px, 2.5vw, 10px)', lineHeight: 1, color: '#E9D9A8', letterSpacing: '.02em' }}>PHOTO<br />AUTOMAT<br />BANDWAGON</span>
        <span style={{ display: 'flex', gap: 2, marginTop: 2 }}>
          {[0, 1, 2].map((i) => <span key={i} style={{ width: 7, display: 'flex', flexDirection: 'column', gap: 1 }}>{[0, 1, 2, 3].map((j) => <span key={j} style={{ height: 6, background: `rgba(233,217,168,${0.35 + ((i + j) % 3) * 0.15})` }} />)}</span>)}
        </span>
        <span style={{ marginTop: 'auto', fontFamily: 'var(--mono)', fontSize: 'clamp(5px, 1.6vw, 7px)', color: '#E9D9A8', lineHeight: 1.2 }}>4 photos<br />5 minutes</span>
      </div>
      {/* coin slot */}
      <div aria-hidden="true" style={{ position: 'absolute', left: X(48), width: X(22), top: Y(350), height: Y(54), background: 'linear-gradient(135deg, #D9C48C, #8E7840)', border: '1.5px solid #5A4A22', borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ width: '26%', height: '60%', background: '#1A1208', borderRadius: 1, boxShadow: 'inset 0 1px 2px #000' }} />
      </div>

      {/* the doorway + curtain */}
      <div style={{ position: 'absolute', left: X(112), right: X(112), top: Y(178), bottom: Y(24), background: '#1A0D08', boxShadow: 'inset 0 0 0 3px #2A100A' }}>
        {/* warm light from inside, under the curtain */}
        <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%', background: 'radial-gradient(ellipse 70% 100% at 50% 100%, rgba(255,186,120,.55), rgba(120,60,30,.2) 60%, transparent)' }} />
        {/* curtain */}
        <motion.div aria-hidden="true" animate={busy ? { skewX: [0, 1.2, -0.8, 0] } : { skewX: [0, 0.5, 0] }} transition={{ duration: busy ? 1.6 : 4, repeat: Infinity, ease: 'easeInOut' }}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '62%', transformOrigin: '50% 0', background: 'linear-gradient(rgba(0,0,0,.25), transparent 18%, transparent 80%, rgba(0,0,0,.35)), repeating-linear-gradient(90deg, #8E0F17 0, #C4232C 6%, #E0353C 9%, #A8141C 13%, #6E0A10 17%)', borderRadius: '0 0 3px 3px', boxShadow: '0 6px 10px rgba(0,0,0,.45)' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 8, background: '#5A080C' }} />
        </motion.div>
        {/* flash: white light bursting round the curtain */}
        <AnimatePresence>
          {flashing && (
            <motion.div key={'f' + frame} aria-hidden="true" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }}
              style={{ position: 'absolute', inset: -6, background: 'radial-gradient(ellipse 80% 70% at 50% 50%, #fff 20%, rgba(255,255,255,.6) 50%, transparent 80%)', mixBlendMode: 'screen' }} />
          )}
        </AnimatePresence>
      </div>

      {/* right side: sample strip + red delivery plate + slot */}
      <div aria-hidden="true" style={{ position: 'absolute', right: X(30), width: X(40), top: Y(196), height: Y(136), background: '#0F0B0A', border: '3px solid #120A08', boxShadow: '0 4px 8px rgba(0,0,0,.5)', padding: '4px 4px', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {[0, 1, 2, 3].map((i) => <span key={i} style={{ flex: 1, background: `linear-gradient(${120 + i * 30}deg, #9C9184, #E2D8C8 55%, #6C645A)` }} />)}
      </div>
      <div aria-hidden="true" style={{ position: 'absolute', right: X(26), width: X(48), top: Y(350), height: Y(66), background: 'linear-gradient(#D72A30, #A8141A)', borderRadius: 2, boxShadow: '0 3px 6px rgba(0,0,0,.4)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 'clamp(4px, 1.4vw, 6px)', color: '#FFE9DA', letterSpacing: '.1em' }}>PRINTS</span>
        {/* busy light */}
        <motion.span animate={busy ? { opacity: [1, 0.2, 1] } : { opacity: lit ? 0.35 : 0.15 }} transition={{ duration: 0.7, repeat: Infinity }}
          style={{ width: 7, height: 7, borderRadius: '50%', background: '#FFDD66', boxShadow: busy ? '0 0 8px #FFDD66' : 'none' }} />
      </div>
      <div aria-hidden="true" style={{ position: 'absolute', right: X(28), width: X(44), top: Y(424), height: Y(5), background: '#0A0504', borderRadius: 2, boxShadow: 'inset 0 1px 2px #000, 0 1px 0 rgba(255,255,255,.08)' }} />
      {/* the strip dropping out of the slot */}
      <div style={{ position: 'absolute', right: X(30), width: X(40), top: Y(426), height: Y(140), overflow: 'hidden' }}>
        {stripUrl && printing && (
          <motion.img src={stripUrl} alt="" initial={{ y: '-100%' }} animate={{ y: ['-100%', '-72%', '-64%', '-34%', '-26%', '0%'] }} transition={{ duration: 3.4, ease: 'linear', times: [0, 0.25, 0.35, 0.65, 0.75, 1] }}
            style={{ display: 'block', width: '100%', height: 'auto', boxShadow: '0 4px 8px rgba(0,0,0,.6)' }} />
        )}
      </div>

      {/* countdown light above the curtain */}
      <AnimatePresence>
        {count !== null && count > 0 && (
          <motion.span key={count} initial={{ opacity: 0, scale: 1.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            style={{ position: 'absolute', left: '50%', top: Y(164), marginLeft: -14, width: 28, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#160606', border: '1.5px solid #3A120E', borderRadius: 3, fontFamily: 'var(--mono)', fontSize: 15, color: '#FF4A3A', textShadow: '0 0 6px #FF4A3A' }}>{count}</motion.span>
        )}
      </AnimatePresence>

      {/* threshold + floor with a reflection of the sign */}
      <div aria-hidden="true" style={{ position: 'absolute', left: X(8), right: X(8), bottom: Y(14), height: Y(10), background: 'linear-gradient(#B9A98C, #6E604A)' }} />
      <div aria-hidden="true" style={{ position: 'absolute', left: '-20%', right: '-20%', bottom: '-14%', height: '14%', background: 'linear-gradient(#1A0F0B, #0B0605)', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: '30%', right: '30%', top: 0, height: '70%', background: lit ? 'radial-gradient(ellipse at 50% 0, rgba(255,170,110,.35), transparent 70%)' : 'none', transition: 'background 1s' }} />
      </div>
    </div>
  );
}
