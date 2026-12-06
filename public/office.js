// ===== โฮมออฟฟิศบ้านไม้กลางป่า — พิกเซลไอโซเมตริก =====
// ใช้ของจาก app.js: state, P, poly, pts, track, HFT, esc, roomStatus, fit, applyVB, drag, openRoom, addRoom, updateChips, $
// พิกัดโลก: ผนังไม้ซุงด้านหลัง (y=0) มีมุมออกกำลังกาย · ผนังซ้าย (x=0) มีครัว · ด้านหน้า = ลานหญ้า/กองไฟ/บ่อน้ำ · รอบๆ = ป่า
const ZW = 6, ZD = 5, AIS = 1.4, X0 = 3.2, Y0 = 3.2, WALL_H = 3.0;
const layout = { cols: 2, rows: 1, FW: 10, FD: 10, zones: {}, spots: [], catSpots: [], wander: [], sig: '', yard: null };
const aisleY = (k) => Y0 + k * (ZD + AIS) - AIS / 2;
const aisleX = (j) => X0 + j * (ZW + AIS) - AIS / 2;
const zoneOf = (i, cols) => { const col = i % cols, row = Math.floor(i / cols); return { col, row, zx: X0 + col * (ZW + AIS), zy: Y0 + row * (ZD + AIS) }; };
const { Raster, sprite, sh, mix, hash, noise, dith } = PIX;

// ---------- ธีมฉาก: 🌲 บ้านไม้กลางป่า / 🏙️ ออฟฟิศมินิมอลใจกลางเมือง (จำใน localStorage 'oa-scene') ----------
const SCENES = [{ id: 'forest', icon: '🌲', name: 'บ้านไม้กลางป่า' }, { id: 'city', icon: '🏙️', name: 'ออฟฟิศมินิมอลกลางเมือง' }, { id: 'hospital', icon: '🏥', name: 'โรงพยาบาล' }, { id: 'scifi', icon: '🚀', name: 'ไซไฟโลกอนาคต' }, { id: 'ktv', icon: '🎤', name: 'ห้อง KTV' }, { id: 'town', icon: '🏘️', name: 'เมืองเล็กน่ารัก' }, { id: 'meadow', icon: '🌸', name: 'เมืองธรรมชาติ' }, { id: 'cathouse', icon: '🐱', name: 'บ้านออฟฟิศแมว' }, { id: 'market', icon: '🏜️', name: 'หอการค้าทะเลทราย' }, { id: 'plaza', icon: '🏰', name: 'ลานเมืองหลวง (MMO)' }];
let SCENE = (() => { try { const s = localStorage.getItem('oa-scene'); return SCENES.some((x) => x.id === s) ? s : 'forest'; } catch (e) { return 'forest'; } })();
document.documentElement.dataset.scene = SCENE;
// ฉากแบบ "อาคารสมัยใหม่" (เมือง/โรงพยาบาล/ไซไฟ/KTV — จานสี KTV อยู่ใน ktv.js) ใช้ผังและโค้ดวาดชุดเดียวกัน ต่างกันที่จานสี M() และของประกอบฉาก
const CITY = () => SCENE !== 'forest';
const MP = {
  city: {
    floorEdge: '#9a978f', zoneMix: '#efeeea', zoneBorder: '#6b6e75', kitSeam: '#cfcdc6', kitTile: '#f3f2ee', gymEdge: '#45484f', gymSpeck: '#73767d', gymMat: '#5e6168',
    flSeam: '#c7b394', fl: ['#e6d6bd', '#e0cfb3', '#eadcc5'], plank: [2.2, 4],
    curb: '#d4d3cd', zebra: '#ecebe6', lane: '#e8c547', asphalt: ['#3b3e45', '#45484f'], poolRim: '#e4e2dc', water: ['#5b8fa8', '#6c9fb6', '#a9d3e4'],
    pathSeam: '#8e8c86', path: '#a9a7a1', plazaSeam: '#b9b7b0', plaza: ['#d8d6cf', '#d1cfc8', '#dedcd6'], slab: ['#cfcdc6', '#7d7b75', '#a19f98', '#96948d'],
    viewB: ['#b9c1cb', '#a7b0bb', '#c9cfd6', '#9ea8b4'], sky: ['#e4f1f8', '#cfe6f3'], skyN: ['#2a3456', '#1d2440'], viewLit: '#ffd88a', viewDark: '#2d3444', viewBN: '#232a38',
    frame: '#26282d', base: '#d6d4cf', wall: ['#f4f3f0', '#ecebe7'], wallTop: '#d3d1cb', wallEnd: '#e4e2dd', signBg: '#2f3236', signEdge: '#1f2125',
    bld: ['#d9d6cf', '#b9bec6', '#9aa3ad', '#e8e4dc', '#7d8794', '#c7c1b6'], bldWin: '#8fa2b4', bldGlass: ['#93aec2', '#cfe3ef'], bldLit: '#ffd88a', bldDark: '#2a3142',
    metal: '#2b2d33', wood: ['#c9a77c', '#b8936a', '#9c7a55', '#8a6a48'], treeLeaf: ['#3e6b4a', '#4f8158', '#6a9a66', '#8fb985'], planter: ['#b9b7b0', '#9e9c95', '#87857f'],
    cars: ['#e9e8e4', '#2f3236', '#c8473f', '#5b7fa6', '#b9bec6'], lampLight: '#f7f1d8', umbrella: ['#f4f3ef', '#e4e2dc', '#cfcdc6'], postSign: '#3f7a5a', postText: 'METRO ➜',
    brand: '#f4f3f0', sub: '#b9bcc2', subText: 'MINIMAL OFFICE · CITY CENTER', glow: '#ffe7a8', winGlow: '#ffe6b0',
    say: { cafe: ['☕ จิบลาเต้หน้าออฟฟิศ', '🥐 พักเบรกครัวซองต์'], cafe2: ['☕ อเมริกาโน่เย็นแก้วนึง', '💬 คุยงานนอกรอบ'], bench: ['🏙️ วิวเมืองดีจัง', '📱 เช็คอีเมลแป๊บ'], pool: ['⛲ ฟังเสียงน้ำพุ', '📸 ถ่ายรูปวิวเมือง'], plant: ['🌿 รดน้ำต้นไม้', '🪴 ต้นไม้งามดี'], seat: ['📱 นั่งเช็คข่าว', '🍃 ลมเย็นสบาย'] },
  },
  hospital: {
    floorEdge: '#a9c4c0', zoneMix: '#f4f8f7', zoneBorder: '#2f9c8f', kitSeam: '#d5e3e1', kitTile: '#f7fbfa', gymEdge: '#3f6f8f', gymSpeck: '#8fc0dc', gymMat: '#5b93b8',
    flSeam: '#cfdedb', fl: ['#e9f1ef', '#e3ece9', '#eef4f2'], plank: [1.5, 1.5],
    curb: '#d8dcdb', zebra: '#f1f3f2', lane: '#ffffff', asphalt: ['#41464b', '#4a5056'], poolRim: '#e7eceb', water: ['#4f9fb8', '#62b2c9', '#b4e2ee'],
    pathSeam: '#a6b4b1', path: '#c4cfcc', plazaSeam: '#c3cdca', plaza: ['#e1e8e6', '#dae2e0', '#e8eeec'], slab: ['#d5dbd9', '#8a9593', '#aab5b2', '#9faaa7'],
    viewB: ['#d7e3e2', '#c3d4d6', '#e5ecec', '#b9cdd1'], sky: ['#e6f4fb', '#cbe8f6'], skyN: ['#263a58', '#1a2742'], viewLit: '#fff1c4', viewDark: '#2c3b4c', viewBN: '#22303f',
    frame: '#5f8fa0', base: '#2f9c8f', wall: ['#f8fbfb', '#eef5f4'], wallTop: '#d6e2e0', wallEnd: '#e6eeec', signBg: '#ffffff', signEdge: '#2f9c8f', band: '#7fcfc3',
    bld: ['#f2f5f4', '#e4ecec', '#d9e6e8', '#f6f8f7', '#cfdcdf', '#eaf0ef'], bldWin: '#8fbfd2', bldGlass: ['#8ec3d8', '#d6eef6'], bldLit: '#fff1c4', bldDark: '#2c3b4c',
    metal: '#7d8c93', wood: ['#9fd3ca', '#8cc7bd', '#6fae9f', '#5f9a8c'], treeLeaf: ['#3e7a5a', '#4f9268', '#6aad7a', '#9bd29e'], planter: ['#d9e1df', '#c2ccca', '#aeb9b6'],
    cars: ['#ffffff', '#ffffff', '#e9eef0', '#5b7fa6', '#dfe5e7'], lampLight: '#fffbe6', umbrella: ['#ffffff', '#eaf3f2', '#2f9c8f'], postSign: '#d64545', postText: 'ER ➜',
    brand: '#2f9c8f', sub: '#7aa9a3', subText: 'CITY HOSPITAL · MEDICAL WING', glow: '#e8fbff', winGlow: '#dff7ff', cross: '#e04848', ambulance: true,
    say: { cafe: ['☕ พักกาแฟหลังเข้าเวร', '🍞 กินขนมปังรองท้อง'], cafe2: ['💊 เช็คตารางยา', '📋 อัปเดตชาร์ตคนไข้'], bench: ['🌤️ ออกมารับลมแป๊บ', '📱 โทรถามญาติคนไข้'], pool: ['⛲ ฟังเสียงน้ำพุผ่อนคลาย', '🧘 หายใจลึกๆ'], plant: ['🌿 ดูแลสวนบำบัด', '🪴 ต้นไม้ช่วยให้สดชื่น'], seat: ['🩺 พักขาแป๊บ', '🍃 อากาศดีจัง'] },
  },
  scifi: {
    floorEdge: '#00e5ff', zoneMix: '#141a28', zoneBorder: '#000000', kitSeam: '#3a4560', kitTile: '#1c2334', gymEdge: '#ff3df0', gymSpeck: '#6a2b7a', gymMat: '#2a1638',
    flSeam: '#21d4fd', fl: ['#1a2030', '#171c2b', '#1d2436'], plank: [1, 1], neon: true,
    curb: '#00e5ff', zebra: '#ff3df0', lane: '#00e5ff', asphalt: ['#0d1018', '#12161f'], poolRim: '#00e5ff', water: ['#0b5f8a', '#1286b8', '#7ff3ff'],
    pathSeam: '#00e5ff', path: '#232b3d', plazaSeam: '#2a3550', plaza: ['#161b28', '#131824', '#1a2030'], slab: ['#232b3d', '#00e5ff', '#1b2232', '#151a26'],
    viewB: ['#1a2238', '#222b45', '#141a2c', '#2a2f52'], sky: ['#3a1d5c', '#1c1240'], skyN: ['#120a2a', '#06040f'], viewLit: '#00e5ff', viewDark: '#151026', viewBN: '#0d0a1c', stars: true,
    frame: '#00e5ff', base: '#ff3df0', wall: ['#1d2333', '#20283a'], wallTop: '#2a3350', wallEnd: '#161c2a', signBg: '#0b0f18', signEdge: '#00e5ff', band: '#00e5ff',
    bld: ['#1b2135', '#232a44', '#151a2c', '#2a2347', '#1e2a3e', '#291d3d'], bldWin: '#2a3a5a', bldGlass: ['#203250', '#3a7aa8'], bldLit: '#00e5ff', bldLit2: '#ff3df0', bldDark: '#0d1220', alwaysNight: true,
    metal: '#3a4560', wood: ['#2c3650', '#263048', '#1e2638', '#181f2e'], treeLeaf: ['#0b6f7a', '#0fa3b1', '#36e0e8', '#a5fbff'], planter: ['#2a3350', '#20283e', '#181f30'],
    cars: ['#c0c8dc', '#ff3df0', '#00e5ff', '#ffd23f', '#8a6bff'], hover: true, lampLight: '#00e5ff', umbrella: ['#2a3350', '#1e2638', '#00e5ff'], postSign: '#ff3df0', postText: 'SKYPORT ➜',
    brand: '#00e5ff', sub: '#ff7af5', subText: 'NEO-LAB · YEAR 2199', glow: '#7ff3ff', winGlow: '#7ff3ff',
    say: { cafe: ['🧃 เติมพลังงานนาโน', '🍜 ราเมนจากเครื่องสังเคราะห์'], cafe2: ['🛰️ เช็คสัญญาณดาวเทียม', '🤖 คุยกับ AI ผู้ช่วย'], bench: ['🌌 ดูยานบินผ่าน', '📡 อัปโหลดข้อมูล'], pool: ['💠 จ้องสระพลาสมา', '✨ แสงนีออนสวยจัง'], plant: ['🧬 ดูแลพืชเรืองแสง', '🌱 ไบโอแล็บโตดี'], seat: ['🎧 ฟังซินธ์เวฟ', '🔋 ชาร์จแบตตัวเอง'] },
  },
  ktv: window.KTV_M,
};
const M = () => MP[SCENE] || MP.city;
// สีเฟอร์นิเจอร์ของแต่ละธีม
const TH = {
  forest: {
    leg: '#7a4a2a', drawer: { top: '#9a6438', L: '#93603a', R: '#a86f43', line: '#5b3820' }, deskTop: ['#c48a55', '#b97f4b'], deskL: '#8a5631', deskR: '#734626', pot: '#c06b45',
    shelf: { top: '#9a6438', R: '#6e4425', frame: '#8a5631', board: '#6e4425', gap: '#3a2414' }, books: ['#e0505f', '#4d8bff', '#ffd23f', '#5fbf7a', '#b07cff', '#ff9f43', '#f4efe6', '#3d6b8f'],
    plantPot: { top: '#5a3a22', L: '#c06b45', R: '#9e5233' },
    counter: { top: '#e9e1d2', L: '#7da38f', R: '#6d927e', R2: '#557a66', slab: '#efe7d8' }, fridge: { top: '#a9e3cf', L: '#8fd6c0', R: '#7fc9b2', line: '#5aa58c' },
    sofa: ['#3f6b5a', '#4f8a72', '#ffb347', '#f4ece0', '#e0505f'], sign: ['#fff7e6', '#5b3820', '#3a2414'],
  },
  city: {
    leg: '#2b2d33', drawer: { top: '#f4f4f2', L: '#e4e4e1', R: '#d2d2ce', line: '#a9a9a4' }, deskTop: ['#f6f5f2', '#efeeea'], deskL: '#d8d7d2', deskR: '#c4c3be', pot: '#e6e4df',
    shelf: { top: '#f2f1ed', R: '#c9c8c3', frame: '#e6e5e1', board: '#cfcec9', gap: '#b9b8b2' }, books: ['#c9b8a6', '#8fa3b8', '#e8e3da', '#2f3640', '#a7b8a0', '#d7a58f', '#5b6672', '#f2efe9'],
    plantPot: { top: '#3d3a35', L: '#ecebe7', R: '#cfcdc8' },
    counter: { top: '#2f3236', L: '#f3f2ef', R: '#e2e1dd', R2: '#c9c8c3', slab: '#3a3d42' }, fridge: { top: '#dfe3e8', L: '#cfd4da', R: '#bfc5cc', line: '#8e959e' },
    sofa: ['#8a9099', '#a3a9b1', '#d7a58f', '#e8e3da', '#2f3640'], sign: ['#ffffff', '#2f3236', '#26282d'],
  },
  hospital: {
    leg: '#9aa9b0', drawer: { top: '#ffffff', L: '#eef4f4', R: '#dde8e8', line: '#a9c4c0' }, deskTop: ['#ffffff', '#f3f8f8'], deskL: '#dfe9e9', deskR: '#cbd9d9', pot: '#ffffff',
    shelf: { top: '#ffffff', R: '#d5e2e2', frame: '#eef4f4', board: '#cfdede', gap: '#dce8e8' }, books: ['#e04848', '#2f9c8f', '#ffffff', '#5b93b8', '#ffd23f', '#9fd3ca', '#f2b2b2', '#3f6f8f'],
    plantPot: { top: '#4a4038', L: '#ffffff', R: '#dfe9e9' },
    counter: { top: '#e9f3f2', L: '#2f9c8f', R: '#278578', R2: '#1f6e64', slab: '#ffffff' }, fridge: { top: '#ffffff', L: '#f1f6f6', R: '#dfe9e9', line: '#e04848' },
    sofa: ['#2f9c8f', '#4fb5a8', '#ffffff', '#e9f3f2', '#5b93b8'], sign: ['#ffffff', '#2f9c8f', '#1f5f57'],
  },
  scifi: {
    leg: '#00e5ff', drawer: { top: '#2a3350', L: '#20283e', R: '#181f30', line: '#00e5ff' }, deskTop: ['#232b40', '#1d2436'], deskL: '#151b2a', deskR: '#10151f', pot: '#2a3350',
    shelf: { top: '#2a3350', R: '#151b2a', frame: '#20283e', board: '#00e5ff', gap: '#0b0f18' }, books: ['#00e5ff', '#ff3df0', '#ffd23f', '#7cff6b', '#8a6bff', '#ff5a7a', '#c0c8dc', '#1286b8'],
    plantPot: { top: '#0b0f18', L: '#2a3350', R: '#1b2232' },
    counter: { top: '#0b0f18', L: '#232b40', R: '#1b2232', R2: '#00e5ff', slab: '#2a3350' }, fridge: { top: '#2a3350', L: '#20283e', R: '#181f30', line: '#ff3df0' },
    sofa: ['#2a1638', '#3d2152', '#ff3df0', '#00e5ff', '#8a6bff'], sign: ['#0b0f18', '#00e5ff', '#7ff3ff'],
  },
  ktv: window.KTV_T,
};
TH.town = { ...TH.city, sign: ['#ffffff', '#8b7cf6', '#2d2842'] };
TH.meadow = TH.town; // ฉากเมือง (town.js) ใช้ป้ายชื่อโทนพาสเทล
const T = () => TH[SCENE];
function setScene(id) {
  if (!SCENES.some((x) => x.id === id) || id === SCENE) return;
  SCENE = id; document.documentElement.dataset.scene = id;
  try { localStorage.setItem('oa-scene', id); } catch (e) {}
  sceneButtons();
  render();
}
function sceneButtons() {
  const cur = SCENES.find((x) => x.id === SCENE), next = SCENES[(SCENES.indexOf(cur) + 1) % SCENES.length];
  const b = document.getElementById('btnScene'); if (b) { b.textContent = cur.icon; b.title = `ฉาก: ${cur.name} — คลิกเพื่อเปลี่ยนเป็น ${next.name}`; }
  const s = document.getElementById('setScene'); if (s) s.innerHTML = SCENES.map((x) => `<button data-scene="${x.id}" class="${x.id === SCENE ? 'primary' : ''}">${x.icon} ${x.name}</button>`).join('');
}
// หน้าต่างอื่น (เช่น โหมดวอลเปเปอร์) เปลี่ยนฉาก → ตามกัน
window.addEventListener('storage', (e) => { if (e.key === 'oa-scene' && SCENES.some((x) => x.id === e.newValue) && e.newValue !== SCENE) { SCENE = e.newValue; document.documentElement.dataset.scene = SCENE; sceneButtons(); render(); } });

let OBJS = [];
const obj = (d, svg, attrs = '') => OBJS.push({ d, svg: `<g class="o" data-d="${d.toFixed(2)}" ${attrs}>${svg}</g>` });
const put = (s, wx, wy, wz = 0, extra = '') => { const [sx, sy] = P(wx, wy, wz); return `<image href="${s.url}" x="${s.x + Math.round(sx)}" y="${s.y + Math.round(sy)}" width="${s.w}" height="${s.h}" ${extra}/>`; };
const E = (x0, y0, z0, x1, y1, z1) => [[x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0], [x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1]];
// sprite ของเฟอร์นิเจอร์ วาดในพิกัดโลกเฉพาะที่ (จุดยึด 0,0,0) แล้ววางด้วย put() — key ขึ้นต้นด้วยชื่อฉาก เพราะสีต่างกัน
const W = (key, ext, draw, outline = true) => sprite(SCENE + '|' + key, () => { const R = Raster.world(ext, 3); draw(R); if (outline) R.outline(0.55); return R; });
// sprite วาดในพิกัดจอ (เช่น ต้นไม้) จุดยึด = (ax, ay) ในภาพ
const S2 = (key, w, h, ax, ay, draw) => sprite(SCENE + '|' + key, () => { const R = new Raster(w, h, -ax, -ay); draw(R, (x, y) => [x + ax, y + ay]); return R; });
const floorText = (x, y, txt, size, fill, weight = 700) => { const [tx, ty] = P(x, y, 0.01); return `<text class="ftxt" transform="matrix(0.894 0.447 -0.894 0.447 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(txt)}</text>`; };
const wallText = (x, z, txt, size, fill, cls = '') => { const [tx, ty] = P(x, 0, z); return `<text class="wtxt ${cls}" transform="matrix(0.894 0.447 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="${size}" fill="${fill}">${txt}</text>`; };

// ---------- แต่งห้อง + จัดกลุ่มทีม (ค่าแต่งห้องมาจาก state.office.decor[roomId], หน้าต่างตั้งค่าอยู่ใน decor.js) ----------
const decorOf = (r) => ((state.office && state.office.decor) || {})[r.id] || null;
function roomPal(r) { const d = decorOf(r); return d ? { ...r.pal, ...(d.color ? { c: d.color } : {}), ...(d.rug ? { rug: d.rug } : {}) } : r.pal; }
// ห้องหลักก่อน → ห้องในทีมเดียวกันอยู่ติดกัน (ตามลำดับทีมที่เจอก่อน) → ห้องที่ไม่มีทีม
function orderedRooms() {
  const teams = [];
  for (const r of state.rooms) if (r.team && !teams.includes(r.team)) teams.push(r.team);
  const rank = (r) => (r.isRoot ? -1 : r.team ? teams.indexOf(r.team) : teams.length);
  return state.rooms.map((r, i) => [r, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
}
const TEAM_COLS = ['#FD5003', '#044394', '#2f9c8f', '#8a4fff', '#d6336c', '#c98a00', '#3d8b37', '#5b6b82'];
const teamColor = (t) => TEAM_COLS[[...String(t)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TEAM_COLS.length];
let _mctx = null;
const textW = (t, size, weight = 700) => { if (!_mctx) _mctx = document.createElement('canvas').getContext('2d'); _mctx.font = `${weight} ${size}px Prompt, "Noto Sans Thai", "Leelawadee UI", sans-serif`; return _mctx.measureText(t).width; };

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
// ----- พื้นธีมเมือง: ไม้โอ๊คอ่อน · พรมเรียบ · กระเบื้องลาน · สระสะท้อนเงา · ถนน -----
const ROAD = (FD) => ({ y0: FD + 4.85, y1: FD + 7 });
function cityFloorPx(x, y, i, j, ctx) {
  const C = M();
  const { FW, FD, zones, yard, wins } = ctx;
  if (x >= 0 && y >= 0 && x <= FW && y <= FD) {
    if (x > FW - 0.07 || y > FD - 0.07) return C.floorEdge;
    let sun = 0;
    for (const w of wins) if (y > 0.1 && y < w.reach && x > w.x0 + y * 0.45 && x < w.x1 + y * 0.45) sun = 0.1;
    const lit = (c) => (sun && dith(i, j, 0.6) ? sh(c, sun) : c);
    for (const z of zones) if (x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1) {
      const u = x - z.x0, v = y - z.y0, e = Math.min(u, v, z.x1 - z.x0 - u, z.y1 - z.y0 - v);
      const base = C.neon ? mix(z.pal.rug, C.zoneMix, 0.82) : mix(z.pal.rug, C.zoneMix, 0.55);
      if (e < 0.07) return lit(C.neon ? sh(z.pal.c, 0.25) : mix(z.pal.c, C.zoneBorder, 0.45));
      if (C.neon && ((u * 2) % 1 < 0.035 || (v * 2) % 1 < 0.06)) return mix(base, z.pal.c, 0.3);
      if (e > 0.3 && e < 0.36) return lit(mix(base, z.pal.c, 0.35));
      return lit(hash(i >> 1, j, 3) < 0.04 ? sh(base, -0.04) : base);
    }
    if (x < X0 - AIS && y > Y0 - 0.4) { // ครัว: กระเบื้องขาว
      const fx = x * 2.5 - Math.floor(x * 2.5), fy = y * 2.5 - Math.floor(y * 2.5);
      return fx < 0.06 || fy < 0.12 ? C.kitSeam : C.kitTile;
    }
    if (y < Y0 - AIS && x > X0 - 0.6 && x < FW - 0.2) { // มุมออกกำลังกาย: ยางสีเทา
      if (y < 0.22 || y > Y0 - AIS - 0.12 || x < X0 - 0.5 || x > FW - 0.3) return C.gymEdge;
      return lit(hash(i, j, 8) < 0.05 ? C.gymSpeck : C.gymMat);
    }
    // ไม้โอ๊คอ่อน แผ่นยาว
    const [pr, pl] = C.plank, row = Math.floor(y * pr), fv = y * pr - row, off = C.neon ? 0 : hash(row, 7) * pl, u = (x + off) / pl, board = Math.floor(u);
    if (fv < 0.07 * pr / 2.2 + 0.02 || u - board < 0.012 * 4 / pl) return C.neon ? (hash(board, row, 9) < 0.3 ? C.flSeam : C.seam || '#2a3350') : lit(C.flSeam);
    const t = hash(row, board, 3);
    if (C.neon && hash(i >> 2, j >> 2, 21) < 0.004) return C.spark || '#00e5ff';
    return lit(t < 0.33 ? C.fl[0] : t < 0.66 ? C.fl[1] : C.fl[2]);
  }
  // นอกอาคาร
  const R0 = ROAD(FD);
  const crossX = (yard.fire.x + yard.pond.x) / 2;
  if (y > R0.y0 && y < R0.y1) { // ถนนหน้าอาคาร
    if (y < R0.y0 + 0.12) return C.curb;
    if (Math.abs(x - crossX) < 1.1 && Math.floor(y * 3.2) % 2 === 0 && y > R0.y0 + 0.3 && y < R0.y1 - 0.3) return C.zebra;
    if (Math.abs(y - (R0.y0 + R0.y1) / 2) < 0.04 && Math.floor(x * 1.2) % 2 === 0) return C.lane;
    return hash(i, j, 12) < 0.05 ? C.asphalt[1] : C.asphalt[0];
  }
  if (x > FW + 4.4 && y < R0.y1) { // ถนนข้างขวา
    if (x < FW + 4.52) return C.curb;
    if (Math.abs(x - (FW + 5.2)) < 0.04 && Math.floor(y * 1.2) % 2 === 0) return C.lane;
    return hash(i, j, 12) < 0.05 ? C.asphalt[1] : C.asphalt[0];
  }
  const p = yard.pond;
  const px = Math.abs(x - p.x) / p.rx, py = Math.abs(y - p.y) / p.ry;
  if (px < 1 && py < 1) { // สระสะท้อนเงา
    if (px > 0.9 || py > 0.86) return C.poolRim;
    return (Math.floor((x + y) * 3) % 5 === 0 && dith(i, j, 0.5)) ? C.water[2] : py < 0.4 ? C.water[0] : C.water[1];
  }
  for (const [ax, ay, bx, by] of yard.paths) { // ทางเดินหินแกรนิตเข้ม
    const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
    if (Math.hypot(x - ax - vx * t, y - ay - vy * t) < 0.42) { const fx = x * 2 - Math.floor(x * 2), fy = y * 2 - Math.floor(y * 2); return fx < 0.05 || fy < 0.08 ? C.pathSeam : C.path; }
  }
  // กระเบื้องลาน 1x1
  const fx = x - Math.floor(x), fy = y - Math.floor(y);
  if (fx < 0.03 || fy < 0.05) return C.neon && hash(Math.floor(x), Math.floor(y), 5) < 0.2 ? C.flSeam : C.plazaSeam;
  const tt = hash(Math.floor(x), Math.floor(y), 14);
  return tt < 0.5 ? C.plaza[0] : tt < 0.85 ? C.plaza[1] : C.plaza[2];
}
function floorSprite(ctx) {
  const { FW, FD, zones, yard, wins, key } = ctx;
  const IX0 = -6, IY0 = -6, IX1 = FW + 6, IY1 = FD + 7, CL = 1.7;
  if (CITY()) return sprite(SCENE + '|floor|' + key, () => {
    const R = Raster.world([[IX0, IY0, 0], [IX1, IY0, 0], [IX0, IY1, 0], [IX1, IY1, 0], [IX1, IY1, -CL], [IX0, IY1, -CL], [IX1, IY0, -CL]], 2);
    const C = M(), slab = (x, y, z, i, j) => { const band = Math.floor(-z / 0.45); if (z > -0.08) return C.slab[0]; return (-z / 0.45 - band) < 0.08 ? C.slab[1] : hash(i >> 2, band, 4) < 0.1 ? C.slab[2] : C.slab[3]; };
    R.face([[IX1, IY0, -CL], [IX1, IY1, -CL], [IX1, IY1, 0], [IX1, IY0, 0]], 'R', (x, y, z, i, j) => sh(slab(x, y, z, i, j), -0.14));
    R.face([[IX0, IY1, -CL], [IX1, IY1, -CL], [IX1, IY1, 0], [IX0, IY1, 0]], 'L', slab);
    R.face([[IX0, IY0, 0], [IX1, IY0, 0], [IX1, IY1, 0], [IX0, IY1, 0]], 'top', (x, y, z, i, j) => cityFloorPx(x, y, i, j, ctx));
    return R;
  });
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
// ----- ผนังธีมเมือง: ปูนขาว กระจกบานใหญ่กรอบดำ วิวตึก -----
function cityView(u, t, night) { // วิวตึกในกระจก
  const C = M();
  const col = Math.floor(u * 2.6), hgt = 0.35 + hash(col, 1, 41) * 0.55, inB = t < hgt && (u * 2.6 - col) > 0.08;
  if (inB) {
    const fl = Math.floor(t * 14), wx = Math.floor(u * 2.6 * 5);
    const win = (t * 14 - fl) > 0.3 && (u * 2.6 * 5 - wx) > 0.35;
    const b = C.viewB[col & 3];
    if (win) return night ? (hash(wx, fl, 42) < 0.45 ? (C.bldLit2 && hash(wx, fl, 43) < 0.4 ? C.bldLit2 : C.viewLit) : C.viewDark) : sh(b, 0.18);
    return night ? C.viewBN : b;
  }
  if (C.stars && hash(Math.floor(u * 40), Math.floor(t * 30), 44) < 0.03) return '#ffffff';
  if (night) return t > 0.7 ? C.skyN[1] : C.skyN[0];
  return t > 0.75 ? C.sky[1] : C.sky[0];
}
function cityWallPx(u, z, i, j, H, wins, night) {
  const C = M();
  for (const w of wins) if (u > w.a && u < w.b && z > w.z0 && z < w.z1) {
    const e = Math.min(u - w.a, w.b - u, z - w.z0, w.z1 - z);
    if (SCENE === 'ktv') return e < 0.07 ? C.frame : ktvScreenPx((u - w.a) / (w.b - w.a), (z - w.z0) / (w.z1 - w.z0), Math.round(w.a * 7));
    if (e < 0.05 || Math.abs(u - (w.a + w.b) / 2) < 0.025) return C.frame;
    const c = cityView(u, (z - w.z0) / (w.z1 - w.z0), night);
    return (u * 3 + z * 2) % 1.6 < 0.1 ? sh(c, 0.3) : c;
  }
  if (z < 0.16) return C.base; // บัว
  if (C.band && z > 0.88 && z < 0.98) return C.band; // แถบราวจับ (รพ.) / แถบไฟนีออน (ไซไฟ)
  if (C.neon && z > WALL_H - 0.12) return C.band;
  if (C.quilt) return ktvQuiltPx(u, z, z < 0.9 ? sh(C.wall[0], -0.2) : C.wall[0]);
  if (C.neon && (Math.floor(u * 1.25) !== Math.floor((u + 0.02) * 1.25))) return '#2a3350';
  return hash(i >> 1, j >> 1, 13) < 0.03 ? C.wall[1] : C.wall[0];
}
function cityWallsSprite(FW, FD, backWins, leftWins, key, night) {
  const C = M();
  const H = WALL_H, T = 0.3;
  return sprite(`${SCENE}|walls|${key}|${night ? 1 : 0}`, () => {
    const R = Raster.world(E(-T, -T, 0, FW, FD, H + 0.1), 2);
    const top = C.wallTop, end = C.wallEnd;
    R.face([[FW, -T, 0], [FW, 0, 0], [FW, 0, H], [FW, -T, H]], 'R', end);
    R.face([[-T, 0, 0], [FW, 0, 0], [FW, 0, H], [-T, 0, H]], 'L', (x, y, z, i, j) => cityWallPx(x, z, i, j, H, backWins, night));
    R.face([[-T, -T, H], [FW, -T, H], [FW, 0, H], [-T, 0, H]], 'top', top);
    R.face([[-T, FD, 0], [0, FD, 0], [0, FD, H], [-T, FD, H]], 'L', end);
    R.face([[0, 0, 0], [0, FD, 0], [0, FD, H], [0, 0, H]], 'R', (x, y, z, i, j) => sh(cityWallPx(y, z, i, j, H, leftWins, night), -0.08));
    R.face([[-T, 0, H], [0, 0, H], [0, FD, H], [-T, FD, H]], 'top', top);
    // ป้ายแผ่นเทาเข้มเรียบๆ
    R.face([[0.5, 0.02, 1.55], [6.1, 0.02, 1.55], [6.1, 0.02, 2.5], [0.5, 0.02, 2.5]], 'L', (x, y, z) => (Math.min(x - 0.5, 6.1 - x, z - 1.55, 2.5 - z) < 0.04 ? C.signEdge : C.signBg));
    for (const w of backWins) R.box(w.a - 0.04, 0, w.z0 - 0.06, w.b - w.a + 0.08, 0.1, 0.06, C.frame, { edge: false });
    for (const w of leftWins) R.box(0, w.a - 0.04, w.z0 - 0.06, 0.1, w.b - w.a + 0.08, 0.06, C.frame, { edge: false });
    // กากบาทแดง (รพ.)
    if (C.cross) R.face([[6.5, 0.02, 1.55], [7.45, 0.02, 1.55], [7.45, 0.02, 2.5], [6.5, 0.02, 2.5]], 'L', (x, y, z) => { const cx = Math.abs(x - 6.975), cz = Math.abs(z - 2.025); return (cx < 0.13 && cz < 0.4) || (cz < 0.13 && cx < 0.4) ? C.cross : cx < 0.47 && cz < 0.47 ? '#ffffff' : null; });
    // ชั้นลอยสีดำบนผนังซ้าย + กระถางมินิมอล
    const sy = Math.min(FD - 2.4, Y0 + 5.4);
    R.box(0, sy, 2.05, 0.32, 1.7, 0.05, C.frame);
    [[0.1, sy + 0.15, '#ecebe7'], [0.1, sy + 0.75, '#c9b8a6'], [0.1, sy + 1.3, '#8e959e']].forEach(([x, y, c], k) => {
      R.box(x, y, 2.1, 0.18, 0.22, 0.2, c);
      const [px, py] = R.p(x + 0.09, y + 0.11, 2.4);
      if (k === 1) for (let n = 0; n < 6; n++) R.rect(Math.floor(px) - 3 + n, Math.floor(py) + 2 + (n % 3) * 3, 1, 5 + (n % 3) * 2, n % 2 ? '#4d7a55' : '#6f9a6a');
      else R.ball(px, py, 4, 3.4, k ? '#4d7a55' : '#6f9a6a');
    });
    return R;
  });
}
function wallsSprite(FW, FD, backWins, leftWins, key) {
  const H = WALL_H, T = 0.35;
  if (CITY()) { const ph = dayPhase(); return cityWallsSprite(FW, FD, backWins, leftWins, key, ph.k === 'night' || ph.k === 'dusk' || !!M().alwaysNight); }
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

// ---------- ธีมเมือง: ตึกด้านหลัง ต้นไม้ในกระถาง เสาไฟ รถ ----------
function buildingSprite(seed, w, d, h, night) {
  const C = M();
  return sprite(`${SCENE}|bld|${seed}|${w}|${d}|${h}|${night ? 1 : 0}`, () => {
    const R = Raster.world(E(0, 0, 0, w, d, h + 0.4), 2);
    const base = C.bld[seed % 6];
    const glass = seed % 3 === 1;
    const facade = (u, z, i, j, side) => {
      const fl = Math.floor(z / 0.5), fz = z / 0.5 - fl, cu = Math.floor(u * 2.4), fu = u * 2.4 - cu;
      if (z < 0.5) return sh(base, -0.25); // ชั้นล่าง
      if (C.cross && side === 1 && seed % 4 === 2) { const cx = Math.abs(u - w / 2), cz = Math.abs(z - (h - 0.8)); if ((cx < 0.12 && cz < 0.38) || (cz < 0.12 && cx < 0.38)) return C.cross; if (cx < 0.5 && cz < 0.5) return '#ffffff'; }
      if (C.neon && (Math.abs(z - h + 0.15) < 0.04 || fz < 0.04 && fl % 4 === 0)) return seed % 2 ? C.bldLit : C.bldLit2 || C.bldLit;
      const win = glass ? (fz > 0.12) && fu > 0.06 : fz > 0.3 && fz < 0.8 && fu > 0.25 && fu < 0.8;
      if (win) {
        if (night) return hash(cu, fl, seed + side) < 0.38 ? (C.bldLit2 && hash(cu, fl, seed + 7) < 0.35 ? C.bldLit2 : C.bldLit) : C.bldDark;
        return glass ? ((u + z) % 1.8 < 0.25 ? C.bldGlass[1] : C.bldGlass[0]) : C.bldWin;
      }
      return night ? sh(base, -0.55) : base;
    };
    R.box(0, 0, 0, w, d, h, { top: night ? sh(base, -0.45) : sh(base, 0.12), L: (x, y, z, i, j) => facade(x, z, i, j, 1), R: (x, y, z, i, j) => sh(facade(y, z, i, j, 2), -0.18) }, { edge: false });
    // ของบนดาดฟ้า
    if (seed % 2 === 0) R.box(w * 0.3, d * 0.3, h, w * 0.3, d * 0.3, 0.35, night ? '#3a3f4a' : sh(base, -0.2), { edge: false });
    if (seed % 4 === 1) { R.box(w * 0.6, d * 0.5, h, 0.06, 0.06, 0.4, '#5b6270', { edge: false }); if (night) { const [ax, ay] = R.p(w * 0.63, d * 0.53, h + 0.42); R.set(Math.floor(ax), Math.floor(ay), '#ff4d4d'); } }
    R.outline(0.35);
    return R;
  });
}
function cityProp(kind, seed) {
  const C = M();
  const rnd = (k) => hash(seed, k, 91);
  if (kind === 'tree') { // ต้นไม้ในกระบะปูน
    const Hh = 46 + Math.floor(rnd(1) * 20);
    return S2(`ctree|${seed}`, 50, Hh + 16, 25, Hh + 8, (R, L) => {
      R.fillPoly([L(-12, -3), L(0, 3), L(12, -3), L(0, -9)], C.planter[0]);
      R.fillPoly([L(-12, -3), L(0, 3), L(0, 7), L(-12, 1)], C.planter[1]);
      R.fillPoly([L(12, -3), L(0, 3), L(0, 7), L(12, 1)], C.planter[2]);
      R.fillPoly([L(-9, -3), L(0, 1), L(9, -3), L(0, -7)], '#4a4038');
      R.rect(...L(-1, -Hh + 22), 3, Hh - 25, C.neon ? C.metal : '#6a5a4c');
      const ramp = C.treeLeaf;
      [[-7, -Hh + 22, 10], [7, -Hh + 20, 10], [0, -Hh + 13, 12]].forEach(([x, y, r]) => R.ball(...L(x, y), r, r * 0.9, ramp[2], { ramp }));
      R.outline(0.5);
    });
  }
  if (kind === 'lamp') {
    return S2(`clamp|${seed}`, 22, 74, 6, 70, (R, L) => {
      R.rect(...L(-1, -62), 2, 62, C.metal); R.rect(...L(-2, -2), 4, 3, C.metal);
      R.rect(...L(-1, -63), 12, 2, C.metal); R.rect(...L(8, -62), 5, 2, C.lampLight);
      if (C.neon) { R.rect(...L(-1, -50), 2, 40, C.lampLight); R.rect(...L(0, -50), 1, 40, '#ffffff'); }
      R.outline(0.4);
    });
  }
  if (kind === 'bollard') return S2(`bollard|${seed}`, 8, 14, 4, 12, (R, L) => { R.rect(...L(-2, -10), 4, 10, C.metal); R.rect(...L(-2, -8), 4, 1, C.neon ? C.lampLight : '#d9d6cf'); R.outline(0.4); });
  if (kind === 'hedge') return W(`hedge|${seed}`, E(-0.6, -0.3, 0, 0.6, 0.3, 0.7), (R) => {
    R.box(-0.55, -0.25, 0, 1.1, 0.5, 0.3, { top: C.planter[0], L: C.planter[1], R: C.planter[2] });
    R.box(-0.5, -0.2, 0.3, 1.0, 0.4, 0.32, { top: (x, y, z, i, j) => (hash(i, j, 5) < 0.2 ? C.treeLeaf[2] : C.treeLeaf[1]), L: (x, y, z, i, j) => (hash(i, j, 6) < 0.2 ? C.treeLeaf[1] : C.treeLeaf[0]), R: sh(C.treeLeaf[0], -0.2) });
  });
  if (kind === 'car' || kind === 'carx') { // รถจอดริมถนน (car = วิ่งตามแกน x, carx = ตามแกน y)
    const c = C.cars[seed % 5], ax = kind === 'car', amb = C.ambulance && seed % 5 < 2, hov = C.hover;
    return W(`${kind}|${seed}`, ax ? E(-1.0, -0.45, 0, 1.0, 0.45, 0.9) : E(-0.45, -1.0, 0, 0.45, 1.0, 0.9), (R) => {
      const B = (x, y, z, dx, dy, dz, col) => (ax ? R.box(x, y, z, dx, dy, dz, col) : R.box(y, x, z, dy, dx, dz, col));
      B(-0.95, -0.4, 0.12, 1.9, 0.8, 0.32, c);
      B(-0.5, -0.36, 0.44, 1.0, 0.72, 0.3, { top: c, L: '#3d4a5c', R: '#33404f' });
      if (amb) { B(-0.95, -0.41, 0.24, 1.9, 0.02, 0.08, C.cross); B(-0.95, 0.39, 0.24, 1.9, 0.02, 0.08, C.cross); B(-0.2, -0.15, 0.74, 0.15, 0.3, 0.08, C.cross); B(0.0, -0.15, 0.74, 0.15, 0.3, 0.08, '#3b7bff'); }
      if (hov) { const [hx, hy] = R.p(0, 0, 0.06); R.ellipse(hx, hy, 20, 7, (i, j, nx, ny) => (nx * nx + ny * ny > 0.55 ? null : '#00e5ff88')); }
      else for (const [wx, wy] of [[-0.6, -0.42], [0.45, -0.42], [-0.6, 0.32], [0.45, 0.32]]) B(wx, wy, 0, 0.3, 0.1, 0.24, '#1f2125');
    });
  }
}
function cityScape(FW, FD, night) {
  const back = [], front = [], lamps = [];
  const RD = ROAD(FD);
  // ตึกด้านหลังและด้านซ้าย (โผล่เหนือผนัง)
  let k = 0;
  for (let x = -6; x < FW + 5; k++) { const w = 1.8 + hash(k, 1, 8) * 1.6, h = 4 + hash(k, 2, 8) * 7; back.push({ x, y: -6.2, w, d: 3, h, s: k }); x += w + 0.25; }
  for (let y = -2.5; y < FD + 3; k++) { const d = 1.8 + hash(k, 1, 8) * 1.6, h = 3.5 + hash(k, 2, 8) * 6; back.push({ x: -6.2, y, w: 3, d, h, s: k }); y += d + 0.25; }
  // ต้นไม้ริมทาง + เสาไฟ ฝั่งขวาของอาคาร
  for (let y = -3.5, n = 0; y < FD - 0.5; y += 2.4, n++) front.push(n % 2 ? { kind: 'lamp', x: FW + 3.9, y, s: n } : { kind: 'tree', x: FW + 3.4, y, s: n });
  // ริมถนนด้านหน้า: ต้นไม้ เสาไฟ หลักกั้น
  for (let x = -4.5, n = 0; x < FW + 4.2; x += 2.0, n++) {
    const kind = n % 3 === 0 ? 'lamp' : n % 3 === 1 ? 'tree' : 'bollard';
    front.push({ kind, x, y: RD.y0 - 0.35, s: 20 + n });
  }
  for (let y = FD - 1, n = 0; y < RD.y0 - 0.8; y += 1.6, n++) front.push({ kind: 'hedge', x: -1.5, y, s: 40 + n });
  // รถจอด
  front.push({ kind: 'car', x: X0 + 4.2, y: RD.y0 + 0.6, s: 2 });
  front.push({ kind: 'car', x: FW - 2.5, y: RD.y1 - 0.6, s: 3 });
  front.push({ kind: 'carx', x: FW + 5.65, y: FD - 3, s: 0 });
  for (const f of front) if (f.kind === 'lamp') lamps.push(f);
  return { back, front, lamps };
}

// ---------- เฟอร์นิเจอร์ ----------
const lampCol = (st) => (st === 'working' ? '#6ee7ff' : st === 'error' ? '#ff8fa3' : st === 'done' ? '#7fe0a8' : st === 'waiting' ? '#ffd166' : '#d4d7e0');
function deskSprite(st, recent) {
  return W(`desk|${st}|${recent}`, E(0, 0, 0, 0.9, 2.4, 1.7), (R) => {
    const t = T(), dr = t.drawer;
    for (const [lx, ly] of [[0.04, 0.04], [0.76, 0.04], [0.04, 2.26], [0.76, 2.26]]) R.box(lx, ly, 0, CITY() ? 0.06 : 0.1, CITY() ? 0.06 : 0.1, 0.9, t.leg, { edge: false });
    R.box(0.1, 1.6, 0.3, 0.72, 0.72, 0.6, { top: dr.top, L: dr.L, R: (x, y, z) => (Math.abs(z - 0.6) < 0.03 ? dr.line : Math.abs(y - 1.96) < 0.06 && Math.abs(z - 0.75) < 0.05 ? (CITY() ? '#2b2d33' : '#e8d3a0') : dr.R) });
    R.box(-0.03, -0.03, 0.9, 0.96, 2.46, CITY() ? 0.06 : 0.1, { top: (x, y, z, i, j) => (Math.floor(x * 5) % 2 ? t.deskTop[0] : t.deskTop[1]), L: t.deskL, R: t.deskR });
    R.box(0.18, 0.72, 1.0, 0.5, 0.84, 0.03, '#c9ccd6');
    R.box(0.18, 0.78, 1.03, 0.45, 0.72, 0.005, '#3d3a52', { edge: false });
    R.box(0.68, 0.72, 1.0, 0.05, 0.84, 0.52, { top: '#b8bbc6', L: '#a7aab6', R: (x, y, z) => (Math.hypot((y - 1.14) * 1.4, z - 1.27) < 0.09 ? lampCol(st) : '#d6d9e2') });
    R.box(0.3, 0.2, 1.0, 0.16, 0.16, 0.16, { top: '#5a3420', L: '#f4ece0', R: '#ddd2c0' }); // แก้วกาแฟ
    for (let k = 0; k < Math.min(recent, 4); k++) R.box(0.2, 1.75, 1.0 + k * 0.04, 0.42, 0.34, 0.03, k % 2 ? '#ffffff' : '#f1efe8', { edge: false });
    if (SCENE === 'ktv') { const [mx, my] = R.p(0.4, 2.2, 1.02); R.line(mx - 5, my + 1, mx + 2, my - 3, '#c9bcd6'); R.ball(mx + 4, my - 4, 2.6, 2.4, '#ffc24a'); return; } // ไมค์วางบนโต๊ะ
    R.box(0.3, 2.15, 1.0, 0.2, 0.2, 0.16, t.pot);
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
  const S = T().shelf, BK = T().books;
  return W(`shelf|${h.toFixed(2)}|${seed}`, E(0, 0, 0, 1.3, 0.5, h), (R) => {
    R.box(0, 0, 0, 1.3, 0.5, h, {
      top: S.top, R: S.R, L: (x, y, z, i) => {
        if (x < 0.07 || x > 1.23 || z < 0.08 || z > h - 0.07) return S.frame;
        const lv = Math.floor((z - 0.08) / 0.5), fz = (z - 0.08) / 0.5 - lv;
        if (fz < 0.12) return S.board;
        const bx = Math.floor((x - 0.07) * 14), bh = 0.5 + hash(bx, lv, seed) * 0.42;
        if (fz > bh || hash(bx, lv, seed + 9) < (CITY() ? 0.3 : 0.12)) return S.gap;
        const c = BK[Math.floor(hash(bx, lv, seed + 1) * BK.length)];
        return ((x - 0.07) * 14) % 1 < 0.2 ? sh(c, -0.3) : fz > bh - 0.08 ? sh(c, 0.2) : c;
      },
    });
  });
}
function plantSprite(seed, s = 1) {
  return W(`plant|${seed}|${s}`, E(-0.5 * s, -0.5 * s, 0, 0.5 * s, 0.5 * s, 2 * s), (R) => {
    R.box(-0.22 * s, -0.22 * s, 0, 0.44 * s, 0.44 * s, 0.4 * s, T().plantPot);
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
  const KC = T().counter, KF = T().fridge;
  const counter = W('counter', E(0, 0, 0, 0.9, 2.4, 1.8), (R) => {
    R.box(0, 0, 0, 0.85, 2.4, 0.95, { top: KC.top, L: KC.L, R: (x, y, z) => (Math.abs(y % 0.8 - 0.4) > 0.36 || z < 0.06 ? KC.R2 : Math.abs(y % 0.8 - 0.62) < 0.03 && z > 0.6 && z < 0.8 ? (CITY() ? '#2b2d33' : '#e8d3a0') : KC.R) });
    R.box(-0.02, -0.02, 0.95, 0.9, 2.44, 0.06, KC.slab);
    R.box(0.1, 0.25, 1.01, 0.5, 0.5, 0.6, { top: '#3d3a52', L: '#4a4760', R: (x, y, z) => (Math.abs(y - 0.5) < 0.06 && Math.abs(z - 1.45) < 0.05 ? '#ff4d4d' : '#3a3750') });
    R.box(0.2, 1.1, 1.01, 0.26, 0.26, 0.26, '#d9534f');
    [['#f4ece0', 1.6], ['#fff1b8', 1.85], ['#d8f0d0', 2.1]].forEach(([c, yy]) => R.box(0.2, yy, 1.01, 0.18, 0.18, 0.3, { top: '#a86f43', L: c, R: sh(c, -0.15) }));
  });
  objs.push([0.6 + y + 1.2, put(counter, 0.15, y)]);
  spots.push({ key: 'pantry', x: 1.5, y: y + 1.2, z: 0, mode: 'drink', say: ['☕ กาแฟก่อนลุย', '🍪 ขอขนมหน่อย'], access: acc(y + 1.2) });
  y += 2.9;
  const fridge = W('fridge', E(0, 0, 0, 0.8, 0.8, 2.0), (R) => R.box(0, 0, 0, 0.75, 0.75, 1.9, { top: KF.top, L: KF.L, R: (x, y, z) => (Math.abs(z - 1.25) < 0.03 ? KF.line : y > 0.08 && y < 0.14 && z > 0.6 && z < 1.1 ? (CITY() ? '#2b2d33' : '#e8e8ef') : KF.R) }));
  objs.push([0.5 + y + 0.4, put(fridge, 0.2, y)]);
  const bowls = W('bowls', E(0, 0, 0, 0.6, 0.5, 0.2), (R) => { const [a, b] = R.p(0.15, 0.25, 0.06); R.ellipse(a, b, 4, 2.2, '#ff8fb0'); R.ellipse(a, b - 1, 2.6, 1.2, '#b0703a'); const [c, d] = R.p(0.45, 0.25, 0.06); R.ellipse(c, d, 4, 2.2, '#7bc6ff'); R.ellipse(c, d - 1, 2.6, 1.2, '#cfeeff'); });
  objs.push([1.2 + y + 1.2, put(bowls, 0.9, y + 0.95)]);
  catSpots.push({ x: 1.35, y: y + 1.25, z: 0, pose: 'sit', eat: 1, access: acc(y + 1.25) });
  spots.push({ key: 'pantry', x: 1.35, y: y + 0.4, z: 0, mode: 'drink', say: ['🧃 หาน้ำเย็นๆ', '🥤 เติมน้ำ'], access: acc(y + 0.4) });
  y += 2.0;
  if (y + 2.6 < FD) {
    const sofa = W('sofa', E(0, 0, 0, 1.2, 2.5, 1.1), (R) => {
      const [c, c2, p1, p2, p3] = T().sofa;
      R.box(0.05, 0, 0, 0.35, 2.4, 1.0, { top: sh(c, 0.15), L: sh(c, -0.1), R: c });
      R.box(0.4, 0, 0, 0.65, 2.4, 0.42, { top: c2, L: sh(c2, -0.15), R: sh(c2, -0.3) });
      R.box(0.4, 0, 0.42, 0.65, 0.3, 0.32, c); R.box(0.4, 2.1, 0.42, 0.65, 0.3, 0.32, c);
      R.box(0.42, 0.4, 0.42, 0.2, 0.5, 0.4, p1); R.box(0.42, 1.45, 0.42, 0.2, 0.5, 0.4, p2);
      R.box(0.45, 1.0, 0.43, 0.55, 0.42, 0.04, { top: (x, y, z, i, j) => ((i + j) % 4 < 2 ? p3 : p2) }, { edge: false });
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

// ---------- ลานหน้าออฟฟิศ (ธีมเมือง): โต๊ะคาเฟ่ ร่ม ม้านั่ง สระน้ำพุ กระบะต้นไม้ ป้ายถนน — จุดเดียวกับธีมป่า ----------
function cityYardObjects(Y, objs) {
  const C = M();
  const spots = [], catSpots = [], acc = (x) => [{ x, y: Y.ay }];
  const { fire, pond, garden, ham } = Y;
  const stool = W('cstool', E(-0.3, -0.3, 0, 0.3, 0.3, 0.5), (R) => { R.box(-0.04, -0.04, 0, 0.08, 0.08, 0.32, C.metal, { edge: false }); R.box(-0.24, -0.24, 0.32, 0.48, 0.48, 0.06, C.wood[0]); });
  const bench = W('cbenchx', E(-0.8, -0.3, 0, 0.8, 0.3, 0.5), (R) => { for (const bx of [-0.65, 0.55]) R.box(bx, -0.2, 0, 0.08, 0.4, 0.3, C.metal, { edge: false }); R.box(-0.75, -0.24, 0.3, 1.5, 0.48, 0.06, { top: (x, y, z, i, j) => (Math.floor(y * 12) % 2 ? C.wood[0] : C.wood[1]), L: C.wood[2], R: C.wood[3] }); });
  objs.push([fire.x - 1.35 + fire.y, put(stool, fire.x - 1.35, fire.y)]);
  objs.push([fire.x + 1.35 + fire.y, put(stool, fire.x + 1.35, fire.y)]);
  objs.push([fire.x + fire.y - 1.25, put(bench, fire.x, fire.y - 1.25)]);
  spots.push({ key: 'yard', x: fire.x - 1.35, y: fire.y + 0.1, z: 0.38, mode: 'relax', say: C.say.cafe, access: acc(fire.x - 1.35) });
  spots.push({ key: 'yard', x: fire.x + 1.35, y: fire.y + 0.1, z: 0.38, mode: 'relax', say: C.say.cafe2, access: acc(fire.x + 1.35) });
  spots.push({ key: 'yard', x: fire.x, y: fire.y - 1.2, z: 0.36, mode: 'relax', say: C.say.bench, access: acc(fire.x) });
  // โต๊ะกลม + ร่ม
  const table = W('ctable', E(-1.0, -1.0, 0, 1.0, 1.0, 2.4), (R) => {
    R.box(-0.05, -0.05, 0, 0.1, 0.1, 0.7, C.metal, { edge: false });
    const [tx, ty] = R.p(0, 0, 0.72); R.ellipse(tx, ty, 11, 5.5, (i, j, nx, ny) => (nx * nx + ny * ny > 0.75 ? C.umbrella[2] : C.umbrella[0]));
    R.box(-0.025, -0.025, 0.72, 0.05, 0.05, 1.3, C.umbrella[1], { edge: false });
    const [ux, uy] = R.p(0, 0, 2.05);
    R.fillPoly([[ux, uy - 8], [ux - 28, uy + 6], [ux, uy + 15], [ux + 28, uy + 6]], (i, j) => (j - uy > 9 ? C.umbrella[2] : i > ux ? C.umbrella[1] : C.umbrella[0]));
    R.rect(Math.floor(ux), Math.floor(uy) - 10, 1, 3, C.metal);
    const [cx, cy] = R.p(0.25, 0.1, 0.75); R.rect(Math.floor(cx), Math.floor(cy) - 3, 3, 3, '#ffffff');
  });
  objs.push([fire.x + fire.y + 0.05, put(table, fire.x, fire.y)]);
  catSpots.push({ x: fire.x + 0.95, y: fire.y + 0.75, z: 0, pose: 'sleep', access: acc(fire.x + 0.95) });
  // น้ำพุกลางสระ
  const jet = S2('cjet', 20, 30, 10, 26, (R, L) => { R.rect(...L(-1, -22), 2, 22, C.neon ? '#ffffff' : '#e8f6fb'); R.rect(...L(-3, -18), 1, 12, C.water[2]); R.rect(...L(2, -16), 1, 10, C.water[2]); R.ellipse(...L(0, -1), 6, 2.4, C.water[2]); });
  objs.push([pond.x + pond.y, put(jet, pond.x, pond.y)]);
  spots.push({ key: 'yard', x: pond.x - 0.4, y: pond.y - pond.ry - 0.35, z: 0, mode: 'stand', say: C.say.pool, access: acc(pond.x - 0.4) });
  // กระบะต้นไม้ปูน
  const bed = W('cgarden', E(0, 0, 0, 2.0, 1.0, 0.9), (R) => {
    R.box(0, 0, 0, 2.0, 1.0, 0.42, { top: C.neon ? '#0b0f18' : '#4a4038', L: C.planter[1], R: C.planter[2] });
    R.box(0, 0, 0.42, 2.0, 0.08, 0.02, C.neon ? C.lampLight : C.planter[0], { edge: false });
    for (let k = 0; k < 9; k++) { const [px, py] = R.p(0.2 + (k % 5) * 0.4, 0.3 + Math.floor(k / 5) * 0.4, 0.42); for (let n = -2; n <= 2; n++) R.line(px, py, px + n * 1.6, py - 7 - Math.abs(n), n % 2 ? C.treeLeaf[2] : C.treeLeaf[3]); }
  });
  objs.push([garden.x + 1 + garden.y + 0.5, put(bed, garden.x, garden.y)]);
  spots.push({ key: 'yard', x: garden.x + 1.0, y: garden.y - 0.35, z: 0, mode: 'stand', say: C.say.plant, access: acc(garden.x + 1.0) });
  // ม้านั่งมีพนักพิง
  const sb = W('cbench', E(-1.5, -0.4, 0, 1.5, 0.4, 1.1), (R) => {
    for (const bx of [-1.3, 1.2]) R.box(bx, -0.3, 0, 0.1, 0.6, 0.45, C.metal, { edge: false });
    R.box(-1.4, -0.3, 0.45, 2.8, 0.6, 0.06, { top: (x, y, z, i, j) => (Math.floor(y * 10) % 2 ? C.wood[0] : C.wood[1]), L: C.wood[2], R: C.wood[3] });
    R.box(-1.4, -0.34, 0.5, 2.8, 0.06, 0.5, { top: C.wood[0], L: (x, y, z) => (Math.floor(z * 10) % 2 ? C.wood[0] : C.wood[1]), R: C.wood[3] });
  });
  objs.push([ham.x + ham.y, put(sb, ham.x, ham.y)]);
  spots.push({ key: 'yard', x: ham.x, y: ham.y, z: 0.5, mode: 'relax', say: C.say.seat, access: acc(ham.x) });
  // ป้ายถนน
  const post = W('csignpost', E(-0.5, -0.2, 0, 0.5, 0.2, 1.7), (R) => { R.box(-0.04, -0.04, 0, 0.08, 0.08, 1.5, C.metal, { edge: false }); R.box(-0.45, -0.04, 1.1, 0.9, 0.06, 0.3, { top: C.postSign, L: C.postSign, R: sh(C.postSign, -0.2) }); });
  objs.push([X0 - 0.6 + Y.ay + 2.3, put(post, X0 - 0.6, Y.ay + 2.0) + (() => { const [tx, ty] = P(X0 - 1.0, Y.ay + 2.05, 1.22); return `<text class="wtxt" transform="matrix(0.894 0.447 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)})" font-size="6" fill="#ffffff">${C.postText}</text>`; })()]);
  return { spots, catSpots };
}

// ---------- ผนังกั้นห้องเตี้ยๆ: หลัง/ซ้าย/ขวา ด้านหน้าเปิดเป็นทางเข้า · ขอบบนเป็นสีทีม ----------
// แบ่งเป็นท่อนสั้นๆ แต่ละท่อนมีความลึกของตัวเอง ตัวละครที่เดินผ่านจะบัง/ถูกบังถูกต้อง
const PART_H = 0.72, PART_T = 0.08;
function partitions(zx, zy) {
  const out = [], x0 = zx + 0.12, y0 = zy + 0.12, x1 = zx + ZW - 0.2, y1 = zy + ZD - 0.35;
  const seg = (a, b) => { const n = Math.max(1, Math.round((b - a) / 0.8)), L = (b - a) / n; return Array.from({ length: n }, (_, k) => [a + k * L, L]); };
  for (const [x, L] of seg(x0, x1 + PART_T)) out.push({ ax: 'x', len: L, x, y: y0, d: x + L / 2 + y0 });
  for (const [y, L] of seg(y0 + PART_T, y1)) { out.push({ ax: 'y', len: L, x: x0, y, d: x0 + y + L / 2 }); out.push({ ax: 'y', len: L, x: x1, y, d: x1 + y + L / 2 }); }
  return out;
}
function partSprite(ax, len, c, cap) {
  const L = +len.toFixed(3), face = M().neon && CITY() ? mix(c, M().zoneMix, 0.6) : mix(c, '#f6f2ea', 0.62);
  const [dx, dy] = ax === 'x' ? [L, PART_T] : [PART_T, L];
  return W(`part|${ax}|${L}|${c}|${cap}`, E(0, 0, 0, dx, dy, PART_H + 0.07), (R) => {
    R.box(0, 0, 0, dx, dy, PART_H, { top: face, L: sh(face, -0.06), R: sh(face, -0.14) });
    R.box(0, 0, PART_H, dx, dy, 0.07, { top: cap, L: sh(cap, -0.1), R: sh(cap, -0.22) });
  });
}
// ของแต่งห้อง 4 ช่อง (พิกัดในห้อง) — ไม่ขวางทางเดินเข้าโต๊ะ
const DECOR_SLOTS = [[0.75, 3.75], [4.0, 0.75], [5.3, 2.5], [0.72, 2.05]];
function decorSprite(k, c, seed) {
  const metal = { top: '#9aa1b2', L: '#7d8494', R: '#636a7a' }, wood = { top: '#c99059', L: '#a8713f', R: '#8a5a30' };
  const col = (x) => ({ top: x, L: sh(x, -0.1), R: sh(x, -0.22) });
  switch (k) {
    case 'bigplant': return plantSprite(seed + 5, 1.35);
    case 'sofa': return W(`d-sofa|${c}`, E(-0.5, -0.3, 0, 0.5, 0.3, 0.75), (R) => {
      R.box(-0.5, -0.3, 0, 1.0, 0.6, 0.28, col(c));
      R.box(-0.5, -0.3, 0.28, 1.0, 0.16, 0.38, col(sh(c, -0.08)));
      R.box(-0.5, -0.14, 0.28, 0.14, 0.44, 0.2, col(c)); R.box(0.36, -0.14, 0.28, 0.14, 0.44, 0.2, col(c));
      R.box(-0.36, -0.12, 0.28, 0.72, 0.4, 0.06, col(sh(c, 0.18)));
    });
    case 'trophy': return W('d-trophy', E(-0.25, -0.25, 0, 0.25, 0.25, 1.2), (R) => {
      R.box(-0.2, -0.2, 0, 0.4, 0.4, 0.62, col('#f1ede4'));
      R.box(-0.06, -0.06, 0.62, 0.12, 0.12, 0.12, col('#c98a00'));
      const [px, py] = R.p(0, 0, 0.92); R.ball(px, py, 6, 6, '#ffd23f'); R.ball(px - 6, py - 2, 2, 3, '#e0a100'); R.ball(px + 6, py - 2, 2, 3, '#e0a100'); R.set(Math.floor(px) - 2, Math.floor(py) - 3, '#fff7c2');
    });
    case 'board': return W(`d-board|${c}`, E(-0.5, -0.1, 0, 0.5, 0.1, 1.5), (R) => {
      R.box(-0.42, -0.03, 0, 0.06, 0.06, 0.6, metal); R.box(0.36, -0.03, 0, 0.06, 0.06, 0.6, metal);
      R.box(-0.48, -0.03, 0.55, 0.96, 0.06, 0.85, { top: '#9aa1b2', L: '#fbfbfd', R: '#d9dde5' });
      for (let k = 0; k < 4; k++) { const [ax, ay] = R.p(-0.38 + k * 0.08, 0.04, 1.25 - k * 0.14), [bx, by] = R.p(0.05 + k * 0.06, 0.04, 1.25 - k * 0.14); R.line(ax, ay, bx, by, k ? '#4d8bff' : c); }
      const [sx, sy] = R.p(0.25, 0.04, 1.2); R.ball(sx, sy, 3, 3, '#ffd23f');
    });
    case 'coffee': return W('d-coffee', E(-0.32, -0.22, 0, 0.32, 0.22, 1.15), (R) => {
      R.box(-0.3, -0.2, 0, 0.6, 0.4, 0.72, wood);
      R.box(-0.2, -0.12, 0.72, 0.24, 0.22, 0.34, col('#2d313c')); R.box(-0.16, -0.1, 0.98, 0.16, 0.18, 0.06, col(HFT.orange));
      R.box(0.12, -0.04, 0.72, 0.09, 0.09, 0.1, col('#ffffff'));
    });
    case 'dumbbell': return W('d-dumbbell', E(-0.48, -0.2, 0, 0.48, 0.2, 0.9), (R) => {
      R.box(-0.46, -0.18, 0, 0.92, 0.36, 0.08, col('#45484f'));
      R.box(-0.44, -0.04, 0.08, 0.06, 0.08, 0.62, metal); R.box(0.38, -0.04, 0.08, 0.06, 0.08, 0.62, metal);
      for (const z of [0.3, 0.6]) {
        R.box(-0.46, -0.18, z, 0.92, 0.36, 0.04, col('#5e6168'));
        for (let k = 0; k < 4; k++) R.box(-0.4 + k * 0.21, -0.13, z + 0.04, 0.15, 0.26, 0.11, col(k % 2 ? HFT.orange : '#2d313c'));
      }
    });
    case 'lamp': return W(`d-lamp|${c}`, E(-0.25, -0.25, 0, 0.25, 0.25, 1.8), (R) => {
      R.box(-0.16, -0.16, 0, 0.32, 0.32, 0.05, col('#3a3f4c'));
      R.box(-0.03, -0.03, 0.05, 0.06, 0.06, 1.3, col('#3a3f4c'));
      R.box(-0.18, -0.18, 1.3, 0.36, 0.36, 0.34, { top: '#fff3c4', L: sh(c, 0.35), R: sh(c, 0.2) });
    });
    case 'bean': return W(`d-bean|${c}`, E(-0.4, -0.4, 0, 0.4, 0.4, 0.6), (R) => {
      const [px, py] = R.p(0, 0, 0); R.ellipse(px, py + 1, 14, 7, sh(c, -0.35)); R.ball(px, py - 5, 13, 9, c); R.ball(px - 3, py - 9, 6, 3, sh(c, 0.25));
    });
    case 'books': return W('d-books', E(-0.45, -0.18, 0, 0.45, 0.18, 0.8), (R) => {
      R.box(-0.45, -0.17, 0, 0.9, 0.34, 0.74, wood);
      for (const z of [0.08, 0.42]) for (let k = 0; k < 6; k++) R.box(-0.4 + k * 0.135, 0.1, z, 0.11, 0.08, 0.24 + hash(k, z * 10) * 0.06, col(BOOKS[(k + z * 10) % BOOKS.length | 0]));
    });
    case 'fish': return W('d-fish', E(-0.45, -0.2, 0, 0.45, 0.2, 1.05), (R) => {
      R.box(-0.42, -0.18, 0, 0.84, 0.36, 0.5, col('#2d313c'));
      R.box(-0.42, -0.18, 0.5, 0.84, 0.36, 0.46, { top: '#bfe9ff', L: (x, y, z, i, j) => (z < 0.6 ? '#d8c08f' : (i + j) % 9 ? '#6ec6ff' : '#9fdcff'), R: '#4aa8e0' });
      for (const [fx, fz, fc] of [[-0.2, 0.75, '#ff8c3a'], [0.15, 0.68, '#ffd23f'], [0.05, 0.84, '#ff6b8a']]) { const [px, py] = R.p(fx, 0.19, fz); R.ball(px, py, 2.2, 1.4, fc); }
    });
  }
  return null;
}

// ป้ายชื่อแผนก 2 บรรทัด (ใช้ทั้งฉากออฟฟิศและฉากเมือง) — sx,sy = จุดกึ่งกลางล่างของป้ายบนจอ
function roomSign(r, pal, st, sel, sx, sy) {
  const nChat = state.chats.filter((c) => c.room === r.id && c.state !== 'idle').length;
  const lv = typeof lvInfo === 'function' ? lvInfo(r.id) : { level: 1, pct: 0 };
  const lvTxt = `Lv.${lv.level}`;
  const sign = r.agent.name + (nChat ? ` · 💬 ${nChat}` : '');
  // บรรทัดบน (ใหญ่): [ทีม] ชื่อแผนก · บรรทัดล่าง: ตัวละคร + เลเวล
  const dept = (r.isRoot ? '🏠 ' : r.kind === 'video' ? '🎬 ' : '') + (r.name.length > 24 ? r.name.slice(0, 23) + '…' : r.name);
  const team = r.team ? (r.team.length > 16 ? r.team.slice(0, 15) + '…' : r.team) : '';
  const tW = team ? Math.ceil(textW(team, 9.5, 700)) + 10 : 0, nW = Math.ceil(textW(dept, 13.5, 700)) + 14;
  const topW = tW + (tW ? 4 : 0) + nW;
  const sw = Math.max(Math.round(sign.length * 4.8 + 18 + lvTxt.length * 4.6 + 6), topW);
  track([sx - sw / 2, sy - 44]); track([sx + sw / 2, sy - 44]);
  const diablo = document.documentElement.dataset.ui === 'diablo';
  const [sgBg, sgLine, sgTxt] = diablo ? ['#17120d', '#8a6d3b', '#e6d3a3'] : T().sign;
  const x0 = Math.round(sx - sw / 2), lvW = lvTxt.length * 4.6 + 4;
  const tx0 = Math.round(sx - topW / 2), ty = Math.round(sy - 41);
  const tCol = team ? teamColor(r.team) : pal.c;
  return `<g class="sign st-${st.s}" data-room="${esc(r.id)}" style="cursor:pointer"><title>${esc(`${r.name}${r.team ? ' · ทีม ' + r.team : ''}\n${r.agent.name} · Lv.${lv.level} ${lv.title || ''} · ${lv.cur || 0}/${lv.need || 100} EXP`)}</title>`
    + (team ? `<rect x="${tx0}" y="${ty + 2}" width="${tW}" height="18" rx="3" fill="${tCol}"/><text x="${tx0 + tW / 2}" y="${ty + 14.5}" font-size="9.5" font-weight="700" text-anchor="middle" fill="#ffffff">${esc(team)}</text>` : '')
    + `<rect x="${tx0 + (tW ? tW + 4 : 0)}" y="${ty}" width="${nW}" height="22" rx="3" fill="${sgBg}" stroke="${sel ? HFT.orange : tCol}" stroke-width="2"/><text x="${tx0 + (tW ? tW + 4 : 0) + nW / 2}" y="${ty + 16}" font-size="13.5" font-weight="700" text-anchor="middle" fill="${sgTxt}">${esc(dept)}</text>`
    + `<rect x="${x0}" y="${Math.round(sy - 18)}" width="${sw}" height="15" fill="${sgBg}" stroke="${sel ? HFT.orange : sgLine}" stroke-width="${sel ? 2 : 1.3}"/>`
    + `<rect x="${x0 + 2}" y="${Math.round(sy - 16)}" width="${lvW}" height="11" fill="${diablo ? '#5a1010' : '#2f3236'}"/><text x="${x0 + 2 + lvW / 2}" y="${Math.round(sy) - 7.5}" font-size="7.5" font-weight="700" text-anchor="middle" fill="#ffd96b">${lvTxt}</text>`
    + `<rect x="${Math.round(x0 + lvW + 5)}" y="${Math.round(sy - 13)}" width="5" height="5" fill="${pal.c}" stroke="${sgLine}" stroke-width=".8"/><text x="${Math.round(x0 + lvW + 12 + (sw - lvW - 14) / 2)}" y="${Math.round(sy) - 7}" font-size="8.5" text-anchor="middle" fill="${sgTxt}">${esc(sign)}</text>`
    + `<rect x="${x0}" y="${Math.round(sy - 3)}" width="${sw}" height="2.5" fill="#1a1410"/><rect class="xpfill" x="${x0}" y="${Math.round(sy - 3)}" width="${(sw * lv.pct).toFixed(1)}" height="2.5" fill="${diablo ? '#c9a24a' : '#7c5cff'}"/></g>`;
}

// ---------- โซนแผนก ----------
function zoneSVG(r, z, idx, objs) {
  const { zx, zy } = z, pal = roomPal(r), st = roomStatus(r.id), sel = state.sel === r.id, dec = decorOf(r);
  const corners = [[zx + 0.25, zy + 0.25, 0.02], [zx + ZW - 0.25, zy + 0.25, 0.02], [zx + ZW - 0.25, zy + ZD - 0.25, 0.02], [zx + 0.25, zy + ZD - 0.25, 0.02]];
  let flat = `<g class="room st-${st.s} ${sel ? 'sel' : ''}" data-room="${esc(r.id)}"><polygon class="hit" points="${pts(corners)}" fill="#fff" fill-opacity="0"/><polygon class="outline" points="${pts(corners)}" fill="none"/>`;
  flat += '</g>';
  const room = `data-room="${esc(r.id)}"`;
  // ผนังกั้นห้อง (ขอบบนสีทีม ถ้าอยู่ในทีม)
  const cap = r.team ? teamColor(r.team) : sh(pal.c, -0.25);
  for (const w of partitions(zx, zy)) objs.push([w.d, put(partSprite(w.ax, w.len, pal.c, cap), w.x, w.y), room]);
  // ของแต่งห้อง
  if (dec && Array.isArray(dec.items)) dec.items.forEach((k, s) => {
    if (!k || (s === 1 && r.kind === 'video')) return;
    const spr = decorSprite(k, pal.c, idx); if (!spr) return;
    const [dx, dy] = DECOR_SLOTS[s];
    objs.push([zx + dx + zy + dy, put(spr, zx + dx, zy + dy), room]);
  });
  // ชั้นหนังสือ — สูงตามจำนวนไฟล์
  const ch = 1.0 + Math.min(r.files, 60) / 60 * 1.4;
  objs.push([zx + 1.0 + zy + 0.55, put(SCENE === 'ktv' ? ktvSpeaker(ch, idx) : shelfSprite(ch, idx), zx + 0.3, zy + 0.3), room]);
  if (r.kind === 'video') objs.push([zx + 5.0 + zy + 0.9, put(studioSprite(), zx + 4.6, zy + 0.5), room]);
  else objs.push([zx + 5.1 + zy + 0.6, put(SCENE === 'ktv' ? ktvTable(idx) : plantSprite(idx % 4), zx + 5.1, zy + 0.6), room]);
  // เก้าอี้ + โต๊ะ
  objs.push([zx + 1.75 + zy + 2.4 - 0.25, put(chairSprite(sh(pal.c, -0.1)), zx + 1.75, zy + 2.4), room]);
  let d = put(deskSprite(st.s, Math.min(r.recent, 4)), zx + 2.25, zy + 1.2);
  if (st.s === 'working') { const [lx, ly] = P(zx + 2.95, zy + 2.34, 1.27); d += `<circle class="screen" cx="${Math.round(lx)}" cy="${Math.round(ly)}" r="7" fill="${lampCol(st.s)}" opacity=".35"/>`; }
  if (r.recent) { const [nx, ny] = P(zx + 2.45, zy + 1.9, 1.75); d += `<g class="bob"><rect x="${Math.round(nx) - 6}" y="${Math.round(ny) - 6}" width="12" height="11" fill="#33c27f" stroke="#1d6b45"/><text x="${Math.round(nx)}" y="${Math.round(ny) + 3}" font-size="8" font-weight="700" fill="#fff" text-anchor="middle">${r.recent}</text></g>`; }
  objs.push([zx + 2.7 + zy + 2.4, d, room]);
  // ที่นอนแมว ทุกโซนคู่
  if (idx % 2 === 0) objs.push([zx + 5.0 + zy + 3.9, put(catBedSprite(pal.c), zx + 5.0, zy + 3.9), room]);
  // ป้ายชื่อเหนือโต๊ะ
  z.signAt = P(zx + 2.7, zy + 2.3, 3.4);
  r._sign = roomSign(r, pal, st, sel, ...z.signAt);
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

// บรรยากาศธีมเมือง: โทนแสงตามเวลา · หน้าต่างเรืองแสง · ไฟถนน · ไฟเพดานในออฟฟิศตอนค่ำ
function cityAmbient(FW, FD, lamps, backWins) {
  const C = M();
  const ph = dayPhase(), night = ph.k === 'night' || ph.k === 'dusk' || !!C.alwaysNight;
  const [ay] = [P(-6, -6)[1]], [bx] = P(FW + 6, -6), [, by] = P(FW + 6, FD + 7), [cx] = P(-6, FD + 7);
  let g = ph.a ? `<rect class="tint" x="${cx - 60}" y="${ay - 260}" width="${bx - cx + 120}" height="${by - ay + 360}" fill="${ph.tint}" opacity="${ph.a * (C.tint || 1)}" pointer-events="none"/>` : '';
  if (night) {
    for (const w of backWins) g += `<polygon points="${pts([[w.a, 0, w.z0], [w.b, 0, w.z0], [w.b, 0, w.z1], [w.a, 0, w.z1]])}" fill="${C.winGlow}" opacity=".18" class="glowwin soft"/>`;
    for (const l of lamps) { const [lx, ly] = P(l.x + 0.35, l.y - 0.35, 0); g += `<ellipse class="lampglow" cx="${Math.round(lx)}" cy="${Math.round(ly)}" rx="34" ry="17" fill="url(#lampG)" pointer-events="none"/>`; }
    // ไฟเพดานเหนือโซนแผนก
    for (const z of Object.values(layout.zones)) { const [px, py] = P(z.zx + ZW / 2, z.zy + ZD / 2, 0.02); g += `<ellipse cx="${Math.round(px)}" cy="${Math.round(py)}" rx="70" ry="35" fill="url(#lampG)" opacity=".6" pointer-events="none"/>`; }
  }
  return g;
}

// ซูมกล้องไปที่โซนของห้อง (เว้นที่ให้แผงด้านขวาถ้าเปิดอยู่)
function focusZone(id) {
  if (PRO.on()) return PRO.focus(id);
  if (window.CATHOUSE && CATHOUSE.on()) return CATHOUSE.focus(id);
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
  if (PRO.on()) return PRO.render(); // โหมด 💼 จริงจัง วาดผังของตัวเอง (pro.js)
  if (window.CATHOUSE && CATHOUSE.on()) return CATHOUSE.render(); // ฉากบ้านออฟฟิศแมว 2D (cathouse.js)
  bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  OBJS = [];
  layout.route = null;
  if (SCENE === 'meadow' && typeof meadowSVG === 'function') return finishRender(meadowSVG()); // ฉากเมืองธรรมชาติ: meadow.js
  if (SCENE === 'town' && typeof townSVG === 'function') return finishRender(townSVG()); // ฉากเมือง: town.js
  const n = state.rooms.length + 1;
  const cols = Math.max(2, Math.ceil(Math.sqrt(n)));
  const rows = Math.ceil(n / cols);
  const FW = X0 + cols * (ZW + AIS) - AIS + 0.9, FD = Y0 + rows * (ZD + AIS) + 0.1;
  Object.assign(layout, { cols, rows, FW, FD, zones: {} });
  const Y = yardLayout(FW, FD, rows);
  layout.yard = Y;
  const rooms = orderedRooms();
  rooms.forEach((r, i) => { layout.zones[r.id] = zoneOf(i, cols); });
  // หน้าต่าง
  const backWins = [], leftWins = [];
  const city = CITY(), wz0 = city ? 0.5 : 1.05, wz1 = city ? 2.75 : 2.55, ww = city ? 2.8 : 2.2;
  for (let x = X0 + 3.6; x + ww < FW - 0.6; x += 4.6) backWins.push({ a: x, b: x + ww, z0: wz0, z1: wz1 });
  for (let y = Y0 + 1.4; y + 1.8 < FD - 0.5; y += 6.6) if (y > Y0 + 1 && (y + 1.8 < Y0 + 5.1 || y > Y0 + 7.8)) leftWins.push({ a: y, b: y + 1.8, z0: wz0, z1: city ? 2.6 : 2.4 });
  const zoneRects = rooms.map((r, i) => { const z = zoneOf(i, cols); return { x0: z.zx + 0.25, y0: z.zy + 0.25, x1: z.zx + ZW - 0.25, y1: z.zy + ZD - 0.25, pal: roomPal(r) }; });
  const fkey = `${cols}|${rows}|` + rooms.map((r) => { const p = roomPal(r); return p.c + p.rug; }).join(',');
  const floor = floorSprite({ FW, FD, zones: zoneRects, yard: Y, wins: backWins.map((w) => ({ x0: w.a, x1: w.b, reach: 1.55 })), key: fkey });
  // กรอบภาพสำหรับปุ่มพอดีจอ: บ้าน + ลาน
  track(P(0, 0, WALL_H + 0.6)); track(P(FW, 0, WALL_H)); track(P(0, FD + 1, WALL_H)); track(P(FW + 2.2, FD + 5.2, 0)); track(P(X0 - 2, FD + 5.2, 0)); track(P(FW + 2.5, 0, 0));
  let svg = `<defs><radialGradient id="fireG"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset=".5" stop-color="#ff7a2a" stop-opacity=".18"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient><radialGradient id="lampG"><stop offset="0" stop-color="${city ? M().glow : '#ffe7a8'}" stop-opacity=".5"/><stop offset=".6" stop-color="${city ? M().glow : '#ffd27a'}" stop-opacity=".12"/><stop offset="1" stop-color="${city ? M().glow : '#ffd27a'}" stop-opacity="0"/></radialGradient></defs>`;
  svg += put(floor, 0, 0);
  const ph = dayPhase(), night = ph.k === 'night' || ph.k === 'dusk' || !!(city && M().alwaysNight);
  const F = city ? cityScape(FW, FD, night) : forest(FW, FD, Y);
  if (city) { // ตึกสูง: ไกล → ใกล้, ตึกฝั่งซ้ายวาดทีหลังตึกฝั่งหลัง
    track(P(-6.2, -6.2, 11.5));
    svg += F.back.sort((a, b) => a.x + a.y - (b.x + b.y)).map((b) => put(buildingSprite(b.s, +b.w.toFixed(2), +b.d.toFixed(2), +b.h.toFixed(2), night), b.x, b.y)).join('');
  } else svg += F.back.sort((a, b) => a.x + a.y - (b.x + b.y)).map((t) => put(treeSprite(t.kind, t.s), t.x, t.y)).join('');
  svg += put(wallsSprite(FW, FD, backWins, leftWins, `${FW}|${FD}`), 0, 0);
  const oName = state.office && state.office.name, brandFill = city ? M().brand : '#4e2f19';
  svg += oName ? wallText(0.85, 2.12, esc(oName), Math.max(6, Math.min(12, Math.floor(96 / (oName.length * 0.62)))), brandFill, 'brandtxt')
    : (() => { // ยังไม่ตั้งชื่อออฟฟิศ → ป้ายแสดงโลโก้ (*คำ* = สีส้ม)
      const b = typeof brandText === 'function' ? brandText() : 'HOME*FIT*TOOLS';
      const plain = b.replace(/\*/g, '');
      return wallText(0.85, 2.12, esc(b).replace(/\*([^*]+)\*/g, '<tspan fill="#FD5003">$1</tspan>'), Math.max(6, Math.min(12, Math.floor(96 / (plain.length * 0.62)))), brandFill, 'brandtxt');
    })();
  svg += wallText(0.9, 1.72, city ? M().subText : 'HOME OFFICE · IN THE WOODS', 5.5, city ? M().sub : '#7a4a2a', 'subtxt');
  { const [kx, ky] = P(0, Y0 + 0.9, 2.45); svg += city
    ? `<g transform="matrix(0.894 -0.447 0 1 ${Math.round(kx)} ${Math.round(ky)})"><circle r="8.5" fill="#ffffff" stroke="#26282d" stroke-width="1.6"/><path d="M0,0 V-5 M0,0 H4" stroke="#26282d" stroke-width="1.3"/></g>`
    : `<g transform="matrix(0.894 -0.447 0 1 ${Math.round(kx)} ${Math.round(ky)})"><rect x="-8" y="-8" width="16" height="16" fill="#f4ece0" stroke="#4e2f19" stroke-width="2"/><path d="M0,0 V-5 M0,0 H4" stroke="#3a2414" stroke-width="1.5"/></g>`; }
  // วัตถุทั้งหมด → เรียงตามความลึก
  const objs = [];
  const ktv = SCENE === 'ktv';
  const G = ktv ? ktvStage(FW, objs) : gym(FW, objs), K = kitchen(FD, objs), YO = city ? cityYardObjects(Y, objs) : yardObjects(Y, objs);
  if (ktv) ktvBar(objs);
  let zonesFlat = '';
  rooms.forEach((r, i) => { zonesFlat += zoneSVG(r, layout.zones[r.id], i, objs); });
  zonesFlat += ghostZone(zoneOf(state.rooms.length, cols));
  svg += zonesFlat;
  for (const o of objs) obj(o[0], o[1], o[2] || '');
  for (const t of F.front) obj(t.x + t.y, put(city ? cityProp(t.kind, t.s) : treeSprite(t.kind, t.s), t.x, t.y));
  layout.spots = [...G.spots, ...K.spots, ...YO.spots];
  layout.catSpots = [...G.catSpots, ...K.catSpots, ...YO.catSpots, ...Object.values(layout.zones).flatMap((z) => z.catSpots || [])];
  layout.wander = [];
  for (let k = 0; k <= rows; k++) for (let j = 0; j <= cols; j++) layout.wander.push({ x: aisleX(j), y: aisleY(k) });
  OBJS.sort((a, b) => a.d - b.d);
  svg += `<g id="objs">${OBJS.map((o) => o.svg).join('')}</g>`;
  svg += city ? cityAmbient(FW, FD, F.lamps, backWins) : ambient(FW, FD, Y, backWins);
  if (ktv) svg += ktvAmbient(FW, FD);
  svg += state.rooms.map((r) => r._sign || '').join('');
  svg += '<g id="bubbles" style="pointer-events:none"></g>';
  layout.sig = cols + '|' + rooms.map((r) => r.id).join('|');
  finishRender(svg);
}
function finishRender(svg) {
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
// ---------- MMORPG: +EXP ลอยขึ้นเหนือโต๊ะ · LEVEL UP! ----------
function onXP(ev) {
  render();
  if (PRO.on()) return;
  const z = layout.zones[ev.room], r = typeof roomById === 'function' ? roomById(ev.room) : null;
  const g = document.getElementById('bubbles');
  if (z && g) {
    const [x, y] = z.signAt || P(z.zx + 2.7, z.zy + 2.3, 3.4);
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('x', Math.round(x)); t.setAttribute('y', Math.round(y) - 26); t.setAttribute('text-anchor', 'middle');
    t.setAttribute('class', 'xpfloat'); t.textContent = `+${ev.gained} EXP`;
    g.appendChild(t); setTimeout(() => t.remove(), 2200);
  }
  if (!ev.up) return;
  const name = r ? r.agent.name : 'น้อง';
  const title = typeof lvInfo === 'function' ? lvInfo(ev.room).title : '';
  document.getElementById('lvup')?.remove();
  const box = document.createElement('div');
  box.id = 'lvup';
  box.innerHTML = `<div class="lvbig">LEVEL UP!</div><div class="lvsub">${esc(name)} → Lv.${ev.level} <span>${title}</span></div>`;
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3600);
  if (window.SFX) { SFX.play('done'); setTimeout(() => SFX.play('ping'), 180); setTimeout(() => SFX.play('done'), 380); }
  if (z) state.chatter = { room: ev.room, text: `🎉 เลเวลอัป! Lv.${ev.level} แล้ว`, until: Date.now() + 5000 };
}
window.onXP = onXP;

// ปุ่มเปลี่ยนฉาก: บนแถบด้านบน (สลับวน) + ในหน้าตั้งค่า (เลือกตรงๆ)
(() => {
  const b = document.getElementById('btnScene');
  if (b) b.onclick = () => { const i = SCENES.findIndex((x) => x.id === SCENE); setScene(SCENES[(i + 1) % SCENES.length].id); };
  const s = document.getElementById('setScene');
  if (s) s.onclick = (e) => { const t = e.target.closest('[data-scene]'); if (t) setScene(t.dataset.scene); };
  sceneButtons();
})();
