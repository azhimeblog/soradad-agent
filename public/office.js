// ===== โฮมออฟฟิศบ้านไม้กลางป่า — พิกเซลไอโซเมตริก =====
// ใช้ของจาก app.js: state, P, poly, pts, track, HFT, esc, roomStatus, fit, applyVB, drag, openRoom, addRoom, updateChips, $
// พิกัดโลก: ผนังไม้ซุงด้านหลัง (y=0) มีมุมออกกำลังกาย · ผนังซ้าย (x=0) มีครัว · ด้านหน้า = ลานหญ้า/กองไฟ/บ่อน้ำ · รอบๆ = ป่า
const ZW = 6, ZD = 5, AIS = 1.4, X0 = 3.2, Y0 = 3.2, WALL_H = 3.0;
const layout = { cols: 2, rows: 1, FW: 10, FD: 10, zones: {}, spots: [], catSpots: [], wander: [], sig: '', yard: null };
const aisleY = (k) => Y0 + k * (ZD + AIS) - AIS / 2;
const aisleX = (j) => X0 + j * (ZW + AIS) - AIS / 2;
const zoneOf = (i, cols) => { const col = i % cols, row = Math.floor(i / cols); return { col, row, zx: X0 + col * (ZW + AIS), zy: Y0 + row * (ZD + AIS) }; };
const { Raster, sprite, sh, mix, hash, noise, dith } = PIX;

let OBJS = [];
const obj = (d, svg, attrs = '') => OBJS.push({ d, svg: `<g class="o" data-d="${d.toFixed(2)}" ${attrs}>${svg}</g>` });
const put = (s, wx, wy, wz = 0, extra = '') => { const [sx, sy] = P(wx, wy, wz); return `<image href="${s.url}" x="${s.x + Math.round(sx)}" y="${s.y + Math.round(sy)}" width="${s.w}" height="${s.h}" ${extra}/>`; };
const E = (x0, y0, z0, x1, y1, z1) => [[x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0], [x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1]];
// sprite ของเฟอร์นิเจอร์ วาดในพิกัดโลกเฉพาะที่ (จุดยึด 0,0,0) แล้ววางด้วย put()
const W = (key, ext, draw, outline = true) => sprite(key, () => { const R = Raster.world(ext, 3); draw(R); if (outline) R.outline(0.55); return R; });
// sprite วาดในพิกัดจอ (เช่น ต้นไม้) จุดยึด = (ax, ay) ในภาพ
const S2 = (key, w, h, ax, ay, draw) => sprite(key, () => { const R = new Raster(w, h, -ax, -ay); draw(R, (x, y) => [x + ax, y + ay]); return R; });
const floorText = (x, y, txt, size, fill, weight = 700) => { const [tx, ty] = P(x, y, 0.01); return `<text class="ftxt" transform="matrix(0.894 0.447 -0.894 0.447 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(txt)}</text>`; };
const wallText = (x, z, txt, size, fill, cls = '') => { const [tx, ty] = P(x, 0, z); return `<text class="wtxt ${cls}" transform="matrix(0.894 0.447 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="${size}" fill="${fill}">${txt}</text>`; };

const WOOD = '#b5794a', WOOD_D = '#7a4a2a', LEAF = ['#24503a', '#33703f', '#4d944c', '#78bd5e'];
const BOOKS = ['#e0505f', '#4d8bff', '#ffd23f', '#5fbf7a', '#b07cff', '#ff9f43', '#f4efe6', '#3d6b8f'];

// ---------- พื้น: เกาะหญ้า + พื้นไม้ในบ้าน + พรมแต่ละแผนก + ครัว + ลาน ----------
function plank(x, y, i, j, tone = 0) {
  const row = Math.floor(y * 2), fv = y * 2 - row;
  const off = hash(row, 7) * 3, u = (x + off) / 3, board = Math.floor(u);
  if (fv < 0.13 || u - board < 0.022) return '#6e4328';
  const t = hash(row, board, 3);
  let c = t < 0.33 ? '#c99059' : t < 0.66 ? '#bd844f' : '#d29b62';
  if (hash(i, j >> 1, 11) < 0.07) c = sh(c, -0.08);
  else if (fv > 0.8 && dith(i, j, 0.5)) c = sh(c, 0.06);
  return tone ? sh(c, tone) : c;
}
function rugPx(u, v, w, h, pal, i, j) {
  const e = Math.min(u, v, w - u, h - v);
  if (e < 0.1) return sh(pal.c, -0.42);
  if (e < 0.32) return (Math.floor(u * 4) + Math.floor(v * 4)) & 1 ? sh(pal.c, -0.12) : sh(pal.c, 0.12);
  if (e < 0.4) return sh(pal.c, -0.3);
  const cx = Math.abs(u - w / 2) / (w / 2), cy = Math.abs(v - h / 2) / (h / 2);
  if (Math.abs(cx + cy - 0.55) < 0.05) return sh(pal.c, -0.05);
  return ((i >> 1) + j) & 1 ? pal.rug : sh(pal.rug, -0.05);
}
function grassPx(x, y, i, j, ao) {
  const n = noise(x * 0.45, y * 0.45, 1) * 0.7 + noise(x * 1.6, y * 1.6, 2) * 0.3;
  let v = Math.max(0, Math.min(2.99, n * 3.6 - 0.4 - ao));
  let k = Math.floor(v);
  if (k < 2 && dith(i, j, v - k)) k++;
  let c = ['#3d7a3c', '#4c8d40', '#5fa146', '#77b752'][k];
  const h = hash(i, j, 5);
  if (h < 0.02) c = '#8fcf62'; else if (h > 0.985) c = '#2f6533';
  return c;
}
function floorSprite(ctx) {
  const { FW, FD, zones, yard, wins, key } = ctx;
  const IX0 = -6, IY0 = -6, IX1 = FW + 6, IY1 = FD + 7, CL = 1.7;
  return sprite('floor|' + key, () => {
    const R = Raster.world([[IX0, IY0, 0], [IX1, IY0, 0], [IX0, IY1, 0], [IX1, IY1, 0], [IX1, IY1, -CL], [IX0, IY1, -CL], [IX1, IY0, -CL]], 2);
    const soil = (x, y, z, i, j) => {
      if (z > -0.14) return z > -0.06 ? '#3d7a3c' : '#2f6533';
      const n = noise((x + y) * 1.4, z * 3, 9);
      if (hash(i >> 2, j >> 1, 4) < 0.05) return '#8d8577';
      if (hash(i, j, 6) < 0.03) return '#3a2414';
      return n < 0.35 ? '#5c3a22' : n < 0.7 ? '#6e4729' : '#7f5533';
    };
    R.face([[IX1, IY0, -CL], [IX1, IY1, -CL], [IX1, IY1, 0], [IX1, IY0, 0]], 'R', (x, y, z, i, j) => sh(soil(x, y, z, i, j), -0.12));
    R.face([[IX0, IY1, -CL], [IX1, IY1, -CL], [IX1, IY1, 0], [IX0, IY1, 0]], 'L', soil);
    const inHouse = (x, y) => x >= 0 && y >= 0 && x <= FW && y <= FD;
    R.face([[IX0, IY0, 0], [IX1, IY0, 0], [IX1, IY1, 0], [IX0, IY1, 0]], 'top', (x, y, z, i, j) => {
      // ขอบเกาะเป็นคลื่นเล็กน้อย
      const edge = Math.min(x - IX0, y - IY0, IX1 - x, IY1 - y);
      if (edge < 0.6 && noise(x * 2, y * 2, 3) * 0.6 > edge) return null;
      if (inHouse(x, y)) {
        if (x > FW - 0.07 || y > FD - 0.07) return '#5e3a20';
        let sun = 0;
        for (const w of wins) if (y > 0.1 && y < w.reach && x > w.x0 + y * 0.45 && x < w.x1 + y * 0.45) sun = 0.13;
        for (const z of zones) if (x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1) { const c = rugPx(x - z.x0, y - z.y0, z.x1 - z.x0, z.y1 - z.y0, z.pal, i, j); return sun && dith(i, j, 0.6) ? sh(c, sun) : c; }
        if (x < X0 - AIS && y > Y0 - 0.4) { // ครัว: กระเบื้องดินเผา
          const fx = x * 2 - Math.floor(x * 2), fy = y * 2 - Math.floor(y * 2);
          if (fx < 0.05 || fy < 0.1) return '#a07050';
          return (Math.floor(x * 2) + Math.floor(y * 2)) & 1 ? '#ead9b8' : '#cf9466';
        }
        if (y < Y0 - AIS && x > X0 - 0.6 && x < FW - 0.2) { // มุมออกกำลังกาย: แผ่นยาง
          if (y < 0.22 || y > Y0 - AIS - 0.12 || x < X0 - 0.5 || x > FW - 0.3) return '#475f50';
          const h = hash(i, j, 8);
          const c = h < 0.06 ? '#88a592' : h > 0.95 ? '#53695b' : '#6c8a76';
          return sun && dith(i, j, 0.6) ? sh(c, sun) : c;
        }
        return plank(x, y, i, j, sun && dith(i, j, 0.6) ? sun : 0);
      }
      // นอกบ้าน
      const dPond = yard.pond ? Math.hypot((x - yard.pond.x) / yard.pond.rx, (y - yard.pond.y) / yard.pond.ry) * (1 + 0.06 * Math.sin(Math.atan2(y - yard.pond.y, x - yard.pond.x) * 5)) : 9;
      if (dPond < 1) {
        if (hash(Math.floor(x * 3), Math.floor(y * 7), 9) < 0.07 && dith(i, j, 0.5)) return '#9fdcf2';
        return dPond < 0.45 ? '#256a95' : dPond < 0.8 ? '#2f7fab' : '#3d95bf';
      }
      if (dPond < 1.16) return hash(i >> 1, j, 2) < 0.5 ? '#d8c690' : '#c7b27a';
      const dF = Math.hypot(x - yard.fire.x, y - yard.fire.y);
      if (dF < 0.5) return hash(i, j, 3) < 0.08 ? '#ff9a3c' : hash(i, j, 4) < 0.5 ? '#4a3d37' : '#3a302c';
      if (dF < 0.8) { const n = hash(Math.floor(Math.atan2(y - yard.fire.y, x - yard.fire.x) * 4), 1, 2); return dF > 0.76 || dF < 0.53 ? '#5f5c66' : n < 0.33 ? '#a9a6aa' : n < 0.66 ? '#8d8a8f' : '#b9b6b8'; }
      for (const [ax, ay, bx, by] of yard.paths) {
        const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
        const d = Math.hypot(x - ax - vx * t, y - ay - vy * t);
        if (d < 0.36 + noise(x * 3, y * 3, 5) * 0.12) return hash(i, j, 7) < 0.06 ? '#d8b98a' : hash(i >> 1, j, 8) < 0.1 ? '#8f6a45' : '#b48a5c';
      }
      const ao = (x > -0.5 && x < FW + 0.5 && y > -0.5 && y < FD + 0.5) ? 0.9 : 0;
      return grassPx(x, y, i, j, ao);
    });
    // ดอกไม้ & ใบหญ้า
    for (let k = 0; k < 260; k++) {
      const x = IX0 + 0.6 + hash(k, 1, 31) * (IX1 - IX0 - 1.2), y = IY0 + 0.6 + hash(k, 2, 31) * (IY1 - IY0 - 1.2);
      if (x > -0.6 && y > -0.6 && x < FW + 0.6 && y < FD + 0.6) continue;
      if (yard.pond && Math.hypot((x - yard.pond.x) / yard.pond.rx, (y - yard.pond.y) / yard.pond.ry) < 1.3) continue;
      if (Math.hypot(x - yard.fire.x, y - yard.fire.y) < 1.9) continue;
      const [px, py] = R.p(x, y, 0), i = Math.floor(px), j = Math.floor(py);
      const t = hash(k, 3, 31);
      if (t < 0.45) { const c = ['#ffffff', '#ffd23f', '#ff8fb0', '#b9a8ff', '#ff6b6b'][k % 5]; R.px([[i, j - 1], [i - 1, j], [i + 1, j], [i, j + 1]], c); R.set(i, j, '#ffe07a'); }
      else R.px([[i - 1, j], [i, j - 1], [i + 1, j], [i, j - 2]], t < 0.7 ? '#86c95c' : '#2f6533');
    }
    // บัวในบ่อ
    if (yard.pond) for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + 0.4, x = yard.pond.x + Math.cos(a) * yard.pond.rx * 0.55, y = yard.pond.y + Math.sin(a) * yard.pond.ry * 0.55;
      const [px, py] = R.p(x, y, 0);
      R.ellipse(px, py, 3.2, 1.7, (i, j) => (i === Math.floor(px) && j < py ? null : '#5fae52'));
      if (k % 2 === 0) R.px([[Math.floor(px), Math.floor(py) - 1], [Math.floor(px) + 1, Math.floor(py) - 1]], '#ffb3d1');
    }
    return R;
  });
}

// ---------- ผนังซุง + หน้าต่างวิวป่า + เถาวัลย์ ----------
function windowView(u, t) { // u = แนวนอนบนผนัง, t = 0 ล่าง..1 บน
  const ridge = 0.34 + 0.16 * noise(u * 1.4, 0, 4) + 0.14 * Math.abs(((u * 4.5) % 1) - 0.5);
  if (t < ridge * 0.6) return '#2f5f3c';
  if (t < ridge) return '#4f8a55';
  return t > 0.8 ? '#bfe8f7' : '#dff4fb';
}
function logPx(u, z, i, j, H, wins, vines) {
  for (const w of wins) if (u > w.a && u < w.b && z > w.z0 && z < w.z1) {
    const e = Math.min(u - w.a, w.b - u, z - w.z0, w.z1 - z);
    if (e < 0.11 || Math.abs(u - (w.a + w.b) / 2) < 0.05 || Math.abs(z - (w.z0 + w.z1) / 2) < 0.04) return e < 0.05 ? '#4e2f19' : '#7d4f2d';
    const c = windowView(u, (z - w.z0) / (w.z1 - w.z0));
    return (u * 3 + z * 2) % 1.4 < 0.12 ? sh(c, 0.35) : c;
  }
  // เถาวัลย์ห้อยจากขอบบน
  if (vines) {
    const col = Math.floor(u * 9), hv = hash(col, 3, 21);
    if (hv < 0.22) {
      const len = 0.3 + hash(col, 4, 21) * 1.3;
      if (z > H - len && (u * 9 - col) < 0.45) return (j + col) % 3 === 0 ? '#5aa04f' : (j % 4 === 1 ? '#86c95c' : '#3d7d43');
    }
  }
  const band = Math.floor(z / 0.42), fz = z / 0.42 - band;
  let c = fz > 0.82 ? '#c08957' : fz > 0.45 ? '#a6703f' : fz > 0.14 ? '#8c5b33' : '#5b3820';
  if (fz > 0.14 && hash(i >> 2, band, 13) < 0.12) c = sh(c, -0.1);
  if (fz > 0.3 && fz < 0.6 && hash(Math.floor(u * 1.3), band, 2) < 0.08) c = '#6f4426'; // ปุ่มไม้
  return c;
}
function wallsSprite(FW, FD, backWins, leftWins, key) {
  const H = WALL_H, T = 0.35;
  return sprite('walls|' + key, () => {
    const R = Raster.world(E(-T, -T, 0, FW, FD, H + 0.1), 2);
    const top = (x, y, z, i, j) => (hash(i >> 1, j, 3) < 0.1 ? '#6f4426' : '#9b6639');
    const ends = (u, z) => { const band = Math.floor(z / 0.42), fz = z / 0.42 - band, r = Math.abs(fz - 0.5) * 2 + Math.abs(u) * 0.3; return r > 0.86 ? '#5b3820' : r > 0.6 ? '#c89a68' : r > 0.35 ? '#ddb07a' : '#c89a68'; };
    // ผนังหลัง
    R.face([[FW, -T, 0], [FW, 0, 0], [FW, 0, H], [FW, -T, H]], 'R', (x, y, z) => sh(ends(y + T / 2, z), -0.2));
    R.face([[-T, 0, 0], [FW, 0, 0], [FW, 0, H], [-T, 0, H]], 'L', (x, y, z, i, j) => logPx(x, z, i, j, H, backWins, true));
    R.face([[-T, -T, H], [FW, -T, H], [FW, 0, H], [-T, 0, H]], 'top', top);
    // ผนังซ้าย
    R.face([[-T, FD, 0], [0, FD, 0], [0, FD, H], [-T, FD, H]], 'L', (x, y, z) => ends(x + T / 2, z));
    R.face([[0, 0, 0], [0, FD, 0], [0, FD, H], [0, 0, H]], 'R', (x, y, z, i, j) => sh(logPx(y, z, i, j, H, leftWins, true), -0.14));
    R.face([[-T, 0, H], [0, 0, H], [0, FD, H], [-T, FD, H]], 'top', top);
    // ขอบล่างผนัง (บัว)
    R.box(0, 0, 0, FW, 0.06, 0.18, '#5b3820', { edge: false });
    R.box(0, 0.06, 0, 0.06, FD - 0.06, 0.18, '#5b3820', { edge: false });
    // ป้ายไม้ HOMEFITTOOLS
    R.face([[0.5, 0.02, 1.5], [6.1, 0.02, 1.5], [6.1, 0.02, 2.55], [0.5, 0.02, 2.55]], 'L', (x, y, z, i, j) => {
      const e = Math.min(x - 0.5, 6.1 - x, z - 1.5, 2.55 - z);
      if (e < 0.06) return '#4e2f19';
      if (e < 0.12) return '#7d4f2d';
      return Math.floor(z * 6) % 2 ? '#e2b67a' : '#d6a86b';
    });
    for (const w of backWins) R.box(w.a - 0.05, 0, w.z0 - 0.1, w.b - w.a + 0.1, 0.16, 0.08, '#8c5b33');
    for (const w of leftWins) R.box(0, w.a - 0.05, w.z0 - 0.1, 0.16, w.b - w.a + 0.1, 0.08, '#8c5b33');
    // ชั้นวางต้นไม้บนผนังซ้าย (เหนือโซฟา)
    const sy = Math.min(FD - 2.4, Y0 + 5.4);
    R.box(0, sy, 2.05, 0.34, 1.7, 0.07, '#8c5b33');
    [[0.1, sy + 0.15, '#c06b45'], [0.1, sy + 0.75, '#e8e0d0'], [0.1, sy + 1.3, '#6d8fb5']].forEach(([x, y, c], k) => {
      R.box(x, y, 2.12, 0.18, 0.22, 0.2, c);
      const [px, py] = R.p(x + 0.09, y + 0.11, 2.42);
      if (k === 1) for (let n = 0; n < 7; n++) R.rect(Math.floor(px) - 3 + n, Math.floor(py) + 2 + (n % 3) * 3, 1, 5 + (n % 3) * 2, n % 2 ? '#4d944c' : '#78bd5e');
      else R.ball(px, py, 4, 3.4, k ? '#4d944c' : '#78bd5e');
    });
    return R;
  });
}

// ---------- ต้นไม้ & ของในป่า ----------
function treeSprite(kind, seed) {
  const rnd = (k) => hash(seed, k, 77);
  if (kind === 'pine') {
    const Hh = 78 + Math.floor(rnd(1) * 44);
    return S2(`pine|${seed}`, 52, Hh + 14, 26, Hh + 6, (R, L) => {
      R.rect(...L(-2, -12), 5, 13, '#6b4426'); R.rect(...L(2, -12), 1, 13, '#4e2f19');
      const n = 4, tierH = (Hh - 12) / n;
      for (let k = 0; k < n; k++) {
        const top = -Hh + k * tierH * 0.92, bot = top + tierH * 1.55, hw = 8 + (k + 1) * 4.2 + rnd(k + 5) * 3;
        R.fillPoly([L(0, top), L(-hw, bot), L(hw, bot)], (i, j) => {
          const lx = i + R.ox, ly = j + R.oy;
          if (ly > bot - 3 && hash(i, k, seed) < 0.35) return null;
          const s = lx / hw + (ly - top) / (bot - top) * 0.1;
          let c = s < -0.35 ? LEAF[2] : s < 0.25 ? LEAF[1] : LEAF[0];
          if (hash(i, j, seed) < 0.06) c = s < 0 ? LEAF[3] : LEAF[1];
          return c;
        });
      }
      R.outline(0.5);
      R.ellipse(...L(0, 0), 15, 5, '#13281b44');
    });
  }
  if (kind === 'oak') {
    const Hh = 70 + Math.floor(rnd(1) * 30);
    return S2(`oak|${seed}`, 74, Hh + 14, 37, Hh + 6, (R, L) => {
      R.rect(...L(-3, -28), 6, 29, '#7a4f2e'); R.rect(...L(2, -28), 1, 29, '#55341c'); R.line(...L(0, -22), ...L(-9, -34), '#7a4f2e');
      const cy = -Hh + 26, ramp = [LEAF[0], LEAF[1], LEAF[2], LEAF[3]];
      [[-14, 6, 15], [14, 4, 15], [0, -6, 19], [-6, 10, 14], [9, 12, 13], [0, 14, 12]].forEach(([dx, dy, r], k) => R.ball(...L(dx + rnd(k) * 4 - 2, cy + dy), r, r * 0.88, LEAF[2], { ramp }));
      for (let k = 0; k < 40; k++) { const [i, j] = L(-26 + rnd(k + 20) * 52, cy - 22 + rnd(k + 60) * 44); if (R.get(i, j) >>> 24) R.px([[i, j], [i + 1, j]], rnd(k + 90) < 0.5 ? LEAF[0] : LEAF[3]); }
      if (rnd(9) < 0.5) for (let k = 0; k < 6; k++) { const [i, j] = L(-18 + rnd(k + 30) * 36, cy - 10 + rnd(k + 40) * 26); if (R.get(i, j) >>> 24) R.px([[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], '#e0505f'); }
      R.outline(0.5);
      R.ellipse(...L(0, 0), 20, 7, '#13281b44');
    });
  }
  if (kind === 'birch') {
    const Hh = 64 + Math.floor(rnd(1) * 24);
    return S2(`birch|${seed}`, 48, Hh + 12, 24, Hh + 5, (R, L) => {
      R.rect(...L(-2, -Hh + 20), 4, Hh - 19, '#f1ede4'); R.rect(...L(1, -Hh + 20), 1, Hh - 19, '#c9c3b6');
      for (let k = 0; k < 9; k++) R.rect(...L(-2 + (k % 2), -Hh + 24 + k * 6 + Math.floor(rnd(k) * 3)), 2, 1, '#3d3550');
      const ramp = ['#5d8a2f', '#7fae3a', '#a8cf4f', '#d6ec7a'];
      [[-8, -Hh + 22, 11], [8, -Hh + 18, 11], [0, -Hh + 12, 12], [-3, -Hh + 30, 9], [6, -Hh + 30, 9]].forEach(([x, y, r]) => R.ball(...L(x, y), r, r * 0.9, ramp[2], { ramp }));
      R.outline(0.5);
      R.ellipse(...L(0, 0), 12, 4, '#13281b44');
    });
  }
  if (kind === 'bush') {
    return S2(`bush|${seed}`, 40, 28, 20, 22, (R, L) => {
      const ramp = [LEAF[0], LEAF[1], LEAF[2], LEAF[3]];
      [[-8, -8, 9], [7, -8, 9], [0, -13, 10]].forEach(([x, y, r]) => R.ball(...L(x, y), r, r * 0.8, LEAF[2], { ramp }));
      if (rnd(3) < 0.6) for (let k = 0; k < 5; k++) { const [i, j] = L(-12 + rnd(k + 10) * 24, -18 + rnd(k + 20) * 12); if (R.get(i, j) >>> 24) R.px([[i, j]], rnd(4) < 0.5 ? '#ff8fb0' : '#ffffff'); }
      R.outline(0.5);
      R.ellipse(...L(0, 0), 13, 4, '#13281b44');
    });
  }
  if (kind === 'rock') {
    return S2(`rock|${seed}`, 30, 20, 15, 15, (R, L) => { R.ball(...L(0, -5), 9 + rnd(1) * 3, 6, '#9a979f'); R.ball(...L(6, -3), 5, 4, '#8a8790'); if (rnd(2) < 0.5) R.px([L(-3, -9), L(-2, -9), L(-4, -8)], '#6fae52'); R.outline(0.5); });
  }
  if (kind === 'shroom') {
    return S2(`shroom|${seed}`, 22, 18, 11, 15, (R, L) => {
      [[-4, 0], [4, 1]].forEach(([x, y], k) => { R.rect(...L(x - 1, y - 5), 3, 5, '#f4ece0'); R.ball(...L(x, y - 6), 4 - k, 2.6, '#e0505f'); R.px([L(x - 1, y - 7), L(x + 2, y - 6)], '#ffffff'); });
      R.outline(0.5);
    });
  }
  if (kind === 'stump') {
    return W(`stump|${seed}`, E(-0.3, -0.3, 0, 0.3, 0.3, 0.4), (R) => R.box(-0.28, -0.28, 0, 0.56, 0.56, 0.38, { top: (x, y) => { const r = Math.hypot(x, y) * 7; return Math.floor(r) % 2 ? '#d9a86c' : '#c08957'; }, L: '#6b4426', R: '#55341c' }));
  }
}
function forest(FW, FD, yard) {
  const back = [], front = [];
  const kinds = ['pine', 'pine', 'oak', 'pine', 'birch', 'oak'];
  let k = 0;
  // แถวหลังผนัง (ยอดไม้โผล่เหนือผนัง)
  for (let x = -5; x < FW + 5; x += 1.5 + hash(k, 1, 5) * 0.9) { const y = -1.4 - hash(k, 2, 5) * 3.2; back.push({ kind: kinds[k % 6], x, y, s: k++ }); }
  for (let y = -1; y < FD + 3; y += 1.6 + hash(k, 1, 5) * 0.9) { const x = -1.4 - hash(k, 2, 5) * 3.2; back.push({ kind: kinds[k % 6], x, y, s: k++ }); }
  // ข้างขวาของบ้าน
  for (let y = -4; y < FD - 1.2; y += 1.7 + hash(k, 1, 5)) { const x = FW + 1.6 + hash(k, 2, 5) * 3; front.push({ kind: kinds[(k + 2) % 6], x, y, s: k++ }); }
  // ขอบหน้า — ไม้พุ่ม/หิน/เห็ด ไม่บังลาน
  for (let x = -4; x < FW + 5; x += 1.3 + hash(k, 1, 5) * 1.4) {
    const y = FD + 5.4 + hash(k, 2, 5) * 0.9;
    front.push({ kind: ['bush', 'rock', 'bush', 'shroom', 'bush', 'stump'][k % 6], x, y, s: k++ });
  }
  for (let y = FD - 1; y < FD + 6; y += 1.5) { front.push({ kind: k % 3 ? 'bush' : 'birch', x: -1.6 - hash(k, 2, 5) * 2.5, y, s: k++ }); }
  for (let y = FD + 0.5; y < FD + 5; y += 1.6) { front.push({ kind: ['bush', 'shroom', 'rock'][k % 3], x: FW + 3.4 + hash(k, 2, 5), y, s: k++ }); }
  return { back, front };
}

// ---------- เฟอร์นิเจอร์ ----------
const lampCol = (st) => (st === 'working' ? '#6ee7ff' : st === 'error' ? '#ff8fa3' : st === 'done' ? '#7fe0a8' : st === 'waiting' ? '#ffd166' : '#d4d7e0');
function deskSprite(st, recent) {
  return W(`desk|${st}|${recent}`, E(0, 0, 0, 0.9, 2.4, 1.7), (R) => {
    for (const [lx, ly] of [[0.04, 0.04], [0.76, 0.04], [0.04, 2.26], [0.76, 2.26]]) R.box(lx, ly, 0, 0.1, 0.1, 0.9, WOOD_D, { edge: false });
    R.box(0.1, 1.6, 0.3, 0.72, 0.72, 0.6, { top: '#9a6438', L: '#93603a', R: (x, y, z) => (Math.abs(z - 0.6) < 0.03 ? '#5b3820' : Math.abs(y - 1.96) < 0.06 && Math.abs(z - 0.75) < 0.05 ? '#e8d3a0' : '#a86f43') });
    R.box(-0.03, -0.03, 0.9, 0.96, 2.46, 0.1, { top: (x, y, z, i, j) => (Math.floor(x * 5) % 2 ? '#c48a55' : '#b97f4b'), L: '#8a5631', R: '#734626' });
    R.box(0.18, 0.72, 1.0, 0.5, 0.84, 0.03, '#c9ccd6');
    R.box(0.18, 0.78, 1.03, 0.45, 0.72, 0.005, '#3d3a52', { edge: false });
    R.box(0.68, 0.72, 1.0, 0.05, 0.84, 0.52, { top: '#b8bbc6', L: '#a7aab6', R: (x, y, z) => (Math.hypot((y - 1.14) * 1.4, z - 1.27) < 0.09 ? lampCol(st) : '#d6d9e2') });
    R.box(0.3, 0.2, 1.0, 0.16, 0.16, 0.16, { top: '#5a3420', L: '#f4ece0', R: '#ddd2c0' }); // แก้วกาแฟ
    for (let k = 0; k < Math.min(recent, 4); k++) R.box(0.2, 1.75, 1.0 + k * 0.04, 0.42, 0.34, 0.03, k % 2 ? '#ffffff' : '#f1efe8', { edge: false });
    R.box(0.3, 2.15, 1.0, 0.2, 0.2, 0.16, '#c06b45');
    const [px, py] = R.p(0.4, 2.25, 1.3); R.ball(px - 2, py, 3, 2.5, '#5fa146'); R.ball(px + 2, py - 2, 3, 2.5, '#77b752');
  });
}
function chairSprite(c) {
  return W(`chair|${c}`, E(-0.4, -0.35, 0, 0.35, 0.35, 1.3), (R) => {
    R.box(-0.04, -0.04, 0, 0.08, 0.08, 0.32, '#3d3a52', { edge: false });
    R.box(-0.28, -0.28, 0.32, 0.56, 0.56, 0.1, c);
    R.box(-0.38, -0.28, 0.4, 0.1, 0.56, 0.75, { top: sh(c, 0.2), L: sh(c, -0.2), R: c });
  });
}
function shelfSprite(h, seed) {
  return W(`shelf|${h.toFixed(2)}|${seed}`, E(0, 0, 0, 1.3, 0.5, h), (R) => {
    R.box(0, 0, 0, 1.3, 0.5, h, {
      top: '#9a6438', R: '#6e4425', L: (x, y, z, i) => {
        if (x < 0.07 || x > 1.23 || z < 0.08 || z > h - 0.07) return '#8a5631';
        const lv = Math.floor((z - 0.08) / 0.5), fz = (z - 0.08) / 0.5 - lv;
        if (fz < 0.12) return '#6e4425';
        const bx = Math.floor((x - 0.07) * 14), bh = 0.5 + hash(bx, lv, seed) * 0.42;
        if (fz > bh || hash(bx, lv, seed + 9) < 0.12) return '#3a2414';
        const c = BOOKS[Math.floor(hash(bx, lv, seed + 1) * BOOKS.length)];
        return ((x - 0.07) * 14) % 1 < 0.2 ? sh(c, -0.3) : fz > bh - 0.08 ? sh(c, 0.2) : c;
      },
    });
  });
}
function plantSprite(seed, s = 1) {
  return W(`plant|${seed}|${s}`, E(-0.5 * s, -0.5 * s, 0, 0.5 * s, 0.5 * s, 2 * s), (R) => {
    R.box(-0.22 * s, -0.22 * s, 0, 0.44 * s, 0.44 * s, 0.4 * s, { top: '#5a3a22', L: '#c06b45', R: '#9e5233' });
    const [px, py] = R.p(0, 0, 0.45 * s);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + hash(seed, k) * 0.5, len = (9 + hash(seed, k, 2) * 8) * s;
      const lx = px + Math.cos(a) * len * 0.9, ly = py - 6 * s - Math.abs(Math.sin(a)) * len * 0.5 - len * 0.6;
      R.line(px, py - 2, lx, ly + 3, '#3d7d43');
      R.ball(lx, ly, 5 * s, 3.4 * s, k % 2 ? '#4d944c' : '#5fae52', { ramp: [LEAF[0], LEAF[1], LEAF[2], LEAF[3]] });
      R.line(lx - 3 * s, ly, lx + 3 * s, ly, '#2f6533');
    }
  });
}
function studioSprite() {
  return W('studio', E(-0.6, -0.6, 0, 1.6, 1.2, 2.6), (R) => {
    R.box(-0.05, -0.05, 0, 0.1, 0.1, 2.0, '#9aa1b2', { edge: false });
    const [rx, ry] = R.p(0, 0, 2.3);
    R.ellipse(rx, ry, 10, 10, (i, j, nx, ny) => (nx * nx + ny * ny > 0.5 ? (ny < 0 ? '#fffbe6' : '#ffe9a8') : null));
    R.box(0.95, 0.65, 0, 0.06, 0.06, 1.15, '#3d3a52', { edge: false });
    R.box(0.8, 0.5, 1.15, 0.45, 0.35, 0.3, '#3d3a52');
    const [lx, ly] = R.p(0.8, 0.67, 1.3); R.ellipse(lx, ly, 2.4, 2.4, '#6ee7ff'); R.set(Math.floor(lx) + 6, Math.floor(ly) - 6, '#ff4d4d');
  });
}
function catBedSprite(c) {
  return W(`catbed|${c}`, E(-0.45, -0.45, 0, 0.45, 0.45, 0.3), (R) => {
    const [px, py] = R.p(0, 0, 0.12);
    R.ellipse(px, py, 13, 7, sh(c, -0.15)); R.ellipse(px, py - 1, 10, 5, '#f4ece0'); R.ellipse(px + 1, py, 8, 4, '#e6dccb');
  });
}

// ---------- มุมออกกำลังกาย (ของ HomeFitTools) ----------
function gym(FW, objs) {
  const spots = [], acc = (x) => [{ x, y: aisleY(0) }];
  const kinds = ['treadmill', 'bike', 'rack', 'mat', 'treadmill', 'bike', 'mat', 'rack'];
  // คอนโดแมว ที่มุมซ้าย
  const ct = W('cattree', E(0, 0, 0, 1.1, 1.1, 2.3), (R) => {
    R.box(0, 0, 0, 1.1, 1.1, 0.15, '#c9b38a');
    R.box(0.42, 0.42, 0.15, 0.26, 0.26, 2.0, { top: '#e6d3a8', L: (x, y, z, i, j) => (j % 3 ? '#d8c08f' : '#b99d6b'), R: (x, y, z, i, j) => (j % 3 ? '#c2a878' : '#a48858') });
    R.box(0.1, 0.1, 1.1, 0.8, 0.8, 0.12, '#8fb8d9');
    R.box(0.05, 0.05, 2.05, 1.0, 1.0, 0.14, '#8fb8d9');
    const [bx, by] = R.p(0.9, 0.9, 0.9); R.line(bx, by - 10, bx, by, '#e8d3a0'); R.ball(bx, by + 2, 2.4, 2.4, '#ff6b8a');
  });
  objs.push([X0 - 0.4 + 0.55 + 0.35 + 0.55, put(ct, X0 - 0.4, 0.35, 0)]);
  const catSpots = [
    { x: X0 + 0.15, y: 0.9, z: 2.2, pose: 'sleep', access: [{ x: X0 + 0.15, y: 1.75 }, { x: X0 + 0.15, y: aisleY(0) }] },
    { x: X0 + 0.15, y: 0.9, z: 1.25, pose: 'sit', access: [{ x: X0 + 0.15, y: 1.75 }, { x: X0 + 0.15, y: aisleY(0) }] },
  ];
  let x = X0 + 1.4, k = 0;
  while (x + 3.2 < FW - 0.3) {
    const kind = kinds[k++ % kinds.length];
    if (kind === 'treadmill') {
      const s = W('treadmill', E(0, 0, 0, 3, 1.2, 1.9), (R) => {
        R.box(0, 0.05, 0, 3.0, 1.1, 0.28, { top: '#4a4f5c', L: (x, y, z) => (z > 0.1 && z < 0.17 ? HFT.orange : '#3a3f4c'), R: '#2d313c' });
        R.box(0.6, 0.15, 0.28, 2.3, 0.9, 0.02, { top: (x, y, z, i) => (i % 6 === 0 ? '#3a3f4c' : '#22262f') }, { edge: false });
        R.box(0.1, 0.12, 0.28, 0.12, 0.12, 1.25, '#9aa1b2'); R.box(0.1, 0.96, 0.28, 0.12, 0.12, 1.25, '#9aa1b2');
        R.box(0.0, 0.1, 1.5, 0.45, 1.0, 0.22, { top: '#f2f2f7', L: '#dadbe5', R: (x, y, z) => (y > 0.3 && y < 0.9 && z > 1.56 && z < 1.68 ? '#7ff3ff' : '#cfd0dc') });
      });
      objs.push([x + 1.5 + 0.85, put(s, x, 0.25)]);
      spots.push({ key: 'gym', x: x + 1.9, y: 0.85, z: 0.3, mode: 'run', say: ['🏃 วิ่งคาร์ดิโอ', '🏃 วิ่งไล่ไอเดีย'], access: acc(x + 1.9) });
    } else if (kind === 'bike') {
      for (const bx0 of [x + 0.2, x + 1.8]) {
        const s = W('bike', E(0, 0, 0, 1.4, 0.7, 1.6), (R) => {
          R.box(0, 0.2, 0, 1.3, 0.4, 0.12, '#3d3a52');
          R.box(0.15, 0.32, 0.12, 0.14, 0.14, 0.85, '#9aa1b2');
          R.box(0.02, 0.22, 0.95, 0.42, 0.36, 0.1, '#2d2a40');
          R.box(1.0, 0.32, 0.12, 0.14, 0.14, 1.12, '#9aa1b2');
          R.box(0.95, 0.15, 1.24, 0.24, 0.5, 0.1, '#f2f2f7');
          const [wx, wy] = R.p(0.6, 0.62, 0.42); R.ellipse(wx, wy, 7, 8, (i, j, nx, ny) => (nx * nx + ny * ny > 0.45 ? HFT.orange : '#3d3a52'));
        });
        objs.push([bx0 + 0.65 + 0.78, put(s, bx0, 0.45)]);
        spots.push({ key: 'gym', x: bx0 + 0.3, y: 0.85, z: 0.95, mode: 'ride', say: ['🚴 ปั่นๆ เผาผลาญ', '🚴 ปั่นคิดงาน'], access: acc(bx0 + 0.3) });
      }
    } else if (kind === 'rack') {
      const s = W('rack', E(0, 0, 0, 3.2, 1.2, 1.2), (R) => {
        R.box(1.5, 0.2, 0, 1.6, 0.6, 0.75, { top: '#d9d6e6', L: '#bdbad0', R: '#a9a6bf' });
        ['#ff6b8a', '#ffb347', '#7bc6ff'].forEach((c, i) => { const [dx, dy] = R.p(1.8 + i * 0.5, 0.5, 0.85); R.rect(Math.floor(dx) - 5, Math.floor(dy), 10, 1, '#8a8ea3'); R.ball(dx - 5, dy, 2.6, 2.6, c); R.ball(dx + 5, dy, 2.6, 2.6, c); });
        R.box(0, 0.6, 0, 1.3, 0.45, 0.5, HFT.navy); R.box(0.1, 0.62, 0.5, 1.1, 0.4, 0.12, '#2d2a40');
      });
      objs.push([x + 2.3 + 0.5, put(s, x, 0)]);
      spots.push({ key: 'gym', x: x + 0.65, y: 0.95, z: 0.62, mode: 'lift', say: ['🏋️ เบนช์เพรส!', '💪 อีกเซ็ต'], access: acc(x + 0.65) });
    } else {
      const s = W('mats', E(0, 0, 0, 3.2, 1.7, 0.6), (R) => {
        R.box(0.2, 0.3, 0, 1.2, 1.3, 0.03, { top: (x, y, z, i, j) => ((i + j) % 7 === 0 ? sh(HFT.orange, 0.2) : HFT.orange) }, { edge: false });
        R.box(1.7, 0.3, 0, 1.2, 1.3, 0.03, { top: '#5a7bd6' }, { edge: false });
        const [kx, ky] = R.p(3.0, 1.45, 0.3); R.ball(kx, ky, 5, 5, '#3d3a52'); R.ellipse(kx, ky - 6, 3, 2, (i, j, nx, ny) => (nx * nx + ny * ny > 0.35 ? '#3d3a52' : null));
      }, false);
      objs.push([x + 0.5, put(s, x, 0)]);
      spots.push({ key: 'gym', x: x + 0.8, y: 0.95, z: 0.02, mode: 'exercise', say: ['🧘 ยืดเส้นแป๊บ', '💪 สควอท 10 ครั้ง!'], access: acc(x + 0.8) });
      spots.push({ key: 'gym', x: x + 2.3, y: 0.95, z: 0.02, mode: 'lift', say: ['💪 ยกดัมเบล', '🏋️ แขนแน่นๆ'], access: acc(x + 2.3) });
    }
    x += 3.6;
  }
  return { spots, catSpots };
}

// ---------- ครัว (ฝั่งซ้าย) ----------
function kitchen(FD, objs) {
  const spots = [], catSpots = [];
  const acc = (y) => { const k = Math.max(0, Math.round((y - aisleY(0)) / (ZD + AIS))); return [{ x: 1.85, y }, { x: 1.85, y: aisleY(k) }]; };
  let y = Y0 + 0.3;
  const counter = W('counter', E(0, 0, 0, 0.9, 2.4, 1.8), (R) => {
    R.box(0, 0, 0, 0.85, 2.4, 0.95, { top: '#e9e1d2', L: '#7da38f', R: (x, y, z) => (Math.abs(y % 0.8 - 0.4) > 0.36 || z < 0.06 ? '#557a66' : Math.abs(y % 0.8 - 0.62) < 0.03 && z > 0.6 && z < 0.8 ? '#e8d3a0' : '#6d927e') });
    R.box(-0.02, -0.02, 0.95, 0.9, 2.44, 0.06, '#efe7d8');
    R.box(0.1, 0.25, 1.01, 0.5, 0.5, 0.6, { top: '#3d3a52', L: '#4a4760', R: (x, y, z) => (Math.abs(y - 0.5) < 0.06 && Math.abs(z - 1.45) < 0.05 ? '#ff4d4d' : '#3a3750') });
    R.box(0.2, 1.1, 1.01, 0.26, 0.26, 0.26, '#d9534f');
    [['#f4ece0', 1.6], ['#fff1b8', 1.85], ['#d8f0d0', 2.1]].forEach(([c, yy]) => R.box(0.2, yy, 1.01, 0.18, 0.18, 0.3, { top: '#a86f43', L: c, R: sh(c, -0.15) }));
  });
  objs.push([0.6 + y + 1.2, put(counter, 0.15, y)]);
  spots.push({ key: 'pantry', x: 1.5, y: y + 1.2, z: 0, mode: 'drink', say: ['☕ กาแฟก่อนลุย', '🍪 ขอขนมหน่อย'], access: acc(y + 1.2) });
  y += 2.9;
  const fridge = W('fridge', E(0, 0, 0, 0.8, 0.8, 2.0), (R) => R.box(0, 0, 0, 0.75, 0.75, 1.9, { top: '#a9e3cf', L: '#8fd6c0', R: (x, y, z) => (Math.abs(z - 1.25) < 0.03 ? '#5aa58c' : y > 0.08 && y < 0.14 && z > 0.6 && z < 1.1 ? '#e8e8ef' : '#7fc9b2') }));
  objs.push([0.5 + y + 0.4, put(fridge, 0.2, y)]);
  const bowls = W('bowls', E(0, 0, 0, 0.6, 0.5, 0.2), (R) => { const [a, b] = R.p(0.15, 0.25, 0.06); R.ellipse(a, b, 4, 2.2, '#ff8fb0'); R.ellipse(a, b - 1, 2.6, 1.2, '#b0703a'); const [c, d] = R.p(0.45, 0.25, 0.06); R.ellipse(c, d, 4, 2.2, '#7bc6ff'); R.ellipse(c, d - 1, 2.6, 1.2, '#cfeeff'); });
  objs.push([1.2 + y + 1.2, put(bowls, 0.9, y + 0.95)]);
  catSpots.push({ x: 1.35, y: y + 1.25, z: 0, pose: 'sit', eat: 1, access: acc(y + 1.25) });
  spots.push({ key: 'pantry', x: 1.35, y: y + 0.4, z: 0, mode: 'drink', say: ['🧃 หาน้ำเย็นๆ', '🥤 เติมน้ำ'], access: acc(y + 0.4) });
  y += 2.0;
  if (y + 2.6 < FD) {
    const sofa = W('sofa', E(0, 0, 0, 1.2, 2.5, 1.1), (R) => {
      const c = '#3f6b5a', c2 = '#4f8a72';
      R.box(0.05, 0, 0, 0.35, 2.4, 1.0, { top: sh(c, 0.15), L: sh(c, -0.1), R: c });
      R.box(0.4, 0, 0, 0.65, 2.4, 0.42, { top: c2, L: sh(c2, -0.15), R: sh(c2, -0.3) });
      R.box(0.4, 0, 0.42, 0.65, 0.3, 0.32, c); R.box(0.4, 2.1, 0.42, 0.65, 0.3, 0.32, c);
      R.box(0.42, 0.4, 0.42, 0.2, 0.5, 0.4, '#ffb347'); R.box(0.42, 1.45, 0.42, 0.2, 0.5, 0.4, '#f4ece0');
      R.box(0.45, 1.0, 0.43, 0.55, 0.42, 0.04, { top: (x, y, z, i, j) => ((i + j) % 4 < 2 ? '#e0505f' : '#f4ece0') }, { edge: false });
    });
    objs.push([0.6 + y + 0.3, put(sofa, 0.15, y)]);
    spots.push({ key: 'pantry', x: 0.95, y: y + 0.85, z: 0.42, mode: 'relax', say: ['🛋️ พักสายตาแป๊บ', '📱 เช็คข่าวฟิตเนส'], access: acc(y + 0.85) });
    spots.push({ key: 'pantry', x: 0.95, y: y + 1.8, z: 0.42, mode: 'relax', say: ['🛋️ นั่งคุยงาน', '😌 ชาร์จพลัง'], access: acc(y + 1.8) });
    catSpots.push({ x: 0.85, y: y + 1.3, z: 0.46, pose: 'sleep', access: acc(y + 1.3) });
    y += 3.0;
  }
  while (y + 1 < FD - 0.4) { objs.push([0.6 + y + 0.3, put(plantSprite(Math.floor(y), 1.1), 0.6, y + 0.4)]); y += 2.2; }
  return { spots, catSpots };
}

// ---------- ลานหน้าบ้าน: กองไฟ ขอนไม้ บ่อปลา แปลงผัก เปลญวน ----------
function yardLayout(FW, FD, rows) {
  const fire = { x: X0 + 2.6, y: FD + 3.0 };
  const pond = { x: X0 + 8.3, y: FD + 3.4, rx: 2.1, ry: 1.25 };
  const garden = { x: X0 + 11.4, y: FD + 1.4 };
  const ham = { x: FW + 0.6, y: FD + 3.7 };
  const ay = aisleY(rows);
  const paths = [[X0 - 1, FD + 1.05, FW + 1.2, FD + 1.05], [fire.x, FD + 1.05, fire.x, fire.y - 0.9], [pond.x - 0.4, FD + 1.05, pond.x - 0.4, pond.y - pond.ry - 0.2], [aisleX(0), FD, aisleX(0), FD + 1.05], [aisleX(rows ? 1 : 0), FD, aisleX(rows ? 1 : 0), FD + 1.05]];
  return { fire, pond, garden, ham, ay, paths };
}
function yardObjects(Y, objs) {
  const spots = [], catSpots = [], acc = (x) => [{ x, y: Y.ay }];
  const { fire, pond, garden, ham } = Y;
  // ขอนไม้นั่ง
  const logS = W('logseat', E(-0.25, -0.6, 0, 0.25, 0.6, 0.4), (R) => R.box(-0.22, -0.55, 0, 0.44, 1.1, 0.34, { top: (x, y, z, i, j) => (hash(i >> 1, j, 2) < 0.2 ? '#6b4426' : '#8c5b33'), R: (x, y, z, i, j) => (j % 3 ? '#6b4426' : '#55341c'), L: (x, y) => { const r = Math.hypot(x, 0) * 9; return Math.floor(r) % 2 ? '#d9a86c' : '#c08957'; } }));
  const logX = W('logseatx', E(-0.6, -0.25, 0, 0.6, 0.25, 0.4), (R) => R.box(-0.55, -0.22, 0, 1.1, 0.44, 0.34, { top: (x, y, z, i, j) => (hash(i >> 1, j, 2) < 0.2 ? '#6b4426' : '#8c5b33'), L: (x, y, z, i, j) => (j % 3 ? '#6b4426' : '#55341c'), R: (x, y, z) => { const r = Math.hypot(y, z - 0.17) * 9; return Math.floor(r) % 2 ? '#d9a86c' : '#c08957'; } }));
  objs.push([fire.x - 1.35 + fire.y, put(logS, fire.x - 1.35, fire.y)]);
  objs.push([fire.x + 1.35 + fire.y, put(logS, fire.x + 1.35, fire.y)]);
  objs.push([fire.x + fire.y - 1.25, put(logX, fire.x, fire.y - 1.25)]);
  spots.push({ key: 'yard', x: fire.x - 1.35, y: fire.y + 0.1, z: 0.34, mode: 'relax', say: ['🔥 ผิงไฟสบายๆ', '🍡 ย่างมาร์ชเมลโล่'], access: acc(fire.x - 1.35) });
  spots.push({ key: 'yard', x: fire.x + 1.35, y: fire.y + 0.1, z: 0.34, mode: 'relax', say: ['🔥 อุ่นจัง', '🎸 ร้องเพลงรอบกองไฟ'], access: acc(fire.x + 1.35) });
  spots.push({ key: 'yard', x: fire.x, y: fire.y - 1.2, z: 0.34, mode: 'relax', say: ['🌲 อากาศป่าดีมาก', '☕ จิบโกโก้ร้อน'], access: acc(fire.x) });
  // ไฟ 3 เฟรม
  const logs = W('firelogs', E(-0.5, -0.5, 0, 0.5, 0.5, 0.3), (R) => { R.box(-0.4, -0.08, 0, 0.8, 0.16, 0.14, '#6b4426'); R.box(-0.08, -0.4, 0.1, 0.16, 0.8, 0.14, '#7a4f2e'); });
  let flames = '';
  for (let f = 0; f < 3; f++) {
    const s = sprite(`flame|${f}`, () => {
      const R = new Raster(24, 30, -12, -28);
      const L = (x, y) => [x + 12, y + 28];
      for (let k = 0; k < 5; k++) {
        const x = -7 + k * 3.5 + ((f + k) % 3) - 1, h = 12 + ((k * 7 + f * 5) % 9) + (k === 2 ? 8 : 0);
        R.fillPoly([L(x - 3.5, -2), L(x + ((f + k) % 2 ? 1 : -1), -2 - h), L(x + 3.5, -2)], (i, j) => { const t = (28 - j) / h; return t > 0.75 ? '#fff3b0' : t > 0.45 ? '#ffd23f' : '#ff7a2a'; });
      }
      R.ellipse(...L(0, -4), 5, 3, '#fff8d8');
      R.outline(0.35);
      return R;
    });
    flames += put(s, fire.x, fire.y, 0.15, `class="fl f${f}"`);
  }
  objs.push([fire.x + fire.y + 0.05, put(logs, fire.x, fire.y) + flames]);
  catSpots.push({ x: fire.x + 0.95, y: fire.y + 0.75, z: 0, pose: 'sleep', access: acc(fire.x + 0.95) });
  // ต้นกกริมบ่อ + ที่ตกปลา
  for (let k = 0; k < 4; k++) {
    const a = 2.3 + k * 0.45, x = pond.x + Math.cos(a) * pond.rx * 1.02, y = pond.y + Math.sin(a) * pond.ry * 1.02;
    const s = S2(`reed|${k}`, 14, 24, 7, 21, (R, L) => { for (let n = 0; n < 3; n++) { R.rect(...L(-3 + n * 3, -12 - n * 3 + (n % 2) * 4), 1, 13 + n * 3 - (n % 2) * 4, '#4d944c'); R.rect(...L(-3 + n * 3, -16 - n * 3 + (n % 2) * 4), 2, 4, '#7a4f2e'); } R.outline(0.5); });
    objs.push([x + y, put(s, x, y)]);
  }
  spots.push({ key: 'yard', x: pond.x - 0.4, y: pond.y - pond.ry - 0.35, z: 0, mode: 'stand', say: ['🎣 ตกปลาคลายเครียด', '🐟 ปลาเยอะจัง'], access: acc(pond.x - 0.4) });
  // แปลงผัก
  const bed = W('garden', E(0, 0, 0, 2.0, 1.0, 0.6), (R) => {
    R.box(0, 0, 0, 2.0, 1.0, 0.3, { top: (x, y, z, i, j) => (hash(i, j, 3) < 0.1 ? '#6a4a30' : '#4a3020'), L: '#8c5b33', R: '#6e4425' });
    for (let k = 0; k < 8; k++) { const [px, py] = R.p(0.25 + (k % 4) * 0.5, 0.3 + Math.floor(k / 4) * 0.45, 0.3); const c = k % 3 === 0 ? '#ff8a3d' : null; R.px([[px - 1, py - 2], [px, py - 3], [px + 1, py - 2], [px, py - 1]].map(([a, b]) => [Math.floor(a), Math.floor(b)]), '#5fae52'); if (c) R.rect(Math.floor(px) - 1, Math.floor(py), 3, 2, c); }
  });
  objs.push([garden.x + 1 + garden.y + 0.5, put(bed, garden.x, garden.y)]);
  spots.push({ key: 'yard', x: garden.x + 1.0, y: garden.y - 0.35, z: 0, mode: 'stand', say: ['🌱 รดน้ำผัก', '🥕 แครอทโตแล้ว!'], access: acc(garden.x + 1.0) });
  // เปลญวน (ขาตั้งไม้)
  const hm = W('hammock', E(-1.6, -0.4, 0, 1.6, 0.4, 1.4), (R) => {
    for (const sx of [-1.45, 1.35]) { R.box(sx, -0.3, 0, 0.1, 0.1, 1.2, WOOD_D); R.box(sx, 0.2, 0, 0.1, 0.1, 1.2, WOOD_D); R.box(sx, -0.3, 1.1, 0.1, 0.6, 0.1, WOOD); }
    for (let t = 0; t <= 1; t += 0.01) { const x = -1.35 + t * 2.7, z = 1.0 - Math.sin(t * Math.PI) * 0.5; const [a, b] = R.p(x, 0, z); for (let w = -4; w <= 4; w++) R.set(Math.floor(a) - w, Math.floor(b) + Math.floor(w / 2), (Math.floor(t * 12) % 2 ? '#ff8a3d' : '#ffe07a')); }
  });
  objs.push([ham.x + ham.y, put(hm, ham.x, ham.y)]);
  spots.push({ key: 'yard', x: ham.x, y: ham.y, z: 0.55, mode: 'relax', say: ['😴 งีบในเปลแป๊บ', '🍃 ลมเย็นสบาย'], access: acc(ham.x) });
  // ป้ายทาง + ตะเกียง
  const post = W('signpost', E(-0.5, -0.2, 0, 0.5, 0.2, 1.6), (R) => { R.box(-0.06, -0.06, 0, 0.12, 0.12, 1.4, WOOD_D); R.box(-0.45, -0.05, 1.0, 0.9, 0.08, 0.32, { top: WOOD, L: '#d6a86b', R: WOOD }); });
  objs.push([X0 - 0.6 + Y.ay + 2.3, put(post, X0 - 0.6, Y.ay + 2.0) + (() => { const [tx, ty] = P(X0 - 1.0, Y.ay + 2.05, 1.12); return `<text class="wtxt" transform="matrix(0.894 0.447 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="6" fill="#4e2f19">CAMP ➜</text>`; })()]);
  return { spots, catSpots };
}

// ---------- โซนแผนก ----------
function zoneSVG(r, z, idx, objs) {
  const { zx, zy } = z, pal = r.pal, st = roomStatus(r.id), sel = state.sel === r.id;
  const corners = [[zx + 0.25, zy + 0.25, 0.02], [zx + ZW - 0.25, zy + 0.25, 0.02], [zx + ZW - 0.25, zy + ZD - 0.25, 0.02], [zx + 0.25, zy + ZD - 0.25, 0.02]];
  let flat = `<g class="room st-${st.s} ${sel ? 'sel' : ''}" data-room="${esc(r.id)}"><polygon class="hit" points="${pts(corners)}" fill="#fff" fill-opacity="0"/><polygon class="outline" points="${pts(corners)}" fill="none"/>`;
  const label = (r.isRoot ? '🏠 ' : r.kind === 'video' ? '🎬 ' : '📁 ') + (r.name.length > 22 ? r.name.slice(0, 21) + '…' : r.name);
  flat += floorText(zx + 0.55, zy + ZD - 0.62, label, 10.5, sh(pal.c, -0.6), 700);
  if (r.team) flat += floorText(zx + 0.6, zy + ZD - 1.15, '👥 ' + r.team, 8, '#5b3820', 600);
  flat += '</g>';
  const room = `data-room="${esc(r.id)}"`;
  // ชั้นหนังสือ — สูงตามจำนวนไฟล์
  const ch = 1.0 + Math.min(r.files, 60) / 60 * 1.4;
  objs.push([zx + 1.0 + zy + 0.55, put(shelfSprite(ch, idx), zx + 0.3, zy + 0.3), room]);
  if (r.kind === 'video') objs.push([zx + 5.0 + zy + 0.9, put(studioSprite(), zx + 4.6, zy + 0.5), room]);
  else objs.push([zx + 5.1 + zy + 0.6, put(plantSprite(idx % 4), zx + 5.1, zy + 0.6), room]);
  // เก้าอี้ + โต๊ะ
  objs.push([zx + 1.75 + zy + 2.4 - 0.25, put(chairSprite(sh(pal.c, -0.1)), zx + 1.75, zy + 2.4), room]);
  let d = put(deskSprite(st.s, Math.min(r.recent, 4)), zx + 2.25, zy + 1.2);
  if (st.s === 'working') { const [lx, ly] = P(zx + 2.95, zy + 2.34, 1.27); d += `<circle class="screen" cx="${Math.round(lx)}" cy="${Math.round(ly)}" r="7" fill="${lampCol(st.s)}" opacity=".35"/>`; }
  if (r.recent) { const [nx, ny] = P(zx + 2.45, zy + 1.9, 1.75); d += `<g class="bob"><rect x="${Math.round(nx) - 6}" y="${Math.round(ny) - 6}" width="12" height="11" fill="#33c27f" stroke="#1d6b45"/><text x="${Math.round(nx)}" y="${Math.round(ny) + 3}" font-size="8" font-weight="700" fill="#fff" text-anchor="middle">${r.recent}</text></g>`; }
  objs.push([zx + 2.7 + zy + 2.4, d, room]);
  // ที่นอนแมว ทุกโซนคู่
  if (idx % 2 === 0) objs.push([zx + 5.0 + zy + 3.9, put(catBedSprite(pal.c), zx + 5.0, zy + 3.9), room]);
  // ป้ายชื่อเหนือโต๊ะ
  const [sx, sy] = P(zx + 2.7, zy + 2.3, 3.4);
  const nChat = state.chats.filter((c) => c.room === r.id && c.state !== 'idle').length;
  const sign = r.agent.name + (nChat ? ` · 💬 ${nChat}` : '');
  const sw = Math.round(sign.length * 4.8 + 18);
  track([sx - sw / 2, sy - 22]); track([sx + sw / 2, sy - 22]);
  r._sign = `<g class="sign st-${st.s}" data-room="${esc(r.id)}" style="cursor:pointer"><rect x="${Math.round(sx - sw / 2)}" y="${Math.round(sy - 18)}" width="${sw}" height="15" fill="#fff7e6" stroke="${sel ? HFT.orange : '#5b3820'}" stroke-width="${sel ? 2 : 1.3}"/><rect x="${Math.round(sx - sw / 2) + 4}" y="${Math.round(sy - 13)}" width="5" height="5" fill="${pal.c}" stroke="#5b3820" stroke-width=".8"/><text x="${Math.round(sx) + 4}" y="${Math.round(sy) - 7}" font-size="8.5" text-anchor="middle" fill="#3a2414">${esc(sign)}</text></g>`;
  // จุดที่ตัวละคร/แมวไปได้
  const down = aisleY(z.row + 1);
  z.spots = {
    seat: { key: 'seat', x: zx + 1.75, y: zy + 2.4, z: 0.3, mode: 'sit', say: ['⌨️ ทำงานต่อ', '📊 เช็คตัวเลข', '📝 พิมพ์รายงาน'], access: [{ x: zx + 1.75, y: zy + 4.55 }, { x: zx + 1.75, y: down }] },
    front: { key: 'front', x: zx + 3.95, y: zy + 2.7, z: 0, mode: 'stand', say: ['🙂 สวัสดีทุกคน', '☕ คุยงานกันหน่อย'], access: [{ x: zx + 3.95, y: down }] },
    front2: { key: 'front', x: zx + 3.85, y: zy + 1.55, z: 0, mode: 'stand', say: ['🙂 แวะมาทักทาย'], access: [{ x: zx + 4.7, y: zy + 1.55 }, { x: zx + 4.7, y: down }] },
  };
  z.catSpots = [{ x: zx + 0.95, y: zy + 0.55, z: ch + 0.05, pose: 'sleep', access: [{ x: zx + 0.95, y: zy + 1.3 }, { x: zx + 0.95, y: down }] }];
  if (idx % 2 === 0) z.catSpots.push({ x: zx + 5.0, y: zy + 3.9, z: 0.12, pose: 'sleep', access: [{ x: zx + 5.0, y: down }] });
  return flat;
}
function ghostZone(z) {
  const { zx, zy } = z;
  const [x, y] = P(zx + ZW / 2, zy + ZD / 2, 0);
  return `<g class="ghost" data-add="1"><polygon points="${pts([[zx + 0.3, zy + 0.3, 0.01], [zx + ZW - 0.3, zy + 0.3, 0.01], [zx + ZW - 0.3, zy + ZD - 0.3, 0.01], [zx + 0.3, zy + ZD - 0.3, 0.01]])}" fill="#fff4d6" fill-opacity=".35" stroke="${HFT.orange}" stroke-width="2" stroke-dasharray="6 5"/>
    <text x="${x}" y="${y}" text-anchor="middle" font-size="12" font-weight="700" fill="#7a3a12">＋ เพิ่มแผนกใหม่</text>
    <text x="${x}" y="${y + 14}" text-anchor="middle" font-size="9" fill="#5b3820">(สร้างโฟลเดอร์ใหม่)</text></g>`;
}

// ---------- บรรยากาศ: กลางวัน/เย็น/กลางคืน ใบไม้ร่วง หิ่งห้อย ----------
function dayPhase() {
  // โหมดมืด = ฉากกลางคืนเสมอ (หิ่งห้อย ไฟประดับ หน้าต่างเรืองแสง กองไฟสว่าง)
  if (document.documentElement.dataset.theme === 'dark') return { k: 'night', tint: '#1b2550', a: 0.4 };
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  if (h >= 20 || h < 5) return { k: 'night', tint: '#1b2550', a: 0.4 };
  if (h >= 18.5) return { k: 'dusk', tint: '#5a2f6e', a: 0.25 };
  if (h >= 16.5) return { k: 'golden', tint: '#ff9a3d', a: 0.1 };
  if (h < 6.5) return { k: 'dawn', tint: '#ff9ec4', a: 0.14 };
  return { k: 'day', tint: '#ffffff', a: 0 };
}
function ambient(FW, FD, Y, backWins) {
  const ph = dayPhase(), night = ph.k === 'night' || ph.k === 'dusk';
  const [ax, ay] = P(-6, -6), [bx] = P(FW + 6, -6), [, by] = P(FW + 6, FD + 7), [cx] = P(-6, FD + 7);
  let g = ph.a ? `<rect class="tint" x="${cx - 60}" y="${ay - 200}" width="${bx - cx + 120}" height="${by - ay + 300}" fill="${ph.tint}" opacity="${ph.a}" pointer-events="none"/>` : '';
  // หน้าต่างเรืองแสงตอนกลางคืน + แสงกองไฟ
  if (night) for (const w of backWins) g += `<polygon points="${pts([[w.a, 0, w.z0], [w.b, 0, w.z0], [w.b, 0, w.z1], [w.a, 0, w.z1]])}" fill="#ffd27a" opacity=".35" class="glowwin"/>`;
  const [fx, fy] = P(Y.fire.x, Y.fire.y, 0.3);
  g += `<circle class="fireglow" cx="${Math.round(fx)}" cy="${Math.round(fy)}" r="${night ? 70 : 34}" fill="url(#fireG)"/>`;
  // ไฟประดับตามขอบผนัง
  let bulbs = '';
  const cols = ['#ffd23f', '#ff8fb0', '#7bc6ff', '#a6f05a', '#ffb347'];
  let n = 0;
  for (let x = 0.3; x < FW - 0.2; x += 0.55) { const z = WALL_H - 0.2 - Math.abs(Math.sin(x * 1.15)) * 0.32; const [px, py] = P(x, 0.02, z); bulbs += `<rect class="bulb b${n % 3}" x="${Math.round(px) - 1}" y="${Math.round(py)}" width="3" height="3" fill="${cols[n++ % 5]}"/>`; }
  for (let y = 0.4; y < FD - 0.2; y += 0.55) { const z = WALL_H - 0.2 - Math.abs(Math.sin(y * 1.15)) * 0.32; const [px, py] = P(0.02, y, z); bulbs += `<rect class="bulb b${n % 3}" x="${Math.round(px) - 1}" y="${Math.round(py)}" width="3" height="3" fill="${cols[n++ % 5]}"/>`; }
  g += `<g class="bulbs ${night ? 'on' : ''}">${bulbs}</g>`;
  // ใบไม้ร่วง
  let leaves = '';
  for (let k = 0; k < 16; k++) {
    const [lx, ly] = P(-3 + hash(k, 1, 9) * (FW + 6), -3 + hash(k, 2, 9) * 6, 5 + hash(k, 3, 9) * 3);
    leaves += `<rect class="leaf" x="${Math.round(lx)}" y="${Math.round(ly)}" width="3" height="2" fill="${['#e0a33a', '#c96f2a', '#9fc94f', '#e0505f'][k % 4]}" style="animation-delay:${(-hash(k, 4, 9) * 14).toFixed(1)}s;animation-duration:${(10 + hash(k, 5, 9) * 8).toFixed(1)}s"/>`;
  }
  g += `<g class="leaves">${leaves}</g>`;
  if (night) {
    let ff = '';
    for (let k = 0; k < 22; k++) { const [px, py] = P(-3 + hash(k, 6, 9) * (FW + 7), FD - 2 + hash(k, 7, 9) * 9, 0.5 + hash(k, 8, 9) * 2); ff += `<circle class="firefly" cx="${Math.round(px)}" cy="${Math.round(py)}" r="1.4" style="animation-delay:${(-hash(k, 9, 9) * 6).toFixed(1)}s"/>`; }
    g += `<g class="fireflies">${ff}</g>`;
  }
  return g;
}

// ซูมกล้องไปที่โซนของห้อง (เว้นที่ให้แผงด้านขวาถ้าเปิดอยู่)
function focusZone(id) {
  const z = layout.zones[id]; if (!z || !state.vb) return;
  const [cx, cy] = P(z.zx + ZW / 2, z.zy + ZD / 2, 1);
  const box = $('#stage').getBoundingClientRect();
  const w = Math.min(state.vb.w, 760), h = w * box.height / box.width;
  const panelW = state.sel !== null && box.width > 900 ? 470 : 0;
  const shift = panelW / 2 * (w / box.width);
  state.vb = { x: cx - w / 2 + shift, y: cy - h / 2, w, h };
  applyVB();
}

// ---------- วาดทั้งฉาก ----------
function render() {
  bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  OBJS = [];
  const n = state.rooms.length + 1;
  const cols = Math.max(2, Math.ceil(Math.sqrt(n)));
  const rows = Math.ceil(n / cols);
  const FW = X0 + cols * (ZW + AIS) - AIS + 0.9, FD = Y0 + rows * (ZD + AIS) + 0.1;
  Object.assign(layout, { cols, rows, FW, FD, zones: {} });
  const Y = yardLayout(FW, FD, rows);
  layout.yard = Y;
  state.rooms.forEach((r, i) => { layout.zones[r.id] = zoneOf(i, cols); });
  // หน้าต่าง
  const backWins = [], leftWins = [];
  for (let x = X0 + 3.6; x + 2.2 < FW - 0.6; x += 4.6) backWins.push({ a: x, b: x + 2.2, z0: 1.05, z1: 2.55 });
  for (let y = Y0 + 1.4; y + 1.8 < FD - 0.5; y += 6.6) if (y > Y0 + 1 && (y + 1.8 < Y0 + 5.1 || y > Y0 + 7.8)) leftWins.push({ a: y, b: y + 1.8, z0: 1.05, z1: 2.4 });
  const zoneRects = state.rooms.map((r, i) => { const z = zoneOf(i, cols); return { x0: z.zx + 0.25, y0: z.zy + 0.25, x1: z.zx + ZW - 0.25, y1: z.zy + ZD - 0.25, pal: r.pal }; });
  const fkey = `${cols}|${rows}|` + state.rooms.map((r) => r.pal.c).join(',');
  const floor = floorSprite({ FW, FD, zones: zoneRects, yard: Y, wins: backWins.map((w) => ({ x0: w.a, x1: w.b, reach: 1.55 })), key: fkey });
  // กรอบภาพสำหรับปุ่มพอดีจอ: บ้าน + ลาน
  track(P(0, 0, WALL_H + 0.6)); track(P(FW, 0, WALL_H)); track(P(0, FD + 1, WALL_H)); track(P(FW + 2.2, FD + 5.2, 0)); track(P(X0 - 2, FD + 5.2, 0)); track(P(FW + 2.5, 0, 0));
  let svg = `<defs><radialGradient id="fireG"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset=".5" stop-color="#ff7a2a" stop-opacity=".18"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient></defs>`;
  svg += put(floor, 0, 0);
  const F = forest(FW, FD, Y);
  const backTrees = F.back.sort((a, b) => a.x + a.y - (b.x + b.y)).map((t) => put(treeSprite(t.kind, t.s), t.x, t.y)).join('');
  svg += backTrees;
  svg += put(wallsSprite(FW, FD, backWins, leftWins, `${FW}|${FD}`), 0, 0);
  const oName = state.office && state.office.name;
  svg += oName ? wallText(0.85, 2.12, esc(oName), Math.max(6, Math.min(12, Math.floor(96 / (oName.length * 0.62)))), '#4e2f19', 'brandtxt')
    : (() => { // ยังไม่ตั้งชื่อออฟฟิศ → ป้ายแสดงโลโก้ (*คำ* = สีส้ม)
      const b = typeof brandText === 'function' ? brandText() : 'HOME*FIT*TOOLS';
      const plain = b.replace(/\*/g, '');
      return wallText(0.85, 2.12, esc(b).replace(/\*([^*]+)\*/g, '<tspan fill="#FD5003">$1</tspan>'), Math.max(6, Math.min(12, Math.floor(96 / (plain.length * 0.62)))), '#4e2f19', 'brandtxt');
    })();
  svg += wallText(0.9, 1.7, 'HOME OFFICE · IN THE WOODS', 5.5, '#7a4a2a', 'subtxt');
  { const [kx, ky] = P(0, Y0 + 0.9, 2.45); svg += `<g transform="matrix(0.894 -0.447 0 1 ${Math.round(kx)} ${Math.round(ky)})"><rect x="-8" y="-8" width="16" height="16" fill="#f4ece0" stroke="#4e2f19" stroke-width="2"/><path d="M0,0 V-5 M0,0 H4" stroke="#3a2414" stroke-width="1.5"/></g>`; }
  // วัตถุทั้งหมด → เรียงตามความลึก
  const objs = [];
  const G = gym(FW, objs), K = kitchen(FD, objs), YO = yardObjects(Y, objs);
  let zonesFlat = '';
  state.rooms.forEach((r, i) => { zonesFlat += zoneSVG(r, layout.zones[r.id], i, objs); });
  zonesFlat += ghostZone(zoneOf(state.rooms.length, cols));
  svg += zonesFlat;
  for (const o of objs) obj(o[0], o[1], o[2] || '');
  for (const t of F.front) obj(t.x + t.y, put(treeSprite(t.kind, t.s), t.x, t.y));
  layout.spots = [...G.spots, ...K.spots, ...YO.spots];
  layout.catSpots = [...G.catSpots, ...K.catSpots, ...YO.catSpots, ...Object.values(layout.zones).flatMap((z) => z.catSpots || [])];
  layout.wander = [];
  for (let k = 0; k <= rows; k++) for (let j = 0; j <= cols; j++) layout.wander.push({ x: aisleX(j), y: aisleY(k) });
  OBJS.sort((a, b) => a.d - b.d);
  svg += `<g id="objs">${OBJS.map((o) => o.svg).join('')}</g>`;
  svg += ambient(FW, FD, Y, backWins);
  svg += state.rooms.map((r) => r._sign || '').join('');
  svg += '<g id="bubbles" style="pointer-events:none"></g>';
  layout.sig = cols + '|' + state.rooms.map((r) => r.id).join('|');
  const el = $('#office');
  el.innerHTML = svg;
  if (!state.vb) fit(); else applyVB();
  el.onclick = (e) => {
    if (drag.moved) return;
    // แมวตัวเล็ก อาจโดนป้ายชื่อลอยทับ → เช็คทุกชั้นใต้เมาส์ก่อน
    const under = document.elementsFromPoint(e.clientX, e.clientY).slice(0, 6).map((x) => x.closest && x.closest('[data-cat]')).find(Boolean);
    if (under && window.petCat) return petCat(+under.dataset.cat);
    if (e.target.closest('[data-npc]') && window.pokeNpc) return pokeNpc();
    const t = e.target.closest('[data-room]');
    if (t) return openRoom(t.dataset.room);
    if (e.target.closest('[data-add]')) addRoom();
  };
  if (window.placeAgents) placeAgents();
  updateChips();
}
