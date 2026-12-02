// ===== 🌸 ฉากเมืองธรรมชาติ — เมืองแบบไม่เป็นบล็อก: ถนนโค้ง แม่น้ำ+สะพานไม้ ทะเลสาบ+ท่าเรือ สวนซากุระ ลานน้ำพุ =====
// อาคารของแต่ละห้องวางกระจายตามแนวถนนโค้ง (ประเภทอาคารตามจำนวนไฟล์ เหมือนฉาก 🏘️ — ใช้สไปรต์จาก town.js ผ่าน TOWNKIT)
// ตัวละครเดินตาม "กราฟทางเดิน" (ถนน + ทางเดินในสวน) แทนตารางทางเดิน → life.js เรียก layout.route ที่ตั้งไว้ที่นี่
// ผังเมืองคำนวณครั้งเดียวต่อจำนวนห้อง (ขยายเกาะเองถ้าแปลงไม่พอ) แล้วจับคู่ห้องกับแปลงทุกครั้งที่วาด
(function () {
  const CELL = 0.25, RW = 0.8, SW = 0.32, RIVW = 1.15;
  // ถนนวงแหวนหลัก + ถนนแยก (ปลายที่ snap จะเชื่อมเข้าถนนที่วาดไปแล้ว = สี่แยก/สามแยก)
  const ROADC = [[0.16, 0.24], [0.38, 0.11], [0.6, 0.15], [0.8, 0.25], [0.89, 0.47], [0.8, 0.69], [0.58, 0.8], [0.36, 0.81], [0.16, 0.69], [0.09, 0.45]];
  const SIDE = [
    { c: [[0.5, 0.12], [0.53, 0.28], [0.505, 0.48], [0.535, 0.65], [0.52, 0.81]], a: 1, b: 1 }, // ถนนใหญ่กลางเมือง
    { c: [[0.12, 0.34], [0.2, 0.33], [0.34, 0.275], [0.525, 0.29]], a: 1, b: 1 },               // ซอยเหนือศาลากลาง
    { c: [[0.51, 0.47], [0.64, 0.44], [0.77, 0.48], [0.89, 0.47]], a: 1, b: 1 },                // ถนนตะวันออก ข้ามแม่น้ำ
    { c: [[0.16, 0.69], [0.1, 0.81], [0.22, 0.93], [0.4, 0.93], [0.5, 0.81]], a: 1, b: 1 },     // ซอยบ้านพักด้านนอก
    { c: [[0.76, 0.22], [0.82, 0.12], [0.93, 0.09]], a: 1, b: 0 },                              // ซอยตันไปแคมป์ในป่า
  ];
  const YD = 1.15; // ความลึกสวนหน้า/หลังอาคาร (มีทั้งสองด้าน → หมุนมุมมองได้)
  const FILL = ['#f4a3c8', '#8fd3c7', '#ffd08a', '#a9c4f5', '#c9b6ff', '#f2a48c', '#b5d99c'];
  const RIVC = [[0.7, -0.08], [0.66, 0.12], [0.73, 0.33], [0.66, 0.52], [0.73, 0.7], [0.84, 0.87]];
  const CHERRY = ['#c95f86', '#e486a7', '#f6b3cb', '#ffdbe7'];
  const KIT = () => window.TOWNKIT;

  // ---------- เรขาคณิต ----------
  function spline(ctrl, closed, per) {
    const out = [], n = ctrl.length, segs = closed ? n : n - 1, at = (i) => ctrl[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < segs; i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t, c = (a, b, c2, d) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
        out.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) });
      }
    }
    if (!closed) out.push({ ...ctrl[n - 1] });
    return out;
  }
  function resample(poly, step, closed) {
    const out = [{ x: poly[0].x, y: poly[0].y }];
    let need = step;
    const segs = closed ? poly.length : poly.length - 1;
    for (let i = 0; i < segs; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b.x - a.x, b.y - a.y);
      let t0 = 0;
      while (L - t0 >= need) { t0 += need; const f = t0 / L; out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }); need = step; }
      need -= L - t0;
    }
    if (closed && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) < step * 0.5) out.pop();
    return out;
  }
  const mkLine = (pts, closed) => {
    const segs = closed ? pts.length : pts.length - 1, s = [0];
    for (let k = 0; k < segs; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; s.push(s[k] + Math.hypot(b.x - a.x, b.y - a.y)); }
    return { pts, closed, segs, s, len: s[segs] };
  };
  function segD(L, k, x, y) {
    const a = L.pts[k], b = L.pts[(k + 1) % L.pts.length], vx = b.x - a.x, vy = b.y - a.y, ll = vx * vx + vy * vy || 1;
    let t = ((x - a.x) * vx + (y - a.y) * vy) / ll; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a.x + vx * t, py = a.y + vy * t;
    return { d: Math.hypot(x - px, y - py), k, arc: L.s[k] + t * Math.sqrt(ll), px, py };
  }
  function nearSeg(L, x, y) { // วนเร็วแบบไม่สร้างออบเจกต์ แล้วค่อยคำนวณผลเต็มของเส้นที่ใกล้สุด
    const P0 = L.pts, n = P0.length;
    let bk = 0, bd = Infinity;
    for (let k = 0; k < L.segs; k++) {
      const a = P0[k], b = P0[(k + 1) % n], vx = b.x - a.x, vy = b.y - a.y, ll = vx * vx + vy * vy || 1;
      let t = ((x - a.x) * vx + (y - a.y) * vy) / ll; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - a.x - vx * t, dy = y - a.y - vy * t, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; bk = k; }
    }
    return segD(L, bk, x, y);
  }
  function nearLocal(L, k0, x, y) {
    let b = segD(L, k0, x, y);
    for (const dk of [-2, -1, 1, 2]) { let k = k0 + dk; if (L.closed) k = (k + L.segs) % L.segs; else if (k < 0 || k >= L.segs) continue; const r = segD(L, k, x, y); if (r.d < b.d) b = r; }
    return b;
  }
  const lakeE = (L, x, y) => { // ra = มุมที่หมุนมุมมองไปแล้ว
    const dx = (x - L.x) / L.rx, dy = (y - L.y) / L.ry; return Math.hypot(dx, dy) * (1 + 0.05 * Math.sin((Math.atan2(dy, dx) - (L.ra || 0)) * 5 + 1)); };

  // ---------- ผังเมือง (คำนวณครั้งเดียวต่อจำนวนแปลงที่ต้องการ) ----------
  let MAP = null;
  function getMap(need) {
    if (MAP && MAP.need === need) return MAP;
    for (let s = Math.max(1, Math.sqrt(need / 42)); s < 3.5; s *= 1.08) { const m = tryMap(s, need); if (m) { m.need = need; return (MAP = m); } }
    return (MAP = Object.assign(tryMap(3.5, need, true), { need })); // ห้องเยอะเกิน → ใช้เกาะใหญ่สุดแล้ววางเท่าที่วางได้
  }
  function tryMap(s, need, force) {
    const MW = 58 * s, MH = 48 * s, F = ([a, b]) => ({ x: a * MW, y: b * MH });
    const road = mkLine(resample(spline(ROADC.map(F), true, 14), 0.5, true), true);
    const roads = [road], nearRoad = (x, y) => { let b = null; roads.forEach((L, ri) => { const v = nearSeg(L, x, y); if (!b || v.d < b.d) { b = v; b.ri = ri; } }); return b; };
    for (const S of SIDE) {
      const c = S.c.map(F), snap = (p) => { const v = nearRoad(p.x, p.y); return { x: v.px, y: v.py }; };
      if (S.a) c[0] = snap(c[0]);
      if (S.b) c[c.length - 1] = snap(c[c.length - 1]);
      const pts = resample(spline(c, false, 14), 0.5, false), e = c[c.length - 1], q = pts[pts.length - 1];
      if (Math.hypot(e.x - q.x, e.y - q.y) > 0.05) pts.push({ ...e });
      const L = mkLine(pts, false); L.snapA = S.a; L.snapB = S.b; roads.push(L);
    }
    const river = mkLine(resample(spline(RIVC.map(F), false, 14), 0.5, false), false);
    const lake = { x: 0.85 * MW, y: 0.93 * MH, rx: 5.6 * Math.sqrt(s), ry: 3.8 * Math.sqrt(s) };
    const plaza = { ...F([0.38, 0.475]), r: 3.6 }, park = { ...F([0.26, 0.61]), r: 4.6 };
    // มุมธรรมชาติ: เนินชมวิว · สวนดอกไม้ · แคมป์ในป่า
    const hill = { ...F([0.075, 0.12]), r: 3.1 }, garden = { ...F([0.645, 0.925]), r: 2.9 }, camp = { ...F([0.93, 0.225]), r: 2.6 };
    const nature = [hill, garden, camp];
    const IX0 = -2.5, IY0 = -2.5, IX1 = IX0 + Math.ceil((MW + 5) / CELL) * CELL, IY1 = IY0 + Math.ceil((Math.max(MH, lake.y + lake.ry) + 4.7) / CELL) * CELL;
    const GX0 = IX0, GY0 = IY0, GW = Math.round((IX1 - IX0) / CELL), GH = Math.round((IY1 - IY0) / CELL), N = GW * GH;
    const ri = new Uint8Array(N), rs = new Int16Array(N), rd = new Float32Array(N), vs = new Int16Array(N), vd = new Float32Array(N), occ = new Uint8Array(N), lotG = new Int16Array(N).fill(-1), petal = new Uint8Array(N);
    const cx = (i) => GX0 + (i + 0.5) * CELL, cy = (j) => GY0 + (j + 0.5) * CELL;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const x = cx(i), y = cy(j), k = j * GW + i, a = nearRoad(x, y), b = nearSeg(river, x, y);
      ri[k] = a.ri; rs[k] = a.k; rd[k] = a.d; vs[k] = b.k; vd[k] = b.d;
    }
    const hall = { x0: plaza.x - 2.4, y1: plaza.y - plaza.r + 0.45 }; hall.y0 = hall.y1 - 2.7; hall.x1 = hall.x0 + 4.8;
    const blocked = (x, y) => {
      if (x < 0.6 || y < 0.6 || x > MW - 0.6 || y > IY1 - 1.2) return true;
      const i = Math.floor((x - GX0) / CELL), j = Math.floor((y - GY0) / CELL), k = j * GW + i;
      if (i < 0 || j < 0 || i >= GW || j >= GH) return true;
      if (rd[k] < RW + SW + 0.2 || vd[k] < RIVW + 0.7 || occ[k]) return true;
      if (lakeE(lake, x, y) < 1 + 1.6 / lake.rx) return true;
      if (Math.hypot(x - plaza.x, y - plaza.y) < plaza.r + 0.5 || Math.hypot(x - park.x, y - park.y) < park.r + 0.4) return true;
      for (const n of nature) if (Math.hypot(x - n.x, y - n.y) < n.r + 0.4) return true;
      return x > hall.x0 - 0.6 && x < hall.x1 + 0.6 && y > hall.y0 - 1.7 && y < hall.y1 + 0.4;
    };
    const paint = (pts, w, code) => { for (let q = 0; q + 1 < pts.length; q++) { const a = pts[q], b = pts[q + 1], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(L / (CELL * 0.5)); for (let t = 0; t <= n; t++) { const x = a.x + (b.x - a.x) * t / n, y = a.y + (b.y - a.y) * t / n; for (let dj = -w; dj <= w; dj += CELL) for (let di = -w; di <= w; di += CELL) { if (di * di + dj * dj > w * w) continue; const i = Math.floor((x + di - GX0) / CELL), j = Math.floor((y + dj - GY0) / CELL); if (i >= 0 && j >= 0 && i < GW && j < GH && rd[j * GW + i] > RW + SW) occ[j * GW + i] = Math.max(occ[j * GW + i], code); } } } };

    // ---- กราฟทางเดิน ----
    const nodes = [], adj = [];
    const addNode = (p) => { nodes.push({ x: p.x, y: p.y }); adj.push([]); return nodes.length - 1; };
    const link = (a, b) => { if (a === b || adj[a].includes(b)) return; adj[a].push(b); adj[b].push(a); };
    const nearest = (p, skipFrom = Infinity) => { let b = -1, bd = Infinity; for (let i = 0; i < nodes.length && i < skipFrom; i++) { const d = (nodes[i].x - p.x) ** 2 + (nodes[i].y - p.y) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
    const roadIdx = road.pts.filter((_, k) => k % 2 === 0).map(addNode);
    roadIdx.forEach((n, k) => link(n, roadIdx[(k + 1) % roadIdx.length]));
    roads.slice(1).forEach((L) => {
      const base = nodes.length, P0 = L.pts, ids = P0.filter((_, k) => k % 2 === 0 || k === P0.length - 1).map(addNode);
      ids.forEach((n, k) => { if (k + 1 < ids.length) link(n, ids[k + 1]); });
      if (L.snapA) link(ids[0], nearest(P0[0], base));
      if (L.snapB) link(ids[ids.length - 1], nearest(P0[P0.length - 1], base));
    });
    const addPath = (pts, closed, connect) => {
      const base = nodes.length, ids = pts.map(addNode);
      ids.forEach((n, k) => { if (k + 1 < ids.length) link(n, ids[k + 1]); });
      if (closed) link(ids[ids.length - 1], ids[0]);
      if (connect) for (const [id, p] of [[ids[0], pts[0]], [ids[ids.length - 1], pts[pts.length - 1]]]) { const n = nearest(p, base); link(id, n); paint([p, { x: nodes[n].x, y: nodes[n].y }], 0.42, 3); }
      paint(closed ? [...pts, pts[0]] : pts, 0.42, 3);
      return ids;
    };
    const ring = (c, r, n) => Array.from({ length: n }, (_, k) => ({ x: c.x + Math.cos((k / n) * Math.PI * 2) * r, y: c.y + Math.sin((k / n) * Math.PI * 2) * r }));
    const spoke = (from, toward, startR) => { const near = nearRoad(from.x, from.y), dx = near.px - from.x, dy = near.py - from.y, L = Math.hypot(dx, dy); return resample([{ x: from.x + dx / L * startR, y: from.y + dy / L * startR }, { x: near.px - dx / L * (RW + 0.1), y: near.py - dy / L * (RW + 0.1) }], 0.8, false); };
    const plazaRing = addPath(ring(plaza, plaza.r - 0.7, 14), true, false);
    addPath(spoke(plaza, null, plaza.r - 0.7), false, true);
    const parkRing = addPath(ring(park, 2.7, 16), true, false);
    addPath(spoke(park, null, 2.7), false, true);
    { const a = { x: plaza.x + (park.x - plaza.x) / Math.hypot(park.x - plaza.x, park.y - plaza.y) * (plaza.r - 0.7), y: plaza.y + (park.y - plaza.y) / Math.hypot(park.x - plaza.x, park.y - plaza.y) * (plaza.r - 0.7) };
      const b = { x: park.x + (plaza.x - park.x) / Math.hypot(park.x - plaza.x, park.y - plaza.y) * 2.7, y: park.y + (plaza.y - park.y) / Math.hypot(park.x - plaza.x, park.y - plaza.y) * 2.7 };
      addPath(resample([a, b], 0.8, false), false, true); }
    addPath(spoke(hill, null, 0.3), false, true);
    addPath(spoke(camp, null, 1.1), false, true);
    addPath(ring(garden, 1.75, 12), true, false);
    addPath(spoke(garden, null, 1.75), false, true);
    // ทางเดินเลียบแม่น้ำไปน้ำตก
    const falls = { x: nearSeg(river, river.pts[0].x, 0).px, y: IY0 + 0.2 };
    { const v = nearSeg(river, falls.x, 0.9); falls.x = v.px; falls.view = { x: falls.x - RIVW - 1.1, y: 0.9 };
      const n = nearRoad(falls.view.x, falls.view.y); addPath(resample([falls.view, { x: n.px, y: n.py }], 0.8, false), false, true); }
    // ทางเดินริมทะเลสาบ + ท่าเรือ
    const prom = [];
    for (let a = 0.62 * Math.PI; a <= 1.78 * Math.PI; a += 0.07) { const e = 1 + 1.15 / lake.rx; const p = { x: lake.x + Math.cos(a) * lake.rx * e, y: lake.y + Math.sin(a) * lake.ry * e }; if (p.y < IY1 - 1.0 && p.x < MW + 1.5 && p.x > 0.5) prom.push(p); }
    const promIds = prom.length > 2 ? addPath(resample(prom, 0.8, false), false, true) : [];
    const pa = 1.08 * Math.PI, pierA = { x: lake.x + Math.cos(pa) * lake.rx * (1 + 1.15 / lake.rx), y: lake.y + Math.sin(pa) * lake.ry * (1 + 1.15 / lake.rx) };
    const pierB = { x: pierA.x + (lake.x - pierA.x) * 0.45, y: pierA.y + (lake.y - pierA.y) * 0.45 };
    const pierPts = resample([pierA, pierB], 0.6, false);
    addPath(pierPts, false, true); paint(pierPts, 0.5, 4);
    // ---- แปลงอาคารตามแนวถนน ----
    const lots = [];
    const fits = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y += CELL) for (let x = x0; x <= x1; x += CELL) if (blocked(x, y)) return false; return blocked(x1, y1) ? false : true; };
    const reserve = (x0, y0, x1, y1, idx) => { for (let y = y0 - 0.5; y <= y1 + 0.5; y += CELL * 0.5) for (let x = x0 - 0.5; x <= x1 + 0.5; x += CELL * 0.5) { const i = Math.floor((x - GX0) / CELL), j = Math.floor((y - GY0) / CELL); if (i < 0 || j < 0 || i >= GW || j >= GH) continue; const k = j * GW + i; occ[k] = Math.max(occ[k], 2); if (x >= x0 && x <= x1 && y >= y0 && y <= y1) lotG[k] = idx; } };
    // รอบแรก = แปลงของห้อง · รอบถัดไป = บ้านหลังเล็กเติมช่องว่าง (small) รวมแถวหลังที่ไม่ติดถนน
    const pack = (Wd, Dp, yd, extra, small) => roads.forEach((L, li) => {
      for (let arc = 0.6, q = 0; arc < L.len - 0.3; arc += 0.45, q++) {
        const k = Math.min(L.segs - 1, Math.floor(arc / 0.5)), p = L.pts[k], p2 = L.pts[(k + 1) % L.pts.length];
        const tl = Math.hypot(p2.x - p.x, p2.y - p.y) || 1, tx = (p2.x - p.x) / tl, ty = (p2.y - p.y) / tl;
        for (const sg of [1, -1]) {
          const nx = -ty * sg, ny = tx * sg, faceY = Math.abs(ny) >= Math.abs(nx), mn = Math.min(Math.abs(nx), Math.abs(ny)), mx = Math.max(Math.abs(nx), Math.abs(ny));
          const dist = RW + SW + 0.34 + extra + hash(q, sg + 2 + li * 5, 61) * 0.3 + (yd + Dp / 2) * mx + (Wd / 2 + 0.3) * mn;
          const cx0 = p.x + nx * dist, cy0 = p.y + ny * dist, hw = (faceY ? Wd : Dp) / 2, hd = (faceY ? Dp : Wd) / 2;
          const box = [cx0 - hw, cy0 - hd, cx0 + hw, cy0 + hd], [x0, y0, x1, y1] = box, ex = faceY ? 0 : yd, ey = faceY ? yd : 0;
          if (!fits(x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3) || !fits(x0 - ex, y0 - ey, x1 + ex, y1 + ey)) continue;
          reserve(x0 - ex, y0 - ey, x1 + ex, y1 + ey, lots.length);
          lots.push({ box, faceY, small, road: { x: p.x, y: p.y }, cx: cx0, cy: cy0 });
        }
      }
    });
    pack(4.8, 3.0, YD, 0, false); pack(4.8, 3.0, YD, 0.7, false);
    if (lots.length < need && !force) return null;
    pack(3.6, 2.7, 0.5, 0, true); pack(3.6, 2.7, 0.5, 2.5, true); pack(3.6, 2.7, 0.5, 5.5, true);
    // ---- สะพาน (ถนนข้ามแม่น้ำ) ----
    const bridges = [];
    roads.forEach((L) => {
      let run = [];
      L.pts.forEach((p, k) => { const v = nearSeg(river, p.x, p.y); if (v.d < RIVW + 0.25) run.push(p); else if (run.length) { bridges.push(run); run = []; } });
      if (run.length > 1) bridges.push(run);
    });
    // ---- ต้นไม้ (นอกถนน/แปลง/สวน) ----
    const trees = [];
    const freeAround = (x, y, r) => { for (let dy = -r; dy <= r; dy += CELL) for (let dx = -r; dx <= r; dx += CELL) if (blocked(x + dx, y + dy)) return false; return true; };
    for (let gy = IY0 + 0.8, a = 0; gy < IY1 - 0.6; gy += 1.75) for (let gx = IX0 + 0.8; gx < IX1 - 0.6; gx += 1.75, a++) {
      const x = gx + (hash(a, 1, 71) - 0.5) * 1.2, y = gy + (hash(a, 2, 71) - 0.5) * 1.2;
      if (lakeE(lake, x, y) < 1 + 3.4 / lake.rx || nature.some((n) => Math.hypot(x - n.x, y - n.y) < n.r + 0.5)) continue;
      if (y < 8 && Math.abs(x - falls.x) < 5.5) continue; // เปิดวิวน้ำตก
      const edge = Math.min(x - IX0, y - IY0, IX1 - x, IY1 - y), inner = x > 0.6 && y > 0.6 && x < MW - 0.6 && y < IY1 - 1.2;
      if (inner && !freeAround(x, y, 0.75)) continue;
      if (!inner) { const i = Math.floor((x - GX0) / CELL), j = Math.floor((y - GY0) / CELL), k = j * GW + i; if (k < 0 || k >= N || rd[k] < RW + SW + 0.4 || vd[k] < RIVW + 0.6 || edge < 0.7) continue; }
      const cl = noise(x * 0.18, y * 0.18, 41), wood = Math.hypot(x - camp.x, y - camp.y) < 7.5, pr = wood ? 0.75 : edge < 2.6 ? 0.6 : 0.08 + cl * 0.3;
      if (hash(a, 3, 71) > pr) continue;
      const t = hash(a, 4, 71), kind = wood ? (t < 0.65 ? 'pine' : 'oak') : cl > 0.7 ? 'cherry' : edge < 3 ? (t < 0.5 ? 'pine' : 'oak') : t < 0.3 ? 'oak' : t < 0.5 ? 'birch' : t < 0.75 ? 'bush' : t < 0.85 ? 'cherry' : 'pine';
      trees.push({ x, y, kind, s: 500 + a });
    }
    // สวนซากุระ: ต้นซากุระรอบวง + ตำแหน่งของในสวน
    [0.2, 1.25, 2.95, 4.35, 5.4].forEach((a, k) => trees.push({ x: park.x + Math.cos(a) * 3.85, y: park.y + Math.sin(a) * 3.85, kind: 'cherry', s: 900 + k }));
    [1.2, 1.5, 1.62].forEach((a, k) => { const e = 1 + 3.1 / lake.rx, x = lake.x + Math.cos(a * Math.PI) * lake.rx * e, y = lake.y + Math.sin(a * Math.PI) * lake.ry * e; if (freeAround(x, y, 0.4)) trees.push({ x, y, kind: 'cherry', s: 950 + k }); });
    for (const t of trees) if (t.kind === 'cherry') for (let dy = -1.6; dy <= 1.6; dy += CELL) for (let dx = -1.9; dx <= 1.9; dx += CELL) { if (dx * dx / 3.6 + dy * dy / 2.6 > 1) continue; const i = Math.floor((t.x + dx - GX0) / CELL), j = Math.floor((t.y + dy - GY0) / CELL); if (i >= 0 && j >= 0 && i < GW && j < GH) petal[j * GW + i] = 1; }
    return { s, MW, MH, roads, river, hill, garden, camp, nature, falls, ri, lake, plaza, park, hall, IX0, IY0, IX1, IY1, GX0, GY0, GW, GH, rs, rd, vs, vd, occ, lotG, petal, lots, bridges, trees, nodes, adj, nearest, plazaRing, parkRing, promIds, pierB, pierA };
  }

  // ---------- หมุนมุมมองทีละ 90° (หมุนทั้งผัง: ถนน น้ำ แปลง ต้นไม้ กราฟทางเดิน) ----------
  let ROT = 0;
  try { ROT = (parseInt(localStorage.getItem('oa-meadow-rot'), 10) || 0) & 3; } catch (e) {}
  const cosQ = (q) => [1, 0, -1, 0][q & 3], sinQ = (q) => [0, 1, 0, -1][q & 3];
  function rotMap(M0, q) {
    M0.views = M0.views || {};
    if (M0.views[q]) return M0.views[q];
    if (!q) return (M0.views[0] = { ...M0, q: 0, T: (x, y) => ({ x, y }), I: (x, y) => ({ x, y }) });
    const M = rotMap(M0, q - 1), c = M.IY0 + M.IY1, t = (p) => ({ ...p, x: c - p.y, y: p.x }), tb = ([x0, y0, x1, y1]) => [c - y1, x0, c - y0, x1];
    const grid = (a) => { const o = new a.constructor(a.length); for (let j = 0; j < M.GH; j++) for (let i = 0; i < M.GW; i++) o[i * M.GH + (M.GH - 1 - j)] = a[j * M.GW + i]; return o; };
    const line = (L) => ({ ...L, pts: L.pts.map(t) }), nodes = M.nodes.map(t), h = tb([M.hall.x0, M.hall.y0, M.hall.x1, M.hall.y1]);
    const V = { ...M, q, nodes, MW: M.MH, MH: M.MW, roads: M.roads.map(line), river: line(M.river),
      lake: { ...t(M.lake), rx: M.lake.ry, ry: M.lake.rx, ra: (M.lake.ra || 0) + Math.PI / 2 },
      plaza: t(M.plaza), park: t(M.park), hill: t(M.hill), garden: t(M.garden), camp: t(M.camp), nature: M.nature.map(t), falls: { ...t(M.falls), view: t(M.falls.view) },
      hall: { x0: h[0], y0: h[1], x1: h[2], y1: h[3], flip: !M.hall.flip }, pierA: t(M.pierA), pierB: t(M.pierB),
      IX0: M.IY0, IX1: M.IY1, IY0: M.IX0, IY1: M.IX1, GX0: M.IY0, GY0: M.IX0, GW: M.GH, GH: M.GW,
      lots: M.lots.map((L) => ({ ...L, box: tb(L.box), faceY: !L.faceY, road: t(L.road), cx: c - L.cy, cy: L.cx })),
      bridges: M.bridges.map((b) => b.map(t)), trees: M.trees.map(t),
      T: (x, y) => { const p = M.T(x, y); return { x: c - p.y, y: p.x }; }, I: (x, y) => M.I(y, c - x) };
    for (const k of ['ri', 'rs', 'rd', 'vs', 'vd', 'occ', 'lotG', 'petal']) V[k] = grid(M[k]);
    V.nearest = (p) => { let b = 0, bd = Infinity; nodes.forEach((n, i) => { const d = (n.x - p.x) ** 2 + (n.y - p.y) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
    return (M0.views[q] = V);
  }
  window.rotateMeadow = (d) => { ROT = (ROT + d + 4) & 3; try { localStorage.setItem('oa-meadow-rot', ROT); } catch (e) {} if (SCENE === 'meadow') { render(); fit(); } };
  for (const [id, d] of [['rotL', 3], ['rotR', 1]]) { const b = document.getElementById(id); if (b) b.onclick = () => window.rotateMeadow(d); }

  // ---------- เส้นทาง: เดินออกจากจุด → โหนดใกล้สุด → Dijkstra → เข้าจุดปลายทาง ----------
  function makeRoute(M) {
    const { nodes, adj } = M;
    const near = (p) => { let b = 0, bd = Infinity; for (let i = 0; i < nodes.length; i++) { const d = (nodes[i].x - p.x) ** 2 + (nodes[i].y - p.y) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
    function shortest(a, b) {
      const n = nodes.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
      dist[a] = 0;
      for (;;) {
        let u = -1, ud = Infinity;
        for (let i = 0; i < n; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
        if (u < 0 || u === b) break;
        done[u] = 1;
        for (const v of adj[u]) { const d = ud + Math.hypot(nodes[u].x - nodes[v].x, nodes[u].y - nodes[v].y); if (d < dist[v]) { dist[v] = d; prev[v] = u; } }
      }
      const out = []; for (let v = b; v >= 0; v = prev[v]) out.unshift(v);
      return out[0] === a ? out : [a, b];
    }
    return (from, to) => {
      const out = [...(from.access || [])];
      const a = out.length ? out[out.length - 1] : { x: from.x, y: from.y };
      const inn = [...(to.access || [])].reverse();
      const b = inn.length ? inn[0] : { x: to.x, y: to.y };
      if (Math.hypot(a.x - b.x, a.y - b.y) > 0.4) for (const k of shortest(near(a), near(b))) out.push({ x: nodes[k].x, y: nodes[k].y });
      out.push(...inn, { x: to.x, y: to.y });
      return out;
    };
  }

  // ---------- สไปรต์ใหม่ของฉากนี้ ----------
  function cherrySprite(seed) {
    const rnd = (k) => hash(seed, k, 77), Hh = 62 + Math.floor(rnd(1) * 26);
    return S2(`cherry|${seed % 6}`, 74, Hh + 14, 37, Hh + 6, (R, L) => {
      R.rect(...L(-2, -26), 5, 27, '#6b4030'); R.rect(...L(2, -26), 1, 27, '#4a2a20');
      R.line(...L(0, -20), ...L(-10, -32), '#6b4030'); R.line(...L(1, -22), ...L(11, -33), '#6b4030');
      const cy = -Hh + 24;
      [[-14, 6, 14], [14, 5, 14], [0, -5, 17], [-7, 11, 13], [9, 12, 12]].forEach(([dx, dy, r], k) => R.ball(...L(dx + rnd(k) * 4 - 2, cy + dy), r, r * 0.86, CHERRY[2], { ramp: CHERRY }));
      for (let k = 0; k < 36; k++) { const [i, j] = L(-24 + rnd(k + 20) * 48, cy - 20 + rnd(k + 60) * 40); if (R.get(i, j) >>> 24) R.px([[i, j]], rnd(k + 90) < 0.5 ? '#ffffff' : CHERRY[0]); }
      R.outline(0.45);
      R.ellipse(...L(0, 0), 19, 7, '#5a2a4033');
    });
  }
  const gazebo = (c) => W(`m-gazebo|${c}`, E(-1.1, -1.1, 0, 1.1, 1.1, 2.9), (R) => {
    R.box(-1.0, -1.0, 0, 2.0, 2.0, 0.16, { top: (x, y) => (Math.floor((x + 2) * 5) % 2 ? '#d9b48a' : '#caa278'), L: '#a87f58', R: '#8f6a48' });
    for (const [px, py] of [[-0.9, -0.9], [0.82, -0.9], [-0.9, 0.82], [0.82, 0.82]]) R.box(px, py, 0.16, 0.08, 0.08, 1.6, '#fffaf2', { edge: false });
    R.box(-0.9, 0.82, 0.5, 1.8, 0.06, 0.06, '#fffaf2', { edge: false }); R.box(0.82, -0.9, 0.5, 0.06, 1.8, 0.06, '#fffaf2', { edge: false });
    const t = R.p(0, 0, 2.75), a = R.p(-1.15, -1.15, 1.72), b = R.p(1.15, -1.15, 1.72), cc = R.p(1.15, 1.15, 1.72), d = R.p(-1.15, 1.15, 1.72);
    R.fillPoly([a, b, t], sh(c, -0.3)); R.fillPoly([d, a, t], sh(c, -0.2));
    R.fillPoly([b, cc, t], (i, j) => ((j >> 1) % 2 ? sh(c, -0.12) : c)); R.fillPoly([cc, d, t], (i, j) => ((j >> 1) % 2 ? sh(c, 0.12) : sh(c, 0.22)));
    R.set(Math.floor(t[0]), Math.floor(t[1]) - 1, '#ffd23f'); R.set(Math.floor(t[0]), Math.floor(t[1]) - 2, '#ffd23f');
  });
  const blanket = (c) => W(`m-blanket|${c}`, E(-0.7, -0.5, 0, 0.7, 0.5, 0.4), (R) => {
    R.box(-0.6, -0.42, 0, 1.2, 0.84, 0.02, { top: (x, y) => ((Math.floor((x + 1) * 5) + Math.floor((y + 1) * 5)) % 2 ? c : '#fffaf2'), L: sh(c, -0.2), R: sh(c, -0.3) }, { edge: false });
    R.box(0.25, -0.3, 0.02, 0.3, 0.22, 0.2, { top: '#c99059', L: (x, y, z, i) => (i % 2 ? '#b07a4a' : '#d6a86b'), R: '#a8713f' });
    const [px, py] = R.p(-0.2, 0.1, 0.03); R.ellipse(px, py, 3, 1.5, '#ffffff'); R.set(Math.floor(px), Math.floor(py) - 1, '#ff6b6b');
  });
  const slide = () => W('m-slide', E(-0.3, -0.3, 0, 2.2, 0.8, 2.0), (R) => {
    for (const [px, py] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) R.box(px, py, 0, 0.07, 0.07, 1.25, '#ff8a3d', { edge: false });
    R.box(-0.02, -0.02, 1.2, 0.6, 0.6, 0.08, { top: '#7bc6ff', L: '#5aa8e0', R: '#4a94cc' });
    R.box(0.0, 0.0, 1.28, 0.6, 0.06, 0.4, '#ffd23f', { edge: false });
    R.fillPoly([R.p(0.6, 0.08, 1.25), R.p(0.6, 0.52, 1.25), R.p(2.0, 0.52, 0.08), R.p(2.0, 0.08, 0.08)], (i, j) => (i % 4 ? '#ff8fb0' : '#ff6b9a'));
  });
  const swing = () => W('m-swing', E(-0.2, -1.0, 0, 0.3, 1.0, 1.9), (R) => {
    R.box(-0.04, -0.95, 0, 0.08, 0.08, 1.75, '#7d8494', { edge: false }); R.box(-0.04, 0.87, 0, 0.08, 0.08, 1.75, '#7d8494', { edge: false });
    R.box(-0.04, -0.95, 1.72, 0.08, 1.9, 0.07, '#ff8a3d', { edge: false });
    for (const sy of [-0.45, 0.35]) { const [a, b] = R.p(0, sy, 1.72), [c, d] = R.p(0, sy, 0.45); R.line(a, b, c, d, '#5b6270'); R.line(a + 4, b + 2, c + 4, d + 2, '#5b6270'); R.box(-0.12, sy - 0.02, 0.4, 0.26, 0.2, 0.05, '#ffd23f'); }
  });
  const deckChair = (c) => W(`m-deck|${c}`, E(-0.5, -0.3, 0, 0.6, 0.3, 0.8), (R) => {
    R.box(-0.45, -0.25, 0.1, 0.06, 0.5, 0.06, '#c99059', { edge: false }); R.box(0.45, -0.25, 0.1, 0.06, 0.5, 0.06, '#c99059', { edge: false });
    R.fillPoly([R.p(-0.4, -0.22, 0.2), R.p(-0.4, 0.22, 0.2), R.p(0.15, 0.22, 0.2), R.p(0.15, -0.22, 0.2)], (i) => (i % 4 < 2 ? c : '#fffaf2'));
    R.fillPoly([R.p(0.15, -0.22, 0.2), R.p(0.15, 0.22, 0.2), R.p(0.5, 0.22, 0.65), R.p(0.5, -0.22, 0.65)], (i) => (i % 4 < 2 ? sh(c, -0.1) : '#f1e4d3'));
  });
  const umbrella = (c) => W(`m-umb|${c}`, E(-0.9, -0.9, 0, 0.9, 0.9, 2.2), (R) => {
    R.box(-0.03, -0.03, 0, 0.06, 0.06, 1.85, '#e6e0d6', { edge: false });
    const [px, py] = R.p(0, 0, 1.9); R.ellipse(px, py, 22, 10, (i, j, nx, ny) => (Math.floor((Math.atan2(ny, nx) + 4) * 2.2) % 2 ? c : '#fffaf2'));
    R.ellipse(px, py - 3, 3, 2, sh(c, -0.2));
  });
  const railPost = () => W('m-rail', E(-0.1, -0.1, 0, 0.1, 0.1, 0.7), (R) => { R.box(-0.06, -0.06, 0, 0.12, 0.12, 0.55, { top: '#e0b98a', L: '#b07a4a', R: '#8f6a48' }); });
  const plainTable = (c) => W(`m-ptable|${c}`, E(-0.4, -0.4, 0, 0.4, 0.4, 1.0), (R) => {
    R.box(-0.04, -0.04, 0, 0.08, 0.08, 0.72, '#3d3a52', { edge: false });
    const [px, py] = R.p(0, 0, 0.74); R.ellipse(px, py, 11, 5.5, '#d9d2c6'); R.ellipse(px, py - 1, 11, 5.5, '#fffaf2');
    R.box(-0.1, 0.0, 0.76, 0.12, 0.12, 0.14, { top: '#5a3420', L: c, R: sh(c, -0.15) });
  });
  const boat = () => W('m-boat', E(-0.9, -0.5, 0, 0.9, 0.5, 0.6), (R) => {
    const [px, py] = R.p(0, 0, 0.12); R.ellipse(px, py + 2, 20, 7, '#1d6a95'); R.ellipse(px, py, 18, 6, '#c9785a'); R.ellipse(px, py - 1, 14, 4, '#e8d3b0');
    R.box(-0.05, -0.05, 0.15, 0.1, 0.1, 0.05, '#8a5a30');
  });

  // ---- มุมธรรมชาติ ----
  const disc = (R, r0, z, fn) => { const [a, b] = R.p(0, 0, z); R.ellipse(a, b, r0 * 22.6, r0 * 11.3, fn); };
  const hillSprite = () => W('m-hill', E(-3.1, -3.1, 0, 3.1, 3.1, 1.8), (R) => {
    [[2.9, 0, 0.5], [2.1, 0.5, 0.95], [1.3, 0.95, 1.4]].forEach(([r0, z0, z1], t) => {
      for (let z = z0; z < z1; z += 0.05) disc(R, r0 + (z1 - z) * 0.2, z, (i, j) => (hash(i >> 2, j >> 1, 5 + t) < 0.14 ? '#a39784' : hash(i >> 1, j, 6) < 0.5 ? '#4c8d40' : '#437f3b'));
      disc(R, r0, z1, (i, j) => (hash(i, j, 31 + t) < 0.05 ? ['#ff9ec4', '#ffd86b', '#ffffff'][t] : hash(i >> 1, j, 32) < 0.5 ? ['#63ab4d', '#6fb856', '#7cc460'][t] : ['#5ca447', '#68b150', '#75bd5a'][t]));
    });
  });
  const fallsSprite = (q) => W(`m-falls|${q}`, q % 2 ? E(-1.2, -3.8, 0, 1.6, 3.8, 4.4) : E(-3.8, -1.2, 0, 3.8, 1.6, 4.4), (R) => {
    // q=0 น้ำไหลออกด้าน +y · q=3 ออกด้าน +x · อีกสองมุมเห็นแต่หลังผา
    const rock = (i, j) => { const n = hash(i >> 2, j >> 2, 44); return n < 0.2 ? '#7c7a80' : n < 0.6 ? '#918e93' : '#a3a0a3'; }, moss = (x, y, z, i, j) => (hash(i >> 1, j, 45) < 0.5 ? '#63ab4d' : '#569c45');
    const wet = (u, i, j) => (Math.abs(u) < 0.85 ? (hash(i, j >> 3, 46) < 0.3 ? '#ffffff' : hash(i, j >> 2, 47) < 0.5 ? '#a9def2' : '#7cc4e4') : null);
    const bx = (u, w, d, h, water) => {
      const L = (x, y, z, i, j) => (water && q === 0 && wet(x, i, j)) || rock(i, j), Rr = (x, y, z, i, j) => (water && q === 3 && wet(y, i, j)) || sh(rock(i, j), -0.14);
      const top = (x, y, z, i, j) => (water && Math.abs(q % 2 ? y : x) < 0.85 ? '#7cc4e4' : moss(x, y, z, i, j));
      if (q % 2) R.box(-1.0, u, 0, d, w, h, { top, L, R: Rr }, { edge: false }); else R.box(u, -1.0, 0, w, d, h, { top, L, R: Rr }, { edge: false });
    };
    bx(-3.6, 1.3, 1.5, 1.5); bx(-2.4, 1.3, 1.8, 2.7); bx(-1.15, 2.3, 1.6, 3.6, true); bx(1.1, 1.3, 1.9, 2.9); bx(2.35, 1.2, 1.5, 1.7);
    if (q === 0 || q === 3) { const [a, b] = q ? R.p(0.75, 0, 0) : R.p(0, 0.75, 0); R.ellipse(a, b, 20, 7, (i, j) => (hash(i, j, 48) < 0.55 ? '#ffffff' : '#cdeefa')); }
  });
  const tent = (c) => W(`m-tent|${c}`, E(-0.9, -0.8, 0, 0.9, 0.8, 1.4), (R) => {
    R.fillPoly([R.p(-0.8, -0.7, 0), R.p(0.8, -0.7, 0), R.p(0.8, 0, 1.2), R.p(-0.8, 0, 1.2)], sh(c, -0.3));
    R.fillPoly([R.p(-0.8, 0.7, 0), R.p(0.8, 0.7, 0), R.p(0.8, 0, 1.2), R.p(-0.8, 0, 1.2)], (i) => (i % 9 ? c : sh(c, 0.2)));
    R.fillPoly([R.p(0.8, -0.7, 0), R.p(0.8, 0.7, 0), R.p(0.8, 0, 1.2)], sh(c, -0.18));
    R.fillPoly([R.p(0.8, -0.3, 0), R.p(0.8, 0.3, 0), R.p(0.8, 0, 0.95)], '#4a2f2a');
  });
  const campfire = () => W('m-fire', E(-0.5, -0.5, 0, 0.5, 0.5, 1.0), (R) => {
    const [a, b] = R.p(0, 0, 0); R.ellipse(a, b, 10, 5, '#8d8a8f'); R.ellipse(a, b, 7, 3.4, '#3a3030');
    R.ellipse(a, b - 5, 4.5, 7, '#ff8a3d'); R.ellipse(a, b - 4, 3, 5, '#ffc53d'); R.ellipse(a, b - 2, 1.6, 2.8, '#fff3c4');
  });
  const logSeat = () => W('m-log', E(-0.6, -0.2, 0, 0.6, 0.2, 0.4), (R) => { R.box(-0.55, -0.15, 0, 1.1, 0.3, 0.26, { top: '#a9774a', L: (x, y, z, i, j) => (j % 3 ? '#80552f' : '#6b4426'), R: '#d9b48a' }); });
  const flowerBed = (c) => W(`m-bed|${c}`, E(-0.6, -0.4, 0, 0.6, 0.4, 0.7), (R) => {
    R.box(-0.55, -0.35, 0, 1.1, 0.7, 0.2, { top: '#5a3a26', L: '#c9785a', R: '#a85f45' });
    for (let k = 0; k < 34; k++) { const [a, b] = R.p(-0.48 + hash(k, 1, 51) * 0.96, -0.28 + hash(k, 2, 51) * 0.56, 0.24 + hash(k, 3, 51) * 0.14); R.ellipse(a, b + 2, 1.6, 1.4, '#4c8d40'); R.ellipse(a, b, 1.7, 1.4, k % 4 ? c : '#ffffff'); }
  });
  const lily = () => W('m-lily', E(-1.1, -1.1, 0, 1.1, 1.1, 0.3), (R) => {
    disc(R, 1.0, 0, '#b3aa9c'); disc(R, 0.86, 0.02, (i, j, nx, ny) => (nx * nx + ny * ny > 0.7 ? '#5fb0d6' : '#3a8fbb'));
    for (const [x, y] of [[-0.4, 0.1], [0.3, 0.35], [0.15, -0.4]]) { const [a, b] = R.p(x, y, 0.03); R.ellipse(a, b, 4, 2, '#4f9d4b'); R.ellipse(a, b - 1, 1.6, 1.2, '#ff9ec4'); }
  });

  // ---------- พื้นทั้งเกาะ ----------
  const asphalt = (i, j) => (hash(i >> 1, j >> 1, 12) < 0.05 ? '#5b6170' : '#4d5260');
  function groundPx(M, A, x, y, i, j) {
    const gi = Math.floor((x - M.GX0) / CELL), gj = Math.floor((y - M.GY0) / CELL);
    if (gi < 0 || gj < 0 || gi >= M.GW || gj >= M.GH) return grassPx(x, y, i, j, 0);
    const k = gj * M.GW + gi;
    // ถนน + ทางเท้า + สะพาน
    if (M.rd[k] < RW + SW + 0.4) {
      const RL = M.roads[M.ri[k]], r = nearLocal(RL, M.rs[k], x, y), mouth = !RL.closed && (r.arc < RW + 0.3 || r.arc > RL.len - RW - 0.3);
      if (r.d < RW + SW) {
        const onRiver = M.vd[k] < RIVW + 0.6 && nearLocal(M.river, M.vs[k], x, y).d < RIVW + 0.2;
        if (onRiver) { if (r.d > RW + SW - 0.12) return '#8f6a48'; return Math.floor(r.arc * 5) % 2 ? '#c99059' : (hash(Math.floor(r.arc * 5), 1, 3) < 0.5 ? '#b5804e' : '#bd8a58'); }
        if (r.d > RW) return r.d > RW + SW - 0.07 ? '#bdb6aa' : (r.arc * 2.5) % 1 < 0.08 ? '#d3ccc0' : '#ebe5db';
        if (!mouth && r.d < 0.05 && (r.arc * 1.3) % 1 < 0.55) return '#f3e3a0';
        return !mouth && r.d > RW - 0.06 ? '#3f434f' : asphalt(i, j);
      }
    }
    const o = M.occ[k];
    if (o === 4) return Math.floor((x + y) * 4) % 2 ? '#c99059' : '#b5804e'; // ท่าเรือไม้
    if (o === 3 && M.vd[k] < RIVW + 0.1) return Math.floor((x + y) * 4) % 2 ? '#c99059' : '#b5804e'; // สะพานคนเดิน
    if (o === 3) return hash(gi, gj, 9) < 0.5 ? '#e7dcc8' : hash(gi, gj, 10) < 0.3 ? '#d4c6ae' : '#ddd0ba'; // ทางเดินหินในสวน
    // แม่น้ำ
    if (M.vd[k] < RIVW + 0.8 && lakeE(M.lake, x, y) >= 1) {
      const v = nearLocal(M.river, M.vs[k], x, y), w = RIVW + 0.1 * Math.sin(v.arc * 0.7);
      if (v.d < w) { if (hash(Math.floor(v.arc * 3), Math.floor(x * 7 + y * 3), 9) < 0.06 && dith(i, j, 0.5)) return '#d6f1fb'; const t = v.d / w; return t < 0.45 ? '#2f7fab' : t < 0.8 ? '#3d95bf' : '#5fb0d6'; }
      if (v.d < w + 0.38) return hash(i >> 1, j, 2) < 0.12 ? '#a39784' : hash(i, j >> 1, 3) < 0.5 ? '#d8c690' : '#cdb985';
    }
    // ทะเลสาบ + หาดทราย
    const e = lakeE(M.lake, x, y);
    if (e < 1) { if (hash(Math.floor(x * 3), Math.floor(y * 7), 9) < 0.05 && dith(i, j, 0.5)) return '#d6f1fb'; return e < 0.55 ? '#2a76a3' : e < 0.85 ? '#3a8fbb' : '#5fb0d6'; }
    if (e < 1 + 1.15 / M.lake.rx) return hash(i, j, 4) < 0.06 ? '#e3cf9f' : '#f3e4c2';
    // ลานน้ำพุ
    const dp = Math.hypot(x - M.plaza.x, y - M.plaza.y);
    if (dp < M.plaza.r) { if (dp > M.plaza.r - 0.12) return '#cfc8bc'; const ring = Math.floor(dp * 2.4), seg = Math.floor((Math.atan2(y - M.plaza.y, x - M.plaza.x) + 4) * (ring + 2)); return (ring + seg) % 2 ? '#efe6d6' : '#e4d8c4'; }
    if (x > M.hall.x0 - 0.5 && x < M.hall.x1 + 0.5 && y > M.hall.y0 - 0.5 && y < M.hall.y1 + 0.6) return (Math.floor(x * 1.6) + Math.floor(y * 1.6)) % 2 ? '#efe6d6' : '#e6dbc7';
    // แปลงอาคาร
    const li = M.lotG[k];
    if (li >= 0 && A[li]) {
      const t = A[li];
      if (t === 'house' || t === 'ghost' || t === 'green') return grassPx(x * 1.4, y * 1.4, i, j, -0.3);
      if (t === 'tower') return (x % 1) < 0.05 || (y % 1) < 0.05 ? '#bfc3ca' : hash(Math.floor(x), Math.floor(y), 7) < 0.5 ? '#dfe2e7' : '#d5d9df';
      return (x * 2) % 1 < 0.05 || (y * 2) % 1 < 0.05 ? '#d9c6ad' : (Math.floor(x * 2) + Math.floor(y * 2)) % 2 ? '#f1e4d3' : '#e8d6c0';
    }
    // หญ้า + กลีบซากุระ + ทุ่งดอกไม้
    if (Math.hypot(x - M.camp.x, y - M.camp.y) < 1.5 + noise(x, y, 8) * 0.5) return hash(i >> 1, j, 11) < 0.5 ? '#b58a5e' : '#a97f55';
    const inPark = Math.hypot(x - M.park.x, y - M.park.y) < M.park.r;
    if (M.petal[k] && hash(i, j, 23) < 0.1) return hash(i, j, 24) < 0.5 ? '#ffc7da' : '#ffe1ec';
    const o0 = M.I(x, y), fm = noise(o0.x * 0.26, o0.y * 0.26, 17);
    if (!inPark && fm > 0.68 && hash(i, j, 25) < (fm - 0.68) * 2.2) return ['#ff9ec4', '#ffd86b', '#c9b6ff', '#ffffff'][Math.floor(noise(o0.x * 0.09, o0.y * 0.09, 19) * 3.99)];
    return grassPx(x, y, i, j, inPark ? -0.4 : 0);
  }
  function floorSprite(M, A, key) {
    const { IX0, IY0, IX1, IY1 } = M, CL = 1.7;
    return sprite('meadow|floor|' + M.q + '|' + key, () => {
      const R = Raster.world([[IX0, IY0, 0], [IX1, IY0, 0], [IX0, IY1, 0], [IX1, IY1, 0], [IX1, IY1, -CL], [IX0, IY1, -CL], [IX1, IY0, -CL]], 2);
      const soil = (x, y, z, i, j) => { if (z > -0.14) return z > -0.06 ? '#4c8d40' : '#3d7a3c'; const n = noise((x + y) * 1.4, z * 3, 9); return hash(i >> 2, j >> 1, 4) < 0.05 ? '#8d8577' : n < 0.35 ? '#a4785a' : n < 0.7 ? '#b58a68' : '#c49a76'; };
      R.face([[IX1, IY0, -CL], [IX1, IY1, -CL], [IX1, IY1, 0], [IX1, IY0, 0]], 'R', (x, y, z, i, j) => sh(soil(x, y, z, i, j), -0.12));
      R.face([[IX0, IY1, -CL], [IX1, IY1, -CL], [IX1, IY1, 0], [IX0, IY1, 0]], 'L', soil);
      R.face([[IX0, IY0, 0], [IX1, IY0, 0], [IX1, IY1, 0], [IX0, IY1, 0]], 'top', (x, y, z, i, j) => {
        const edge = Math.min(x - IX0, y - IY0, IX1 - x, IY1 - y);
        if (edge < 0.6 && noise(x * 2, y * 2, 3) * 0.6 > edge) return null;
        return groundPx(M, A, x, y, i, j);
      });
      return R;
    });
  }

  // ---------- วาดทั้งฉาก ----------
  const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  window.meadowSVG = function meadowSVG() {
    const K = KIT(), rooms = orderedRooms(), root = rooms.find((r) => r.isRoot), others = rooms.filter((r) => r !== root);
    const M0 = getMap(others.length + 1), M = rotMap(M0, ROT); // M0 = ผังต้นฉบับ (ใช้จับคู่ห้อง/คำนวณตำแหน่ง) · M = ผังตามมุมมอง
    const at = (c, a, rx, ry = rx) => M.T(c.x + Math.cos(a) * rx, c.y + Math.sin(a) * ry);
    const ph = dayPhase(), night = ph.k === 'night' || ph.k === 'dusk';
    // จับคู่ห้อง ↔ แปลง: ตึกสูงอยู่ย่านกลางเมืองริมแม่น้ำ · ร้านค้ารอบลานน้ำพุ · บ้านใกล้สวน/ทะเลสาบ
    const DT = { x: M0.MW * 0.79, y: M0.MH * 0.42 }, free = M0.lots.map((_, i) => i).filter((i) => !M0.lots[i].small), A = [], assign = {};
    const takeNear = (pt) => { if (!free.length) return undefined; let b = 0, bd = Infinity; free.forEach((li, q) => { const L = M0.lots[li], d = Math.hypot(L.cx - pt.x, L.cy - pt.y); if (d < bd) { bd = d; b = q; } }); return free.splice(b, 1)[0]; };
    const typed = others.map((r) => ({ r, t: K.townType(r) }));
    for (const it of typed.filter((x) => x.t === 'tower').sort((a, b) => (b.r.files || 0) - (a.r.files || 0))) { const li = takeNear(DT); if (li === undefined) break; assign[it.r.id] = li; A[li] = 'tower'; }
    for (const it of typed.filter((x) => x.t === 'shop' || x.t === 'studio')) { const li = takeNear(M0.plaza); if (li === undefined) break; assign[it.r.id] = li; A[li] = it.t; }
    const home = { x: (M0.park.x + M0.lake.x) / 2, y: (M0.park.y + M0.lake.y) / 2 };
    for (const it of typed.filter((x) => x.t === 'house')) { const li = takeNear(home); if (li === undefined) break; assign[it.r.id] = li; A[li] = 'house'; }
    const ghostLi = free.length ? takeNear(M0.plaza) : -1; if (ghostLi >= 0) A[ghostLi] = 'ghost';
    // แปลงที่เหลือ = อาคารตกแต่งให้เมืองแน่น (ไม่มีป้ายชื่อ คลิกไม่ได้) บางแปลงเป็นสวนหย่อม
    const filler = [];
    for (const li of [...free, ...M0.lots.map((_, i) => i).filter((i) => M0.lots[i].small)]) {
      const L = M0.lots[li], h = hash(li, 7, 91), down = Math.hypot(L.cx - DT.x, L.cy - DT.y) < 11, mid = Math.hypot(L.cx - M0.plaza.x, L.cy - M0.plaza.y) < 13;
      const t = L.small ? 'house' : h < 0.14 ? 'green' : down && h < 0.5 ? 'tower' : mid && h < 0.6 ? 'shop' : 'house';
      A[li] = t; filler.push([li, t]);
    }
    const key = M.s.toFixed(2) + '|' + A.map((t) => (t || '-')[0]).join('');
    const floor = floorSprite(M, A, key);
    Object.assign(layout, { cols: 1, rows: 1, FW: M.MW, FD: M.MH, zones: {} });
    track(P(M.IX0, M.IY0, 0)); track(P(M.IX1, M.IY0, 0)); track(P(M.IX0, M.IY1, 0)); track(P(M.IX1, M.IY1, 0));
    let svg = `<defs><radialGradient id="lampG"><stop offset="0" stop-color="#ffe7a8" stop-opacity=".55"/><stop offset=".6" stop-color="#ffd27a" stop-opacity=".14"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>`;
    svg += put(floor, 0, 0);
    const objs = [], lamps = [], spots = [], catSpots = [];
    const node = (p) => { const k = M.nearest(p); return { x: M.nodes[k].x, y: M.nodes[k].y }; };
    let flat = '';
    const lotSpots = (r, z, st, pal, seed, b) => {
      // b: { x0,y0,x1,y1, faceY, door, toward, roadPt }
      const fx = b.faceY ? 0 : 0.75, fy = b.faceY ? 0.75 : 0, F = { x: b.door.x + fx, y: b.door.y + fy }, R = node(b.road), toward = b.faceY ? R.y > b.y1 : R.x > b.x1;
      let exit = [R];
      if (!toward) {
        if (b.faceY) { const sx = R.x > (b.x0 + b.x1) / 2 ? b.x1 + 0.6 : b.x0 - 0.6; exit = [{ x: sx, y: F.y }, { x: sx, y: b.y0 - 0.6 }, R]; }
        else { const sy = R.y > (b.y0 + b.y1) / 2 ? b.y1 + 0.6 : b.y0 - 0.6; exit = [{ x: F.x, y: sy }, { x: b.x0 - 0.6, y: sy }, R]; }
      }
      const acc = [F, ...exit];
      const S = b.faceY ? { x: b.door.x + 1.5, y: b.door.y + 1.0 } : { x: b.door.x + 0.55, y: b.door.y + 1.5 };
      if (st) {
        objs.push([S.x + S.y - 0.25, put(chairSprite(sh(pal.c, -0.1)), S.x, S.y), `data-room="${esc(r.id)}"`]);
        objs.push([S.x + 0.6 + S.y, put(K.cafeTable(st.s), S.x + 0.6, S.y), `data-room="${esc(r.id)}"`]);
      }
      const side = b.faceY ? { x: 1.15, y: 0.2 } : { x: 0.2, y: 1.15 };
      z.spots = {
        seat: { key: 'seat', x: S.x, y: S.y, z: 0.3, mode: 'sit', say: ['⌨️ ทำงานริมสวน', '☕ ทำงานไปจิบกาแฟไป', '🌸 ลมเย็นทำงานเพลิน'], access: acc },
        front: { key: 'front', x: F.x, y: F.y, z: 0, mode: 'stand', say: ['🙂 สวัสดีเพื่อนบ้าน', '🌷 ดอกไม้หน้าบ้านบานแล้ว'], access: [...exit] },
        front2: { key: 'front', x: F.x + side.x, y: F.y + side.y, z: 0, mode: 'stand', say: ['🙂 แวะมาทักทาย'], access: acc },
      };
      z.catSpots = [{ x: F.x - (b.faceY ? 0.6 : 0), y: F.y - (b.faceY ? 0 : 0.6), z: 0, pose: 'sleep', access: acc }];
    };
    // ---- อาคารของห้อง ----
    const place = (r, idx, t, lot, hallMode) => {
      const pal = roomPal(r), st = roomStatus(r.id), sel = state.sel === r.id, d = K.townDims(r, t), lit = night || st.s === 'working', seed = idx * 7 + 3;
      const flip = hallMode ? !!M.hall.flip : !lot.faceY, room = `data-room="${esc(r.id)}"`;
      let bx0, by0, bx1, by1;
      if (hallMode) { bx0 = M.hall.x0; by0 = M.hall.y0; bx1 = M.hall.x1; by1 = M.hall.y1; }
      else if (!flip) { bx0 = lot.cx - d.bw / 2; by1 = lot.box[3]; by0 = by1 - d.bd; bx1 = bx0 + d.bw; }
      else { bx1 = lot.box[2]; bx0 = bx1 - d.bd; by0 = lot.cy - d.bw / 2; by1 = by0 + d.bw; }
      const doorU = t === 'house' ? 0.75 : t === 'tower' ? 1.3 : t === 'shop' ? 0.8 : d.bw / 2;
      const door = flip ? { x: bx1, y: by0 + doorU } : { x: bx0 + doorU, y: by1 };
      const z = { zx: (bx0 + bx1) / 2 - ZW / 2, zy: (by0 + by1) / 2 - ZD / 2, row: 0, col: 0 };
      layout.zones[r.id] = z;
      const yl = hallMode ? 1.6 : YD, yb = hallMode ? [bx0, by0, bx1, by1] : lot.box, yd = flip ? [yb[2], yb[1], yb[2] + yl, yb[3]] : [yb[0], yb[3], yb[2], yb[3] + yl];
      const hx0 = Math.min(bx0, yd[0]), hy0 = Math.min(by0, yd[1]), hx1 = Math.max(bx1, yd[2]), hy1 = Math.max(by1, yd[3]);
      const corners = [[hx0, hy0, 0.02], [hx1, hy0, 0.02], [hx1, hy1, 0.02], [hx0, hy1, 0.02]];
      flat += `<g class="room st-${st.s} ${sel ? 'sel' : ''}" ${room}><polygon class="hit" points="${pts(corners)}" fill="#fff" fill-opacity="0"/><polygon class="outline" points="${pts(corners)}" fill="none"/></g>`;
      let bsvg = put(K.building(t, r, pal.c, d.h, lit, seed, flip), bx0, by0);
      const label = (txt, u, zz, size, fill) => {
        const [tx, ty] = flip ? P(bx1 + 0.005, by1 - u, zz) : P(bx0 + u, by1 + 0.005, zz);
        return `<text class="wtxt" transform="matrix(0.894 ${flip ? -0.447 : 0.447} 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="${size}" font-weight="700" fill="${fill}">${esc(txt)}</text>`;
      };
      if (t === 'shop' || t === 'studio') bsvg += label(short(t === 'studio' ? '🎬 STUDIO' : r.name.toUpperCase(), 14), 0.45, 1.56, 7, t === 'studio' ? '#ff9ad0' : seed % 3 === 1 ? '#fffaf2' : '#fff3c4');
      if (t === 'tower') bsvg += label(short(r.name.toUpperCase(), 16), 0.25, d.h - 0.06, 6.5, '#ffffff');
      if (st.s === 'working') { const [lx, ly] = P(door.x, door.y, 0.6); bsvg += `<circle class="screen" cx="${Math.round(lx)}" cy="${Math.round(ly)}" r="9" fill="${lampCol(st.s)}" opacity=".35"/>`; }
      if (r.recent) { const [nx, ny] = P(door.x, door.y, Math.min(d.h, 2.2) + 0.45); bsvg += `<g class="bob"><rect x="${Math.round(nx) - 7}" y="${Math.round(ny) - 6}" width="14" height="11" fill="#33c27f" stroke="#1d6b45"/><text x="${Math.round(nx)}" y="${Math.round(ny) + 3}" font-size="8" font-weight="700" fill="#fff" text-anchor="middle">${r.recent}</text></g>`; }
      objs.push([bx1 + by1 - 1.0, bsvg, room]);
      z.signAt = P((bx0 + bx1) / 2, (by0 + by1) / 2, Math.min(d.h, 7) + (t === 'house' ? 1.6 : t === 'hall' ? 2.2 : 0.9));
      r._sign = roomSign(r, pal, st, sel, ...z.signAt);
      lotSpots(r, z, st, pal, seed, { x0: bx0, y0: by0, x1: bx1, y1: by1, faceY: !flip, door, road: hallMode ? M.plaza : lot.road });
      // ต้นไม้/พุ่มไม้ในสวนหน้าบ้าน
      if (!hallMode && t === 'house') { const tx = flip ? bx0 + 0.6 : bx1 + 0.75, ty = flip ? by1 + 0.75 : by0 + 0.6; objs.push([tx + ty, put(treeSprite('bush', seed), tx, ty)]); }
    };
    rooms.forEach((r, idx) => { if (r === root) place(r, idx, 'hall', null, true); else if (assign[r.id] !== undefined) place(r, idx, K.townType(r), M.lots[assign[r.id]], false); });
    for (const [li, t] of filler) {
      const L = M.lots[li], c = FILL[li % FILL.length], seed = li * 5 + 1, [x0, y0, x1, y1] = L.box, flip = !L.faceY;
      if (t === 'green') {
        objs.push([L.cx + L.cy, put(li % 2 ? lily() : cherrySprite(li), L.cx, L.cy)]);
        for (const [k, dx, dy] of [[0, -1.2, 1.1], [1, 1.2, -1.1]]) objs.push([L.cx + dx + L.cy + dy, put(flowerBed(FILL[(li + k) % FILL.length]), L.cx + dx, L.cy + dy)]);
        continue;
      }
      const d = K.townDims({ files: 300 + (li * 137) % 900 }, t), w = flip ? d.bd : d.bw, e = flip ? d.bw : d.bd;
      const bx = flip ? x1 - w : L.cx - w / 2, by = flip ? L.cy - e / 2 : y1 - e;
      let g = put(K.building(t, {}, c, d.h, night && hash(li, 3, 92) < 0.6, seed, flip), bx, by);
      if (t === 'shop') { const [tx, ty] = flip ? P(bx + w + 0.005, by + e - 0.45, 1.56) : P(bx + 0.45, by + e + 0.005, 1.56); g += `<text class="wtxt" transform="matrix(0.894 ${flip ? -0.447 : 0.447} 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="8">${['☕', '🥐', '💐', '📚', '🍜'][li % 5]}</text>`; }
      objs.push([bx + w + by + e - 1.0, g]);
      if (t === 'house') { const tx = flip ? bx + 0.6 : bx + w + 0.6, ty = flip ? by + e + 0.6 : by + 0.6; objs.push([tx + ty, put(treeSprite('bush', seed), tx, ty)]); }
    }
    // แปลงว่าง = ที่ดินรอสร้าง (+ เพิ่มแผนกใหม่)
    if (ghostLi >= 0) {
      const L = M.lots[ghostLi], [x0, y0, x1, y1] = L.box, [gx, gy] = P((x0 + x1) / 2, (y0 + y1) / 2, 0);
      flat += `<g class="ghost" data-add="1"><polygon points="${pts([[x0 + 0.2, y0 + 0.2, 0.01], [x1 - 0.2, y0 + 0.2, 0.01], [x1 - 0.2, y1 - 0.2, 0.01], [x0 + 0.2, y1 - 0.2, 0.01]])}" fill="#fff4d6" fill-opacity=".45" stroke="${HFT.orange}" stroke-width="2" stroke-dasharray="6 5"/>
        <text x="${gx}" y="${gy}" text-anchor="middle" font-size="12" font-weight="700" fill="#7a3a12">＋ เพิ่มแผนกใหม่</text><text x="${gx}" y="${gy + 14}" text-anchor="middle" font-size="9" fill="#5b3820">(สร้างโฟลเดอร์ใหม่)</text></g>`;
    }
    // ---- ลานน้ำพุ + คาเฟ่ริมทาง + รถขายอาหาร ----
    const { plaza, park, lake } = M, accP = (p) => [node(p)];
    objs.push([plaza.x + plaza.y, put(K.fountain(), plaza.x, plaza.y)]);
    spots.push({ key: 'yard', x: plaza.x - 0.4, y: plaza.y + 1.7, z: 0, mode: 'stand', say: ['⛲ ฟังเสียงน้ำพุ', '🪙 โยนเหรียญขอพร'], access: accP({ x: plaza.x - 0.4, y: plaza.y + 1.7 }) });
    spots.push({ key: 'yard', x: plaza.x + 1.7, y: plaza.y + 0.3, z: 0, mode: 'stand', say: ['📸 ถ่ายรูปน้ำพุ', '🕊️ ให้อาหารนกพิราบ'], access: accP({ x: plaza.x + 1.7, y: plaza.y + 0.3 }) });
    catSpots.push({ x: plaza.x + 1.1, y: plaza.y + 1.0, z: 0.36, pose: 'sit', access: accP({ x: plaza.x + 1.1, y: plaza.y + 1.0 }) });
    [[0.5, '#f4a3c8'], [0.85, '#8fd3c7'], [0.2, '#ffd86b']].forEach(([f, c], k) => {
      const { x: tx, y: ty } = at(M0.plaza, Math.PI * f, 2.5);
      objs.push([tx + ty, put(plainTable(c), tx, ty)]);
      for (const s of [-1, 1]) {
        const cx2 = tx + s * 0.6, cy2 = ty;
        objs.push([cx2 + cy2 - 0.25, put(chairSprite(sh(c, -0.1)), cx2, cy2)]);
        if (s < 0) spots.push({ key: 'pantry', x: cx2, y: cy2, z: 0.3, mode: 'drink', say: ['☕ ลาเต้ร้อนริมลาน', '🥐 ครัวซองต์อร่อยมาก', '💬 นั่งคุยเล่นกันหน่อย'], access: accP({ x: cx2, y: cy2 }) });
      }
      if (k === 0) catSpots.push({ x: tx + 0.2, y: ty + 0.6, z: 0, pose: 'sleep', access: accP({ x: tx, y: ty + 0.6 }) });
    });
    { const q0 = M.T(M0.plaza.x + 3.4, M0.plaza.y - 1.1), tx = q0.x - 1.2, ty = q0.y - 0.5; objs.push([tx + 2.4 + ty + 1.0, put(K.foodTruck('#ff8fb0'), tx, ty)]);
      spots.push({ key: 'pantry', x: tx + 2.95, y: ty + 0.5, z: 0, mode: 'stand', say: ['🌮 สั่งทาโก้ 2 ชิ้น', '🧋 ชานมไข่มุกหวานน้อย'], access: accP({ x: tx + 2.95, y: ty + 0.5 }) });
      objs.push([tx + 2.8 + ty + 1.6, put(K.bowls(), tx + 2.8, ty + 1.6)]);
      catSpots.push({ x: tx + 3.1, y: ty + 1.85, z: 0, pose: 'sit', eat: 1, access: accP({ x: tx + 3.1, y: ty + 1.85 }) }); }
    for (const a of [0.15, 0.6, 1.15, 1.6]) { const { x, y } = at(M0.plaza, a * Math.PI, plaza.r - 0.15); objs.push([x + y, put(K.lampPost(), x, y)]); lamps.push({ x, y }); }
    // ---- สวนซากุระ: ศาลา ผ้าปิกนิก สนามเด็กเล่น ม้านั่ง ----
    objs.push([park.x + park.y + 0.8, put(gazebo('#f4a3c8'), park.x, park.y)]);
    spots.push({ key: 'yard', x: park.x - 0.4, y: park.y + 0.3, z: 0.16, mode: 'relax', say: ['🌸 ชมซากุระในศาลา', '📖 อ่านหนังสือเงียบๆ'], access: accP({ x: park.x - 0.4, y: park.y + 0.3 }) });
    spots.push({ key: 'yard', x: park.x + 0.5, y: park.y - 0.2, z: 0.16, mode: 'stand', say: ['🍵 จิบชาในศาลา', '🌷 วิวสวนสวยมาก'], access: accP({ x: park.x + 0.5, y: park.y - 0.2 }) });
    [[0.72, '#ff8fb0'], [3.7, '#7bc6ff']].forEach(([a, c]) => {
      const { x, y } = at(M0.park, a, 3.75);
      objs.push([x + y - 0.3, put(blanket(c), x, y)]);
      spots.push({ key: 'yard', x: x - 0.25, y: y + 0.1, z: 0.04, mode: 'relax', say: ['🧺 ปิกนิกใต้ต้นซากุระ', '🍙 ข้าวปั้นฝีมือแม่', '☁️ นอนดูเมฆ'], access: accP({ x, y }) });
      catSpots.push({ x: x + 0.3, y: y - 0.1, z: 0.04, pose: 'sleep', access: accP({ x, y }) });
    });
    { const a = 2.05, { x, y } = at(M0.park, a, 3.7);
      objs.push([x + 1.0 + y + 0.3, put(slide(), x - 1.0, y - 0.3)]);
      objs.push([x + 0.9 + y + 1.0, put(swing(), x + 0.9, y + 0.6)]);
      spots.push({ key: 'gym', x: x + 1.3, y: y + 1.2, z: 0, mode: 'exercise', say: ['🛝 เล่นชิงช้าแป๊บ', '🤸 ยืดเส้นยืดสาย'], access: accP({ x: x + 1.3, y: y + 1.2 }) });
      spots.push({ key: 'gym', x: x + 0.9, y: y - 0.6, z: 0, mode: 'exercise', say: ['🏃 วิ่งรอบสวน', '💪 วอร์มอัพก่อนวิ่ง'], access: accP({ x: x + 0.9, y: y - 0.6 }) }); }
    for (const a of [4.9, 1.7]) { const { x, y } = at(M0.park, a, 3.25); objs.push([x + y, put(K.benchX('#c99059'), x, y)]); spots.push({ key: 'yard', x: x - 0.3, y: y + 0.05, z: 0.34, mode: 'relax', say: ['🌸 นั่งชมดอกซากุระ', '🐦 ฟังนกร้อง'], access: accP({ x, y: y + 0.5 }) }); }
    // ---- ทะเลสาบ: ท่าเรือ เก้าอี้ผ้าใบ ร่ม คาเฟ่ริมน้ำ เรือ ----
    { const B = M.pierB, A0 = M.pierA, dx = B.x - A0.x, dy = B.y - A0.y, L = Math.hypot(dx, dy);
      for (const f of [0.35, 0.7, 1.0]) for (const s of [-1, 1]) { const x = A0.x + dx * f - dy / L * 0.5 * s, y = A0.y + dy * f + dx / L * 0.5 * s; objs.push([x + y, put(railPost(), x, y)]); }
      spots.push({ key: 'yard', x: B.x, y: B.y, z: 0, mode: 'stand', say: ['🎣 ตกปลาที่ท่าเรือ', '🌅 ดูพระอาทิตย์ตกริมน้ำ'], access: [{ x: A0.x + dx * 0.5, y: A0.y + dy * 0.5 }, node(A0)] }); }
    for (const [a, c] of [[0.72, '#ff8a3d'], [0.82, '#7bc6ff'], [0.92, '#ff8fb0']]) {
      const e = 1 + 0.55 / M0.lake.rx, { x, y } = at(M0.lake, a * Math.PI, M0.lake.rx * e, M0.lake.ry * e);
      objs.push([x + y, put(deckChair(c), x, y)]);
      if (c === '#7bc6ff') objs.push([x + 0.6 + y - 0.6, put(umbrella('#ff8fb0'), x + 0.6, y - 0.6)]);
      spots.push({ key: 'yard', x: x + 0.15, y, z: 0.25, mode: 'relax', say: ['🏖️ อาบแดดริมทะเลสาบ', '🍹 จิบน้ำมะพร้าว', '😎 ชิลล์สุดๆ'], access: accP({ x, y }) });
      catSpots.push({ x: x + 0.2, y: y + 0.5, z: 0, pose: 'sleep', access: accP({ x, y }) });
    }
    { const a = 1.34 * Math.PI, e = 1 + 2.4 / M0.lake.rx, q0 = at(M0.lake, a, M0.lake.rx * e, M0.lake.ry * e), tx = q0.x - 1.2, ty = q0.y - 0.5;
      objs.push([tx + 2.4 + ty + 1.0, put(K.foodTruck('#7bc6ff'), tx, ty)]);
      spots.push({ key: 'pantry', x: tx + 2.95, y: ty + 0.5, z: 0, mode: 'stand', say: ['🍦 ไอติมริมน้ำ', '🥤 น้ำผลไม้ปั่นเย็นๆ'], access: accP({ x: tx + 2.95, y: ty + 0.5 }) }); }
    { const bx = lake.x + lake.rx * 0.25, by = lake.y + lake.ry * 0.1; objs.push([bx + by, put(boat(), bx, by, 0, 'class="bob" style="--spd:4s"')]); }
    // ---- มุมธรรมชาติ: เนินชมวิว น้ำตก แคมป์ สวนดอกไม้ ----
    { const { hill, garden, camp, falls } = M, yard = (x, y, z, mode, say, near) => spots.push({ key: 'yard', x, y, z, mode, say, access: accP(near || { x, y }) });
      objs.push([hill.x + hill.y, put(hillSprite(), hill.x, hill.y)]);
      objs.push([hill.x + hill.y + 0.5, put(cherrySprite(3), hill.x - 0.55, hill.y - 0.55, 1.4)]);
      yard(hill.x + 0.35, hill.y - 0.2, 1.4, 'relax', ['⛰️ วิวเมืองสวยมาก', '🌄 นั่งรับลมบนเนิน'], hill);
      yard(hill.x - 0.2, hill.y + 0.5, 1.4, 'stand', ['🔭 มองเห็นออฟฟิศเราด้วย', '📸 ถ่ายวิวเมือง'], hill);
      objs.push([falls.x + falls.y, put(fallsSprite(M.q), falls.x, falls.y)]);
      yard(falls.view.x, falls.view.y, 0, 'stand', ['💦 ละอองน้ำตกเย็นชื่นใจ', '🌈 เห็นรุ้งด้วย!']);
      objs.push([camp.x + camp.y, put(campfire(), camp.x, camp.y)]); lamps.push({ x: camp.x, y: camp.y });
      [[2.6, '#ff8a3d'], [4.0, '#5aa8e0']].forEach(([a, c]) => { const p = at(M0.camp, a, 2.0); objs.push([p.x + p.y + 0.2, put(tent(c), p.x, p.y)]); });
      [5.6, 0.9].forEach((a) => { const p = at(M0.camp, a, 1.15); objs.push([p.x + p.y - 0.1, put(logSeat(), p.x, p.y)]); yard(p.x, p.y, 0.26, 'relax', ['🔥 ผิงไฟในป่า', '🍡 ย่างมาร์ชเมลโลว์', '🦉 ได้ยินเสียงนกฮูก']); });
      objs.push([garden.x + garden.y, put(lily(), garden.x, garden.y)]);
      [0.3, 1.35, 2.4, 3.45, 5.55].forEach((a, k) => { const p = at(M0.garden, a, 2.55); objs.push([p.x + p.y, put(flowerBed(['#ff6b9a', '#ffd23f', '#a98bff', '#ff8a3d', '#ff9ec4'][k]), p.x, p.y)]); });
      [0.85, 2.9].forEach((a) => { const p = at(M0.garden, a, 1.75); yard(p.x, p.y, 0, 'stand', ['🌷 ดอกไม้บานเต็มสวน', '🦋 ผีเสื้อเยอะเลย', '🪷 ดูบัวในสระ']); });
      { const p = at(M0.garden, 4.5, 2.4); objs.push([p.x + p.y, put(K.benchX('#c99059'), p.x, p.y)]); catSpots.push({ x: p.x, y: p.y + 0.5, z: 0, pose: 'sleep', access: accP(p) }); } }
    // ---- สะพาน: ราวไม้ + จุดยืนชมวิว ----
    M.bridges.forEach((run, bi) => {
      run.forEach((p0, q) => {
        const last = q === run.length - 1, p = p0, pa = last ? run[q - 1] || p0 : p0, p2 = last ? p0 : run[q + 1], tl = Math.hypot(p2.x - pa.x, p2.y - pa.y) || 1, nx = -(p2.y - pa.y) / tl, ny = (p2.x - pa.x) / tl;
        if (q % 2 === 0) for (const s of [-1, 1]) { const x = p.x + nx * (RW + SW - 0.05) * s, y = p.y + ny * (RW + SW - 0.05) * s; objs.push([x + y, put(railPost(), x, y)]); }
        if (q === Math.floor(run.length / 2)) for (const s of [-1, 1]) spots.push({ key: 'yard', x: p.x + nx * (RW + 0.05) * s, y: p.y + ny * (RW + 0.05) * s, z: 0, mode: 'stand', say: ['🌉 ยืนชมแม่น้ำบนสะพาน', '🐟 ปลาว่ายใต้สะพาน', '🍃 ลมริมน้ำเย็นสบาย'], access: [{ x: p.x, y: p.y }] });
      });
    });
    // ---- ไฟถนน ----
    for (const L of M.roads) {
    for (let arc = 3, q = 0; arc < L.len - 2; arc += 7.5, q++) {
      const k = Math.floor(arc / 0.5), p = L.pts[k], p2 = L.pts[(k + 1) % L.pts.length], tl = Math.hypot(p2.x - p.x, p2.y - p.y) || 1;
      const s = q % 2 ? 1 : -1, x = p.x - (p2.y - p.y) / tl * (RW + SW + 0.1) * s, y = p.y + (p2.x - p.x) / tl * (RW + SW + 0.1) * s;
      const gi = Math.floor((x - M.GX0) / CELL), gj = Math.floor((y - M.GY0) / CELL), kk = gj * M.GW + gi;
      if (kk >= 0 && kk < M.vd.length && (M.vd[kk] < RIVW + 0.4 || M.rd[kk] < RW + SW - 0.15)) continue;
      objs.push([x + y, put(K.lampPost(), x, y)]); lamps.push({ x, y });
    }
    }
    // ---- ต้นไม้ ----
    for (const t of M.trees) objs.push([t.x + t.y, put(t.kind === 'cherry' ? cherrySprite(t.s) : treeSprite(t.kind, t.s), t.x, t.y)]);
    // ---- รวมเป็นภาพ ----
    svg += flat;
    for (const o of objs) obj(o[0], o[1], o[2] || '');
    layout.spots = spots;
    layout.catSpots = [...catSpots, ...Object.values(layout.zones).flatMap((z) => z.catSpots || [])];
    layout.wander = M.nodes.filter((_, k) => k % 3 === 0).map((n) => ({ x: n.x, y: n.y }));
    layout.yard = { fire: { x: plaza.x, y: plaza.y }, pond: { x: lake.x, y: lake.y, rx: lake.rx, ry: lake.ry } };
    layout.route = makeRoute(M);
    OBJS.sort((a, b) => a.d - b.d);
    svg += `<g id="objs">${OBJS.map((o) => o.svg).join('')}</g>`;
    // แสงตามเวลา · ไฟถนน · ระยิบน้ำ · กลีบซากุระปลิว
    if (ph.a) { const [, ay2] = P(M.IX0, M.IY0), [bx2] = P(M.IX1, M.IY0), [, by2] = P(M.IX1, M.IY1), [cx2] = P(M.IX0, M.IY1); svg += `<rect class="tint" x="${cx2 - 60}" y="${ay2 - 320}" width="${bx2 - cx2 + 120}" height="${by2 - ay2 + 420}" fill="${ph.tint}" opacity="${ph.a}" pointer-events="none"/>`; }
    if (night) for (const l of lamps) { const [lx, ly] = P(l.x, l.y, 0); svg += `<ellipse class="lampglow" cx="${Math.round(lx)}" cy="${Math.round(ly)}" rx="40" ry="20" fill="url(#lampG)" pointer-events="none"/>`; }
    let fx = '';
    for (let k = 0; k < 14; k++) { const a = hash(k, 1, 81) * Math.PI * 2, rr = 0.3 + hash(k, 2, 81) * 0.85, [sx, sy] = P(lake.x + Math.cos(a) * lake.rx * rr * 0.9, lake.y + Math.sin(a) * lake.ry * rr * 0.9, 0); fx += `<rect class="shimmer" x="${Math.round(sx)}" y="${Math.round(sy)}" width="${4 + (k % 3) * 2}" height="1" fill="#ffffff" style="animation-delay:${(-hash(k, 3, 81) * 3).toFixed(1)}s"/>`; }
    const cherries = M.trees.filter((t) => t.kind === 'cherry');
    for (let k = 0; k < 26 && cherries.length; k++) { const t = cherries[k % cherries.length], [px, py] = P(t.x + (hash(k, 4, 81) - 0.5) * 2, t.y + (hash(k, 5, 81) - 0.5) * 2, 3 + hash(k, 6, 81) * 1.5); fx += `<rect class="petal" x="${Math.round(px)}" y="${Math.round(py)}" width="3" height="2" fill="${k % 3 ? '#ffc7da' : '#ffffff'}" style="animation-delay:${(-hash(k, 7, 81) * 16).toFixed(1)}s;animation-duration:${(12 + hash(k, 8, 81) * 8).toFixed(1)}s"/>`; }
    svg += `<g style="pointer-events:none">${fx}</g>`;
    svg += state.rooms.map((r) => r._sign || '').join('');
    svg += '<g id="bubbles" style="pointer-events:none"></g>';
    layout.sig = 'meadow|' + M.q + '|' + key + '|' + rooms.map((r) => r.id).join('|');
    return svg;
  };
})();
