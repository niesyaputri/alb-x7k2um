// Penyimpanan lokal (IndexedDB). Semua data hanya ada di perangkat ini.
const DB_NAME = 'memoriku';
let dbp = null;

export function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore('albums', { keyPath: 'id' });
      const p = db.createObjectStore('pages', { keyPath: 'id' });
      p.createIndex('albumId', 'albumId');
      db.createObjectStore('blobs', { keyPath: 'id' });
      db.createObjectStore('meta', { keyPath: 'key' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}

const wrap = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function store(name, mode = 'readonly') { const db = await open(); return db.transaction(name, mode).objectStore(name); }

export const get = async (s, k) => wrap((await store(s)).get(k));
export const put = async (s, v) => wrap((await store(s, 'readwrite')).put(v));
export const del = async (s, k) => wrap((await store(s, 'readwrite')).delete(k));
export const all = async (s) => wrap((await store(s)).getAll());
export const clear = async (s) => wrap((await store(s, 'readwrite')).clear());
export const pagesOf = async (albumId) => {
  const list = await wrap((await store('pages')).index('albumId').getAll(albumId));
  return list.sort((a, b) => a.order - b.order);
};

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

// Pengaturan
const DEFAULT_SETTINGS = { key: 'settings', pinHash: null, children: [], lastBackup: 0, recent: { emoji: [], icon: [] }, seenIntro: false };
let cache = null;
export async function settings() {
  if (cache) return cache;
  cache = (await get('meta', 'settings')) || { ...DEFAULT_SETTINGS };
  cache.children = cache.children || [];
  cache.recent = cache.recent || { emoji: [], icon: [] };
  return cache;
}
export async function saveSettings(patch) {
  const s = await settings();
  Object.assign(s, patch || {});
  await put('meta', s);
  return s;
}
export function resetSettingsCache() { cache = null; }

// Hapus album beserta halaman dan foto yang tidak dipakai lagi
export async function deleteAlbum(id) {
  const pages = await pagesOf(id);
  for (const p of pages) await del('pages', p.id);
  await del('albums', id);
  await gcBlobs();
}

export async function gcBlobs() {
  const used = new Set();
  const pages = await all('pages');
  for (const p of pages) {
    for (const e of p.els || []) { if (e.img) used.add(e.img); }
    if (p.bg && p.bg.img) used.add(p.bg.img);
  }
  const blobs = await all('blobs');
  for (const b of blobs) {
    if (b.kind === 'sticker') continue; // stiker milik sendiri disimpan terus
    if (!used.has(b.id)) await del('blobs', b.id);
  }
}

export async function storageInfo() {
  try {
    const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
    const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
    return { usage: est ? est.usage : 0, quota: est ? est.quota : 0, persisted };
  } catch (e) { return { usage: 0, quota: 0, persisted: false }; }
}
export async function requestPersist() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { /* abaikan */ }
  return false;
}
