// Data tetap: ukuran, template, tema, font, emoji, warna, dll.
export const SIZES = {
  a4: { name: 'A4', w: 990, h: 1400 },
  r34: { name: '3:4 (foto)', w: 1050, h: 1400 },
  sq: { name: 'Persegi', w: 1200, h: 1200 },
};
export function pageSize(album) {
  const s = SIZES[album.size] || SIZES.r34;
  return album.orient === 'land' && s.w !== s.h ? [s.h, s.w] : [s.w, s.h];
}
// ukuran kertas PDF dalam poin (portrait)
export const PDF_PT = { a4: [595.28, 841.89], r34: [540, 720], sq: [612, 612] };

export const FRAMES = [
  ['plain', 'Polos'], ['round', 'Sudut bulat'], ['circle', 'Lingkaran'], ['polaroid', 'Polaroid'],
  ['torn', 'Sobek'], ['stamp', 'Perangko'], ['film', 'Film'], ['tape', 'Tape'], ['thin', 'Bingkai putih'], ['diamond', 'Belah ketupat'],
];
export const FILTERS = [
  ['none', 'Asli'], ['warm', 'Hangat'], ['pastel', 'Pastel'], ['bw', 'Hitam putih'],
  ['sepia', 'Sepia'], ['vivid', 'Cerah'], ['fade', 'Pudar'], ['cool', 'Sejuk'],
];

// Template: grid kolom x baris, sel = [kolom, baris, lebarKolom, tinggiBaris]
export const TEMPLATES = {
  1: [
    { n: 'Penuh', c: 1, r: 1, cells: [[0, 0, 1, 1]] },
    { n: 'Bingkai tengah', c: 7, r: 7, cells: [[1, 1, 5, 5]] },
  ],
  2: [
    { n: 'Atas-bawah', c: 1, r: 2, cells: [[0, 0, 1, 1], [0, 1, 1, 1]] },
    { n: 'Kiri-kanan', c: 2, r: 1, cells: [[0, 0, 1, 1], [1, 0, 1, 1]] },
    { n: 'Besar + kecil', c: 1, r: 3, cells: [[0, 0, 1, 2], [0, 2, 1, 1]] },
  ],
  3: [
    { n: '1 besar + 2', c: 2, r: 2, cells: [[0, 0, 2, 1], [0, 1, 1, 1], [1, 1, 1, 1]] },
    { n: 'Strip 3', c: 1, r: 3, cells: [[0, 0, 1, 1], [0, 1, 1, 1], [0, 2, 1, 1]] },
    { n: 'Kiri besar', c: 2, r: 2, cells: [[0, 0, 1, 2], [1, 0, 1, 1], [1, 1, 1, 1]] },
    { n: '3 kolom', c: 3, r: 1, cells: [[0, 0, 1, 1], [1, 0, 1, 1], [2, 0, 1, 1]] },
  ],
  4: [
    { n: 'Kotak', c: 2, r: 2, cells: [[0, 0, 1, 1], [1, 0, 1, 1], [0, 1, 1, 1], [1, 1, 1, 1]] },
    { n: '1 besar + 3', c: 3, r: 3, cells: [[0, 0, 3, 2], [0, 2, 1, 1], [1, 2, 1, 1], [2, 2, 1, 1]] },
    { n: 'Strip 4', c: 1, r: 4, cells: [[0, 0, 1, 1], [0, 1, 1, 1], [0, 2, 1, 1], [0, 3, 1, 1]] },
    { n: 'Kiri besar + 3', c: 3, r: 3, cells: [[0, 0, 2, 3], [2, 0, 1, 1], [2, 1, 1, 1], [2, 2, 1, 1]] },
  ],
  5: [
    { n: '2 + 3', c: 6, r: 2, cells: [[0, 0, 3, 1], [3, 0, 3, 1], [0, 1, 2, 1], [2, 1, 2, 1], [4, 1, 2, 1]] },
    { n: '1 besar + 4', c: 2, r: 3, cells: [[0, 0, 2, 1], [0, 1, 1, 1], [1, 1, 1, 1], [0, 2, 1, 1], [1, 2, 1, 1]] },
    { n: '3 + 2', c: 6, r: 2, cells: [[0, 0, 2, 1], [2, 0, 2, 1], [4, 0, 2, 1], [0, 1, 3, 1], [3, 1, 3, 1]] },
    { n: 'Mosaik', c: 3, r: 3, cells: [[0, 0, 2, 2], [2, 0, 1, 1], [2, 1, 1, 1], [0, 2, 1, 1], [1, 2, 2, 1]] },
  ],
  6: [
    { n: '2 x 3', c: 2, r: 3, cells: [[0, 0, 1, 1], [1, 0, 1, 1], [0, 1, 1, 1], [1, 1, 1, 1], [0, 2, 1, 1], [1, 2, 1, 1]] },
    { n: '3 x 2', c: 3, r: 2, cells: [[0, 0, 1, 1], [1, 0, 1, 1], [2, 0, 1, 1], [0, 1, 1, 1], [1, 1, 1, 1], [2, 1, 1, 1]] },
    { n: '1 besar + 5', c: 3, r: 3, cells: [[0, 0, 2, 2], [2, 0, 1, 1], [2, 1, 1, 1], [0, 2, 1, 1], [1, 2, 1, 1], [2, 2, 1, 1]] },
  ],
};

// Template bebas (miring/tumpang tindih): [cx, cy, lebar, tinggi, putar] dalam pecahan lebar halaman (cx,cy pecahan W,H)
const PL = (a) => a.map(([x, y, w, r]) => [x, y, w, w * 1.18, r]);
export const FREE = {
  2: [
    { n: 'Polaroid miring', free: PL([[0.5, 0.27, 0.58, -4], [0.5, 0.73, 0.58, 4]]), fr: 'polaroid' },
    { n: 'Berlian 2', free: [[0.5, 0.28, 0.62, 0.62, 0], [0.5, 0.72, 0.62, 0.62, 0]], fr: 'diamond' },
  ],
  3: [
    { n: 'Tumpukan 3', free: PL([[0.5, 0.26, 0.5, -4], [0.3, 0.72, 0.42, 5], [0.72, 0.7, 0.42, -6]]), fr: 'polaroid' },
    { n: 'Berlian 3', free: [[0.5, 0.3, 0.6, 0.6, 0], [0.27, 0.72, 0.44, 0.44, 0], [0.73, 0.72, 0.44, 0.44, 0]], fr: 'diamond' },
  ],
  4: [
    { n: 'Tumpukan 4', free: PL([[0.3, 0.25, 0.42, -6], [0.72, 0.29, 0.42, 5], [0.3, 0.73, 0.42, 4], [0.7, 0.77, 0.42, -5]]), fr: 'polaroid' },
    { n: 'Berlian 4', free: [[0.28, 0.27, 0.44, 0.44, 0], [0.72, 0.27, 0.44, 0.44, 0], [0.28, 0.73, 0.44, 0.44, 0], [0.72, 0.73, 0.44, 0.44, 0]], fr: 'diamond' },
  ],
  5: [
    { n: 'Berlian 5', free: [[0.5, 0.5, 0.56, 0.56, 0], [0.22, 0.2, 0.34, 0.34, 0], [0.78, 0.2, 0.34, 0.34, 0], [0.22, 0.8, 0.34, 0.34, 0], [0.78, 0.8, 0.34, 0.34, 0]], fr: 'diamond' },
    { n: 'Sorotan bulat', free: [[0.27, 0.22, 0.46, 0.34, 0, 'thin'], [0.73, 0.22, 0.46, 0.34, 0, 'thin'], [0.27, 0.78, 0.46, 0.34, 0, 'thin'], [0.73, 0.78, 0.46, 0.34, 0, 'thin'], [0.5, 0.5, 0.44, 0.44, 0, 'circle']], fr: 'thin' },
  ],
  6: [
    { n: 'Berlian 6', free: [[0.5, 0.5, 0.5, 0.5, 0], [0.22, 0.2, 0.32, 0.32, 0], [0.78, 0.2, 0.32, 0.32, 0], [0.13, 0.5, 0.2, 0.2, 0], [0.87, 0.5, 0.2, 0.2, 0], [0.5, 0.87, 0.3, 0.3, 0]], fr: 'diamond' },
    { n: 'Tumpukan 6', free: PL([[0.28, 0.18, 0.4, -5], [0.72, 0.2, 0.4, 4], [0.27, 0.5, 0.4, 3], [0.73, 0.52, 0.4, -4], [0.3, 0.82, 0.4, -3], [0.72, 0.83, 0.4, 6]]), fr: 'polaroid' },
  ],
};
for (const k of Object.keys(FREE)) TEMPLATES[k].push(...FREE[k]);

// Hitung kotak slot (x,y,w,h) dalam koordinat halaman
export function layoutSlots(tpl, W, H, withTitle = true) {
  if (tpl.free) { const m = Math.min(W, H); return tpl.free.map(([cx, cy, w, h, r, fr]) => ({ x: cx * W - (w * m) / 2, y: cy * H - (h * m) / 2, w: w * m, h: h * m, r, fr: fr || tpl.fr })); }
  const mx = W * 0.06;
  const top = withTitle ? H * 0.13 : H * 0.05;
  const bottom = withTitle ? H * 0.14 : H * 0.05;
  const cw = W - mx * 2, ch = H - top - bottom;
  const gap = Math.min(W, H) * 0.022;
  const cellW = (cw - gap * (tpl.c - 1)) / tpl.c;
  const cellH = (ch - gap * (tpl.r - 1)) / tpl.r;
  return tpl.cells.map(([c, r, cs, rs]) => ({
    x: mx + c * (cellW + gap),
    y: top + r * (cellH + gap),
    w: cs * cellW + (cs - 1) * gap,
    h: rs * cellH + (rs - 1) * gap,
  }));
}

export const COLORS = ['#3F3340', '#FFFFFF', '#B84A64', '#F08FA3', '#F4B8C5', '#F5C3A0', '#E58A4B', '#F2C58A', '#A9D8BE', '#4E9A78',
  '#9CC9E0', '#4A86B8', '#BBA9E3', '#6B55B0', '#9A5B2E', '#8C8591', '#26264A', '#D9B15A', '#B5C9A8', '#EF8E7A'];

export const PASTELS = ['#FDE9EE', '#FADFCB', '#FBF1D6', '#E4F2E8', '#DCEBF5', '#E7E0F5', '#F6EBE4', '#FFFFFF', '#F4B8C5', '#F5C3A0',
  '#F2D98D', '#A9D8BE', '#9CC9E0', '#BBA9E3', '#E8C9D6', '#CFE3C8', '#C9DDEB', '#D9CFE8', '#2F2A3A', '#26264A', '#3E5C4F', '#5B3A47'];

export const GRADIENTS = [
  ['#F9D5DE', '#E1D9F3'], ['#D3EBDD', '#D2E6F2'], ['#FADFCB', '#F9D5DE'], ['#E1D9F3', '#D2E6F2'], ['#FBF1D6', '#FADFCB'],
  ['#D2E6F2', '#FFFFFF'], ['#F9D5DE', '#FFFFFF'], ['#26264A', '#5B3A7A'], ['#BBA9E3', '#F4B8C5'], ['#A9D8BE', '#F2D98D'],
  ['#9CC9E0', '#E1D9F3'], ['#F5C3A0', '#F4B8C5'],
];

export const FONT_GROUPS = [
  { name: 'Lucu', fonts: [['Fredoka', 600], ['Baloo 2', 600], ['Chewy', 400], ['Sniglet', 800], ['Grandstander', 700], ['Sour Gummy', 600], ['Cherry Bomb One', 400], ['Lilita One', 400], ['Bubblegum Sans', 400], ['Mali', 600], ['Itim', 400]] },
  { name: 'Tulisan tangan', fonts: [['Caveat', 700], ['Patrick Hand', 400], ['Indie Flower', 400], ['Shadows Into Light', 400], ['Amatic SC', 700], ['Gaegu', 700], ['Kalam', 700], ['Gloria Hallelujah', 400], ['Coming Soon', 400], ['Permanent Marker', 400], ['Playpen Sans', 600], ['Delius', 400]] },
  { name: 'Cantik', fonts: [['Pacifico', 400], ['Dancing Script', 600], ['Great Vibes', 400], ['Lobster', 400], ['Sacramento', 400], ['Satisfy', 400], ['Parisienne', 400], ['Allura', 400], ['Kaushan Script', 400]] },
  { name: 'Judul tebal', fonts: [['Righteous', 400], ['Abril Fatface', 400], ['Fredericka the Great', 400]] },
  { name: 'Mesin ketik', fonts: [['Special Elite', 400], ['Courier Prime', 700]] },
  { name: 'Rapi', fonts: [['Nunito', 800], ['Quicksand', 700], ['Playfair Display', 600], ['Comfortaa', 700], ['Poppins', 600], ['Josefin Sans', 600], ['Cormorant Garamond', 600]] },
];
export const ALL_FONTS = FONT_GROUPS.flatMap((g) => g.fonts);
export const fontWeight = (name) => (ALL_FONTS.find((f) => f[0] === name) || [0, 600])[1];

const E = (s) => s.trim().split(/\s+/);
export const EMOJI = [
  { name: 'Wajah', list: E('😀 😃 😄 😁 😆 🥹 😊 😇 🙂 😉 😍 🥰 😘 😗 😋 😛 😜 🤪 🤗 🤭 🥳 😎 🤩 😴 😌 🤓 🥺 😢 😭 😂 🤣 😅 😮 😱 😤 🤔') },
  { name: 'Hati', list: E('❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💖 💗 💓 💞 💕 💝 💘 💌 ❣️ 💟 ♥️ 🫶 💋 🌹 🥀') },
  { name: 'Orang', list: E('👶 🧒 👧 👦 👩 👨 👪 👨‍👩‍👧‍👦 👩‍👧‍👦 👭 👫 🧕 👰 🤱 🙌 👏 🤝 👍 ✌️ 🤞 🫰 🙏 💪 👋 ☝️ 🤲') },
  { name: 'Bunga & alam', list: E('🌸 🌷 🌹 🌺 🌻 🌼 💐 🪷 🌿 🍀 🌱 🌳 🌴 🍃 🍂 🍁 🌾 🌵 🍄 🌈 ☀️ 🌤️ ⛅ ☁️ 🌧️ ⚡ ❄️ 🌙 ⭐ 🌟 ✨ 💫 🌊 🔥') },
  { name: 'Hewan', list: E('🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦆 🦉 🦋 🐛 🐝 🐞 🐢 🐠 🐬 🐳 🦄 🦒 🐘 🦓 🐿️ 🦔 🐇') },
  { name: 'Makanan', list: E('🍎 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥕 🌽 🍞 🧀 🍕 🍔 🍟 🌭 🍿 🍩 🍪 🎂 🧁 🍰 🍫 🍬 🍭 🍦 🧃 🥤 🍼 ☕ 🍵') },
  { name: 'Sekolah', list: E('🎒 📚 📖 ✏️ 🖍️ 🖊️ 📝 📐 📏 🔬 🔭 🧪 🧮 🎓 🏫 🚌 ⏰ 📌 📎 🎨 🖌️ 🏆 🥇 🏅 🎯 💡') },
  { name: 'Pesta', list: E('🎉 🎊 🎈 🎁 🎀 🪅 🎆 🎇 🥂 🎶 🎵 🎤 🎸 🥁 🎪 🎠 🎡 🎢 🎭 👑 💎 🪄 🎄 🎃') },
  { name: 'Ibadah & syukur', list: E('🕌 🕋 🌙 ☪️ 📿 🤲 🕊️ 🌴 ✈️ 🧳 🤍 🌅 🏝️ 🕯️') },
  { name: 'Jalan-jalan', list: E('✈️ 🚗 🚌 🚂 🚲 🛵 ⛵ 🚢 🗺️ 🧭 🏝️ 🏖️ ⛰️ 🏕️ 🏠 🏰 🗼 🌅 🌄 📷 📸 🧳 🛍️') },
  { name: 'Bayi & balita', list: E('👶 🍼 🧸 🐣 🐥 🎀 🧷 🛁 🧴 👣 🚼 🪀 🪁 🧩 🎠 🛝 🍼 🥣 🧦 🌙 💤 🤱 👼 🫧') },
  { name: 'Rumah', list: E('🏠 🏡 🛋️ 🛏️ 🪴 🕯️ 🧺 🧹 🍳 🥘 🍲 🫖 🪟 🚪 🔑 🧸 📺 🎮 📷 🖼️ 🧶 🪡 🛒 🎁') },
  { name: 'Liburan', list: E('🏖️ ⛱️ 🏝️ 🌊 🐚 🦀 🐠 🏕️ ⛺ 🌄 🌅 🗻 🏔️ 🌋 🎡 🎢 🗼 🏰 🏯 📸 🧳 🎒 🍹 🥥 🍉 🕶️ 👒 🩴') },
  { name: 'Olahraga', list: E('⚽ 🏀 🏐 🏸 🎾 🏓 🏊 🚴 🤸 🥋 🏃 ⛹️ 🛹 🛼 ⛸️ 🥅 🏆 🥇 🥈 🥉 🎖️ 🏅 🤾 🧗 🏇') },
  { name: 'Ulang tahun', list: E('🎂 🧁 🍰 🕯️ 🎈 🎉 🎊 🎁 🎀 🥳 👑 🪅 🍭 🍬 🍫 🍩 🍪 🥤 🎵 🎶 ✨ 💝 🎆 🌟') },
  { name: 'Hari besar', list: E('🌙 ⭐ 🕌 🤲 🍽️ 🥮 🧧 🎆 🇮🇩 🎏 🎐 🪔 🎄 🎅 ❄️ ☃️ 🎃 🐣 🌷 💐 🎓 📜 🏅') },
  { name: 'Simbol', list: E('✅ ❗ ❓ 💯 🔔 ➕ ➡️ 📍 🏷️ ♾️ 🆒 🆕 🔖 💬 💭 🗨️') },
];

// Stiker kertas (digambar lewat kode)
const TAPE_COLORS = ['#F4B8C5', '#A9D8BE', '#BBA9E3', '#F5C3A0', '#9CC9E0', '#F2D98D'];
export const PAPERS = [
  {
    id: 'tape', name: 'Tape',
    items: [
      ...TAPE_COLORS.map((a) => ({ v: 'tape', c: { k: 'solid', a }, w: 300, h: 84 })),
      ...TAPE_COLORS.slice(0, 4).map((a, i) => ({ v: 'tape', c: { k: 'stripe', a, b: '#FFFFFF' }, w: 300, h: 84 })),
      ...TAPE_COLORS.slice(0, 4).map((a) => ({ v: 'tape', c: { k: 'dots', a, b: '#FFFFFF' }, w: 300, h: 84 })),
      ...TAPE_COLORS.map((a) => ({ v: 'tape', c: { k: 'check', a, b: '#FFFFFF' }, w: 300, h: 84 })),
      ...['#C9B7A0', '#E6CDAA', '#B5C9A8', '#E1D9F3', '#FDE9EE', '#3F3340'].map((a, i) => ({ v: 'tape', c: { k: ['solid', 'dots', 'stripe', 'dots', 'stripe', 'dots'][i], a, b: i === 5 ? '#F4B8C5' : '#FFFFFF' }, w: 300, h: 84 })),
    ],
  },
  {
    id: 'bunting', name: 'Bendera',
    items: [
      { v: 'bunting', cols: ['#F4B8C5', '#A9D8BE', '#E1D9F3', '#FADFCB', '#D2E6F2'], w: 700, h: 170 },
      { v: 'bunting', cols: ['#F4B8C5', '#F2D98D', '#A9D8BE', '#9CC9E0', '#BBA9E3'], w: 700, h: 170 },
      { v: 'bunting', cols: ['#F5C3A0', '#F2D98D', '#F4B8C5', '#FFFFFF', '#A9D8BE'], w: 700, h: 170 },
      { v: 'bunting', cols: ['#BBA9E3', '#E1D9F3', '#F4B8C5', '#FDE9EE', '#BBA9E3'], w: 700, h: 170 },
      { v: 'bunting', cols: ['#F4B8C5', '#FFFFFF', '#F4B8C5', '#FFFFFF', '#F4B8C5'], w: 700, h: 170 },
      { v: 'bunting', cols: ['#9CC9E0', '#FFFFFF', '#9CC9E0', '#FFFFFF', '#9CC9E0'], w: 700, h: 170 },
    ],
  },
  {
    id: 'banner', name: 'Pita',
    items: ['#F4B8C5', '#A9D8BE', '#BBA9E3', '#F5C3A0', '#9CC9E0', '#F2D98D'].map((c) => ({ v: 'banner', c, text: 'Happy Day', font: 'Fredoka', w: 560, h: 150 })),
  },
  {
    id: 'badge', name: 'Lencana',
    items: ['#F4B8C5', '#A9D8BE', '#BBA9E3', '#F5C3A0'].map((c) => ({ v: 'badge', c, text: 'Best\nDay', font: 'Fredoka', w: 300, h: 300 })),
  },
  {
    id: 'note', name: 'Catatan',
    items: ['#FFFDF8', '#FBF1D6', '#E4F2E8', '#FDE9EE', '#DCEBF5'].map((c) => ({ v: 'note', c, text: 'Tulis\ncatatan', font: 'Caveat', w: 360, h: 300 })),
  },
  {
    id: 'tornband', name: 'Sobekan',
    items: ['#FFFFFF', '#FBF4E4', '#FDE9EE', '#E4F2E8'].map((c) => ({ v: 'tornband', c, text: 'Love My Family', font: 'Fredoka', w: 900, h: 190 })),
  },
  {
    id: 'leaf', name: 'Daun',
    items: [
      { v: 'leaf', seed: 4, cols: ['#4E9A78', '#6DB38F', '#A9D8BE'], w: 380, h: 380 },
      { v: 'leaf', seed: 9, cols: ['#8AA66A', '#B5C9A8', '#6E8F5A'], w: 380, h: 380 },
      { v: 'leaf', seed: 15, cols: ['#F4B8C5', '#F08FA3', '#A9D8BE'], w: 380, h: 380 },
      { v: 'leaf', seed: 21, cols: ['#F2D98D', '#F5C3A0', '#B5C9A8'], w: 380, h: 380 },
    ],
  },
  {
    id: 'bubble', name: 'Balon kata',
    items: ['#FFFFFF', '#FDE9EE', '#E4F2E8', '#F4F0FB', '#FBF1D6', '#DCEBF5'].map((c, i) => ({ v: 'bubble', c, text: ['Hai!', 'Seru!', 'Sayang', 'Yeay!', 'Wow', 'Lucu'][i], font: 'Fredoka', w: 420, h: 220 })),
  },
  {
    id: 'cloudlbl', name: 'Awan teks',
    items: ['#FFFFFF', '#FDE9EE', '#F4F0FB', '#E4F2E8'].map((c) => ({ v: 'cloud', c, text: 'Mimpi indah', font: 'Sniglet', w: 520, h: 300 })),
  },
  {
    id: 'heartlbl', name: 'Hati teks',
    items: ['#F4B8C5', '#F08FA3', '#BBA9E3', '#FDE9EE'].map((c) => ({ v: 'heartlbl', c, text: 'Love', font: 'Pacifico', tc: c === '#FDE9EE' ? '#B84A64' : '#FFFFFF', w: 360, h: 330 })),
  },
  {
    id: 'burst', name: 'Ledakan',
    items: ['#F2D98D', '#F4B8C5', '#A9D8BE', '#BBA9E3'].map((c) => ({ v: 'burst', c, text: 'Hore!', font: 'Lilita One', w: 340, h: 340 })),
  },
  {
    id: 'ticket', name: 'Tiket',
    items: ['#F4B8C5', '#A9D8BE', '#BBA9E3', '#9CC9E0'].map((c) => ({ v: 'ticket', c, text: 'Liburan 2026', font: 'Righteous', tc: '#FFFFFF', w: 560, h: 200 })),
  },
  {
    id: 'tag', name: 'Label gantung',
    items: ['#FBF1D6', '#FDE9EE', '#E4F2E8', '#E6CDAA'].map((c) => ({ v: 'tag', c, text: 'Kenangan', font: 'Caveat', w: 440, h: 170 })),
  },
  {
    id: 'rosette', name: 'Medali',
    items: ['#F4B8C5', '#9CC9E0', '#A9D8BE', '#F2D98D'].map((c) => ({ v: 'rosette', c, text: 'Juara', font: 'Fredoka', w: 300, h: 400 })),
  },
  {
    id: 'stampc', name: 'Stempel',
    items: ['#C2456B', '#3B7AA3', '#3E7A5C', '#6B55B0'].map((c, i) => ({ v: 'stampc', c, text: ['Hari\npertama', 'Lulus!', 'Sehat\nselalu', 'Best\nday'][i], font: 'Special Elite', w: 300, h: 300 })),
  },
  {
    id: 'doodle', name: 'Coretan',
    items: [['heart', '#F08FA3'], ['star', '#E8B84A'], ['arrow', '#6B55B0'], ['squiggle', '#3E7A5C'], ['swirl', '#C2456B'], ['sparkle', '#E8B84A'], ['circle', '#F08FA3'], ['underline', '#3B7AA3'], ['heart', '#3F3340'], ['star', '#9CC9E0'], ['sparkle', '#FFFFFF'], ['arrow', '#3F3340']]
      .map(([k2, c]) => ({ v: 'doodle', k2, c, w: ['arrow', 'squiggle', 'underline'].includes(k2) ? 360 : 240, h: ['arrow', 'squiggle', 'underline'].includes(k2) ? 140 : 240 })),
  },
  {
    id: 'confetti', name: 'Konfeti',
    items: [{ v: 'confetti', seed: 3, w: 520, h: 360 }, { v: 'confetti', seed: 11, w: 520, h: 360 }, { v: 'confetti', seed: 29, w: 520, h: 360 }],
  },
];

export const THEMES = [
  { id: 'pastel', name: 'Pastel Manis', bg: { t: 'pat', id: 'gingham', fg: '#F4B8C5', bg: '#FFF3F5' }, frame: 'polaroid', font: 'Fredoka', tc: '#B84A64', accent: '#F4B8C5' },
  { id: 'kraft', name: 'Kraft Retro', bg: { t: 'pat', id: 'kraft', fg: '#8A6A44', bg: '#E6CDAA' }, frame: 'polaroid', font: 'Special Elite', tc: '#4A3B2C', accent: '#B8845A' },
  { id: 'school', name: 'Sekolah Ceria', bg: { t: 'pat', id: 'grid', fg: '#9CC9E0', bg: '#FFFFFF' }, frame: 'round', font: 'Baloo 2', tc: '#2F6F8C', accent: '#9CC9E0' },
  { id: 'party', name: 'Pesta Ultah', bg: { t: 'pat', id: 'dots', fg: '#CFC2EC', bg: '#F4F0FB' }, frame: 'torn', font: 'Chewy', tc: '#6B55B0', accent: '#BBA9E3' },
  { id: 'garden', name: 'Taman Bunga', bg: { t: 'pat', id: 'flowers', fg: '#F4B8C5', bg: '#EEF7F0' }, frame: 'stamp', font: 'Dancing Script', tc: '#3E7A5C', accent: '#A9D8BE' },
  { id: 'sky', name: 'Langit Awan', bg: { t: 'pat', id: 'clouds', fg: '#FFFFFF', bg: '#CFE5F3' }, frame: 'round', font: 'Quicksand', tc: '#3B7AA3', accent: '#9CC9E0' },
  { id: 'bw', name: 'Hitam Putih', bg: { t: 'pat', id: 'stripes', fg: '#DADADA', bg: '#F7F7F7' }, frame: 'thin', font: 'Playfair Display', tc: '#2B2B2B', accent: '#8C8591', filter: 'bw' },
  { id: 'night', name: 'Malam Bintang', bg: { t: 'pat', id: 'stars', fg: '#F2D98D', bg: '#26264A' }, frame: 'plain', font: 'Pacifico', tc: '#FFFFFF', accent: '#F2D98D' },
  { id: 'berry', name: 'Strawberry', bg: { t: 'pat', id: 'hearts', fg: '#F08FA3', bg: '#FFF0F3' }, frame: 'round', font: 'Lobster', tc: '#C2456B', accent: '#F08FA3' },
  { id: 'rainbow', name: 'Pelangi', bg: { t: 'pat', id: 'confetti', fg: '#F4B8C5', bg: '#FFFDF8' }, frame: 'plain', font: 'Sniglet', tc: '#B84A64', accent: '#F4B8C5' },
  { id: 'calm', name: 'Hijau Tenang', bg: { t: 'pat', id: 'waves', fg: '#B5C9A8', bg: '#F1F6EC' }, frame: 'thin', font: 'Nunito', tc: '#3E5C4F', accent: '#B5C9A8' },
  { id: 'lavender', name: 'Lavender', bg: { t: 'pat', id: 'flowers', fg: '#BBA9E3', bg: '#F6F2FC' }, frame: 'round', font: 'Parisienne', tc: '#6B55B0', accent: '#BBA9E3' },
  { id: 'peach', name: 'Peach Lembut', bg: { t: 'grad', a: '#FFF1E6', b: '#FDE2E4' }, frame: 'polaroid', font: 'Grandstander', tc: '#B5604A', accent: '#F5C3A0' },
  { id: 'mint', name: 'Mint Segar', bg: { t: 'pat', id: 'dots', fg: '#A9D8BE', bg: '#F3FAF6' }, frame: 'round', font: 'Comfortaa', tc: '#2F6F55', accent: '#A9D8BE' },
  { id: 'ocean', name: 'Laut Biru', bg: { t: 'pat', id: 'waves', fg: '#9CC9E0', bg: '#F2F8FC' }, frame: 'round', font: 'Bubblegum Sans', tc: '#2F6F8C', accent: '#9CC9E0' },
  { id: 'baby', name: 'Bayi Mungil', bg: { t: 'pat', id: 'clouds', fg: '#FFFFFF', bg: '#F9D5DE' }, frame: 'circle', font: 'Sour Gummy', tc: '#B84A64', accent: '#F4B8C5' },
  { id: 'babyblue', name: 'Bayi Biru', bg: { t: 'pat', id: 'stars', fg: '#FFFFFF', bg: '#CFE5F3' }, frame: 'circle', font: 'Sour Gummy', tc: '#3B7AA3', accent: '#9CC9E0' },
  { id: 'vintage', name: 'Vintage Cokelat', bg: { t: 'pat', id: 'paper', fg: '#E8DCC8', bg: '#F5EBDA' }, frame: 'stamp', font: 'Cormorant Garamond', tc: '#5A4632', accent: '#C9B7A0', filter: 'sepia' },
  { id: 'journal', name: 'Jurnal Harian', bg: { t: 'pat', id: 'lined', fg: '#E3A6B4', bg: '#FFFDF8' }, frame: 'tape', font: 'Gaegu', tc: '#4A3B2C', accent: '#F4B8C5' },
  { id: 'scrap', name: 'Scrapbook Kraft', bg: { t: 'pat', id: 'kraft', fg: '#6E7F66', bg: '#C9D4BD' }, frame: 'torn', font: 'Permanent Marker', tc: '#3E4A38', accent: '#B5C9A8' },
  { id: 'ramadan', name: 'Ramadan Syahdu', bg: { t: 'pat', id: 'stars', fg: '#F2D98D', bg: '#1F3B35' }, frame: 'thin', font: 'Kaushan Script', tc: '#F2D98D', accent: '#F2D98D' },
  { id: 'lebaran', name: 'Lebaran Hijau', bg: { t: 'pat', id: 'diamond', fg: '#A9D8BE', bg: '#F3FAF6' }, frame: 'thin', font: 'Satisfy', tc: '#2F6F55', accent: '#E8B84A' },
  { id: 'birthday', name: 'Ultah Pelangi', bg: { t: 'pat', id: 'confetti', fg: '#BBA9E3', bg: '#FFFDF8' }, frame: 'polaroid', font: 'Cherry Bomb One', tc: '#C2456B', accent: '#F4B8C5' },
  { id: 'cinema', name: 'Film Klasik', bg: { t: 'color', c: '#2B2730' }, frame: 'film', font: 'Righteous', tc: '#F7F4EE', accent: '#F2D98D' },
  { id: 'minimal', name: 'Putih Bersih', bg: { t: 'color', c: '#FFFFFF' }, frame: 'thin', font: 'Josefin Sans', tc: '#3F3340', accent: '#D9CCD1' },
  { id: 'elegant', name: 'Elegan Krem', bg: { t: 'grad', a: '#FBF6EC', b: '#EFE3D0' }, frame: 'thin', font: 'Allura', tc: '#6A5440', accent: '#C9B7A0' },
  { id: 'checkpink', name: 'Kotak Pink', bg: { t: 'pat', id: 'checker', fg: '#F4B8C5', bg: '#FFFFFF' }, frame: 'polaroid', font: 'Lilita One', tc: '#C2456B', accent: '#F4B8C5' },
  { id: 'sunny', name: 'Kuning Ceria', bg: { t: 'pat', id: 'dots', fg: '#F2D98D', bg: '#FFFBEA' }, frame: 'round', font: 'Mali', tc: '#7A6420', accent: '#F2D98D' },
  { id: 'forest', name: 'Hutan Daun', bg: { t: 'grad', a: '#EAF3E4', b: '#D6E7D0' }, frame: 'polaroid', font: 'Kalam', tc: '#3E5C4F', accent: '#8AA66A' },
  { id: 'school2', name: 'Buku Tulis', bg: { t: 'pat', id: 'grid', fg: '#F4B8C5', bg: '#FFFFFF' }, frame: 'tape', font: 'Playpen Sans', tc: '#6B55B0', accent: '#BBA9E3' },
  { id: 'galaxy', name: 'Galaksi Ungu', bg: { t: 'pat', id: 'stars', fg: '#FFFFFF', bg: '#3A2E5C' }, frame: 'circle', font: 'Fredericka the Great', tc: '#F6F2FC', accent: '#BBA9E3' },
  { id: 'rain', name: 'Musim Hujan', bg: { t: 'pat', id: 'stripes', fg: '#B9D6E8', bg: '#EEF5FA' }, frame: 'tape', font: 'Caveat', tc: '#4A6A82', accent: '#9CC9E0' },
];

export const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS_ID[m - 1]} ${y}`;
}
export function fmtAge(birth, iso) {
  if (!birth || !iso) return '';
  const [by, bm, bd] = birth.split('-').map(Number);
  const [y, m, d] = iso.split('-').map(Number);
  let months = (y - by) * 12 + (m - bm);
  let days = d - bd;
  if (days < 0) { months -= 1; const pm = new Date(y, m - 1, 0).getDate(); days += pm; }
  if (months < 0) return 'Belum lahir';
  const yr = Math.floor(months / 12), mo = months % 12;
  if (yr === 0) return mo === 0 ? `${days} hari` : `${mo} bulan${days ? ' ' + days + ' hari' : ''}`;
  return mo === 0 ? `${yr} tahun` : `${yr} tahun ${mo} bulan`;
}
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
