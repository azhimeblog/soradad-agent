// ===== ทีม: ภาพรวมหลายแผนกในหน้าเดียว + สั่งงานทีเดียวหลายแผนก =====
// ใช้ของจาก app.js: state, api, esc, $, toast, fmtTime, fmtSize, md, statusTH, roomById, openRoom, charSVG, upsertTask, short
const team = { list: [], presets: [], cur: null, editing: false, sig: '', pick: {} };

async function loadTeamData() {
  [team.list, team.presets] = await Promise.all([api('/api/teams'), api('/api/presets')]);
  if (!team.cur || !team.list.some((t) => t.id === team.cur)) team.cur = team.list[0] ? team.list[0].id : null;
  if (state.rooms.length) { state._roomSig = null; await loadRooms(); }
}
const curTeam = () => team.list.find((t) => t.id === team.cur);
const teamRooms = (t) => (t ? t.rooms.map(roomById).filter(Boolean) : []);

// ---- จัดให้สมาชิกทีมนั่งติดกันในออฟฟิศ + ติดป้ายทีมที่โซน ----
const _assignAgents = assignAgents;
assignAgents = function (rooms) {
  _assignAgents(rooms);
  const order = new Map();
  let k = 1;
  for (const t of team.list) for (const id of t.rooms) if (!order.has(id)) order.set(id, k++);
  rooms.forEach((r) => { const t = team.list.find((x) => x.rooms.includes(r.id)); r.team = t ? t.name : ''; });
  rooms.sort((a, b) => (a.isRoot ? -1 : b.isRoot ? 1 : 0) || (order.get(a.id) || 999) - (order.get(b.id) || 999) || a.name.localeCompare(b.name));
};
// ---- แถบสั่งงานด่วน: เลือกทั้งทีมได้ ----
const _fillRoomSelect = fillRoomSelect;
fillRoomSelect = function () {
  _fillRoomSelect();
  const sel = $('#qbRoom');
  for (const t of team.list) {
    if (!t.rooms.length) continue;
    const o = document.createElement('option');
    o.value = 'team:' + t.id; o.textContent = `👥 ${t.name} (${t.rooms.length} แผนก)`;
    sel.insertBefore(o, sel.firstChild);
  }
};
$('#quickbar').addEventListener('submit', async (e) => {
  const v = $('#qbRoom').value;
  if (!v.startsWith('team:')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const t = team.list.find((x) => 'team:' + x.id === v);
  if (await broadcast(t.rooms, $('#qbText').value, $('#qbMode').value)) { $('#qbText').value = ''; openTeam(t.id); }
}, true);

async function broadcast(rooms, prompt, mode, attachments = [], chain = '') {
  if (!prompt.trim()) { toast('พิมพ์งานก่อนนะ'); return false; }
  if (!rooms.length) { toast('เลือกแผนกอย่างน้อย 1 แผนก'); return false; }
  try {
    const r = await api('/api/broadcast', { body: { rooms, prompt, mode, attachments, chain: chain ? { approveAll: chain === 'ask' } : undefined } });
    r.tasks.forEach(upsertTask);
    render();
    toast(`ส่งงานให้ ${r.tasks.length} แผนกพร้อมกันแล้ว 🚀`);
    return true;
  } catch (e) { toast('ส่งงานไม่ได้: ' + e.message); return false; }
}

// ---------- หน้าต่างทีม ----------
function openTeam(id) {
  if (id) team.cur = id;
  team.editing = false;
  $('#team').classList.remove('hidden');
  team.sig = '';
  renderTeam();
}
$('#btnTeam').onclick = () => openTeam();
$('#teamClose').onclick = () => $('#team').classList.add('hidden');
$('#team').onclick = (e) => { if (e.target.id === 'team') $('#teamClose').onclick(); };
$('#teamEdit').onclick = () => { team.editing = !team.editing; team.sig = ''; renderTeam(); };

function renderTeam() {
  if ($('#team').classList.contains('hidden')) return;
  $('#teamTabs').innerHTML = team.list.map((t) => `<button class="${t.id === team.cur ? 'on' : ''}" data-id="${esc(t.id)}">👥 ${esc(t.name)}</button>`).join('') + `<button data-new="1" title="สร้างทีมใหม่">＋</button>`;
  $('#teamTabs').querySelectorAll('button').forEach((b) => b.onclick = () => {
    if (b.dataset.new) { team.list.push({ id: 'team' + Date.now().toString(36), name: 'ทีมใหม่', rooms: [] }); team.cur = team.list[team.list.length - 1].id; team.editing = true; }
    else { team.cur = b.dataset.id; team.editing = false; }
    team.sig = ''; renderTeam();
  });
  $('#teamEdit').textContent = team.editing ? '✓ เสร็จ' : '✏️ จัดทีม';
  if (team.editing) return renderTeamEditor();
  const t = curTeam();
  const rooms = teamRooms(t);
  $('#tCards').innerHTML = rooms.length ? rooms.map(cardHTML).join('') : '<div class="empty">ทีมนี้ยังไม่มีแผนก — กด ✏️ จัดทีม เพื่อเลือกโฟลเดอร์</div>';
  $('#tCards').querySelectorAll('[data-open]').forEach((b) => b.onclick = () => { $('#team').classList.add('hidden'); openRoom(b.dataset.open, b.dataset.tab || 'chats'); });
  $('#tCards').querySelectorAll('.tchat').forEach((el) => el.onclick = () => { $('#team').classList.add('hidden'); openRoom(el.dataset.room, 'chats'); setTimeout(() => expandChat(el.dataset.chat), 300); });
  $('#tCards').querySelectorAll('input[data-pick]').forEach((c) => c.onchange = () => { team.pick[c.dataset.pick] = c.checked; updatePickLabel(); });
  updatePickLabel();
  $('#tPresets').innerHTML = team.presets.map((p, i) => `<span class="preset"><button data-i="${i}" title="${esc(p.prompt)}">${esc(p.label)}</button><i data-del="${i}" title="ลบคำสั่งลัด">×</i></span>`).join('');
  $('#tPresets').querySelectorAll('button').forEach((b) => b.onclick = () => { const p = team.presets[+b.dataset.i]; $('#tbPrompt').value = p.prompt; $('#tbMode').value = p.mode; });
  $('#tPresets').querySelectorAll('[data-del]').forEach((x) => x.onclick = async () => { team.presets.splice(+x.dataset.del, 1); team.presets = await api('/api/presets', { body: team.presets }); renderTeam(); });
  renderBatches(rooms);
  if (window.renderUploads) renderUploads(rooms);
}
const picked = (rooms) => rooms.filter((r) => team.pick[r.id] !== false).map((r) => r.id);
function updatePickLabel() { const rooms = teamRooms(curTeam()); $('#tPick').textContent = `ส่งให้ ${picked(rooms).length}/${rooms.length} แผนก`; }

function cardHTML(r) {
  const st = roomStatus(r.id);
  const chats = state.chats.filter((c) => c.room === r.id);
  const active = chats.filter((c) => c.state !== 'idle');
  const tasks = state.tasks.filter((t) => t.room === r.id);
  const pill = { working: ['working', '⌨️ กำลังทำงาน'], waiting: ['waiting', '🙋 รอคุณตอบ'], done: ['done', '✅ เพิ่งเสร็จ'], error: ['error', '⚠️ ติดปัญหา'], idle: ['idle', '💤 ว่าง'] }[st.s];
  const today = new Date().toDateString();
  const chatList = (active.length ? active : chats).slice(0, 3);
  return `<div class="tcard">
    <div class="tch"><svg viewBox="-28 -66 56 72" width="46" height="46">${charSVG(r.agent, st.s)}</svg>
      <div class="tcn"><b>📁 ${esc(r.name)}</b><small>${esc(r.agent.name)}</small></div>
      <label class="tpick" title="เลือกสั่งงาน"><input type="checkbox" data-pick="${esc(r.id)}" ${team.pick[r.id] !== false ? 'checked' : ''}> สั่ง</label></div>
    <span class="pill ${pill[0]}">${pill[1]}</span>
    <div class="tstat"><span>💬 ${chats.length} แชท</span><span>⌨️ ${chats.filter((c) => c.state === 'working').length}</span><span>🙋 ${chats.filter((c) => c.state === 'waiting').length}</span><span title="ไฟล์ที่ถูกแก้ใน 24 ชม.">🆕 แก้วันนี้ ${r.recent}</span></div>
    <div class="tsec">แชท${active.length ? 'ที่กำลังเคลื่อนไหว' : 'ล่าสุด'}</div>
    ${chatList.length ? chatList.map((c) => `<div class="tline tchat" data-chat="${c.id}" data-room="${esc(r.id)}" title="ดูแชทนี้">${c.appLink ? `<a class="applink" href="${esc(c.appLink)}" title="เปิดในแอป Claude" onclick="event.stopPropagation()">🔗</a>` : ''}<span class="pill ${c.state}">${c.state === 'working' ? '⌨️' : c.state === 'waiting' ? '🙋' : '💤'}</span> ${esc(short(c.title || '(ไม่มีชื่อ)', 34))} <small>${fmtTime(c.mtime)}</small></div>`).join('') : '<div class="tline muted">ยังไม่มีแชท</div>'}
    <div class="tsec">งานจากออฟฟิศล่าสุด</div>
    ${tasks[0] ? `<div class="tline"><span class="pill ${tasks[0].status}">${statusTH(tasks[0].status)}</span> ${esc(short(tasks[0].prompt, 34))} <small>${fmtTime(tasks[0].createdAt)}</small></div>` : '<div class="tline muted">ยังไม่มี</div>'}
    <div class="tsec">ไฟล์</div>
    <div class="tline">📄 ${r.files >= 5000 ? '5000+' : r.files} ไฟล์ · ${fmtSize(r.size)}${r.lastFile ? `<br><small>แก้ล่าสุด: ${esc(short(r.lastFile.split('/').slice(1).join('/') || r.lastFile, 40))} · ${fmtTime(r.last)}</small>` : ''}</div>
    <div class="tbtns"><button data-open="${esc(r.id)}" data-tab="chats">💬 ดูแชท</button><button data-open="${esc(r.id)}" data-tab="files">📁 ไฟล์</button><button data-open="${esc(r.id)}" data-tab="check">✅ งาน</button></div>
  </div>`;
}

function renderBatches(rooms) {
  const ids = new Set(rooms.map((r) => r.id));
  const groups = new Map();
  for (const t of state.tasks) if (t.batch && ids.has(t.room)) { if (!groups.has(t.batch)) groups.set(t.batch, []); groups.get(t.batch).push(t); }
  const list = [...groups.values()].sort((a, b) => b[0].createdAt - a[0].createdAt).slice(0, 6);
  $('#tBatches').innerHTML = list.length ? list.map((ts) => {
    const done = ts.filter((t) => t.status !== 'running').length;
    return `<div class="batch"><div class="bh"><b>${esc(short(ts[0].prompt, 90))}</b><small>${fmtTime(ts[0].createdAt)} · เสร็จ ${done}/${ts.length}</small></div>
      <div class="bcols">${ts.map((t) => { const r = roomById(t.room); return `<div class="bcol"><div class="bct"><b>📁 ${esc(r ? r.name : t.room)}</b><span class="pill ${t.status}">${statusTH(t.status)}</span></div>
        <div class="bres mdx">${t.status === 'running' ? `<span class="muted">${esc(r ? r.agent.name : '')} กำลังทำ… ${t.lastLog ? esc(short(t.lastLog.v, 80)) : ''}</span>` : mdToHtml(t.result || t.error || '(ไม่มีข้อความสรุป)')}</div></div>`; }).join('')}</div></div>`;
  }).join('') : '<div class="empty">ยังไม่เคยสั่งงานพร้อมกัน — พิมพ์คำสั่งด้านบนแล้วกดส่ง</div>';
}

function renderTeamEditor() {
  const t = curTeam();
  if (!t) return;
  $('#tCards').innerHTML = `<div class="tedit">
    <label>ชื่อทีม <input id="teName" value="${esc(t.name)}" maxlength="40"></label>
    <p class="muted">เลือกแผนก (โฟลเดอร์) ที่อยู่ในทีมนี้ — แผนกในทีมจะนั่งติดกันในออฟฟิศ</p>
    <div class="techeck">${state.rooms.filter((r) => !r.isRoot).map((r) => `<label><input type="checkbox" value="${esc(r.id)}" ${t.rooms.includes(r.id) ? 'checked' : ''}> 📁 ${esc(r.name)} <small>${esc(r.agent.name)}</small></label>`).join('')}</div>
    <div class="row"><button class="primary" id="teSave">💾 บันทึกทีม</button><button id="teDel">🗑️ ลบทีมนี้</button></div></div>`;
  $('#tBatches').innerHTML = '';
  $('#teSave').onclick = async () => {
    t.name = $('#teName').value.trim() || 'ทีมใหม่';
    t.rooms = [...$('#tCards').querySelectorAll('.techeck input:checked')].map((c) => c.value);
    team.list = await api('/api/teams', { body: team.list });
    team.editing = false; toast('บันทึกทีมแล้ว ✅');
    state._roomSig = null; await loadRooms(); team.sig = ''; renderTeam();
  };
  $('#teDel').onclick = async () => {
    if (!confirm(`ลบทีม "${t.name}"? (โฟลเดอร์ไม่ถูกลบ)`)) return;
    team.list = team.list.filter((x) => x !== t);
    team.list = await api('/api/teams', { body: team.list });
    team.cur = team.list[0] ? team.list[0].id : null; team.editing = false;
    state._roomSig = null; await loadRooms(); renderTeam();
  };
}

$('#tbSend').onclick = async () => {
  const rooms = picked(teamRooms(curTeam()));
  const files = Attach.staged('team'), text = Attach.take('team', $('#tbPrompt').value);
  if (text == null) return;
  if (await broadcast(rooms, text, $('#tbMode').value, files, $('#tbChain').value)) { $('#tbPrompt').value = ''; team.sig = ''; renderTeam(); }
};
$('#tbSave').onclick = async () => {
  const prompt = $('#tbPrompt').value.trim();
  if (!prompt) return toast('พิมพ์คำสั่งก่อน แล้วค่อยบันทึก');
  const label = window.prompt('ตั้งชื่อปุ่มคำสั่งลัด', short(prompt, 20));
  if (!label) return;
  team.presets.push({ label, prompt, mode: $('#tbMode').value });
  team.presets = await api('/api/presets', { body: team.presets });
  toast('บันทึกคำสั่งลัดแล้ว ⭐'); renderTeam();
};

// อัปเดตหน้าทีมอัตโนมัติเมื่อสถานะงาน/แชทเปลี่ยน
setInterval(() => {
  if ($('#team').classList.contains('hidden') || team.editing) return;
  const sig = JSON.stringify([state.tasks.map((t) => [t.id, t.status, t.lastLog && t.lastLog.at]), state.chats.map((c) => [c.id, c.state, c.mtime]), state.rooms.map((r) => [r.id, r.files, r.recent])]);
  if (sig === team.sig) return;
  team.sig = sig;
  const scroll = $('#team .tbody').scrollTop, typing = document.activeElement && document.activeElement.id === 'tbPrompt';
  renderTeam();
  $('#team .tbody').scrollTop = scroll;
  if (typing) $('#tbPrompt').focus();
}, 1500);

loadTeamData();
