// ===== โหมด 💼 จริงจัง (data-ui=pro): ออฟฟิศแบบเส้นเวกเตอร์เรียบๆ + ตารางแผนก — ไม่มีตัวการ์ตูน แมว เลเวล หรือ EXP =====
// office.js เรียก PRO.render() แทนการวาดฉากพิกเซลเมื่อเปิดโหมดนี้ · หน้าตา UI อยู่ใน pro.css
// ใช้ของจาก app.js / office.js: state, P, poly, pts, box, track, esc, short, roomStatus, orderedRooms, teamColor, textW, openRoom, addRoom, updateChips, fit, applyVB, drag, $
window.PRO = (function () {
  const on = () => document.documentElement.dataset.ui === 'pro';
  const dark = () => document.documentElement.dataset.theme === 'dark';
  const RW = 5.2, RD = 4.2, GAP = 1.3, TOP = 4.6, H = 1.7; // ขนาดห้อง · ทางเดิน · ความลึกโซนส่วนกลาง · ความสูงผนังกระจก
  const zones = {};
  const ST = { working: ['กำลังทำงาน', '#1f7ae0'], waiting: ['รอคุณตอบ', '#d98a00'], queued: ['รอคิว', '#7a6ad8'], done: ['เสร็จแล้ว', '#23945a'], error: ['ติดปัญหา', '#d0393f'], idle: ['ว่าง', '#8b95a5'] };
  const stOf = (r) => { const s = roomStatus(r.id), [t, c] = ST[s.s] || ST.idle; return { s: s.s, c, t: s.n > 1 ? `${t} ${s.n} งาน` : t }; };
  const pal = () => (dark() ? {
    slab: ['#2a323f', '#1c232d', '#171d26'], floor: '#303947', room: '#37414f', aisle: '#2b3340', wall: ['#4a5566', '#3d4757', '#343d4b'], win: '#5d7896', glass: '#a9c8e6', frame: '#73839a',
    desk: ['#8d7a66', '#6d5d4d', '#5c4e40'], metal: ['#4a5362', '#3b4350', '#323945'], chair: ['#4d5a6e', '#3d495b', '#35404f'], white: ['#c3cad4', '#9fa8b5', '#8b95a3'], sofa: ['#5a6b82', '#4a5a6f', '#405063'],
    off: '#1a2029', label: '#222a35', line: '#465264', txt: '#eef2f7', sub: '#a9b4c2', shadow: '#000000', plant: ['#4d8a67', '#3c7054'],
  } : {
    slab: ['#e9ecf0', '#c3c9d2', '#b2b9c4'], floor: '#e6e9ee', room: '#f6f7f9', aisle: '#dde1e8', wall: ['#ffffff', '#f3f5f8', '#e4e8ee'], win: '#bcd6ec', glass: '#9cc3e0', frame: '#8c98a8',
    desk: ['#d9bf9c', '#bfa27c', '#a98d69'], metal: ['#8590a0', '#6d7786', '#5d6674'], chair: ['#56647a', '#465368', '#3b475a'], white: ['#ffffff', '#e6e9ee', '#d3d8e0'], sofa: ['#7f93ad', '#6a7e98', '#5b6e87'],
    off: '#39424f', label: '#ffffff', line: '#cfd6df', txt: '#1b2430', sub: '#5d6978', shadow: '#2a3444', plant: ['#5f9e79', '#4b8463'],
  });

  // ---------- ชิ้นส่วน ----------
  const flat = (x, y, w, d, c, z = 0, extra = '') => poly([[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]], c, extra);
  const bx = (x, y, z, dx, dy, dz, c) => box(x, y, z, dx, dy, dz, c[0], c[1], c[2]);
  const shadow = (C, x, y, w, d) => flat(x + 0.06, y + 0.06, w + 0.12, d + 0.12, C.shadow, 0, 'opacity=".09"');
  const seg = (a, b, c, w) => { const p = P(...a), q = P(...b); return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="${c}" stroke-width="${w}"/>`; };
  function glassX(C, x, y, w) { // ผนังกระจกตามแกน x
    let s = poly([[x, y, 0], [x + w, y, 0], [x + w, y, H], [x, y, H]], C.glass, `fill-opacity=".22" stroke="${C.frame}" stroke-width=".9"`);
    for (let k = 1; k < 4; k++) s += seg([x + w * k / 4, y, 0], [x + w * k / 4, y, H], C.frame, 0.6);
    return s;
  }
  const glassY = (C, x, y, d) => poly([[x, y, 0], [x, y + d, 0], [x, y + d, H], [x, y, H]], C.glass, `fill-opacity=".16" stroke="${C.frame}" stroke-width=".9"`);
  function plant(C, x, y, k = 1) {
    const [a, b] = P(x + 0.18, y + 0.18, 0.45 * k);
    return shadow(C, x, y, 0.36, 0.36) + bx(x, y, 0, 0.36, 0.36, 0.4 * k, C.white)
      + [[-5, -7, -28], [5, -7, 28], [0, -11, 0], [-3, -4, -58], [3, -4, 58]].map(([dx, dy, r], n) => `<ellipse cx="${a + dx * k}" cy="${b + dy * k}" rx="${2.6 * k}" ry="${7.5 * k}" transform="rotate(${r} ${a + dx * k} ${b + dy * k})" fill="${C.plant[n % 2]}"/>`).join('');
  }
  function chair(C, x, y, person) { // หันหน้าเข้าโต๊ะ (ทิศ -y) พนักอยู่ด้านหน้าจอ
    const [a, b] = P(x + 0.35, y + 0.35, 0.5);
    let s = shadow(C, x, y, 0.7, 0.7) + bx(x + 0.31, y + 0.31, 0, 0.08, 0.08, 0.42, C.metal) + bx(x, y, 0.42, 0.7, 0.62, 0.1, C.chair);
    if (person) s += `<path d="M${a - 8},${b} v-11 q0,-8 8,-8 q8,0 8,8 v11 q-8,5 -16,0Z" fill="${person}"/><circle cx="${a}" cy="${b - 25}" r="5.6" fill="#3b3a40"/><path d="M${a - 2.4},${b - 21.5} h4.8 v3.4 h-4.8Z" fill="${dark() ? '#c9a98c' : '#dcb897'}"/>`;
    return s + bx(x, y + 0.62, 0.5, 0.7, 0.08, 0.62, C.chair);
  }
  function desk(C, x, y, scr) {
    let s = shadow(C, x, y, 2.5, 0.95);
    s += bx(x + 0.06, y + 0.08, 0, 0.07, 0.8, 0.78, C.metal) + bx(x + 1.85, y + 0.08, 0, 0.58, 0.8, 0.78, C.white) + bx(x, y, 0.78, 2.5, 0.95, 0.07, C.desk);
    s += bx(x + 0.95, y + 0.22, 0.85, 0.3, 0.16, 0.03, C.metal) + bx(x + 1.07, y + 0.26, 0.88, 0.07, 0.05, 0.16, C.metal) + bx(x + 0.5, y + 0.24, 1.02, 1.2, 0.06, 0.66, C.metal);
    s += poly([[x + 0.55, y + 0.305, 1.07], [x + 1.65, y + 0.305, 1.07], [x + 1.65, y + 0.305, 1.63], [x + 0.55, y + 0.305, 1.63]], scr || C.off);
    if (scr) for (let k = 0; k < 3; k++) s += poly([[x + 0.65, y + 0.31, 1.5 - k * 0.14], [x + 1.45 - k * 0.22, y + 0.31, 1.5 - k * 0.14], [x + 1.45 - k * 0.22, y + 0.31, 1.45 - k * 0.14], [x + 0.65, y + 0.31, 1.45 - k * 0.14]], '#ffffff', 'opacity=".75"');
    return s + flat(x + 0.75, y + 0.56, 0.75, 0.24, C.white[0], 0.86) + flat(x + 1.95, y + 0.4, 0.36, 0.42, '#ffffff', 0.86, `opacity="${dark() ? 0.6 : 1}"`);
  }
  function room(C, r, z) {
    const { x, y } = z, st = stOf(r), tint = r.team ? teamColor(r.team) : C.frame, sel = state.sel === r.id;
    const busy = st.s === 'working', scr = st.s === 'idle' ? null : st.c;
    let s = `<g class="room" data-room="${esc(r.id)}">` + flat(x, y, RW, RD, C.room) + flat(x, y + RD - 0.1, RW, 0.1, tint);
    s += glassX(C, x, y, RW) + glassY(C, x, y, RD);
    const ch = 0.55 + Math.min(r.files, 60) / 60 * 0.75; // ตู้เอกสารสูงตามจำนวนไฟล์
    s += shadow(C, x + 0.25, y + 0.25, 1.3, 0.5) + bx(x + 0.25, y + 0.25, 0, 1.3, 0.5, ch, C.white);
    for (let k = 0.28; k < ch; k += 0.28) s += seg([x + 0.25, y + 0.75, k], [x + 1.55, y + 0.75, k], C.metal[0], 0.7);
    s += plant(C, x + RW - 0.75, y + 0.3) + desk(C, x + 1.5, y + 1.25, scr) + chair(C, x + 2.25, y + 2.3, busy ? tint : null);
    return s + `<polygon class="prosel${sel ? ' on' : ''}" points="${pts([[x, y, 0], [x + RW, y, 0], [x + RW, y + RD, 0], [x, y + RD, 0]])}" fill="#fff" fill-opacity="0"/></g>`;
  }
  function label(C, r, z) {
    const st = stOf(r), [cx, cy] = P(z.x + RW / 2, z.y + RD / 2, 2.75);
    const name = short(r.name, 20), sub = st.t + (r.team ? ` · ${short(r.team, 14)}` : '');
    const w = Math.max(96, Math.ceil(Math.max(textW(name, 12, 600), textW(sub, 9.5, 500) + 10)) + 22), x = Math.round(cx - w / 2), y = Math.round(cy - 17);
    track([x, y]); track([x + w, y]);
    return `<g class="sign plabel st-${st.s}" data-room="${esc(r.id)}"><title>${esc(r.name + (r.team ? ' · ' + r.team : ''))}</title><rect x="${x}" y="${y}" width="${w}" height="34" rx="6" fill="${C.label}" stroke="${state.sel === r.id ? '#1f5fbf' : C.line}" stroke-width="${state.sel === r.id ? 2 : 1}"/>`
      + `<text x="${x + 11}" y="${y + 15}" font-size="12" font-weight="600" fill="${C.txt}">${esc(name)}</text><circle cx="${x + 14}" cy="${y + 25}" r="3" fill="${st.c}"/><text x="${x + 21}" y="${y + 28.2}" font-size="9.5" font-weight="500" fill="${C.sub}">${esc(sub)}</text></g>`
      + `<circle class="pfar" data-room="${esc(r.id)}" cx="${Math.round(cx)}" cy="${Math.round(cy)}" r="11" fill="${st.c}" stroke="${C.label}" stroke-width="3"><title>${esc(r.name + ' — ' + st.t)}</title></circle>`;
  }
  // ส่วนกลางด้านหลัง: ห้องประชุม + มุมพัก/กาแฟ
  const meetW = (FW) => Math.min(6.4, FW * 0.5);
  function common(C, FW) {
    const mw = meetW(FW), tx = 1.3, tw = mw - 1.9, n = Math.max(2, Math.floor(tw / 1.15)), cx = (k) => tx + 0.25 + k * (tw - 0.2) / n;
    let s = flat(0.4, 0.3, mw, 3.3, C.room);
    s += poly([[tx + 0.3, 0.02, 1.0], [tx + tw - 0.3, 0.02, 1.0], [tx + tw - 0.3, 0.02, 2.1], [tx + 0.3, 0.02, 2.1]], C.off, `stroke="${C.frame}"`);
    for (let k = 0; k < n; k++) s += bx(cx(k), 0.7, 0.5, 0.7, 0.08, 0.5, C.chair) + bx(cx(k), 0.78, 0.42, 0.7, 0.5, 0.1, C.chair);
    s += shadow(C, tx, 1.35, tw, 1.05) + bx(tx + tw / 2 - 0.4, 1.7, 0, 0.8, 0.35, 0.74, C.metal) + bx(tx, 1.35, 0.74, tw, 1.05, 0.08, C.desk);
    for (let k = 0; k < n; k++) s += chair(C, cx(k), 2.55, null);
    s += glassY(C, 0.4 + mw, 0.3, 3.3);
    const lx = mw + 1.1; // มุมพัก: เคาน์เตอร์กาแฟ + โซฟา + โต๊ะกลาง
    s += shadow(C, lx, 0.15, 2.6, 0.7) + bx(lx, 0.15, 0, 2.6, 0.7, 0.9, C.white) + bx(lx - 0.03, 0.12, 0.9, 2.66, 0.76, 0.06, C.desk) + bx(lx + 0.3, 0.3, 0.96, 0.5, 0.4, 0.5, C.metal) + bx(lx + 1.3, 0.4, 0.96, 0.14, 0.14, 0.16, C.white) + bx(lx + 1.6, 0.4, 0.96, 0.14, 0.14, 0.16, C.white);
    if (lx + 6.4 < FW) {
      const sx = lx + 3.2;
      s += shadow(C, sx, 0.35, 2.3, 0.9) + bx(sx, 0.35, 0, 2.3, 0.25, 0.85, C.sofa) + bx(sx, 0.6, 0.1, 2.3, 0.65, 0.34, C.sofa) + bx(sx, 0.6, 0.44, 0.22, 0.65, 0.2, C.sofa) + bx(sx + 2.08, 0.6, 0.44, 0.22, 0.65, 0.2, C.sofa);
      s += shadow(C, sx + 0.55, 1.75, 1.2, 0.6) + bx(sx + 0.65, 1.85, 0, 1.0, 0.4, 0.3, C.metal) + bx(sx + 0.55, 1.75, 0.3, 1.2, 0.6, 0.06, C.desk);
    }
    return s + plant(C, FW - 0.8, 0.35, 1.5);
  }

  // ---------- วาดผังออฟฟิศ ----------
  function render() {
    bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
    const C = pal(), rooms = orderedRooms(), n = rooms.length + 1;
    const cols = Math.max(2, Math.ceil(Math.sqrt(n))), rows = Math.ceil(n / cols);
    const FW = 0.4 + cols * (RW + 0.35) + 0.2, FD = TOP + rows * (RD + GAP), WH = 2.6;
    const at = (i) => ({ x: 0.4 + (i % cols) * (RW + 0.35), y: TOP + Math.floor(i / cols) * (RD + GAP) });
    for (const k of Object.keys(zones)) delete zones[k];
    rooms.forEach((r, i) => { zones[r.id] = at(i); });
    let svg = '<g shape-rendering="geometricPrecision">' + bx(-0.35, -0.35, -0.5, FW + 0.7, FD + 0.7, 0.5, C.slab) + flat(0, 0, FW, FD, C.floor);
    for (let k = 0; k < rows; k++) svg += flat(0, TOP + k * (RD + GAP) + RD + 0.2, FW, GAP - 0.4, C.aisle);
    svg += flat(0, 3.8, FW, 0.6, C.aisle);
    svg += bx(-0.2, -0.2, 0, FW + 0.2, 0.2, WH, C.wall) + bx(-0.2, 0, 0, 0.2, FD, WH, C.wall); // ผนังหลัง + ผนังซ้าย
    for (let x = meetW(FW) + 1.1; x + 2.2 < FW; x += 2.6) svg += poly([[x, 0, 1.15], [x + 2.2, 0, 1.15], [x + 2.2, 0, 2.3], [x, 0, 2.3]], C.win, `stroke="${C.frame}" stroke-width=".8"`);
    for (let y = 0.8; y + 2.2 < FD; y += 2.9) svg += poly([[0, y, 0.7], [0, y + 2.2, 0.7], [0, y + 2.2, 2.3], [0, y, 2.3]], C.win, `stroke="${C.frame}" stroke-width=".8"`);
    svg += common(C, FW);
    rooms.map((r) => [r, zones[r.id]]).sort((a, b) => a[1].x + a[1].y - b[1].x - b[1].y).forEach(([r, z]) => { svg += room(C, r, z); });
    const g = at(rooms.length), [gx, gy] = P(g.x + RW / 2, g.y + RD / 2, 0);
    svg += `<g class="ghost" data-add="1"><polygon points="${pts([[g.x, g.y, 0], [g.x + RW, g.y, 0], [g.x + RW, g.y + RD, 0], [g.x, g.y + RD, 0]])}" fill="${C.room}" fill-opacity=".5" stroke="${C.frame}" stroke-width="1.2" stroke-dasharray="5 4"/><text x="${gx}" y="${gy + 4}" text-anchor="middle" font-size="12" font-weight="600" fill="${C.sub}">+ เพิ่มแผนก</text></g></g>`;
    svg += rooms.map((r) => label(C, r, zones[r.id])).join('');
    const el = $('#office');
    el.innerHTML = svg;
    if (!state.vb) fit(); else applyVB();
    el.onclick = (e) => {
      if (drag.moved) return;
      const t = e.target.closest('[data-room]');
      if (t) return openRoom(t.dataset.room);
      if (e.target.closest('[data-add]')) addRoom();
    };
    board(rooms);
    updateChips();
  }
  function focus(id) {
    const z = zones[id]; if (!z || !state.vb) return;
    const [cx, cy] = P(z.x + RW / 2, z.y + RD / 2, 1), b = $('#stage').getBoundingClientRect();
    const w = Math.min(state.vb.w, 820), h = w * b.height / b.width, pw = state.sel !== null && b.width > 900 ? 470 : 0;
    state.vb = { x: cx - w / 2 + pw / 2 * (w / b.width), y: cy - h / 2, w, h };
    applyVB();
  }

  // ---------- ตารางแผนก ----------
  let view = 'plan';
  try { if (localStorage.getItem('oa-proview') === 'list') view = 'list'; } catch (e) {}
  const tools = document.createElement('div'), tbl = document.createElement('div');
  tools.id = 'proTools'; tbl.id = 'proBoard';
  tools.innerHTML = '<button type="button" data-v="plan">ผังออฟฟิศ</button><button type="button" data-v="list">รายการแผนก</button>';
  document.getElementById('stage').append(tbl, tools);
  for (const el of [tools, tbl]) for (const ev of ['mousedown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }); // ไม่ให้ลาก/ซูมฉากข้างหลัง
  function paintView() { document.documentElement.dataset.proview = view; tools.querySelectorAll('button').forEach((b) => { const x = b.dataset.v === view; b.classList.toggle('on', x); b.setAttribute('aria-pressed', x); }); }
  tools.onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; try { localStorage.setItem('oa-proview', view); } catch (x) {} paintView(); };
  paintView();
  let lastHtml = '';
  function board(rooms) {
    const today = new Date().toDateString();
    const html = '<table><thead><tr><th>แผนก</th><th>สถานะ</th><th>งานล่าสุด</th><th class="num">เสร็จวันนี้</th><th class="num">ไฟล์</th><th>อัปเดต</th></tr></thead><tbody>' + rooms.map((r) => {
      const st = stOf(r), ts = state.tasks.filter((t) => t.room === r.id), last = ts[0];
      const done = ts.filter((t) => t.status === 'done' && t.endedAt && new Date(t.endedAt).toDateString() === today).length;
      return `<tr data-room="${esc(r.id)}" tabindex="0" class="${state.sel === r.id ? 'on' : ''}"><td><b>${esc(r.name)}</b>${r.team ? `<small><i style="background:${teamColor(r.team)}"></i>${esc(r.team)}</small>` : ''}</td><td><i style="background:${st.c}"></i>${esc(st.t)}</td><td class="last">${last ? `${esc(short(last.prompt, 90))}<small>${fmtTime(last.createdAt)}</small>` : '<small>ยังไม่มีงาน</small>'}</td><td class="num">${done || '–'}</td><td class="num">${r.files}</td><td>${fmtTime(r.last)}</td></tr>`;
    }).join('') + '</tbody></table>';
    if (html !== lastHtml) { lastHtml = html; tbl.innerHTML = html; }
  }
  tbl.onclick = (e) => { const t = e.target.closest('[data-room]'); if (t) openRoom(t.dataset.room); };
  tbl.onkeydown = (e) => { if (e.key === 'Enter') tbl.onclick(e); };

  // ---------- รูปประจำแผนก: เงาคนสีเรียบแทนตัวการ์ตูน ----------
  const avatar = (a) => { const c = (a && a.accent) || '#5b6b82'; return `<g><circle cx="0" cy="-42" r="11" fill="${c}"/><path d="M-21,-4 q0,-23 21,-23 q21,0 21,23Z" fill="${c}"/></g>`; };
  const _char = window.charSVG;
  window.charSVG = (a, s) => (on() ? avatar(a) : _char(a, s));
  return { on, render, focus };
})();
