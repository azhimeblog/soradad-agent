// ===== 🏘️ ฉากเมืองเล็กน่ารัก — แต่ละห้อง = อาคาร 1 หลังบนแปลงของตัวเอง =====
// ขนาดอาคารตามจำนวนไฟล์: < 30 บ้าน · < 300 ร้านค้า/คาเฟ่ · < 1500 อาคารสำนักงาน · 1500+ ตึกระฟ้า
// ห้องหลัก (ล็อบบี้) = ศาลากลาง · ห้องวิดีโอ = สตูดิโอ · ทางเดินระหว่างโซน = ถนน · ด้านล่าง = สวนสาธารณะ
// ผังใช้ตารางเดียวกับฉากออฟฟิศ (zoneOf / aisleX / aisleY) ตัวละครจึงเดินตามถนนได้ด้วยโค้ดเดิมใน life.js
// ใช้ของจาก office.js / app.js: W, S2, E, put, P, pts, track, esc, state, layout, OBJS, obj, roomStatus, roomPal,
//   roomSign, orderedRooms, ghostZone, zoneOf, aisleX, aisleY, dayPhase, grassPx, treeSprite, plantSprite, chairSprite, lampCol
(function () {
  const ZONE_W = ZW, ZONE_D = ZD;
  const GLASS = ['#9fcbe4', '#e4f3fb'], LIT = ['#ffd27a', '#ffe9b0'], NIGHT_GLASS = '#3a4560';
  const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  // อาคารแบบกลับด้าน (ด้านหน้าหันไปทาง +x แทน +y) — ใช้ในฉากเมืองธรรมชาติ (meadow.js)
  // flipX สลับแกน x/y ในภาพไอโซ → ต้องย้ายจุดอ้างอิงให้ (0,0) ยังอยู่ที่เดิม: ox' = -ox - w
  let FLIP = false;
  function Wf(key, ext, draw) {
    if (!FLIP) return W(key, ext, draw);
    return sprite(SCENE + '|F|' + key, () => { const R = Raster.world(ext, 3); draw(R); R.outline(0.55); const F = R.flipX(); F.ox = -R.ox - R.w; return F; });
  }
  const flipped = (on, fn) => { FLIP = !!on; try { return fn(); } finally { FLIP = false; } };

  function townType(r) {
    if (r.isRoot) return 'hall';
    if (r.kind === 'video') return 'studio';
    const f = r.files || 0;
    return f < 30 ? 'house' : f < 300 ? 'shop' : 'tower';
  }
  function townDims(r, t) {
    if (t === 'house') return { bw: 3.4, bd: 2.6, h: 1.45 };
    if (t === 'shop' || t === 'studio') return { bw: 4.4, bd: 2.7, h: 2.0 };
    if (t === 'hall') return { bw: 4.8, bd: 2.7, h: 2.3 };
    const k = Math.max(0, Math.min(1, Math.log10(Math.max(r.files || 0, 300) / 300) / 1.3));
    return { bw: 4.0, bd: 2.9, h: +(3.2 + k * 4.8).toFixed(1) };
  }
  // กระจกหน้าต่าง: กลางวันสะท้อนฟ้า · กลางคืน/มีงาน = ไฟเหลืองอุ่น
  const glass = (lit, t, i, j, seed) => {
    if (lit) return hash(i >> 2, j >> 3, seed) < 0.18 ? NIGHT_GLASS : t > 0.5 ? LIT[1] : LIT[0];
    return ((i + j * 2) % 23) < 4 ? GLASS[1] : mix(GLASS[0], GLASS[1], t * 0.5);
  };
  // ช่องหน้าต่างบนผนัง: u = ตำแหน่งแนวนอน, z = ความสูง · คืน null ถ้าไม่ใช่หน้าต่าง
  function winAt(u, z, list, z0, z1, hw, trim, lit, i, j, seed) {
    for (const w of list) {
      const du = Math.abs(u - w);
      if (du > hw || z < z0 || z > z1) continue;
      if (du > hw - 0.05 || z < z0 + 0.05 || z > z1 - 0.05 || du < 0.025) return trim;
      return glass(lit, (z - z0) / (z1 - z0), i, j, seed);
    }
    return null;
  }

  // ---------- 🏠 บ้าน: ผนังพาสเทล หลังคาจั่ว ปล่องไฟ กระบะดอกไม้ ----------
  function houseSprite(c, lit, seed) {
    const bw = 3.4, bd = 2.6, h = 1.45, zr = h + 1.0, o = 0.18;
    const wall = mix(c, '#fffaf2', 0.62), trim = '#fffaf2', roof = sh(c, -0.25), door = sh(c, -0.42);
    return Wf(`t-house|${c}|${lit}|${seed % 4}`, E(-0.35, -0.35, 0, bw + 0.35, bd + 0.4, zr + 0.5), (R) => {
      R.box(0, 0, 0, bw, bd, 0.14, { top: '#d8d2c8', L: '#c4bcae', R: '#ada496' }, { edge: false });
      R.box(0, 0, 0.14, bw, bd, h - 0.14, {
        top: wall,
        L: (x, y, z, i, j) => {
          if (Math.abs(x - 0.75) < 0.27 && z < 1.2) { if (Math.abs(x - 0.75) > 0.22 || z > 1.15) return trim; return Math.abs(x - 0.88) < 0.03 && Math.abs(z - 0.68) < 0.04 ? '#ffd23f' : door; }
          return winAt(x, z, [1.85, 2.75], 0.55, 1.15, 0.3, trim, lit, i, j, seed) || (j % 5 === 0 ? sh(wall, -0.035) : wall);
        },
        R: (x, y, z, i, j) => winAt(y, z, [1.3], 0.55, 1.15, 0.3, trim, lit, i, j, seed + 1) || sh(j % 5 === 0 ? sh(wall, -0.035) : wall, -0.12),
      }, { edge: false });
      // หน้าจั่วด้านขวา + หน้าต่างกลม
      R.fillPoly([R.p(bw, 0, h), R.p(bw, bd, h), R.p(bw, bd / 2, zr - 0.06)], sh(wall, -0.12));
      { const [qx, qy] = R.p(bw, bd / 2, h + 0.45); R.ellipse(qx, qy, 3.2, 3.6, trim); R.ellipse(qx, qy, 2.2, 2.6, lit ? LIT[0] : GLASS[0]); }
      // หลังคา: ด้านหลัง → ปล่องไฟ → ด้านหน้า (ลายกระเบื้อง)
      R.fillPoly([R.p(-o, -o, h - 0.08), R.p(bw + o, -o, h - 0.08), R.p(bw + o, bd / 2, zr), R.p(-o, bd / 2, zr)], sh(roof, -0.22));
      R.box(bw * 0.68, 0.45, h, 0.32, 0.32, zr - h + 0.1, { top: '#5a4a44', L: (x, y, z, i, j) => ((j >> 1) % 2 ? '#b5664a' : '#c9785a'), R: '#9e563d' });
      R.fillPoly([R.p(-o, bd / 2, zr), R.p(bw + o, bd / 2, zr), R.p(bw + o, bd + o, h - 0.08), R.p(-o, bd + o, h - 0.08)], (i, j) => {
        const row = Math.floor((j - i * 0.5 + 400) / 3);
        return row % 2 ? roof : sh(roof, 0.1);
      });
      R.wline([-o, bd / 2, zr], [bw + o, bd / 2, zr], sh(roof, 0.35));
      R.wline([bw + o, bd + o, h - 0.08], [bw + o, bd / 2, zr], sh(roof, -0.4));
      R.wline([-o, bd + o, h - 0.08], [bw + o, bd + o, h - 0.08], sh(roof, -0.35));
      // กระบะดอกไม้ใต้หน้าต่าง
      for (const w of [1.85, 2.75]) {
        R.box(w - 0.3, bd, 0.42, 0.6, 0.12, 0.1, { top: '#6b4426', L: '#8a5a30', R: '#6b4426' }, { edge: false });
        for (let k = 0; k < 5; k++) { const [fx, fy] = R.p(w - 0.24 + k * 0.12, bd + 0.06, 0.56); R.px([[Math.floor(fx), Math.floor(fy)]], ['#ff8fb0', '#ffd23f', '#ffffff', '#b9a8ff', '#ff6b6b'][(k + seed) % 5]); }
      }
      // บันไดหน้าประตู
      R.box(0.42, bd, 0, 0.66, 0.3, 0.1, { top: '#e6e0d6', L: '#cfc8bc', R: '#b9b2a6' });
    });
  }

  // ---------- 🏪 ร้านค้า/คาเฟ่: กันสาดลายทาง กระจกโชว์ ป้ายร้าน ----------
  function shopSprite(c, lit, seed) {
    const bw = 4.4, bd = 2.7, h = 2.0, v = seed % 3;
    const wall = v === 2 ? sh(c, -0.18) : v === 1 ? '#f6ead8' : mix(c, '#fffaf2', 0.7);
    const trim = v === 2 ? '#f3d27a' : '#fffaf2', band = v === 1 ? sh(c, -0.1) : '#3d3550';
    return Wf(`t-shop|${c}|${lit}|${v}`, E(-0.3, -0.3, 0, bw + 0.3, bd + 0.75, h + 0.6), (R) => {
      R.box(0, 0, 0, bw, bd, h, {
        top: '#cfc8be',
        L: (x, y, z, i, j) => {
          if (z < 0.14) return '#a89f92';
          if (Math.abs(x - 0.8) < 0.3 && z < 1.3) { if (Math.abs(x - 0.8) > 0.25 || z > 1.25) return trim; return Math.abs(x - 0.8) < 0.2 && z > 0.3 ? glass(lit, z / 1.3, i, j, seed) : sh(c, -0.4); }
          if (x > 1.35 && x < bw - 0.25 && z > 0.28 && z < 1.3) { if (z < 0.34 || z > 1.25 || x < 1.41 || x > bw - 0.31 || Math.abs(((x - 1.35) % 0.93)) < 0.04) return trim; return glass(lit, (z - 0.28) / 1.02, i, j, seed); }
          if (z > 1.48 && z < 1.86 && x > 0.2 && x < bw - 0.2) return z < 1.51 || z > 1.83 ? trim : band;
          return j % 4 === 0 && v === 1 ? sh(wall, -0.04) : wall;
        },
        R: (x, y, z, i, j) => (z < 0.14 ? '#968d80' : winAt(y, z, [1.35], 0.5, 1.35, 0.45, trim, lit, i, j, seed + 3) || sh(wall, -0.13)),
      }, { edge: false });
      // ขอบกันตกบนหลังคา + เครื่องปรับอากาศ
      R.box(0, 0, h, bw, 0.12, 0.16, sh(wall, -0.1)); R.box(0, 0, h, 0.12, bd, 0.16, sh(wall, -0.1));
      R.box(bw - 0.12, 0, h, 0.12, bd, 0.16, sh(wall, -0.06)); R.box(0, bd - 0.12, h, bw, 0.12, 0.16, sh(wall, -0.02));
      R.box(bw * 0.55, bd * 0.3, h, 0.7, 0.6, 0.32, { top: '#e8e8ea', L: '#cfd0d4', R: (x, y, z, i, j) => ((i + j) % 3 ? '#b9bbc0' : '#8e9096') });
      // กันสาด
      const a0 = 1.43, a1 = 1.12, out = 0.6;
      R.fillPoly([R.p(0.25, bd, a0), R.p(bw - 0.2, bd, a0), R.p(bw - 0.2, bd + out, a1), R.p(0.25, bd + out, a1)], (i, j) => (Math.floor((i + j * 2 + 800) / 6) % 2 ? c : '#fffaf2'));
      R.fillPoly([R.p(0.25, bd + out, a1), R.p(bw - 0.2, bd + out, a1), R.p(bw - 0.2, bd + out, a1 - 0.12), R.p(0.25, bd + out, a1 - 0.12)], (i, j) => (Math.floor((i + 800) / 6) % 2 ? sh(c, -0.15) : '#ece4d8'));
      R.fillPoly([R.p(bw - 0.2, bd, a0), R.p(bw - 0.2, bd + out, a1), R.p(bw - 0.2, bd + out, a1 - 0.12), R.p(bw - 0.2, bd, a0 - 0.05)], sh(c, -0.25));
      // ต้นไม้กระถางหน้าร้าน
      R.box(bw - 0.55, bd + 0.15, 0, 0.3, 0.3, 0.3, { top: '#5a3a22', L: '#e6e0d6', R: '#cfc8bc' });
      const [px, py] = R.p(bw - 0.4, bd + 0.3, 0.32); R.ball(px, py - 5, 6, 6, '#5fae52', { ramp: [LEAF[0], LEAF[1], LEAF[2], LEAF[3]] });
    });
  }

  // ---------- 🎬 สตูดิโอ: ผนังเข้ม ป้ายไฟวิ่ง โปสเตอร์ ----------
  function studioSprite2(c, lit, seed) {
    const bw = 4.4, bd = 2.7, h = 2.0, wall = '#2d2842', neon = '#ff7ab8';
    return Wf(`t-studio|${c}|${lit}`, E(-0.3, -0.3, 0, bw + 0.3, bd + 0.5, h + 0.6), (R) => {
      R.box(0, 0, 0, bw, bd, h, {
        top: '#3d3754',
        L: (x, y, z, i, j) => {
          if (Math.abs(x - bw / 2) < 0.4 && z < 1.25) return Math.abs(x - bw / 2) > 0.35 || z > 1.2 ? neon : Math.abs(x - bw / 2) < 0.02 ? '#1d1930' : glass(true, z / 1.25, i, j, seed);
          for (const px of [0.8, bw - 0.8]) if (Math.abs(x - px) < 0.36 && z > 0.3 && z < 1.25) return Math.abs(x - px) > 0.31 || z < 0.35 || z > 1.2 ? '#f3d27a' : mix(px < 2 ? c : '#7bc6ff', '#1d1930', (z - 0.3) * 0.5);
          return wall;
        },
        R: (x, y, z, i, j) => sh(wall, -0.12),
      }, { edge: false });
      R.box(0.2, bd, 1.42, bw - 0.4, 0.22, 0.46, { top: '#1d1930', L: (x, y, z, i, j) => (z < 1.47 || z > 1.83 ? '#1d1930' : '#3a2f5a'), R: '#1d1930' });
      for (let k = 0; k < 14; k++) { const [bx, by] = R.p(0.3 + k * ((bw - 0.6) / 13), bd + 0.22, 1.86); R.px([[Math.floor(bx), Math.floor(by)]], k % 2 ? '#ffd23f' : '#fff3c4'); const [cx, cy] = R.p(0.3 + k * ((bw - 0.6) / 13), bd + 0.22, 1.42); R.px([[Math.floor(cx), Math.floor(cy)]], k % 2 ? '#fff3c4' : '#ffd23f'); }
      R.box(bw * 0.6, bd * 0.4, h, 0.08, 0.08, 0.7, '#9aa1b2', { edge: false });
      const [dx, dy] = R.p(bw * 0.6, bd * 0.4, h + 0.75); R.ellipse(dx, dy, 7, 4, '#d9dde5'); R.ellipse(dx, dy, 4, 2, '#9aa1b2');
    });
  }

  // ---------- 🏢 อาคารสำนักงาน/ตึกระฟ้า: กระจกทั้งหลัง ล็อบบี้ แถบสีบนยอด ----------
  function towerSprite(c, h, lit, seed) {
    const bw = 4.0, bd = 2.9, fh = 0.42, L0 = 0.95, frame = mix(c, '#3a3f4a', 0.55), sky = h >= 6;
    const face = (u, z, i, j, k) => {
      if (z < L0) {
        if (z > L0 - 0.1) return sh(c, -0.1);
        if (k === 0 && Math.abs(u - 1.3) < 0.32) return Math.abs(u - 1.3) > 0.27 || z > L0 - 0.15 ? '#d9dde5' : Math.abs(u - 1.3) < 0.02 ? '#5b6270' : glass(lit, z / L0, i, j, seed);
        return (u % 0.66) < 0.06 ? '#e6e8ec' : lit ? '#ffe6a6' : '#5f7387';
      }
      if (z > h - 0.28) return z > h - 0.06 ? sh(c, 0.2) : c;
      const zz = z - L0, fl = Math.floor(zz / fh), col = Math.floor(u / 0.4);
      if ((u % 0.4) < 0.05 || (zz % fh) < 0.06) return frame;
      if (lit) return hash(col, fl, seed + k) < 0.62 ? (zz % fh > fh * 0.6 ? LIT[1] : LIT[0]) : NIGHT_GLASS;
      const t = z / h, band = ((u * 0.9 + z * 0.55 + (seed % 5)) % 2.4) < 0.32;
      return band ? '#eef8fd' : mix('#8fbcd8', '#dceef8', t);
    };
    return Wf(`t-tower|${c}|${h}|${lit}|${seed % 3}`, E(-0.3, -0.3, 0, bw + 0.3, bd + 0.5, h + (sky ? 1.6 : 0.8)), (R) => {
      R.box(0, 0, 0, bw, bd, h, { top: '#b9bcc4', L: (x, y, z, i, j) => face(x, z, i, j, 0), R: (x, y, z, i, j) => sh(face(y, z, i, j, 1), -0.12) }, { edge: false });
      // กันสาดล็อบบี้
      R.box(0.85, bd, L0 - 0.08, 0.9, 0.5, 0.06, { top: '#e6e8ec', L: sh(c, -0.1), R: sh(c, -0.25) });
      // หลังคา
      R.box(0, 0, h, bw, 0.1, 0.14, '#9ea3ad'); R.box(0, 0, h, 0.1, bd, 0.14, '#9ea3ad');
      if (sky) { // ลานจอดเฮลิคอปเตอร์ + เสาอากาศ
        const [hx, hy] = R.p(bw * 0.45, bd * 0.5, h); R.ellipse(hx, hy, 22, 11, '#7d8494'); R.ellipse(hx, hy, 18, 9, '#5b6270');
        R.rect(Math.floor(hx) - 4, Math.floor(hy) - 4, 2, 8, '#ffd23f'); R.rect(Math.floor(hx) + 2, Math.floor(hy) - 4, 2, 8, '#ffd23f'); R.rect(Math.floor(hx) - 2, Math.floor(hy) - 1, 4, 2, '#ffd23f');
        R.box(bw - 0.6, 0.4, h, 0.06, 0.06, 1.4, '#9aa1b2', { edge: false });
        const [ax, ay] = R.p(bw - 0.57, 0.43, h + 1.42); R.set(Math.floor(ax), Math.floor(ay), '#ff4d4d'); R.set(Math.floor(ax) + 1, Math.floor(ay), '#ff4d4d');
      } else {
        R.box(bw * 0.25, bd * 0.3, h, 1.1, 0.9, 0.45, { top: '#d9dde5', L: '#c4c9d2', R: '#aab0bb' });
        R.box(bw * 0.7, bd * 0.55, h, 0.5, 0.5, 0.3, { top: '#e8e8ea', L: '#cfd0d4', R: (x, y, z, i, j) => ((i + j) % 3 ? '#b9bbc0' : '#8e9096') });
      }
    });
  }

  // ---------- 🏛️ ศาลากลาง (ห้องหลัก): เสาโรมัน หน้าจั่ว โดม ธง ----------
  function hallSprite(c, lit) {
    const bw = 4.8, bd = 2.7, h = 2.3, stone = '#f3ede3', trim = '#fffaf2';
    return Wf(`t-hall|${c}|${lit}`, E(-0.3, -0.3, 0, bw + 0.3, bd + 0.9, h + 2.0), (R) => {
      R.box(0, 0, 0, bw, bd, h, {
        top: '#d9d2c6',
        L: (x, y, z, i, j) => {
          if (Math.abs(x - bw / 2) < 0.34 && z < 1.45) return Math.abs(x - bw / 2) > 0.29 || z > 1.4 ? trim : Math.abs(x - bw / 2) < 0.02 ? '#5a3a22' : '#8a5a30';
          return winAt(x, z, [0.75, bw - 0.75], 0.45, 1.75, 0.27, trim, lit, i, j, 3) || ((z * 5) % 1 < 0.08 ? sh(stone, -0.06) : stone);
        },
        R: (x, y, z, i, j) => winAt(y, z, [0.8, 1.9], 0.45, 1.75, 0.27, trim, lit, i, j, 4) || sh((z * 5) % 1 < 0.08 ? sh(stone, -0.06) : stone, -0.12),
      }, { edge: false });
      // บันได 2 ขั้น
      R.box(1.2, bd, 0, bw - 2.4, 0.75, 0.1, { top: '#e6e0d6', L: '#cfc8bc', R: '#b9b2a6' });
      R.box(1.35, bd, 0.1, bw - 2.7, 0.45, 0.1, { top: '#ece6dc', L: '#d6cfc3', R: '#c0b9ad' });
      // เสา + คาน + หน้าจั่ว
      for (const cx of [1.35, 1.85, 2.95, 3.45]) R.box(cx - 0.09, bd + 0.08, 0.2, 0.18, 0.18, 1.82, { top: trim, L: (x, y, z, i) => (i % 3 ? trim : '#e6e0d6'), R: '#d9d2c6' });
      R.box(1.1, bd, 2.02, bw - 2.2, 0.35, 0.24, { top: '#e6e0d6', L: trim, R: '#d9d2c6' });
      R.fillPoly([R.p(1.1, bd + 0.35, 2.26), R.p(bw - 1.1, bd + 0.35, 2.26), R.p(bw / 2, bd + 0.35, 2.85)], mix(c, '#fffaf2', 0.55));
      R.wline([1.1, bd + 0.35, 2.26], [bw / 2, bd + 0.35, 2.85], '#d9d2c6'); R.wline([bw / 2, bd + 0.35, 2.85], [bw - 1.1, bd + 0.35, 2.26], '#d9d2c6');
      { const [kx, ky] = R.p(bw / 2, bd + 0.35, 2.45); R.ellipse(kx, ky, 3.4, 3.4, '#fffaf2'); R.line(kx, ky, kx, ky - 2, '#3d3550'); R.line(kx, ky, kx + 2, ky, '#3d3550'); }
      // โดม + ธง
      R.box(bw / 2 - 0.55, bd / 2 - 0.55, h, 1.1, 1.1, 0.3, { top: '#e6e0d6', L: stone, R: sh(stone, -0.12) });
      const [dx, dy] = R.p(bw / 2, bd / 2, h + 0.3); R.ball(dx, dy - 4, 15, 14, mix(c, '#8fd3c7', 0.4));
      R.line(dx, dy - 18, dx, dy - 34, '#7d8494');
      R.fillPoly([[dx + 1, dy - 34], [dx + 12, dy - 31], [dx + 1, dy - 27]], c);
    });
  }

  // ---------- ของประกอบเมือง ----------
  const cafeTable = (st) => W(`t-table|${st}`, E(-0.35, -0.35, 0, 0.35, 0.35, 1.0), (R) => {
    R.box(-0.04, -0.04, 0, 0.08, 0.08, 0.72, '#3d3a52', { edge: false });
    const [px, py] = R.p(0, 0, 0.74); R.ellipse(px, py, 10, 5, '#d9d2c6'); R.ellipse(px, py - 1, 10, 5, '#fffaf2');
    R.box(-0.14, -0.16, 0.76, 0.28, 0.3, 0.03, '#c9ccd6'); R.box(0.12, -0.16, 0.76, 0.03, 0.3, 0.24, { top: '#b8bbc6', L: '#a7aab6', R: lampCol(st) });
  });
  const lampPost = () => W('t-lamp', E(-0.3, -0.3, 0, 0.3, 0.3, 2.5), (R) => {
    R.box(-0.08, -0.08, 0, 0.16, 0.16, 0.18, '#3d3a52');
    R.box(-0.035, -0.035, 0.18, 0.07, 0.07, 2.0, '#3d3a52', { edge: false });
    R.box(-0.14, -0.14, 2.16, 0.28, 0.28, 0.2, { top: '#3d3a52', L: '#fff3c4', R: '#ffe7a8' });
    R.box(-0.18, -0.18, 2.36, 0.36, 0.36, 0.05, '#3d3a52');
  });
  const benchX = (c) => W(`t-bench|${c}`, E(-0.8, -0.35, 0, 0.8, 0.35, 0.9), (R) => {
    for (const bx of [-0.62, 0.54]) R.box(bx, -0.2, 0, 0.08, 0.4, 0.3, '#3d3a52', { edge: false });
    R.box(-0.72, -0.22, 0.3, 1.44, 0.44, 0.06, { top: (x, y) => (Math.floor(y * 12) % 2 ? c : sh(c, -0.08)), L: sh(c, -0.2), R: sh(c, -0.3) });
    R.box(-0.72, -0.26, 0.36, 1.44, 0.06, 0.4, { top: c, L: (x, y, z) => (Math.floor(z * 14) % 2 ? c : sh(c, -0.1)), R: sh(c, -0.25) });
  });
  const fountain = () => W('t-fountain', E(-1.3, -1.3, 0, 1.3, 1.3, 1.6), (R) => {
    for (let z = 0; z <= 0.36; z += 0.03) { const [px, py] = R.p(0, 0, z); R.ellipse(px, py, 32, 16, z > 0.33 ? '#fffaf2' : (z * 100 | 0) % 9 < 1 ? '#cfc8bc' : '#e6e0d6'); }
    { const [px, py] = R.p(0, 0, 0.36); R.ellipse(px, py, 28, 14, (i, j) => (hash(i >> 1, j, 3) < 0.08 ? '#d6f1fb' : '#7cc4e4')); }
    R.box(-0.1, -0.1, 0.36, 0.2, 0.2, 0.65, '#f3ede3');
    { const [px, py] = R.p(0, 0, 1.0); R.ellipse(px, py, 12, 6, '#f3ede3'); R.ellipse(px, py - 1, 10, 5, '#9fd8ef'); }
    { const [px, py] = R.p(0, 0, 1.0); for (let k = 0; k < 6; k++) R.rect(Math.floor(px) - 1 + (k % 2), Math.floor(py) - 6 - k * 2, 2, 2, k % 2 ? '#ffffff' : '#c8ecfa'); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) R.set(Math.floor(px) + s * (4 + k * 2), Math.floor(py) - 10 + k * k, '#c8ecfa'); }
  });
  const foodTruck = (c) => W(`t-truck|${c}`, E(-0.2, -0.2, 0, 2.6, 1.3, 1.9), (R) => {
    for (const [wx, wy] of [[0.4, 1.05], [1.9, 1.05]]) { const [px, py] = R.p(wx, wy, 0.18); R.ellipse(px, py, 5, 5, '#2d2842'); R.ellipse(px, py, 2, 2, '#d9dde5'); }
    R.box(0, 0, 0.18, 2.4, 1.05, 1.25, {
      top: '#fffaf2',
      L: (x, y, z) => (z < 0.5 ? c : z < 0.56 ? '#fffaf2' : x > 1.75 && z > 0.75 && z < 1.25 ? '#9fcbe4' : '#fff4e8'),
      R: (x, y, z) => (y > 0.15 && y < 0.9 && z > 0.65 && z < 1.2 ? (z > 1.12 ? c : '#3d3550') : z < 0.5 ? sh(c, -0.12) : '#f1e4d3'),
    });
    R.fillPoly([R.p(2.4, 0.1, 1.32), R.p(2.4, 0.95, 1.32), R.p(2.75, 0.95, 1.18), R.p(2.75, 0.1, 1.18)], (i, j) => (Math.floor((i + 400) / 4) % 2 ? c : '#fffaf2'));
    R.box(0.6, 0.2, 1.43, 0.9, 0.6, 0.3, { top: '#ffd23f', L: '#ffb347', R: '#e09a2a' });
  });
  const pullBar = () => W('t-pullbar', E(-0.2, -0.9, 0, 0.2, 0.9, 2.2), (R) => {
    R.box(-0.05, -0.8, 0, 0.1, 0.1, 2.0, '#5b6270', { edge: false }); R.box(-0.05, 0.7, 0, 0.1, 0.1, 2.0, '#5b6270', { edge: false });
    R.box(-0.03, -0.8, 1.95, 0.06, 1.6, 0.06, '#ff8a3d', { edge: false });
    R.box(-0.4, -0.4, 0, 0.8, 0.8, 0.04, { top: '#7fc9a8', L: '#5fae8c', R: '#4f9a7a' });
  });
  const bowls = () => W('t-bowls', E(0, 0, 0, 0.6, 0.5, 0.2), (R) => { const [a, b] = R.p(0.15, 0.25, 0.06); R.ellipse(a, b, 4, 2.2, '#ff8fb0'); R.ellipse(a, b - 1, 2.6, 1.2, '#b0703a'); const [c, d] = R.p(0.45, 0.25, 0.06); R.ellipse(c, d, 4, 2.2, '#7bc6ff'); R.ellipse(c, d - 1, 2.6, 1.2, '#cfeeff'); });

  window.TOWNKIT = {
    townType, townDims, flipped, glass,
    building: (t, r, c, h, lit, seed, flip) => flipped(flip, () => (t === 'house' ? houseSprite(c, lit, seed) : t === 'shop' ? shopSprite(c, lit, seed) : t === 'studio' ? studioSprite2(c, lit, seed) : t === 'hall' ? hallSprite(c, lit) : towerSprite(c, h, lit, seed))),
    cafeTable, lampPost, benchX, fountain, foodTruck, pullBar, bowls,
  };

  // ---------- พื้น: ถนน ทางเท้า สนามหญ้าในแปลง สวนด้านล่าง ----------
  function lotPx(u, v, i, j, L) {
    const e = Math.min(u, v, ZONE_W - u, ZONE_D - v);
    if (e < 0.26) { // ทางเท้า + ขอบฟุตบาท
      if (e < 0.06) return '#b9b2a6';
      return (u * 2.6) % 1 < 0.07 || (v * 2.6) % 1 < 0.07 ? '#d3ccc0' : '#ebe5db';
    }
    const path = Math.abs(u - L.door) < 0.32 && v > L.by1 - 0.05;
    switch (L.t) {
      case 'house': if (path) return (v * 2.4) % 1 < 0.72 && Math.abs(u - L.door) < 0.26 ? (hash(Math.floor(v * 2.4), 2, 5) < 0.5 ? '#e7dcc8' : '#dccfb8') : grassPx(u * 3, v * 3, i, j, 0);
        return grassPx(u * 2 + L.zx, v * 2 + L.zy, i, j, 0);
      case 'hall': if (path) return Math.abs(u - L.door) > 0.27 ? '#e0b44a' : '#c94a4a';
        return (Math.floor(u * 1.6) + Math.floor(v * 1.6)) % 2 ? '#efe6d6' : '#e6dbc7';
      case 'tower': return (u % 1) < 0.04 || (v % 1) < 0.04 ? '#bfc3ca' : hash(Math.floor(u), Math.floor(v), 7) < 0.5 ? '#dfe2e7' : '#d5d9df';
      case 'ghost': return grassPx(u * 2 + L.zx, v * 2 + L.zy, i, j, 0);
      default: return (u * 2) % 1 < 0.05 || (v * 2) % 1 < 0.05 ? '#d9c6ad' : (Math.floor(u * 2) + Math.floor(v * 2)) % 2 ? '#f1e4d3' : '#e8d6c0';
    }
  }
  function floorPx(x, y, i, j, ctx) {
    const { TX1, TY1, lots, park } = ctx, RX0 = X0 - AIS, RY0 = Y0 - AIS;
    if (x >= RX0 && x <= TX1 && y >= RY0 && y <= TY1) {
      for (const L of lots) if (x >= L.zx && x <= L.zx + ZONE_W && y >= L.zy && y <= L.zy + ZONE_D) return lotPx(x - L.zx, y - L.zy, i, j, L);
      const hx = (x - RX0) % (ZONE_W + AIS), hy = (y - RY0) % (ZONE_D + AIS), onV = hx < AIS, onH = hy < AIS;
      if (!onV && !onH) { // แปลงว่าง (ยังไม่มีห้อง) = สนามหญ้าเล็กๆ มีทางเท้ารอบ
        const u = hx - AIS, v = hy - AIS, e = Math.min(u, v, ZONE_W - u, ZONE_D - v);
        if (e < 0.26) return e < 0.06 ? '#b9b2a6' : (u * 2.6) % 1 < 0.07 || (v * 2.6) % 1 < 0.07 ? '#d3ccc0' : '#ebe5db';
        return grassPx(x, y, i, j, 0);
      }
      if (onV && onH) { // ทางม้าลายรอบสี่แยก
        if ((hy < 0.3 || hy > AIS - 0.3) && (x * 3.2) % 1 < 0.5) return '#f4f1ea';
        if ((hx < 0.3 || hx > AIS - 0.3) && (y * 3.2) % 1 < 0.5) return '#f4f1ea';
      } else if (onV && Math.abs(hx - AIS / 2) < 0.04 && (y * 1.4) % 1 < 0.55) return '#f3e3a0';
      else if (onH && Math.abs(hy - AIS / 2) < 0.05 && (x * 1.4) % 1 < 0.55) return '#f3e3a0';
      return hash(i >> 1, j >> 1, 12) < 0.05 ? '#5b6170' : '#4d5260';
    }
    if (y > TY1 && y < TY1 + park.d && x >= RX0 && x <= TX1) {
      const d = Math.hypot(x - park.fx, (y - park.fy) * 1.0);
      if (d < 2.2) { const ring = Math.floor(d * 2.6); return d > 2.12 ? '#cfc8bc' : ring % 2 ? '#efe6d6' : '#e2d6c2'; }
      if (y < TY1 + 0.55) return (x * 2.2) % 1 < 0.06 ? '#d3ccc0' : '#ebe5db'; // ทางเดินริมสวน
      return grassPx(x, y, i, j, 0);
    }
    return grassPx(x, y, i, j, 0);
  }
  function floorSprite2(ctx) {
    const { IX0, IY0, IX1, IY1 } = ctx, CL = 1.7;
    return sprite('town|floor|' + ctx.key, () => {
      const R = Raster.world([[IX0, IY0, 0], [IX1, IY0, 0], [IX0, IY1, 0], [IX1, IY1, 0], [IX1, IY1, -CL], [IX0, IY1, -CL], [IX1, IY0, -CL]], 2);
      const soil = (x, y, z, i, j) => {
        if (z > -0.14) return z > -0.06 ? '#4c8d40' : '#3d7a3c';
        const n = noise((x + y) * 1.4, z * 3, 9);
        return hash(i >> 2, j >> 1, 4) < 0.05 ? '#8d8577' : n < 0.35 ? '#a4785a' : n < 0.7 ? '#b58a68' : '#c49a76';
      };
      R.face([[IX1, IY0, -CL], [IX1, IY1, -CL], [IX1, IY1, 0], [IX1, IY0, 0]], 'R', (x, y, z, i, j) => sh(soil(x, y, z, i, j), -0.12));
      R.face([[IX0, IY1, -CL], [IX1, IY1, -CL], [IX1, IY1, 0], [IX0, IY1, 0]], 'L', soil);
      R.face([[IX0, IY0, 0], [IX1, IY0, 0], [IX1, IY1, 0], [IX0, IY1, 0]], 'top', (x, y, z, i, j) => {
        const edge = Math.min(x - IX0, y - IY0, IX1 - x, IY1 - y);
        if (edge < 0.6 && noise(x * 2, y * 2, 3) * 0.6 > edge) return null;
        return floorPx(x, y, i, j, ctx);
      });
      // ดอกไม้บนสนามหญ้า (นอกถนน/แปลง)
      for (let k = 0; k < 220; k++) {
        const x = IX0 + 0.6 + hash(k, 1, 33) * (IX1 - IX0 - 1.2), y = IY0 + 0.6 + hash(k, 2, 33) * (IY1 - IY0 - 1.2);
        if (x > X0 - AIS - 0.3 && x < ctx.TX1 + 0.3 && y > Y0 - AIS - 0.3 && y < ctx.TY1 + 0.6) continue;
        if (Math.hypot(x - ctx.park.fx, y - ctx.park.fy) < 2.6) continue;
        const [px, py] = R.p(x, y, 0), i = Math.floor(px), j = Math.floor(py), c = ['#ffffff', '#ffd23f', '#ff8fb0', '#b9a8ff', '#ff6b6b'][k % 5];
        R.px([[i, j - 1], [i - 1, j], [i + 1, j], [i, j + 1]], c); R.set(i, j, '#ffe07a');
      }
      return R;
    });
  }

  // ---------- วาดทั้งเมือง (คืนค่าเป็น SVG ให้ finishRender ใน office.js) ----------
  window.townSVG = function townSVG() {
    const n = state.rooms.length + 1;
    const cols = Math.max(2, Math.ceil(Math.sqrt(n))), rows = Math.ceil(n / cols);
    const TX1 = X0 + cols * (ZONE_W + AIS), TY1 = Y0 + rows * (ZONE_D + AIS);
    const FW = TX1 - 0.5, FD = TY1 - 0.5, parkD = 4.2;
    const IX0 = X0 - AIS - 3.2, IY0 = Y0 - AIS - 3.2, IX1 = TX1 + 2.8, IY1 = TY1 + parkD + 1.4;
    Object.assign(layout, { cols, rows, FW, FD, zones: {} });
    const rooms = orderedRooms();
    rooms.forEach((r, i) => { layout.zones[r.id] = zoneOf(i, cols); });
    const ph = dayPhase(), night = ph.k === 'night' || ph.k === 'dusk';
    const lots = rooms.map((r) => { const z = layout.zones[r.id], t = townType(r), d = townDims(r, t); return { zx: z.zx, zy: z.zy, t, by1: 0.45 + d.bd, door: 0.55 + (t === 'house' ? 0.75 : t === 'tower' ? 1.3 : t === 'shop' ? 0.8 : d.bw / 2) }; });
    const gz = zoneOf(state.rooms.length, cols); lots.push({ zx: gz.zx, zy: gz.zy, t: 'ghost', by1: 0, door: 0 });
    const park = { fx: (X0 - AIS + TX1) / 2, fy: TY1 + 2.3, d: parkD };
    const key = `${cols}|${rows}|` + lots.map((l) => l.t[0] + l.door.toFixed(1)).join(',');
    const floor = floorSprite2({ IX0, IY0, IX1, IY1, TX1, TY1, lots, park, key });
    track(P(IX0, IY0, 0)); track(P(IX1, IY0, 0)); track(P(IX0, IY1, 0)); track(P(IX1, IY1, 0));
    let svg = `<defs><radialGradient id="lampG"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".55"/><stop offset=".6" stop-color="#ffd27a" stop-opacity=".14"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>`;
    svg += put(floor, 0, 0);
    const objs = [], lamps = [];
    let flat = '';
    // ---- อาคารของแต่ละห้อง ----
    rooms.forEach((r, idx) => {
      const z = layout.zones[r.id], { zx, zy } = z, pal = roomPal(r), st = roomStatus(r.id), sel = state.sel === r.id;
      const t = townType(r), d = townDims(r, t), lit = night || st.s === 'working';
      const room = `data-room="${esc(r.id)}"`, bx = zx + 0.55, by = zy + 0.45, seed = idx * 7 + 3;
      const corners = [[zx + 0.2, zy + 0.2, 0.02], [zx + ZONE_W - 0.2, zy + 0.2, 0.02], [zx + ZONE_W - 0.2, zy + ZONE_D - 0.2, 0.02], [zx + 0.2, zy + ZONE_D - 0.2, 0.02]];
      flat += `<g class="room st-${st.s} ${sel ? 'sel' : ''}" ${room}><polygon class="hit" points="${pts(corners)}" fill="#fff" fill-opacity="0"/><polygon class="outline" points="${pts(corners)}" fill="none"/></g>`;
      const spr = t === 'house' ? houseSprite(pal.c, lit, seed) : t === 'shop' ? shopSprite(pal.c, lit, seed) : t === 'studio' ? studioSprite2(pal.c, lit, seed) : t === 'hall' ? hallSprite(pal.c, lit) : towerSprite(pal.c, d.h, lit, seed);
      let bsvg = put(spr, bx, by);
      // ชื่อร้านบนป้าย/ผนัง
      if (t === 'shop' || t === 'studio') {
        const nm = esc(short(t === 'studio' ? '🎬 STUDIO' : r.name.toUpperCase(), 14)), [tx, ty] = P(bx + 0.45, by + d.bd + 0.005, 1.56);
        bsvg += `<text class="wtxt" transform="matrix(0.894 0.447 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="7" font-weight="700" fill="${t === 'studio' ? '#ff9ad0' : (seed % 3 === 1 ? '#fffaf2' : '#fff3c4')}">${nm}</text>`;
      }
      if (t === 'tower') {
        const nm = esc(short(r.name.toUpperCase(), 16)), [tx, ty] = P(bx + 0.25, by + d.bd + 0.005, d.h - 0.06);
        bsvg += `<text class="wtxt" transform="matrix(0.894 0.447 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="6.5" font-weight="700" fill="#ffffff">${nm}</text>`;
      }
      const door = bx + (t === 'house' ? 0.75 : t === 'tower' ? 1.3 : t === 'shop' ? 0.8 : d.bw / 2);
      if (st.s === 'working') { const [lx, ly] = P(door, by + d.bd + 0.05, 0.6); bsvg += `<circle class="screen" cx="${Math.round(lx)}" cy="${Math.round(ly)}" r="9" fill="${lampCol(st.s)}" opacity=".35"/>`; }
      if (r.recent) { const [nx, ny] = P(door, by + d.bd + 0.1, Math.min(d.h, 2.2) + 0.45); bsvg += `<g class="bob"><rect x="${Math.round(nx) - 7}" y="${Math.round(ny) - 6}" width="14" height="11" fill="#33c27f" stroke="#1d6b45"/><text x="${Math.round(nx)}" y="${Math.round(ny) + 3}" font-size="8" font-weight="700" fill="#fff" text-anchor="middle">${r.recent}</text></g>`; }
      objs.push([bx + d.bw + by + d.bd - 1.0, bsvg, room]);
      // ที่นั่งหน้าอาคาร (ทำงานแบบนั่งคาเฟ่ริมทาง) + โคมไฟถนน + ต้นไม้
      const sx = zx + 4.55, sy = zy + 4.15;
      objs.push([sx + sy - 0.25, put(chairSprite(sh(pal.c, -0.1)), sx, sy), room]);
      objs.push([sx + 0.55 + sy, put(cafeTable(st.s), sx + 0.6, sy), room]);
      objs.push([zx + 0.35 + zy + 4.7, put(lampPost(), zx + 0.35, zy + 4.7)]); lamps.push({ x: zx + 0.35, y: zy + 4.7 });
      if (t === 'house') objs.push([zx + 5.3 + zy + 1.4, put(treeSprite(idx % 2 ? 'oak' : 'birch', seed), zx + 5.3, zy + 1.4)]);
      else if (t !== 'tower') objs.push([zx + 5.4 + zy + 2.2, put(treeSprite('bush', seed), zx + 5.4, zy + 2.2)]);
      else { objs.push([zx + 5.1 + zy + 1.0, put(plantSprite(idx % 4, 1.2), zx + 5.1, zy + 1.0)]); objs.push([zx + 5.1 + zy + 2.6, put(plantSprite((idx + 1) % 4, 1.2), zx + 5.1, zy + 2.6)]); }
      // ป้ายชื่อเหนืออาคาร
      z.signAt = P(bx + d.bw / 2, by + d.bd / 2, Math.min(d.h, 7) + (t === 'house' ? 1.6 : t === 'hall' ? 2.2 : 0.9));
      r._sign = roomSign(r, pal, st, sel, ...z.signAt);
      // จุดที่ตัวละคร/แมวไปได้ (ทุกจุดเดินลงถนนด้านล่างแปลงได้ตรงๆ)
      const down = aisleY(z.row + 1), fy = by + d.bd + 0.55;
      z.spots = {
        seat: { key: 'seat', x: sx, y: sy, z: 0.3, mode: 'sit', say: ['⌨️ ทำงานริมทาง', '☕ ทำงานไปจิบกาแฟไป', '📊 เช็คตัวเลข'], access: [{ x: sx, y: down }] },
        front: { key: 'front', x: door, y: fy, z: 0, mode: 'stand', say: ['🙂 สวัสดีเพื่อนบ้าน', '🏠 ยินดีต้อนรับนะ'], access: [{ x: door, y: down }] },
        front2: { key: 'front', x: door + 1.2, y: fy + 0.25, z: 0, mode: 'stand', say: ['🙂 แวะมาทักทาย'], access: [{ x: door + 1.2, y: down }] },
      };
      z.catSpots = [{ x: door - 0.5, y: fy - 0.1, z: 0, pose: 'sleep', access: [{ x: door - 0.5, y: down }] }];
    });
    flat += ghostZone(gz);
    // ---- สวนสาธารณะด้านล่าง ----
    const spots = [], catSpots = [], py0 = TY1, ay = aisleY(rows), acc = (x) => [{ x, y: ay }];
    const W0 = X0 - AIS, span = TX1 - W0, at = (f) => W0 + span * f;
    objs.push([park.fx + park.fy, put(fountain(), park.fx, park.fy)]);
    spots.push({ key: 'yard', x: park.fx - 0.7, y: py0 + 0.45, z: 0, mode: 'stand', say: ['⛲ ฟังเสียงน้ำพุ', '🪙 โยนเหรียญขอพร'], access: acc(park.fx - 0.7) });
    spots.push({ key: 'yard', x: park.fx + 1.5, y: py0 + 0.55, z: 0, mode: 'stand', say: ['📸 ถ่ายรูปน้ำพุ', '🌤️ อากาศดีจัง'], access: acc(park.fx + 1.5) });
    catSpots.push({ x: park.fx + 1.0, y: park.fy + 0.9, z: 0.36, pose: 'sit', access: acc(park.fx + 1.0) });
    for (const [f, c] of [[0.3, '#c99059'], [0.68, '#8fb9e0']]) {
      const x = at(f), y = py0 + 1.6;
      objs.push([x + y, put(benchX(c), x, y)]);
      spots.push({ key: 'yard', x: x - 0.35, y: y + 0.05, z: 0.34, mode: 'relax', say: ['🌳 นั่งพักในสวน', '📱 เลื่อนฟีดแป๊บ', '🐦 ให้อาหารนก'], access: acc(x - 0.35) });
      spots.push({ key: 'yard', x: x + 0.35, y: y + 0.05, z: 0.34, mode: 'relax', say: ['🍦 กินไอติม', '💬 นั่งคุยเล่น'], access: acc(x + 0.35) });
      catSpots.push({ x: x + 0.75, y: y + 0.6, z: 0, pose: 'sleep', access: acc(x + 0.75) });
    }
    { const tx = at(0.8), ty = py0 + 1.1; objs.push([tx + 2.4 + ty + 1.0, put(foodTruck('#ff8fb0'), tx, ty)]);
      spots.push({ key: 'pantry', x: tx + 2.95, y: ty + 0.5, z: 0, mode: 'stand', say: ['🌮 สั่งทาโก้ 2 ชิ้น', '🧋 ชานมไข่มุกหวานน้อย'], access: acc(tx + 2.95) });
      spots.push({ key: 'pantry', x: tx + 2.95, y: ty + 1.3, z: 0, mode: 'stand', say: ['🍜 ต่อคิวรถขายอาหาร', '🥤 ขอน้ำแข็งเยอะๆ'], access: acc(tx + 2.95) });
      objs.push([tx + 2.9 + ty + 2.0, put(bowls(), tx + 2.9, ty + 2.0)]);
      catSpots.push({ x: tx + 3.2, y: ty + 2.25, z: 0, pose: 'sit', eat: 1, access: acc(tx + 3.2) }); }
    { const gx = at(0.1), gy = py0 + 1.8; objs.push([gx + gy, put(pullBar(), gx, gy)]);
      spots.push({ key: 'gym', x: gx + 0.35, y: gy, z: 0, mode: 'exercise', say: ['💪 โหนบาร์ 10 ครั้ง', '🏃 วอร์มอัพก่อนวิ่ง'], access: acc(gx + 0.35) });
      spots.push({ key: 'gym', x: gx + 1.2, y: gy + 0.4, z: 0, mode: 'exercise', say: ['🧘 ยืดเส้นยืดสาย', '🤸 สควอทสักเซ็ต'], access: acc(gx + 1.2) }); }
    for (const f of [0.02, 0.98]) { const x = at(f), y = py0 + 0.35; objs.push([x + y, put(lampPost(), x, y)]); lamps.push({ x, y }); }
    // ---- ต้นไม้รอบเมือง ----
    const kinds = ['oak', 'pine', 'birch', 'oak', 'bush', 'pine'];
    let k = 0;
    const tree = (x, y) => { const kd = kinds[k % kinds.length]; objs.push([x + y, put(treeSprite(kd, 300 + k), x, y)]); k++; };
    for (let x = IX0 + 1.2; x < IX1 - 0.8; x += 2.1 + hash(k, 3, 51) * 0.8) tree(x, IY0 + 1.0 + hash(k, 4, 51) * 1.3);
    for (let y = IY0 + 3.2; y < IY1 - 0.8; y += 2.2 + hash(k, 5, 51) * 0.8) tree(IX0 + 1.0 + hash(k, 6, 51) * 1.2, y);
    for (let y = Y0; y < TY1 + parkD - 0.6; y += 3.0 + hash(k, 7, 51)) { objs.push([TX1 + 1.4 + y, put(treeSprite('bush', 400 + k), TX1 + 1.4, y)]); k++; }
    for (let x = W0 + 0.8; x < TX1; x += 2.6 + hash(k, 8, 51)) { const y = TY1 + parkD - 0.2; if (Math.abs(x - park.fx) < 3) continue; tree(x, y); }
    svg += flat;
    for (const o of objs) obj(o[0], o[1], o[2] || '');
    layout.spots = spots; layout.catSpots = [...catSpots, ...Object.values(layout.zones).flatMap((z) => z.catSpots || [])];
    layout.wander = [];
    for (let kk = 0; kk <= rows; kk++) for (let j = 0; j <= cols; j++) layout.wander.push({ x: aisleX(j), y: aisleY(kk) });
    layout.yard = { fire: { x: park.fx, y: park.fy }, pond: { x: park.fx, y: park.fy, rx: 1.2, ry: 1.2 } };
    OBJS.sort((a, b) => a.d - b.d);
    svg += `<g id="objs">${OBJS.map((o) => o.svg).join('')}</g>`;
    // ---- แสงตามเวลา + ไฟถนนตอนกลางคืน ----
    if (ph.a) { const [ax, ay2] = P(IX0, IY0), [bx2] = P(IX1, IY0), [, by2] = P(IX1, IY1), [cx2] = P(IX0, IY1); svg += `<rect class="tint" x="${cx2 - 60}" y="${ay2 - 320}" width="${bx2 - cx2 + 120}" height="${by2 - ay2 + 420}" fill="${ph.tint}" opacity="${ph.a}" pointer-events="none"/>`; }
    if (night) for (const l of lamps) { const [lx, ly] = P(l.x, l.y, 0); svg += `<ellipse class="lampglow" cx="${Math.round(lx)}" cy="${Math.round(ly)}" rx="40" ry="20" fill="url(#lampG)" pointer-events="none"/>`; }
    svg += state.rooms.map((r) => r._sign || '').join('');
    svg += '<g id="bubbles" style="pointer-events:none"></g>';
    layout.sig = 'town|' + cols + '|' + rooms.map((r) => r.id).join('|');
    return svg;
  };
})();
