// ===== Office Agent UI =====
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = async (url, opt) => {
  if (opt && opt.body && window.Mention) opt = { ...opt, body: Mention.encode(opt.body) }; // @แชท → แนบรหัสแชทไปให้เซิร์ฟเวอร์
  const r = await fetch(url, opt && opt.body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, ...opt, body: JSON.stringify(opt.body) } : opt);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
};
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600); };
const fmtSize = (b) => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
const fmtTime = (ms) => { if (!ms) return '-'; const d = (Date.now() - ms) / 1000; if (d < 60) return 'เมื่อกี้'; if (d < 3600) return Math.floor(d / 60) + ' นาทีที่แล้ว'; if (d < 86400) return Math.floor(d / 3600) + ' ชม.ที่แล้ว'; return new Date(ms).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }); };
const fmtDur = (a, b) => { if (!a || !b) return ''; const s = Math.round((b - a) / 1000); return s < 60 ? s + ' วิ' : Math.floor(s / 60) + ' นาที ' + (s % 60) + ' วิ'; };

// ---------- agents (ตัวละครมาจาก characters.js — ห้องละตัว ไม่ซ้ำ) ----------
function roleOf(r) {
  if (r.isRoot) return 'หัวหน้าออฟฟิศ';
  const n = r.name.toLowerCase();
  if (/report|รายงาน/.test(n)) return 'นักทำรายงาน';
  if (/ledger|account|export|บัญชี|finance/.test(n)) return 'นักบัญชีข้อมูล';
  if (/img|image|photo|รูป|design/.test(n)) return 'ฝ่ายกราฟิก';
  if (/seo|web|site/.test(n)) return 'ฝ่ายเว็บ & SEO';
  if (/doc|เอกสาร|content/.test(n)) return 'ฝ่ายเอกสาร';
  if (/data|sql|csv/.test(n)) return 'นักวิเคราะห์ข้อมูล';
  return 'ผู้ดูแลห้อง';
}
function assignAgents(rooms) {
  rooms.forEach((r) => {
    const base = ROSTER[r.agentIdx ?? 0] || ROSTER[0];
    r.agent = { ...base, nick: base.name, name: 'น้อง' + base.name, idx: r.agentIdx ?? 0, role: roleOf(r), boss: !!r.isRoot };
    const cs = (window.CHAR_STYLE || {})[r.agent.idx];
    r.pal = roomPalette(cs && cs.accent ? { ...base, accent: cs.accent } : base);
  });
}

const HFT = { navy: '#044394', navy2: '#233a59', navy3: '#18283f', orange: '#FD5003', yellow: '#feda02' };

// ---------- isometric engine ----------
// ไอโซเมตริกแบบพิกเซล 2:1 (ตรงกับ PIX.PX ใน pixel.js) — 1 หน่วย = กว้าง 32px สูง 16px, z 1 หน่วย = 18px
const P = (x, y, z = 0) => [(x - y) * 16, (x + y) * 8 - z * 18];
let bounds;
const track = (pt) => { bounds.minX = Math.min(bounds.minX, pt[0]); bounds.maxX = Math.max(bounds.maxX, pt[0]); bounds.minY = Math.min(bounds.minY, pt[1]); bounds.maxY = Math.max(bounds.maxY, pt[1]); return pt; };
const pts = (arr) => arr.map((p) => track(P(...p)).map((n) => n.toFixed(1)).join(',')).join(' ');
const poly = (arr, fill, extra = '') => `<polygon points="${pts(arr)}" fill="${fill}" ${extra}/>`;
function box(x, y, z, dx, dy, dz, top, left, right, extra = '') {
  const x1 = x + dx, y1 = y + dy, z1 = z + dz;
  return poly([[x1, y, z], [x1, y1, z], [x1, y1, z1], [x1, y, z1]], right, extra) +
    poly([[x, y1, z], [x1, y1, z], [x1, y1, z1], [x, y1, z1]], left, extra) +
    poly([[x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]], top, extra);
}

const state = { rooms: [], tasks: [], chats: [], sel: null, path: '', tab: 'files', liveId: null, vb: null, recentDone: {}, info: {} };

function roomStatus(id) {
  const ts = state.tasks.filter((t) => t.room === id);
  const running = ts.filter((t) => t.status === 'running');
  const cs = state.chats.filter((c) => c.room === id);
  const chatWorking = cs.filter((c) => c.state === 'working');
  if (running.length || chatWorking.length) return { s: 'working', n: running.length + chatWorking.length, chat: chatWorking[0] };
  const plans = ts.filter((t) => t.mode === 'plan' && t.planState === 'awaiting');
  if (plans.length) return { s: 'waiting', n: plans.length, plan: true };
  const queued = ts.filter((t) => t.status === 'queued');
  if (queued.length) return { s: 'queued', n: queued.length };
  const last = ts[0];
  if (last && last.endedAt && Date.now() - last.endedAt < 10 * 60e3) return { s: last.status === 'error' ? 'error' : 'done' };
  const waiting = cs.filter((c) => c.state === 'waiting');
  if (waiting.length) return { s: 'waiting', n: waiting.length };
  return { s: 'idle' };
}
const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

function shade(hex, amt) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = (v) => Math.max(0, Math.min(255, v + amt * 2.55)) | 0;
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}

// ---------- pan / zoom ----------
function fit() {
  const pad = 40, b = bounds;
  const panelW = state.sel !== null ? 470 : 0;
  const box = $('#stage').getBoundingClientRect();
  if (!b || box.width < 10 || box.height < 10) { state.vb = null; return; } // หน้าต่างยังไม่มีขนาด
  let w =b.maxX - b.minX + pad * 2, h = b.maxY - b.minY + pad * 2;
  const avail = Math.max(300, box.width - panelW);
  // ขยาย viewBox ให้ห้องอยู่ฝั่งซ้ายเมื่อแผงเปิด
  const scale = Math.max(w / avail, h / box.height);
  const vw = box.width * scale, vh = box.height * scale;
  state.vb = { x: b.minX - pad - (avail * scale - w) / 2, y: b.minY - pad - (vh - h) / 2, w: vw, h: vh };
  applyVB();
}
function applyVB() {
  const v = state.vb; if (!v) return;
  const el = $('#office');
  el.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
  // ซูมออกไกลจนตัวหนังสือเล็กเกินอ่าน (ป้ายสูง ~8.5 หน่วย → เล็กกว่า ~7px บนจอ) → ซ่อนป้ายชื่อและชื่อห้องบนพื้น
  const r = el.getBoundingClientRect();
  const scale = r.width && r.height ? Math.min(r.width / v.w, r.height / v.h) : 1;
  el.classList.toggle('far', scale < 0.85);
  // ป้ายชื่อร้านในลาน iso: ขยายตามระยะซูม ให้ตัวหนังสือบนจอสูงราว 17px เสมอ (ซูมใกล้ = ขนาดปกติ)
  el.style.setProperty('--nk', Math.max(1, Math.min(3.2, 0.63 / (scale || 1))).toFixed(3));
}
function zoom(f, cx = 0.5, cy = 0.5) {
  if (!state.vb) return;
  const v = state.vb, nw = v.w * f, nh = v.h * f;
  if (nw < 200 || nw > 8000) return;
  v.x += (v.w - nw) * cx; v.y += (v.h - nh) * cy; v.w = nw; v.h = nh; applyVB();
}
const drag = { on: false, moved: false };
$('#stage').addEventListener('mousedown', (e) => { if (e.target.closest('#feed')) return; drag.on = true; drag.moved = false; drag.x = e.clientX; drag.y = e.clientY; });
window.addEventListener('mousemove', (e) => {
  if (!drag.on) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  drag.moved = true; $('#stage').classList.add('drag');
  if (!state.vb) return;
  const r = $('#office').getBoundingClientRect(), k = state.vb.w / r.width;
  state.vb.x -= dx * k; state.vb.y -= dy * k; drag.x = e.clientX; drag.y = e.clientY; applyVB();
});
window.addEventListener('mouseup', () => { drag.on = false; $('#stage').classList.remove('drag'); setTimeout(() => (drag.moved = false), 0); });
$('#stage').addEventListener('wheel', (e) => {
  if (e.target.closest('#feed')) return;
  e.preventDefault();
  const r = $('#office').getBoundingClientRect();
  zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
}, { passive: false });
$('#zoomIn').onclick = () => zoom(1 / 1.25);
$('#zoomOut').onclick = () => zoom(1.25);
$('#zoomFit').onclick = () => fit();
window.addEventListener('resize', () => fit());

// ---------- data ----------
async function loadRooms() {
  const rooms = await api('/api/rooms');
  const sig = JSON.stringify(rooms);
  if (sig === state._roomSig) return;
  state._roomSig = sig;
  assignAgents(rooms);
  state.rooms = rooms;
  fillRoomSelect();
  render();
  if (state.sel !== null) renderPanelHead();
}
async function loadTasks() { state.tasks = await api('/api/tasks'); }
function fillRoomSelect() {
  const sel = $('#qbRoom'), cur = sel.value;
  sel.innerHTML = state.rooms.map((r) => `<option value="${esc(r.id)}">${r.isRoot ? '🏠' : '📁'} ${esc(r.name)} — ${esc(r.agent.name)}</option>`).join('');
  if ([...sel.options].some((o) => o.value === cur)) sel.value = cur;
}
const roomById = (id) => state.rooms.find((r) => r.id === id);

function updateChips() {
  $('#chipRooms').textContent = `${state.rooms.length} ห้อง`;
  const working = state.tasks.filter((t) => t.status === 'running').length + state.chats.filter((x) => x.state === 'working').length;
  const waiting = state.chats.filter((x) => x.state === 'waiting').length;
  $('#chipWaiting').textContent = waiting ? `🙋 รอคุณตอบ ${waiting} แชท` : '';
  const c = $('#chipWorking');
  c.textContent = working ? `⌨️ กำลังทำงาน ${working}` : '☕ ว่างทุกคน';
  c.classList.toggle('active', !!working);
  const today = new Date().toDateString();
  $('#chipDone').textContent = `✅ วันนี้เสร็จ ${state.tasks.filter((t) => t.status === 'done' && new Date(t.endedAt).toDateString() === today).length} งาน`;
  renderFeed();
  if (state.filter) renderFilterPop();
}
function renderFeed() {
  const list = state.tasks.slice(0, 8);
  const active = state.chats.filter((x) => x.state !== 'idle').slice(0, 8);
  const chatHtml = active.map((x) => {
    const r = roomById(x.room);
    return `<li data-chat="${x.id}" data-room="${esc(x.room)}">${x.state === 'working' ? '⌨️' : '🙋'} <span class="who">${esc(short(x.title || 'แชท', 30))}</span> <span class="muted">· ${esc(r ? r.name : x.room)} · ${x.state === 'working' ? 'กำลังทำ' : 'รอคุณตอบ'}</span></li>`;
  }).join('');
  $('#feedList').innerHTML = chatHtml + (list.length ? list.map((t) => {
    const r = roomById(t.room);
    const ic = t.status === 'running' ? '⏳' : t.status === 'queued' ? '🕒' : t.status === 'done' ? '✅' : '⚠️';
    return `<li data-room="${esc(t.room)}" data-id="${t.id}">${ic} <span class="who">${esc(r ? r.agent.name : '?')}</span> <span class="muted">· ${esc(r ? r.name : t.room)} · ${fmtTime(t.createdAt)}</span><br>${esc(t.prompt.slice(0, 70))}</li>`;
  }).join('') : chatHtml ? '' : '<li class="muted">ยังไม่มีงาน — ลองสั่งงานที่แถบด้านล่าง</li>');
  $('#feedList').querySelectorAll('li[data-chat]').forEach((li) => li.onclick = () => { openRoom(li.dataset.room, 'chats'); expandChat(li.dataset.chat); });
  $('#feedList').querySelectorAll('li[data-id]').forEach((li) => li.onclick = () => { openRoom(li.dataset.room, 'check'); expandTask(li.dataset.id); });
}

// ---------- panel ----------
// ---------- MMORPG: เลเวลของน้องแต่ละห้อง ----------
const XP_NEED = (L) => 50 * L * (L - 1);
const LV_TITLES = [[15, '👑 ตำนาน'], [11, '🔮 ปรมาจารย์'], [8, '⚔️ ผู้เชี่ยวชาญ'], [5, '🛡️ อัศวิน'], [3, '🗡️ นักผจญภัย'], [1, '🌱 ฝึกหัด']];
function lvInfo(id) {
  const s = (state.xp || {})[id] || { xp: 0, done: 0, err: 0 };
  const L = Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * s.xp)) / 2));
  const lo = XP_NEED(L), hi = XP_NEED(L + 1);
  return { ...s, level: L, cur: s.xp - lo, need: hi - lo, pct: Math.max(0, Math.min(1, (s.xp - lo) / (hi - lo))), title: LV_TITLES.find(([n]) => L >= n)[1] };
}
function openRoom(id, tab) {
  const first = state.sel === null;
  state.sel = id; state.path = baseOf(id);
  $('#panel').classList.remove('hidden');
  renderPanelHead();
  setTab(tab || state.tab || 'files');
  loadFiles();
  render();
  if (first) fit();
  $('#qbRoom').value = id;
}
function closePanel() { state.sel = null; $('#panel').classList.add('hidden'); render(); fit(); }
$('#pClose').onclick = closePanel;
// ข้อความสำเร็จรูป "📰 สรุปงานวันนี้" — @กิจกรรมวันนี้ ถูกแปลงเป็นข้อมูลทั้งวันตอนส่ง (mention.js → digest.js)
const DIGEST_PROMPT = 'สรุปงานของวันนี้จาก @กิจกรรมวันนี้ แยกตามโปรเจกต์/เว็บ: ทำอะไรเสร็จ · ลิงก์ที่ขึ้นเว็บ · ค้างอะไร · สิ่งที่ต้องให้ทีมช่วย · แผนพรุ่งนี้\nบันทึกเป็นไฟล์ สรุปงาน/สรุปงาน-<วันที่>.md และเพิ่มแถวต่อท้ายไฟล์ สรุปงาน/สรุปงาน.csv (วันที่, โปรเจกต์, งาน, สถานะ, ลิงก์)\nไม่ต้องใส่ชื่อเครื่องมือ AI ในไฟล์';
function renderPanelHead() {
  const r = roomById(state.sel); if (!r) return closePanel();
  $('#pAvatar').innerHTML = `<svg viewBox="-28 -70 56 76" width="64" height="64">${charSVG(r.agent, roomStatus(r.id).s)}</svg>`;
  $('#pAvatar').style.background = r.pal.floor;
  $('#pName').textContent = (r.isRoot ? '🏠 ' : '📁 ') + r.name;
  $('#pAgent').textContent = `${r.agent.name} (${r.agent.th}) — ${r.agent.role}`;
  $('#pProfile').style.background = r.pal.floor;
  const lv = lvInfo(r.id);
  $('#pProfile').innerHTML = `<div class="tx"><div class="lvrow"><b class="lvb">Lv.${lv.level}</b> <span>${lv.title}</span><span class="xpbar" title="${lv.cur}/${lv.need} EXP"><i style="width:${(lv.pct * 100).toFixed(1)}%"></i></span><small>${lv.cur}/${lv.need} EXP · ทำงานสำเร็จ ${lv.done} ครั้ง</small></div><b>นิสัย:</b> ${esc(r.agent.trait)}</div><button id="pDecor" title="แต่งห้อง">🎨</button><button id="pSwap" title="เปลี่ยนตัวละคร (ตั้งค่า)">⚙️</button>`;
  $('#pSwap').onclick = () => openSettings(r.id);
  $('#pDecor').onclick = () => window.Decor && Decor.open(r.id);
  if (window.Sched) Sched.paintRoomNote();
  renderEngineRow();
  $('#btnHideRoom').classList.toggle('hidden', !!r.isRoot);
  $('#pPath').textContent = `📄 ${r.files} ไฟล์ · ${fmtSize(r.size)} · อัปเดต ${fmtTime(r.last)}`;
  $('#tAgent').textContent = ` ${r.agent.name} (${r.isRoot ? 'ทั้งออฟฟิศ' : 'ห้อง ' + r.name})`;
  const sugg = r.isRoot
    ? ['สรุปว่าในออฟฟิศมีไฟล์อะไรบ้าง แยกตามหมวด', 'เสนอแผนจัดไฟล์ในห้องหลักเข้าโฟลเดอร์ให้เป็นระเบียบ (ยังไม่ต้องย้าย)', 'ไฟล์ไหนแก้ล่าสุด 3 วันนี้ สรุปให้หน่อย']
    : ['สรุปไฟล์ทั้งหมดในห้องนี้ให้หน่อย', 'ตรวจงานในห้องนี้ มีอะไรผิดพลาดหรือขาดไหม', 'ไฟล์ล่าสุดคืออะไร สรุปประเด็นสำคัญ'];
  $('#sugg').innerHTML = `<button data-digest="1" title="ให้น้องสรุปงานทั้งวันจากทุกแชทและงานในออฟฟิศ แล้วบันทึกเป็นไฟล์ในห้องนี้">📰 สรุปงานวันนี้</button>` + sugg.map((s) => `<button>${esc(s)}</button>`).join('');
  $('#sugg').querySelectorAll('button').forEach((b) => b.onclick = () => {
    if (b.dataset.digest) {
      $('#tPrompt').value = DIGEST_PROMPT;
      const ed = document.querySelector('input[name=mode][value=edit]'); if (ed) ed.checked = true; // ต้องเขียนไฟล์สรุป
    } else $('#tPrompt').value = b.textContent;
    $('#tPrompt').focus();
  });
  const running = state.tasks.filter((t) => t.room === r.id && t.status === 'running').length;
  $('#badgeRun').textContent = running; $('#badgeRun').classList.toggle('hidden', !running);
  const nc = state.chats.filter((c) => c.room === r.id && c.state !== 'idle').length;
  $('#badgeChat').textContent = nc; $('#badgeChat').classList.toggle('hidden', !nc);
}

// เลือกตัวละครประจำห้อง (ถ้าตัวนั้นอยู่ห้องอื่นจะสลับกัน)
// ---------- ตั้งค่า: เลือกตัวละครประจำห้อง (หน้าต่างแยก ไม่บังแชท) ----------
function openSettings(roomId) {
  state.setRoom = roomId ?? state.sel ?? '';
  $('#settings').classList.remove('hidden');
  renderSettings();
}
$('#btnSettings').onclick = () => openSettings();
$('#setClose').onclick = () => $('#settings').classList.add('hidden');
$('#settings').onclick = (e) => { if (e.target.id === 'settings') $('#setClose').onclick(); };
const miniAvatar = (a, size = 40) => `<svg viewBox="-28 -66 56 72" width="${size}" height="${size}">${charSVG(a, 'idle')}</svg>`;
function renderSettings() {
  if ($('#settings').classList.contains('hidden')) return;
  const r = roomById(state.setRoom) || state.rooms[0];
  state.setRoom = r.id;
  if (window.renderEngineSettings) renderEngineSettings();
  if (window.NotifyUI && !renderSettings._n) { renderSettings._n = 1; NotifyUI.load(); setTimeout(() => (renderSettings._n = 0), 3000); }
  $('#setRooms').innerHTML = state.rooms.map((x) => `<div class="sr ${x.id === r.id ? 'on' : ''}" data-id="${esc(x.id)}">${miniAvatar(x.agent, 34)}<div><b>${esc(x.name)}</b><small>${esc(x.agent.name)}</small></div></div>`).join('');
  $('#setRooms').querySelectorAll('.sr').forEach((el) => el.onclick = () => { state.setRoom = el.dataset.id; renderSettings(); });
  renderOfficeBox();
  renderColorBox(r);
  loadHiddenRooms();
  $('#setInfo').innerHTML = `${miniAvatar(r.agent, 64)}<div><b>${esc(r.agent.name)}</b> <span class="muted">(${esc(r.agent.th)}) · ห้อง ${esc(r.name)}</span><br>${esc(r.agent.trait)}<br><i class="say">“${esc(r.agent.say.join('” · “'))}”</i></div>`;
  const owner = {}; state.rooms.forEach((x) => { owner[x.agent.idx] = x; });
  $('#picker').innerHTML = ROSTER.map((a, i) => `<div class="pk ${r.agent.idx === i ? 'cur' : ''}" data-i="${i}" title="${esc(a.trait)}">
    ${miniAvatar(a, 46)}<b>${esc(a.name)}</b><small>${owner[i] && owner[i].id !== r.id ? '📁 ' + esc(owner[i].name) : r.agent.idx === i ? '✓ ตัวปัจจุบัน' : '✨ ว่าง'}</small></div>`).join('');
  $('#picker').querySelectorAll('.pk').forEach((el) => el.onclick = async () => {
    const i = Number(el.dataset.i); if (i === r.agent.idx) return;
    try {
      await api('/api/agent', { body: { room: r.id, idx: i } });
      state._roomSig = null; await loadRooms();
      renderSettings();
      toast(`น้อง${ROSTER[i].name} มาประจำห้อง ${r.name} แล้ว 🎉`);
    } catch (e) { toast('เปลี่ยนไม่ได้: ' + e.message); }
  });
}

// ---------- บัญชี Claude: สลับบัญชี / เพิ่มบัญชี / ติดลิมิตแล้วสั่งซ้ำด้วยบัญชีอื่น ----------
state.accounts = null;
const isLimitText = (s) => /hit your .*limit|usage limit|limit reached|limit · resets|rate.?limit/i.test(String(s || ''));
const isLimitTask = (t) => t.status === 'error' && (t.limitHit || isLimitText(t.error));
const accActiveObj = () => state.accounts && state.accounts.list.find((x) => x.active);
async function loadAccounts() { try { state.accounts = await api('/api/accounts'); } catch {} renderAccBtn(); }
function renderAccBtn() {
  const a = accActiveObj(), b = $('#btnAcc'); if (!a || !b) return;
  b.textContent = `👤 ${a.name}${a.limit ? ' ⛔' : !a.loggedIn ? ' ⚠️' : state.accounts.duplicates ? ' ⚠️' : ''}`;
  b.classList.toggle('limited', !!a.limit || !a.loggedIn);
  if (!$('#accPop').classList.contains('hidden')) renderAccPop();
}
async function accAct(act, body = {}) {
  try { state.accounts = await api('/api/accounts/' + act, { body }); renderAccBtn(); renderAccPop(); return true; }
  catch (e) { toast('ทำไม่ได้: ' + e.message); return false; }
}
function renderAccPop() {
  const pop = $('#accPop'), A = state.accounts; if (!A) return;
  pop.innerHTML = `<div class="aph"><b>👤 บัญชี Claude ที่ใช้ทำงาน</b><button class="icon" id="apClose">✕</button></div>
    ${A.duplicates ? '<div class="apdup">⚠️ มีช่องที่ล็อกอินเป็น<b>บัญชีเดียวกัน</b> — สลับไปก็ใช้โควตาก้อนเดียวกัน และสลับอัตโนมัติตอนติดลิมิตจะไม่ช่วย ให้กด 🔑 ล็อกอินช่องนั้นด้วยอีกบัญชีหนึ่ง</div>' : ''}
    <div class="apl">${A.list.map((a) => `<div class="api ${a.active ? 'on' : ''} ${a.sameAs && a.sameAs.length ? 'dup' : ''}">
      <div class="apr"><span class="dot">${a.active ? '●' : '○'}</span><div class="apt"><b>${esc(a.name)}</b><small>${a.email ? esc(a.email) : 'ยังไม่รู้อีเมล'}${a.plan ? ' · ' + esc(a.plan) : ''}</small></div>
        ${!a.active ? `<button data-use="${a.id}" ${a.loggedIn ? '' : 'disabled'}>ใช้บัญชีนี้</button>` : '<span class="pill done">ใช้อยู่</span>'}</div>
      ${a.sameAs && a.sameAs.length ? `<div class="dupnote">⚠️ บัญชีเดียวกับ <b>${esc(a.sameAs.join(', '))}</b></div>` : ''}
      <div class="aps">${a.limit ? `<span class="st lim">⛔ ติดลิมิต</span><small>${esc(short(a.limit.msg, 70))}</small><button data-clr="${a.id}" title="ถ้าลิมิตรีเซ็ตแล้ว">ล้างสถานะ</button>` : a.loggedIn ? '<span class="st ok">✅ พร้อมใช้</span>' : '<span class="st warn">⚠️ ยังไม่ล็อกอิน</span>'}
        <span style="flex:1"></span><button data-login="${a.id}" title="เปิด Terminal ของบัญชีนี้เพื่อล็อกอิน/เปลี่ยนบัญชี">🔑 ล็อกอิน</button><button data-ren="${a.id}" title="เปลี่ยนชื่อ">✏️</button>${a.id !== 'default' ? `<button data-del="${a.id}" title="เอาออกจากรายการ">🗑️</button>` : ''}</div>
    </div>`).join('')}</div>
    <div class="apf"><button id="apAdd" class="primary">＋ เพิ่มบัญชี</button>
      <label><input type="checkbox" id="apAuto" ${A.autoSwitch ? 'checked' : ''}> สลับอัตโนมัติเมื่อติดลิมิต</label></div>
    <p class="muted apn">งานใหม่ · ตอบแชท · ทำต่อใน Terminal จะใช้บัญชีที่เลือก (●) — แชทที่เริ่มในบัญชีอื่นทำต่อได้ ระบบคัดลอกประวัติแชทให้เอง</p>`;
  $('#apClose').onclick = () => pop.classList.add('hidden');
  pop.querySelectorAll('[data-use]').forEach((b) => b.onclick = async () => { if (await accAct('active', { id: b.dataset.use })) toast(`สลับไปใช้ ${accActiveObj().name} แล้ว 👤`); });
  pop.querySelectorAll('[data-clr]').forEach((b) => b.onclick = () => accAct('clearlimit', { id: b.dataset.clr }));
  pop.querySelectorAll('[data-login]').forEach((b) => b.onclick = async () => { if (await accAct('login', { id: b.dataset.login })) toast('เปิด Terminal แล้ว — ล็อกอินในหน้าต่างนั้น (ถ้าไม่ขึ้นหน้าล็อกอิน พิมพ์ /login)'); });
  pop.querySelectorAll('[data-ren]').forEach((b) => b.onclick = () => { const a = A.list.find((x) => x.id === b.dataset.ren); const n = prompt('ชื่อบัญชี', a.name); if (n) accAct('rename', { id: a.id, name: n }); });
  pop.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => { const a = A.list.find((x) => x.id === b.dataset.del); if (confirm(`เอาบัญชี "${a.name}" ออกจากรายการ?\n(ข้อมูลล็อกอินในเครื่องยังอยู่ เพิ่มกลับได้ภายหลัง)`)) accAct('remove', { id: a.id }); });
  $('#apAdd').onclick = async () => {
    const n = prompt('ตั้งชื่อบัญชีใหม่ (เช่น บัญชีสำรอง, บัญชีงาน)', `บัญชี ${A.list.length + 1}`);
    if (n === null) return;
    if (await accAct('add', { name: n })) toast('เปิด Terminal แล้ว — ล็อกอินบัญชีใหม่ในหน้าต่างนั้น เสร็จแล้วกลับมากด "ใช้บัญชีนี้"');
  };
  $('#apAuto').onchange = (e) => accAct('auto', { on: e.target.checked });
}
$('#btnAcc').onclick = () => { const p = $('#accPop'); p.classList.toggle('hidden'); if (!p.classList.contains('hidden')) loadAccounts().then(renderAccPop); };
document.addEventListener('click', (e) => { if (!e.target.closest('#accPop,#btnAcc')) $('#accPop').classList.add('hidden'); });
setInterval(() => { if (!$('#accPop').classList.contains('hidden')) loadAccounts(); }, 5000); // อัปเดตสถานะล็อกอินขณะเปิดเมนู
async function retryOnOtherAccount(t) {
  await loadAccounts();
  const A = state.accounts;
  const cur = A && A.list.find((a) => a.id === (t.account || 'default'));
  const next = A && A.list.find((a) => a.id !== (t.account || 'default') && a.loggedIn && !a.limit && !(cur && (cur.sameAs || []).includes(a.name)));
  if (!next) { $('#accPop').classList.remove('hidden'); renderAccPop(); return toast('ยังไม่มีบัญชีอื่นที่พร้อมใช้ — กด ＋ เพิ่มบัญชี แล้วล็อกอินก่อน'); }
  if (!(await accAct('active', { id: next.id }))) return;
  toast(`สลับไปใช้ ${next.name} แล้ว กำลังสั่งซ้ำ… 🔁`);
  if (t.parent && t.sessionId) { // ข้อความคุยต่อในเธรด → ส่งซ้ำในเธรดเดิม
    try { const nt = await api(`/api/tasks/${t.id}/continue`, { body: { text: t.prompt, mode: t.mode } }); upsertTask(nt); state.liveId = nt.id; renderTaskList(); expandTask(rootOf(nt)); render(); }
    catch (e) { toast('สั่งซ้ำไม่ได้: ' + e.message); }
  } else if (t.replyTo) {
    try { const nt = await api(`/api/chats/${t.replyTo}/reply`, { body: { text: t.prompt, mode: t.mode } }); upsertTask(nt); state.liveId = nt.id; setTab('task'); render(); }
    catch (e) { toast('สั่งซ้ำไม่ได้: ' + e.message); }
  } else { await sendTask(t.room, t.prompt, t.mode); setTab('task'); }
}

// ---------- ชื่อออฟฟิศ ----------
// โลโก้ (เดิม HOMEFITTOOLS): *คำ* = ไฮไลต์สีส้ม เช่น HOME*FIT*TOOLS
const DEFAULT_BRAND = 'HOME*FIT*TOOLS';
const brandText = () => (state.office && state.office.brand) || DEFAULT_BRAND;
const brandHTML = (b, tag = 'em') => esc(b).replace(/\*([^*]+)\*/g, `<${tag}>$1</${tag}>`);
const brandPlain = (b) => b.replace(/\*/g, '');
function applyOfficeName() {
  const n = (state.office && state.office.name) || 'Office Agent';
  $('#officeName').textContent = n; document.title = n;
  const logo = document.querySelector('.hftlogo');
  if (logo) { logo.innerHTML = brandHTML(brandText()); logo.title = 'คลิกเพื่อแก้โลโก้'; }
}
async function saveOffice(patch, msg) {
  try { state.office = await api('/api/office', { body: patch }); applyOfficeName(); render(); renderOfficeBox(true); toast(msg()); }
  catch (e) { toast('บันทึกไม่ได้: ' + e.message); }
}
const renameOffice = (name) => saveOffice({ name }, () => `ตั้งชื่อออฟฟิศเป็น “${state.office.name || 'Office Agent'}” แล้ว 🏠`);
const rebrand = (brand) => saveOffice({ brand }, () => `เปลี่ยนโลโก้เป็น “${brandPlain(brandText())}” แล้ว ✨`);
$('#officeName').onclick = () => { const n = prompt('ตั้งชื่อออฟฟิศ (เว้นว่าง = Office Agent)', (state.office && state.office.name) || ''); if (n !== null) renameOffice(n); };
document.querySelector('.hftlogo').onclick = () => { const n = prompt('แก้โลโก้ (ใส่ *คำ* เพื่อให้คำนั้นเป็นสีส้ม เช่น HOME*FIT*TOOLS · เว้นว่าง = ค่าเดิม)', (state.office && state.office.brand) || DEFAULT_BRAND); if (n !== null) rebrand(n); };
function renderOfficeBox(force) {
  const box = $('#officeBox'); if (!box) return;
  if (box.dataset.ready && !force) {
    const a = $('#offName'), b = $('#offBrand');
    if (document.activeElement !== a) a.value = (state.office && state.office.name) || '';
    if (document.activeElement !== b) b.value = (state.office && state.office.brand) || '';
    return;
  }
  box.dataset.ready = 1;
  box.innerHTML = `<div class="offRow"><label>🏠 ชื่อออฟฟิศ</label><input id="offName" maxlength="40" placeholder="Office Agent" value="${esc((state.office && state.office.name) || '')}"><button id="offSave">บันทึก</button></div>
    <div class="offRow"><label>✨ โลโก้</label><input id="offBrand" maxlength="30" placeholder="${DEFAULT_BRAND}" value="${esc((state.office && state.office.brand) || '')}"><button id="offBrandSave">บันทึก</button></div>
    <p class="muted offHint">โลโก้: ใส่ *คำ* ให้เป็นสีส้ม เช่น HOME*FIT*TOOLS · เว้นว่าง = ใช้ค่าเดิม · ถ้ายังไม่ตั้งชื่อออฟฟิศ ป้ายไม้บนผนังจะแสดงโลโก้นี้</p>`;
  $('#offSave').onclick = () => renameOffice($('#offName').value);
  $('#offName').onkeydown = (e) => { if (e.key === 'Enter') renameOffice($('#offName').value); };
  $('#offBrandSave').onclick = () => rebrand($('#offBrand').value);
  $('#offBrand').onkeydown = (e) => { if (e.key === 'Enter') rebrand($('#offBrand').value); };
}

// ---------- สีตัวละคร ----------
async function saveCharStyle(idx, style) {
  try {
    state.office = await api('/api/charstyle', { body: { idx, style } });
    window.CHAR_STYLE = state.office.charStyle || {};
    state._roomSig = null; await loadRooms(); renderSettings();
  } catch (e) { toast('บันทึกสีไม่ได้: ' + e.message); }
}
// 🐱 บ้านออฟฟิศแมว: เลือกธีมห้อง + แมวประจำห้อง (ใช้ทั้งฉากบ้านแมว และตอนเลือกตัวละครแบบ "แมว" ในฉากอื่น)
function catHouseBox(r) {
  const CH = window.CATHOUSE; if (!CH) return '';
  const info = CH.roomInfo(r.id), th = CH.THEME_TH;
  const cats = CH.CAT_ORDER.map((c) => { const u = CH.thumb(c); return `<button class="chCat ${info.cat === c ? 'on' : ''}" data-cat="${c}" title="${esc(CH.nameOf(c))}">${u ? `<img src="${u}" alt="">` : '🐱'}<span>${esc(CH.nameOf(c))}</span></button>`; }).join('');
  const PZ = CH.plaza && CH.plaza(), MK = CH.market && CH.market();
  const thL = PZ ? CH.STALL_TH : th;
  return `<div class="chBox"><h4>${PZ ? '🏰 ร้านแผนกในลานเมืองหลวง' : MK ? '🏜️ โต๊ะแผนกในหอการค้า' : '🐱 บ้านออฟฟิศแมว'} · ห้อง ${esc(r.name)}</h4>
    <label class="chRow"><span>${PZ ? 'รูปแบบร้าน' : MK ? 'ธีมโต๊ะ' : 'ธีมห้อง'}</span><select id="chTheme"><option value="">🔮 ให้ระบบเลือกจากชื่อห้อง (${esc(thL[info.theme] || '')})</option>${Object.entries(thL).map(([k, l]) => `<option value="${k}" ${info.chosen.theme === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
    <div class="chRow"><span>${CH.heroMode() ? 'นักผจญภัยประจำห้อง' : 'แมวประจำห้อง'}</span>${info.chosen.cat ? '<button id="chCatAuto" class="mini">↺ ให้ระบบเลือก</button>' : '<small class="muted">ระบบเลือกให้อยู่ — คลิกเลือกเองได้</small>'}</div>
    <div class="chCats">${cats}</div>
    <div class="chRow"><span>${PZ ? 'ชื่อบนป้ายตึกกิลด์' : MK ? 'ชื่อบนป้ายหอการค้า' : 'ชื่อบนหลังคา'}</span><button id="chRoof" class="mini">✏️ แก้ชื่อ</button></div></div>`;
}
function wireCatHouseBox(r) {
  const CH = window.CATHOUSE; if (!CH) return;
  const done = () => { state._roomSig = null; loadRooms().then(renderSettings); };
  const t = $('#chTheme'); if (t) t.onchange = () => CH.save({ room: r.id, theme: t.value }, CH.plaza && CH.plaza() ? '🎪 เปลี่ยนรูปแบบร้านแล้ว' : '🎨 เปลี่ยนธีมห้องแล้ว').then(done);
  document.querySelectorAll('#colorBox [data-cat]').forEach((b) => b.onclick = () => CH.save({ room: r.id, cat: b.dataset.cat }, `🐱 ให้ ${CH.nameOf(b.dataset.cat)} ประจำห้อง ${r.name} แล้ว`).then(done));
  const a = $('#chCatAuto'); if (a) a.onclick = () => CH.save({ room: r.id, cat: '' }, '🐱 ให้ระบบเลือกแมวให้แล้ว').then(done);
  const rf = $('#chRoof'); if (rf) rf.onclick = () => CH.renameRoof();
  if (CH.CAT_ORDER.some((c) => !CH.thumb(c))) CH.loadAll().then(() => { if (!$('#settings').classList.contains('hidden') && state.setRoom === r.id && !document.querySelector('#colorBox .chCat img')) renderColorBox(r); });
}
function renderColorBox(r) {
  const box = $('#colorBox'); if (!box || !r) return;
  if (PIXC.STYLE === 'cat' || PIXC.STYLE === 'hero' || (typeof SCENE !== 'undefined' && (SCENE === 'cathouse' || SCENE === 'market' || SCENE === 'plaza'))) {
    box.innerHTML = catHouseBox(r) + (PIXC.STYLE === 'cat' || PIXC.STYLE === 'hero' ? '' : '<div id="colorBoxPix"></div>');
    wireCatHouseBox(r);
    if (PIXC.STYLE === 'cat' || PIXC.STYLE === 'hero') return; // แมว/คนวาดมือ — ไม่มีให้ปรับสี
  }
  const tgt = $('#colorBoxPix') || box;
  const i = r.agent.idx, d = PIXC.defaultsOf(i), cs = (window.CHAR_STYLE || {})[i] || {}, v = { ...d, ...cs };
  const human = PIXC.STYLE === 'human';
  const fields = human ? [['accent', 'สีประจำห้อง'], ['shirt', 'เสื้อ'], ['pants', 'กางเกง'], ['hair', 'ผม'], ['skin', 'ผิว']] : [['accent', 'สีประจำห้อง'], ['body', 'สีตัว']];
  tgt.innerHTML = `<h4>🎨 ปรับสี ${esc(r.agent.name)}</h4>
    <div class="cfields">${fields.map(([k, l]) => `<label><span>${l}</span><input type="color" data-k="${k}" value="${esc(v[k] || '#888888')}"></label>`).join('')}</div>
    ${human ? `<div class="skins"><span>โทนผิว:</span>${PIXC.SKINS.map((s) => `<button class="sw ${v.skin === s ? 'on' : ''}" data-skin="${s}" style="background:${s}" title="${s}"></button>`).join('')}</div>` : ''}
    <div class="crow"><button id="cReset" ${Object.keys(cs).length ? '' : 'disabled'}>↺ คืนค่าเดิม</button><span class="muted">สีประจำห้อง = สีพรม เก้าอี้ และป้ายชื่อ</span></div>`;
  tgt.querySelectorAll('input[type=color]').forEach((inp) => inp.onchange = () => saveCharStyle(i, { ...cs, [inp.dataset.k]: inp.value }));
  tgt.querySelectorAll('[data-skin]').forEach((b) => b.onclick = () => saveCharStyle(i, { ...cs, skin: b.dataset.skin }));
  $('#cReset').onclick = () => saveCharStyle(i, null);
}

// ---------- ฟิลเตอร์: กำลังทำงาน / รอคุณตอบ ----------
state.filter = null;
const matchFilter = (r) => roomStatus(r.id).s === state.filter;
function setFilter(f) { state.filter = state.filter === f ? null : f; applyFilter(); }
function applyFilter() {
  const el = $('#office');
  el.classList.toggle('f-working', state.filter === 'working');
  el.classList.toggle('f-waiting', state.filter === 'waiting');
  $('#stage').classList.toggle('filtering', !!state.filter);
  $('#chipWorking').classList.toggle('on', state.filter === 'working');
  $('#chipWaiting').classList.toggle('on', state.filter === 'waiting');
  renderFilterPop();
}
function renderFilterPop() {
  const pop = $('#filterPop');
  if (!state.filter) { pop.classList.add('hidden'); return; }
  const list = state.rooms.filter(matchFilter);
  const info = (r) => {
    if (state.filter === 'working') { const st = roomStatus(r.id); if (st.chat) return '💬 ' + (st.chat.title || 'แชท'); const t = state.tasks.find((x) => x.room === r.id && x.status === 'running'); return t ? '🚀 ' + t.prompt : ''; }
    const c = state.chats.filter((x) => x.room === r.id && x.state === 'waiting'); return c.length ? '💬 ' + (c[0].title || 'แชท') + (c.length > 1 ? ` (+${c.length - 1})` : '') : '';
  };
  pop.classList.remove('hidden');
  pop.innerHTML = `<div class="fph"><b>${state.filter === 'working' ? '⌨️ กำลังทำงาน' : '🙋 รอคุณตอบ'} · ${list.length} ห้อง</b><button class="icon" id="fpClose" title="ปิดฟิลเตอร์">✕</button></div>
    <div class="fpl">${list.length ? list.map((r) => `<div class="fpi" data-id="${esc(r.id)}">${miniAvatar(r.agent, 34)}<div class="fpt"><b>${esc(r.agent.name)}</b><small>${esc(r.name)}</small><small class="muted">${esc(short(info(r), 44))}</small></div></div>`).join('') : `<p class="muted">${state.filter === 'working' ? 'ตอนนี้ไม่มีใครทำงานอยู่ ☕' : 'ไม่มีแชทรอคุณตอบ 🎉'}</p>`}</div>`;
  $('#fpClose').onclick = () => setFilter(state.filter);
  pop.querySelectorAll('.fpi').forEach((el) => el.onclick = () => {
    const id = el.dataset.id, st = roomStatus(id);
    openRoom(id, state.filter === 'waiting' || st.chat ? 'chats' : 'task');
    setTimeout(() => focusZone(id), 30);
  });
}
$('#chipWorking').onclick = () => setFilter('working');
$('#chipWaiting').onclick = () => setFilter('waiting');

// ---------- จัดการห้อง: ซ่อน / ย้ายโฟลเดอร์ไปถังขยะ / แสดงกลับ ----------
async function hideRoom(id) {
  const r = roomById(id); if (!r || r.isRoot) return;
  if (!confirm(r.linked
    ? `เอาห้อง "${r.name}" ออกจากออฟฟิศ?\n\nโฟลเดอร์จริง (${r.folder}) ไม่ถูกลบ — เพิ่มกลับได้ด้วย "+ เพิ่มแผนกใหม่" > เลือกโฟลเดอร์`
    : `ซ่อนห้อง "${r.name}" ออกจากออฟฟิศ?\n\nโฟลเดอร์จริงบนเครื่องไม่ถูกลบ — แสดงกลับได้ที่ ⚙️ ตั้งค่า > จัดการห้อง`)) return;
  try {
    await api('/api/rooms/hide', { body: { room: id, hidden: true } });
    if (state.sel === id) closePanel();
    state._roomSig = null; await loadRooms(); renderSettings(); loadHiddenRooms();
    toast(`ซ่อนห้อง ${r.name} แล้ว 🙈`);
  } catch (e) { toast('ซ่อนไม่ได้: ' + e.message); }
}
async function trashRoom(id) {
  const r = roomById(id); if (!r) return;
  const name = prompt(`⚠️ ย้ายโฟลเดอร์ "${r.folder}" ไปถังขยะ (Recycle Bin)\n${r.files} ไฟล์ · ${fmtSize(r.size)}\n\nกู้คืนได้จาก Recycle Bin ของ Windows\nพิมพ์ชื่อโฟลเดอร์ให้ตรงเพื่อยืนยัน:`);
  if (name === null) return;
  if (name.trim() !== r.folder) return toast('ชื่อไม่ตรง ยกเลิกการลบ');
  try {
    toast('กำลังย้ายไปถังขยะ…');
    await api('/api/rooms/trash', { body: { room: id, confirm: name.trim() } });
    if (state.sel === id) closePanel();
    state.setRoom = ''; state._roomSig = null; await loadRooms(); renderSettings();
    toast(`ย้าย ${r.folder} ไปถังขยะแล้ว 🗑️`);
  } catch (e) { toast('ลบไม่ได้: ' + e.message); }
}
async function loadHiddenRooms() {
  const box = $('#roomMgr'); if (!box || $('#settings').classList.contains('hidden')) return;
  const r = roomById(state.setRoom);
  let hidden = [];
  try { hidden = await api('/api/rooms/hidden'); } catch {}
  const canTrash = r && !r.isRoot && !r.virtual && !r.linked;
  box.innerHTML = `<h4>🧹 จัดการห้อง</h4>
    ${r && !r.isRoot ? `<div class="rmRow"><span>ห้อง <b>${esc(r.name)}</b></span><span style="flex:1"></span>
      <button data-rm="hide">🙈 ซ่อนจากออฟฟิศ</button>${canTrash ? '<button data-rm="trash" class="danger">🗑️ ย้ายโฟลเดอร์ไปถังขยะ</button>' : ''}</div>
      <p class="muted">ซ่อน = เอาออกจากออฟฟิศเฉยๆ ไฟล์ไม่หาย · ถังขยะ = ย้ายโฟลเดอร์จริงไป Recycle Bin (กู้คืนได้)</p>` : '<p class="muted">เลือกห้องทางซ้ายเพื่อซ่อนหรือลบ (ห้องหลักซ่อนไม่ได้)</p>'}
    <div class="rmHidden"><b>ห้องที่ซ่อนไว้ (${hidden.length})</b>${hidden.length ? hidden.map((h) => `<div class="rmItem"><span>${esc(h.name)}${h.exists ? '' : ' <small class="muted">(ไม่พบโฟลเดอร์แล้ว)</small>'}</span><button data-show="${esc(h.id)}">↩ แสดงกลับ</button></div>`).join('') : '<p class="muted">— ยังไม่มี —</p>'}</div>`;
  const hb = box.querySelector('[data-rm=hide]'); if (hb) hb.onclick = () => hideRoom(r.id);
  const tb = box.querySelector('[data-rm=trash]'); if (tb) tb.onclick = () => trashRoom(r.id);
  box.querySelectorAll('[data-show]').forEach((b) => b.onclick = async () => {
    try { await api('/api/rooms/hide', { body: { room: b.dataset.show, hidden: false } }); state._roomSig = null; await loadRooms(); renderSettings(); toast('แสดงห้องกลับแล้ว 👋'); }
    catch (e) { toast('ทำไม่ได้: ' + e.message); }
  });
}
$('#btnHideRoom').onclick = () => hideRoom(state.sel);

// chats (แชท Claude Code ในโฟลเดอร์นี้)
const chatTH = (s) => ({ working: '⌨️ กำลังทำ', waiting: '🙋 รอคุณตอบ', idle: '💤 พักอยู่' }[s] || s);
function renderChatList() {
  const list = state.chats.filter((c) => c.room === state.sel);
  const open = [...document.querySelectorAll('#chatList .more')].filter((m) => m.innerHTML).map((m) => m.parentElement.dataset.id);
  const drafts = [...document.querySelectorAll('#chatList .replyBox:not(.hidden)')].map((b) => [b.dataset.box, b.querySelector('textarea').value, b.querySelector('select').value, document.activeElement === b.querySelector('textarea')]);
  $('#chatList').innerHTML = list.length ? list.map((c) => `<li class="chat" data-id="${c.id}">
    <div class="top"><span class="pill ${c.state}">${chatTH(c.state)}</span><span class="pr" title="${esc(c.title)}"><b>${esc(c.title || '(ไม่มีชื่อ)')}</b></span><span>▾</span></div>
    <div class="sub">${fmtTime(c.mtime)}${c.cwd ? ' · ' + esc(c.cwd.split(/[\\/]/).slice(-2).join('/')) : ''}${c.state === 'working' && c.lastTool ? ' · 🔧 ' + esc(c.lastTool) : ''}</div>
    ${c.lastPrompt ? `<div class="q"><b>คุณ:</b> ${esc(c.lastPrompt)}</div>` : ''}
    ${c.lastText ? `<div class="a"><b>น้อง:</b> ${esc(c.lastText)}</div>` : ''}
    <div class="chatActs">${c.appLink ? `<a class="btnlink" href="${esc(c.appLink)}" title="เปิดแชทนี้ในแอป Claude">🔗 เปิดในแอป Claude</a>` : `<span class="muted" title="ยังหาแชทนี้ในแอปไม่เจอ (อาจเป็นแชทเก่าหรือเปิดจาก terminal)">🔗 —</span>`}<button data-reply="${c.id}">↩️ ตอบจากที่นี่</button></div>
    <div class="chatActs switchActs"><span class="muted">🔄 สลับบัญชีแล้ว:</span><button data-cont="${c.id}" title="เปิดหน้าต่าง Terminal แล้วคุยแชทเดิมต่อ ด้วยบัญชีที่ล็อกอิน claude อยู่ตอนนี้">▶ ทำต่อใน Terminal</button><button data-hand="${c.id}" title="สรุปบริบทแชทนี้เป็น Markdown แล้วคัดลอก ไปวางในแชทใหม่ของบัญชีไหนก็ได้">📋 สรุปส่งต่อ</button></div>
    ${state.handoff && state.handoff.id === c.id ? `<div class="handoff"><div class="hhead"><b>📋 สรุปส่งต่อ (คัดลอกแล้ว — ไปวางในแชทใหม่ได้เลย)</b><span style="flex:1"></span><button data-hcopy="${c.id}">คัดลอกอีกครั้ง</button><button data-htask="${c.id}">🚀 ใช้สั่งงานในออฟฟิศ</button><button class="icon" data-hclose="1">✕</button></div><div class="mdx">${mdToHtml(state.handoff.markdown)}</div></div>` : ''}
    <div class="replyBox hidden" data-box="${c.id}">
      <textarea rows="3" data-attkey="chat:${c.id}" data-att="chat:${c.id}" placeholder="พิมพ์คำตอบ/คำสั่งต่อ — น้องจะจำบริบทแชทนี้แล้วทำต่อให้ (ลากไฟล์มาวางได้)"></textarea>
      <div class="row"><select><option value="read">👀 อ่าน/วิเคราะห์อย่างเดียว</option><option value="edit">✏️ ให้สร้าง/แก้ไฟล์ได้</option><option value="full">🔓 สิทธิ์เต็ม (รันคำสั่ง/ติดตั้งได้)</option></select><span style="flex:1"></span>${c.appLink ? `<button data-sendapp="${c.id}" title="คัดลอกข้อความแล้วเปิดแชทนี้ในแอป Claude — กด Ctrl+V แล้ว Enter ข้อความจะไปอยู่ในแชทเดิมในแอป">💬 ส่งในแอป Claude</button>` : ''}<button class="primary" data-send="${c.id}" title="ให้น้องทำต่อที่นี่ (แยกเป็นงานใหม่ ผลอยู่ใน Office Agent)">ส่ง ➤</button></div>
      <p class="muted note">จะแยกทำเป็นงานใหม่ที่จำบริบทแชทเดิมทั้งหมด (แชทเดิมในแอปไม่ถูกแก้) ผลดูได้ในแท็บ 🚀 สั่งงาน / ✅ เช็คงาน — งานที่ต้องใช้เบราว์เซอร์ควรตอบในแอปแทน</p>
    </div>
    <div class="more"></div></li>`).join('') : '<li class="empty" style="border:0">ยังไม่มีแชทในโฟลเดอร์นี้ (14 วันล่าสุด)</li>';
  $('#chatList').querySelectorAll('.top').forEach((el) => el.onclick = () => expandChat(el.parentElement.dataset.id, true));
  $('#chatList').querySelectorAll('[data-reply]').forEach((b) => b.onclick = () => { const box = $(`#chatList [data-box="${b.dataset.reply}"]`); box.classList.toggle('hidden'); if (!box.classList.contains('hidden')) box.querySelector('textarea').focus(); });
  $('#chatList').querySelectorAll('[data-send]').forEach((b) => b.onclick = () => replyToChat(b.dataset.send));
  $('#chatList').querySelectorAll('[data-sendapp]').forEach((b) => b.onclick = () => { const box = $(`#chatList [data-box="${b.dataset.sendapp}"]`); sendInClaudeApp(b.dataset.sendapp, box.querySelector('textarea')); });
  $('#chatList').querySelectorAll('[data-cont]').forEach((b) => b.onclick = async () => {
    try { await api(`/api/chats/${b.dataset.cont}/continue`, { body: {} }); toast('เปิด Terminal แล้ว — แชทเดิมกำลังโหลด (ถ้ายังไม่ล็อกอิน พิมพ์ /login ในหน้าต่างนั้น)'); }
    catch (e) { toast('เปิดไม่ได้: ' + e.message); }
  });
  $('#chatList').querySelectorAll('[data-hand]').forEach((b) => b.onclick = async () => {
    try {
      const h = await api(`/api/chats/${b.dataset.hand}/handoff`);
      state.handoff = h;
      await copyText(h.markdown);
      renderChatList();
      toast('คัดลอกสรุปแล้ว 📋 ไปวางในแชทใหม่ได้เลย');
    } catch (e) { toast('สรุปไม่ได้: ' + e.message); }
  });
  $('#chatList').querySelectorAll('[data-hcopy]').forEach((b) => b.onclick = async () => { await copyText(state.handoff.markdown); toast('คัดลอกแล้ว 📋'); });
  $('#chatList').querySelectorAll('[data-htask]').forEach((b) => b.onclick = () => { setTab('task'); $('#tPrompt').value = state.handoff.markdown; $('#tPrompt').focus(); });
  $('#chatList').querySelectorAll('[data-hclose]').forEach((b) => b.onclick = () => { state.handoff = null; renderChatList(); });
  open.forEach((id) => expandChat(id));
  for (const [id, text, mode, focus] of drafts) { const b = $(`#chatList [data-box="${id}"]`); if (!b) continue; b.classList.remove('hidden'); b.querySelector('textarea').value = text; b.querySelector('select').value = mode; if (focus) b.querySelector('textarea').focus(); }
}
// ตอบในแชทเดิมของแอป Claude: แอปไม่ให้โปรแกรมอื่นใส่ข้อความเข้าแชทได้ → คัดลอกข้อความ (รวมไฟล์แนบ) แล้วเปิดแชทนั้นในแอป ให้กด Ctrl+V + Enter
async function sendInClaudeApp(chatId, ta) {
  const c = state.chats.find((x) => x.id === chatId);
  if (!c || !c.appLink) return toast('หาแชทนี้ในแอป Claude ไม่เจอ (แชทเก่าหรือเปิดจาก Terminal)');
  const text = Attach.take('chat:' + chatId, ta ? ta.value : '');
  if (text == null) return;
  if (!text.trim()) return toast('พิมพ์ข้อความก่อนนะ');
  await copyText(text);
  if (ta) { ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true })); }
  location.href = c.appLink; // เปิดแชทนี้ในแอป Claude
  toast('คัดลอกข้อความแล้ว 📋 ในแอป Claude กด Ctrl+V แล้ว Enter ได้เลย', 6000);
}
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; }
  catch { const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch {} ta.remove(); return false; }
}
async function replyToChat(id) {
  const box = $(`#chatList [data-box="${id}"]`);
  const text = Attach.take('chat:' + id, box.querySelector('textarea').value);
  if (text == null) return;
  if (!text.trim()) return toast('พิมพ์ข้อความก่อนนะ');
  try {
    const t = await api(`/api/chats/${id}/reply`, { body: { text, mode: box.querySelector('select').value } });
    upsertTask(t); state.liveId = t.id;
    box.querySelector('textarea').value = ''; box.classList.add('hidden');
    toast('ส่งคำตอบแล้ว น้องกำลังทำต่อ 🚀');
    setTab('task'); render();
  } catch (e) { toast('ส่งไม่ได้: ' + e.message); }
}
async function expandChat(id, toggle) {
  if (state.tab !== 'chats') setTab('chats');
  const li = $(`#chatList li[data-id="${id}"]`); if (!li) return;
  const more = li.querySelector('.more');
  if (toggle && more.innerHTML) { more.innerHTML = ''; return; }
  try {
    const d = await api('/api/chats/' + id);
    more.innerHTML = `<div class="convo">${d.items.map((m) => `<div class="m ${m.k}">${m.k === 'tool' ? '🔧 ' : ''}${m.k === 'text' ? `<div class="mdx">${mdToHtml(m.v)}</div>` : esc(m.v)}</div>`).join('') || '<div class="muted">ไม่มีข้อความ</div>'}</div>
      <div class="acts" style="display:flex;gap:6px;margin-top:8px"><button data-a="full" class="primary">⛶ เปิดแชทเต็มจอ</button><button data-a="task">🚀 สั่งงานใหม่ในห้องนี้ต่อจากแชทนี้</button></div>`;
    const cv = more.querySelector('.convo'); cv.scrollTop = cv.scrollHeight;
    more.querySelector('[data-a=full]').onclick = () => openChatView('chat', id);
    more.querySelector('[data-a=task]').onclick = () => {
      const c = state.chats.find((x) => x.id === id);
      setTab('task');
      $('#tPrompt').value = `อ้างอิงงานจากแชท "${c ? c.title : ''}" ซึ่งล่าสุดสรุปไว้ว่า:\n${c ? c.lastText.slice(0, 1200) : ''}\n\nงานต่อไป: `;
      $('#tPrompt').focus();
    };
  } catch (e) { more.innerHTML = `<div class="muted">โหลดไม่ได้: ${esc(e.message)}</div>`; }
}
document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => setTab(b.dataset.tab));
function setTab(tab) {
  state.tab = tab;
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  document.querySelectorAll('.tab').forEach((s) => s.classList.toggle('on', s.id === 'tab-' + tab));
  if (tab === 'check') renderTaskList();
  if (tab === 'chats') renderChatList();
  if (tab === 'task') renderLive();
}

// files
const ICON = { pdf: '📕', docx: '📘', doc: '📘', xlsx: '📗', xls: '📗', csv: '📊', pptx: '📙', html: '🌐', htm: '🌐', md: '📝', txt: '📄', py: '🐍', js: '🟨', json: '🧾', png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', webp: '🖼️', svg: '🖼️', mp4: '🎬', mp3: '🎵', zip: '🗜️' };
const baseOf = (id) => { const r = roomById(id); return r && r.path ? r.path : id; };
async function loadFiles() {
  const room = baseOf(state.sel), p = state.path;
  const crumbs = [{ n: roomById(state.sel)?.isRoot ? '🏠 ห้องหลัก' : '📁 ' + room, p: room }];
  if (p !== room) { let acc = room; for (const part of p.slice(room ? room.length + 1 : 0).split('/')) { acc = acc ? acc + '/' + part : part; crumbs.push({ n: part, p: acc }); } }
  $('#crumbs').innerHTML = crumbs.map((c, i) => i === crumbs.length - 1 ? `<b>${esc(c.n)}</b>` : `<a data-p="${esc(c.p)}">${esc(c.n)}</a> ›`).join(' ');
  $('#crumbs').querySelectorAll('a').forEach((a) => a.onclick = () => { state.path = a.dataset.p; loadFiles(); });
  $('#fileList').innerHTML = '<li class="empty">กำลังโหลด…</li>';
  try {
    const items = await api('/api/files?path=' + encodeURIComponent(p));
    $('#fileList').innerHTML = items.length ? items.map((f) => `<li data-p="${esc(f.path)}" data-t="${f.type}" data-ext="${f.ext}">
      <span class="ic">${f.type === 'dir' ? '📂' : ICON[f.ext] || '📄'}</span>
      <span class="nm" title="${esc(f.name)}">${esc(f.name)}${Date.now() - f.mtime < 864e5 ? '<span class="new">ใหม่</span>' : ''}</span>
      <span class="meta">${f.type === 'dir' ? 'โฟลเดอร์' : fmtSize(f.size)}<br>${fmtTime(f.mtime)}</span></li>`).join('') : '<li class="empty">ห้องนี้ยังว่างอยู่ 🌱</li>';
    $('#fileList').querySelectorAll('li[data-p]').forEach((li) => li.onclick = () => {
      if (li.dataset.t === 'dir') { state.path = li.dataset.p; loadFiles(); } else preview(li.dataset.p, li.dataset.ext);
    });
  } catch (e) { $('#fileList').innerHTML = `<li class="empty">โหลดไม่ได้: ${esc(e.message)}</li>`; }
}
$('#btnRefresh').onclick = () => { loadFiles(); loadRooms(); };
$('#btnOpenFolder').onclick = () => openPath(state.path, false);
async function openPath(p, reveal) { try { await api('/api/open', { body: { path: p, reveal } }); toast(reveal ? 'เปิด Explorer แล้ว' : 'กำลังเปิด…'); } catch (e) { toast('เปิดไม่ได้: ' + e.message); } }

// preview
let curFile = null;
const fileUrl = (p) => '/f/' + p.split('/').map(encodeURIComponent).join('/');
async function preview(p, ext) {
  curFile = p;
  $('#mTitle').textContent = p;
  $('#mShorts').classList.toggle('hidden', !['mp4', 'mov', 'webm'].includes(ext));
  const body = $('#mBody');
  $('#modal').classList.remove('hidden');
  body.innerHTML = '<div class="nopreview">กำลังโหลด…</div>';
  const url = fileUrl(p);
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) body.innerHTML = `<img src="${url}">`;
  else if (ext === 'pdf') body.innerHTML = `<iframe src="${url}"></iframe>`;
  else if (['html', 'htm'].includes(ext)) body.innerHTML = `<iframe sandbox="allow-scripts allow-popups" src="${url}"></iframe>`;
  else if (['mp4', 'webm'].includes(ext)) body.innerHTML = `<video src="${url}" controls style="width:100%;max-height:100%"></video>`;
  else if (['mp3', 'wav'].includes(ext)) body.innerHTML = `<div class="nopreview"><audio src="${url}" controls></audio></div>`;
  else if (['csv', 'tsv'].includes(ext)) {
    const txt = (await (await fetch(url)).text()).replace(/^﻿/, '');
    const rows = parseCSV(txt, ext === 'tsv' ? '\t' : ',').slice(0, 500);
    body.innerHTML = `<table><thead><tr>${(rows[0] || []).map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  } else if (['md', 'markdown'].includes(ext)) {
    const txt = (await (await fetch(url)).text()).replace(/^﻿/, '').slice(0, 400000);
    const show = (raw) => {
      body.innerHTML = `<div class="mdbar"><button id="mdRaw">${raw ? '📖 ดูแบบจัดหน้า' : '🔤 ดูต้นฉบับ'}</button></div>` + (raw ? `<pre>${esc(txt)}</pre>` : `<article class="mdv">${mdToHtml(txt)}</article>`);
      $('#mdRaw').onclick = () => show(!raw);
    };
    show(false);
  } else if (['txt', 'json', 'js', 'ts', 'py', 'css', 'xml', 'log', 'yml', 'yaml', 'ini', 'bat', 'cmd', 'ps1', 'sh', 'sql'].includes(ext)) {
    const txt = await (await fetch(url)).text();
    body.innerHTML = `<pre>${esc(txt.slice(0, 400000))}</pre>`;
  } else body.innerHTML = `<div class="nopreview"><div>${ICON[ext] || '📄'}</div><p>ไฟล์ .${esc(ext)} ดูตัวอย่างในนี้ไม่ได้<br>กด “เปิดด้วยโปรแกรม” เพื่อเปิดในเครื่อง หรือให้น้องช่วยอ่านสรุปให้</p></div>`;
}
// Markdown → HTML แบบปลอดภัย (escape ก่อนทุกครั้ง) — หัวข้อ ตัวหนา/เอียง โค้ด ลิสต์ เช็คบ็อกซ์ ตาราง อ้างอิง ลิงก์ เส้นคั่น
function mdInline(s) {
  const codes = [];
  s = esc(s).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\[([^\]]+)\]\(([^\s)]+)\)/g, '<span class="mdlink" title="$2">$1</span>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<b>$1</b>')
    .replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,!?:;]|$)/g, '$1<i>$2</i>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}
function mdToHtml(src) {
  const L = src.replace(/\r/g, '').split('\n'), out = [];
  let i = 0;
  const isTableSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l || '');
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  while (i < L.length) {
    const l = L[i];
    if (/^\s*```/.test(l)) { const lang = l.replace(/^\s*```/, '').trim(); const buf = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) buf.push(L[i++]); i++; out.push(`<pre class="code">${lang ? `<span class="lang">${esc(lang)}</span>` : ''}${esc(buf.join('\n'))}</pre>`); continue; }
    if (/^\s*$/.test(l)) { i++; continue; }
    let m;
    if ((m = l.match(/^(#{1,6})\s+(.*)$/))) { const n = m[1].length; out.push(`<h${n}>${mdInline(m[2].replace(/\s#+$/, ''))}</h${n}>`); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (l.includes('|') && isTableSep(L[i + 1])) {
      const head = cells(l), align = cells(L[i + 1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-+:$/.test(c) ? 'right' : ''));
      i += 2; const rows = [];
      while (i < L.length && L[i].includes('|') && L[i].trim()) rows.push(cells(L[i++]));
      const td = (c, k, tag) => `<${tag}${align[k] ? ` style="text-align:${align[k]}"` : ''}>${mdInline(c)}</${tag}>`;
      out.push(`<div class="tw"><table><thead><tr>${head.map((c, k) => td(c, k, 'th')).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, k) => td(c, k, 'td')).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^\s*>/.test(l)) { const buf = []; while (i < L.length && /^\s*>/.test(L[i])) buf.push(L[i++].replace(/^\s*>\s?/, '')); out.push(`<blockquote>${mdToHtml(buf.join('\n'))}</blockquote>`); continue; }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      // ลิสต์ (ซ้อนตามการย่อหน้า)
      const stack = [];
      while (i < L.length && (m = L[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/))) {
        const ind = m[1].replace(/\t/g, '  ').length, tag = /\d/.test(m[2]) ? 'ol' : 'ul';
        while (stack.length && ind < stack[stack.length - 1].ind) out.push(`</li></${stack.pop().tag}>`);
        if (!stack.length || ind > stack[stack.length - 1].ind) { out.push(`<${tag}>`); stack.push({ ind, tag }); }
        else out.push('</li>');
        let t = m[3], cls = '';
        const cb = t.match(/^\[( |x|X)\]\s+(.*)$/);
        if (cb) { cls = ' class="task"'; t = `<span class="cb ${cb[1] === ' ' ? '' : 'on'}">${cb[1] === ' ' ? '☐' : '☑'}</span> ${mdInline(cb[2])}`; } else t = mdInline(t);
        out.push(`<li${cls}>${t}`);
        i++;
        while (i < L.length && /^\s{2,}\S/.test(L[i]) && !/^\s*([-*+]|\d+[.)])\s+/.test(L[i])) out.push(' ' + mdInline(L[i++].trim()));
      }
      while (stack.length) out.push(`</li></${stack.pop().tag}>`);
      continue;
    }
    const buf = [];
    while (i < L.length && L[i].trim() && !/^(#{1,6}\s|\s*```|\s*>|\s*([-*+]|\d+[.)])\s+)/.test(L[i]) && !(L[i].includes('|') && isTableSep(L[i + 1]))) buf.push(L[i++]);
    out.push(`<p>${buf.map(mdInline).join('<br>')}</p>`);
  }
  return out.join('\n');
}
function parseCSV(s, d) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === d) { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
$('#mClose').onclick = () => { $('#modal').classList.add('hidden'); $('#mBody').innerHTML = ''; };
$('#modal').onclick = (e) => { if (e.target.id === 'modal') $('#mClose').onclick(); };
$('#mOpen').onclick = () => openPath(curFile, false);
$('#mTab').onclick = () => window.open(fileUrl(curFile), '_blank');
$('#mReveal').onclick = () => openPath(curFile, true);
$('#mAsk').onclick = () => {
  const room = baseOf(state.sel), rel = room ? curFile.slice(room.length + 1) : curFile;
  $('#mClose').onclick();
  setTab('task');
  $('#tPrompt').value = `ช่วยอ่านไฟล์ "${rel}" แล้วสรุปประเด็นสำคัญให้หน่อย`;
  $('#tPrompt').focus();
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#modal').classList.contains('hidden')) $('#mClose').onclick(); else if (state.sel !== null) closePanel(); } });

// tasks
// ---------- AI ที่ใช้ทำงาน (Claude / Gemini / ChatGPT) ----------
state.engines = { list: [], rooms: {}, fallback: true };
state.taskEngine = {}; // ห้อง -> AI ที่เลือกไว้สำหรับงานถัดไป (ยังไม่ส่ง)
const engOf = (id) => (state.engines.list || []).find((e) => e.id === id) || { id, name: id === 'claude' ? 'Claude' : id, icon: '🟠', installed: id === 'claude' };
const roomEngine = (room) => state.engines.rooms[room ?? ''] || 'claude';
const engBadge = (id, t) => { const e = engOf(id || 'claude'); const m = t && (t.model || t.modelUsed); const u = t ? usageTxt(t) : ''; return `<span class="engb eng-${esc(e.id)}" title="ทำโดย ${esc(e.name)}${t && t.modelUsed ? ' · ' + esc(t.modelUsed) : ''}">${e.icon} ${esc(e.name)}${m ? ' · ' + esc(modelName(e.id, t.model || '') || t.modelUsed) : ''}</span>${u ? `<span class="usage" title="ค่าใช้จ่าย/โทเคนที่ใช้ในงานนี้">${u}</span>` : ''}`; };
async function loadEngines() { try { state.engines = await api('/api/engines'); } catch (e) {} renderEngineRow(); renderQbEngine(); }
// ---------- โมเดล ----------
state.models = {}; state.taskModel = {};
const roomModel = (room, eng) => ((state.engines.models || {})[room ?? ''] || {})[eng] || '';
async function modelsOf(eng) {
  if (!state.models[eng]) { state.models[eng] = 'loading'; try { state.models[eng] = await api('/api/models?engine=' + encodeURIComponent(eng)); } catch (e) { state.models[eng] = []; } renderEngineRow(); }
  return Array.isArray(state.models[eng]) ? state.models[eng] : [];
}
const modelName = (eng, id) => { const l = Array.isArray(state.models[eng]) ? state.models[eng] : []; const m = l.find((x) => x.id === id); return m ? m.name : id; };
function modelSelectHTML(eng, cur, id, firstLabel) {
  const list = Array.isArray(state.models[eng]) ? state.models[eng] : [];
  if (state.models[eng] === undefined) modelsOf(eng);
  return `<select id="${id}" title="โมเดลของ ${esc(engOf(eng).name)}"><option value="">${firstLabel || '⚙️ ค่าเริ่มต้นของ AI'}</option>${list.map((m) => `<option value="${esc(m.id)}" ${m.id === cur ? 'selected' : ''} title="${esc(m.desc || '')}">${esc(m.name)}${m.desc ? ' — ' + esc(m.desc) : ''}</option>`).join('')}${cur && !list.some((m) => m.id === cur) ? `<option value="${esc(cur)}" selected>${esc(cur)}</option>` : ''}</select>`;
}
function renderEngineRow() {
  const el = $('#tEngine'); if (!el || state.sel === null) return;
  const def = roomEngine(state.sel), cur = state.taskEngine[state.sel] || def;
  const defModel = roomModel(state.sel, cur), curModel = state.taskModel[state.sel] !== undefined && state.taskModel[state.sel]._eng === cur ? state.taskModel[state.sel].id : defModel;
  const changed = cur !== def || curModel !== defModel;
  el.innerHTML = `<span class="lbl2">🤖 ให้ AI ตัวไหนทำ:</span>${state.engines.list.map((e) => `<button type="button" data-eng="${e.id}" class="${e.id === cur ? 'on' : ''}" ${e.installed ? '' : 'disabled'} title="${e.installed ? (e.needLogin ? `ล็อกอินหมดอายุ — เปิด PowerShell แล้วพิมพ์ ${e.login} เพื่อล็อกอินใหม่` : e.limited ? 'ติดลิมิตอยู่ (พักไว้ 30 นาที)' : '') : 'ยังไม่ได้ติดตั้ง — ดูวิธีใน ⚙️ ตั้งค่า'}">${e.icon} ${esc(e.name)}${e.needLogin ? ' 🔑' : ''}${e.limited ? ' ⛔' : ''}${e.id === def ? ' <small>★</small>' : ''}</button>`).join('')}
    <span class="mdlRow"><span class="lbl2">🧠 โมเดล:</span>${modelSelectHTML(cur, curModel, 'tModel')}${state.models[cur] === 'loading' ? ' <small class="muted">กำลังโหลดรายชื่อ…</small>' : ''}</span>
    ${changed ? `<a href="#" data-setdef>📌 ใช้ ${esc(engOf(cur).name)}${curModel ? ' · ' + esc(modelName(cur, curModel)) : ''} เป็นค่าประจำห้องนี้</a>` : ''}`;
  el.querySelectorAll('[data-eng]').forEach((b) => b.onclick = () => { state.taskEngine[state.sel] = b.dataset.eng; delete state.taskModel[state.sel]; renderEngineRow(); });
  el.querySelector('#tModel').onchange = (e) => { state.taskModel[state.sel] = { _eng: cur, id: e.target.value }; renderEngineRow(); };
  const sd = el.querySelector('[data-setdef]'); if (sd) sd.onclick = async (e) => {
    e.preventDefault();
    state.engines = await api('/api/engines', { body: { room: state.sel, engine: cur, model: curModel } });
    delete state.taskEngine[state.sel]; delete state.taskModel[state.sel]; renderEngineRow();
    toast(`ห้องนี้ใช้ ${engOf(cur).name}${curModel ? ' · ' + modelName(cur, curModel) : ''} เป็นค่าเริ่มต้นแล้ว`);
  };
}
const curTaskModel = (room) => { const eng = state.taskEngine[room] || roomEngine(room); const tm = state.taskModel[room]; return tm && tm._eng === eng ? tm.id : roomModel(room, eng); };
// ค่าใช้จ่าย/โทเคนของงาน
const usageTxt = (t) => {
  if (typeof t.cost === 'number' && t.cost > 0) return `💲${t.cost < 0.01 ? t.cost.toFixed(4) : t.cost.toFixed(2)}`;
  const u = t.tokens; if (!u) return '';
  const n = u.total_tokens || ((u.input_tokens || 0) + (u.output_tokens || 0));
  return n ? `🔢 ${n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n} โทเคน` : '';
};
function renderQbEngine() {
  const s = $('#qbEngine'); if (!s) return;
  const v = s.value;
  s.innerHTML = `<option value="">🤖 ตามห้อง</option>` + state.engines.list.filter((e) => e.installed).map((e) => `<option value="${e.id}">${e.icon} ${esc(e.name)}</option>`).join('');
  s.value = [...s.options].some((o) => o.value === v) ? v : '';
  s.onchange = () => renderQbModel();
  renderQbModel();
}
// แถบสั่งงานด่วน: เลือกโมเดลของ AI ที่เลือก (หรือ AI ประจำห้องถ้าเลือก "ตามห้อง")
async function renderQbModel() {
  const m = $('#qbModel'); if (!m) return;
  const room = $('#qbRoom') ? $('#qbRoom').value : '';
  const eng = ($('#qbEngine') && $('#qbEngine').value) || roomEngine(room);
  const keep = m.dataset.eng === eng ? m.value : '';
  const list = await modelsOf(eng);
  const def = roomModel(room, eng);
  m.innerHTML = `<option value="">🧠 ${def ? 'ตามห้อง: ' + esc(modelName(eng, def)) : 'โมเดลค่าเริ่มต้น'}</option>` + list.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
  m.dataset.eng = eng;
  m.value = [...m.options].some((o) => o.value === keep) ? keep : '';
  m.title = `โมเดลของ ${engOf(eng).name}`;
}
// หน้าตั้งค่า: AI ที่ติดตั้งในเครื่อง + ส่งต่อเมื่อติดลิมิต
window.renderEngineSettings = function () {
  const box = $('#setAI'); if (!box) return;
  box.innerHTML = `<h4>🤖 AI ที่ใช้ทำงาน</h4>
    <div class="aiList">${state.engines.list.filter((e) => !e.provider).map((e) => `<div class="aiItem ${e.installed ? '' : 'missing'}"><b>${e.icon} ${esc(e.name)}</b>
      ${e.installed ? `<span class="${e.needLogin ? 'no' : 'ok'}">${e.needLogin ? '🔑 ล็อกอินหมดอายุ — ต้องล็อกอินใหม่' : '✅ พร้อมใช้'}${e.limited ? ' · ⛔ ติดลิมิต (พัก 30 นาที)' : ''}</span><small class="muted">ใช้ครั้งแรกต้องล็อกอิน: เปิด PowerShell แล้วพิมพ์ <code>${esc(e.login)}</code></small>`
        : `<span class="no">❌ ยังไม่ได้ติดตั้ง</span><small class="muted">ติดตั้ง: <code>${esc(e.install)}</code> <button type="button" data-copy="${esc(e.install)}">📋 คัดลอก</button> แล้วพิมพ์ <code>${esc(e.login)}</code> เพื่อล็อกอิน</small>`}</div>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="aiFallback" ${state.engines.fallback ? 'checked' : ''}> ติดลิมิตหรือล็อกอินหมดอายุ → ส่งงานต่อให้ AI ตัวอื่นอัตโนมัติ (Claude → Gemini → ChatGPT)</label>
    <div class="row"><button type="button" id="aiRefresh">↻ ตรวจหาใหม่</button><small class="muted">ห้องแต่ละห้องเลือก AI ประจำได้ในแท็บ 🚀 สั่งงาน</small></div>
    <div id="setProviders"></div>`;
  if (window.renderProviderSettings) renderProviderSettings();
  box.querySelector('#aiFallback').onchange = async (e) => { state.engines = await api('/api/engines', { body: { fallback: e.target.checked } }); toast(e.target.checked ? 'เปิดส่งต่อเมื่อติดลิมิตแล้ว' : 'ปิดส่งต่อแล้ว'); };
  box.querySelector('#aiRefresh').onclick = async () => { state.engines = await api('/api/engines', { body: { refresh: true } }); renderEngineSettings(); renderEngineRow(); renderQbEngine(); toast('ตรวจหา AI ในเครื่องใหม่แล้ว'); };
  box.querySelectorAll('[data-copy]').forEach((b) => b.onclick = async () => { await copyText(b.dataset.copy); toast('คัดลอกแล้ว — วางใน PowerShell'); });
};
async function sendTask(room, prompt, mode, engine, model, chain) {
  if (!prompt.trim()) return toast('พิมพ์งานก่อนนะ');
  try {
    const t = await api('/api/tasks', { body: { room, prompt, mode, engine: engine || undefined, model: model || undefined, chain: chain ? { approveAll: chain === 'ask' } : undefined } });
    upsertTask(t);
    state.liveId = t.id;
    const r = roomById(room);
    toast(`ส่งงานให้ ${r ? r.agent.name : ''} แล้ว 🚀`);
    return t;
  } catch (e) { toast('ส่งงานไม่ได้: ' + e.message); }
}
$('#tSend').onclick = async () => {
  const mode = document.querySelector('input[name=mode]:checked').value;
  const text = Attach.take('task', $('#tPrompt').value);
  if (text == null) return;
  const chain = $('#tChain').value;
  const t = await sendTask(state.sel, text, mode, state.taskEngine[state.sel] || roomEngine(state.sel), curTaskModel(state.sel), chain);
  if (t && chain) toast('🔗 เปิดการส่งต่อแล้ว — ดูความคืบหน้าที่กล่อง "งานส่งต่อ" มุมซ้ายบน');
  if (t) { $('#tPrompt').value = ''; delete state.taskEngine[state.sel]; delete state.taskModel[state.sel]; renderEngineRow(); renderLive(); }
};
$('#tPrompt').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#tSend').onclick(); });
$('#quickbar').onsubmit = async (e) => {
  e.preventDefault();
  const room = $('#qbRoom').value;
  const text = Attach.take('qb', $('#qbText').value);
  if (text == null) return;
  const qbEng = ($('#qbEngine') && $('#qbEngine').value) || '';
  const qbMdl = $('#qbModel') && $('#qbModel').value ? $('#qbModel').value : '';
  const t = await sendTask(room, text, $('#qbMode').value, qbEng || (qbMdl ? roomEngine(room) : ''), qbMdl);
  if (t) { $('#qbText').value = ''; openRoom(room, 'task'); }
};

const logCache = {};
async function renderLive() {
  const box = $('#live');
  const t = state.tasks.find((x) => x.id === state.liveId && x.room === state.sel) || state.tasks.find((x) => x.room === state.sel && (x.status === 'running' || x.status === 'queued'));
  if (!t) { box.innerHTML = ''; return; }
  state.liveId = t.id;
  if (!logCache[t.id] && t.status !== 'queued') { const full = await api('/api/tasks/' + t.id); logCache[t.id] = full.log || []; }
  const active = t.status === 'running' || t.status === 'queued';
  box.innerHTML = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span class="pill ${t.status}">${statusTH(t.status, t)}</span>${engBadge(t.engine, t)}<b style="flex:1;font-size:13px">${t.scheduleName ? '⏰ ' : ''}${t.replyTitle ? '💬 ต่อจาก “' + esc(short(t.replyTitle, 30)) + '”' : esc(t.prompt.slice(0, 60))}</b>${t.sessionId ? `<button id="liveFull" style="font-size:12px" title="เปิดแชทเต็มจอ">⛶ เต็มจอ</button>` : ''}${t.status === 'queued' && t.queuePos > 1 ? `<button id="liveFirst" style="font-size:12px" title="ย้ายไปไว้หัวคิว">⏫ ทำก่อน</button>` : ''}${active ? `<button id="liveStop" style="font-size:12px">${t.status === 'queued' ? '✕ ยกเลิก' : '⏹ หยุด'}</button>` : ''}</div>
    ${t.status === 'queued' ? `<div class="queuenote">🕒 รอคิวลำดับที่ <b>${t.queuePos || '?'}</b> — น้องจะเริ่มทำเองเมื่อมีที่ว่าง (ตอนนี้ทำพร้อมกันได้ ${state.queue ? state.queue.max : '?'} งาน · ห้องเดียวกันทำทีละงาน)</div>` : ''}
    <div class="convo live" id="liveLog"><div class="m user">${esc(t.prompt)}</div>${(logCache[t.id] || []).map(logLine).join('')}</div>
    ${!active ? `<div class="tasks"><div class="res mdx">${mdToHtml(t.result || t.error || '')}</div>${planBoxHTML(t)}</div>` : ''}
    ${isLimitTask(t) ? '<div class="acts" style="margin-top:8px"><button id="liveSwitch" class="primary">🔁 สลับบัญชีแล้วสั่งซ้ำ</button></div>' : ''}
    ${t.status !== 'running' && t.sessionId ? replyBoxHTML(t, 'live') : ''}`;
  const ls = $('#liveSwitch'); if (ls) ls.onclick = () => retryOnOtherAccount(t);
  bindReplyBox(box, t);
  const ll = $('#liveLog'); ll.scrollTop = ll.scrollHeight;
  const stop = $('#liveStop'); if (stop) stop.onclick = () => api(`/api/tasks/${t.id}/stop`, { body: {} });
  const first = $('#liveFirst'); if (first) first.onclick = () => api(`/api/queue/${t.id}/first`, { body: {} }).catch((e) => toast(e.message));
  const lf = $('#liveFull'); if (lf) lf.onclick = () => openChatView('task', rootOf(t));
}
// บรรทัดบันทึกการทำงาน แสดงเป็นบับเบิลแชท (ข้อความของน้อง = Markdown)
const logLine = (l) => (l.k === 'text'
  ? `<div class="m text"><div class="mdx">${mdToHtml(l.v)}</div></div>`
  : `<div class="m tool ${l.k}">${l.k === 'tool' ? '🔧 ' : l.k === 'err' ? '⚠ ' : l.k === 'sys' ? '• ' : ''}${esc(l.v)}</div>`);
const statusTH = (s, t) => (t && t.mode === 'plan' && s === 'done' ? ({ awaiting: '📋 รออนุมัติแผน', approved: '✅ อนุมัติแผนแล้ว', rejected: '✕ ไม่เอาแผน', revised: '🔁 ปรับแผน' }[t.planState] || '📋 แผนเสร็จ') : s === 'queued' ? `🕒 รอคิว${t && t.queuePos ? ' #' + t.queuePos : ''}` : { running: '⏳ กำลังทำ', done: '✅ เสร็จ', error: '⚠️ ไม่สำเร็จ' }[s] || s);
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/^#+ (.*)$/gm, '<b>$1</b>');

// ---------- งาน = แชทหนึ่งเธรด (งานแรก + ทุกครั้งที่พิมพ์คุยต่อ) ----------
state.openConvo = state.openConvo || new Set();
state.replyDrafts = state.replyDrafts || {};
const rootOf = (t) => (t.parent && state.tasks.some((x) => x.id === t.parent) ? t.parent : t.id);
const threadOf = (rootId) => state.tasks.filter((x) => x.id === rootId || x.parent === rootId).sort((a, b) => a.createdAt - b.createdAt);
const threadLatest = (rootId) => { const th = threadOf(rootId); return th[th.length - 1] || state.tasks.find((x) => x.id === rootId); };
const accNameNow = () => { const a = accActiveObj(); return a ? a.name : 'บัญชีที่เลือก'; };
function replyBoxHTML(t, key) {
  const d = state.replyDrafts[key] || { text: '', mode: t.mode };
  return `<div class="replyBox tReply" data-rkey="${esc(key)}">
    <textarea rows="2" data-attkey="r:${esc(key)}" data-att="task:${t.id}" placeholder="พิมพ์คุยต่อในแชทนี้… เช่น เขียนชิ้นที่ 9 เลย (ลากไฟล์มาวางได้)">${esc(d.text)}</textarea>
    <div class="row"><select><option value="read" ${d.mode !== 'edit' ? 'selected' : ''}>👀 อ่าน/วิเคราะห์อย่างเดียว</option><option value="edit" ${d.mode === 'edit' ? 'selected' : ''}>✏️ ให้สร้าง/แก้ไฟล์ได้</option><option value="full" ${d.mode === 'full' ? 'selected' : ''}>🔓 สิทธิ์เต็ม (รันคำสั่ง/ติดตั้งได้)</option></select><span style="flex:1"></span><button class="primary" data-rsend="1">ส่ง ➤</button></div>
    <p class="muted note">คุยต่อในเธรดเดิม น้องจำทุกอย่างในแชทนี้ · ใช้บัญชี 👤 ${esc(accNameNow())} (สลับบัญชีแล้วก็คุยต่อได้)</p></div>`;
}
function bindReplyBox(scope, t) {
  const box = scope.querySelector('.tReply'); if (!box) return;
  const key = box.dataset.rkey, ta = box.querySelector('textarea'), sel = box.querySelector('select');
  const keep = () => { state.replyDrafts[key] = { text: ta.value, mode: sel.value }; };
  ta.oninput = keep; sel.onchange = keep;
  ta.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) box.querySelector('[data-rsend]').click(); };
  box.querySelector('[data-rsend]').onclick = async () => {
    const text = Attach.take('r:' + key, ta.value.trim()); if (text == null) return;
    if (!text) return toast('พิมพ์ข้อความก่อนนะ');
    try {
      const nt = await api(`/api/tasks/${t.id}/continue`, { body: { text, mode: sel.value } });
      upsertTask(nt); state.liveId = nt.id; delete state.replyDrafts[key];
      state.openConvo.add(rootOf(nt));
      toast('ส่งแล้ว น้องกำลังตอบ 💬');
      if (state.tab === 'check') { renderTaskList(); expandTask(rootOf(nt)); } else renderLive();
      render();
    } catch (e) { toast('ส่งไม่ได้: ' + e.message); }
  };
}
const stripPreamble = (v) => String(v).replace(/^คุณคือพนักงานประจำ[\s\S]*?งานที่ได้รับ:\s*/, '');
async function loadTaskConvo(more, t) {
  const box = more.querySelector('.tconvo'); if (!box) return;
  box.classList.remove('hidden');
  box.innerHTML = '<div class="muted" style="padding:6px">กำลังโหลดแชท…</div>';
  try {
    const d = await api(`/api/tasks/${t.id}/convo`);
    box.innerHTML = `<div class="convo">${d.items.map((m) => `<div class="m ${m.k}">${m.k === 'tool' ? '🔧 ' + esc(m.v) : m.k === 'text' ? `<div class="mdx">${mdToHtml(m.v)}</div>` : esc(stripPreamble(m.v))}</div>`).join('') || '<div class="muted">ไม่มีข้อความ</div>'}
      ${threadLatest(rootOf(t)).status === 'running' ? '<div class="m tool">⏳ น้องกำลังพิมพ์…</div>' : ''}</div>`;
    const cv = box.querySelector('.convo'); cv.scrollTop = cv.scrollHeight;
  } catch (e) { box.innerHTML = `<div class="muted" style="padding:6px">เปิดแชทไม่ได้: ${esc(e.message)}</div>`; }
}

// ---------- 📋 โหมดวางแผนก่อน: กล่องอนุมัติแผน ----------
const modeTH = (m) => (m === 'full' ? '🔓 สิทธิ์เต็ม' : m === 'edit' ? '✏️ แก้ไฟล์ได้' : m === 'plan' ? '📋 วางแผนก่อน' : '👀 อ่านอย่างเดียว');
function planBoxHTML(t) {
  if (!t || t.mode !== 'plan' || t.status !== 'done') return '';
  if (t.planState === 'approved') return '<div class="planbox done">✅ อนุมัติแผนนี้แล้ว — น้องลงมือทำต่อในเธรดนี้</div>';
  if (t.planState === 'rejected') return '<div class="planbox done">✕ ไม่อนุมัติแผนนี้</div>';
  if (t.planState === 'revised') return '<div class="planbox done">🔁 ขอให้ปรับแผนแล้ว — แผนใหม่อยู่ถัดไปในเธรดนี้</div>';
  return `<div class="planbox" data-plan="${t.id}"><b>📋 แผนพร้อมแล้ว — ให้น้องลงมือเลยไหม?</b>
    <textarea rows="2" placeholder="หมายเหตุถึงน้อง (ไม่บังคับ) · หรือพิมพ์สิ่งที่อยากให้ปรับ แล้วกด 🔁 ขอแก้แผน"></textarea>
    <div class="row"><select title="สิทธิ์ตอนลงมือทำ"><option value="edit">✏️ ให้สร้าง/แก้ไฟล์ได้</option><option value="full">🔓 สิทธิ์เต็ม (รันคำสั่งได้)</option></select>
      <button class="primary" data-pa="approve">✅ อนุมัติ ลงมือเลย</button><button data-pa="revise">🔁 ขอแก้แผน</button><button data-pa="reject">✕ ไม่เอา</button></div></div>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pa]'); if (!b) return;
  const box = b.closest('[data-plan]'), id = box.dataset.plan, action = b.dataset.pa;
  const note = box.querySelector('textarea').value.trim(), mode = box.querySelector('select').value;
  if (action === 'revise' && !note) { box.querySelector('textarea').focus(); return toast('พิมพ์ก่อนว่าอยากให้ปรับแผนตรงไหน'); }
  box.querySelectorAll('button').forEach((x) => (x.disabled = true));
  try {
    const r = await api(`/api/tasks/${id}/plan`, { body: { action, note, mode } });
    if (r && r.id) { upsertTask(r); state.liveId = r.id; }
    toast(action === 'approve' ? '✅ อนุมัติแล้ว น้องเริ่มลงมือ 🚀' : action === 'revise' ? '🔁 ส่งให้น้องปรับแผนแล้ว' : 'ไม่อนุมัติแผนนี้');
    render();
    if (state.tab === 'task') renderLive(); else if (state.tab === 'check') { renderTaskList(); expandTask(id); }
  } catch (err) { toast('ทำไม่ได้: ' + err.message); box.querySelectorAll('button').forEach((x) => (x.disabled = false)); }
});
function renderTaskList() {
  const roots = state.tasks.filter((t) => t.room === state.sel && rootOf(t) === t.id);
  $('#taskList').innerHTML = roots.length ? roots.map((r) => {
    const th = threadOf(r.id), t = th[th.length - 1] || r, n = th.length - 1;
    return `<li data-id="${r.id}">
    <div class="top"><span class="pill ${t.status}${t.planState === 'awaiting' ? ' planwait' : ''}">${statusTH(t.status, t)}</span><span class="pr" title="${esc(r.prompt)}">${esc(r.prompt)}</span>${n ? `<span class="pill idle" title="คุยต่อ ${n} ครั้ง">💬 ${n}</span>` : ''}<span>▾</span></div>
    <div class="sub">${engBadge(t.engine, t)} ${t.fallbackFrom ? '<span title="AI ตัวก่อนติดลิมิตหรือล็อกอินหมดอายุ จึงส่งต่อมาให้ตัวนี้">↪️ ส่งต่อ</span> ' : ''}${modeTH(t.mode)}${t.denials && t.denials.length && t.status !== 'running' ? ' · <b style="color:#b77900">🔐 รออนุญาต ' + t.denials.length + '</b>' : ''} · ${fmtTime(t.createdAt)}${t.endedAt ? ' · ใช้เวลา ' + fmtDur(t.createdAt, t.endedAt) : ''}${t.accountName ? ' · 👤 ' + esc(t.accountName) : ''}${isLimitTask(t) ? ' · <b style="color:#d6365d">⛔ ติดลิมิต</b>' : ''}</div>
    <div class="more"></div></li>`;
  }).join('') : '<li class="empty" style="border:0">ยังไม่มีงานในห้องนี้</li>';
  $('#taskList').querySelectorAll('.top').forEach((el) => el.onclick = () => expandTask(el.parentElement.dataset.id, true));
}
async function expandTask(id, toggle) {
  if (state.tab !== 'check') setTab('check');
  const task0 = state.tasks.find((x) => x.id === id);
  const rid = task0 ? rootOf(task0) : id;
  const li = $(`#taskList li[data-id="${rid}"]`); if (!li) return;
  const more = li.querySelector('.more');
  if (toggle && more.innerHTML) { more.innerHTML = ''; state.openConvo.delete(rid); return; }
  const latest = threadLatest(rid) || task0;
  const t = await api('/api/tasks/' + latest.id);
  logCache[t.id] = t.log;
  const chat = !!t.sessionId;
  more.innerHTML = `${t.status === 'queued' ? `<div class="queuenote">🕒 รอคิวลำดับที่ <b>${t.queuePos || '?'}</b> — จะเริ่มเองเมื่อมีที่ว่าง</div>` : t.status !== 'running' ? `<div class="res mdx">${mdToHtml(t.result || t.error || '(ไม่มีข้อความสรุป)')}</div>${planBoxHTML(t)}${window.Changes ? Changes.html(threadOf(rid)) : ''}` : '<div class="muted" style="font-size:12.5px">⏳ น้องกำลังทำ… ดูสดได้ในแท็บ 🚀 สั่งงาน หรือเปิดแชทด้านล่าง</div>'}
    <details style="margin-top:8px"><summary style="cursor:pointer;font-size:12.5px;color:var(--muted)">ดูขั้นตอนการทำงานครั้งล่าสุด (${t.log.length})</summary><div class="convo" style="margin-top:6px">${t.log.map(logLine).join('')}</div></details>
    <div class="acts">${isLimitTask(t) ? '<button data-a="switch" class="primary">🔁 สลับบัญชีแล้วสั่งซ้ำ</button>' : ''}${chat ? `<button data-a="full" class="primary">⛶ เปิดแชทเต็มจอ</button><button data-a="convo">${state.openConvo.has(rid) ? '🙈 ซ่อนแชท' : '💬 ดูแชทย่อ'}</button>` : '<button data-a="follow">💬 สั่งต่อจากงานนี้</button>'}<button data-a="again">↻ สั่งซ้ำ</button>${t.status === 'running' ? '<button data-a="stop">⏹ หยุด</button>' : t.status === 'queued' ? '<button data-a="stop">✕ ยกเลิกคิว</button>' : ''}<button data-a="files">📁 ดูไฟล์</button></div>
    <div class="tconvo hidden"></div>
    ${chat && t.status !== 'running' ? replyBoxHTML(t, rid) : ''}`;
  bindReplyBox(more, t);
  if (chat && state.openConvo.has(rid)) loadTaskConvo(more, t);
  more.querySelectorAll('.acts button').forEach((b) => b.onclick = async () => {
    const a = b.dataset.a;
    if (a === 'switch') return retryOnOtherAccount(t);
    if (a === 'full') return openChatView('task', rid);
    if (a === 'convo') {
      if (state.openConvo.has(rid)) { state.openConvo.delete(rid); more.querySelector('.tconvo').classList.add('hidden'); b.textContent = '💬 เปิดเป็นแชท'; }
      else { state.openConvo.add(rid); b.textContent = '🙈 ซ่อนแชท'; loadTaskConvo(more, t); }
      return;
    }
    if (a === 'again') { const r0 = state.tasks.find((x) => x.id === rid) || t; await sendTask(r0.room, r0.prompt, r0.mode, t.engine, t.model); setTab('task'); }
    if (a === 'follow') { setTab('task'); $('#tPrompt').value = `ต่อจากงานก่อนหน้า ("${t.prompt.slice(0, 80)}") ซึ่งสรุปไว้ว่า:\n${(t.result || '').slice(0, 1500)}\n\nงานต่อไป: `; $('#tPrompt').focus(); }
    if (a === 'stop') api(`/api/tasks/${t.id}/stop`, { body: {} });
    if (a === 'files') { setTab('files'); loadFiles(); }
  });
}

function upsertTask(t) {
  const i = state.tasks.findIndex((x) => x.id === t.id);
  if (i >= 0) state.tasks[i] = t; else state.tasks.unshift(t);
}

// เพิ่มแผนก: เลือกโฟลเดอร์ที่มีอยู่ที่ไหนก็ได้ในเครื่อง หรือสร้างโฟลเดอร์ใหม่ในโฟลเดอร์ออฟฟิศ
function addRoom() {
  if ($('#addRoomDlg')) return;
  const dlg = document.createElement('div');
  dlg.id = 'addRoomDlg';
  dlg.innerHTML = `<div class="sbox addRoomBox">
    <div class="mhead"><b>＋ เพิ่มแผนกใหม่</b><span style="flex:1"></span><button class="icon" data-x>✕</button></div>
    <div class="addRoomBody">
      <button class="primary" data-pick>📁 เลือกโฟลเดอร์ที่มีอยู่แล้ว<small>โฟลเดอร์ไหนก็ได้ในเครื่อง ไดรฟ์ D:, OneDrive ฯลฯ</small></button>
      <button data-new>✨ สร้างโฟลเดอร์ใหม่<small>สร้างในโฟลเดอร์ออฟฟิศ</small></button>
      <p class="muted" id="addRoomMsg"></p>
    </div></div>`;
  document.body.appendChild(dlg);
  const close = () => dlg.remove();
  const msg = (t) => { dlg.querySelector('#addRoomMsg').textContent = t; };
  const done = async (id, text) => { close(); state._roomSig = null; await loadRooms(); openRoom(id, 'files'); toast(text); };
  dlg.onclick = (e) => { if (e.target === dlg || e.target.closest('[data-x]')) close(); };
  dlg.querySelector('[data-pick]').onclick = async () => {
    msg('กำลังเปิดหน้าต่างเลือกโฟลเดอร์… (ถ้าไม่เห็น ลองดูที่ Taskbar)');
    try {
      const { path } = await api('/api/pick-folder', { body: {} });
      if (!path) return msg('');
      const r = await api('/api/rooms/link', { body: { path } });
      await done(r.id, 'เพิ่มห้องจากโฟลเดอร์ที่เลือกแล้ว 🎉');
    } catch (e) { msg('เพิ่มไม่ได้: ' + e.message); }
  };
  dlg.querySelector('[data-new]').onclick = async () => {
    const name = prompt('ตั้งชื่อห้องใหม่ (จะสร้างเป็นโฟลเดอร์ใหม่ในโฟลเดอร์ออฟฟิศ)');
    if (!name) return;
    try { const r = await api('/api/mkdir', { body: { name } }); await done(r.id, 'สร้างห้องใหม่แล้ว 🎉'); }
    catch (e) { msg('สร้างไม่ได้: ' + e.message); }
  };
}

// ---------- live events ----------
function connectEvents() {
  const es = new EventSource('/api/events');
  es.onmessage = (e) => {
    const ev = JSON.parse(e.data);
    if (ev.type === 'task') {
      const prev = state.tasks.find((x) => x.id === ev.task.id);
      upsertTask(ev.task);
      if (prev && prev.status === 'running' && ev.task.status !== 'running') {
        const r = roomById(ev.task.room);
        toast(ev.task.mode === 'plan' && ev.task.status === 'done' ? `📋 ${r ? r.agent.name : ''} เขียนแผนเสร็จแล้ว — รอคุณอนุมัติ` : `${r ? r.agent.name : ''} ${ev.task.status === 'done' ? 'ทำงานเสร็จแล้ว ✨' : 'ติดปัญหา 😵'}`);
        loadRooms();
      }
      render();
      if (state.sel !== null) {
        renderPanelHead();
        if (state.tab === 'task' && ev.task.room === state.sel) renderLive();
        if (state.tab === 'check') { const open = [...document.querySelectorAll('#taskList .more')].filter((m) => m.innerHTML).map((m) => m.parentElement.dataset.id); renderTaskList(); open.forEach((id) => expandTask(id)); }
      }
    } else if (ev.type === 'chats') {
      const prev = Object.fromEntries(state.chats.map((c) => [c.id, c.state]));
      state.chats = ev.chats;
      for (const c of ev.chats) if (prev[c.id] === 'working' && c.state === 'waiting') { toast(`💬 แชท "${short(c.title, 28)}" ตอบเสร็จแล้ว รอคุณอยู่`); if (window.SFX) SFX.play('ping'); }
      render();
      if (state.sel !== null) { renderPanelHead(); if (state.tab === 'chats') renderChatList(); }
    } else if (ev.type === 'accounts') {
      state.accounts = ev.accounts; renderAccBtn();
    } else if (ev.type === 'accountSwitched') {
      toast(`⛔ ${ev.from} ติดลิมิต — สลับไปใช้ ${ev.to} ให้อัตโนมัติแล้ว`);
    } else if (ev.type === 'office') {
      state.office = ev.office; window.CHAR_STYLE = ev.office.charStyle || {};
      applyOfficeName(); state._roomSig = null; loadRooms().then(() => { renderSettings(); if (window.Decor) Decor.refresh(); });
    } else if (ev.type === 'usage') {
      if (window.onUsageEvent) onUsageEvent(ev);
    } else if (ev.type === 'ports') {
      if (window.onPortsEvent) onPortsEvent(ev);
    } else if (ev.type === 'notify') {
      if (window.onNotifyEvent) onNotifyEvent(ev);
    } else if (ev.type === 'chains') {
      if (window.Chains) Chains.set(ev.chains);
    } else if (ev.type === 'engines') {
      state.engines = ev.engines; renderEngineRow(); renderQbEngine(); if (window.renderEngineSettings) renderEngineSettings();
    } else if (ev.type === 'queue' || ev.type === 'schedules') {
      if (window.onSchedEvent) onSchedEvent(ev);
    } else if (ev.type === 'xp') {
      (state.xp ||= {})[ev.room] = { ...(state.xp[ev.room] || {}), xp: ev.xp, done: ((state.xp[ev.room] || {}).done || 0) + (ev.gained > 5 ? 1 : 0) };
      if (window.onXP) onXP(ev);
      if (state.sel === ev.room) renderPanelHead();
    } else if (ev.type === 'upload') {
      if (window.onUploadEvent) onUploadEvent(ev);
    } else if (ev.type === 'log') {
      (logCache[ev.id] ||= []).push(ev.entry);
      if (ev.id === state.liveId) { const ll = $('#liveLog'); if (ll) { ll.insertAdjacentHTML('beforeend', logLine(ev.entry)); ll.scrollTop = ll.scrollHeight; } }
    }
  };
  es.onerror = () => { es.close(); setTimeout(connectEvents, 3000); };
}

(async function init() {
  state.info = await api('/api/info');
  $('#rootName').textContent = '📂 ' + state.info.root;
  await loadTasks();
  state.chats = await api('/api/chats').catch(() => []);
  state.office = await api('/api/office').catch(() => ({ name: '', charStyle: {} }));
  window.CHAR_STYLE = state.office.charStyle || {};
  applyOfficeName();
  loadAccounts();
  state.xp = await api('/api/xp').catch(() => ({}));
  await loadEngines();
  await loadRooms();
  connectEvents();
  setInterval(loadRooms, 8000);
  // คำพูดติดปากของแต่ละตัว — สุ่มให้น้องที่ว่างพูดทีละตัว
  setInterval(() => {
    const idle = state.rooms.filter((r) => roomStatus(r.id).s === 'idle');
    if (!idle.length || document.hidden) return;
    const r = idle[Math.floor(Math.random() * idle.length)];
    const says = r.agent.say;
    state.chatter = { room: r.id, text: says[Math.floor(Math.random() * says.length)], until: Date.now() + 4500 };
  }, 9000);
  setInterval(() => { if (state.tasks.some((t) => t.endedAt && Date.now() - t.endedAt < 11 * 60e3)) render(); }, 60000);
})();

// แถบสั่งงานด่วน: เปลี่ยนห้อง → รายชื่อโมเดลตาม AI ประจำห้องนั้น
if ($('#qbRoom')) $('#qbRoom').addEventListener('change', () => renderQbModel());
