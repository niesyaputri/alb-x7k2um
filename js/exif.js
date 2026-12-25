// Membaca tanggal foto (EXIF DateTimeOriginal) dari berkas JPEG
export async function readExifDate(file) {
  try {
    const buf = await file.slice(0, 262144).arrayBuffer();
    const v = new DataView(buf);
    if (v.getUint16(0) !== 0xFFD8) return null;
    let off = 2;
    while (off < v.byteLength - 4) {
      const marker = v.getUint16(off);
      const len = v.getUint16(off + 2);
      if (marker === 0xFFE1 && v.getUint32(off + 4) === 0x45786966) { // "Exif"
        return parseTiff(v, off + 10);
      }
      if ((marker & 0xFF00) !== 0xFF00) break;
      off += 2 + len;
    }
  } catch (e) { /* tidak ada EXIF */ }
  return null;
}

function parseTiff(v, base) {
  const little = v.getUint16(base) === 0x4949;
  const u16 = (o) => v.getUint16(o, little);
  const u32 = (o) => v.getUint32(o, little);
  const ifd0 = base + u32(base + 4);
  let exifPtr = 0, dt = null;
  const n0 = u16(ifd0);
  for (let i = 0; i < n0; i++) {
    const e = ifd0 + 2 + i * 12;
    const tag = u16(e);
    if (tag === 0x8769) exifPtr = u32(e + 8);
    if (tag === 0x0132) dt = readAscii(v, base, e, little);
  }
  let orig = null;
  if (exifPtr) {
    const ifd = base + exifPtr;
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      const tag = u16(e);
      if (tag === 0x9003) orig = readAscii(v, base, e, little);
      else if (tag === 0x9004 && !orig) orig = readAscii(v, base, e, little);
    }
  }
  return parseDate(orig || dt);
}

function readAscii(v, base, e, little) {
  const count = v.getUint32(e + 4, little);
  const ptr = count > 4 ? base + v.getUint32(e + 8, little) : e + 8;
  let s = '';
  for (let i = 0; i < count - 1; i++) s += String.fromCharCode(v.getUint8(ptr + i));
  return s;
}

let wantTime = false;
// Tanggal dan jam: 'YYYY-MM-DDTHH:MM:SS' (untuk mengurutkan foto di hari yang sama)
export async function readExifDateTime(file) { wantTime = true; try { return await readExifDate(file); } finally { wantTime = false; } }
function parseDate(s) {
  if (!s) return null;
  const m = /^(\d{4}):(\d{2}):(\d{2})(?:[ T](\d{2}):(\d{2}):?(\d{2})?)?/.exec(s);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (!y || !mo || !d) return null;
  if (wantTime && m[4]) return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '00'}`;
  return `${m[1]}-${m[2]}-${m[3]}`;
}
