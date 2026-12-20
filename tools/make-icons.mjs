// Draws the Wellness icon (split cardinal/cobalt plate with a white ↗ arrow) and writes
// PNGs + an SVG into docs/icons. No image libraries: a tiny supersampled rasterizer + zlib.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'icons');
mkdirSync(OUT, { recursive: true });

const TOP = [0xa3, 0x1f, 0x34], BOT = [0x27, 0x47, 0xd8], WHITE = [255, 255, 255];

// Geometry on a 1024 grid. Arrow = three stroked segments with round caps.
function geometry(k = 1) {
  const c = 512, s = 230 * k, w = 104 * k;
  const a = [c - s, c + s], b = [c + s, c - s];
  const head = 190 * k;
  return { w, segs: [[a, b], [[b[0] - head * 1.25, b[1]], b], [b, [b[0], b[1] + head * 1.25]]], seam: 512 };
}

function distSeg(px, py, [x1, y1], [x2, y2]) {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  const qx = x1 + t * dx, qy = y1 + t * dy;
  return Math.hypot(px - qx, py - qy);
}

function render(size, k) {
  const g = geometry(k);
  const ss = 4, px = new Uint8Array(size * size * 4);
  const scale = 1024 / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, gg = 0, b = 0;
    for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
      const X = (x + (sx + 0.5) / ss) * scale, Y = (y + (sy + 0.5) / ss) * scale;
      let col = Y < g.seam ? TOP : BOT;
      if (g.segs.some((sg) => distSeg(X, Y, sg[0], sg[1]) <= g.w / 2)) col = WHITE;
      r += col[0]; gg += col[1]; b += col[2];
    }
    const n = ss * ss, i = (y * size + x) * 4;
    px[i] = r / n; px[i + 1] = gg / n; px[i + 2] = b / n; px[i + 3] = 255;
  }
  return px;
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const PROVENANCE = 'Wellness app icon. Drawn procedurally by tools/make-icons.mjs (no image generation, no stock): top half #A31F34, bottom half #2747D8, white up-right arrow.';
function png(size, k) {
  const px = render(size, k);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; Buffer.from(px.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const text = Buffer.concat([Buffer.from('Description\0'), Buffer.from(PROVENANCE)]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('tEXt', text), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

for (const [name, size, k] of [['icon-180.png', 180, 1], ['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, 0.78]]) {
  writeFileSync(join(OUT, name), png(size, k));
}

const g = geometry(1);
const line = (s) => `<line x1="${s[0][0]}" y1="${s[0][1]}" x2="${s[1][0]}" y2="${s[1][1]}"/>`;
writeFileSync(join(OUT, 'icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><!-- ${PROVENANCE} --><rect width="1024" height="512" fill="#A31F34"/><rect y="512" width="1024" height="512" fill="#2747D8"/><g stroke="#fff" stroke-width="${g.w}" stroke-linecap="round" stroke-linejoin="round">${g.segs.map(line).join('')}</g></svg>\n`);
console.log('icons written to', OUT);
