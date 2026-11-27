// Draws the app icon (public/icon.svg and the PNG sizes iOS and Android want) from one shape list, no dependencies.
//   node scripts/make-icons.js
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = '#0F172A';
// in a 512 box: a brick mountain (stepped layers, like stacked plates), a snow cap, studs on top, an orange skier flag
const SHAPES = [
  { c: '#334155', r: [56, 368, 400, 64] },
  { c: '#475569', r: [104, 304, 304, 64] },
  { c: '#64748B', r: [152, 240, 208, 64] },
  { c: '#F8FAFC', r: [200, 176, 112, 64] },
  { c: '#F8FAFC', circ: [228, 164, 18] }, { c: '#F8FAFC', circ: [284, 164, 18] },
  { c: '#E2E8F0', r: [152, 240, 48, 20] }, { c: '#E2E8F0', r: [312, 240, 48, 20] },
  { c: '#F97316', r: [252, 84, 10, 92] }, { c: '#F97316', tri: [262, 84, 332, 106, 262, 128] },
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${BG}"/>` +
  SHAPES.map((s) => s.r ? `<rect x="${s.r[0]}" y="${s.r[1]}" width="${s.r[2]}" height="${s.r[3]}" rx="6" fill="${s.c}"/>`
    : s.circ ? `<circle cx="${s.circ[0]}" cy="${s.circ[1]}" r="${s.circ[2]}" fill="${s.c}"/>`
    : `<polygon points="${s.tri.join(' ')}" fill="${s.c}"/>`).join('') + '</svg>\n';
writeFileSync('public/icon.svg', svg);

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const inTri = (x, y, [ax, ay, bx, by, cx, cy]) => {
  const d = (px, py, qx, qy, rx, ry) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry);
  const d1 = d(x, y, ax, ay, bx, by), d2 = d(x, y, bx, by, cx, cy), d3 = d(x, y, cx, cy, ax, ay);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
function colourAt(x, y) {   // x, y in the 512 box
  let c = rgb(BG);
  for (const s of SHAPES) {
    const hit = s.r ? x >= s.r[0] && x < s.r[0] + s.r[2] && y >= s.r[1] && y < s.r[1] + s.r[3]
      : s.circ ? Math.hypot(x - s.circ[0], y - s.circ[1]) <= s.circ[2] : inTri(x, y, s.tri);
    if (hit) c = rgb(s.c);
  }
  return c;
}
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1)), ss = 3;   // 3x3 supersampling
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0];
      for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
        const c = colourAt((x + (i + 0.5) / ss) * 512 / size, (y + (j + 0.5) / ss) * 512 / size);
        acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
      }
      const o = y * (size * 3 + 1) + 1 + x * 3;
      for (let k = 0; k < 3; k++) raw[o + k] = Math.round(acc[k] / (ss * ss));
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
for (const s of [180, 192, 512]) writeFileSync(`public/icon-${s}.png`, png(s));
console.log('icons written');
