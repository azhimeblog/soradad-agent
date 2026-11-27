// ===== ทีมวิดีโอ: เชื่อม YouTube + คิวอัปโหลด Shorts (อัปโหลดเมื่อคุณกดอนุมัติเท่านั้น) =====
// ใช้ของจาก app.js / team.js: state, api, esc, $, toast, fmtTime, short, curFile, team
const yt = { status: null, list: [], loading: false };

async function loadUploads() {
  try { [yt.status, yt.list] = await Promise.all([api('/api/youtube/status'), api('/api/uploads')]); } catch (e) { yt.error = e.message; }
}
function onUploadEvent(ev) {
  if (ev.removed) yt.list = yt.list.filter((q) => q.id !== ev.removed);
  else { const i = yt.list.findIndex((q) => q.id === ev.item.id); if (i >= 0) yt.list[i] = ev.item; else yt.list.unshift(ev.item); }
  if (ev.item && ev.item.status === 'done') toast(`อัปโหลดเสร็จแล้ว: ${short(ev.item.title, 30)} ✅`);
  if (ev.item && ev.item.status === 'error') toast('อัปโหลดไม่สำเร็จ — ดูรายละเอียดในหน้าทีม');
  if (!$('#team').classList.contains('hidden')) renderUploads(teamRooms(curTeam()), true);
}

function renderUploads(rooms, keepEdits) {
  const box = $('#tUploads');
  if (!rooms.some((r) => r.kind === 'video')) { box.innerHTML = ''; return; }
  if (!yt.status && !yt.loading) { yt.loading = true; loadUploads().then(() => { yt.loading = false; renderUploads(rooms); }); }
  // เก็บข้อความที่กำลังแก้ไว้ ไม่ให้หายตอนอัปเดตหน้าจอ
  const drafts = {};
  if (keepEdits !== false) box.querySelectorAll('.uq[data-id]').forEach((el) => {
    if (!el.dataset.dirty) return;
    drafts[el.dataset.id] = { title: el.querySelector('[name=title]').value, description: el.querySelector('[name=description]').value, tags: el.querySelector('[name=tags]').value, privacy: el.querySelector('[name=privacy]').value };
  });
  const s = yt.status || {};
  const conn = !s.hasClient
    ? `<div class="ytconn warn"><b>ยังไม่ได้ตั้งค่าการเชื่อม YouTube</b>
        <ol><li>สร้าง OAuth client แบบ <b>Desktop app</b> ใน Google Cloud Console (เปิด YouTube Data API v3 ก่อน)</li>
        <li>ดาวน์โหลดไฟล์ JSON แล้วตั้งชื่อเป็น <code>client_secret.json</code></li>
        <li>วางไว้ในโฟลเดอร์ <code>office-agent\\data\\youtube</code> <button data-a="folder">📂 เปิดโฟลเดอร์</button></li>
        <li>กลับมากดรีเฟรช แล้วกด "เชื่อมบัญชี YouTube"</li></ol></div>`
    : !s.connected
      ? `<div class="ytconn"><b>พร้อมเชื่อมบัญชี</b> — กดปุ่มแล้วล็อกอิน Google ด้วยบัญชีที่ดูแลช่อง <button class="primary" data-a="connect">🔗 เชื่อมบัญชี YouTube</button></div>`
      : `<div class="ytconn ok">✅ เชื่อมกับช่อง <b>${esc(s.channel || '…')}</b>${s.error ? ` <span class="muted">(${esc(s.error)})</span>` : ''} <button data-a="disconnect">ยกเลิกการเชื่อม</button></div>`;
  const items = yt.list.filter((q) => q.status !== 'done').concat(yt.list.filter((q) => q.status === 'done').slice(0, 5));
  box.innerHTML = `<h4 class="bhd">🎬 คิวอัปโหลด YouTube Shorts <button class="mini" data-a="refresh">↻</button></h4>${conn}
    <p class="muted ytnote">น้องฝ่ายอัปโหลดแค่เตรียมคลิปเข้าคิว — วิดีโอจะขึ้น YouTube ก็ต่อเมื่อคุณกด "อนุมัติและอัปโหลด" เท่านั้น ค่าเริ่มต้นเป็น <b>ส่วนตัว (private)</b> ไปตรวจแล้วกดเผยแพร่ใน YouTube Studio อีกที</p>
    <div class="uqs">${items.length ? items.map((q) => uqHTML(q, drafts[q.id])).join('') : '<div class="empty">ยังไม่มีคลิปในคิว — สั่งน้องฝ่ายอัปโหลดให้เตรียมคลิป หรือเปิดไฟล์ .mp4 แล้วกด "📤 ส่งเข้าคิว Shorts"</div>'}</div>`;
  box.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => ytAction(b.dataset.a, b.closest('.uq')));
  box.querySelectorAll('.uq input, .uq textarea, .uq select').forEach((el) => el.oninput = el.onchange = () => { el.closest('.uq').dataset.dirty = '1'; });
  for (const id of Object.keys(drafts)) { const el = box.querySelector(`.uq[data-id="${id}"]`); if (el) el.dataset.dirty = '1'; }
}
const PRIV = { private: '🔒 ส่วนตัว', unlisted: '🔗 ไม่เป็นสาธารณะ', public: '🌐 สาธารณะ' };
const UST = { draft: ['waiting', 'รออนุมัติ'], uploading: ['working', 'กำลังอัปโหลด'], done: ['done', '✅ อัปโหลดแล้ว'], error: ['error', '⚠️ ไม่สำเร็จ'] };
function uqHTML(q, d) {
  const v = d || q, locked = q.status === 'uploading' || q.status === 'done';
  const info = q.info ? `${q.info.width}×${q.info.height} · ${q.info.duration} วิ` : '';
  return `<div class="uq" data-id="${q.id}">
    <video src="${fileUrl(q.file)}#t=1" preload="metadata" muted controls></video>
    <div class="uqf">
      <div class="uqh"><span class="pill ${UST[q.status][0]}">${UST[q.status][1]}</span><small class="muted">${esc(q.file.split('/').slice(-3).join('/'))} · ${info} · ${q.source === 'agent' ? 'น้องเตรียมให้' : 'เพิ่มเอง'} · ${fmtTime(q.createdAt)}</small></div>
      ${(q.warnings || []).map((w) => `<div class="uqw">⚠️ ${esc(w)}</div>`).join('')}
      <label>ชื่อคลิป (≤100)<input name="title" maxlength="100" value="${esc(v.title)}" ${locked ? 'disabled' : ''}></label>
      <label>คำอธิบาย<textarea name="description" rows="4" ${locked ? 'disabled' : ''}>${esc(v.description)}</textarea></label>
      <div class="uqrow"><label>แท็ก (คั่นด้วย ,)<input name="tags" value="${esc(Array.isArray(v.tags) ? v.tags.join(', ') : v.tags)}" ${locked ? 'disabled' : ''}></label>
        <label>การมองเห็น<select name="privacy" ${locked ? 'disabled' : ''}>${Object.entries(PRIV).map(([k, t]) => `<option value="${k}" ${v.privacy === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      ${q.status === 'uploading' ? `<div class="uqbar"><span style="width:${q.progress || 0}%"></span></div>` : ''}
      ${q.status === 'error' ? `<div class="uqw">${esc(q.error)}</div>` : ''}
      ${q.status === 'done' ? `<div class="uqdone">🎉 <a href="${esc(q.url)}" target="_blank" rel="noopener">${esc(q.url)}</a> · สถานะบน YouTube: ${PRIV[q.uploadedPrivacy] || esc(q.uploadedPrivacy || '')}${q.uploadedPrivacy === 'private' && q.privacy !== 'private' ? ' <span class="muted">(YouTube ล็อกเป็นส่วนตัว — โปรเจกต์ API ที่ยังไม่ผ่านการตรวจ ต้องไปกดเผยแพร่เองใน Studio)</span>' : ''}</div>` : ''}
      <div class="uqbtns">${locked ? '' : `<button data-a="save">💾 บันทึก</button><button class="primary" data-a="upload">✅ อนุมัติและอัปโหลด</button>`}${q.status === 'uploading' ? '' : '<button data-a="remove">🗑️ เอาออกจากคิว</button>'}</div>
    </div></div>`;
}
const formOf = (el) => ({ title: el.querySelector('[name=title]').value, description: el.querySelector('[name=description]').value, tags: el.querySelector('[name=tags]').value, privacy: el.querySelector('[name=privacy]').value });
async function ytAction(a, el) {
  try {
    if (a === 'folder') return api('/api/youtube/folder', { body: {} });
    if (a === 'connect') return window.open('/api/youtube/connect', '_blank');
    if (a === 'refresh') { yt.status = null; await loadUploads(); return renderUploads(teamRooms(curTeam()), false); }
    if (a === 'disconnect') { if (!confirm('ยกเลิกการเชื่อมบัญชี YouTube?')) return; await api('/api/youtube/disconnect', { body: {} }); yt.status = null; await loadUploads(); return renderUploads(teamRooms(curTeam()), false); }
    const id = el.dataset.id;
    if (a === 'save') { await api(`/api/uploads/${id}`, { body: formOf(el) }); delete el.dataset.dirty; toast('บันทึกแล้ว'); return; }
    if (a === 'remove') { if (!confirm('เอาคลิปนี้ออกจากคิว? (ไฟล์วิดีโอไม่ถูกลบ)')) return; await api(`/api/uploads/${id}/remove`, { body: {} }); return; }
    if (a === 'upload') {
      if (!yt.status || !yt.status.connected) return toast('เชื่อมบัญชี YouTube ก่อนนะ');
      const f = formOf(el);
      if (!f.title.trim()) return toast('ใส่ชื่อคลิปก่อน');
      if (!confirm(`อัปโหลด “${f.title}”\nขึ้นช่อง ${yt.status.channel || ''}\nการมองเห็น: ${PRIV[f.privacy]}\n\nยืนยันอัปโหลด?`)) return;
      await api(`/api/uploads/${id}`, { body: f });
      delete el.dataset.dirty;
      await api(`/api/uploads/${id}/upload`, { body: {} });
      toast('เริ่มอัปโหลดแล้ว 🚀');
    }
  } catch (e) { toast('ทำไม่สำเร็จ: ' + e.message); }
}

// ปุ่มในหน้าดูไฟล์วิดีโอ
$('#mShorts').onclick = async () => {
  try {
    const q = await api('/api/uploads', { body: { file: curFile } });
    toast('ส่งเข้าคิว Shorts แล้ว — ไปตรวจและอนุมัติที่ 👥 ทีม › ทีมวิดีโอ');
    if (!yt.list.some((x) => x.id === q.id)) yt.list.unshift(q);
  } catch (e) { toast('ส่งเข้าคิวไม่ได้: ' + e.message); }
};
// กลับจากหน้าเชื่อม Google → อัปเดตสถานะ
window.addEventListener('focus', () => { if (!$('#team').classList.contains('hidden') && yt.status && !yt.status.connected) { yt.status = null; renderUploads(teamRooms(curTeam()), false); } });
