// Editor halaman: kanvas, gestur, panel Template / Foto / Stiker / Teks / Latar.
import * as db from './db.js';
import { pageSize, TEMPLATES, layoutSlots, FRAMES, FILTERS, COLORS, PASTELS, GRADIENTS, FONT_GROUPS, EMOJI, PAPERS, THEMES, todayISO, fmtDate } from './data.js';
import { ICONS } from './icons.js';
import { PATTERNS, drawBackground, bgThumb } from './bg.js';
import { prepare, loadBmp, cachedBmp, drawEl, importPhoto, fitText, pickEl, hitEl, pageThumb, applyFilter, toLocal, releaseAll, iconD } from './render.js';
import { readExifDate } from './exif.js';
import { $, $$, el as mk, esc, ic, toast, askText, confirmBox, pickFiles, sleep } from './ui.js';

const SIDE = 900;
const clone = (o) => JSON.parse(JSON.stringify(o));

/* ---------- Pembantu halaman (dipakai juga oleh app.js) ---------- */
export function themeOf(id) { return THEMES.find((t) => t.id === id) || THEMES[0]; }

export function emptyPhoto(slot, theme) {
  return { id: db.uid(), t: 'photo', x: slot.x + slot.w / 2, y: slot.y + slot.h / 2, w: slot.w, h: slot.h, r: slot.r || 0, img: null, frame: slot.fr || theme.frame, zm: 1, ox: 0, oy: 0, flt: theme.filter || 'none' };
}
export function titleEl(W, H, theme, text = 'Judul halaman') {
  const e = { id: db.uid(), t: 'text', role: 'title', x: W / 2, y: H * 0.068, w: 100, h: 50, r: 0, text, font: theme.font, c: theme.tc, fs: Math.round(W * 0.058), lab: 'none' };
  fitText(e, {}); return e;
}
export function newPage(album, idx, theme, count = 4, variant = 0) {
  const [W, H] = pageSize(album);
  const tpl = TEMPLATES[count][variant];
  const slots = layoutSlots(tpl, W, H, true);
  return { id: db.uid(), albumId: album.id, idx, bg: clone(theme.bg), tpl: { c: count, v: variant, title: true }, els: [titleEl(W, H, theme), ...slots.map((s) => emptyPhoto(s, theme))], thumb: null };
}
export function pageStyle(page) {
  const ph = (page.els || []).find((e) => e.t === 'photo'); const tx = (page.els || []).find((e) => e.t === 'text');
  return { bg: clone(page.bg), frame: ph ? ph.frame : null, flt: ph ? ph.flt : null, font: tx ? tx.font : null, tc: tx ? tx.c : null };
}
export function applyStyle(page, st) {
  page.bg = clone(st.bg);
  for (const e of page.els) {
    if (e.t === 'photo') { if (st.frame) e.frame = st.frame; if (st.flt) e.flt = st.flt; }
    if (e.t === 'text' && st.font && !e.lab) { e.font = st.font; if (st.tc) e.c = st.tc; fitText(e, {}); }
  }
}
export function applyTheme(page, th) {
  page.bg = clone(th.bg);
  for (const e of page.els) {
    if (e.t === 'photo') { e.frame = th.frame; e.flt = th.filter || (e.flt === 'bw' ? 'none' : e.flt); }
    if (e.t === 'text' && (e.role === 'title' || !e.lab || e.lab === 'none')) { e.font = th.font; e.c = th.tc; fitText(e, {}); }
  }
}

/* ---------- Editor ---------- */
export async function openEditor(root, albumId, startIdx, onExit) {
  const album = await db.get('albums', albumId);
  let pages = await db.pagesOf(albumId);
  pages.sort((a, b) => a.idx - b.idx);
  const settings = await db.settings();
  const [W, H] = pageSize(album);
  let ci = Math.min(Math.max(0, startIdx || 0), pages.length - 1);
  let page = pages[ci];
  let sel = null;            // id elemen terpilih
  let tool = null;           // panel aktif
  const sub = { sticker: 'emoji', bg: 'tema', emojiCat: 0, iconCat: 0, scope: 'one', pat: 'motif', foto: 'bingkai' };
  let crop = false;
  let undo = [], redo = [], lastTouch = 0, saveT = 0, thumbT = 0;
  const theme = () => themeOf(album.theme);

  root.innerHTML = `
  <div class="ed">
    <div class="ed-top">
      <button class="ib" data-a="back" aria-label="Kembali">${ic('caret-left', 24)}</button>
      <div class="ed-pg"><button class="ib sm" data-a="prev">${ic('caret-left', 18)}</button><span id="pgl"></span><button class="ib sm" data-a="next">${ic('caret-right', 18)}</button></div>
      <div class="ed-top-r">
        <button class="ib" data-a="undo" id="b-undo" aria-label="Urungkan">${ic('arrow-counter-clockwise', 22)}</button>
        <button class="ib" data-a="redo" id="b-redo" aria-label="Ulangi">${ic('arrow-clockwise', 22)}</button>
        <button class="btn primary sm" data-a="export">${ic('upload-simple', 18)}<span>Export</span></button>
      </div>
    </div>
    <div class="ed-stage" id="stage"><canvas id="cv"></canvas></div>
    <div class="ed-ctx" id="ctx"></div>
    <div class="ed-panel" id="panel" hidden></div>
    <div class="ed-tools" id="tools">
      ${[['tpl', 'squares-four', 'Template'], ['foto', 'image', 'Foto'], ['stk', 'sticker', 'Stiker'], ['txt', 'text-aa', 'Teks'], ['bg', 'palette', 'Latar']].map(([k, i, l]) => `<button class="tl" data-tool="${k}">${ic(i, 24)}<span>${l}</span></button>`).join('')}
    </div>
  </div>`;
  const $root = root.firstElementChild;
  const stage = $('#stage', root), cv = $('#cv', root), panel = $('#panel', root), ctxbar = $('#ctx', root);
  let sc = 1, cssW = 0, cssH = 0, bgCanvas = null, bgKey = '';
  const guides = { x: false, y: false };

  /* --- gambar --- */
  const settingsO = () => ({ s: sc, side: SIDE, editor: true, settings, getBmp: (id) => cachedBmp(id, SIDE) });
  function fit() {
    const r = stage.getBoundingClientRect();
    const aw = Math.max(50, r.width - 20), ah = Math.max(50, r.height - 20);
    cssW = Math.min(aw, (ah * W) / H); cssH = (cssW * H) / W;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    sc = cv.width / W; bgKey = '';
    draw();
  }
  function bgFor() {
    const k = JSON.stringify(page.bg) + cv.width;
    if (k !== bgKey) {
      bgCanvas = document.createElement('canvas'); bgCanvas.width = cv.width; bgCanvas.height = cv.height;
      const c = bgCanvas.getContext('2d'); c.scale(sc, sc);
      drawBackground(c, page.bg, W, H, (id) => cachedBmp(id, SIDE));
      bgKey = k;
    }
    return bgCanvas;
  }
  const hpx = () => W / cssW; // 1 piksel layar = n satuan halaman
  function handlePts(e) {
    const hw = e.w / 2, hh = e.h / 2, a = ((e.r || 0) * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
    const f = (lx, ly) => [e.x + lx * co - ly * si, e.y + lx * si + ly * co];
    return { sc: f(hw, hh), rx: f(hw, 0), by: f(0, hh) };
  }
  const canResize = (e) => e.t === 'photo' || (e.t === 'sticker' && (e.k === 'paper' || e.k === 'img'));
  function draw() {
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.drawImage(bgFor(), 0, 0);
    c.save(); c.scale(sc, sc);
    const o = settingsO();
    for (const e of page.els) if (!e.hide) drawEl(c, e, o);
    const s = page.els.find((e) => e.id === sel);
    const px = hpx();
    if (guides.x || guides.y) {
      c.strokeStyle = '#F08FA3'; c.lineWidth = 1.5 * px; c.setLineDash([6 * px, 5 * px]);
      c.beginPath(); if (guides.x) { c.moveTo(W / 2, 0); c.lineTo(W / 2, H); } if (guides.y) { c.moveTo(0, H / 2); c.lineTo(W, H / 2); } c.stroke(); c.setLineDash([]);
    }
    if (s) {
      c.save(); c.translate(s.x, s.y); c.rotate(((s.r || 0) * Math.PI) / 180);
      c.strokeStyle = crop ? '#E58A4B' : '#E0708C'; c.lineWidth = 2 * px; c.setLineDash(s.lock ? [3 * px, 4 * px] : [8 * px, 5 * px]);
      c.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h); c.setLineDash([]); c.restore();
      if (!s.lock) {
        const hp = handlePts(s), r = 11 * px;
        const dot = ([x, y], kind) => {
          c.beginPath(); c.arc(x, y, kind === 'sc' ? r : r * 0.78, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.2 * px; c.strokeStyle = '#E0708C'; c.stroke();
          if (kind === 'sc') { c.beginPath(); c.moveTo(x - r * 0.35, y + r * 0.35); c.lineTo(x + r * 0.35, y - r * 0.35); c.moveTo(x + r * 0.35, y - r * 0.1); c.lineTo(x + r * 0.35, y - r * 0.35); c.lineTo(x + r * 0.1, y - r * 0.35); c.strokeStyle = '#E0708C'; c.lineWidth = 1.8 * px; c.stroke(); }
        };
        if (canResize(s)) { dot(hp.rx, 'rx'); dot(hp.by, 'by'); }
        dot(hp.sc, 'sc');
      }
    }
    c.restore();
  }

  /* --- riwayat & simpan --- */
  const snap = () => JSON.stringify({ bg: page.bg, els: page.els, tpl: page.tpl });
  function pushUndo() { undo.push(snap()); if (undo.length > 40) undo.shift(); redo = []; syncUR(); }
  function restore(s) { const o = JSON.parse(s); page.bg = o.bg; page.els = o.els; page.tpl = o.tpl; if (!page.els.find((e) => e.id === sel)) sel = null; }
  function syncUR() { $('#b-undo', root).disabled = !undo.length; $('#b-redo', root).disabled = !redo.length; }
  function after() { draw(); renderCtx(); scheduleSave(); }
  async function chg(fn, live = false) {
    if (!live || Date.now() - lastTouch > 700) pushUndo();
    lastTouch = Date.now();
    await fn(); after();
  }
  function scheduleSave() {
    clearTimeout(saveT); clearTimeout(thumbT);
    saveT = setTimeout(() => db.put('pages', page), 400);
    thumbT = setTimeout(makeThumb, 1400);
  }
  async function makeThumb() {
    try { page.thumb = await pageThumb(page, W, H, settings, 340); await db.put('pages', page); album.updated = Date.now(); await db.put('albums', album); } catch (e) { /* abaikan */ }
  }
  async function flush() {
    clearTimeout(saveT); clearTimeout(thumbT);
    await db.put('pages', page); await makeThumb();
  }
  const cur = () => page.els.find((e) => e.id === sel) || null;
  const sortedBy = (arr) => arr;

  /* --- navigasi halaman --- */
  async function goPage(i) {
    if (i < 0 || i >= pages.length) return;
    await flush();
    ci = i; page = pages[ci]; sel = null; crop = false; undo = []; redo = []; syncUR();
    await prepare(page, SIDE); bgKey = ''; $('#pgl', root).textContent = `Halaman ${ci + 1}/${pages.length}`;
    draw(); renderCtx(); renderPanel();
  }
  async function addPage() {
    await flush();
    const np = newPage(album, ci + 1, theme());
    np.bg = clone(page.bg);
    const st = pageStyle(page); applyStyle(np, st);
    pages.splice(ci + 1, 0, np); pages.forEach((p, i) => { p.idx = i; });
    for (const p of pages) await db.put('pages', p);
    await goPage(ci + 1); toast('Halaman baru ditambahkan');
  }

  /* --- konteks elemen terpilih --- */
  function renderCtx() {
    const s = cur();
    if (!s) { ctxbar.innerHTML = `<div class="ctx-hint">Sentuh sesuatu di halaman untuk mengubahnya · tarik titik pink untuk ubah ukuran dan putar</div>`; return; }
    const b = (a, i, l, extra = '') => `<button class="cx ${extra}" data-c="${a}">${ic(i, 20)}<span>${l}</span></button>`;
    let h = '';
    if (s.t === 'photo') h += b('fotoedit', 'sliders-horizontal', 'Edit foto') + b('replace', 'image', s.img ? 'Ganti' : 'Isi') + (s.img ? b('crop', 'crop', 'Posisi', crop ? 'on' : '') : '');
    if (s.t === 'text') h += b('edittext', 'pencil-simple', 'Ubah') + b('font', 'text-aa', 'Font');
    if (s.t === 'text' && s.auto) h += b('editdate', 'calendar-blank', 'Tanggal');
    if (s.t === 'sticker' && s.k === 'icon') h += b('iconcolor', 'palette', 'Warna');
    if (s.t === 'sticker' && s.k === 'paper' && s.text !== undefined) h += b('edittext', 'pencil-simple', 'Ubah teks');
    h += b('dup', 'copy', 'Duplikat') + b('front', 'arrow-up', 'Depan') + b('back', 'arrow-down', 'Belakang') + b('lock', s.lock ? 'lock-simple-open' : 'lock-simple', s.lock ? 'Buka' : 'Kunci') + b('del', 'trash', 'Hapus', 'danger');
    ctxbar.innerHTML = h;
  }
  async function ctxAction(a) {
    const s = cur(); if (!s) return;
    if (a === 'dup') return chg(() => { const n = clone(s); n.id = db.uid(); n.x += W * 0.04; n.y += W * 0.04; n.lock = false; page.els.push(n); sel = n.id; });
    if (a === 'del') return chg(() => { page.els = page.els.filter((e) => e.id !== s.id); sel = null; crop = false; });
    if (a === 'front') return chg(() => { page.els = page.els.filter((e) => e !== s); page.els.push(s); });
    if (a === 'back') return chg(() => { page.els = page.els.filter((e) => e !== s); page.els.unshift(s); });
    if (a === 'lock') return chg(() => { s.lock = !s.lock; if (s.lock) sel = null; });
    if (a === 'crop') { crop = !crop; draw(); renderCtx(); if (crop) toast('Geser foto untuk mengatur posisi'); return; }
    if (a === 'fotoedit') return openTool('foto', 'bingkai');
    if (a === 'replace') return replacePhoto(s);
    if (a === 'edittext') {
      const v = await askText({ title: 'Ubah teks', value: s.text || '', multiline: true });
      if (v !== null) chg(() => { s.text = v; if (s.auto) delete s.auto; if (s.t === 'text') fitText(s, { settings }); });
      return;
    }
    if (a === 'font') return openTool('txt');
    if (a === 'iconcolor') return openTool('stk', 'ikon');
    if (a === 'editdate') {
      const v = await askText({ title: 'Tanggal', value: s.auto.d || todayISO(), type: 'date' });
      if (v) chg(() => { s.auto.d = v; fitText(s, { settings }); });
    }
  }

  /* --- gestur --- */
  const ptrs = new Map();
  let g = null; // gestur aktif
  const toPage = (ev) => { const r = cv.getBoundingClientRect(); return [((ev.clientX - r.left) * W) / r.width, ((ev.clientY - r.top) * H) / r.height]; };
  function hitHandle(s, x, y) {
    if (!s || s.lock) return null;
    const hp = handlePts(s), rad = 24 * hpx();
    const d = (p) => Math.hypot(p[0] - x, p[1] - y);
    if (d(hp.sc) < rad) return 'sc';
    if (canResize(s)) { if (d(hp.rx) < rad * 0.9) return 'rx'; if (d(hp.by) < rad * 0.9) return 'by'; }
    return null;
  }
  cv.addEventListener('pointerdown', (ev) => {
    cv.setPointerCapture(ev.pointerId);
    ptrs.set(ev.pointerId, toPage(ev));
    const [x, y] = toPage(ev);
    if (ptrs.size === 2 && cur() && !cur().lock) {
      const [a, b] = [...ptrs.values()], s = cur();
      g = { mode: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]), a0: Math.atan2(b[1] - a[1], b[0] - a[0]), w: s.w, h: s.h, fs: s.fs, r: s.r || 0, moved: false };
      return;
    }
    if (ptrs.size > 1) return;
    const s = cur(); const hh = hitHandle(s, x, y);
    if (hh) {
      g = { mode: hh, moved: false, x0: x, y0: y, w: s.w, h: s.h, fs: s.fs, r: s.r || 0, ex: s.x, ey: s.y, d0: Math.hypot(x - s.x, y - s.y), a0: Math.atan2(y - s.y, x - s.x) };
      return;
    }
    const hit = pickEl(page, x, y);
    if (hit) {
      if (sel !== hit.id) { sel = hit.id; crop = crop && hit.t === 'photo'; renderCtx(); renderPanelIf(); }
      g = { mode: crop && hit.t === 'photo' ? 'crop' : 'move', moved: false, x0: x, y0: y, ex: hit.x, ey: hit.y, ox: hit.ox || 0, oy: hit.oy || 0 };
    } else { sel = null; crop = false; g = null; renderCtx(); renderPanelIf(); }
    draw();
  });
  cv.addEventListener('pointermove', (ev) => {
    if (!ptrs.has(ev.pointerId)) return;
    ptrs.set(ev.pointerId, toPage(ev));
    if (!g) return;
    const s = cur(); if (!s) return;
    const [x, y] = toPage(ev);
    const start = () => { if (!g.moved) { pushUndo(); g.moved = true; } };
    if (g.mode === 'pinch' && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()]; start();
      const r = Math.hypot(a[0] - b[0], a[1] - b[1]) / (g.d0 || 1);
      applyScale(s, r); s.r = g.r + ((Math.atan2(b[1] - a[1], b[0] - a[0]) - g.a0) * 180) / Math.PI;
    } else if (g.mode === 'move') {
      if (!g.moved && Math.hypot(x - g.x0, y - g.y0) < 4 * hpx()) return;
      start(); s.x = g.ex + (x - g.x0); s.y = g.ey + (y - g.y0);
      guides.x = Math.abs(s.x - W / 2) < 10 * hpx(); guides.y = Math.abs(s.y - H / 2) < 10 * hpx();
      if (guides.x) s.x = W / 2; if (guides.y) s.y = H / 2;
    } else if (g.mode === 'crop') {
      start();
      const gw = s.w, gh = s.h; // geser relatif terhadap ukuran bingkai
      const [dx, dy] = rotInv(s, x - g.x0, y - g.y0);
      s.ox = Math.max(-1, Math.min(1, g.ox - (dx / gw) * 2.2)); s.oy = Math.max(-1, Math.min(1, g.oy - (dy / gh) * 2.2));
    } else if (g.mode === 'sc') {
      start();
      const r = Math.hypot(x - s.x, y - s.y) / (g.d0 || 1);
      applyScale(s, r);
      let ang = g.r + ((Math.atan2(y - s.y, x - s.x) - g.a0) * 180) / Math.PI;
      const snapA = Math.round(ang / 45) * 45; if (Math.abs(ang - snapA) < 3) ang = snapA;
      s.r = ang;
    } else if (g.mode === 'rx' || g.mode === 'by') {
      start();
      const [dx, dy] = rotInv(s, x - g.x0, y - g.y0), a = ((g.r) * Math.PI) / 180;
      if (g.mode === 'rx') { const nw = Math.max(40, g.w + dx); s.w = nw; const sh = (nw - g.w) / 2; s.x = g.ex + Math.cos(a) * sh; s.y = g.ey + Math.sin(a) * sh; }
      else { const nh = Math.max(40, g.h + dy); s.h = nh; const sh = (nh - g.h) / 2; s.x = g.ex - Math.sin(a) * sh; s.y = g.ey + Math.cos(a) * sh; }
    }
    draw();
  });
  const rotInv = (s, dx, dy) => { const a = -((s.r || 0) * Math.PI) / 180; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };
  function applyScale(s, r) {
    r = Math.max(0.12, Math.min(8, r));
    if (s.t === 'text') { s.fs = Math.max(12, g.fs * r); fitText(s, { settings }); }
    else { s.w = Math.max(30, g.w * r); s.h = Math.max(30, g.h * r); }
  }
  const endPtr = (ev) => {
    ptrs.delete(ev.pointerId);
    if (ptrs.size === 0) {
      guides.x = guides.y = false;
      if (g && g.moved) { scheduleSave(); renderCtx(); }
      g = null; draw();
    } else if (g && g.mode === 'pinch') g = null;
  };
  cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);

  /* --- impor & isi foto --- */
  async function addPhotos(files) {
    if (!files.length) return;
    toast(`Memproses ${files.length} foto…`, 4000);
    for (const f of files) {
      let rec;
      try { rec = await importPhoto(f, { kind: 'photo', max: 1800, date: await readExifDate(f) || (f.lastModified ? new Date(f.lastModified).toISOString().slice(0, 10) : null) }); }
      catch (e) { toast('Satu foto gagal dibuka'); continue; }
      await loadBmp(rec.id, SIDE);
      await chg(() => {
        const empty = page.els.find((e) => e.t === 'photo' && !e.img);
        if (empty) { empty.img = rec.id; empty.date = rec.date; empty.zm = 1; empty.ox = 0; empty.oy = 0; sel = empty.id; }
        else {
          const w = W * 0.42, h = w * 1.0;
          const n = { id: db.uid(), t: 'photo', x: W / 2 + (Math.random() - 0.5) * W * 0.12, y: H / 2 + (Math.random() - 0.5) * H * 0.12, w, h, r: (Math.random() - 0.5) * 8, img: rec.id, date: rec.date, frame: theme().frame, zm: 1, ox: 0, oy: 0, flt: 'none' };
          if (rec.w && rec.h) { const asp = rec.w / rec.h; if (asp > 1) h && (n.h = w / Math.min(asp, 1.5)); else n.h = w / Math.max(asp, 0.7); }
          page.els.push(n); sel = n.id;
        }
      });
    }
    toast('Foto ditambahkan'); renderPanel();
  }
  async function replacePhoto(s) {
    const [f] = await pickFiles({ multiple: false }); if (!f) return;
    const rec = await importPhoto(f, { kind: 'photo', max: 1800, date: await readExifDate(f) });
    await loadBmp(rec.id, SIDE);
    chg(() => { s.img = rec.id; s.date = rec.date; s.zm = 1; s.ox = 0; s.oy = 0; });
  }
  const dateForSel = () => { const s = cur(); return (s && s.t === 'photo' && s.date) || (page.els.find((e) => e.t === 'photo' && e.date) || {}).date || todayISO(); };

  /* --- template --- */
  function applyTemplate(count, variant, withTitle) {
    chg(() => {
      const tpl = TEMPLATES[count][variant];
      if (tpl.free) withTitle = false;
      const slots = layoutSlots(tpl, W, H, withTitle);
      const photos = page.els.filter((e) => e.t === 'photo');
      photos.sort((a, b) => (b.img ? 1 : 0) - (a.img ? 1 : 0));
      const keep = photos.slice(0, slots.length);
      const extra = photos.slice(slots.length);
      const dropIds = new Set(extra.filter((e) => !e.img).map((e) => e.id));
      const slotEls = slots.map((sl, i) => {
        const e = keep[i] || emptyPhoto(sl, theme());
        e.x = sl.x + sl.w / 2; e.y = sl.y + sl.h / 2; e.w = sl.w; e.h = sl.h; e.r = sl.r || 0; e.lock = false; if (sl.fr) e.frame = sl.fr; else if (tpl.cells && ['diamond'].includes(e.frame)) e.frame = theme().frame;
        return e;
      });
      const others = page.els.filter((e) => e.t !== 'photo' || (extra.includes(e) && !dropIds.has(e.id)));
      const hasTitle = others.find((e) => e.role === 'title');
      if (withTitle && !hasTitle) others.unshift(titleEl(W, H, theme()));
      if (!withTitle && hasTitle && hasTitle.text === 'Judul halaman') others.splice(others.indexOf(hasTitle), 1);
      page.els = [...others.filter((e) => e.t !== 'photo'), ...slotEls, ...others.filter((e) => e.t === 'photo')];
      page.tpl = { c: count, v: variant, title: withTitle };
    });
  }

  /* --- tema & latar --- */
  function setBg(bg) {
    const targets = sub.scope === 'all' ? pages : [page];
    chg(async () => { for (const p of targets) { p.bg = clone(bg); if (p !== page) await db.put('pages', p); } });
  }
  async function useTheme(th) {
    const targets = sub.scope === 'all' ? pages : [page];
    await chg(async () => { for (const p of targets) { applyTheme(p, th); if (p !== page) await db.put('pages', p); } });
    if (sub.scope === 'all') { album.theme = th.id; await db.put('albums', album); }
    toast(sub.scope === 'all' ? `Tema “${th.name}” dipakai di semua halaman` : `Tema “${th.name}” dipakai`);
  }

  /* --- stiker & teks --- */
  async function addSticker(spec) {
    await chg(async () => {
      const k = W / 1000, base = W * 0.17;
      let n;
      if (spec.k === 'emoji' || spec.k === 'icon') n = { t: 'sticker', k: spec.k, v: spec.v, w: base, h: base, c: spec.k === 'icon' ? theme().accent : undefined };
      else if (spec.k === 'img') { await loadBmp(spec.img, SIDE); const b = cachedBmp(spec.img, SIDE); const asp = b ? b.width / b.height : 1; const w = W * 0.3; n = { t: 'sticker', k: 'img', img: spec.img, w, h: w / asp }; }
      else { const it = spec.paper; n = { t: 'sticker', k: 'paper', ...clone(it), w: it.w * k, h: it.h * k }; }
      Object.assign(n, { id: db.uid(), x: W / 2 + (Math.random() - 0.5) * W * 0.2, y: H / 2 + (Math.random() - 0.5) * H * 0.2, r: (Math.random() - 0.5) * 14 });
      if (n.k === 'paper' && n.v === 'tape') { n.r = (Math.random() - 0.5) * 30; }
      page.els.push(n); sel = n.id;
      if (spec.k === 'emoji' || spec.k === 'icon') {
        const arr = settings.recent[spec.k] || (settings.recent[spec.k] = []);
        const i = arr.indexOf(spec.v); if (i >= 0) arr.splice(i, 1); arr.unshift(spec.v); arr.length = Math.min(arr.length, 24);
        db.saveSettings({ recent: settings.recent });
      }
    });
  }
  function addText(kind, extra = {}) {
    return chg(() => {
      const th = theme();
      const presets = { judul: { text: 'Judul', fs: W * 0.075, y: H * 0.12 }, ket: { text: 'Keterangan', fs: W * 0.042, y: H * 0.5 } };
      const p = presets[kind] || presets.ket;
      const k = page.els.filter((e) => e.t === 'text' && e.role !== 'title').length;
      const n = { id: db.uid(), t: 'text', x: W / 2, y: Math.min(H * 0.9, p.y + (kind === 'judul' ? 0 : k * p.fs * 1.7)), w: 100, h: 50, r: 0, text: p.text, fs: Math.round(p.fs), font: th.font, c: th.tc, lab: 'none', ...extra };
      fitText(n, { settings }); page.els.push(n); sel = n.id;
    }).then(renderPanelIf);
  }
  async function addAutoDate() { addText('ket', { auto: { k: 'date', d: dateForSel() }, text: '' }); }
  async function addAutoAge() {
    const kids = settings.children;
    if (!kids.length) { toast('Tambah anak dulu di tab Profil'); return; }
    const d = dateForSel();
    const pick = async (id) => addText('ket', { auto: { k: 'age', child: id, d }, text: '' });
    if (kids.length === 1) return pick(kids[0].id);
    const m = mk(`<div class="sheet-back"><div class="sheet"><div class="sheet-grip"></div><div class="sheet-body"><h3>Umur siapa?</h3><div class="actions">${kids.map((k) => `<button class="act" data-id="${k.id}"><span>${esc(k.name)}</span></button>`).join('')}</div></div></div></div>`);
    document.body.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b || e.target === m) { m.classList.remove('on'); setTimeout(() => m.remove(), 200); if (b) pick(b.dataset.id); } });
  }

  /* --- panel --- */
  function openTool(t, s) {
    tool = t; if (s) { if (t === 'stk') sub.sticker = s; if (t === 'foto') sub.foto = s; }
    renderPanel();
  }
  const renderPanelIf = () => { if (tool) renderPanel(); };
  function renderPanel() {
    $$('.tl', root).forEach((b) => b.classList.toggle('on', b.dataset.tool === tool));
    if (!tool) { panel.hidden = true; requestAnimationFrame(fit); return; }
    const st = $('.pn-body', panel) ? $('.pn-body', panel).scrollTop : 0;
    const body = { tpl: pTpl, foto: pFoto, stk: pStk, txt: pTxt, bg: pBg }[tool]();
    panel.hidden = false;
    panel.innerHTML = `<div class="pn-head"><b>${{ tpl: 'Template', foto: 'Foto', stk: 'Stiker', txt: 'Teks', bg: 'Latar' }[tool]}</b><button class="ib sm" data-p="close">${ic('x', 20)}</button></div><div class="pn-body">${body}</div>`;
    $('.pn-body', panel).scrollTop = st;
    requestAnimationFrame(fit);
    if (tool === 'foto') fillFilterThumbs();
  }
  const seg = (items, cur2, key) => `<div class="seg">${items.map(([k, l]) => `<button class="${k === cur2 ? 'on' : ''}" data-p="${key}" data-v="${k}">${l}</button>`).join('')}</div>`;
  const swatch = (c, on, act, v) => `<button class="sw ${on ? 'on' : ''}" style="background:${c}" data-p="${act}" data-v="${c}" aria-label="${c}"></button>`;

  function miniTpl(t) {
    const hh = 100 * H / W;
    return `<div class="mt" style="aspect-ratio:${W}/${H}">${layoutSlots(t, 100, hh, true).map((s) => `<i style="left:${s.x}%;top:${(s.y / hh) * 100}%;width:${s.w}%;height:${(s.h / hh) * 100}%;${s.r ? `transform:rotate(${s.r}deg);` : ''}${s.fr === 'diamond' ? 'clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);' : ''}${s.fr === 'circle' ? 'border-radius:50%;' : ''}"></i>`).join('')}</div>`;
  }
  function pTpl() {
    const t = page.tpl || { c: 4, v: 0, title: true };
    return `<div class="chips">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="chip ${t.c === n ? 'on' : ''}" data-p="tcount" data-v="${n}">${n} foto</button>`).join('')}</div>
      <div class="tpl-grid">${TEMPLATES[t.c].map((v, i) => `<button class="tcard ${t.v === i ? 'on' : ''}" data-p="tvar" data-v="${i}">${miniTpl(v)}<span>${v.n}</span></button>`).join('')}</div>
      <label class="tog"><input type="checkbox" id="t-title" ${t.title !== false ? 'checked' : ''}><span>Sisakan ruang judul</span></label>
      <p class="hint">Foto yang sudah ada tidak hilang saat template diganti.</p>`;
  }
  function pFoto() {
    const s = cur(); const isP = s && s.t === 'photo';
    let h = `<button class="btn primary wide" data-p="addphotos">${ic('plus', 20)}<span>Tambah foto dari galeri</span></button>`;
    if (!isP) return h + `<p class="hint">Foto baru mengisi kotak kosong lebih dulu. Sentuh sebuah foto di halaman untuk mengatur bingkai, filter, dan zoom.</p>`;
    h += seg([['bingkai', 'Bingkai'], ['filter', 'Filter'], ['atur', 'Atur']], sub.foto, 'fsub');
    if (sub.foto === 'bingkai') h += `<div class="chips wrapc">${FRAMES.map(([k, n]) => `<button class="chip ${((s.frame || 'plain') === k) ? 'on' : ''}" data-p="frame" data-v="${k}">${n}</button>`).join('')}</div>
      <label class="tog"><input type="checkbox" id="f-sh" ${(s.sh === undefined ? (s.frame || 'plain') !== 'plain' : s.sh) ? 'checked' : ''}><span>Bayangan</span></label>
      ${s.frame === 'polaroid' ? `<input class="inp" id="f-cap" placeholder="Tulisan di polaroid" value="${esc(s.cap || '')}">` : ''}
      <button class="btn ghost wide" data-p="applyall">Pakai bingkai ini untuk semua foto di halaman</button>`;
    if (sub.foto === 'filter') h += `<div class="filt">${FILTERS.map(([k, n]) => `<button class="fcard ${((s.flt || 'none') === k) ? 'on' : ''}" data-p="flt" data-v="${k}"><img data-f="${k}" alt=""><span>${n}</span></button>`).join('')}</div>`;
    if (sub.foto === 'atur') h += `<label class="rng"><span>Zoom</span><input type="range" id="f-zm" min="1" max="3" step="0.02" value="${s.zm || 1}"></label>
      <div class="row"><button class="btn ghost" data-p="reset">Reset posisi</button><button class="btn ghost" data-p="cropmode">${crop ? 'Selesai geser' : 'Geser foto'}</button></div>
      <div class="row"><button class="btn ghost" data-p="replace">Ganti foto</button><button class="btn ghost danger" data-p="clearphoto">Kosongkan</button></div>`;
    return h;
  }
  let filtSrc = null;
  function fillFilterThumbs() {
    const s = cur(); if (!s || !s.img || sub.foto !== 'filter') return;
    const b = cachedBmp(s.img, SIDE); if (!b) return;
    const sm = document.createElement('canvas'); const r = 72 / Math.max(b.width, b.height);
    sm.width = Math.round(b.width * r); sm.height = Math.round(b.height * r); sm.getContext('2d').drawImage(b, 0, 0, sm.width, sm.height);
    $$('img[data-f]', panel).forEach((im) => { im.src = applyFilter(sm, im.dataset.f === 'none' ? '' : im.dataset.f).toDataURL('image/jpeg', 0.7); });
  }
  const iconSvg = (n, c) => `<svg viewBox="0 0 256 256" width="30" height="30" fill="${c}"><path d="${iconD(n)}"/></svg>`;
  function pStk() {
    let h = seg([['emoji', 'Emoji'], ['ikon', 'Ikon'], ['kertas', 'Kertas'], ['punya', 'Punyaku']], sub.sticker, 'ssub');
    if (sub.sticker === 'emoji') {
      const cats = [{ name: 'Terakhir', list: settings.recent.emoji || [] }, ...EMOJI].filter((c, i) => i > 0 || c.list.length);
      if (sub.emojiCat >= cats.length) sub.emojiCat = 0;
      h += `<div class="chips scroll">${cats.map((c, i) => `<button class="chip ${i === sub.emojiCat ? 'on' : ''}" data-p="ecat" data-v="${i}">${c.name}</button>`).join('')}</div>
        <div class="egrid">${cats[sub.emojiCat].list.map((e) => `<button data-p="emoji" data-v="${e}">${e}</button>`).join('')}</div>`;
    } else if (sub.sticker === 'ikon') {
      const s = cur(); const isIcon = s && s.t === 'sticker' && s.k === 'icon';
      const cats = Object.keys(ICONS); const rec = settings.recent.icon || [];
      const all = rec.length ? ['Terakhir', ...cats] : cats;
      if (sub.iconCat >= all.length) sub.iconCat = 0;
      const nm = all[sub.iconCat]; const list = nm === 'Terakhir' ? rec : Object.keys(ICONS[nm]);
      const col = isIcon ? s.c : theme().accent;
      if (isIcon) h += `<div class="swrow">${[...COLORS, ...PASTELS.slice(0, 8)].map((c) => swatch(c, s.c === c, 'iconc')).join('')}</div>`;
      h += `<div class="chips scroll">${all.map((c, i) => `<button class="chip ${i === sub.iconCat ? 'on' : ''}" data-p="icat" data-v="${i}">${c}</button>`).join('')}</div>
        <div class="igrid">${list.map((n) => `<button data-p="icon" data-v="${n}">${iconSvg(n, col)}</button>`).join('')}</div>`;
    } else if (sub.sticker === 'kertas') {
      h += PAPERS.map((p, pi) => `<h4>${p.name}</h4><div class="pgrid">${p.items.map((it, ii) => `<button data-p="paper" data-v="${pi}.${ii}">${paperThumb(it)}</button>`).join('')}</div>`).join('');
    } else {
      h += `<button class="btn primary wide" data-p="addown">${ic('plus', 20)}<span>Tambah stiker PNG sendiri</span></button><div class="ogrid" id="ogrid"><p class="hint">Memuat…</p></div>`;
      loadOwn();
    }
    return h;
  }
  function paperThumb(it) {
    const c = document.createElement('canvas'); const w = 120, h = Math.max(40, Math.round(120 * it.h / it.w)); c.width = w * 2; c.height = h * 2;
    const x = c.getContext('2d'); x.scale(2, 2); x.translate(w / 2, h / 2);
    const k = Math.min((w - 8) / it.w, (h - 8) / it.h); x.scale(k, k);
    drawEl(x, { t: 'sticker', k: 'paper', ...it, x: 0, y: 0, r: 0 }, { s: k * 2, side: SIDE, getBmp: () => null, settings });
    return `<img src="${c.toDataURL()}" alt="">`;
  }
  async function loadOwn() {
    const list = (await db.all('blobs')).filter((b) => b.kind === 'sticker');
    const box = $('#ogrid', panel); if (!box) return;
    box.innerHTML = list.length ? list.map((b) => `<button data-p="own" data-v="${b.id}"><img src="${URL.createObjectURL(b.blob)}" alt=""></button>`).join('') : `<p class="hint">Belum ada. Pilih gambar PNG (sebaiknya berlatar transparan) dan akan tersimpan di sini.</p>`;
  }
  function pTxt() {
    const s = cur(); const isT = s && s.t === 'text';
    let h = `<div class="chips wrapc"><button class="chip" data-p="addtxt" data-v="judul">${ic('plus', 16)} Judul</button><button class="chip" data-p="addtxt" data-v="ket">${ic('plus', 16)} Keterangan</button><button class="chip" data-p="adddate">${ic('calendar-blank', 16)} Tanggal otomatis</button><button class="chip" data-p="addage">${ic('baby', 16)} Umur otomatis</button></div>`;
    if (!isT) return h + `<p class="hint">Tambahkan teks, lalu sentuh teksnya di halaman untuk mengubah font, warna, dan gaya label.</p>`;
    h += `<label class="rng"><span>Ukuran</span><input type="range" id="t-fs" min="20" max="${Math.round(W * 0.2)}" value="${Math.round(s.fs)}"></label>`;
    h += `<h4>Font</h4>` + FONT_GROUPS.map((gr) => `<div class="fgroup"><small>${gr.name}</small><div class="chips scroll">${gr.fonts.map(([f]) => `<button class="chip font ${s.font === f ? 'on' : ''}" style="font-family:'${f}'" data-p="font" data-v="${f}">${f}</button>`).join('')}</div></div>`).join('');
    h += `<h4>Warna teks</h4><div class="swrow">${COLORS.map((c) => swatch(c, s.c === c, 'tcol')).join('')}</div>`;
    h += `<h4>Gaya label</h4><div class="chips">${[['none', 'Tanpa'], ['paper', 'Kertas'], ['tape', 'Tape'], ['pill', 'Pil']].map(([k, n]) => `<button class="chip ${(s.lab || 'none') === k ? 'on' : ''}" data-p="lab" data-v="${k}">${n}</button>`).join('')}</div>`;
    if (s.lab && s.lab !== 'none') h += `<div class="swrow">${PASTELS.map((c) => swatch(c, s.lc === c, 'lcol')).join('')}</div>`;
    h += `<label class="tog"><input type="checkbox" id="t-ol" ${s.ol ? 'checked' : ''}><span>Garis tepi putih</span></label>`;
    return h;
  }
  function pBg() {
    let h = `<div class="scope">${seg([['one', 'Halaman ini'], ['all', 'Semua halaman']], sub.scope, 'scope')}</div>`;
    h += seg([['tema', 'Tema'], ['warna', 'Warna'], ['motif', 'Motif'], ['kertas', 'Kertas'], ['foto', 'Foto']], sub.bg, 'bsub');
    const th = (bg) => `<img src="${bgThumb(bg, 84, 112)}" alt="">`;
    if (sub.bg === 'tema') h += `<div class="bgrid">${THEMES.map((t) => `<button class="bcard ${album.theme === t.id ? 'on' : ''}" data-p="theme" data-v="${t.id}">${th(t.bg)}<span>${t.name}</span></button>`).join('')}</div>`;
    if (sub.bg === 'warna') h += `<h4>Warna</h4><div class="swrow">${PASTELS.concat(COLORS).map((c) => swatch(c, page.bg.t === 'color' && page.bg.c === c, 'bgcol')).join('')}</div>
      <h4>Gradasi</h4><div class="bgrid">${GRADIENTS.map(([a, b], i) => `<button class="bcard" data-p="bggrad" data-v="${i}">${th({ t: 'grad', a, b })}</button>`).join('')}</div>`;
    if (sub.bg === 'motif' || sub.bg === 'kertas') h += PATTERNS.filter((p) => p.tab === sub.bg).map((p) => `<h4>${p.name}</h4><div class="bgrid">${p.v.map(([fg, bg], i) => `<button class="bcard" data-p="bgpat" data-v="${p.id}.${i}">${th({ t: 'pat', id: p.id, fg, bg })}</button>`).join('')}</div>`).join('');
    if (sub.bg === 'foto') h += `<button class="btn primary wide" data-p="bgphoto">${ic('image', 20)}<span>Pakai fotoku sebagai latar</span></button>${page.bg.t === 'photo' ? `<label class="rng"><span>Pudarkan</span><input type="range" id="b-dim" min="0" max="0.7" step="0.02" value="${page.bg.dim || 0}"></label>` : ''}`;
    return h;
  }

  /* --- event panel --- */
  panel.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-p]'); if (!b) return;
    const a = b.dataset.p, v = b.dataset.v, s = cur();
    switch (a) {
      case 'close': tool = null; return renderPanel();
      case 'tcount': { const t = page.tpl || { v: 0, title: true }; return applyTemplate(+v, 0, t.title !== false), sleep(0).then(renderPanel); }
      case 'tvar': return applyTemplate(page.tpl.c, +v, page.tpl.title !== false), sleep(0).then(renderPanel);
      case 'addphotos': return addPhotos(await pickFiles());
      case 'fsub': sub.foto = v; return renderPanel();
      case 'frame': return chg(() => { s.frame = v; delete s.sh; }).then(renderPanel);
      case 'applyall': return chg(() => { page.els.forEach((e) => { if (e.t === 'photo') { e.frame = s.frame; delete e.sh; } }); toast('Bingkai dipakai di semua foto'); });
      case 'flt': return chg(() => { s.flt = v; }).then(renderPanel);
      case 'reset': return chg(() => { s.zm = 1; s.ox = 0; s.oy = 0; }).then(renderPanel);
      case 'cropmode': crop = !crop; draw(); renderCtx(); return renderPanel();
      case 'replace': return replacePhoto(s);
      case 'clearphoto': return chg(() => { s.img = null; crop = false; }).then(renderPanel);
      case 'ssub': sub.sticker = v; return renderPanel();
      case 'ecat': sub.emojiCat = +v; return renderPanel();
      case 'icat': sub.iconCat = +v; return renderPanel();
      case 'emoji': return addSticker({ k: 'emoji', v });
      case 'icon': return addSticker({ k: 'icon', v });
      case 'iconc': return chg(() => { s.c = v; }).then(renderPanel);
      case 'paper': { const [pi, ii] = v.split('.').map(Number); return addSticker({ k: 'paper', paper: PAPERS[pi].items[ii] }); }
      case 'addown': {
        const files = await pickFiles({ accept: 'image/png,image/webp,image/*' });
        for (const f of files) { try { await importPhoto(f, { kind: 'sticker', max: 800 }); } catch (e) { toast('Gambar gagal dibuka'); } }
        return renderPanel();
      }
      case 'own': return addSticker({ k: 'img', img: v });
      case 'addtxt': return addText(v);
      case 'adddate': return addAutoDate();
      case 'addage': return addAutoAge();
      case 'font': return chg(() => { s.font = v; fitText(s, { settings }); }).then(renderPanel);
      case 'tcol': return chg(() => { s.c = v; }).then(renderPanel);
      case 'lab': return chg(() => { s.lab = v; if (v !== 'none' && !s.lc) s.lc = PASTELS[0]; fitText(s, { settings }); }).then(renderPanel);
      case 'lcol': return chg(() => { s.lc = v; }).then(renderPanel);
      case 'scope': sub.scope = v; return renderPanel();
      case 'bsub': sub.bg = v; return renderPanel();
      case 'theme': return useTheme(THEMES.find((t) => t.id === v)).then(renderPanel);
      case 'bgcol': return setBg({ t: 'color', c: v });
      case 'bggrad': { const [x, y] = GRADIENTS[+v]; return setBg({ t: 'grad', a: x, b: y }); }
      case 'bgpat': { const [id, i] = v.split('.'); const p = PATTERNS.find((q) => q.id === id); const [fg, bg] = p.v[+i]; return setBg({ t: 'pat', id, fg, bg }); }
      case 'bgphoto': {
        const [f] = await pickFiles({ multiple: false }); if (!f) return;
        const rec = await importPhoto(f, { kind: 'photo', max: 1600 }); await loadBmp(rec.id, SIDE);
        await setBg({ t: 'photo', img: rec.id, dim: 0.15 }); return renderPanel();
      }
    }
  });
  panel.addEventListener('input', (ev) => {
    const id = ev.target.id, s = cur();
    if (id === 'f-zm' && s) chg(() => { s.zm = +ev.target.value; }, true);
    if (id === 't-fs' && s) chg(() => { s.fs = +ev.target.value; fitText(s, { settings }); }, true);
    if (id === 'b-dim') chg(() => { page.bg.dim = +ev.target.value; }, true);
    if (id === 'f-cap' && s) chg(() => { s.cap = ev.target.value; }, true);
  });
  panel.addEventListener('change', (ev) => {
    const id = ev.target.id, s = cur();
    if (id === 'f-sh' && s) chg(() => { s.sh = ev.target.checked; });
    if (id === 't-ol' && s) chg(() => { s.ol = ev.target.checked; });
    if (id === 't-title') { const t = page.tpl || { c: 4, v: 0 }; applyTemplate(t.c, t.v, ev.target.checked); }
  });

  /* --- event umum --- */
  $root.addEventListener('click', async (ev) => {
    const t = ev.target.closest('[data-tool]');
    if (t) { tool = tool === t.dataset.tool ? null : t.dataset.tool; return renderPanel(); }
    const c = ev.target.closest('[data-c]'); if (c) return ctxAction(c.dataset.c);
    const a = ev.target.closest('[data-a]'); if (!a) return;
    switch (a.dataset.a) {
      case 'back': await flush(); releaseAll(SIDE); window.removeEventListener('resize', fit); ro.disconnect(); return onExit(ci);
      case 'prev': return goPage(ci - 1);
      case 'next': if (ci === pages.length - 1) return addPage(); return goPage(ci + 1);
      case 'undo': if (undo.length) { redo.push(snap()); restore(undo.pop()); syncUR(); after(); renderPanelIf(); } return;
      case 'redo': if (redo.length) { undo.push(snap()); restore(redo.pop()); syncUR(); after(); renderPanelIf(); } return;
      case 'export': await flush(); return onExit(ci, 'export');
    }
  });

  const ro = new ResizeObserver(() => fit()); ro.observe(stage);
  window.addEventListener('resize', fit);
  await prepare(page, SIDE);
  $('#pgl', root).textContent = `Halaman ${ci + 1}/${pages.length}`;
  syncUR(); renderCtx(); fit();
  if (!pages.some((p) => (p.els || []).some((e) => e.img))) { tool = 'foto'; renderPanel(); }
  return { flush };
}
