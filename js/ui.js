// Komponen UI kecil: toast, dialog, lembar bawah, dan bantuan DOM.
import { ic } from './uicons.js';
export { ic };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

let toastTimer = 0;
export function toast(msg, ms = 2400) {
  let t = $('#toast');
  if (!t) { t = el('<div id="toast" role="status"></div>'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

// Lembar bawah umum. Mengembalikan { root, close }
export function sheet(html, { onClose, cls = '' } = {}) {
  const root = el(`<div class="sheet-back"><div class="sheet ${cls}" role="dialog"><div class="sheet-top"><div class="sheet-grip"></div><button class="sheet-x" aria-label="Tutup">${ic('x', 22)}</button></div><div class="sheet-body">${html}</div></div></div>`);
  document.body.appendChild(root);
  requestAnimationFrame(() => root.classList.add('on'));
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    root.classList.remove('on');
    setTimeout(() => root.remove(), 220);
    if (onClose) onClose();
  };
  root.addEventListener('click', (e) => { if (e.target === root || e.target.closest('.sheet-x')) close(); });
  // geser ke bawah dari bagian atas untuk menutup
  const top = root.querySelector('.sheet-top'), sh = root.querySelector('.sheet');
  let y0 = null;
  top.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
  top.addEventListener('touchmove', (e) => { if (y0 === null) return; const dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transition = 'none'; sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
  top.addEventListener('touchend', (e) => { if (y0 === null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; sh.style.transition = ''; sh.style.transform = ''; if (dy > 90) close(); });
  return { root, body: $('.sheet-body', root), close };
}

export function confirmBox({ title, text = '', ok = 'Ya', cancel = 'Batal', danger = false }) {
  return new Promise((res) => {
    const s = sheet(`<h3>${esc(title)}</h3><p class="muted">${esc(text)}</p><div class="row end"><button class="btn ghost" data-v="0">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-v="1">${esc(ok)}</button></div>`, { onClose: () => res(false) });
    s.root.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { res(b.dataset.v === '1'); s.root.querySelector('.sheet').dataset.done = 1; s.close(); } });
  });
}

export function askText({ title, value = '', multiline = false, placeholder = '', ok = 'Simpan', type = 'text' }) {
  return new Promise((res) => {
    const field = multiline
      ? `<textarea id="ask-f" rows="3" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
      : `<input id="ask-f" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
    let done = false;
    const s = sheet(`<h3>${esc(title)}</h3>${field}<div class="row end"><button class="btn ghost" data-v="0">Batal</button><button class="btn primary" data-v="1">${esc(ok)}</button></div>`, { onClose: () => { if (!done) res(null); } });
    const f = $('#ask-f', s.root);
    setTimeout(() => { f.focus(); if (f.select && type === 'text') f.select(); }, 260);
    s.root.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; done = true; res(b.dataset.v === '1' ? f.value : null); s.close(); });
    if (!multiline) f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { done = true; res(f.value); s.close(); } });
  });
}

// Menu aksi: items = [{label, icon, danger, fn}]
export function actionSheet(title, items) {
  const html = `${title ? `<h3>${esc(title)}</h3>` : ''}<div class="actions">${items.map((it, i) => `<button class="act ${it.danger ? 'danger' : ''}" data-i="${i}">${it.icon ? ic(it.icon, 22) : ''}<span>${esc(it.label)}</span></button>`).join('')}</div>`;
  const s = sheet(html);
  s.root.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; s.close(); items[+b.dataset.i].fn(); });
  return s;
}

export function pickFiles({ accept = 'image/*', multiple = true } = {}) {
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept; inp.multiple = multiple; inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.addEventListener('change', () => { res([...inp.files]); inp.remove(); });
    inp.addEventListener('cancel', () => { res([]); inp.remove(); });
    inp.click();
  });
}

export async function shareFiles(files, title = 'MemoriKu') {
  try {
    if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files, title }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return true; }
  for (const f of files) downloadBlob(f, f.name);
  return false;
}
export function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const fmtBytes = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB');
