// สร้างไอคอนพิกเซล "บ้านไม้" (icon.png 256px + icon.ico) ไม่ต้องใช้แพ็กเกจเพิ่ม
// รัน: node make-icon.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const C = {
  '.': null,
  o: [253, 80, 3], // หลังคาส้ม HFT
  O: [196, 58, 0],
  w: [176, 112, 64], // ผนังไม้
  W: [130, 78, 40],
  y: [255, 214, 102], // หน้าต่างไฟเปิด
  n: [27, 42, 74], // กรมท่า
  g: [76, 160, 80], // หญ้า
  G: [48, 112, 56],
  s: [240, 240, 240], // ควัน
};
const ART = [
  '................',
  '...........ss...',
  '..........ss....',
  '.......oo.nn....',
  '......oooonn....',
  '.....oooooon....',
  '....oooooooo....',
  '...oooooooooo...',
  '..OOOOOOOOOOOO..',
  '...wwwwwwwwww...',
  '...wyywwwwyyw...',
  '...wyywnnwyyw...',
  '...WwwwnnwwwW...',
  '...wwwwnnwwww...',
  '.gggggggggggggg.',
  '..GGGGGGGGGGGG..',
];

function render(size) {
  const k = size / 16, buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = C[ART[Math.floor(y / k)][Math.floor(x / k)]];
    if (!c) continue;
    const i = (y * size + x) * 4;
    buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
  }
  return buf;
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size) {
  const rgba = render(size), raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const sizes = [16, 32, 48, 256], pngs = sizes.map(png);
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((s, i) => {
  const e = 6 + i * 16;
  head[e] = s === 256 ? 0 : s; head[e + 1] = s === 256 ? 0 : s; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += pngs[i].length;
});
fs.writeFileSync(path.join(__dirname, 'icon.ico'), Buffer.concat([head, ...pngs]));
fs.writeFileSync(path.join(__dirname, 'icon.png'), pngs[3]);
fs.writeFileSync(path.join(__dirname, 'tray.png'), pngs[1]);
console.log('icon.ico, icon.png, tray.png created');
