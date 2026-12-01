// Latar: warna, gradasi, motif yang digambar lewat kode, atau foto sendiri.
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export function heartPath(ctx, cx, cy, s) {
  ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.6, cy - s * 0.1, cx - s * 0.8, cy - s * 1.2, cx, cy - s * 0.45);
  ctx.bezierCurveTo(cx + s * 0.8, cy - s * 1.2, cx + s * 1.6, cy - s * 0.1, cx, cy + s * 0.9);
}
function starPath(ctx, cx, cy, r) {
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.42 : r;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
}
function flower(ctx, cx, cy, r, fg, center) {
  ctx.fillStyle = fg;
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, r * 0.42, 0, 7); ctx.fill();
  }
  ctx.fillStyle = center; ctx.beginPath(); ctx.arc(cx, cy, r * 0.3, 0, 7); ctx.fill();
}
function cloud(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.arc(cx - r * 0.7, cy + r * 0.1, r * 0.55, 0, 7);
  ctx.arc(cx, cy - r * 0.15, r * 0.75, 0, 7);
  ctx.arc(cx + r * 0.8, cy + r * 0.1, r * 0.55, 0, 7);
  ctx.rect(cx - r * 0.7, cy + r * 0.1, r * 1.5, r * 0.55);
  ctx.fill();
}

export const PATTERNS = [
  { id: 'gingham', name: 'Gingham', tab: 'motif', v: [['#F4B8C5', '#FFF3F5'], ['#A9D8BE', '#F3FAF6'], ['#9CC9E0', '#F2F8FC'], ['#BBA9E3', '#F6F2FC'], ['#F5C3A0', '#FFF6EE'], ['#B5C9A8', '#F6F9F2']] },
  { id: 'dots', name: 'Polkadot', tab: 'motif', v: [['#CFC2EC', '#F4F0FB'], ['#F4B8C5', '#FFF3F5'], ['#A9D8BE', '#F3FAF6'], ['#F5C3A0', '#FFF6EE'], ['#9CC9E0', '#F2F8FC'], ['#FFFFFF', '#F4B8C5']] },
  { id: 'stripes', name: 'Garis', tab: 'motif', v: [['#DDEBF5', '#F6FAFD'], ['#F9D5DE', '#FFF7F9'], ['#D3EBDD', '#F6FBF8'], ['#E1D9F3', '#F9F7FD'], ['#FFFFFF', '#9CC9E0'], ['#DADADA', '#F7F7F7'], ['#B9D6E8', '#EEF5FA']] },
  { id: 'hearts', name: 'Hati', tab: 'motif', v: [['#F08FA3', '#FFF0F3'], ['#BBA9E3', '#F6F2FC'], ['#F5C3A0', '#FFF6EE'], ['#FFFFFF', '#F4B8C5']] },
  { id: 'stars', name: 'Bintang', tab: 'motif', v: [['#F2D98D', '#26264A'], ['#FFFFFF', '#9CC9E0'], ['#F4B8C5', '#FFFDF8'], ['#F2D98D', '#F6F2FC'], ['#FFFFFF', '#3E5C4F']] },
  { id: 'clouds', name: 'Awan', tab: 'motif', v: [['#FFFFFF', '#CFE5F3'], ['#FFFFFF', '#F9D5DE'], ['#FFFFFF', '#D3EBDD'], ['#FFFFFF', '#E1D9F3']] },
  { id: 'flowers', name: 'Bunga', tab: 'motif', v: [['#F4B8C5', '#EEF7F0'], ['#BBA9E3', '#FFF8F0'], ['#F5C3A0', '#EEF7F0'], ['#FFFFFF', '#F4B8C5']] },
  { id: 'diamond', name: 'Berlian', tab: 'motif', v: [['#F4B8C5', '#FFF3F5'], ['#9CC9E0', '#F2F8FC'], ['#A9D8BE', '#F3FAF6']] },
  { id: 'waves', name: 'Gelombang', tab: 'motif', v: [['#B5C9A8', '#F1F6EC'], ['#9CC9E0', '#F2F8FC'], ['#F4B8C5', '#FFF3F5'], ['#BBA9E3', '#F6F2FC']] },
  { id: 'confetti', name: 'Konfeti', tab: 'motif', v: [['#F4B8C5', '#FFFDF8'], ['#9CC9E0', '#FFF6EE'], ['#F5C3A0', '#F3FAF6']] },
  { id: 'checker', name: 'Catur', tab: 'motif', v: [['#F4B8C5', '#FFFFFF'], ['#9CC9E0', '#FFFFFF'], ['#2F2A3A', '#F7F7F7']] },
  { id: 'kraft', name: 'Kertas kraft', tab: 'kertas', v: [['#8A6A44', '#E6CDAA'], ['#6E7F66', '#C9D4BD'], ['#8C6A74', '#DEC4CE'], ['#6A7A8C', '#C8D3DE']] },
  { id: 'lined', name: 'Kertas bergaris', tab: 'kertas', v: [['#E3A6B4', '#FFFDF8'], ['#9CC9E0', '#FFFDF8'], ['#BBA9E3', '#FFFDF8'], ['#A9D8BE', '#FFFDF8']] },
  { id: 'grid', name: 'Kertas kotak', tab: 'kertas', v: [['#9CC9E0', '#FFFFFF'], ['#F4B8C5', '#FFFFFF'], ['#A9D8BE', '#FFFFFF'], ['#BBA9E3', '#FFFFFF'], ['#8C8591', '#F7F4EE']] },
  { id: 'paper', name: 'Kertas polos', tab: 'kertas', v: [['#E8DCC8', '#FBF6EC'], ['#E8CFD6', '#FDF1F4'], ['#CFDDE8', '#F1F7FB'], ['#D6E4D0', '#F4F9F1']] },
];

const alpha = (ctx, a, fn) => { const p = ctx.globalAlpha; ctx.globalAlpha = a; fn(); ctx.globalAlpha = p; };

const DRAW = {
  gingham(ctx, W, H, fg, bg, u) {
    const c = 46 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = fg;
    alpha(ctx, 0.4, () => {
      for (let x = 0; x < W; x += c * 2) ctx.fillRect(x, 0, c, H);
      for (let y = 0; y < H; y += c * 2) ctx.fillRect(0, y, W, c);
    });
  },
  dots(ctx, W, H, fg, bg, u) {
    const s = 56 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = fg;
    for (let r = 0, y = s / 2; y < H + s; y += s, r++) for (let x = (r % 2) * s / 2; x < W + s; x += s) { ctx.beginPath(); ctx.arc(x, y, 7 * u, 0, 7); ctx.fill(); }
  },
  stripes(ctx, W, H, fg, bg, u) {
    const s = 34 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = fg;
    for (let x = 0; x < W; x += s * 2) ctx.fillRect(x, 0, s, H);
  },
  hearts(ctx, W, H, fg, bg, u) {
    const s = 86 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = fg;
    alpha(ctx, 0.55, () => { for (let r = 0, y = s / 2; y < H + s; y += s, r++) for (let x = (r % 2) * s / 2; x < W + s; x += s) { ctx.beginPath(); heartPath(ctx, x, y, 13 * u); ctx.fill(); } });
  },
  stars(ctx, W, H, fg, bg, u) {
    const s = 92 * u, R = rng(7);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = fg;
    for (let r = 0, y = s / 2; y < H + s; y += s, r++) for (let x = (r % 2) * s / 2; x < W + s; x += s) {
      alpha(ctx, 0.5 + R() * 0.5, () => { ctx.beginPath(); starPath(ctx, x + (R() - 0.5) * 14 * u, y + (R() - 0.5) * 14 * u, (6 + R() * 6) * u); ctx.fill(); });
    }
  },
  clouds(ctx, W, H, fg, bg, u) {
    const s = 190 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = fg;
    alpha(ctx, 0.85, () => { for (let r = 0, y = s / 2; y < H + s; y += s * 0.9, r++) for (let x = (r % 2) * s / 2; x < W + s; x += s) cloud(ctx, x, y, 30 * u); });
  },
  flowers(ctx, W, H, fg, bg, u) {
    const s = 120 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (let r = 0, y = s / 2; y < H + s; y += s, r++) for (let x = (r % 2) * s / 2; x < W + s; x += s) flower(ctx, x, y, 22 * u, fg, '#F2D98D');
  },
  diamond(ctx, W, H, fg, bg, u) {
    const s = 90 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = fg;
    alpha(ctx, 0.5, () => { for (let r = 0, y = 0; y < H + s; y += s / 2, r++) for (let x = (r % 2) * s / 2; x < W + s; x += s) { ctx.beginPath(); ctx.moveTo(x, y - s / 2); ctx.lineTo(x + s / 2, y); ctx.lineTo(x, y + s / 2); ctx.lineTo(x - s / 2, y); ctx.closePath(); if ((r + Math.round(x / s)) % 2 === 0) ctx.fill(); } });
  },
  waves(ctx, W, H, fg, bg, u) {
    const s = 46 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = fg; ctx.lineWidth = 3.5 * u; ctx.lineCap = 'round';
    alpha(ctx, 0.75, () => { for (let y = s / 2; y < H + s; y += s) { ctx.beginPath(); for (let x = 0; x <= W + 20; x += 10) { const yy = y + Math.sin(x / (22 * u)) * 7 * u; x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); } ctx.stroke(); } });
  },
  confetti(ctx, W, H, fg, bg, u) {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const cols = [fg, '#A9D8BE', '#BBA9E3', '#F5C3A0', '#9CC9E0', '#F2D98D'], R = rng(5);
    const n = Math.round((W * H) / 3600 / (u * u));
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = cols[i % cols.length]; const x = R() * W, y = R() * H, s = (5 + R() * 7) * u;
      ctx.save(); ctx.translate(x, y); ctx.rotate(R() * 6.28); alpha(ctx, 0.8, () => { if (i % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, s * 0.6, 0, 7); ctx.fill(); } else ctx.fillRect(-s, -s / 2.5, s * 2, s / 1.25); }); ctx.restore();
    }
  },
  checker(ctx, W, H, fg, bg, u) {
    const s = 60 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = fg;
    alpha(ctx, 0.45, () => { for (let r = 0, y = 0; y < H; y += s, r++) for (let c = 0, x = 0; x < W; x += s, c++) if ((r + c) % 2 === 0) ctx.fillRect(x, y, s, s); });
  },
  kraft(ctx, W, H, fg, bg, u) {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const R = rng(13), n = Math.round((W * H) / 70 / (u * u));
    ctx.fillStyle = fg;
    for (let i = 0; i < n; i++) alpha(ctx, 0.05 + R() * 0.1, () => ctx.fillRect(R() * W, R() * H, (1 + R() * 2.5) * u, (1 + R() * 2.5) * u));
  },
  lined(ctx, W, H, fg, bg, u) {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = fg; ctx.lineWidth = 2 * u;
    alpha(ctx, 0.6, () => { for (let y = 120 * u; y < H; y += 52 * u) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } });
    alpha(ctx, 0.5, () => { ctx.strokeStyle = '#E58A8A'; ctx.beginPath(); ctx.moveTo(110 * u, 0); ctx.lineTo(110 * u, H); ctx.stroke(); });
  },
  grid(ctx, W, H, fg, bg, u) {
    const s = 44 * u;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = fg; ctx.lineWidth = 1.6 * u;
    alpha(ctx, 0.55, () => { ctx.beginPath(); for (let x = 0; x < W; x += s) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 0; y < H; y += s) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); });
  },
  paper(ctx, W, H, fg, bg, u) {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const R = rng(21), n = Math.round((W * H) / 900 / (u * u));
    ctx.strokeStyle = fg; ctx.lineWidth = 1 * u;
    for (let i = 0; i < n; i++) { alpha(ctx, 0.08 + R() * 0.12, () => { const x = R() * W, y = R() * H, a = R() * 6.28, l = (4 + R() * 12) * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }); }
  },
};

export function drawPattern(ctx, id, W, H, fg, bg, scale) {
  const fn = DRAW[id] || DRAW.dots;
  fn(ctx, W, H, fg, bg, scale || Math.min(W, H) / 1000);
}

export function drawBackground(ctx, bg, W, H, getBmp) {
  bg = bg || { t: 'color', c: '#FFFFFF' };
  if (bg.t === 'color') { ctx.fillStyle = bg.c; ctx.fillRect(0, 0, W, H); }
  else if (bg.t === 'grad') {
    const g = ctx.createLinearGradient(0, 0, W * 0.35, H);
    g.addColorStop(0, bg.a); g.addColorStop(1, bg.b);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (bg.t === 'pat') drawPattern(ctx, bg.id, W, H, bg.fg, bg.bg);
  else if (bg.t === 'photo') {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    const b = getBmp ? getBmp(bg.img) : null;
    if (b) {
      const sc = Math.max(W / b.width, H / b.height), dw = b.width * sc, dh = b.height * sc;
      ctx.drawImage(b, (W - dw) / 2, (H - dh) / 2, dw, dh);
      if (bg.dim) { ctx.fillStyle = `rgba(255,255,255,${bg.dim})`; ctx.fillRect(0, 0, W, H); }
    }
  }
}

const thumbCache = new Map();
export function bgThumb(bg, w = 96, h = 128) {
  const key = JSON.stringify(bg) + w + 'x' + h;
  if (thumbCache.has(key)) return thumbCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  // gambar pada ukuran halaman lalu kecilkan agar motif tetap proporsional
  const W = 990, H = Math.round(990 * h / w);
  const big = document.createElement('canvas'); big.width = W; big.height = H;
  drawBackground(big.getContext('2d'), bg, W, H, null);
  ctx.drawImage(big, 0, 0, w, h);
  thumbCache.set(key, c.toDataURL('image/png'));
  return thumbCache.get(key);
}
