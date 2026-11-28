// ===== หน้าจอแชทเต็มจอ — อ่านแบบเดียวกับใช้ Claude: ข้อความเต็มไม่ตัด, เครื่องมือพับได้, พิมพ์คุยต่อด้านล่าง, อัปเดตสดตอนน้องทำงาน =====
// ใช้ของจาก app.js: $, api, esc, mdToHtml, state, toast, upsertTask, render, renderTaskList, expandTask, rootOf, threadLatest, accNameNow, stripPreamble, statusTH, fmtTime, copyText
const CV = { kind: null, id: null, sig: '', timer: null, until: 0 };
const cvEl = () => $('#chatView');

function cvMeta() {
  if (CV.kind === 'task') {
    const root = state.tasks.find((x) => x.id === CV.id), latest = threadLatest(CV.id) || root;
    if (!latest) return null;
    return { url: `/api/tasks/${latest.id}/convo?full=1`, title: (root || latest).prompt, running: latest.status === 'running', status: latest.status, account: latest.accountName, room: latest.room, latest, canReply: !!latest.sessionId };
  }
  const c = state.chats.find((x) => x.id === CV.id);
  return { url: `/api/chats/${CV.id}?full=1`, title: c ? c.title || '(ไม่มีชื่อ)' : 'แชท', running: !!c && c.state === 'working', status: c ? c.state : 'idle', room: c ? c.room : '', chat: c, canReply: true };
}
function openChatView(kind, id) {
  CV.kind = kind; CV.id = id; CV.sig = ''; CV.until = Date.now() + 5000;
  const el = cvEl();
  el.classList.remove('hidden');
  el.innerHTML = `<div class="cvbox">
    <div class="cvhead"><div class="cvt"><b id="cvTitle">💬</b><small id="cvSub"></small></div>
      <button id="cvCopy" title="คัดลอกบทสนทนาทั้งหมดเป็นข้อความ">📋 คัดลอกทั้งแชท</button><button id="cvTools" title="กางรายละเอียดเครื่องมือทั้งหมด">🔧 กางทั้งหมด</button><button id="cvFull" title="สลับเต็มจอ / หน้าต่าง">⛶ เต็มจอ</button><button class="icon" id="cvClose" title="ปิด (Esc)">✕</button></div>
    <div class="cvbody" id="cvBody"><div class="cvcol"><div class="muted cvload">กำลังโหลดแชท…</div></div></div>
    <div class="cvcompose" id="cvCompose"></div>
  </div>`;
  $('#cvClose').onclick = closeChatView;
  $('#cvCopy').onclick = async () => { if (CV.data) { await copyText(cvToText(CV.data)); toast('คัดลอกทั้งแชทแล้ว 📋'); } };
  $('#cvTools').onclick = (e) => { const open = e.target.dataset.open !== '1'; e.target.dataset.open = open ? '1' : ''; e.target.textContent = open ? '🔧 พับทั้งหมด' : '🔧 กางทั้งหมด'; cvEl().querySelectorAll('.cvbody details').forEach((d) => { d.open = open; }); };
  $('#cvFull').onclick = () => { const on = !(document.fullscreenElement || cvEl().classList.contains('cvmax')); setFsPref(on); toggleFs(on); };
  if (fsPref()) toggleFs(true); // เปิดเต็มจอจริงทันที (จำค่าที่เลือกล่าสุด)
  updateFsBtn();
  renderCompose();
  refreshChatView(true);
  clearInterval(CV.timer);
  CV.timer = setInterval(() => refreshChatView(false), 2500);
}
function closeChatView() {
  clearInterval(CV.timer); CV.kind = null;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  cvEl().classList.add('hidden'); cvEl().classList.remove('cvmax'); cvEl().innerHTML = '';
}
// เต็มจอจริง (เหมือนกด F11) — ค่าเริ่มต้นเปิด, จำไว้ใน localStorage
const fsPref = () => { try { return localStorage.getItem('oa-cv-fs') !== '0'; } catch (e) { return true; } };
const setFsPref = (on) => { try { localStorage.setItem('oa-cv-fs', on ? '1' : '0'); } catch (e) {} };
// เต็มจอจริงไม่ได้ (เช่น เปิดในหน้าต่างฝังที่ไม่อนุญาต) → ขยายเต็มหน้าต่างแทน ไม่มีขอบ
function toggleFs(on) {
  cvEl().classList.toggle('cvmax', on);
  if (on && !document.fullscreenElement && cvEl().requestFullscreen) cvEl().requestFullscreen().catch(() => {}).finally(updateFsBtn);
  else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  updateFsBtn();
}
function updateFsBtn() {
  const b = $('#cvFull'); if (!b) return;
  const big = !!document.fullscreenElement || cvEl().classList.contains('cvmax');
  b.textContent = big ? '🗗 ย่อ' : '⛶ เต็มจอ';
  b.title = big ? 'ย่อกลับเป็นหน้าต่างมีขอบ' : 'ขยายเต็มจอ';
}
document.addEventListener('fullscreenchange', updateFsBtn);
// Esc ตอนเต็มจอ = ออกจากเต็มจอก่อน (เบราว์เซอร์ทำให้) · Esc อีกครั้ง = ปิดแชท
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && CV.kind && !document.fullscreenElement) { e.stopImmediatePropagation(); closeChatView(); } }, true);

function cvToText(d) {
  return d.items.map((m) => (m.k === 'user' ? `## คุณ\n${stripPreamble(m.v)}` : m.k === 'text' ? `## น้อง\n${m.v}` : `> 🔧 ${m.v}`)).join('\n\n');
}
function toolHTML(m) {
  return `<details class="cvtool ${m.err ? 'err' : ''}"><summary><span class="tn">${esc(m.name || 'tool')}</span> <span class="ts">${esc((m.v || '').replace(m.name || '', '').trim())}</span>${m.err ? ' <b class="te">ผิดพลาด</b>' : ''}</summary>
    ${m.input ? `<div class="tl">input</div><pre>${esc(m.input)}</pre>` : ''}${m.result != null ? `<div class="tl">ผลลัพธ์</div><pre>${esc(m.result || '(ว่าง)')}</pre>` : ''}</details>`;
}
function itemsHTML(items) {
  let out = '', tools = [];
  const flush = () => {
    if (!tools.length) return;
    const names = [...new Set(tools.map((t) => t.name))].slice(0, 5).join(', ');
    out += `<details class="cvtools"><summary>🔧 ใช้เครื่องมือ ${tools.length} ครั้ง <span class="ts">· ${esc(names)}</span></summary>${tools.map(toolHTML).join('')}</details>`;
    tools = [];
  };
  for (const m of items) {
    if (m.k === 'tool' && m.files && m.files.length) { // ไฟล์ที่น้องส่งมาให้ดู → การ์ดไฟล์ + รูป/วิดีโอ (actions.js ใส่ให้)
      tools.push(m); flush();
      out += `<div class="cva sentfiles"><div class="mdx">${m.caption ? mdToHtml(m.caption) : ''}<div class="sentlist">📎 ${m.files.map((f) => `<code data-ref="${esc(f)}">${esc(f.split(/[\\/]/).pop())}</code>`).join(' ')}</div></div></div>`;
      continue;
    }
    if (m.k === 'tool') { tools.push(m); continue; }
    flush();
    if (m.k === 'user') out += `<div class="cvu"><div class="mdx">${mdToHtml(stripPreamble(m.v))}</div>${m.at ? `<time>${esc(fmtTime(Date.parse(m.at)))}</time>` : ''}</div>`;
    else out += `<div class="cva"><div class="mdx">${mdToHtml(m.v)}</div></div>`;
  }
  flush();
  return out;
}
async function refreshChatView(force) {
  if (!CV.kind) return;
  const meta = cvMeta();
  if (!meta) return;
  $('#cvTitle').textContent = '💬 ' + short(meta.title || 'แชท', 80);
  $('#cvSub').innerHTML = `${meta.room ? '📁 ' + esc(meta.room) + ' · ' : ''}${meta.account ? '👤 ' + esc(meta.account) + ' · ' : ''}<span class="pill ${meta.status}">${CV.kind === 'task' ? statusTH(meta.status) : chatTH(meta.status)}</span>`;
  if (!force && !meta.running && Date.now() > CV.until) return; // ว่างอยู่ ไม่ต้องดึงซ้ำ
  let d;
  try { d = await api(meta.url); } catch (e) { $('#cvBody').innerHTML = `<div class="cvcol"><p class="muted">เปิดแชทไม่ได้: ${esc(e.message)}</p></div>`; return; }
  if (!CV.kind) return;
  const last = d.items[d.items.length - 1] || {};
  const sig = `${d.items.length}|${(last.v || '').length}|${last.result ? last.result.length : ''}|${meta.status}`;
  if (sig === CV.sig && !force) return;
  CV.sig = sig; CV.data = d;
  const body = $('#cvBody');
  const atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 80;
  const openIdx = [...body.querySelectorAll('details')].map((x, i) => (x.open ? i : -1)).filter((i) => i >= 0);
  body.innerHTML = `<div class="cvcol">${d.truncated ? '<p class="muted cvnote">แสดง 800 รายการล่าสุด (แชทยาวมาก)</p>' : ''}${itemsHTML(d.items) || '<p class="muted">ยังไม่มีข้อความ</p>'}
    ${meta.running ? '<div class="cvtyping"><span></span><span></span><span></span> น้องกำลังทำงาน…</div>' : ''}</div>`;
  body.querySelectorAll('details').forEach((x, i) => { if (openIdx.includes(i)) x.open = true; });
  if (atBottom || force) body.scrollTop = body.scrollHeight;
  renderCompose();
}
function renderCompose() {
  const box = $('#cvCompose'); if (!box || !CV.kind) return;
  const meta = cvMeta(); if (!meta) return;
  const key = 'cv:' + CV.id, d = state.replyDrafts[key] || { text: '', mode: (meta.latest && meta.latest.mode) || 'read' };
  const disabled = meta.running || !meta.canReply;
  const sigC = `${disabled}|${accNameNow()}`;
  if (box.dataset.sig === sigC) return; // ไม่วาดทับตอนกำลังพิมพ์
  box.dataset.sig = sigC;
  const attTarget = CV.kind === 'task' && meta.latest ? 'task:' + meta.latest.id : 'chat:' + CV.id;
  box.innerHTML = `<div class="cvcomp"><textarea id="cvText" rows="3" data-attkey="cv:${esc(CV.id)}" data-att="${esc(attTarget)}" placeholder="${meta.running ? 'น้องกำลังทำงานอยู่ — รอให้เสร็จก่อนค่อยพิมพ์ต่อ' : !meta.canReply ? 'งานเก่านี้คุยต่อไม่ได้ (ไม่มีแชท)' : 'พิมพ์คุยต่อ… (Ctrl+Enter เพื่อส่ง)'}" ${disabled ? 'disabled' : ''}>${esc(d.text)}</textarea>
    <div class="row"><select id="cvMode" ${disabled ? 'disabled' : ''}><option value="read" ${d.mode !== 'edit' ? 'selected' : ''}>👀 อ่าน/วิเคราะห์อย่างเดียว</option><option value="edit" ${d.mode === 'edit' ? 'selected' : ''}>✏️ ให้สร้าง/แก้ไฟล์ได้</option><option value="full" ${d.mode === 'full' ? 'selected' : ''}>🔓 สิทธิ์เต็ม (รันคำสั่ง/ติดตั้งได้)</option></select>
      <span class="muted cvacc">👤 ${esc(accNameNow())}${CV.kind === 'chat' ? ' · ตอบจากที่นี่จะแยกเป็นงานใหม่ที่จำแชทนี้' : ''}</span>${CV.kind === 'chat' && meta.chat && meta.chat.appLink ? '<button id="cvSendApp" title="คัดลอกข้อความแล้วเปิดแชทนี้ในแอป Claude — กด Ctrl+V แล้ว Enter">💬 ส่งในแอป Claude</button>' : ''}<button class="primary" id="cvSend" ${disabled ? 'disabled' : ''}>ส่ง ➤</button></div></div>`;
  const ta = $('#cvText'), sel = $('#cvMode');
  const keep = () => { state.replyDrafts[key] = { text: ta.value, mode: sel.value }; };
  ta.oninput = keep; sel.onchange = keep;
  ta.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#cvSend').click(); };
  $('#cvSend').onclick = sendFromChatView;
  const sa = $('#cvSendApp'); if (sa) sa.onclick = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); sendInClaudeApp(CV.id, $('#cvText')); };
  if (!disabled) setTimeout(() => ta.focus(), 30);
}
async function sendFromChatView() {
  const meta = cvMeta(), ta = $('#cvText'), mode = $('#cvMode').value;
  const text = Attach.take('cv:' + CV.id, ta.value.trim());
  if (text == null) return;
  if (!text) return toast('พิมพ์ข้อความก่อนนะ');
  try {
    let nt;
    if (CV.kind === 'task') nt = await api(`/api/tasks/${meta.latest.id}/continue`, { body: { text, mode } });
    else nt = await api(`/api/chats/${CV.id}/reply`, { body: { text, mode } });
    upsertTask(nt); state.liveId = nt.id;
    delete state.replyDrafts['cv:' + CV.id];
    if (CV.kind === 'chat') { CV.kind = 'task'; CV.id = nt.id; } // ต่อจากนี้คุยในเธรดงานใหม่นี้
    CV.until = Date.now() + 20000; CV.sig = '';
    $('#cvCompose').dataset.sig = '';
    toast('ส่งแล้ว น้องกำลังตอบ 💬');
    render(); if (state.tab === 'check') renderTaskList();
    refreshChatView(true);
  } catch (e) { toast('ส่งไม่ได้: ' + e.message); }
}
// อัปเดตเมื่อมีงานเปลี่ยนสถานะ (เช่น เสร็จแล้ว) ให้หน้าจอนี้ดึงใหม่ทันที
setInterval(() => { if (CV.kind) { const m = cvMeta(); if (m && m.status !== CV.lastStatus) { CV.lastStatus = m.status; CV.until = Date.now() + 4000; $('#cvCompose').dataset.sig = ''; } } }, 1000);
