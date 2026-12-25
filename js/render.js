// Mesin gambar halaman: dipakai editor, thumbnail, slideshow, dan export (hasilnya selalu sama).
import { drawBackground, rng, hashStr, heartPath } from './bg.js';
import { ICONS } from './icons.js';
import { ALL_FONTS, fontWeight, fmtDate, fmtAge } from './data.js';
import * as db from './db.js';

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const ICON_D = {};
for (const cat of Object.values(ICONS)) Object.assign(ICON_D, cat);
const iconPaths = new Map();
export const iconD = (n) => ICON_D[n];

/* ---------- Font ---------- */
let fontsReady = null;
export function ensureFonts() {
  if (fontsReady) return fontsReady;
  const jobs = ALL_FONTS.map(([f, w]) => document.fonts.load(`${w} 40px "${f}"`).catch(() => null));
  jobs.push(document.fonts.load('700 20px "Nunito"').catch(() => null));
  fontsReady = Promise.all(jobs);
  return fontsReady;
}

/* ---------- Bitmap ---------- */
const bmpCache = new Map();
const MAX_CACHE = 36;
const key = (id, side) => `${id}@${side}`;
export function cachedBmp(id, side) { return id ? bmpCache.get(key(id, side)) || null : null; }

async function decode(blob, side) {
  let bmp;
  try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (e) { bmp = await createImageBitmap(blob); }
  const m = Math.max(bmp.width, bmp.height);
  if (m <= side) return bmp;
  const sc = side / m;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * sc)); c.height = Math.max(1, Math.round(bmp.height * sc));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  return c;
}
export async function loadBmp(id, side = 900) {
  const k = key(id, side);
  if (bmpCache.has(k)) { const v = bmpCache.get(k); bmpCache.delete(k); bmpCache.set(k, v); return v; }
  const rec = await db.get('blobs', id);
  if (!rec) return null;
  const b = await decode(rec.blob, side);
  bmpCache.set(k, b);
  while (bmpCache.size > MAX_CACHE) {
    const first = bmpCache.keys().next().value;
    release(first);
  }
  return b;
}
function release(k) {
  const v = bmpCache.get(k);
  if (v && v.close) v.close();
  bmpCache.delete(k);
  for (const fk of [...filterCache.keys()]) if (fk.startsWith(k + '|')) filterCache.delete(fk);
}
export function releaseAll(side) { for (const k of [...bmpCache.keys()]) if (k.endsWith('@' + side)) release(k); }

export async function prepare(page, side = 900) {
  await ensureFonts();
  const ids = new Set();
  for (const e of page.els || []) if (e.img) ids.add(e.img);
  if (page.bg && page.bg.t === 'photo' && page.bg.img) ids.add(page.bg.img);
  await Promise.all([...ids].map((id) => loadBmp(id, side)));
}

/* ---------- Import foto ---------- */
export async function importPhoto(file, { kind = 'photo', max = 1800, date = null } = {}) {
  const bmp = await decode(file, max);
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const ctx = c.getContext('2d');
  if (kind === 'photo') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(bmp, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, kind === 'photo' ? 'image/jpeg' : 'image/png', 0.88));
  const rec = { id: db.uid(), blob, type: blob.type, w: c.width, h: c.height, kind, date };
  await db.put('blobs', rec);
  if (bmp.close) bmp.close();
  return rec;
}

/* ---------- Filter foto ---------- */
const filterCache = new Map();
const FILT = {
  warm: (r, g, b) => [r * 1.06 + 10, g * 1.01 + 4, b * 0.88],
  cool: (r, g, b) => [r * 0.93, g + 2, b * 1.08 + 10],
  pastel: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; r = l + (r - l) * 0.8; g = l + (g - l) * 0.8; b = l + (b - l) * 0.8; return [r * 0.84 + 41, g * 0.84 + 41, b * 0.84 + 41]; },
  bw: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; const v = (l - 128) * 1.1 + 128; return [v, v, v]; },
  sepia: (r, g, b) => [r * 0.393 + g * 0.769 + b * 0.189, r * 0.349 + g * 0.686 + b * 0.168, r * 0.272 + g * 0.534 + b * 0.131],
  vivid: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return [(l + (r - l) * 1.35 - 128) * 1.07 + 128, (l + (g - l) * 1.35 - 128) * 1.07 + 128, (l + (b - l) * 1.35 - 128) * 1.07 + 128]; },
  fade: (r, g, b) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return [(l + (r - l) * 0.85) * 0.86 + 36, (l + (g - l) * 0.85) * 0.86 + 36, (l + (b - l) * 0.85) * 0.86 + 40]; },
};
export function applyFilter(src, f) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(src, 0, 0);
  const fn = FILT[f];
  if (!fn) return c;
  const im = ctx.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const o = fn(d[i], d[i + 1], d[i + 2]); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
  ctx.putImageData(im, 0, 0);
  return c;
}
function getFiltered(id, bmp, f, side) {
  const k = key(id, side) + '|' + f;
  let c = filterCache.get(k);
  if (!c) { c = applyFilter(bmp, f); filterCache.set(k, c); if (filterCache.size > 24) filterCache.delete(filterCache.keys().next().value); }
  return c;
}

/* ---------- Teks ---------- */
export function resolveText(el, o) {
  const a = el.auto;
  if (a) {
    if (a.k === 'date') return fmtDate(a.d);
    if (a.k === 'age') {
      const ch = ((o && o.settings && o.settings.children) || []).find((c) => c.id === a.child);
      return ch ? `${ch.name} · ${fmtAge(ch.birth, a.d)}` : 'Pilih anak di tab Anak';
    }
  }
  return el.text || '';
}
let mctx = null;
export function fitText(el, o) {
  if (!mctx) mctx = document.createElement('canvas').getContext('2d');
  const fs = el.fs, lines = resolveText(el, o).split('\n');
  mctx.font = `${el.fw || fontWeight(el.font)} ${fs}px "${el.font}", sans-serif`;
  let w = 0;
  for (const l of lines) w = Math.max(w, mctx.measureText(l || ' ').width);
  const padX = el.lab && el.lab !== 'none' ? fs * 0.6 : fs * 0.15;
  const padY = el.lab && el.lab !== 'none' ? fs * 0.38 : fs * 0.1;
  el.w = Math.max(fs, w + padX * 2);
  el.h = lines.length * fs * 1.18 + padY * 2;
}

function drawText(ctx, el, o) {
  const txt = resolveText(el, o), lines = txt.split('\n'), fs = el.fs, lh = fs * 1.18;
  const w = el.w, h = el.h, s = o.s;
  if (el.lab === 'paper') {
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.25)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s;
    ctx.fillStyle = el.lc || '#FBF4E4'; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
  } else if (el.lab === 'tape') {
    ctx.save(); ctx.globalAlpha = 0.88; ctx.fillStyle = el.lc || '#F4B8C5'; tapePath(ctx, w, h); ctx.fill(); ctx.restore();
  } else if (el.lab === 'pill') {
    ctx.fillStyle = el.lc || '#F4B8C5'; ctx.beginPath(); roundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  }
  ctx.font = `${el.fw || fontWeight(el.font)} ${fs}px "${el.font}", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const y0 = -((lines.length - 1) * lh) / 2 + fs * 0.04;
  lines.forEach((l, i) => {
    if (el.ol) { ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.2; ctx.strokeStyle = el.olc || '#FFFFFF'; ctx.strokeText(l, 0, y0 + i * lh); }
    ctx.fillStyle = el.c || '#3F3340'; ctx.fillText(l, 0, y0 + i * lh);
  });
}

/* ---------- Bentuk bantu ---------- */
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
}
function tapePath(ctx, w, h) {
  const z = h * 0.14;
  ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, -h / 2);
  for (let i = 1; i <= 4; i++) ctx.lineTo(w / 2 - (i % 2 ? z : 0), -h / 2 + (h * i) / 4);
  ctx.lineTo(-w / 2, h / 2);
  for (let i = 3; i >= 0; i--) ctx.lineTo(-w / 2 + (i % 2 ? z : 0), -h / 2 + (h * i) / 4);
  ctx.closePath();
}
const tornCache = new Map();
function tornPoints(w, h, seed, jit) {
  const k = `${seed}|${Math.round(w)}|${Math.round(h)}|${Math.round(jit)}`;
  if (tornCache.has(k)) return tornCache.get(k);
  const R = rng(hashStr(String(seed)));
  const pts = [], step = Math.max(14, Math.min(w, h) / 14);
  const edge = (x0, y0, x1, y1, nx, ny) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / step));
    for (let i = 0; i < n; i++) { const t = i / n, j = (R() - 0.3) * jit; pts.push([x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j]); }
  };
  edge(-w / 2, -h / 2, w / 2, -h / 2, 0, 1); edge(w / 2, -h / 2, w / 2, h / 2, -1, 0);
  edge(w / 2, h / 2, -w / 2, h / 2, 0, -1); edge(-w / 2, h / 2, -w / 2, -h / 2, 1, 0);
  if (tornCache.size > 200) tornCache.clear();
  tornCache.set(k, pts);
  return pts;
}
function polyPath(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); }
function scallopPath(ctx, w, h, r) {
  ctx.beginPath(); ctx.rect(-w / 2 + r, -h / 2 + r, w - 2 * r, h - 2 * r);
  const nx = Math.max(3, Math.round(w / (r * 2.2))), ny = Math.max(3, Math.round(h / (r * 2.2)));
  for (let i = 0; i < nx; i++) { const x = -w / 2 + r + ((w - 2 * r) * (i + 0.5)) / nx; ctx.moveTo(x + r, -h / 2 + r); ctx.arc(x, -h / 2 + r, r, 0, 7); ctx.moveTo(x + r, h / 2 - r); ctx.arc(x, h / 2 - r, r, 0, 7); }
  for (let i = 0; i < ny; i++) { const y = -h / 2 + r + ((h - 2 * r) * (i + 0.5)) / ny; ctx.moveTo(-w / 2 + r + r, y); ctx.arc(-w / 2 + r, y, r, 0, 7); ctx.moveTo(w / 2, y); ctx.arc(w / 2 - r, y, r, 0, 7); }
}

/* ---------- Foto ---------- */
export function frameGeo(el) {
  const w = el.w, h = el.h, m = Math.min(w, h);
  switch (el.frame) {
    case 'polaroid': { const p = m * 0.055, b = Math.max(p * 2.4, m * 0.19); return { x: -w / 2 + p, y: -h / 2 + p, w: w - 2 * p, h: h - p - b, bottom: b }; }
    case 'torn': { const p = m * 0.05; return { x: -w / 2 + p, y: -h / 2 + p, w: w - 2 * p, h: h - 2 * p }; }
    case 'stamp': { const p = m * 0.08; return { x: -w / 2 + p, y: -h / 2 + p, w: w - 2 * p, h: h - 2 * p }; }
    case 'film': { const px = w * 0.12, py = m * 0.03; return { x: -w / 2 + px, y: -h / 2 + py, w: w - 2 * px, h: h - 2 * py, px }; }
    case 'thin': { const p = m * 0.035; return { x: -w / 2 + p, y: -h / 2 + p, w: w - 2 * p, h: h - 2 * p }; }
    default: return { x: -w / 2, y: -h / 2, w, h };
  }
}

function setShadow(ctx, on, s) {
  if (on) { ctx.shadowColor = 'rgba(60,30,40,.3)'; ctx.shadowBlur = 11 * s; ctx.shadowOffsetY = 3.5 * s; }
  else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
}

function drawPhoto(ctx, el, o) {
  const w = el.w, h = el.h, m = Math.min(w, h), s = o.s, fr = el.frame || 'plain';
  if (!el.img && !o.editor) return;
  const raw = el.img ? o.getBmp(el.img) : null;
  const bmp = raw && el.flt && el.flt !== 'none' ? getFiltered(el.img, raw, el.flt, o.side) : raw;
  const g = frameGeo(el);
  const shadowOn = el.sh === undefined ? fr !== 'plain' : el.sh;
  ctx.save();
  // badan bingkai
  if (fr === 'polaroid' || fr === 'thin') { setShadow(ctx, shadowOn, s); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-w / 2, -h / 2, w, h); setShadow(ctx, false, s); }
  else if (fr === 'torn') { setShadow(ctx, shadowOn, s); ctx.fillStyle = '#FFFFFF'; polyPath(ctx, tornPoints(w, h, el.id, m * 0.035)); ctx.fill(); setShadow(ctx, false, s); }
  else if (fr === 'stamp') { setShadow(ctx, shadowOn, s); ctx.fillStyle = '#FFFFFF'; scallopPath(ctx, w, h, m * 0.035); ctx.fill(); setShadow(ctx, false, s); }
  else if (fr === 'film') {
    setShadow(ctx, shadowOn, s); ctx.fillStyle = '#2E2A33'; ctx.fillRect(-w / 2, -h / 2, w, h); setShadow(ctx, false, s);
    ctx.fillStyle = '#E9DDD6'; const hs = g.px * 0.42, gap = hs * 2.1;
    for (let y = -h / 2 + gap * 0.6; y < h / 2 - hs; y += gap) { ctx.fillRect(-w / 2 + (g.px - hs) / 2, y, hs, hs * 1.25); ctx.fillRect(w / 2 - (g.px + hs) / 2, y, hs, hs * 1.25); }
  } else if (fr === 'round' || fr === 'circle') {
    if (shadowOn) { setShadow(ctx, true, s); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); fr === 'circle' ? ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 7) : roundRect(ctx, -w / 2, -h / 2, w, h, m * 0.08); ctx.fill(); setShadow(ctx, false, s); }
  } else if (fr === 'diamond') {
    if (shadowOn) { setShadow(ctx, true, s); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(w / 2, 0); ctx.lineTo(0, h / 2); ctx.lineTo(-w / 2, 0); ctx.closePath(); ctx.fill(); setShadow(ctx, false, s); }
  } else if (fr === 'tape' || fr === 'plain') {
    if (shadowOn) { setShadow(ctx, true, s); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-w / 2, -h / 2, w, h); setShadow(ctx, false, s); }
  }
  // isi foto
  ctx.save();
  ctx.beginPath();
  if (fr === 'circle') ctx.ellipse(0, 0, g.w / 2, g.h / 2, 0, 0, 7);
  else if (fr === 'diamond') { ctx.moveTo(0, -h / 2); ctx.lineTo(w / 2, 0); ctx.lineTo(0, h / 2); ctx.lineTo(-w / 2, 0); ctx.closePath(); }
  else if (fr === 'round') roundRect(ctx, g.x, g.y, g.w, g.h, m * 0.08);
  else ctx.rect(g.x, g.y, g.w, g.h);
  ctx.clip();
  if (bmp) {
    const sc = Math.max(g.w / bmp.width, g.h / bmp.height) * (el.zm || 1);
    const dw = bmp.width * sc, dh = bmp.height * sc;
    const cx = g.x + g.w / 2 + (el.ox || 0) * (dw - g.w) / 2, cy = g.y + g.h / 2 + (el.oy || 0) * (dh - g.h) / 2;
    ctx.drawImage(bmp, cx - dw / 2, cy - dh / 2, dw, dh);
  } else if (o.editor) {
    ctx.fillStyle = '#F6E7EB'; ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.strokeStyle = '#D9A9B6'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const c = Math.min(g.w, g.h) * 0.12;
    ctx.beginPath(); ctx.moveTo(g.x + g.w / 2 - c, g.y + g.h / 2); ctx.lineTo(g.x + g.w / 2 + c, g.y + g.h / 2); ctx.moveTo(g.x + g.w / 2, g.y + g.h / 2 - c); ctx.lineTo(g.x + g.w / 2, g.y + g.h / 2 + c); ctx.stroke();
  }
  ctx.restore();
  // hiasan
  if (fr === 'polaroid' && el.cap) {
    const fs = g.bottom * 0.5;
    ctx.font = `700 ${fs}px "Caveat", cursive`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#3F3340';
    ctx.fillText(el.cap, 0, h / 2 - g.bottom / 2 - m * 0.005, w - m * 0.1);
  }
  if (fr === 'tape') {
    for (const sx of [-1, 1]) {
      ctx.save(); ctx.translate(sx * w * 0.36, -h / 2 + 4); ctx.rotate(sx * -0.5); ctx.globalAlpha = 0.85; ctx.fillStyle = sx < 0 ? '#F4B8C5' : '#A9D8BE'; tapePath(ctx, m * 0.34, m * 0.1); ctx.fill(); ctx.restore();
    }
  }
  ctx.restore();
}

/* ---------- Stiker ---------- */
function paperTapeFill(ctx, w, h, c) {
  ctx.save(); tapePath(ctx, w, h); ctx.clip();
  ctx.fillStyle = c.a; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = c.b || '#fff'; ctx.globalAlpha = 0.85;
  if (c.k === 'stripe') { const sw = h * 0.28; for (let x = -w; x < w; x += sw * 2) { ctx.beginPath(); ctx.moveTo(x, h / 2); ctx.lineTo(x + sw, h / 2); ctx.lineTo(x + sw + h, -h / 2); ctx.lineTo(x + h, -h / 2); ctx.closePath(); ctx.fill(); } }
  else if (c.k === 'dots') { const d = h * 0.34; for (let y = -h / 2 + d / 2, r = 0; y < h / 2 + d; y += d, r++) for (let x = -w / 2 + (r % 2) * d / 2; x < w / 2 + d; x += d) { ctx.beginPath(); ctx.arc(x, y, h * 0.06, 0, 7); ctx.fill(); } }
  else if (c.k === 'check') { const d = h * 0.25; for (let y = -h / 2, r = 0; y < h / 2; y += d, r++) for (let x = -w / 2, q = 0; x < w / 2; x += d, q++) if ((r + q) % 2 === 0) ctx.fillRect(x, y, d, d); }
  ctx.restore();
}

function drawSticker(ctx, el, o) {
  const w = el.w, h = el.h, m = Math.min(w, h), s = o.s;
  if (el.k === 'emoji') {
    const fs = m * 0.82; ctx.font = `${fs}px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000';
    ctx.fillText(el.v, 0, fs * 0.06);
  } else if (el.k === 'icon') {
    let p = iconPaths.get(el.v);
    if (!p && ICON_D[el.v]) { p = new Path2D(ICON_D[el.v]); iconPaths.set(el.v, p); }
    if (!p) return;
    ctx.save(); ctx.scale(m / 256, m / 256); ctx.translate(-128, -128);
    if (el.sh) { ctx.shadowColor = 'rgba(60,30,40,.25)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; }
    ctx.fillStyle = el.c || '#F08FA3'; ctx.fill(p); ctx.restore();
  } else if (el.k === 'img') {
    const b = el.img ? o.getBmp(el.img) : null;
    if (b) { const sc = Math.min(w / b.width, h / b.height); ctx.drawImage(b, -b.width * sc / 2, -b.height * sc / 2, b.width * sc, b.height * sc); }
  } else if (el.k === 'paper') drawPaper(ctx, el, o);
}

function drawPaper(ctx, el, o) {
  const w = el.w, h = el.h, s = o.s;
  ctx.save();
  if (el.v === 'tape') { ctx.globalAlpha = 0.9; paperTapeFill(ctx, w, h, el.c); }
  else if (el.v === 'bunting') {
    const cols = el.cols, n = 7, sag = h * 0.28;
    ctx.strokeStyle = '#A8927C'; ctx.lineWidth = Math.max(2, h * 0.018);
    ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2 + 6); ctx.quadraticCurveTo(0, -h / 2 + 6 + sag * 2, w / 2, -h / 2 + 6); ctx.stroke();
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = -w / 2 + w * t, y = -h / 2 + 6 + sag * 4 * t * (1 - t) * 0.5 * 1.0;
      const fw = (w / n) * 0.8, fh = h * 0.62;
      ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.2)'; ctx.shadowBlur = 4 * s; ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.moveTo(x - fw / 2, y); ctx.lineTo(x + fw / 2, y); ctx.lineTo(x, y + fh); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  } else if (el.v === 'banner') {
    const k = h * 0.28, bw = w * 0.82;
    ctx.fillStyle = shade(el.c, -0.12);
    ctx.beginPath(); ctx.moveTo(-w / 2, -h * 0.28); ctx.lineTo(-bw / 2 + k, -h * 0.28); ctx.lineTo(-bw / 2 + k, h * 0.5); ctx.lineTo(-w / 2, h * 0.5); ctx.lineTo(-w / 2 + k * 0.7, h * 0.11); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w / 2, -h * 0.28); ctx.lineTo(bw / 2 - k, -h * 0.28); ctx.lineTo(bw / 2 - k, h * 0.5); ctx.lineTo(w / 2, h * 0.5); ctx.lineTo(w / 2 - k * 0.7, h * 0.11); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.22)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; ctx.fillStyle = el.c; ctx.fillRect(-bw / 2, -h * 0.4, bw, h * 0.8); ctx.restore();
    paperText(ctx, el, h * 0.36, bw * 0.9, 0);
  } else if (el.v === 'badge') {
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.22)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; ctx.fillStyle = el.c;
    const R = Math.min(w, h) / 2, n = 22; ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ctx.moveTo(Math.cos(a) * (R * 0.86) + R * 0.14, Math.sin(a) * (R * 0.86)); ctx.arc(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86, R * 0.14, 0, 7); }
    ctx.arc(0, 0, R * 0.88, 0, 7); ctx.fill(); ctx.restore();
    ctx.strokeStyle = '#FFFFFF'; ctx.setLineDash([R * 0.06, R * 0.06]); ctx.lineWidth = R * 0.03; ctx.beginPath(); ctx.arc(0, 0, R * 0.68, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    paperText(ctx, el, R * 0.34, R * 1.2, 0);
  } else if (el.v === 'note') {
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.25)'; ctx.shadowBlur = 7 * s; ctx.shadowOffsetY = 2.5 * s; ctx.fillStyle = el.c;
    const R = rng(hashStr(el.id || 'n')), pts = [];
    for (let i = 0; i <= 14; i++) pts.push([-w / 2 + (w * i) / 14, -h / 2 + R() * h * 0.035]);
    pts.push([w / 2, h / 2], [-w / 2, h / 2]);
    polyPath(ctx, pts); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(120,160,190,.45)'; ctx.lineWidth = Math.max(1.5, h * 0.006);
    for (let y = -h / 2 + h * 0.2; y < h / 2 - 8; y += h * 0.13) { ctx.beginPath(); ctx.moveTo(-w / 2 + 14, y); ctx.lineTo(w / 2 - 14, y); ctx.stroke(); }
    paperText(ctx, el, h * 0.15, w * 0.86, h * 0.04);
  } else if (el.v === 'tornband') {
    const R = rng(hashStr(el.id || 'tb')), top = [], bot = [], n = 26;
    for (let i = 0; i <= n; i++) { top.push([-w / 2 + (w * i) / n, -h / 2 + R() * h * 0.12]); bot.push([w / 2 - (w * i) / n, h / 2 - R() * h * 0.12]); }
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.25)'; ctx.shadowBlur = 7 * s; ctx.shadowOffsetY = 2.5 * s; ctx.fillStyle = el.c; polyPath(ctx, [...top, ...bot]); ctx.fill(); ctx.restore();
    paperText(ctx, el, h * 0.34, w * 0.86, 0);
  } else if (el.v === 'leaf') {
    const R = rng(el.seed || 1), cols = el.cols || ['#4E9A78', '#6DB38F', '#A9D8BE'], n = 9;
    ctx.strokeStyle = '#5E8A6E'; ctx.lineWidth = Math.max(2, h * 0.012); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-w / 2, h / 2); ctx.quadraticCurveTo(-w * 0.1, h * 0.1, w / 2, -h / 2); ctx.stroke();
    for (let i = 0; i < n; i++) {
      const t = (i + 0.6) / (n + 0.4), x = -w / 2 + w * t * (1 - 0.1 * (1 - t)), y = h / 2 - h * (t * (1.1 - 0.1 * t)) ;
      for (const sd of [-1, 1]) {
        const L = Math.min(w, h) * (0.28 - t * 0.12) * (0.85 + R() * 0.3);
        ctx.save(); ctx.translate(x, y); ctx.rotate(-0.9 + sd * (0.9 + R() * 0.3)); ctx.fillStyle = cols[(i + (sd > 0 ? 1 : 0)) % cols.length];
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, -L * 0.34, L, 0); ctx.quadraticCurveTo(L * 0.5, L * 0.34, 0, 0); ctx.fill(); ctx.restore();
      }
    }
  } else if (el.v === 'bubble') {
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.22)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; ctx.fillStyle = el.c;
    const bh = h * 0.78, r = bh * 0.42;
    roundRect(ctx, -w / 2, -h / 2, w, bh, r); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-w * 0.22, -h / 2 + bh - 2); ctx.lineTo(-w * 0.3, h / 2); ctx.lineTo(-w * 0.06, -h / 2 + bh - 2); ctx.closePath(); ctx.fill(); ctx.restore();
    paperText(ctx, el, bh * 0.34, w * 0.84, -h / 2 + bh / 2);
  } else if (el.v === 'cloud') {
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.2)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; ctx.fillStyle = el.c;
    ctx.beginPath();
    const bumps = [[-0.3, 0.05, 0.26], [-0.08, -0.12, 0.3], [0.2, -0.04, 0.27], [0.36, 0.12, 0.17], [-0.42, 0.18, 0.15], [0, 0.18, 0.3]];
    for (const [bx, by, br] of bumps) { ctx.moveTo(bx * w + br * w, by * h); ctx.ellipse(bx * w, by * h, br * w, br * w * (h / w) * 1.9, 0, 0, 7); }
    ctx.fill(); ctx.restore();
    paperText(ctx, el, h * 0.26, w * 0.7, h * 0.06);
  } else if (el.v === 'heartlbl') {
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.22)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; ctx.fillStyle = el.c;
    ctx.beginPath(); ctx.moveTo(0, h * 0.42);
    ctx.bezierCurveTo(-w * 0.62, -h * 0.05, -w * 0.32, -h * 0.62, 0, -h * 0.22);
    ctx.bezierCurveTo(w * 0.32, -h * 0.62, w * 0.62, -h * 0.05, 0, h * 0.42); ctx.fill(); ctx.restore();
    paperText(ctx, el, h * 0.17, w * 0.56, -h * 0.03);
  } else if (el.v === 'burst') {
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.22)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; ctx.fillStyle = el.c;
    const R = Math.min(w, h) / 2, n = 18; ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? R * 0.8 : R; ctx.lineTo(Math.cos(a) * rr * (w / Math.min(w, h)), Math.sin(a) * rr * (h / Math.min(w, h))); }
    ctx.closePath(); ctx.fill(); ctx.restore();
    paperText(ctx, el, R * 0.32, R * 1.3, 0);
  } else if (el.v === 'ticket') {
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.22)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; ctx.fillStyle = el.c;
    const nr = h * 0.17;
    ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 2, -nr); ctx.arc(w / 2, 0, nr, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.lineTo(-w / 2, nr); ctx.arc(-w / 2, 0, nr, Math.PI / 2, -Math.PI / 2, true); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(2, h * 0.025); ctx.setLineDash([h * 0.06, h * 0.05]);
    ctx.strokeRect(-w / 2 + h * 0.12, -h / 2 + h * 0.12, w - h * 0.24, h - h * 0.24); ctx.setLineDash([]);
    paperText(ctx, el, h * 0.3, w * 0.78, 0);
  } else if (el.v === 'tag') {
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.22)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s; ctx.fillStyle = el.c;
    const k = h * 0.5;
    ctx.beginPath(); ctx.moveTo(-w / 2 + k, -h / 2); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2 + k, h / 2); ctx.lineTo(-w / 2, 0); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(-w / 2 + k * 0.62, 0, h * 0.09, 0, 7); ctx.fill();
    ctx.strokeStyle = '#B8A090'; ctx.lineWidth = Math.max(1.5, h * 0.02); ctx.beginPath(); ctx.moveTo(-w / 2 + k * 0.62, 0); ctx.bezierCurveTo(-w / 2 + k * 0.2, -h * 0.5, -w / 2 - k * 0.2, -h * 0.4, -w / 2 - k * 0.1, -h * 0.62); ctx.stroke();
    ctx.save(); ctx.translate(k * 0.25, 0); paperText(ctx, el, h * 0.34, w - k * 1.3, 0); ctx.restore();
  } else if (el.v === 'rosette') {
    const R = Math.min(w, h * 0.72) / 2, cy = -h / 2 + R;
    ctx.save(); ctx.shadowColor = 'rgba(60,30,40,.22)'; ctx.shadowBlur = 6 * s; ctx.shadowOffsetY = 2 * s;
    ctx.fillStyle = shade(el.c, -0.12);
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * R * 0.15, cy); ctx.lineTo(sd * R * 0.75, h / 2); ctx.lineTo(sd * R * 0.45, h / 2 - R * 0.22); ctx.lineTo(sd * R * 0.2, h / 2 - 2); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = el.c; ctx.beginPath(); const n = 16;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ctx.moveTo(Math.cos(a) * R * 0.84 + R * 0.18, cy + Math.sin(a) * R * 0.84); ctx.arc(Math.cos(a) * R * 0.84, cy + Math.sin(a) * R * 0.84, R * 0.18, 0, 7); }
    ctx.moveTo(R * 0.86, cy); ctx.arc(0, cy, R * 0.86, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, cy, R * 0.64, 0, 7); ctx.fill();
    paperText(ctx, el, R * 0.3, R * 1.1, cy);
  } else if (el.v === 'stampc') {
    const R = Math.min(w, h) / 2;
    ctx.strokeStyle = el.c; ctx.globalAlpha = 0.85; ctx.lineWidth = R * 0.06;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.94, 0, 7); ctx.stroke();
    ctx.lineWidth = R * 0.025; ctx.beginPath(); ctx.arc(0, 0, R * 0.78, 0, 7); ctx.stroke();
    const t2 = Object.assign({}, el, { tc: el.c }); paperText(ctx, t2, R * 0.24, R * 1.3, 0);
    ctx.fillStyle = el.c; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * R * 0.62, 0, R * 0.04, 0, 7); ctx.fill(); }
  } else if (el.v === 'doodle') {
    ctx.strokeStyle = el.c; ctx.fillStyle = el.c; ctx.lineWidth = Math.max(3, Math.min(w, h) * 0.05); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const m2 = Math.min(w, h) / 2, k = el.k2;
    ctx.beginPath();
    if (k === 'heart') { ctx.moveTo(0, m2 * 0.8); ctx.bezierCurveTo(-m2 * 1.3, -m2 * 0.1, -m2 * 0.6, -m2 * 1.2, 0, -m2 * 0.45); ctx.bezierCurveTo(m2 * 0.6, -m2 * 1.25, m2 * 1.35, -m2 * 0.05, m2 * 0.05, m2 * 0.82); }
    else if (k === 'star') { for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? m2 * 0.42 : m2 * 0.95; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } }
    else if (k === 'arrow') { ctx.moveTo(-w / 2 + 6, h * 0.25); ctx.bezierCurveTo(-w * 0.1, -h * 0.45, w * 0.15, h * 0.4, w / 2 - 8, -h * 0.15); ctx.moveTo(w / 2 - 8 - h * 0.28, -h * 0.25); ctx.lineTo(w / 2 - 8, -h * 0.15); ctx.lineTo(w / 2 - 8 - h * 0.12, h * 0.1); }
    else if (k === 'squiggle') { ctx.moveTo(-w / 2 + 6, 0); for (let x = -w / 2 + 6; x <= w / 2 - 6; x += 4) ctx.lineTo(x, Math.sin((x / w) * Math.PI * 6) * h * 0.3); }
    else if (k === 'swirl') { for (let a = 0; a < Math.PI * 5; a += 0.15) { const rr = (a / (Math.PI * 5)) * m2 * 0.95; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } }
    else if (k === 'sparkle') { for (const [cx, cy, r] of [[-w * 0.18, -h * 0.1, m2 * 0.55], [w * 0.28, h * 0.22, m2 * 0.3], [w * 0.25, -h * 0.32, m2 * 0.2]]) { ctx.moveTo(cx, cy - r); ctx.quadraticCurveTo(cx, cy, cx + r, cy); ctx.quadraticCurveTo(cx, cy, cx, cy + r); ctx.quadraticCurveTo(cx, cy, cx - r, cy); ctx.quadraticCurveTo(cx, cy, cx, cy - r); } ctx.fill(); }
    else if (k === 'circle') { const R2 = rng(7); for (let a = 0; a <= Math.PI * 2.15; a += 0.12) { const j = 1 + (R2() - 0.5) * 0.04; ctx.lineTo(Math.cos(a) * w * 0.46 * j, Math.sin(a) * h * 0.44 * j); } }
    else if (k === 'underline') { ctx.moveTo(-w / 2 + 6, -h * 0.1); ctx.quadraticCurveTo(0, h * 0.2, w / 2 - 6, -h * 0.15); ctx.moveTo(-w * 0.35, h * 0.2); ctx.quadraticCurveTo(0, h * 0.4, w * 0.4, h * 0.15); }
    if (k !== 'sparkle') ctx.stroke();
  } else if (el.v === 'confetti') {
    const R = rng(el.seed || 1), cols = el.cols || ['#F4B8C5', '#A9D8BE', '#BBA9E3', '#E1D9F3', '#9CC9E0', '#F2D98D'];
    for (let i = 0; i < 46; i++) {
      const x = (R() - 0.5) * w, y = (R() - 0.5) * h, sz = 8 + R() * 14;
      ctx.save(); ctx.translate(x, y); ctx.rotate(R() * 6.28); ctx.fillStyle = cols[i % cols.length]; ctx.globalAlpha = 0.9;
      const t = i % 4;
      if (t === 0) { ctx.beginPath(); ctx.arc(0, 0, sz * 0.5, 0, 7); ctx.fill(); }
      else if (t === 1) ctx.fillRect(-sz, -sz * 0.3, sz * 2, sz * 0.6);
      else if (t === 2) { ctx.beginPath(); heartPath(ctx, 0, 0, sz * 0.7); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.9, sz * 0.6); ctx.lineTo(-sz * 0.9, sz * 0.6); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  }
  ctx.restore();
}
function paperText(ctx, el, fs, maxW, dy) {
  const lines = (el.text || '').split('\n'), lh = fs * 1.15;
  ctx.font = `${fontWeight(el.font)} ${fs}px "${el.font}", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = el.tc || '#3F3340';
  const y0 = -((lines.length - 1) * lh) / 2 + dy;
  lines.forEach((l, i) => ctx.fillText(l, 0, y0 + i * lh, maxW));
}
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c * amt : (255 - c) * amt))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

/* ---------- Halaman ---------- */
export function drawEl(ctx, el, o) {
  ctx.save();
  ctx.translate(el.x, el.y); ctx.rotate(((el.r || 0) * Math.PI) / 180);
  if (el.t === 'photo') drawPhoto(ctx, el, o);
  else if (el.t === 'sticker') drawSticker(ctx, el, o);
  else if (el.t === 'text') drawText(ctx, el, o);
  ctx.restore();
}

// o: { s: skala (piksel kanvas / satuan halaman), side: kualitas gambar, editor: bool, settings }
export function drawPage(ctx, page, W, H, o) {
  o = Object.assign({ s: 1, side: 900, editor: false, settings: null }, o);
  const side = o.side;
  o.getBmp = (id) => cachedBmp(id, side);
  ctx.save();
  ctx.scale(o.s, o.s);
  drawBackground(ctx, page.bg, W, H, o.getBmp);
  for (const el of page.els || []) {
    if (el.hide) continue;
    drawEl(ctx, el, o);
  }
  ctx.restore();
}

export async function renderToCanvas(page, W, H, scale, { side = 1800, settings = null, margin = 0 } = {}) {
  await prepare(page, side);
  const c = document.createElement('canvas');
  const m = margin ? Math.round(Math.min(W, H) * margin) : 0;
  c.width = Math.round((W + m * 2) * scale); c.height = Math.round((H + m * 2) * scale);
  const ctx = c.getContext('2d');
  if (m) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height); ctx.translate(m * scale, m * scale); }
  drawPage(ctx, page, W, H, { s: scale, side, editor: false, settings });
  return c;
}

export async function pageThumb(page, W, H, settings, width = 340) {
  const c = await renderToCanvas(page, W, H, width / W, { side: 500, settings });
  return c.toDataURL('image/jpeg', 0.72);
}

/* ---------- Geometri & hit-test ---------- */
export function toLocal(el, x, y) {
  const a = -((el.r || 0) * Math.PI) / 180, dx = x - el.x, dy = y - el.y;
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}
export function hitEl(el, x, y, pad = 0) {
  const [lx, ly] = toLocal(el, x, y);
  return Math.abs(lx) <= el.w / 2 + pad && Math.abs(ly) <= el.h / 2 + pad;
}
export function pickEl(page, x, y) {
  for (let i = (page.els || []).length - 1; i >= 0; i--) {
    const e = page.els[i];
    if (e.lock || e.hide) continue;
    if (hitEl(e, x, y)) return e;
  }
  return null;
}
