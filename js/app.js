// MemoriKu: router, layar utama, album, profil, pengaturan, export, slideshow, kunci PIN, backup.
import * as db from './db.js';
import { pageSize, SIZES, PDF_PT, THEMES, fmtAge, fmtDate, todayISO } from './data.js';
import { bgThumb } from './bg.js';
import { renderToCanvas, pageThumb, prepare, releaseAll } from './render.js';
import { openEditor, newPage, pageStyle, applyStyle, themeOf } from './editor.js';
import { makePdf } from './pdf.js';
import { autoAlbumFlow } from './auto.js';
import { $, $$, el, esc, ic, toast, sheet, confirmBox, askText, actionSheet, shareFiles, downloadBlob, fmtBytes, sleep, pickFiles } from './ui.js';

const view = () => $('#view');
const nav = () => $('#nav');
let copiedStyle = null;
let settings;
const BACKUP_DAYS = 30;

/* ---------- Mulai ---------- */
async function boot() {
  settings = await db.settings();
  nav().innerHTML = '';
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (settings.pinHash && hiddenAt && Date.now() - hiddenAt > 45000) showLock();
  });
  if (settings.pinHash) await showLock(true);
  await route();
  if ('serviceWorker' in navigator) {
    const hadSW = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  }
  if (!settings.seenIntro) intro();
}
let hiddenAt = 0;

function go(h) { if (location.hash === h) route(); else location.hash = h; }

async function route() {
  const h = location.hash.replace(/^#\/?/, '') || '';
  const [p, a, b] = h.split('/');
  releaseAll(500);
  if (p === 'album' && a) return albumScreen(a);
  if (p === 'edit' && a) return editScreen(a, +b || 0);
  if (p === 'anak') return profileScreen();
  if (p === 'atur') return settingsScreen();
  return homeScreen();
}
function setNav(active) {
  const n = nav();
  if (!active) { n.innerHTML = ''; n.className = ''; return; }
  n.className = 'on';
  n.innerHTML = `<div class="navbar">
    <button class="nv ${active === 'home' ? 'on' : ''}" data-go="#/">${ic('book-open', 24, active === 'home')}<span>Album</span></button>
    <button class="nv ${active === 'anak' ? 'on' : ''}" data-go="#/anak">${ic('users-three', 24, active === 'anak')}<span>Anak</span></button>
    <button class="nv-plus" data-new="1" aria-label="Album baru">${ic('plus', 28)}</button>
    <button class="nv ${active === 'atur' ? 'on' : ''}" data-go="#/atur">${ic('gear-six', 24, active === 'atur')}<span>Setelan</span></button>
  </div>`;
}
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go);
  if (e.target.closest('[data-new]')) newAlbumSheet();
  if (e.target.closest('[data-auto]')) { const sb = e.target.closest('.sheet-back'); if (sb) { sb.classList.remove('on'); setTimeout(() => sb.remove(), 200); } startAuto(); }
});

/* ---------- Pengenalan ---------- */
function intro() {
  const s = sheet(`<h3>Selamat datang di MemoriKu 💗</h3>
    <p class="muted">Semua foto dan album tersimpan <b>hanya di HP ini</b>, tidak dikirim ke mana pun.</p>
    <ol class="steps"><li>Agar tidak terhapus, pasang di layar utama: tombol <b>Bagikan</b> lalu <b>Tambah ke Layar Utama</b>.</li><li>Buka aplikasi dari ikon di layar utama.</li><li>Lakukan <b>Backup</b> sebulan sekali di tab Setelan.</li></ol>
    <button class="btn primary wide" data-ok>Mengerti</button>`);
  s.root.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) { s.close(); db.saveSettings({ seenIntro: true }); } });
}

/* ---------- Beranda ---------- */
let filterKind = 'all';
async function homeScreen() {
  setNav('home');
  const albums = (await db.all('albums')).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const kinds = [['all', 'Semua'], ['child', 'Anak'], ['family', 'Keluarga'], ['together', 'Bareng']];
  const shown = albums.filter((a) => filterKind === 'all' || a.kind === filterKind);
  const due = albums.length && (!settings.lastBackup || Date.now() - settings.lastBackup > BACKUP_DAYS * 864e5);
  view().innerHTML = `<div class="scr">
    <header class="hd"><div><h1>MemoriKu</h1><p class="sub">Album kenangan keluarga</p></div></header>
    ${due ? `<button class="card warn" data-go="#/atur">${ic('shield-check', 26)}<div><b>Waktunya backup</b><small>${settings.lastBackup ? 'Terakhir ' + fmtDate(new Date(settings.lastBackup).toISOString().slice(0, 10)) : 'Belum pernah backup'}. Simpan salinan agar kenangan aman.</small></div></button>` : ''}
    <button class="card auto" data-auto>${ic('sparkle', 28, true)}<div><b>Auto Album</b><small>Pilih banyak foto sekaligus, MemoriKu menata otomatis per tanggal lengkap dengan judul, umur, dan hiasan.</small></div>${ic('caret-right', 20)}</button>
    <div class="chips scroll pad">${kinds.map(([k, n]) => `<button class="chip ${filterKind === k ? 'on' : ''}" data-kind="${k}">${n}</button>`).join('')}</div>
    <div class="agrid" id="agrid"></div>
    ${!albums.length ? `<div class="empty">${ic('book-open', 56)}<h3>Belum ada album</h3><p>Ketuk tombol + di bawah untuk membuat album pertama.</p></div>` : ''}
  </div>`;
  const grid = $('#agrid');
  for (const a of shown) {
    const pgs = (await db.pagesOf(a.id)).sort((x, y) => x.idx - y.idx);
    const first = pgs[0];
    const [W, H] = pageSize(a);
    const card = el(`<button class="acard" data-open="${a.id}"><div class="cover" style="aspect-ratio:${W}/${H}">${first && first.thumb ? `<img src="${first.thumb}" alt="">` : ''}</div><b>${esc(a.name)}</b><small>${pgs.length} halaman · ${kindName(a)}</small></button>`);
    grid.appendChild(card);
  }
  view().onclick = (e) => {
    const k = e.target.closest('[data-kind]'); if (k) { filterKind = k.dataset.kind; return homeScreen(); }
    const o = e.target.closest('[data-open]'); if (o) go('#/album/' + o.dataset.open);
  };
}
function kindName(a) {
  const kids = (a.childIds || []).map((id) => (settings.children.find((c) => c.id === id) || {}).name).filter(Boolean);
  if (a.kind === 'child') return kids.join(' & ') || 'Anak';
  if (a.kind === 'together') return 'Bareng' + (kids.length ? ' · ' + kids.join(' & ') : '');
  return 'Keluarga';
}

async function startAuto() { settings = await db.settings(); autoAlbumFlow(settings, (id) => go('#/album/' + id)); }
function newAlbumSheet() {
  const st = { name: '', kind: 'child', kids: new Set(), size: 'r34', orient: 'port', theme: 'pastel' };
  const s = sheet('', { cls: 'tall' });
  const draw = () => {
    s.body.innerHTML = `<h3>Album baru</h3>
    <button class="card auto mini" data-auto>${ic('sparkle', 24, true)}<div><b>Buat otomatis dari banyak foto</b><small>Auto Album menata halamannya untukmu</small></div>${ic('caret-right', 18)}</button>
    <input class="inp" id="an" placeholder="Nama album, misalnya Seira 2026" value="${esc(st.name)}">
    <h4>Jenis</h4><div class="chips">${[['child', 'Anak'], ['together', 'Bareng'], ['family', 'Keluarga / lainnya']].map(([k, n]) => `<button class="chip ${st.kind === k ? 'on' : ''}" data-k="${k}">${n}</button>`).join('')}</div>
    ${st.kind !== 'family' ? `<h4>Anak di album ini</h4><div class="chips">${settings.children.length ? settings.children.map((c) => `<button class="chip ${st.kids.has(c.id) ? 'on' : ''}" data-kid="${c.id}">${esc(c.name)}</button>`).join('') : '<small class="muted">Tambah anak dulu di tab Anak agar umur otomatis bisa dipakai.</small>'}</div>` : ''}
    <h4>Ukuran halaman</h4><div class="chips">${Object.entries(SIZES).map(([k, v]) => `<button class="chip ${st.size === k ? 'on' : ''}" data-sz="${k}">${v.name}</button>`).join('')}</div>
    <div class="chips" style="margin-top:8px">${[['port', 'Potret'], ['land', 'Lanskap']].map(([k, n]) => `<button class="chip ${st.orient === k ? 'on' : ''}" data-or="${k}">${n}</button>`).join('')}</div>
    <h4>Tema</h4><div class="bgrid">${THEMES.map((t) => `<button class="bcard ${st.theme === t.id ? 'on' : ''}" data-th="${t.id}"><img src="${bgThumb(t.bg, 84, 112)}" alt=""><span>${t.name}</span></button>`).join('')}</div>
    <div class="sheet-foot"><button class="btn primary wide" data-create>Buat album</button></div>`;
  };
  draw();
  s.root.addEventListener('click', async (e) => {
    const t = e.target;
    const an = $('#an', s.root); if (an) st.name = an.value;
    let b;
    if ((b = t.closest('[data-k]'))) { st.kind = b.dataset.k; draw(); }
    else if ((b = t.closest('[data-kid]'))) { const id = b.dataset.kid; st.kids.has(id) ? st.kids.delete(id) : st.kids.add(id); if (st.kind === 'child' && !st.name && st.kids.size) st.name = [...st.kids].map((i) => settings.children.find((c) => c.id === i).name).join(' & ') + ' ' + new Date().getFullYear(); draw(); }
    else if ((b = t.closest('[data-sz]'))) { st.size = b.dataset.sz; draw(); }
    else if ((b = t.closest('[data-or]'))) { st.orient = b.dataset.or; draw(); }
    else if ((b = t.closest('[data-th]'))) { st.theme = b.dataset.th; draw(); }
    else if (t.closest('[data-create]')) {
      const album = { id: db.uid(), name: st.name.trim() || ([...st.kids].map((i) => (settings.children.find((c) => c.id === i) || {}).name).filter(Boolean).join(' & ') || 'Album') + ' ' + new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }), kind: st.kind, childIds: [...st.kids], size: st.size, orient: st.orient, theme: st.theme, created: Date.now(), updated: Date.now() };
      await db.put('albums', album);
      await db.put('pages', newPage(album, 0, themeOf(album.theme)));
      db.requestPersist();
      s.close(); go('#/edit/' + album.id + '/0');
    }
  });
}

/* ---------- Album ---------- */
async function albumScreen(id) {
  setNav(null);
  const album = await db.get('albums', id);
  if (!album) return go('#/');
  const pages = (await db.pagesOf(id)).sort((a, b) => a.idx - b.idx);
  const [W, H] = pageSize(album);
  view().innerHTML = `<div class="scr no-nav">
    <header class="hd row"><button class="ib" data-go="#/" aria-label="Kembali">${ic('caret-left', 24)}</button><div class="grow"><h1 class="sm">${esc(album.name)}</h1><p class="sub">${pages.length} halaman · ${kindName(album)}</p></div><button class="ib" id="amenu" aria-label="Menu">${ic('dots-three', 26)}</button></header>
    <div class="actrow"><button class="btn soft" id="a-play">${ic('play', 20, true)}<span>Slideshow</span></button><button class="btn primary" id="a-exp">${ic('upload-simple', 20)}<span>Export</span></button></div>
    <div class="pgrid3" id="pg3"></div></div>`;
  const grid = $('#pg3');
  pages.forEach((p, i) => {
    const t = el(`<div class="pcard"><button class="pimg" data-i="${i}" style="aspect-ratio:${W}/${H}">${p.thumb ? `<img src="${p.thumb}" alt="">` : ''}</button><div class="pfoot"><span>${i + 1}</span><button class="ib sm" data-m="${i}" aria-label="Menu halaman">${ic('dots-three', 20)}</button></div></div>`);
    grid.appendChild(t);
    if (!p.thumb) pageThumb(p, ...pageSize(album), settings, 340).then((u) => { p.thumb = u; db.put('pages', p); const im = $('.pimg', t); if (im) im.innerHTML = `<img src="${u}" alt="">`; });
  });
  grid.appendChild(el(`<button class="pcard addp"><div class="pimg add" style="aspect-ratio:${W}/${H}">${ic('plus', 32)}<span>Halaman</span></div></button>`));
  view().onclick = async (e) => {
    const i = e.target.closest('[data-i]'); if (i) return go(`#/edit/${id}/${i.dataset.i}`);
    const m = e.target.closest('[data-m]'); if (m) return pageMenu(album, pages, +m.dataset.m);
    if (e.target.closest('.addp')) { const np = newPage(album, pages.length, themeOf(album.theme)); if (pages.length) applyStyle(np, pageStyle(pages[pages.length - 1])); await db.put('pages', np); return go(`#/edit/${id}/${pages.length}`); }
    if (e.target.closest('#a-play')) return slideshow(album, pages);
    if (e.target.closest('#a-exp')) return exportSheet(album, pages, null);
    if (e.target.closest('#amenu')) return albumMenu(album, pages);
  };
}
function albumMenu(album, pages) {
  actionSheet(album.name, [
    { label: 'Ganti nama', icon: 'pencil-simple', fn: async () => { const v = await askText({ title: 'Nama album', value: album.name }); if (v && v.trim()) { album.name = v.trim(); await db.put('albums', album); route(); } } },
    { label: 'Terapkan tema ke semua halaman', icon: 'palette', fn: () => themeSheet(album, pages) },
    { label: 'Hapus album', icon: 'trash', danger: true, fn: async () => { if (await confirmBox({ title: 'Hapus album ini?', text: 'Semua halaman di dalamnya ikut terhapus dan tidak bisa dikembalikan.', ok: 'Hapus', danger: true })) { await db.deleteAlbum(album.id); go('#/'); } } },
  ]);
}
function themeSheet(album, pages) {
  const s = sheet(`<h3>Pilih tema</h3><div class="bgrid">${THEMES.map((t) => `<button class="bcard ${album.theme === t.id ? 'on' : ''}" data-th="${t.id}"><img src="${bgThumb(t.bg, 84, 112)}" alt=""><span>${t.name}</span></button>`).join('')}</div><p class="hint">Latar, bingkai, dan font seluruh halaman akan mengikuti tema. Foto dan stikermu tetap.</p>`, { cls: 'tall' });
  s.root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-th]'); if (!b) return;
    const { applyTheme } = await import('./editor.js');
    const th = themeOf(b.dataset.th); album.theme = th.id; await db.put('albums', album);
    for (const p of pages) { applyTheme(p, th); p.thumb = null; await db.put('pages', p); }
    s.close(); toast('Tema diterapkan'); route();
  });
}
function pageMenu(album, pages, i) {
  const p = pages[i];
  const reindex = async (arr) => { arr.forEach((q, k) => { q.idx = k; }); for (const q of arr) await db.put('pages', q); route(); };
  actionSheet(`Halaman ${i + 1}`, [
    { label: 'Duplikat halaman', icon: 'copy', fn: async () => { const n = JSON.parse(JSON.stringify(p)); n.id = db.uid(); n.els.forEach((e) => { e.id = db.uid(); }); const arr = [...pages]; arr.splice(i + 1, 0, n); await reindex(arr); } },
    { label: 'Salin gaya halaman', icon: 'paint-brush-broad', fn: () => { copiedStyle = pageStyle(p); toast('Gaya disalin. Pilih “Tempel gaya” di halaman lain.'); } },
    ...(copiedStyle ? [{ label: 'Tempel gaya di sini', icon: 'clipboard-text', fn: async () => { applyStyle(p, copiedStyle); p.thumb = null; await db.put('pages', p); route(); } }] : []),
    ...(i > 0 ? [{ label: 'Geser ke kiri', icon: 'arrow-left', fn: async () => { const arr = [...pages]; [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; await reindex(arr); } }] : []),
    ...(i < pages.length - 1 ? [{ label: 'Geser ke kanan', icon: 'arrow-right', fn: async () => { const arr = [...pages]; [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; await reindex(arr); } }] : []),
    { label: 'Export halaman ini', icon: 'upload-simple', fn: () => exportSheet(album, pages, i) },
    { label: 'Hapus halaman', icon: 'trash', danger: true, fn: async () => {
      if (pages.length < 2) return toast('Album butuh minimal satu halaman');
      if (!(await confirmBox({ title: 'Hapus halaman ini?', ok: 'Hapus', danger: true }))) return;
      await db.del('pages', p.id); await reindex(pages.filter((q) => q !== p)); db.gcBlobs();
    } },
  ]);
}

/* ---------- Editor ---------- */
async function editScreen(id, idx) {
  setNav(null);
  view().innerHTML = '';
  const album = await db.get('albums', id);
  if (!album) return go('#/');
  await openEditor(view(), id, idx, (i, what) => {
    location.replace('#/album/' + id);
    if (what === 'export') setTimeout(async () => { const pages = (await db.pagesOf(id)).sort((a, b) => a.idx - b.idx); exportSheet(album, pages, i); }, 350);
  });
}

/* ---------- Anak ---------- */
function profileScreen() {
  setNav('anak');
  const kids = settings.children;
  const today = todayISO();
  view().innerHTML = `<div class="scr"><header class="hd"><div><h1>Anak</h1><p class="sub">Tanggal lahir dipakai untuk umur otomatis di foto</p></div></header>
    <div class="list">${kids.map((k) => `<button class="li" data-edit="${k.id}"><div class="av">${esc(k.avatar || k.name.slice(0, 1).toUpperCase())}</div><div class="grow"><b>${esc(k.name)}</b><small>${k.birth ? fmtDate(k.birth) + ' · ' + fmtAge(k.birth, today) : 'Tanggal lahir belum diisi'}</small></div>${ic('caret-right', 20)}</button>`).join('') || `<div class="empty">${ic('baby', 56)}<h3>Belum ada anak</h3><p>Tambah profil anak supaya foto bisa diberi label “Seira · 9 tahun 3 bulan” otomatis.</p></div>`}</div>
    <button class="btn primary wide" id="addkid">${ic('plus', 20)}<span>Tambah anak</span></button></div>`;
  view().onclick = (e) => {
    if (e.target.closest('#addkid')) return kidSheet(null);
    const b = e.target.closest('[data-edit]'); if (b) kidSheet(kids.find((k) => k.id === b.dataset.edit));
  };
}
function kidSheet(kid) {
  const k = kid ? { ...kid } : { id: db.uid(), name: '', birth: '', avatar: '' };
  const avatars = ['🐣', '🐰', '🐻', '🦋', '🌸', '⭐', '🐱', '🦄'];
  const s = sheet(`<h3>${kid ? 'Ubah' : 'Tambah'} anak</h3>
    <input class="inp" id="kn" placeholder="Nama panggilan" value="${esc(k.name)}">
    <label class="lbl">Tanggal lahir</label><input class="inp" id="kb" type="date" value="${esc(k.birth)}">
    <label class="lbl">Avatar</label><div class="chips wrapc">${avatars.map((a) => `<button class="chip ${k.avatar === a ? 'on' : ''}" data-av="${a}">${a}</button>`).join('')}</div>
    <div class="row end">${kid ? '<button class="btn ghost danger" data-del>Hapus</button>' : ''}<button class="btn primary" data-save>Simpan</button></div>`);
  s.root.addEventListener('click', async (e) => {
    const av = e.target.closest('[data-av]'); if (av) { k.avatar = k.avatar === av.dataset.av ? '' : av.dataset.av; $$('[data-av]', s.root).forEach((b) => b.classList.toggle('on', b.dataset.av === k.avatar)); }
    if (e.target.closest('[data-del]')) { if (await confirmBox({ title: `Hapus ${k.name}?`, text: 'Label umur otomatis dari anak ini akan kosong.', ok: 'Hapus', danger: true })) { await db.saveSettings({ children: settings.children.filter((c) => c.id !== k.id) }); s.close(); profileScreen(); } }
    if (e.target.closest('[data-save]')) {
      k.name = $('#kn', s.root).value.trim(); k.birth = $('#kb', s.root).value;
      if (!k.name) return toast('Isi nama dulu ya');
      const list = kid ? settings.children.map((c) => (c.id === k.id ? k : c)) : [...settings.children, k];
      await db.saveSettings({ children: list }); s.close(); profileScreen();
    }
  });
}

/* ---------- Setelan ---------- */
async function settingsScreen() {
  setNav('atur');
  const info = await db.storageInfo();
  const lb = settings.lastBackup ? fmtDate(new Date(settings.lastBackup).toISOString().slice(0, 10)) : 'belum pernah';
  const row = (id, icon, t, d) => `<button class="li" id="${id}">${ic(icon, 24)}<div class="grow"><b>${t}</b><small>${d}</small></div>${ic('caret-right', 20)}</button>`;
  view().innerHTML = `<div class="scr"><header class="hd"><div><h1>Setelan</h1><p class="sub">Data hanya ada di HP ini</p></div></header>
    <h4 class="sec">Keamanan</h4><div class="list">${row('s-pin', 'lock-simple', 'Kunci PIN', settings.pinHash ? 'Aktif · ketuk untuk ubah atau matikan' : 'Belum aktif')}</div>
    <h4 class="sec">Cadangan</h4><div class="list">${row('s-bk', 'floppy-disk', 'Backup semua album', 'Terakhir: ' + lb)}${row('s-rs', 'arrows-clockwise', 'Pulihkan dari backup', 'Pilih file backup .zip')}</div>
    <h4 class="sec">Penyimpanan</h4><div class="list"><div class="li static">${ic('shield-check', 24)}<div class="grow"><b>${fmtBytes(info.usage)} terpakai</b><small>${info.persisted ? 'Penyimpanan dilindungi dari pembersihan otomatis' : 'Pasang di layar utama agar lebih aman dari pembersihan otomatis iOS'}</small></div></div>${info.persisted ? '' : row('s-pe', 'lock-key', 'Minta perlindungan penyimpanan', 'Disarankan')}</div>
    <h4 class="sec">Lainnya</h4><div class="list">${row('s-del', 'trash', 'Hapus semua data', 'Mengosongkan seluruh album di HP ini')}</div>
    <p class="credit">MemoriKu · Dibuat oleh CreanovativeCo<br>Ikon: Phosphor Icons (MIT) · Font: OFL</p></div>`;
  $('#s-pin').onclick = pinSheet;
  $('#s-bk').onclick = backupSheet;
  $('#s-rs').onclick = restore;
  const pe = $('#s-pe'); if (pe) pe.onclick = async () => { const ok = await db.requestPersist(); toast(ok ? 'Penyimpanan dilindungi' : 'Belum diberikan. Coba setelah dipasang di layar utama.'); settingsScreen(); };
  $('#s-del').onclick = async () => {
    if (!(await confirmBox({ title: 'Hapus semua data?', text: 'Semua album, foto, dan profil anak dihapus dari HP ini. Pastikan sudah backup.', ok: 'Hapus semua', danger: true }))) return;
    for (const st of ['albums', 'pages', 'blobs', 'meta']) await db.clear(st);
    db.resetSettingsCache(); settings = await db.settings(); toast('Semua data dihapus'); go('#/');
  };
}

/* ---------- PIN ---------- */
async function sha(pin) {
  const b = new TextEncoder().encode('memoriku:' + pin);
  const h = await crypto.subtle.digest('SHA-256', b);
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function keypad({ title, sub, onDone, cancel }) {
  return new Promise((res) => {
    let pin = '';
    const root = el(`<div class="lock"><div class="lock-in"><div class="lock-ic">${ic('lock-key', 40)}</div><h2>${esc(title)}</h2><p class="sub" id="ksub">${esc(sub || '')}</p><div class="dots" id="kdots"><i></i><i></i><i></i><i></i></div>
      <div class="kp">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}</button>`).join('')}<button class="ghost" data-x="c">${cancel ? 'Batal' : ''}</button><button data-n="0">0</button><button class="ghost" data-x="b">${ic('arrow-left', 22)}</button></div></div></div>`);
    document.body.appendChild(root);
    const upd = () => $$('#kdots i', root).forEach((d, i) => d.classList.toggle('on', i < pin.length));
    const shake = (m) => { $('#ksub', root).textContent = m; root.classList.add('shake'); setTimeout(() => root.classList.remove('shake'), 400); pin = ''; upd(); };
    root.addEventListener('click', async (e) => {
      const n = e.target.closest('[data-n]'), x = e.target.closest('[data-x]');
      if (n && pin.length < 4) { pin += n.dataset.n; upd(); if (pin.length === 4) { const r = await onDone(pin, shake); if (r) { root.remove(); res(r); } } }
      if (x && x.dataset.x === 'b') { pin = pin.slice(0, -1); upd(); }
      if (x && x.dataset.x === 'c' && cancel) { root.remove(); res(null); }
    });
  });
}
let locked = false;
async function showLock(first) {
  if (locked) return; locked = true;
  await keypad({ title: 'MemoriKu terkunci', sub: 'Masukkan PIN', onDone: async (pin, shake) => { if ((await sha(pin)) === settings.pinHash) return true; shake('PIN salah, coba lagi'); return false; } });
  locked = false;
}
async function pinSheet() {
  const act = async (a) => {
    if (a === 'off' || a === 'change') {
      const ok = await keypad({ title: 'PIN saat ini', cancel: true, onDone: async (p, shake) => { if ((await sha(p)) === settings.pinHash) return true; shake('PIN salah'); return false; } });
      if (!ok) return;
      if (a === 'off') { await db.saveSettings({ pinHash: null }); toast('Kunci PIN dimatikan'); return settingsScreen(); }
    }
    let first = null;
    const r = await keypad({ title: 'PIN baru', sub: '4 angka', cancel: true, onDone: async (p) => { first = p; return true; } });
    if (!r) return;
    const r2 = await keypad({ title: 'Ulangi PIN', cancel: true, onDone: async (p, shake) => { if (p === first) return true; shake('Tidak sama, ulangi'); return false; } });
    if (!r2) return;
    await db.saveSettings({ pinHash: await sha(first) }); toast('Kunci PIN aktif'); settingsScreen();
  };
  if (!settings.pinHash) return act('set');
  actionSheet('Kunci PIN', [{ label: 'Ubah PIN', icon: 'lock-key', fn: () => act('change') }, { label: 'Matikan PIN', icon: 'lock-simple-open', fn: () => act('off') }]);
}

/* ---------- Backup ---------- */
async function buildBackup() {
  const albums = await db.all('albums'), pages = await db.all('pages'), blobs = await db.all('blobs');
  const files = {};
  const meta = [];
  for (const b of blobs) { files['blobs/' + b.id] = new Uint8Array(await b.blob.arrayBuffer()); meta.push({ id: b.id, type: b.type, w: b.w, h: b.h, kind: b.kind, date: b.date }); }
  const s = { ...(await db.settings()) };
  files['data.json'] = fflate.strToU8(JSON.stringify({ v: 1, app: 'memoriku', albums, pages, blobs: meta, settings: s }));
  const zip = fflate.zipSync(files, { level: 0 });
  const name = `memoriku-backup-${todayISO()}.zip`;
  return new File([zip], name, { type: 'application/zip' });
}
function backupSheet() {
  const s = sheet(`<h3>Backup semua album</h3><p class="muted">Membuat satu file .zip berisi seluruh album, foto, dan profil. Simpan ke iCloud Drive / Files atau kirim ke dirimu sendiri.</p><div id="bk"><button class="btn primary wide" data-make>Siapkan backup</button></div>`);
  s.root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-make]')) {
      $('#bk', s.root).innerHTML = '<p class="muted">Menyiapkan…</p>';
      let f; try { f = await buildBackup(); } catch (err) { return ($('#bk', s.root).innerHTML = '<p class="muted">Gagal membuat backup (memori perangkat penuh?).</p>'); }
      await db.saveSettings({ lastBackup: Date.now() });
      $('#bk', s.root).innerHTML = `<p class="muted">Siap: ${esc(f.name)} (${fmtBytes(f.size)})</p><button class="btn primary wide" data-share>Simpan / Bagikan</button><button class="btn ghost wide" data-dl>Unduh langsung</button>`;
      s.root._f = f;
    }
    if (e.target.closest('[data-share]')) { await shareFiles([s.root._f], 'Backup MemoriKu'); }
    if (e.target.closest('[data-dl]')) downloadBlob(s.root._f, s.root._f.name);
  });
}
async function restore() {
  const [f] = await pickFiles({ accept: '.zip,application/zip', multiple: false }); if (!f) return;
  if (!(await confirmBox({ title: 'Pulihkan dari backup?', text: 'Isi MemoriKu saat ini akan diganti dengan isi backup.', ok: 'Pulihkan', danger: true }))) return;
  try {
    const u = fflate.unzipSync(new Uint8Array(await f.arrayBuffer()));
    const data = JSON.parse(fflate.strFromU8(u['data.json']));
    if (data.app !== 'memoriku') throw new Error('bukan backup');
    for (const st of ['albums', 'pages', 'blobs']) await db.clear(st);
    for (const a of data.albums) await db.put('albums', a);
    for (const p of data.pages) await db.put('pages', p);
    for (const b of data.blobs) { const d = u['blobs/' + b.id]; if (d) await db.put('blobs', { ...b, blob: new Blob([d], { type: b.type }) }); }
    const keepPin = settings.pinHash;
    await db.put('meta', { ...data.settings, key: 'settings', pinHash: data.settings.pinHash || keepPin });
    db.resetSettingsCache(); settings = await db.settings();
    toast('Backup berhasil dipulihkan'); go('#/');
  } catch (e) { toast('File backup tidak bisa dibaca'); }
}

/* ---------- Export ---------- */
function exportSheet(album, pages, only) {
  const st = { scope: only === null ? 'all' : 'one', fmt: 'pdf', q: 'hemat', margin: false };
  const s = sheet('', { cls: 'tall' });
  let files = null;
  const draw = () => {
    s.body.innerHTML = `<h3>Export album</h3>
    <h4>Halaman</h4>${segHtml([['all', `Semua (${pages.length})`], ['one', only === null ? 'Halaman 1' : `Hanya halaman ${only + 1}`]], st.scope, 'scope')}
    <h4>Format</h4>${segHtml([['pdf', 'PDF'], ['png', 'Gambar PNG']], st.fmt, 'fmt')}
    <h4>Kualitas</h4>${segHtml([['hemat', 'Hemat · untuk dibagikan'], ['tinggi', 'Tinggi · untuk dicetak']], st.q, 'q')}
    <label class="tog"><input type="checkbox" id="xm" ${st.margin ? 'checked' : ''}><span>Tambah margin aman untuk cetak</span></label>
    <div id="xs" class="sheet-foot"><button class="btn primary wide" data-make>Buat file</button></div>`;
  };
  const segHtml = (items, cur, key) => `<div class="seg">${items.map(([k, l]) => `<button class="${k === cur ? 'on' : ''}" data-s="${key}" data-v="${k}">${l}</button>`).join('')}</div>`;
  draw();
  s.root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-s]');
    if (b) { st[b.dataset.s] = b.dataset.v; files = null; return draw(); }
    if (e.target.closest('[data-make]')) {
      st.margin = $('#xm', s.root).checked;
      const list = st.scope === 'all' ? pages : [pages[only === null ? 0 : only]];
      const [W, H] = pageSize(album);
      const xs = $('#xs', s.root);
      files = []; const jpgs = [];
      for (let i = 0; i < list.length; i++) {
        xs.innerHTML = `<div class="prog"><i style="width:${(i / list.length) * 100}%"></i></div><p class="muted">Membuat halaman ${i + 1} dari ${list.length}…</p>`;
        await sleep(30);
        const c = await renderToCanvas(list[i], W, H, st.q === 'tinggi' ? 2 : 0.9, { side: 1800, settings, margin: st.margin ? 0.03 : 0 });
        if (st.fmt === 'png') {
          const bl = await new Promise((r) => c.toBlob(r, 'image/png'));
          files.push(new File([bl], `${slug(album.name)}-${String(i + 1).padStart(2, '0')}.png`, { type: 'image/png' }));
        } else {
          const bl = await new Promise((r) => c.toBlob(r, 'image/jpeg', st.q === 'tinggi' ? 0.93 : 0.82));
          const [pw] = PDF_PT[album.size] || PDF_PT.r34, pwL = album.orient === 'land' ? (PDF_PT[album.size] || PDF_PT.r34)[1] : pw;
          jpgs.push({ w: c.width, h: c.height, jpeg: new Uint8Array(await bl.arrayBuffer()), ptW: pwL, ptH: (pwL * c.height) / c.width });
        }
        c.width = c.height = 1;
      }
      if (st.fmt === 'pdf') files = [new File([makePdf(jpgs)], `${slug(album.name)}.pdf`, { type: 'application/pdf' })];
      const tot = files.reduce((a, f) => a + f.size, 0);
      xs.innerHTML = `<p class="muted">Siap: ${files.length} file (${fmtBytes(tot)})</p><button class="btn primary wide" data-share>${ic('share-network', 20)}<span>Bagikan / Simpan</span></button><button class="btn ghost wide" data-dl>Unduh langsung</button>`;
    }
    if (e.target.closest('[data-share]') && files) await shareFiles(files, album.name);
    if (e.target.closest('[data-dl]') && files) files.forEach((f) => downloadBlob(f, f.name));
  });
}
const slug = (s) => (s || 'album').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'album';

/* ---------- Slideshow ---------- */
async function slideshow(album, pages) {
  if (!pages.length) return;
  const [W, H] = pageSize(album);
  const root = el(`<div class="ss"><div class="ss-stage"></div><div class="ss-ui"><div class="ss-top"><button class="ib light" data-x="close">${ic('x', 26)}</button><span id="ssn"></span></div><div class="ss-bot"><button class="ib light" data-x="prev">${ic('caret-left', 28)}</button><button class="ib light big" data-x="play">${ic('pause', 28, true)}</button><button class="ib light" data-x="next">${ic('caret-right', 28)}</button><select id="ssi"><option value="3000">3 detik</option><option value="5000" selected>5 detik</option><option value="8000">8 detik</option></select></div></div></div>`);
  document.body.appendChild(root);
  const stage = $('.ss-stage', root);
  let i = 0, timer = 0, playing = true, uiT = 0, busy = false;
  const sc = Math.min((innerWidth * (devicePixelRatio || 1)) / W, (innerHeight * (devicePixelRatio || 1)) / H, 1.4);
  async function show(n) {
    if (busy) return; busy = true;
    i = (n + pages.length) % pages.length;
    const c = await renderToCanvas(pages[i], W, H, sc, { side: 1200, settings });
    c.className = 'ss-pg';
    const fit = Math.min(innerWidth / W, innerHeight / H);
    c.style.width = W * fit + 'px'; c.style.height = H * fit + 'px';
    stage.appendChild(c); requestAnimationFrame(() => c.classList.add('on'));
    const old = [...stage.children].filter((x) => x !== c);
    old.forEach((o) => { o.classList.remove('on'); setTimeout(() => o.remove(), 700); });
    $('#ssn', root).textContent = `${i + 1} / ${pages.length}`;
    busy = false; sched();
  }
  const sched = () => { clearTimeout(timer); if (playing) timer = setTimeout(() => show(i + 1), +$('#ssi', root).value); };
  const flash = () => { root.classList.add('ui'); clearTimeout(uiT); uiT = setTimeout(() => root.classList.remove('ui'), 3000); };
  const close = () => { clearTimeout(timer); root.remove(); releaseAll(1200); };
  root.addEventListener('click', (e) => {
    const x = e.target.closest('[data-x]');
    if (x) { const a = x.dataset.x; if (a === 'close') return close(); if (a === 'prev') show(i - 1); if (a === 'next') show(i + 1); if (a === 'play') { playing = !playing; x.innerHTML = ic(playing ? 'pause' : 'play', 28, true); sched(); } flash(); return; }
    if (e.target.id === 'ssi') return;
    const r = root.getBoundingClientRect(), px = e.clientX - r.left;
    if (px < r.width * 0.28) show(i - 1); else if (px > r.width * 0.72) show(i + 1); else flash();
  });
  $('#ssi', root).addEventListener('change', sched);
  await show(0); flash();
}

boot();
