// Generates icons/icon{16,48,128}.png (no deps). Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };

// Shape in a unit square: rounded accent tile with a white folder-tab glyph.
const inRound = (x, y, x0, y0, x1, y1, r) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};
const sample = (x, y) => {
  if (!inRound(x, y, 0, 0, 1, 1, 0.22)) return [0, 0, 0, 0];
  const white = inRound(x, y, 0.2, 0.34, 0.8, 0.76, 0.06) || inRound(x, y, 0.2, 0.22, 0.46, 0.4, 0.05);
  if (white) {
    const dark = inRound(x, y, 0.3, 0.5, 0.7, 0.58, 0.02); // text-line detail
    return dark ? [88, 101, 220, 255] : [255, 255, 255, 255];
  }
  return [68, 85, 214, 255];
};
function png(size) {
  const S = 4, raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let a = [0, 0, 0, 0];
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const p = sample((x + (i + .5) / S) / size, (y + (j + .5) / S) / size);
        a[0] += p[0] * p[3]; a[1] += p[1] * p[3]; a[2] += p[2] * p[3]; a[3] += p[3];
      }
      const o = y * (size * 4 + 1) + 1 + x * 4, n = S * S;
      raw[o] = a[3] ? a[0] / a[3] : 0; raw[o + 1] = a[3] ? a[1] / a[3] : 0; raw[o + 2] = a[3] ? a[2] / a[3] : 0; raw[o + 3] = a[3] / n;
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
mkdirSync(new URL('../icons/', import.meta.url), { recursive: true });
for (const s of [16, 48, 128]) writeFileSync(new URL(`../icons/icon${s}.png`, import.meta.url), png(s));
