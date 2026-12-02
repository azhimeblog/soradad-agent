// ===== ฉาก 🎤 ห้อง KTV: เวทีคาราโอเกะ + จอเนื้อเพลง · บาร์เครื่องดื่ม · ลำโพงประจำห้อง · ไฟดิสโก้ =====
// ใช้โครงอาคารเดียวกับฉากเมือง (CITY) — ไฟล์นี้มีจานสี (KTV_M / KTV_T) และของประกอบฉากที่ office.js เรียกเมื่อ SCENE === 'ktv'
window.KTV_M = {
  floorEdge: '#ff4fa3', zoneMix: '#241432', zoneBorder: '#000000', kitSeam: '#4a2a52', kitTile: '#2a1834', gymEdge: '#ffc24a', gymSpeck: '#5a2f6e', gymMat: '#3a1c4c',
  flSeam: '#ff4fa3', fl: ['#2b1a38', '#271733', '#301d3f'], plank: [1, 1], neon: true, seam: '#42284f', spark: '#ffc24a', quilt: true, tint: 0.35,
  curb: '#ffc24a', zebra: '#e9d7f2', lane: '#ff4fa3', asphalt: ['#17111f', '#1d1627'], poolRim: '#ff4fa3', water: ['#5a1f7a', '#7a2c9c', '#ff9bd0'],
  pathSeam: '#ffc24a', path: '#35213f', plazaSeam: '#3a2746', plaza: ['#231730', '#1f142a', '#281a36'], slab: ['#35213f', '#ff4fa3', '#24172f', '#1c1226'],
  viewB: ['#2a1a3c', '#33204a', '#22152f', '#3b2552'], sky: ['#3a1850', '#1f1030'], skyN: ['#1f0f30', '#0e0718'], viewLit: '#ffc24a', viewDark: '#1a1026', viewBN: '#140b1e',
  frame: '#120a1a', base: '#ffc24a', wall: ['#4a1f3f', '#51233f'], wallTop: '#6a2f52', wallEnd: '#32142b', signBg: '#180c20', signEdge: '#ffc24a', band: '#ff4fa3',
  bld: ['#2a1a3c', '#33204a', '#22152f', '#3b2048', '#2c1c44', '#3a1d3d'], bldWin: '#4a3360', bldGlass: ['#33204a', '#7a4a9c'], bldLit: '#8a6440', bldLit2: '#7a3068', bldDark: '#140b1e', alwaysNight: true,
  metal: '#5b4468', wood: ['#7a3150', '#6c2a46', '#54203a', '#43192e'], treeLeaf: ['#5a1f6e', '#8a2f8f', '#d04fa8', '#ff9bd0'], planter: ['#3f2850', '#321f40', '#271833'],
  cars: ['#f2e9f7', '#1c1424', '#c22f4f', '#ffc24a', '#6a4a9c'], lampLight: '#ffc24a', umbrella: ['#c22f6a', '#9c2455', '#ffc24a'], postSign: '#c22f6a', postText: 'KTV ➜',
  brand: '#ffc24a', sub: '#ff9bd0', subText: 'KARAOKE · PRIVATE ROOMS', glow: '#ff9bd0', winGlow: '#ff9bd0',
  say: { cafe: ['🍹 จิบม็อกเทลหน้าร้าน', '🍟 เฟรนช์ฟรายส์มาแล้ว'], cafe2: ['🎶 เลือกเพลงต่อไปดีกว่า', '💬 คุยงานนอกห้องซ้อม'], bench: ['🌃 ออกมารับลมแป๊บ', '📱 เช็คข้อความหน่อย'], pool: ['⛲ น้ำพุเปลี่ยนสีสวยจัง', '📸 ถ่ายรูปกับไฟนีออน'], plant: ['🪴 ต้นไม้เรืองแสง', '✨ มุมนี้ถ่ายรูปสวย'], seat: ['🎧 พักเสียงก่อน', '😌 นั่งพักหู'] },
};
window.KTV_T = {
  leg: '#ffc24a', drawer: { top: '#4a2a52', L: '#3a2042', R: '#2c1833', line: '#ffc24a' }, deskTop: ['#2a1834', '#24142d'], deskL: '#ff4fa3', deskR: '#b8357a', pot: '#4a2a52',
  shelf: { top: '#2a1834', R: '#1c1024', frame: '#2a1834', board: '#ff4fa3', gap: '#120a1a' }, books: ['#ff4fa3', '#ffc24a', '#7ad7ff', '#a06bff', '#ff8a5a', '#e9d7f2', '#c22f4f', '#5fd6a0'],
  plantPot: { top: '#120a1a', L: '#4a2a52', R: '#32203c' },
  counter: { top: '#2a1834', L: '#5c2342', R: '#4c1c38', R2: '#ffc24a', slab: '#f0dfc0' }, fridge: { top: '#2a1834', L: '#24142d', R: '#1c1024', line: '#ff4fa3' },
  sofa: ['#8a1f4a', '#a82a5c', '#ffc24a', '#e9d7f2', '#6a4a9c'], sign: ['#180c20', '#ffc24a', '#ffe9c4'],
};

// ---------- จอคาราโอเกะบนผนัง (แทนหน้าต่าง) ----------
function ktvScreenPx(u, t, seed) { // u, t = 0..1 ในจอ
  if (t < 0.36 && t > 0.1) { // แถบเนื้อเพลง 2 บรรทัด: ท่อนที่ร้องแล้วเป็นสีทอง
    const row = t > 0.24 ? 0 : 1, ft = (t - (row ? 0.1 : 0.24)) / 0.12;
    if (ft > 0.2 && ft < 0.75 && u > 0.12 + row * 0.1 && u < 0.88 - row * 0.06) {
      const w = Math.floor(u * 26);
      if (hash(w, row, seed) > 0.22) return row === 0 && u < 0.56 ? '#ffc24a' : '#ffffff';
    }
  }
  const sun = Math.hypot((u - 0.5) * 1.5, t - 0.6);
  if (sun < 0.17) return Math.floor(t * 40) % 4 === 0 && t < 0.6 ? '#c2357f' : '#ffd98a';
  if (t < 0.46) return t > 0.43 ? '#ff9bd0' : '#3a1a66';
  return t > 0.8 ? '#4a1f7a' : t > 0.62 ? '#8a2f8f' : '#d04f8f';
}
// ผนังบุนวมลายข้าวหลามตัด หมุดทอง
function ktvQuiltPx(u, z, base) {
  const a = (u * 1.6 + z * 1.6) % 1, b = (u * 1.6 - z * 1.6 + 40) % 1;
  if (a < 0.09 && b < 0.09) return '#ffc24a';
  if (a < 0.07 || b < 0.07) return sh(base, -0.35);
  return a > 0.82 || b > 0.82 ? sh(base, 0.12) : base;
}

// ---------- ของแต่ละห้อง ----------
const KC3 = (c) => ({ top: c, L: sh(c, -0.12), R: sh(c, -0.26) });
function ktvSpeaker(h, seed) { // ตู้ลำโพงคู่ + จอเล็กตรงกลาง (สูงตามจำนวนไฟล์ เหมือนชั้นหนังสือในฉากอื่น)
  return W(`k-spk|${h.toFixed(2)}|${seed % 3}`, E(0, 0, 0, 1.3, 0.5, h), (R) => {
    R.box(0, 0, 0, 1.3, 0.5, h, {
      top: '#3a2446', R: '#1c1024', L: (x, y, z) => {
        if (x < 0.04 || x > 1.26 || z > h - 0.05) return ['#ff4fa3', '#ffc24a', '#7ad7ff'][seed % 3];
        const n = Math.max(1, Math.floor(h / 0.6)), lv = Math.min(n - 1, Math.floor(z / (h / n))), cz = (lv + 0.5) * (h / n);
        for (const cx of [0.35, 0.95]) { const r = Math.hypot(x - cx, z - cz); if (r < 0.07) return '#ffc24a'; if (r < 0.2) return '#43305a'; if (r < 0.25) return '#8a7a9c'; }
        return '#20132b';
      },
    });
  });
}
function ktvTable(seed) { // โต๊ะกลมเล็ก + เครื่องดื่ม + ป๊อปคอร์น
  return W(`k-tbl|${seed % 3}`, E(-0.45, -0.45, 0, 0.45, 0.45, 1.1), (R) => {
    R.box(-0.05, -0.05, 0, 0.1, 0.1, 0.62, '#ffc24a', { edge: false });
    const [x, y] = R.p(0, 0, 0.64); R.ellipse(x, y, 12, 6, (i, j, nx, ny) => (nx * nx + ny * ny > 0.74 ? '#ff4fa3' : '#3a2446'));
    const glass = (dx, dy, c) => { const [a, b] = R.p(dx, dy, 0.66); R.rect(Math.floor(a) - 1, Math.floor(b) - 6, 3, 6, c); R.rect(Math.floor(a) - 1, Math.floor(b) - 6, 3, 1, '#ffffff'); R.set(Math.floor(a) + 2, Math.floor(b) - 8, '#ffc24a'); };
    glass(-0.2, 0.05, ['#ff8a5a', '#7ad7ff', '#5fd6a0'][seed % 3]); glass(0.12, -0.2, '#ff9bd0');
    const [p, q] = R.p(0.16, 0.18, 0.66); R.rect(Math.floor(p) - 2, Math.floor(q) - 4, 5, 4, (i) => (i % 2 ? '#ffffff' : '#c22f4f')); R.px([[Math.floor(p) - 2, Math.floor(q) - 5], [Math.floor(p), Math.floor(q) - 6], [Math.floor(p) + 2, Math.floor(q) - 5]], '#ffe9a8');
  });
}

// ---------- เวทีหลังร้าน (แทนมุมออกกำลังกาย) ----------
function ktvStage(FW, objs) {
  const spots = [], acc = (x) => [{ x, y: aisleY(0) }];
  const kinds = ['stage', 'booth', 'dj', 'booth'];
  // คอนโดแมวทรงตู้ลำโพง มุมซ้าย
  objs.push([X0 + 1.05, put(W('k-cat', E(0, 0, 0, 1.1, 1.1, 2.3), (R) => {
    R.box(0.05, 0.05, 0, 1.0, 1.0, 1.1, { top: '#8a1f4a', L: (x, y, z) => { const r = Math.hypot(x - 0.55, z - 0.55); return r < 0.12 ? '#ffc24a' : r < 0.34 ? '#43305a' : r < 0.4 ? '#8a7a9c' : '#20132b'; }, R: '#1c1024' });
    R.box(0.2, 0.2, 1.1, 0.7, 0.7, 0.95, { top: '#a82a5c', L: (x, y, z) => { const r = Math.hypot(x - 0.55, z - 1.55); return r < 0.08 ? '#ffc24a' : r < 0.24 ? '#43305a' : '#20132b'; }, R: '#1c1024' });
  }), X0 - 0.4, 0.35, 0)]);
  const ca = [{ x: X0 + 0.15, y: 1.75 }, { x: X0 + 0.15, y: aisleY(0) }];
  const catSpots = [{ x: X0 + 0.15, y: 0.9, z: 2.1, pose: 'sleep', access: ca }, { x: X0 + 0.55, y: 1.3, z: 1.12, pose: 'sit', access: ca }];
  const SING = ['🎤 ท่อนฮุกมาแล้ว!', '🎶 เพลงนี้ของเรา', '🎤 ขออีกเพลงนะ', '🎵 ลา ล้า ลา~'];
  let x = X0 + 1.4, k = 0;
  while (x + 3.2 < FW - 0.3) {
    const kind = kinds[k++ % kinds.length];
    if (kind === 'stage') { // เวทียกพื้น ขอบไฟ + ขาไมค์ 2 ตัว
      objs.push([x + 0.6, put(W('k-stage', E(0, 0, 0, 3.2, 1.6, 0.3), (R) => {
        R.box(0, 0, 0, 3.1, 1.55, 0.22, { top: (a, b) => (Math.min(a, b, 3.1 - a, 1.55 - b) < 0.07 ? '#ffc24a' : (Math.floor(a * 3) + Math.floor(b * 3)) % 2 ? '#6a2f7a' : '#5a2669'), L: (a) => (Math.floor(a * 8) % 2 ? '#ffe9a8' : '#c22f6a'), R: (a, b) => (Math.floor(b * 8) % 2 ? '#e0c27a' : '#962452') });
      }, false), x, 0.15)]);
      const mic = W('k-mic', E(-0.2, -0.2, 0, 0.2, 0.2, 1.5), (R) => { R.box(-0.14, -0.14, 0, 0.28, 0.28, 0.04, '#8a7a9c'); R.box(-0.025, -0.025, 0.04, 0.05, 0.05, 1.05, '#c9bcd6', { edge: false }); const [a, b] = R.p(0, 0, 1.16); R.ball(a, b, 2.4, 2.6, '#ffc24a'); });
      for (const dx of [0.85, 2.25]) {
        objs.push([x + dx + 1.45, put(mic, x + dx + 0.2, 1.3, 0.22)]);
        spots.push({ key: 'gym', x: x + dx, y: 0.9, z: 0.24, mode: 'sing', say: SING, access: acc(x + dx) });
      }
    } else if (kind === 'booth') { // โซฟากำมะหยี่ + โต๊ะยาว
      objs.push([x + 0.5, put(W('k-booth', E(0, 0, 0, 3.0, 0.8, 1.2), (R) => {
        R.box(0, 0, 0, 2.9, 0.25, 1.05, { top: '#c2406f', L: (a, b, z) => ((a * 2.5) % 1 < 0.06 ? '#6a1838' : z > 0.96 ? '#ffc24a' : '#9c2855'), R: '#6a1838' });
        R.box(0, 0.25, 0, 2.9, 0.5, 0.42, { top: (a) => (a % 0.97 < 0.04 ? '#7a1f42' : '#b8346a'), L: '#8a2249', R: '#6a1838' });
        R.box(0, 0.25, 0.42, 0.22, 0.5, 0.24, KC3('#a82a5c')); R.box(2.68, 0.25, 0.42, 0.22, 0.5, 0.24, KC3('#a82a5c'));
      }), x, 0.1)]);
      objs.push([x + 1.45 + 1.4, put(W('k-long', E(0, 0, 0, 1.7, 0.5, 0.8), (R) => {
        for (const a of [0.08, 1.5]) R.box(a, 0.18, 0, 0.1, 0.12, 0.36, '#ffc24a', { edge: false });
        R.box(0, 0, 0.36, 1.68, 0.46, 0.06, { top: '#3a2446', L: '#ff4fa3', R: '#b8357a' });
        [[0.25, '#7ad7ff'], [0.55, '#ffc24a'], [1.4, '#ff8a5a']].forEach(([a, c]) => { const [p, q] = R.p(a, 0.2, 0.42); R.rect(Math.floor(p) - 1, Math.floor(q) - 5, 3, 5, c); R.rect(Math.floor(p) - 1, Math.floor(q) - 5, 3, 1, '#ffffff'); });
        const [p, q] = R.p(0.95, 0.22, 0.42); R.ellipse(p, q - 1, 6, 3, '#e9d7f2'); R.px([[-3, -2], [-1, -3], [1, -2], [3, -3], [0, -4]].map(([a, b]) => [Math.floor(p) + a, Math.floor(q) + b]), '#ff6b6b'); R.px([[-2, -3], [2, -2], [0, -2]].map(([a, b]) => [Math.floor(p) + a, Math.floor(q) + b]), '#5fd6a0');
      }), x + 0.6, 1.2)]);
      spots.push({ key: 'gym', x: x + 0.75, y: 0.62, z: 0.42, mode: 'relax', say: ['📖 เลือกเพลงจากสมุด', '👏 ร้องเพราะมาก!'], access: [{ x: x + 0.25, y: 1.2 }, { x: x + 0.25, y: aisleY(0) }] });
      spots.push({ key: 'gym', x: x + 2.15, y: 0.62, z: 0.42, mode: 'relax', say: ['🍿 ขอป๊อปคอร์นหน่อย', '🎶 เพลงนี้ชอบมาก'], access: [{ x: x + 2.65, y: 1.2 }, { x: x + 2.65, y: aisleY(0) }] });
    } else { // บูธดีเจ
      objs.push([x + 1.5 + 1.5, put(W('k-dj', E(0, 0, 0, 2.6, 0.8, 1.4), (R) => {
        R.box(0, 0, 0, 2.5, 0.7, 0.85, { top: '#2a1834', L: (a, b, z) => { const n = Math.floor(a * 7), v = 0.12 + hash(n, 2, 5) * 0.62; return (a * 7) % 1 < 0.25 ? '#180c20' : z < v ? (z > 0.55 ? '#ff4fa3' : z > 0.3 ? '#ffc24a' : '#5fd6a0') : '#20132b'; }, R: '#1c1024' });
        for (const a of [0.55, 1.95]) { const [p, q] = R.p(a, 0.35, 0.87); R.ellipse(p, q, 9, 4.6, (i, j, nx, ny) => { const r = nx * nx + ny * ny; return r < 0.08 ? '#ffc24a' : r > 0.8 ? '#8a7a9c' : '#120a1a'; }); }
        R.box(1.08, 0.15, 0.85, 0.35, 0.4, 0.07, KC3('#5b4468'));
      }), x + 0.2, 1.0)]);
      spots.push({ key: 'gym', x: x + 1.45, y: 0.6, z: 0, mode: 'stand', say: ['🎧 เพลงต่อไปมาแล้ว', '🎚️ ปรับเบสนิดนึง'], access: [{ x: x + 3.0, y: 0.6 }, { x: x + 3.0, y: aisleY(0) }] });
    }
    x += 3.6;
  }
  return { spots, catSpots };
}

// ---------- ชั้นขวดเรืองแสงเหนือเคาน์เตอร์บาร์ (วางเพิ่มบนครัวเดิม) ----------
function ktvBar(objs) {
  const y = Y0 + 0.3;
  objs.push([0.7 + y, put(W('k-bar', E(0, 0, 1.75, 0.35, 2.4, 2.9), (R) => {
    for (const z of [1.8, 2.3]) {
      R.box(0, 0, z, 0.32, 2.4, 0.05, { top: '#ffe9c4', L: '#ff4fa3', R: '#ff4fa3' });
      for (let n = 0; n < 9; n++) { const c = ['#5fd6a0', '#ffc24a', '#ff8a5a', '#7ad7ff', '#e9d7f2', '#c22f4f'][(n * 5 + (z > 2 ? 2 : 0)) % 6]; R.box(0.12, 0.14 + n * 0.25, z + 0.05, 0.1, 0.11, 0.2 + hash(n, z * 10, 3) * 0.08, c, { edge: false }); R.box(0.15, 0.17 + n * 0.25, z + 0.28, 0.05, 0.05, 0.09, sh(c, 0.35), { edge: false }); }
    }
  }), 0.02, y)]);
}

// ---------- ไฟดิสโก้ ลูกบอลกระจก และลำแสงเวที ----------
function ktvAmbient(FW, FD) {
  const cols = ['#ff4fa3', '#ffc24a', '#7ad7ff', '#a06bff', '#5fd6a0'];
  let g = `<defs>${cols.map((c, k) => `<radialGradient id="kd${k}"><stop offset="0" stop-color="${c}" stop-opacity=".5"/><stop offset=".7" stop-color="${c}" stop-opacity=".16"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs><g class="kdisco">`;
  for (let k = 0; k < 14; k++) {
    const [x, y] = P(X0 + hash(k, 1, 61) * (FW - X0 - 1), 1 + hash(k, 2, 61) * (FD - 2), 0);
    g += `<ellipse cx="${Math.round(x)}" cy="${Math.round(y)}" rx="30" ry="15" fill="url(#kd${k % 5})" style="animation-delay:${(-hash(k, 3, 61) * 9).toFixed(1)}s"/>`;
  }
  // ลำแสงจากเพดานลงเวที
  for (let k = 0, x = X0 + 2.9; x < FW - 1; x += 3.6, k++) g += `<polygon class="kbeam" style="animation-delay:${-k * 0.9}s" points="${pts([[x, 0.05, WALL_H], [x - 0.9, 0.9, 0.2], [x + 0.9, 0.9, 0.2]])}" fill="${cols[k % 5]}"/>`;
  g += '</g>';
  // ลูกบอลดิสโก้แขวนเหนือเวที
  const ball = sprite('ktv|ball', () => { const R = new Raster(30, 30, -15, -15); R.ellipse(15, 15, 11, 11, (i, j, nx, ny) => { const c = hash(i >> 1, j >> 1, 71); return (i + j) % 4 === 0 && c < 0.3 ? '#ffffff' : c < 0.2 ? '#ff9bd0' : c < 0.35 ? '#7ad7ff' : nx + ny > 0.5 ? '#6d6484' : nx + ny < -0.4 ? '#e6def0' : '#a99fbd'; }); R.outline(0.5); return R; });
  for (let x = X0 + 2.9; x < FW - 1; x += 10.8) { const [bx, by] = P(x, 0.8, 4.3), [, ty] = P(x, 0.8, 5.3); g += `<line x1="${Math.round(bx)}" y1="${Math.round(ty)}" x2="${Math.round(bx)}" y2="${Math.round(by)}" stroke="#8a7a9c"/>` + put(ball, x, 0.8, 4.3); }
  return `<g pointer-events="none">${g}</g>`;
}
