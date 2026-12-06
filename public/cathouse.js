// ===== ฉาก 🐱 บ้านออฟฟิศแมว (cathouse) — บ้านตัดครึ่งมองจากด้านหน้าแบบ 2D แต่ละห้อง = 1 แผนก มีแมวประจำห้องทำงานอยู่ =====
// + ฉาก 🏜️ หอการค้าทะเลทราย (market) — ห้องโถงใหญ่ภาพเดียว แต่ละแผนก = 1 โต๊ะบนพรม ใช้ตัวละครนักผจญภัย (คน) เสมอ · ภาพใน art/market/
// office.js เรียก CATHOUSE.render() แทนการวาดฉาก iso เมื่อเลือกฉากนี้ — ฟังก์ชันอื่นของแอป (แชท ห้อง งาน ตั้งเวลา พอร์ต ฯลฯ) ใช้ได้เหมือนเดิม
// ภาพทั้งหมดอยู่ใน public/art/cathouse/ (วาดด้วย Codex จากแบบของผู้ใช้ แล้วตัดพื้นชมพูออก)
// ใช้ของจาก app.js / office.js: state, $, esc, short, roomStatus, orderedRooms, openRoom, addRoom, updateChips, fit, applyVB, drag, bounds, layout
window.CATHOUSE = (function () {
  const ART = 'art/cathouse/';
  const RW = 540, RH = 360, BEAM = 16, CEO_H = 400; // ขนาดห้อง · คานไม้ระหว่างห้อง · ความสูงห้องหัวหน้า (ชั้นบนสุด)
  const SPR = 1.2; // สเกลแมว (ยืนสูง ~150px ใน atlas → ~93 หน่วย)

  // ธีมห้อง: เดาจากชื่อห้อง → ได้ภาพห้อง + แมวประจำ + ไอคอน/สีป้าย
  const THEMES = {
    ceo: { cat: 'goldy', name: 'Goldy', icon: '👑', col: '#c98a1c', re: null },
    data: { cat: 'panu', name: 'Panu', icon: '📊', col: '#3f7a4a', re: /data|analy|sheet|csv|ledger|dashboard|ข้อมูล|วิเคราะห์/i },
    affiliate: { cat: 'meeko', name: 'Meeko', icon: '🛒', col: '#c84a5a', re: /affiliate|shop|product|review|clip|video|tiktok|reel|คลิป|สินค้า|รีวิว/i },
    risk: { cat: 'bully', name: 'Bully', icon: '🛡️', col: '#3b4250', re: /risk|port|mt5|ea\b|trade|trader|forex|gold|ทอง|เทรด|พอร์ต|ความเสี่ยง/i },
    cafe: { cat: 'nomy', name: 'Nomy', icon: '☕', col: '#a0612e', re: /community|chat|line|telegram|support|fan|ชุมชน|แชท|ตอบ/i },
    automation: { cat: 'pixel', name: 'Pixel', icon: '🤖', col: '#2f5fa8', re: /auto|code|dev|bot|script|api|app|hft|โค้ด|ระบบ/i },
    news: { cat: 'mimi', name: 'Mimi', icon: '📰', col: '#6a4c93', re: /news|ข่าว|digest|daily|สรุป/i },
    ads: { cat: 'rocket', name: 'Rocket', icon: '📣', col: '#d0702a', re: /ads|marketing|seo|growth|backlink|campaign|โฆษณา|การตลาด/i },
    research: { cat: 'coco', name: 'Coco', icon: '📚', col: '#3d8f8a', re: /research|doc|report|write|blog|content|วิจัย|เขียน|บทความ/i },
    generic: { cat: null, name: '', icon: '📁', col: '#7a5a3a', re: null },
  };
  const THEME_TH = { ceo: '👑 ห้องหัวหน้า (CEO)', data: '📊 Data Lab', affiliate: '🛒 Affiliate Studio', risk: '🛡️ Risk Room', cafe: '☕ Community Cafe', automation: '🤖 Automation Lab', news: '📰 News Room', ads: '📣 Ads Center', research: '📚 ห้องสมุดวิจัย', generic: '📁 ห้องทำงานทั่วไป' };
  const cfg = () => (state.office && state.office.cathouse) || {};
  const pick = (id) => ((cfg().rooms || {})[id]) || {};
  const CAT_ORDER = ['goldy', 'panu', 'meeko', 'bully', 'nomy', 'pixel', 'mimi', 'rocket', 'coco'];
  const CAT_NAME = { goldy: 'Goldy', panu: 'Panu', meeko: 'Meeko', bully: 'Bully', nomy: 'Nomy', pixel: 'Pixel', mimi: 'Mimi', rocket: 'Rocket', coco: 'Coco' };
  // แบบตัวละคร "นักผจญภัย" (oa-charStyle = hero): ใช้ช่องของแมวแต่ละตัว แต่โหลดสไปรต์คนแทน (art/heroes/)
  let STYLE_HERO = false; try { STYLE_HERO = localStorage.getItem('oa-charStyle') === 'hero'; } catch (e) {}
  const HERO_OF = { goldy: 'aria', panu: 'ken', meeko: 'rina', bully: 'dara', nomy: 'sol', pixel: 'bao', mimi: 'mina', rocket: 'tomo', coco: 'elder' };
  const HERO_NAME = { aria: 'Aria', ken: 'Ken', rina: 'Rina', dara: 'Dara', sol: 'Sol', bao: 'Bao', mina: 'Mina', tomo: 'Tomo', elder: 'Elder' };
  const market = () => typeof SCENE !== 'undefined' && SCENE === 'market' && !(window.PRO && PRO.on());
  const plaza = () => typeof SCENE !== 'undefined' && SCENE === 'plaza' && !(window.PRO && PRO.on());
  const heroMode = () => STYLE_HERO || market() || plaza(); // ฉากตลาด/ลานเมืองใช้คนเสมอ
  const K = (c) => (heroMode() ? 'hero_' + HERO_OF[c] : c); // คีย์ใน ATLAS/IMG
  const sheet = (c) => (heroMode() ? 'art/heroes/hero_' + HERO_OF[c] : ART + 'cat_' + c);
  const nameOf = (c) => (heroMode() ? HERO_NAME[HERO_OF[c]] : CAT_NAME[c]);
  const GROUND_SOIL = '#502609'; // สีดินต่อจากภาพพื้นลงไปด้านล่าง
  const DESK = { cafe: 'table', risk: 'deskDark', automation: 'deskGlass' };

  // ---------- โหลดสไปรต์ (atlas + json ตำแหน่งเฟรม) ----------
  const ATLAS = {}, IMG = {};
  const loadings = {};
  function loadAll() {
    const mode = heroMode() ? 'h' : 'c';
    if (loadings[mode]) return loadings[mode];
    return (loadings[mode] = Promise.all(CAT_ORDER.map((c) => { const k = K(c), sh = sheet(c); return fetch(sh + '.json').then((r) => r.json()).then((f) => {
      const im = new Image(); im.src = sh + '.webp'; IMG[k] = im;
      ATLAS[k] = { f, w: Math.max(...Object.values(f).map((v) => v.x + v.w)), h: Math.max(...Object.values(f).map((v) => v.y + v.h)) };
    }).catch(() => {}); })).then(() => Promise.all(Object.values(IMG).map((im) => im.decode().catch(() => {})))).then(() => {
      if (on()) render(); else if (window.PIXC && (PIXC.STYLE === 'cat' || PIXC.STYLE === 'hero') && typeof window.render === 'function') window.render(); // ฉากอื่นที่ใช้ตัวละครแบบแมว
    }));
  }

  const on = () => typeof SCENE !== 'undefined' && (SCENE === 'cathouse' || SCENE === 'market' || SCENE === 'plaza') && !(window.PRO && PRO.on());
  const zones = {}; // room id → {x, y, w, h, theme, cat}
  const sims = {};  // room id → แมวที่เดินอยู่ในห้อง

  function assign(rooms) {
    const used = new Set(), out = {};
    for (const r of rooms) { const t = pick(r.id).theme; if (THEMES[t]) { out[r.id] = t; used.add(t); } }
    for (const r of rooms) {
      if (out[r.id]) continue;
      let t = r.isRoot && !used.has('ceo') ? 'ceo' : null;
      if (!t) for (const [k, v] of Object.entries(THEMES)) if (v.re && !used.has(k) && v.re.test(r.name + ' ' + r.id)) { t = k; break; }
      out[r.id] = t; if (t) used.add(t);
    }
    // ห้องที่เดาไม่ได้ → ธีมที่ยังว่าง แล้วค่อยเป็นห้องทั่วไป
    const free = Object.keys(THEMES).filter((k) => k !== 'ceo' && k !== 'generic' && !used.has(k));
    for (const r of rooms) if (!out[r.id]) { out[r.id] = free.shift() || 'generic'; }
    // แมว: ธีมทั่วไปได้แมวที่ยังไม่มีห้อง วนไปเรื่อยๆ
    const cats = {};
    for (const r of rooms) { const c = pick(r.id).cat; if (CAT_NAME[c]) cats[r.id] = c; }
    const catUsed = new Set(Object.values(cats));
    for (const r of rooms) if (!cats[r.id]) { const c = THEMES[out[r.id]].cat; if (c && !catUsed.has(c)) { cats[r.id] = c; catUsed.add(c); } }
    const spare = CAT_ORDER.filter((c) => !catUsed.has(c));
    let k = 0;
    for (const r of rooms) if (!cats[r.id]) cats[r.id] = spare.length ? spare[k++ % spare.length] : CAT_ORDER[k++ % CAT_ORDER.length];
    return { theme: out, cats };
  }

  // ---------- วาดบ้าน ----------
  // วาดใหม่ทั้งฉากเฉพาะตอนโครงเปลี่ยน (ห้อง/ชื่อ/ธีม/ตัวละคร/ชื่อป้าย/ฉาก/โหลดภาพเสร็จ) — คลิกเลือกห้องหรือสถานะงานเปลี่ยน
  // แค่อัปเดตกรอบห้องในที่เดิม ตัวละครที่กำลังเดิน/คุยกันจึงเดินต่อได้ ไม่สะดุด
  let lastSig = '';
  const paintRooms = () => document.querySelectorAll('#office .ch-room').forEach((g) => {
    const id = g.dataset.room, c = `ch-room st-${roomStatus(id).s}${state.sel === id ? ' sel' : ''}`;
    if (g.getAttribute('class') !== c) g.setAttribute('class', c);
  });
  function render() {
    loadAll();
    const rooms = orderedRooms();
    const { theme, cats } = assign(rooms);
    const sig = [SCENE, heroMode(), Object.keys(ATLAS).join(), cfg().title || '', rooms.map((r) => [r.id, r.name, r.isRoot, theme[r.id], cats[r.id]].join('~')).join('|')].join('#');
    const svgEl = $('#office');
    if (sig === lastSig && svgEl.querySelector('#chFront')) { paintRooms(); holoUpdate(); if (typeof updateChips === 'function') updateChips(); return; }
    lastSig = sig;
    if (market()) return renderMarket(rooms, theme, cats);
    if (plaza()) return renderPlaza(rooms, theme, cats);
    const top = rooms.filter((r) => r.isRoot), rest = rooms.filter((r) => !r.isRoot);
    const cols = rest.length <= 6 ? 3 : 4;
    const W = cols * RW + (cols + 1) * BEAM;
    for (const k of Object.keys(zones)) delete zones[k];
    // ชั้นบนสุด: ห้องหัวหน้า (กว้างเต็มบ้าน)
    let y = 0;
    for (const r of top) { zones[r.id] = { x: BEAM, y: y + BEAM, w: W - BEAM * 2, h: CEO_H, theme: theme[r.id], cat: cats[r.id] }; y += CEO_H + BEAM; }
    // ชั้นล่าง: แถวละ cols ห้อง — แถวสุดท้ายยืดห้องให้เต็มความกว้าง (+ช่องเพิ่มแผนก)
    const cells = [...rest.map((r) => r.id), '+add'];
    for (let i = 0; i < cells.length; i += cols) {
      const row = cells.slice(i, i + cols), w = (W - BEAM * (row.length + 1)) / row.length;
      row.forEach((id, j) => {
        const z = { x: BEAM + j * (w + BEAM), y: y + BEAM, w, h: RH };
        if (id === '+add') zones['+add'] = z; else zones[id] = { ...z, theme: theme[id], cat: cats[id] };
      });
      y += RH + BEAM;
    }
    const H = y + BEAM;
    const roofH = W * 0.36, roofW = W * 1.14;

    const GH = H * 0.95, GW = GH * 2, GRH = 150, GRW = GRH * 3; // สวนด้านหลัง (1536x768) · พื้นดิน (1536x512)
    const X0 = -W * 6, XW = W * 13; // กว้างพอให้ลาก/ซูมออกแล้วไม่เห็นขอบ
    let svg = `<defs><linearGradient id="chSky" gradientUnits="userSpaceOnUse" x1="0" y1="${-roofH - 900}" x2="0" y2="${H}"><stop offset="0" stop-color="#5fb2ea"/><stop offset=".7" stop-color="#a9dcf5"/><stop offset="1" stop-color="#e6f6fc"/></linearGradient>
      <pattern id="chGarden" patternUnits="userSpaceOnUse" x="${W / 2 - GW / 2}" y="${H - GH + 6}" width="${GW}" height="${GH}"><image href="${ART}bg_garden.webp" width="${GW + 1}" height="${GH}" preserveAspectRatio="none"/></pattern>
      <pattern id="chGround" patternUnits="userSpaceOnUse" x="0" y="${H - 22}" width="${GRW}" height="${GRH}"><image href="${ART}ground.webp" width="${GRW + 1}" height="${GRH}" preserveAspectRatio="none"/></pattern>
      <filter id="chShadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#2a1a0a" flood-opacity=".35"/></filter></defs>`;
    svg += `<g class="ch-bg" pointer-events="none"><rect x="${X0}" y="${-roofH - 4000}" width="${XW}" height="${H + roofH + 4000}" fill="url(#chSky)"/>
      <rect x="${X0}" y="${H - GH + 6}" width="${XW}" height="${GH}" fill="url(#chGarden)"/>
      <rect x="${X0}" y="${H - 22}" width="${XW}" height="${GRH}" fill="url(#chGround)"/>
      <rect x="${X0}" y="${H - 22 + GRH - 2}" width="${XW}" height="4000" fill="${GROUND_SOIL}"/></g>`;
    // ผนังไม้ใต้หน้าจั่ว (ตัดพอดีขอบในของหลังคา) — วางก่อนตัวบ้าน ให้ตัวบ้านทับส่วนล่าง
    svg += `<image href="${ART}roof_fill.webp" x="${(W - roofW) / 2}" y="${-roofH + 30}" width="${roofW}" height="${roofH}" preserveAspectRatio="none" pointer-events="none"/>`;
    // ตัวบ้าน (ผนังไม้ด้านนอก = คาน)
    svg += `<rect x="0" y="0" width="${W}" height="${H}" rx="6" fill="#6b4226" filter="url(#chShadow)"/>`;
    svg += `<image href="${ART}roof.webp" x="${(W - roofW) / 2}" y="${-roofH + 30}" width="${roofW}" height="${roofH}" preserveAspectRatio="none" pointer-events="none"/>`;
    const title = esc(houseTitle());
    svg += `<text x="${W / 2}" y="${(-roofH + 30 + roofH * 0.70).toFixed(1)}" dominant-baseline="central" text-anchor="middle" class="ch-title" data-roof="1" font-size="${Math.round(W / 26)}">${title}</text>`;

    for (const r of rooms) svg += roomSVG(r, zones[r.id]);
    const a = zones['+add'];
    if (a) svg += `<g class="ch-add" data-add="1"><rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" fill="#f3e4cc" opacity=".55" stroke="#a07a50" stroke-width="3" stroke-dasharray="12 9"/><text x="${a.x + a.w / 2}" y="${a.y + a.h / 2 + 8}" text-anchor="middle" font-size="26" fill="#7a5a3a" font-weight="700">+ เพิ่มแผนก</text></g>`;
    svg += '<g id="chCats"></g><g id="chFront"></g><g id="chTags"></g><g id="chBubbles"></g>';

    finish(svg, rooms, { minX: -20, maxX: W + 20, minY: -roofH + 20, maxY: H + 30 });
  }

  // ---------- 🏜️ หอการค้าทะเลทราย: ห้องโถงภาพเดียว + โต๊ะบนพรมเรียงเป็นแถว ----------
  const MART = 'art/market/';
  const MDESK = { cafe: 'table', research: 'counter', data: 'counter', risk: 'counter' };
  function renderMarket(rooms, theme, cats) {
    const CW = 460, CHh = 340, n = rooms.length + 1;
    const cols = Math.min(4, Math.max(3, Math.ceil(Math.sqrt(n * 1.6))));
    const rowsN = Math.ceil(n / cols), GW = cols * CW;
    for (const k of Object.keys(zones)) delete zones[k];
    const cells = [...rooms.map((r) => r.id), '+add'];
    cells.forEach((id, i) => {
      const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), off = (GW - inRow * CW) / 2; // แถวสุดท้ายจัดกึ่งกลาง
      const z = { x: off + (i % cols) * CW, y: r * CHh, w: CW, h: CHh };
      if (id === '+add') zones['+add'] = z; else zones[id] = { ...z, theme: theme[id], cat: cats[id] };
    });
    const GH = rowsN * CHh;
    const BW = GW * 1.32, BH = BW / 1.5, BX = (GW - BW) / 2, BY = -BH * 0.545 + 24; // พื้นว่างในภาพเริ่มที่ 54.5% ของความสูง
    const bottom = Math.max(BY + BH, GH + 60);
    let svg = `<defs><pattern id="mkFloor" patternUnits="userSpaceOnUse" x="0" y="0" width="300" height="300"><image href="${MART}floor.webp" width="301" height="301" preserveAspectRatio="none"/></pattern>
      <linearGradient id="mkFade" x1="0" y1="0" x2="0" y2="1"><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <linearGradient id="mkFadeH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000"/><stop offset=".05" stop-color="#fff"/><stop offset=".95" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <mask id="mkMask" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#mkFade)"/></mask>
      <mask id="mkMaskH" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#mkFadeH)"/></mask></defs>`;
    svg += `<g pointer-events="none"><rect x="${BX - BW * 3}" y="${BY - BH * 3}" width="${BW * 7}" height="${BH * 7 + GH}" fill="#e3c28e"/>
      <rect x="${BX - BW * 3}" y="${BY + BH * 0.6}" width="${BW * 7}" height="${BH * 3 + GH}" fill="url(#mkFloor)"/>
      <g mask="url(#mkMaskH)"><image href="${MART}hall.webp" x="${BX}" y="${BY}" width="${BW}" height="${BH}" preserveAspectRatio="none" mask="url(#mkMask)"/></g></g>`;
    // ป้ายชื่อแขวน (คลิกเพื่อแก้ชื่อ)
    const sw = BW * 0.3, sh = sw * 0.555, sx = GW / 2 - sw / 2, sy = BY + BH * 0.035;
    svg += `<g data-roof="1" style="cursor:pointer"><image href="${MART}sign.webp" x="${sx}" y="${sy}" width="${sw}" height="${sh}" preserveAspectRatio="xMidYMid meet"/>
      <text x="${GW / 2}" y="${sy + sh * 0.6}" dominant-baseline="central" text-anchor="middle" class="ch-title mk-title" font-size="${Math.round(sw / 13)}">${esc(cfg().title || 'OFFICE AGENT')}</text></g>`;
    for (const r of rooms) svg += stationSVG(r, zones[r.id]);
    const a = zones['+add'];
    if (a) svg += `<g class="ch-add" data-add="1"><ellipse cx="${a.x + a.w / 2}" cy="${a.y + a.h - 50}" rx="${a.w * 0.4}" ry="${a.h * 0.17}" fill="#fff6e0" opacity=".5" stroke="#a07a50" stroke-width="3" stroke-dasharray="12 9"/><text x="${a.x + a.w / 2}" y="${a.y + a.h - 42}" text-anchor="middle" font-size="24" fill="#6b4a2a" font-weight="700">+ เพิ่มโต๊ะแผนก</text></g>`;
    svg += '<g id="chCats"></g><g id="chFront"></g><g id="chTags"></g><g id="chBubbles"></g>';
    finish(svg, rooms, { minX: BX + BW * 0.06, maxX: BX + BW * 0.94, minY: BY + 10, maxY: bottom });
  }
  function stationSVG(r, z) {
    const th = THEMES[z.theme] || THEMES.generic;
    const st = roomStatus(r.id).s, sel = state.sel === r.id;
    const label = (th.icon ? th.icon + ' ' : '') + r.name;
    const lw = Math.min(z.w - 30, 26 + label.length * 14), cx = z.x + z.w / 2, fy = z.y + z.h - 50;
    return `<g class="ch-room st-${st}${sel ? ' sel' : ''}" data-room="${esc(r.id)}">
      <rect x="${z.x + 10}" y="${z.y + 10}" width="${z.w - 20}" height="${z.h - 20}" fill="#000" opacity="0"/>
      <image href="${MART}rug.webp" x="${cx - z.w * 0.44}" y="${fy - z.h * 0.2}" width="${z.w * 0.88}" height="${z.h * 0.4}" preserveAspectRatio="none"/>
      <ellipse class="ch-glow" cx="${cx}" cy="${fy}" rx="${z.w * 0.45}" ry="${z.h * 0.21}" fill="none" stroke-width="6"/>
      <g class="ch-label"><rect x="${cx - lw / 2}" y="${z.y - 14}" width="${lw}" height="34" rx="8" fill="${th.col}" stroke="#f3d9a0" stroke-width="2.5" opacity=".95"/>
      <text x="${cx}" y="${z.y + 9}" text-anchor="middle" font-size="19" font-weight="700" fill="#fff8e6">${esc(short(label, 26))}</text></g>
    </g>`;
  }

  // ---------- 🏰 ลานเมืองหลวง: แต่ละแผนก = ร้านแผงลอยมีป้ายชื่อ ตัวละครยืนหลังเคาน์เตอร์ · มี HUD เกมใน mmohud.js ----------
  const PART = 'art/plaza/';
  const PZSHADOW = '<ellipse class="pz-csh" cx="9" cy="-3" rx="34" ry="9" fill="#241d48" opacity=".48" filter="url(#pzBlurS)"/>'; // เงาใต้เท้าตัวละคร (แดดจากซ้าย → เงาเยื้องขวา)
  const STALL = ['red', 'purple', 'navy'];
  const PZ = { CW: 430, CH: 480, SW: 360, ped: 0.552 }; // ช่องร้าน · ความกว้างร้าน (ภาพ 460x495) · สัดส่วนสูง/กว้างของแท่นโฮโลแกรม
  const STALL_TH = { ceo: '👑 ร้านหัวหน้า (ทอง-แดง)', data: '📊 ร้านข้อมูล (จอกราฟ)', affiliate: '🛒 ร้านรีวิวสินค้า', risk: '🛡️ ร้านเทรด/ความเสี่ยง (ตาชั่งทอง)', cafe: '☕ ร้านกาแฟ', automation: '🤖 ร้านระบบอัตโนมัติ (หุ่นยนต์)', news: '📰 ร้านข่าว', ads: '📣 ร้านโฆษณา (โทรโข่ง)', research: '📚 ร้านหนังสือ/วิจัย', generic: '🎪 ร้านทั่วไป (ผ้าลายสลับสี)' };
  function renderPlaza(rooms, theme, cats) {
    const n = rooms.length + 1, cols = Math.min(4, Math.max(3, Math.ceil(Math.sqrt(n * 1.6))));
    const rowsN = Math.ceil(n / cols), GW = cols * PZ.CW;
    for (const k of Object.keys(zones)) delete zones[k];
    [...rooms.map((r) => r.id), '+add'].forEach((id, i) => {
      const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), off = (GW - inRow * PZ.CW) / 2;
      const z = { x: off + (i % cols) * PZ.CW, y: r * PZ.CH, w: PZ.CW, h: PZ.CH, i };
      if (id === '+add') zones['+add'] = z; else zones[id] = { ...z, theme: theme[id], cat: cats[id] };
    });
    const GH = rowsN * PZ.CH, FH = 360; // ลานน้ำพุด้านหน้า
    const BW = GW * 1.3, BH = BW / 1.5, BX = (GW - BW) / 2, BY = -BH * 0.5 + 10; // ลานว่างในภาพเริ่มที่ ~50% ของความสูง
    const bottom = Math.max(BY + BH, GH + FH);
    let svg = `<defs><pattern id="pzFloor" patternUnits="userSpaceOnUse" x="0" y="0" width="${BW / 3}" height="${BW / 6}"><image href="${PART}floor.webp" width="${BW / 3 + 1}" height="${BW / 6 + 1}" preserveAspectRatio="none"/></pattern>
      <linearGradient id="pzFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".05" stop-color="#fff"/><stop offset=".85" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <linearGradient id="pzFadeH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000"/><stop offset=".04" stop-color="#fff"/><stop offset=".96" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <mask id="pzMask" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#pzFade)"/></mask>
      <mask id="pzMaskH" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#pzFadeH)"/></mask>
      <linearGradient id="pzBeam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7fefff" stop-opacity=".55"/><stop offset="1" stop-color="#7fefff" stop-opacity="0"/></linearGradient>
      <linearGradient id="pzSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c63c9"/><stop offset="1" stop-color="#2b91fe"/></linearGradient>
      <linearGradient id="pzFadeWL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000"/><stop offset=".22" stop-color="#fff"/><stop offset=".93" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <linearGradient id="pzFadeWR" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000"/><stop offset=".07" stop-color="#fff"/><stop offset=".78" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <mask id="pzMaskWL" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#pzFadeWL)"/></mask>
      <mask id="pzMaskWR" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#pzFadeWR)"/></mask>
      <pattern id="pzHills" patternUnits="userSpaceOnUse" x="${BX}" y="${BY + BH * 0.42 - BW / 3 + 40}" width="${BW * 2}" height="${BW / 3}"><image href="${PART}far_hills.webp" width="${BW + 1}" height="${BW / 3}" preserveAspectRatio="none"/><image href="${PART}far_hills.webp" width="${BW + 1}" height="${BW / 3}" preserveAspectRatio="none" transform="translate(${BW * 2},0) scale(-1,1)"/></pattern>
      <linearGradient id="pzHaze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfeaf2" stop-opacity=".85"/><stop offset="1" stop-color="#dfeaf2" stop-opacity="0"/></linearGradient>
      <linearGradient id="pzAO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2350" stop-opacity=".32"/><stop offset="1" stop-color="#2a2350" stop-opacity="0"/></linearGradient>
      <radialGradient id="pzSun" cx="0" cy="0" r="1"><stop offset="0" stop-color="#fff1c4" stop-opacity=".55"/><stop offset=".45" stop-color="#ffe2a0" stop-opacity=".18"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient>
      <radialGradient id="pzPool" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6dc" stop-opacity=".35"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></radialGradient>
      <radialGradient id="pzLamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd27a" stop-opacity=".75"/><stop offset=".35" stop-color="#ffb84a" stop-opacity=".25"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
      <linearGradient id="pzRay" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8dc" stop-opacity=".5"/><stop offset="1" stop-color="#fff8dc" stop-opacity="0"/></linearGradient>
      <filter id="pzBlur" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="7"/></filter>
      <filter id="pzBlurS" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="3"/></filter></defs>`;
    // ฉากหลังกว้างเต็มจอ: ฟ้า → เนินเขาไกล (สลับกระจกซ้ำได้ไม่มีรอย) → พื้นลาน → ปีกเมืองซ้าย/ขวา → ตึกกิลด์กลาง
    const HZ = BY + BH * 0.42, HH = BW / 3, LX = BX - BW + BW * 0.07, RX = BX + BW - BW * 0.07, FAR = BW * 9;
    svg += `<g pointer-events="none"><rect x="${BX - FAR}" y="${BY - BH * 4}" width="${FAR * 2 + BW}" height="${BH * 4 + HZ - BY - HH + 60}" fill="url(#pzSky)"/>
      <rect x="${BX - FAR}" y="${HZ - HH + 40}" width="${FAR * 2 + BW}" height="${HH}" fill="url(#pzHills)"/>
      <rect x="${BX - FAR}" y="${HZ}" width="${FAR * 2 + BW}" height="${BH * 4 + GH}" fill="url(#pzFloor)"/>
      <rect x="${BX - FAR}" y="${HZ}" width="${FAR * 2 + BW}" height="90" fill="url(#pzHaze)"/>
      <g mask="url(#pzMaskWL)"><image href="${PART}wing_left.webp" x="${LX}" y="${BY}" width="${BW}" height="${BH}" preserveAspectRatio="none" mask="url(#pzMask)"/></g>
      <g mask="url(#pzMaskWR)"><image href="${PART}wing_right.webp" x="${RX}" y="${BY}" width="${BW}" height="${BH}" preserveAspectRatio="none" mask="url(#pzMask)"/></g>
      <g mask="url(#pzMaskH)"><image href="${PART}plaza.webp" x="${BX}" y="${BY}" width="${BW}" height="${BH}" preserveAspectRatio="none" mask="url(#pzMask)"/></g>
      <rect x="${LX}" y="${BY + BH * 0.8}" width="${RX + BW - LX}" height="120" fill="url(#pzAO)" opacity=".7"/>
      <ellipse cx="${GW / 2}" cy="${GH * 0.55}" rx="${GW * 0.85}" ry="${GH * 0.75 + 200}" fill="url(#pzPool)"/></g>`;
    // เงาตกกระทบ (แสงแดดมาจากซ้ายบน → เงาเอียงไปขวาล่าง) ของร้าน เสาไฟ น้ำพุ ม้านั่ง แท่นโฮโลแกรม — วาดบนพื้นก่อนทุกอย่าง
    const shadow = (x1, x2, y, len, op = 0.3) => `<path d="M${x1},${y} L${x2},${y} L${x2 + len * 0.9},${y + len * 0.42} L${x1 + len * 0.9},${y + len * 0.42}Z" fill="#241d48" opacity="${op}" filter="url(#pzBlur)"/>`;
    svg += '<g pointer-events="none" class="pz-shadows">';
    for (const r of rooms) { const z = zones[r.id], cx = z.x + z.w / 2, b = z.y + z.h - 72; svg += shadow(cx - PZ.SW * 0.42, cx + PZ.SW * 0.42, b - 40, 170, 0.42) + `<ellipse cx="${cx + 12}" cy="${b + 2}" rx="${PZ.SW * 0.52}" ry="22" fill="#241d48" opacity=".38" filter="url(#pzBlurS)"/>`; }
    for (let r = 0; r < rowsN; r++) for (const lx of [-50, GW + 50]) svg += `<path d="M${lx},${r * PZ.CH + PZ.CH - 32} l170,70 l8,-6 l-170,-70Z" fill="#241d48" opacity=".4" filter="url(#pzBlurS)"/>`;
    svg += shadow(GW * 0.17 - 120, GW * 0.17 + 120, GH + 262, 130, 0.38) + shadow(GW * 0.8 + 10, GW * 0.8 + 230, GH + 226, 50, 0.36) + shadow(GW / 2 - 130, GW / 2 + 130, GH + 236, 80, 0.32) + '</g>';
    // ชื่อออฟฟิศบนป้ายตึกกิลด์ (ป้ายว่างในภาพ) — คลิกเพื่อแก้
    svg += `<text x="${BX + BW * 0.706}" y="${BY + BH * 0.158}" dominant-baseline="central" text-anchor="middle" class="ch-title" data-roof="1" style="cursor:pointer;pointer-events:all" font-size="${Math.round(BW * 0.019)}" textLength="${Math.round(BW * 0.19)}" lengthAdjust="spacingAndGlyphs">${esc(cfg().title || 'OFFICE AGENT')}</text>`;
    // เสาไฟระหว่างแถว + น้ำพุ ม้านั่ง ด้านหน้า
    for (let r = 0; r < rowsN; r++) for (const lx of [-50, GW + 50]) svg += `<image href="${PART}lamp.webp" x="${lx - 21}" y="${r * PZ.CH + PZ.CH - 230}" width="42" height="200" pointer-events="none"/><ellipse class="pz-lampglow" cx="${lx}" cy="${r * PZ.CH + PZ.CH - 200}" rx="60" ry="60" fill="url(#pzLamp)" pointer-events="none"/>`;
    PZ.GW = GW; PZ.GH = GH; PZ.FH = FH; PZ.holo = { x: GW / 2, y: GH + 250 };
    for (const r of rooms) svg += stallSVG(r, zones[r.id]);
    const a = zones['+add'];
    if (a) svg += `<g class="ch-add" data-add="1"><ellipse cx="${a.x + a.w / 2}" cy="${a.y + a.h - 70}" rx="${PZ.SW * 0.5}" ry="44" fill="#fff" opacity=".35" stroke="#5b6f9e" stroke-width="3" stroke-dasharray="12 9"/><text x="${a.x + a.w / 2}" y="${a.y + a.h - 62}" text-anchor="middle" font-size="24" fill="#2a3a66" font-weight="700">+ เปิดร้านแผนกใหม่</text></g>`;
    svg += '<g id="chCats"></g><g id="chFront"></g>';
    // แสงแดดอุ่นจากซ้ายบน + ลำแสงเฉียงจางๆ (ทับร้าน/ตัวละคร ให้มีบรรยากาศ) — อยู่ใต้ป้ายชื่อ/บับเบิล
    const SR = Math.max(BW, GW) * 1.6;
    svg += `<g pointer-events="none" class="pz-light"><circle cx="${LX + BW * 0.25}" cy="${BY}" r="${SR}" fill="url(#pzSun)" style="mix-blend-mode:soft-light"/>
      ${[[0.05, 140], [0.22, 90], [0.4, 170], [0.62, 70]].map(([f, w], i) => { const x = BX + BW * f, y = BY + BH * 0.05; return `<path class="pz-ray r${i}" d="M${x},${y} l${w},0 l${BH * 0.9},${BH * 1.1} l${-w * 2.2},0Z" fill="url(#pzRay)"/>`; }).join('')}</g>`;
    svg += '<g id="chTags"></g><g id="chBubbles"></g>';
    finish(svg, rooms, { minX: BX + BW * 0.05, maxX: BX + BW * 0.95, minY: BY + 10, maxY: bottom });
    // ของประดับหน้าลาน (เรียงลึกร่วมกับร้าน/ตัวละครใน chFront): น้ำพุซ้าย · โฮโลแกรมกลาง · ม้านั่งขวา
    const fg = $('#chFront'), hb = GH + 250, fw = 300;
    fg.insertAdjacentHTML('beforeend', `<g data-base="${GH + 280}" pointer-events="none"><image href="${PART}fountain.webp" x="${GW * 0.17 - fw / 2}" y="${GH + 280 - fw * 0.9}" width="${fw}" height="${fw * 436 / 480}"/></g>
      <g data-base="${GH + 230}" pointer-events="none"><image href="${PART}bench.webp" x="${GW * 0.8}" y="${GH + 230 - 110}" width="240" height="${240 * 163 / 380}"/></g>
      ${holoSVG(GW / 2, hb)}`);
    depthSort();
  }
  // โฮโลแกรมกลางเมือง: แท่นฉาย + ภาพเมืองลอย (blend screen) + วงแหวนหมุน + ป้ายตัวเลขสดของออฟฟิศ · คลิก = เปิดภาพรวมทีม
  function holoSVG(x, base) {
    const pw = 300, ph = pw * PZ.ped;
    return `<g class="pz-holo" data-base="${base}" data-holo="1" style="cursor:pointer">
      <ellipse cx="${x}" cy="${base - 8}" rx="${pw * 0.62}" ry="34" fill="#5fe0ff" opacity=".18" class="pz-glow"/>
      <image href="${PART}pedestal.webp" x="${x - pw / 2}" y="${base - ph}" width="${pw}" height="${ph}"/>
      <path d="M${x - 60},${base - ph + 22} L${x - 150},${base - ph - 260} L${x + 150},${base - ph - 260} L${x + 60},${base - ph + 22}Z" fill="url(#pzBeam)" class="pz-beam"/>
      <g class="pz-float pz-city"><image href="${PART}holo.webp" x="${x - 230}" y="${base - ph + 30 - 460 * 0.83}" width="460" height="460" style="mix-blend-mode:screen"/></g>
      <image href="${PART}drone.webp" width="70" height="37" x="-35" y="-18"><animateMotion dur="9s" repeatCount="indefinite" path="M${x + 260},${base - ph - 170} A260,60 0 1,1 ${x - 260},${base - ph - 170} A260,60 0 1,1 ${x + 260},${base - ph - 170}"/></image>
      <g class="pz-ring"><ellipse cx="${x}" cy="${base - ph - 40}" rx="170" ry="34" fill="none" stroke="#7fefff" stroke-width="3" stroke-dasharray="40 18" opacity=".8"/></g>
      <g class="pz-ring r2"><ellipse cx="${x}" cy="${base - ph - 210}" rx="210" ry="40" fill="none" stroke="#b8f6ff" stroke-width="2" stroke-dasharray="8 14" opacity=".7"/></g>
      ${[['w', -300, -330], ['q', 300, -300], ['d', -280, -140], ['x', 290, -120]].map(([k, dx, dy], i) => `<g class="pz-pw" data-dx="${dx}" data-x="${x + dx}" data-y="${base - ph + dy}" transform="translate(${x + dx},${base - ph + dy})"><g class="pz-panel p${i}"><rect x="-92" y="-26" width="184" height="52" rx="8" fill="#0a3a5acc" stroke="#7fefff" stroke-width="2"/><text class="pz-ptxt" data-k="${k}" text-anchor="middle" y="8">…</text></g></g>`).join('')}
      <g class="pz-ports" data-ports="1" data-x="${x}" data-top="${base - ph - 430}" style="display:none"></g>
    </g>`;
  }
  // บอร์ดพอร์ต SORADAD บนโฮโลแกรม (ขึ้นเมื่อใส่ API key ใน ⚙️ ตั้งค่า) — กำไรวันนี้รวม + ทุกพอร์ต 1 แถว · คลิก = เปิดหน้าต่างพอร์ต
  let portsSig = '';
  function portsBoard() {
    const g = document.querySelector('#office .pz-ports'); if (!g) return;
    const holo = document.querySelector('#office .pz-holo'); if (!holo) return;
    const top = document.getElementById('office'); if (g.parentNode !== top) top.appendChild(g); // บนสุด: ไม่ให้ป้ายร้าน/บับเบิลทับบอร์ด
    const P = window.PortsUI && PortsUI.data && PortsUI.data(), f = P && P.hasKey && P.feed;
    holo.classList.toggle('has-ports', !!f);
    holo.querySelectorAll('.pz-pw').forEach((w) => { const t = `translate(${+w.dataset.x + (f ? Math.sign(+w.dataset.dx) * 50 : 0)},${w.dataset.y})`; if (w.getAttribute('transform') !== t) w.setAttribute('transform', t); }); // ป้ายสถานะ 4 ป้ายขยับออกข้างให้บอร์ด
    if (!f) { g.style.display = 'none'; portsSig = ''; return; }
    const sig = JSON.stringify([f.summary, f.ports, P.error, g.dataset.x]); if (sig === portsSig && g.firstChild) { g.style.display = ''; return; }
    portsSig = sig;
    const x = +g.dataset.x, W = 470, ROW = 40, MAX = 6, s = f.summary || {};
    const num = (n) => Number(Math.abs(n)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const usd = (n) => (n == null || isNaN(n) ? '–' : `${n > 0 ? '+' : n < 0 ? '−' : ''}$${num(n)}`);
    const col = (n) => (n > 0 ? '#7dffa8' : n < 0 ? '#ff8a8a' : '#dffbff');
    const DOT = { online: '#4dff88', late: '#ffd54a', offline: '#ff5a5a', error: '#ff5a5a', waiting: '#c8d4e0' };
    const order = { error: 0, offline: 1, late: 2, waiting: 3, online: 4 };
    const ports = [...(f.ports || [])].sort((a, b) => (a.kind === 'demo') - (b.kind === 'demo') || (order[a.status] ?? 5) - (order[b.status] ?? 5));
    const shown = ports.slice(0, MAX), more = ports.length - shown.length;
    const H = 112 + shown.length * ROW + (more > 0 ? 30 : 0) + (P.error ? 30 : 0);
    const y0 = +g.dataset.top + (MAX - shown.length) * ROW * 0.6, L = x - W / 2;
    const bad = (s.offline || 0) + (s.error || 0);
    const cut = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
    const rows = shown.map((p, i) => {
      const y = y0 + 112 + (i + 1) * ROW - 10, down = p.status === 'offline' || p.status === 'error' || p.status === 'waiting', k = p.to_usd || 1;
      const name = cut(String(p.name || p.ea || '-'), 16) + (p.kind === 'demo' ? ' (เดโม)' : '') + (p.paused ? ' ⏸' : '');
      return `<g><title>${esc([p.name || p.ea, p.ea, p.symbol, p.broker].filter(Boolean).join(' · '))}</title>
        <rect x="${L + 14}" y="${y - 27}" width="${W - 28}" height="${ROW - 4}" rx="6" fill="#5fe0ff" opacity="${i % 2 ? 0.06 : 0.13}"/>
        <circle cx="${L + 32}" cy="${y - 9}" r="7" fill="${DOT[p.status] || DOT.waiting}"/>
        <text class="pz-pt" x="${L + 48}" y="${y - 2}" ${p.kind === 'demo' ? 'opacity=".7"' : ''}>${esc(name)}</text>
        ${down ? `<text class="pz-pt s" x="${L + W - 26}" y="${y - 2}" text-anchor="end" fill="#ff9a9a">${p.status === 'waiting' ? 'รอซิงก์' : p.status === 'error' ? 'ล็อกอินไม่ผ่าน' : 'ออฟไลน์'}</text>`
          : `<text class="pz-pt" x="${L + W - 132}" y="${y - 2}" text-anchor="end" fill="${col(p.today)}">${p.today == null ? '–' : usd(p.today * k)}</text>
             <text class="pz-pt s" x="${L + W - 26}" y="${y - 2}" text-anchor="end" fill="${p.dd_pct >= 10 ? '#ff9a9a' : '#a9e9f7'}">DD ${p.dd_pct == null ? '–' : Number(p.dd_pct).toFixed(1) + '%'}</text>`}
      </g>`;
    }).join('');
    const yEnd = y0 + 112 + shown.length * ROW;
    g.innerHTML = `<g class="pz-pboard" fill="#dffbff">
      <rect x="${L}" y="${y0}" width="${W}" height="${H}" rx="14" fill="#06283fd9" stroke="#7fefff" stroke-width="2.5"/>
      <rect x="${L + 6}" y="${y0 + 6}" width="${W - 12}" height="${H - 12}" rx="10" fill="none" stroke="#7fefff" stroke-opacity=".35"/>
      <text class="pz-pt s" x="${L + 22}" y="${y0 + 34}">💹 กำไรวันนี้ · SORADAD</text>
      <text class="pz-pt s" x="${L + W - 22}" y="${y0 + 34}" text-anchor="end" fill="${bad ? '#ff9a9a' : '#7dffa8'}">ออนไลน์ ${s.online || 0}/${s.ports || 0}${bad ? ` · 🔴 ${bad}` : ' 🟢'}</text>
      <text class="pz-pt big" x="${x}" y="${y0 + 82}" text-anchor="middle" fill="${col(s.today_usd)}">${usd(s.today_usd)}</text>
      <line x1="${L + 18}" x2="${L + W - 18}" y1="${y0 + 98}" y2="${y0 + 98}" stroke="#7fefff" stroke-opacity=".5"/>
      ${rows}
      ${more > 0 ? `<text class="pz-pt s" x="${x}" y="${yEnd + 20}" text-anchor="middle">+ อีก ${more} พอร์ต — คลิกดูทั้งหมด</text>` : ''}
      ${P.error ? `<text class="pz-pt s" x="${x}" y="${y0 + H - 14}" text-anchor="middle" fill="#ffd54a">⚠️ ดึงไม่สำเร็จ — แสดงข้อมูลล่าสุด</text>` : ''}
    </g>`;
    g.style.display = '';
  }
  function holoUpdate() {
    if (!plaza()) return;
    const day = new Date(); day.setHours(0, 0, 0, 0);
    const rooms = orderedRooms(), st = rooms.map((r) => roomStatus(r.id).s);
    const V = { w: `⚡ กำลังทำ ${st.filter((x) => x === 'working').length}`, q: `🙋 รอคุณ ${st.filter((x) => x === 'waiting').length}`,
      d: `✅ วันนี้เสร็จ ${(state.tasks || []).filter((t) => t.status === 'done' && t.endedAt >= day.getTime()).length}`, x: `🏪 ร้านเปิด ${rooms.length}` };
    document.querySelectorAll('#office .pz-ptxt').forEach((t) => { const v = V[t.dataset.k]; if (v && t.textContent !== v) t.textContent = v; });
    portsBoard();
  }
  // เรียงลึก: ร้าน/ของประดับ/ตัวละครใน chFront เรียงตาม data-base (เท้าอยู่ต่ำกว่า = วาดทีหลัง = อยู่หน้า)
  function depthSort() {
    const fg = $('#chFront'); if (!fg) return;
    const kids = [...fg.children], sorted = [...kids].sort((a, b) => +a.dataset.base - +b.dataset.base);
    if (sorted.some((el, i) => el !== kids[i])) sorted.forEach((el) => fg.appendChild(el));
  }

  function stallSVG(r, z) {
    const st = roomStatus(r.id).s, sel = state.sel === r.id, cx = z.x + z.w / 2, by = z.y + z.h - 70;
    return `<g class="ch-room st-${st}${sel ? ' sel' : ''}" data-room="${esc(r.id)}"><rect x="${z.x + 10}" y="${z.y + 10}" width="${z.w - 20}" height="${z.h - 20}" fill="#000" opacity="0"/>
      <ellipse cx="${cx}" cy="${by}" rx="${PZ.SW * 0.56}" ry="40" fill="#1a2240" opacity=".18"/>
      <ellipse class="ch-glow" cx="${cx}" cy="${by}" rx="${PZ.SW * 0.58}" ry="44" fill="none" stroke-width="6"/></g>`;
  }

  // ส่วนท้ายร่วมของทั้งสองฉาก: ใส่ svg ลงหน้า จัดกล้อง ผูกคลิก สร้างตัวละคร
  function finish(svg, rooms, bb) {
    // ฉากนี้ไม่ใช้ผัง iso — ล้าง layout ไม่ให้ life.js วาดตัวละครพิกเซลทับ
    if (typeof layout !== 'undefined') { layout.zones = {}; layout.spots = []; layout.catSpots = []; layout.wander = []; layout.route = null; layout.sig = 'cathouse'; }
    bounds = bb;
    const el = $('#office');
    el.innerHTML = svg;
    if (!state.vb) fit(); else applyVB();
    el.onclick = (e) => {
      if (drag.moved) return;
      if (e.target.closest('[data-roof]')) return renameRoof();
      if (e.target.closest('[data-ports]') && window.PortsUI) return PortsUI.open();
      if (e.target.closest('[data-holo]')) { const b = document.getElementById('btnTeam'); if (b) b.click(); return; }
      const t = e.target.closest('[data-room]');
      if (t) return openRoom(t.dataset.room);
      if (e.target.closest('[data-add]')) addRoom();
    };
    for (const id of Object.keys(sims)) if (!zones[id]) delete sims[id];
    for (const r of rooms) {
      const z = zones[r.id];
      const s = sims[r.id] || (sims[r.id] = { x: 0.5, dir: 1, mode: 'sit', t: Math.random() * 4, phase: Math.random() * 10, say: '', sayUntil: 0, last: '' });
      s.r = r; s.z = z;
      if (s.cat !== z.cat) { s.cat = z.cat; s.mode = 'sit'; s.x = 0.5; }
    }
    buildSprites();
    updateChips();
  }

  const DEFAULT_TITLE = 'GOLDY AI AGENCY';
  const houseTitle = () => cfg().title || DEFAULT_TITLE;
  async function save(body, msg) {
    try { state.office = await api('/api/cathouse', { body }); if (on()) render(); if (msg) toast(msg); return true; }
    catch (e) { toast('บันทึกไม่ได้: ' + e.message); return false; }
  }
  function renameRoof() {
    const n = prompt(market() ? 'ชื่อบนป้ายหอการค้า (เว้นว่าง = OFFICE AGENT)' : 'ชื่อบนหลังคาบ้านแมว (เว้นว่าง = ' + DEFAULT_TITLE + ')', cfg().title || '');
    if (n !== null) save({ title: n }, market() ? '🪧 เปลี่ยนชื่อบนป้ายแล้ว' : '🏠 เปลี่ยนชื่อบนหลังคาแล้ว');
  }
  // รูปหน้าแมว (เฟรมยืน) เป็น data URL — ใช้ในหน้าตั้งค่า
  const thumbs = {};
  function thumb(c) {
    const k = K(c);
    if (thumbs[k]) return thumbs[k];
    const a = ATLAS[k], im = IMG[k]; if (!a || !im || !im.complete || !im.naturalWidth) return '';
    const f = a.f.idle0, cv = document.createElement('canvas'); cv.width = f.w; cv.height = f.h;
    cv.getContext('2d').drawImage(im, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    return (thumbs[k] = cv.toDataURL());
  }
  // ธีม/แมวที่ห้องนี้ใช้อยู่ (รวมค่าที่ระบบเดาให้)
  function roomInfo(id) {
    const rooms = orderedRooms(), a = assign(rooms);
    return { theme: a.theme[id], cat: a.cats[id], chosen: pick(id) };
  }
  // แมวประจำตัวละคร idx (ใช้ตอนเลือกสไตล์ตัวละครเป็น "แมว" ในฉากอื่น)
  let catMemo = { sig: '', map: {} };
  function catOfIdx(idx) {
    if (typeof state === 'undefined' || !state.rooms) return null;
    const sig = state.rooms.map((r) => r.id + ':' + (r.agent && r.agent.idx)).join('|') + JSON.stringify(cfg().rooms || {});
    if (sig !== catMemo.sig) {
      const a = assign(orderedRooms()), map = {};
      for (const r of state.rooms) if (r.agent) map[r.agent.idx] = a.cats[r.id];
      catMemo = { sig, map };
    }
    return catMemo.map[idx] || null;
  }

  function roomSVG(r, z) {
    const th = THEMES[z.theme] || THEMES.generic;
    const img = ART + 'room_' + z.theme + '.webp';
    const st = roomStatus(r.id).s, sel = state.sel === r.id;
    const label = (th.icon ? th.icon + ' ' : '') + r.name;
    const lw = Math.min(z.w - 40, 26 + label.length * 15);
    return `<g class="ch-room st-${st}${sel ? ' sel' : ''}" data-room="${esc(r.id)}">
      <clipPath id="chc-${esc(r.id)}"><rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="3"/></clipPath>
      <image href="${img}" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#chc-${esc(r.id)})"/>
      <rect class="ch-glow" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="none" stroke-width="6"/>
      <g class="ch-label"><rect x="${z.x + z.w / 2 - lw / 2}" y="${z.y + 12}" width="${lw}" height="40" rx="9" fill="${th.col}" stroke="#f3d9a0" stroke-width="2.5" opacity=".95"/>
      <text x="${z.x + z.w / 2}" y="${z.y + 39}" text-anchor="middle" font-size="21" font-weight="700" fill="#fff8e6">${esc(short(label, 26))}</text></g>
    </g>`;
  }

  // ---------- แมว + โต๊ะ + ป้ายชื่อ ----------
  const NSV = 'http://www.w3.org/2000/svg';
  function buildSprites() {
    const cg = $('#chCats'), fg = $('#chFront'), tg = $('#chTags'), bg = $('#chBubbles');
    if (!cg) return;
    if (plaza()) buildNpcs(bg);
    for (const s of Object.values(sims)) {
      const z = s.z, a = ATLAS[K(s.cat)];
      // แมว: <svg> ที่เลื่อน viewBox ไปตามเฟรมใน atlas
      s.el = document.createElementNS(NSV, 'g'); s.el.setAttribute('data-room', s.r.id); s.el.setAttribute('class', 'ch-cat');
      s.el.innerHTML = `${plaza() ? PZSHADOW : ''}<g class="flip"><svg class="fr" overflow="hidden"><image href="${sheet(s.cat)}.webp" ${a ? `width="${a.w}" height="${a.h}"` : ''}/></svg></g>`;
      cg.appendChild(s.el);
      // โต๊ะอยู่หน้าแมว (แมวนั่งหลังโต๊ะ)
      if (plaza()) { buildStall(s, z, fg, bg); drawP(s, 0); continue; }
      const dk = market() ? MART + (MDESK[z.theme] || 'desk') : ART + (DESK[z.theme] || 'desk'), dw = Math.min(z.w * 0.46, z.h * 0.7), dh = dw * 0.72, dx = z.x + z.w / 2 - dw / 2, floorY = z.y + z.h - 16;
      s.floorY = floorY; s.seatY = floorY - dh * 0.62; // นั่งหลังโต๊ะ: ยกตัวขึ้นให้หัว+ไหล่พ้นแล็ปท็อป
      fg.insertAdjacentHTML('beforeend', `<image href="${dk}.webp" data-room="${esc(s.r.id)}" x="${dx}" y="${floorY - dh}" width="${dw}" height="${dh}" preserveAspectRatio="xMidYMax meet"/>`);
      const nm = nameOf(s.cat) || '';
      tg.insertAdjacentHTML('beforeend', `<g class="ch-tag" pointer-events="none"><rect x="${z.x + z.w / 2 - 52}" y="${floorY - 6}" width="104" height="26" rx="6" fill="#2b1d12" stroke="#d9b36a" stroke-width="2"/><text x="${z.x + z.w / 2}" y="${floorY + 13}" text-anchor="middle" font-size="16" font-weight="700" fill="#ffd77a" letter-spacing="1">${esc(nm.toUpperCase())}</text></g>`);
      s.bub = document.createElementNS(NSV, 'g'); s.bub.setAttribute('class', 'ch-bub'); s.bub.setAttribute('pointer-events', 'none'); bg.appendChild(s.bub);
      s.bubText = null;
      draw(s, 0);
    }
  }

  // ---------- ลานเมือง: เดินหากัน คุยกัน + ชาวเมืองเดินผ่าน ----------
  const CHAT = [['☕ ไปพักกินกาแฟกัน', '👍 ไปๆ'], ['📊 ช่วยดูตัวเลขนี้หน่อย', '🧐 ได้เลย ส่งมา'], ['📮 มีเอกสารมาส่ง', '🙏 ขอบคุณนะ'], ['🤝 งานนี้ช่วยกันไหม', '💪 จัดไป'], ['🍜 เที่ยงนี้กินอะไรดี', '😋 ข้าวมันไก่!'], ['📋 อัปเดตงานหน่อย', '✅ ใกล้เสร็จแล้ว'], ['🎉 เมื่อกี้เสร็จงานใหญ่', '👏 สุดยอด!']];
  const WANDER = ['✨ โฮโลแกรมสวยจัง', '🌸 อากาศดีนะวันนี้', '🛒 แวะดูร้านหน่อย', '🎵 ~'];
  const npcs = [];
  function frontY() { const ys = new Set(); for (const s of Object.values(sims)) if (s.front) ys.add(s.front); return [...ys]; }
  function randSpot() {
    const r = Math.random();
    if (r < 0.5) { const a = Math.random() * Math.PI * 2; return { x: PZ.holo.x + Math.cos(a) * 260, y: PZ.GH + 300 + Math.sin(a) * 40 }; } // รอบโฮโลแกรม
    const ys = frontY(); return { x: -40 + Math.random() * (PZ.GW + 80), y: ys.length ? ys[Math.floor(Math.random() * ys.length)] + Math.random() * 20 : PZ.GH + 120 };
  }
  // เส้นทางเดินจาก (x1,y1) → (x2,y2): ถ้าต่างแถว ให้ลงไปเดินในช่องว่างระหว่างร้านก่อน
  function route(x1, y1, x2, y2) {
    if (Math.abs(y1 - y2) < 30) return [{ x: x2, y: y2 }];
    const gaps = []; for (let k = 0; k <= PZ.GW / PZ.CW; k++) gaps.push(k * PZ.CW); gaps.push(-60, PZ.GW + 60);
    const gx = gaps.reduce((b, g) => (Math.abs(g - (x1 + x2) / 2) < Math.abs(b - (x1 + x2) / 2) ? g : b), gaps[0]);
    return [{ x: gx, y: y1 }, { x: gx, y: y2 }, { x: x2, y: y2 }];
  }
  const leave = (s) => [{ x: s.sideX, y: s.home.y }, { x: s.sideX, y: s.front }];
  const goHome = (s) => { const atFront = s.py > s.home.y + 5; s.path = [...(atFront ? route(s.px, s.py, s.sideX, s.front) : []), { x: s.sideX, y: s.home.y }, { x: s.home.x, y: s.home.y }]; s.mode = 'walk'; s.goal = 'home'; };
  const atHome = (s) => Math.abs(s.px - s.home.x) < 2 && Math.abs(s.py - s.home.y) < 2;
  function thinkP(s, dt) {
    const st = roomStatus(s.r.id); s.st = st.s;
    const want = st.s === 'working' ? 'work' : st.s === 'waiting' ? 'wave' : st.s === 'done' ? 'cheer' : st.s === 'error' ? 'talk' : null, now = Date.now();
    if (want) {
      if (!atHome(s)) { if (s.goal !== 'home') goHome(s); return; }
      s.mode = want;
      const msg = st.s === 'working' ? '💻 ' + taskText(s.r.id) : st.s === 'waiting' ? '❓ รอคุณตอบ' : st.s === 'done' ? '✅ เสร็จแล้ว!' : '⚠️ ติดปัญหา';
      if (msg !== s.last) { s.last = msg; s.say = msg; s.sayUntil = now + 6000; }
      return;
    }
    s.last = '';
    if (s.mode === 'walk') return;
    if (['work', 'wave', 'cheer', 'talk'].includes(s.mode) && atHome(s)) { s.mode = 'sit'; s.t = 2 + Math.random() * 3; }
    if ((s.t -= dt) > 0) return;
    if (s.goal === 'visit' && s.mode === 'chat') { goHome(s); return; }
    if (!atHome(s)) { goHome(s); return; }
    const r = Math.random(), others = Object.values(sims).filter((o) => o !== s && o.front);
    if (r < 0.4 && others.length) { // ไปหาเพื่อนร้านอื่น
      const o = others[Math.floor(Math.random() * others.length)], side = Math.random() < 0.5 ? -1 : 1;
      s.path = [...leave(s), ...route(s.sideX, s.front, o.home.x + side * 70, o.front + 6)]; s.mode = 'walk'; s.goal = 'visit'; s.friend = o; s.faceX = o.home.x;
    } else if (r < 0.6) { const p = randSpot(); s.path = [...leave(s), ...route(s.sideX, s.front, p.x, p.y)]; s.mode = 'walk'; s.goal = 'wander'; s.faceX = PZ.holo.x; }
    else if (r < 0.78) { s.mode = 'doze'; s.t = 5 + Math.random() * 5; }
    else { s.mode = 'sit'; s.t = 3 + Math.random() * 4; }
  }
  function arrive(s) {
    const now = Date.now();
    if (s.goal === 'visit' && s.friend) {
      const line = CHAT[Math.floor(Math.random() * CHAT.length)], o = s.friend;
      s.mode = 'chat'; s.t = 5 + Math.random() * 3; s.say = line[0]; s.sayUntil = now + 3500;
      if (o.st === 'idle' || o.st === 'done' || !o.st) setTimeout(() => { o.say = line[1]; o.sayUntil = Date.now() + 3000; }, 1600);
      s.dir = Math.sign(o.home.x - s.px) || 1;
    } else if (s.goal === 'wander') { s.mode = 'stand'; s.t = 3 + Math.random() * 3; if (Math.random() < 0.5) { s.say = WANDER[Math.floor(Math.random() * WANDER.length)]; s.sayUntil = now + 2500; } s.dir = Math.sign((s.faceX || s.px) - s.px) || 1; }
    else { s.mode = 'sit'; s.t = 2 + Math.random() * 3; s.goal = null; }
  }
  function stepP(s, dt) {
    if (s.mode !== 'walk' || !s.path) return;
    let move = (s.npc ? 55 : 80) * dt;
    s.dist = (s.dist || 0) + move;
    while (move > 0 && s.path.length) {
      const p = s.path[0], dx = p.x - s.px, dy = p.y - s.py, d = Math.hypot(dx, dy);
      if (Math.abs(dx) > 0.5) s.dir = Math.sign(dx);
      if (d <= move) { s.px = p.x; s.py = p.y; move -= d; s.path.shift(); }
      else { s.px += (dx / d) * move; s.py += (dy / d) * move; move = 0; }
    }
    if (!s.path.length) { if (s.npc) { s.mode = 'stand'; s.t = 2 + Math.random() * 4; } else arrive(s); }
  }
  function thinkNpc(s, dt) {
    if (s.mode === 'walk') return;
    if ((s.t -= dt) > 0) return;
    const p = randSpot(); s.path = route(s.px, s.py, p.x, p.y); s.mode = 'walk';
    if (Math.random() < 0.15) { s.say = ['👋 สวัสดี!', '🌸', '🛍️', '🎶'][Math.floor(Math.random() * 4)]; s.sayUntil = Date.now() + 2000; }
  }
  function drawP(s, t) {
    const a = ATLAS[K(s.cat)]; if (!a || !s.el) return;
    const fr = a.f[s.mode === 'chat' ? (Math.floor(t * 1.5) % 3 ? 'talk' : 'idle0') : poseOf(s, t)] || a.f.idle0; if (!fr) return;
    const w = fr.w, h = fr.h; // ทุกตัว (รวมชาวเมือง NPC) ขนาดเท่ากัน
    const { svg: svgEl, flip } = frameEls(s);
    // ยึดกึ่งกลางลำตัว (ax ใน atlas) ไม่ใช่กึ่งกลางกรอบ — ตัวไม่ส่ายซ้ายขวาตอนสลับเฟรมเดิน · เดินแล้วตัวเด้งขึ้นลงตามจังหวะก้าว
    const bob = s.mode === 'walk' ? -Math.abs(Math.sin(((s.dist || 0) / STRIDE) * Math.PI / 2)) * 3.5 : 0;
    setFrame(svgEl, fr, -(fr.ax != null ? fr.ax : w / 2), -h + bob, w, h);
    const fl = (s.mode === 'walk' || s.mode === 'chat' || s.mode === 'stand') && s.dir < 0 ? 'scale(-1,1)' : '';
    if (flip.getAttribute('transform') !== fl) flip.setAttribute('transform', fl);
    s.el.setAttribute('transform', `translate(${s.px.toFixed(2)},${s.py.toFixed(2)})`);
    // อยู่หลังเคาน์เตอร์ร้านตัวเอง = ชั้นหลังร้าน · นอกนั้นเรียงลึกร่วมกับร้านใน chFront
    const behind = !s.npc && s.home && Math.abs(s.py - s.home.y) < 3 && Math.abs(s.px - s.home.x) < PZ.SW * 0.5;
    if (behind) { const cg = $('#chCats'); if (cg && s.el.parentNode !== cg) cg.appendChild(s.el); }
    else { s.el.dataset.base = s.py.toFixed(0); const fg = $('#chFront'); if (fg && s.el.parentNode !== fg) fg.appendChild(s.el); }
    const txt = Date.now() < s.sayUntil ? s.say : '';
    if (txt !== s.bubText) {
      s.bubText = txt;
      if (!txt) s.bub.innerHTML = '';
      else { const bw = Math.max(60, txt.length * 12 + 26); s.bub.innerHTML = `<rect x="${-bw / 2}" y="-40" width="${bw}" height="34" rx="12" fill="#fffaf0" stroke="#34507f" stroke-width="2.5"/><path d="M-8,-7 L0,4 L8,-7Z" fill="#fffaf0" stroke="#34507f" stroke-width="2.5" stroke-linejoin="round"/><rect x="-9" y="-9" width="18" height="4" fill="#fffaf0"/><text y="-17" text-anchor="middle" font-size="17" font-weight="600" fill="#14224a">${esc(txt)}</text>`; }
    }
    const headY = s.py - h;
    if (s.tag) {
      s.tag.setAttribute('transform', `translate(${s.px.toFixed(1)},${(headY - 4).toFixed(1)})`);
      const COL = { working: '#3f86e6', waiting: '#f0a020', error: '#e2402f' }, b = s.tag.lastChild, wk = s.st === 'working';
      b.setAttribute('fill', COL[s.st] || '#4cb24a'); b.setAttribute('width', wk ? (14 + 44 * ((t * 0.4) % 1)).toFixed(1) : 58);
    }
    if (txt) s.bub.setAttribute('transform', `translate(${s.px.toFixed(1)},${(headY - (s.tag ? 26 : 6)).toFixed(1)})`);
  }
  function buildNpcs(bg) {
    npcs.length = 0;
    const cg = $('#chFront'); if (!cg) return;
    const pool = CAT_ORDER.slice().sort(() => Math.random() - 0.5).slice(0, 4);
    pool.forEach((c, i) => {
      const p = randSpot(), s = { npc: true, cat: c, px: p.x, py: p.y, dir: 1, mode: 'stand', t: Math.random() * 3, phase: Math.random() * 10, say: '', sayUntil: 0, path: [] };
      s.el = document.createElementNS(NSV, 'g'); s.el.setAttribute('class', 'ch-cat pz-npc'); s.el.setAttribute('pointer-events', 'none');
      const a = ATLAS[K(c)];
      s.el.innerHTML = `${PZSHADOW}<g class="flip"><svg class="fr" overflow="hidden"><image href="${sheet(c)}.webp" ${a ? `width="${a.w}" height="${a.h}"` : ''}/></svg></g>`;
      cg.appendChild(s.el);
      s.bub = document.createElementNS(NSV, 'g'); s.bub.setAttribute('class', 'ch-bub'); s.bub.setAttribute('pointer-events', 'none'); bg.appendChild(s.bub);
      npcs.push(s);
    });
  }

  function buildStall(s, z, fg, bg) {
    const th = THEMES[z.theme] || THEMES.generic, sw = PZ.SW, sh = sw * 495 / 460, cx = z.x + z.w / 2, top = z.y + z.h - 70 - sh + 14;
    s.floorY = z.y + z.h - 40; s.seatY = top + sh * 0.8; // ยืนหลังเคาน์เตอร์ (เคาน์เตอร์ ~74% ของภาพ)
    const label = (th.icon ? th.icon + ' ' : '') + s.r.name;
    const img = z.theme && z.theme !== 'generic' ? 'st_' + z.theme : 'stall_' + STALL[z.i % 3];
    s.home = { x: cx, y: s.seatY }; s.front = z.y + z.h - 34; s.sideX = cx + (cx + sw * 0.6 > PZ.GW + 40 ? -1 : 1) * sw * 0.58;
    if (s.px == null || s.homeKey !== s.r.id + '|' + cx + '|' + s.seatY) { s.px = cx; s.py = s.seatY; s.path = []; s.homeKey = s.r.id + '|' + cx + '|' + s.seatY; }
    fg.insertAdjacentHTML('beforeend', `<g data-room="${esc(s.r.id)}" data-base="${top + sh - 10}" style="cursor:pointer"><image href="${PART}${img}.webp" x="${cx - sw / 2}" y="${top}" width="${sw}" height="${sh}"/>
      <text x="${cx}" y="${top + sh * 0.302}" dominant-baseline="central" text-anchor="middle" class="pz-sign" font-size="${label.length > 14 ? 15 : 19}">${esc(short(label, 20))}</text></g>`);
    s.tag = document.createElementNS(NSV, 'g'); s.tag.setAttribute('class', 'pz-tag'); s.tag.setAttribute('pointer-events', 'none');
    s.tag.innerHTML = `<text text-anchor="middle" y="-12">${esc(nameOf(s.cat) || '')}</text><rect x="-30" y="-6" width="60" height="7" rx="2" fill="#26324d" stroke="#0a1530" stroke-width="1.5"/><rect class="hpb" x="-29" y="-5" width="58" height="5" rx="1.5" fill="#4cb24a"/>`;
    bg.appendChild(s.tag);
    s.bub = document.createElementNS(NSV, 'g'); s.bub.setAttribute('class', 'ch-bub'); s.bub.setAttribute('pointer-events', 'none'); bg.appendChild(s.bub);
    s.bubText = null;
  }

  // พฤติกรรม: ทำงาน = นั่งพิมพ์หลังโต๊ะ · รอคุณ = ยืนโบกมือ · เสร็จ = ชูมือ · ว่าง = เดินเล่นในห้อง/นั่งงีบ
  const IDLE_SAY = ['☕ พักแป๊บ', '🐾 ยืดเส้นหน่อย', '💤 ง่วงจัง', '🎵 ฮัมเพลง', '📋 เช็คงานต่อ'];
  function think(s, dt) {
    const st = roomStatus(s.r.id);
    s.st = st.s;
    const want = st.s === 'working' ? 'work' : st.s === 'waiting' ? 'wave' : st.s === 'done' ? 'cheer' : st.s === 'error' ? 'talk' : null;
    const now = Date.now();
    if (want) {
      if (s.mode === 'walk' && Math.abs(s.x - 0.5) > 0.01) { s.tx = 0.5; return; } // เดินกลับโต๊ะก่อน
      s.mode = want;
      const msg = st.s === 'working' ? '💻 ' + taskText(s.r.id) : st.s === 'waiting' ? '❓ รอคุณตอบ' : st.s === 'done' ? '✅ เสร็จแล้ว!' : '⚠️ ติดปัญหา';
      if (msg !== s.last) { s.last = msg; s.say = msg; s.sayUntil = now + 6000; }
      return;
    }
    s.last = '';
    if (s.mode === 'work' || s.mode === 'wave' || s.mode === 'cheer' || s.mode === 'talk') { s.mode = 'sit'; s.t = 2; }
    if ((s.t -= dt) > 0) return;
    const r = Math.random();
    if (r < 0.45) { s.mode = 'walk'; s.tx = plaza() ? (Math.random() < 0.5 ? -0.25 + Math.random() * 0.4 : 0.85 + Math.random() * 0.4) : Math.random() < 0.5 ? 0.12 + Math.random() * 0.18 : 0.7 + Math.random() * 0.18; }
    else if (r < 0.7) { s.mode = 'walk'; s.tx = 0.5; }
    else if (r < 0.85) { s.mode = 'doze'; s.t = 6 + Math.random() * 6; }
    else { s.mode = 'stand'; s.t = 3; s.say = IDLE_SAY[Math.floor(Math.random() * IDLE_SAY.length)]; s.sayUntil = now + 2500; }
  }
  function taskText(id) {
    const t = state.tasks.find((x) => x.room === id && x.status === 'running');
    const c = state.chats.find((x) => x.room === id && x.state === 'working');
    const p = (t && t.prompt) || (c && (c.title || c.name)) || 'กำลังทำงาน';
    return short(String(p).replace(/\s+/g, ' '), 22);
  }
  function step(s, dt) {
    if (s.mode !== 'walk') return;
    const d = s.tx - s.x;
    if (Math.abs(d) < 0.004) { s.x = s.tx; s.mode = Math.abs(s.x - 0.5) < 0.02 ? 'sit' : 'stand'; s.t = 2 + Math.random() * 3; return; }
    s.dir = Math.sign(d);
    const mv = Math.min(Math.abs(d), (55 / s.z.w) * dt);
    s.x += s.dir * mv; s.dist = (s.dist || 0) + mv * s.z.w / (plaza() ? 1 : SPR); // ระยะเทียบเป็น px ของภาพตัวละคร (ตัวย่อด้วย SPR ก้าวสั้นลงตาม)
  }
  // เฟรมเดินผูกกับระยะทางที่เดินจริง (ทุก STRIDE px = 1 เฟรม) เท้าจึงไม่ไถลบนพื้น ไม่ว่าจะเดินเร็วหรือช้า
  const STRIDE = 13;
  const frameEls = (s) => (s._fe && s._fe.el === s.el) ? s._fe : (s._fe = { el: s.el, flip: s.el.querySelector('.flip'), svg: s.el.querySelector('.flip').firstChild });
  function setFrame(el, fr, x, y, w, h) {
    const vb = `${fr.x} ${fr.y} ${fr.w} ${fr.h}`;
    if (el._vb !== vb) { el.setAttribute('viewBox', vb); el.setAttribute('width', w); el.setAttribute('height', h); el._vb = vb; }
    el.setAttribute('x', x.toFixed(2)); el.setAttribute('y', y.toFixed(2));
  }
  function poseOf(s, t) {
    switch (s.mode) {
      case 'walk': return 'walk' + (Math.floor((s.dist || 0) / STRIDE) % 4);
      case 'work': return 'sit' + (Math.floor(t * 3) % 2);
      case 'wave': return Math.floor(t * 2) % 2 ? 'wave' : 'idle0';
      case 'cheer': return Math.floor(t * 2) % 3 ? 'cheer' : 'idle0';
      case 'talk': return 'talk';
      case 'doze': return 'doze';
      case 'sit': return Math.floor(t * 0.7) % 4 === 0 ? 'talk' : 'sit0';
      default: return Math.floor(t * 0.8) % 5 === 0 ? 'idle1' : 'idle0';
    }
  }
  function draw(s, t) {
    const a = ATLAS[K(s.cat)]; if (!a || !s.el) return;
    const fr = a.f[poseOf(s, t)] || a.f.idle0; if (!fr) return;
    const sc = plaza() ? 1 : SPR, w = fr.w * sc, h = fr.h * sc;
    // ยิ่งใกล้โต๊ะ (กลางห้อง) ยิ่งยกตัวขึ้นไปอยู่หลังโต๊ะ · ไกลโต๊ะ = ยืนบนพื้นหน้าห้อง
    const k = plaza() ? Math.max(0, Math.min(1, (0.2 - Math.abs(s.x - 0.5)) / 0.08)) : Math.max(0, Math.min(1, (0.17 - Math.abs(s.x - 0.5)) / 0.08));
    const cx = s.z.x + s.z.w * s.x, base = s.floorY + 2 - (s.floorY + 2 - s.seatY) * k;
    const { svg: svgEl, flip } = frameEls(s);
    const bob = s.mode === 'walk' ? -Math.abs(Math.sin(((s.dist || 0) / STRIDE) * Math.PI / 2)) * 3 * sc : 0;
    setFrame(svgEl, fr, -(fr.ax != null ? fr.ax : fr.w / 2) * sc, -h + bob, w, h);
    const fl = s.mode === 'walk' && s.dir < 0 ? 'scale(-1,1)' : '';
    if (flip.getAttribute('transform') !== fl) flip.setAttribute('transform', fl);
    s.el.setAttribute('transform', `translate(${cx.toFixed(2)},${base.toFixed(2)})`);
    // นั่ง/ทำงาน → แมวอยู่หลังโต๊ะ (ชั้น chCats) · เดิน/ยืน → ออกมาหน้าโต๊ะ (ย้ายไปชั้น chTags ข้างหน้า)
    const front = k < 0.5;
    const want = front ? $('#chTags') : $('#chCats');
    if (want && s.el.parentNode !== want) want.insertBefore(s.el, want.firstChild);
    const txt = Date.now() < s.sayUntil ? s.say : '';
    if (txt !== s.bubText) {
      s.bubText = txt;
      if (!txt) s.bub.innerHTML = '';
      else { const bw = Math.max(60, txt.length * 12 + 26); s.bub.innerHTML = `<rect x="${-bw / 2}" y="-40" width="${bw}" height="34" rx="12" fill="#fffaf0" stroke="#6b4226" stroke-width="2.5"/><path d="M-8,-7 L0,4 L8,-7Z" fill="#fffaf0" stroke="#6b4226" stroke-width="2.5" stroke-linejoin="round"/><rect x="-9" y="-9" width="18" height="4" fill="#fffaf0"/><text y="-17" text-anchor="middle" font-size="17" font-weight="600" fill="#3a2412">${esc(txt)}</text>`; }
    }
    const headY = base - h;
    if (s.tag) {
      s.tag.setAttribute('transform', `translate(${cx.toFixed(1)},${(headY - 4).toFixed(1)})`);
      const COL = { working: '#3f86e6', waiting: '#f0a020', error: '#e2402f' }, b = s.tag.lastChild, wk = s.st === 'working';
      b.setAttribute('fill', COL[s.st] || '#4cb24a'); b.setAttribute('width', wk ? (14 + 44 * ((t * 0.4) % 1)).toFixed(1) : 58);
    }
    if (txt) s.bub.setAttribute('transform', `translate(${cx.toFixed(1)},${(headY - (s.tag ? 26 : 6)).toFixed(1)})`);
  }

  // ---------- loop ----------
  let last = performance.now(), acc = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.5, (now - last) / 1000); last = now; acc += dt;
    if (acc < 1 / 24 || document.hidden || !on()) return;
    const f = acc; acc = 0;
    if (plaza()) {
      for (const s of Object.values(sims)) { if (!s.el || !s.el.isConnected) continue; thinkP(s, f); stepP(s, f); drawP(s, now / 1000 + s.phase); }
      for (const s of npcs) { if (!s.el || !s.el.isConnected) continue; thinkNpc(s, f); stepP(s, f); drawP(s, now / 1000 + s.phase); }
      depthSort();
      return;
    }
    for (const s of Object.values(sims)) {
      if (!s.el || !s.el.isConnected) continue;
      think(s, f); step(s, f); draw(s, now / 1000 + s.phase);
    }
  }
  requestAnimationFrame(loop);
  // สถานะห้องเปลี่ยน (เช่นเริ่ม/จบงาน) → อัปเดตกรอบเรืองแสงของห้อง โดยไม่ต้องวาดใหม่ทั้งบ้าน
  setInterval(() => {
    if (!on()) return;
    holoUpdate(); paintRooms();
  }, 800);

  function focus(id) {
    const z = zones[id]; if (!z || !state.vb) return;
    const b = $('#stage').getBoundingClientRect();
    const w = Math.min(state.vb.w, z.w * 1.9), h = w * b.height / b.width, pw = state.sel !== null && b.width > 900 ? 470 : 0;
    state.vb = { x: z.x + z.w / 2 - w / 2 + pw / 2 * (w / b.width), y: z.y + z.h / 2 - h / 2, w, h };
    applyVB();
  }
  return { zonesNow: () => zones, holoUpdate, plaza, STALL_TH, on, market, heroMode, K, nameOf, render, focus, loadAll, thumb, roomInfo, catOfIdx, save, renameRoof, ATLAS, IMG, THEME_TH, CAT_ORDER, CAT_NAME, ART };
})();
