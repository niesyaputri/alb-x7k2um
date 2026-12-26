// Auto Album: banyak foto sekaligus ditata otomatis jadi album per tanggal.
import * as db from './db.js';
import { pageSize, SIZES, THEMES, TEMPLATES, layoutSlots, fmtDate, MONTHS_ID, PASTELS } from './data.js';
import { PATTERNS, bgThumb } from './bg.js';
import { importPhoto, pageThumb, fitText, releaseAll, ensureFonts } from './render.js';
import { readExifDateTime } from './exif.js';
import { themeOf, emptyPhoto, titleEl } from './editor.js';
import { $, $$, el, esc, ic, toast, sheet, pickFiles, sleep } from './ui.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const DECOR = {
  default: ['💖', '🌸', '⭐', '✨', '🎀', '🌷', '🦋', '🌈', '💕', '🌼', '☁️', '🐣'],
  night: ['⭐', '🌙', '✨', '💫', '🌟'], ramadan: ['🌙', '⭐', '✨', '🕌', '🤲'], lebaran: ['🌙', '⭐', '✨', '🤲', '💚'],
  school: ['✏️', '📚', '🎒', '⭐', '🖍️', '🏆'], school2: ['✏️', '📚', '🎒', '⭐', '🖍️'], party: ['🎈', '🎉', '🎂', '🎁', '🥳'], birthday: ['🎈', '🎉', '🎂', '🎁', '🥳'],
  garden: ['🌸', '🌷', '🌼', '🦋', '🌿'], forest: ['🌿', '🍃', '🌳', '🍀', '🦋'], ocean: ['🌊', '🐚', '🐠', '⛵', '☀️'], sky: ['☁️', '🌈', '☀️', '🎈', '🕊️'],
  baby: ['🍼', '🧸', '🐣', '🎀', '💗'], babyblue: ['🍼', '🧸', '🐣', '⭐', '💙'], galaxy: ['🪐', '⭐', '✨', '🌙', '💫'],
};
const ageOK = (k) => k && k.birth;
const monthLabel = (iso) => { const [y, m] = iso.split('-').map(Number); return `${MONTHS_ID[m - 1]} ${y}`; };
function rangeLabel(a, b) {
  if (!a) return '';
  if (!b || a === b) return fmtDate(a);
  const [ya, ma] = a.split('-').map(Number), [yb, mb] = b.split('-').map(Number);
  if (ya === yb && ma === mb) return `${+a.slice(8)}–${+b.slice(8)} ${MONTHS_ID[ma - 1]} ${ya}`;
  if (ya === yb) return `${MONTHS_ID[ma - 1]} – ${MONTHS_ID[mb - 1]} ${ya}`;
  return `${monthLabel(a)} – ${monthLabel(b)}`;
}

/* ---------- Langkah 1: pilih foto ---------- */
export async function autoAlbumFlow(settings, done) {
  const s = sheet(`<div class="auto-hero">${ic('sparkle', 40)}</div><h3>Auto Album</h3>
    <p class="muted">Pilih banyak foto sekaligus. MemoriKu mengurutkan menurut tanggal foto, mengelompokkan per hari atau per bulan, lalu menata halamannya lengkap dengan judul, umur anak, dan hiasan.</p>
    <ol class="steps"><li>Pilih foto (boleh puluhan sampai ratusan).</li><li>Atur pilihan: kelompok, tema, anak.</li><li>Album jadi, semua halaman tetap bisa diubah.</li></ol>
    <button class="btn primary wide" data-pick>${ic('images', 20)}<span>Pilih foto</span></button>`);
  s.root.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-pick]')) return;
    const files = (await pickFiles()).filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name));
    if (!files.length) return;
    s.close();
    const prog = progress('Membaca tanggal foto…');
    const items = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      let dt = await readExifDateTime(f);
      if (!dt && f.lastModified) { const d = new Date(f.lastModified); dt = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19); }
      items.push({ f, dt, exif: !!dt, i });
      if (i % 10 === 0) prog.set(i / files.length, `Membaca tanggal foto ${i + 1} dari ${files.length}…`);
    }
    prog.close();
    items.sort((a, b) => (a.dt || '9999').localeCompare(b.dt || '9999') || a.i - b.i);
    optionsSheet(items, settings, done);
  });
}

/* ---------- Langkah 2: pilihan ---------- */
function optionsSheet(items, settings, done) {
  const dates = items.map((x) => x.dt && x.dt.slice(0, 10)).filter(Boolean);
  const days = new Set(dates).size, months = new Set(dates.map((d) => d.slice(0, 7))).size;
  const first = dates[0], last = dates[dates.length - 1];
  const kids = settings.children || [];
  const st = {
    name: '', group: days > 40 ? 'month' : 'day', per: 'mix', kind: kids.length ? 'child' : 'family', kids: new Set(kids.length === 1 ? [kids[0].id] : []),
    theme: 'pastel', vary: true, cover: true, age: true, date: true, deco: true, size: 'r34', orient: 'port',
  };
  const autoName = () => {
    const nm = [...st.kids].map((id) => (kids.find((k) => k.id === id) || {}).name).filter(Boolean).join(' & ');
    return [nm || 'Kenangan', rangeLabel(first, last)].filter(Boolean).join(' · ');
  };
  const s = sheet('', { cls: 'tall' });
  const chip = (attr, val, cur, label) => `<button class="chip ${cur ? 'on' : ''}" data-${attr}="${val}">${label}</button>`;
  const tog = (id, on, label) => `<label class="tog"><input type="checkbox" data-t="${id}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
  const draw = () => {
    const keepScroll = $('.sheet', s.root).scrollTop;
    s.body.innerHTML = `<h3>Atur Auto Album</h3>
      <div class="sumbox">${ic('images', 22)}<div><b>${items.length} foto</b><small>${first ? rangeLabel(first, last) + ' · ' + days + ' hari · ' + months + ' bulan' : 'Tanggal foto tidak terbaca, foto diurutkan sesuai pilihan'}</small></div></div>
      <label class="lbl">Nama album</label><input class="inp" id="aan" placeholder="${esc(autoName())}" value="${esc(st.name)}">
      <h4>Kelompokkan foto</h4><div class="chips wrapc">${chip('g', 'day', st.group === 'day', 'Per hari')}${chip('g', 'month', st.group === 'month', 'Per bulan')}${chip('g', 'none', st.group === 'none', 'Tanpa kelompok')}</div>
      <h4>Foto per halaman</h4><div class="chips wrapc">${chip('p', 'mix', st.per === 'mix', 'Campur otomatis')}${[1, 2, 3, 4, 6].map((n) => chip('p', n, st.per === n, n + ' foto')).join('')}</div>
      <h4>Jenis album</h4><div class="chips wrapc">${chip('k', 'child', st.kind === 'child', 'Anak')}${chip('k', 'together', st.kind === 'together', 'Bareng')}${chip('k', 'family', st.kind === 'family', 'Keluarga')}</div>
      ${kids.length ? `<h4>Anak di foto</h4><div class="chips wrapc">${kids.map((k) => chip('kid', k.id, st.kids.has(k.id), esc(k.name))).join('')}</div>` : `<p class="hint">Isi profil anak di tab Anak supaya label umur otomatis bisa dipasang.</p>`}
      <h4>Tema</h4><div class="bgrid">${THEMES.map((t) => `<button class="bcard ${st.theme === t.id ? 'on' : ''}" data-th="${t.id}"><img src="${bgThumb(t.bg, 84, 112)}" alt=""><span>${t.name}</span></button>`).join('')}</div>
      <h4>Hiasan otomatis</h4>
      ${tog('cover', st.cover, 'Halaman sampul di depan')}
      ${tog('vary', st.vary, 'Warna latar berganti tiap kelompok')}
      ${st.kids.size ? tog('age', st.age, 'Label umur anak di tiap halaman') : ''}
      ${tog('date', st.date, st.group === 'day' ? 'Tanggal di judul halaman' : 'Label tanggal di tiap halaman')}
      ${tog('deco', st.deco, 'Stiker hiasan kecil')}
      <h4>Ukuran halaman</h4><div class="chips wrapc">${Object.entries(SIZES).map(([k, v]) => chip('sz', k, st.size === k, v.name)).join('')}${chip('or', 'port', st.orient === 'port', 'Potret')}${chip('or', 'land', st.orient === 'land', 'Lanskap')}</div>
      <p class="hint">Perkiraan: ${estimatePages(items, st)} halaman. Semua halaman tetap bisa diubah setelah jadi.</p>
      <div class="sheet-foot"><button class="btn primary wide" data-build>${ic('sparkle', 20)}<span>Buat album otomatis</span></button></div>`;
    $('.sheet', s.root).scrollTop = keepScroll;
  };
  draw();
  s.root.addEventListener('input', (e) => { if (e.target.id === 'aan') st.name = e.target.value; });
  s.root.addEventListener('change', (e) => { const t = e.target.dataset.t; if (t) { st[t] = e.target.checked; } });
  s.root.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.g) st.group = d.g; else if (d.p) st.per = d.p === 'mix' ? 'mix' : +d.p; else if (d.k) st.kind = d.k;
    else if (d.kid) { st.kids.has(d.kid) ? st.kids.delete(d.kid) : st.kids.add(d.kid); if (st.kids.size > 1 && st.kind === 'child') st.kind = 'together'; }
    else if (d.th) st.theme = d.th; else if (d.sz) st.size = d.sz; else if (d.or) st.orient = d.or;
    else if (d.build !== undefined) {
      s.close();
      const name = st.name.trim() || autoName();
      try { const id = await build(items, { ...st, name }, settings); done(id); }
      catch (err) { console.error(err); toast('Auto Album gagal: memori HP penuh? Coba dengan foto lebih sedikit.'); }
      return;
    } else return;
    draw();
  });
}

/* ---------- Pengelompokan & pembagian halaman ---------- */
function groupItems(items, mode) {
  if (mode === 'none') return [{ key: null, items }];
  const out = [], map = new Map();
  for (const it of items) {
    const k = it.dt ? (mode === 'day' ? it.dt.slice(0, 10) : it.dt.slice(0, 7)) : 'x';
    if (!map.has(k)) { const g = { key: k === 'x' ? null : k, items: [] }; map.set(k, g); out.push(g); }
    map.get(k).items.push(it);
  }
  // gabungkan hari yang hanya punya satu foto dengan hari sebelumnya di bulan yang sama
  if (mode === 'day') {
    const merged = [];
    for (const g of out) {
      const prev = merged[merged.length - 1];
      if (prev && g.key && prev.key && g.items.length === 1 && prev.items.length < 4 && prev.key.slice(0, 7) === g.key.slice(0, 7)) { prev.items.push(...g.items); prev.end = g.key; }
      else merged.push(g);
    }
    return merged;
  }
  return out;
}
function chunk(n, per) {
  if (per !== 'mix') {
    const out = []; let r = n;
    while (r > 0) { out.push(Math.min(per, r)); r -= per; }
    if (out.length > 1 && out[out.length - 1] <= per / 2 && out[out.length - 2] + out[out.length - 1] <= 6) out[out.length - 2] += out.pop();
    return out;
  }
  if (n <= 5) return [n];
  if (n === 6) return [2, 4];
  const out = [3]; let r = n - 3;
  while (r > 0) { out.push(Math.min(4, r)); r -= 4; }
  const lastN = out[out.length - 1];
  if (lastN === 1) { out.pop(); out[out.length - 1] += 1; }
  else if (lastN === 2 && out.length > 2) { out.pop(); out[out.length - 1] += 2; }
  return out;
}
function estimatePages(items, st) {
  return groupItems(items, st.group).reduce((a, g) => a + chunk(g.items.length, st.per).length, 0) + (st.cover ? 1 : 0);
}

/* ---------- Pilih template yang cocok dengan bentuk foto ---------- */
function pickTemplate(count, aspects, W, H, { allowFree, prevKey, rnd, withTitle = true }) {
  const list = TEMPLATES[Math.max(1, Math.min(6, count))] || [];
  let best = null;
  list.forEach((tpl, v) => {
    if (tpl.free && !allowFree) return;
    const slots = layoutSlots(tpl, W, H, withTitle && !tpl.free);
    if (slots.length !== count) return;
    const sa = slots.map((sl, i) => ({ i, a: sl.w / sl.h })).sort((x, y) => x.a - y.a);
    const pa = aspects.map((a, i) => ({ i, a })).sort((x, y) => x.a - y.a);
    let cost = 0; const map = [];
    sa.forEach((sl, k) => { cost += Math.abs(Math.log(sl.a / pa[k].a)); map[sl.i] = pa[k].i; });
    cost /= count;
    if (tpl.free) cost += 0.25;
    if (`${count}.${v}` === prevKey) cost += 0.6;
    cost += rnd() * 0.35;
    if (!best || cost < best.cost) best = { tpl, v, slots, map, cost };
  });
  return best;
}

/* ---------- Langkah 3: membuat album ---------- */
async function build(items, st, settings) {
  await ensureFonts();
  const album = { id: db.uid(), name: st.name, kind: st.kind, childIds: [...st.kids], size: st.size, orient: st.orient, theme: st.theme, created: Date.now(), updated: Date.now(), auto: true };
  const [W, H] = pageSize(album);
  const theme = themeOf(st.theme);
  const prog = progress('Menyiapkan foto…');
  // impor foto satu per satu agar memori HP aman
  const recs = [];
  for (let i = 0; i < items.length; i++) {
    prog.set((i / items.length) * 0.75, `Menyimpan foto ${i + 1} dari ${items.length}…`);
    try {
      const it = items[i];
      const r = await importPhoto(it.f, { kind: 'photo', max: 1800, date: it.dt ? it.dt.slice(0, 10) : null });
      recs.push({ id: r.id, w: r.w, h: r.h, date: r.date, it });
    } catch (e) { /* lewati foto yang gagal dibuka */ }
  }
  if (!recs.length) { prog.close(); throw new Error('tidak ada foto'); }
  await db.put('albums', album);
  const byItem = new Map(recs.map((r) => [r.it, r]));
  const groups = groupItems(items, st.group).map((g) => ({ ...g, recs: g.items.map((it) => byItem.get(it)).filter(Boolean) })).filter((g) => g.recs.length);

  const R = rngSeed(recs.length * 7 + 3);
  const kidList = (settings.children || []).filter((k) => st.kids.has(k.id) && ageOK(k));
  const pat = theme.bg.t === 'pat' ? PATTERNS.find((p) => p.id === theme.bg.id) : null;
  const decor = DECOR[theme.id] || DECOR.default;
  const pages = [];
  let prevKey = '';

  const addBottomLabels = (page, d) => {
    const labels = [];
    if (st.age && kidList.length && d) for (const k of kidList) labels.push({ auto: { k: 'age', child: k.id, d } });
    if (st.date && st.group !== 'day' && d) labels.push({ auto: { k: 'date', d } });
    if (!labels.length) return;
    const fs = Math.round(Math.min(W, H) * 0.04), y = H - H * 0.055;
    const els = labels.map((l) => { const e = { id: db.uid(), t: 'text', x: 0, y, w: 10, h: 10, r: 0, text: '', fs, font: theme.font, c: theme.tc, lab: 'pill', lc: '#FFFFFF', ...l }; fitText(e, { settings }); return e; });
    const gap = fs * 0.6, total = els.reduce((a, e) => a + e.w, 0) + gap * (els.length - 1);
    let x = W / 2 - total / 2;
    for (const e of els) { e.x = x + e.w / 2; x += e.w + gap; }
    if (total > W * 0.94) { els.forEach((e, i) => { e.x = W / 2; e.y = y - (els.length - 1 - i) * fs * 1.9; }); }
    page.els.push(...els);
  };
  const addDecor = (page, titleW) => {
    if (!st.deco) return;
    const sz = Math.min(W, H) * 0.085, off = Math.min(W * 0.42, titleW / 2 + sz * 0.9);
    const picks = [decor[Math.floor(R() * decor.length)], decor[Math.floor(R() * decor.length)]];
    [-1, 1].forEach((sd, i) => page.els.push({ id: db.uid(), t: 'sticker', k: 'emoji', v: picks[i], x: W / 2 + sd * off, y: H * 0.068, w: sz, h: sz, r: (R() - 0.5) * 30 }));
  };
  const mkPage = (bg) => ({ id: db.uid(), albumId: album.id, idx: pages.length, bg, tpl: null, els: [], thumb: null });

  // sampul
  if (st.cover) {
    const hero = recs.reduce((b, r) => (Math.abs(r.w / r.h - W / H) < Math.abs(b.w / b.h - W / H) ? r : b), recs[0]);
    const p = mkPage(clone(theme.bg));
    const tpl = TEMPLATES[1][1];
    const sl = layoutSlots(tpl, W, H, true)[0];
    const ph = emptyPhoto(sl, theme); Object.assign(ph, { img: hero.id, date: hero.date, frame: theme.frame === 'diamond' ? 'polaroid' : theme.frame });
    const t = titleEl(W, H, theme, st.name); t.fs = Math.round(Math.min(W, H) * 0.075); t.y = H * 0.075; fitText(t, { settings });
    if (t.w > W * 0.72) { t.fs = Math.round(t.fs * (W * 0.72) / t.w); fitText(t, { settings }); }
    p.els.push(ph, t);
    const sub = rangeLabel(recs[0].date, recs[recs.length - 1].date);
    if (sub && !st.name.includes(sub)) { const e = { id: db.uid(), t: 'text', x: W / 2, y: H - H * 0.075, w: 10, h: 10, r: 0, text: sub, fs: Math.round(Math.min(W, H) * 0.04), font: theme.font, c: theme.tc, lab: 'paper', lc: '#FFFFFF' }; fitText(e, { settings }); p.els.push(e); }
    p.tpl = { c: 1, v: 1, title: true };
    if (st.deco) addDecor(p, t.w);
    pages.push(p);
  }

  groups.forEach((g, gi) => {
    let bg = clone(theme.bg);
    if (st.vary && pat && pat.v.length > 1) { const v = pat.v[gi % pat.v.length]; bg = { t: 'pat', id: pat.id, fg: v[0], bg: v[1] }; if (gi === 0) bg = clone(theme.bg); }
    const label = !g.key ? (st.group === 'none' ? st.name : 'Kenangan lainnya')
      : st.group === 'day' ? (g.end ? rangeLabel(g.key, g.end) : fmtDate(g.key)) : monthLabel(g.key + '-01');
    const counts = chunk(g.recs.length, st.per);
    let k = 0;
    counts.forEach((n, ci) => {
      const rs = g.recs.slice(k, k + n); k += n;
      const allowFree = ci > 0 && st.per === 'mix' && n >= 2 && n <= 6;
      const txt = st.group === 'day' && !st.date ? (ci === 0 ? 'Hari yang seru' : '') : (ci === 0 || st.group !== 'none' ? label : '');
      const pick = pickTemplate(n, rs.map((r) => r.w / r.h), W, H, { allowFree, prevKey, rnd: R, withTitle: !!txt });
      const p = mkPage(clone(bg));
      if (!pick) return;
      prevKey = `${n}.${pick.v}`;
      const hasTitle = !!txt && !pick.tpl.free;
      p.tpl = { c: n, v: pick.v, title: hasTitle };
      pick.slots.forEach((sl, si) => {
        const r = rs[pick.map[si]];
        const ph = emptyPhoto(sl, theme);
        Object.assign(ph, { img: r.id, date: r.date });
        if (!sl.fr && ph.frame === 'diamond') ph.frame = 'polaroid';
        p.els.push(ph);
      });
      const firstDate = (rs.find((r) => r.date) || {}).date || null;
      if (hasTitle) { const t = titleEl(W, H, theme, txt); if (t.w > W * 0.72) { t.fs = Math.round(t.fs * (W * 0.72) / t.w); fitText(t, { settings }); } p.els.unshift(t); if (ci === 0) addDecor(p, t.w); }
      addBottomLabels(p, firstDate);
      pages.push(p);
    });
  });

  pages.forEach((p, i) => { p.idx = i; });
  for (let i = 0; i < pages.length; i++) {
    prog.set(0.75 + (i / pages.length) * 0.25, `Menata halaman ${i + 1} dari ${pages.length}…`);
    try { pages[i].thumb = await pageThumb(pages[i], W, H, settings, 340); } catch (e) { /* gambar mini dibuat nanti */ }
    await db.put('pages', pages[i]);
    if (i % 4 === 3) releaseAll(500);
  }
  releaseAll(500);
  db.requestPersist();
  prog.close();
  toast(`Album jadi: ${pages.length} halaman dari ${recs.length} foto`, 3200);
  return album.id;
}

/* ---------- Pembantu ---------- */
function rngSeed(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function progress(text) {
  const root = el(`<div class="busy"><div class="busy-in">${ic('sparkle', 38)}<h3>Auto Album</h3><p class="muted" id="bt">${esc(text)}</p><div class="prog"><i id="bp" style="width:0%"></i></div><small class="muted">Biarkan aplikasi tetap terbuka.</small></div></div>`);
  document.body.appendChild(root);
  return {
    set(f, t) { $('#bp', root).style.width = Math.round(f * 100) + '%'; if (t) $('#bt', root).textContent = t; },
    close() { root.remove(); },
  };
}
