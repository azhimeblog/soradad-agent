// ===== 🧮 รายงานการใช้ token (ปุ่ม 🧮 แถบบน) =====
// ข้อมูลจาก /api/tokens (tokens.js) — token จริงจากไฟล์แชท · ราคาเป็นราคาเทียบ API · token ต่อไฟล์เป็นค่าประมาณ
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtN = (n) => (n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n || 0)));
  const fmtC = (c) => '$' + (c >= 100 ? c.toFixed(0) : c >= 1 ? c.toFixed(2) : c.toFixed(3));
  const GROUPS = [['chat', '💬 แชท'], ['room', '📁 ห้อง'], ['day', '📅 วัน'], ['model', '🧠 โมเดล'], ['file', '📄 ไฟล์']];
  const RANGES = [[1, 'วันนี้'], [7, '7 วัน'], [30, '30 วัน'], [90, '90 วัน'], [180, '6 เดือน'], [400, 'ทั้งหมด']];
  const S = { group: 'chat', days: 7, room: '', data: null, timer: null };
  const roomName = (id) => { if (id == null) return 'นอกออฟฟิศ'; const r = typeof roomById === 'function' && roomById(id); return r ? r.name : id || 'ห้องหลัก'; };
  const modelName = (m) => String(m || '').replace(/^claude-/, '').replace(/-(\d+)-(\d+)$/, ' $1.$2').replace(/-(\d+)$/, ' $1');

  function dlg() {
    let d = document.getElementById('tokDlg'); if (d) return d;
    d = document.createElement('div'); d.id = 'tokDlg'; d.className = 'hidden';
    d.innerHTML = `<div class="sbox tokbox"><div class="mhead"><b>🧮 การใช้ token</b>
      <select class="tokRange" title="ช่วงเวลา">${RANGES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      <select class="tokRoom" title="ห้อง"></select>
      <button type="button" class="tokRe" title="อ่านไฟล์แชทใหม่">↻</button><button type="button" class="icon tokX">✕</button></div>
      <div class="tokbody"></div></div>`;
    document.body.appendChild(d);
    const close = () => { d.classList.add('hidden'); clearTimeout(S.timer); };
    d.querySelector('.tokX').onclick = close;
    d.onclick = (e) => { if (e.target === d) close(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !d.classList.contains('hidden')) close(); });
    d.querySelector('.tokRange').onchange = (e) => { S.days = +e.target.value; load(); };
    d.querySelector('.tokRoom').onchange = (e) => { S.room = e.target.value; load(); };
    d.querySelector('.tokRe').onclick = async () => { await fetch('/api/tokens/rescan', { method: 'POST' }); load(); };
    d.addEventListener('click', (e) => {
      const g = e.target.closest('[data-tokg]'); if (g) { S.group = g.dataset.tokg; load(); return; }
      const row = e.target.closest('[data-tokchat]'); if (row) openChat(row.dataset.tokchat, row.dataset.toktask);
      const rr = e.target.closest('[data-tokroom]'); if (rr) { S.room = rr.dataset.tokroom; S.group = 'chat'; d.querySelector('.tokRoom').value = S.room; load(); }
    });
    return d;
  }
  function openChat(sid, tid) {
    if (state.chats && state.chats.some((c) => c.id === sid) && typeof openChatView === 'function') return openChatView('chat', sid);
    const t = tid && state.tasks.find((x) => x.id === tid);
    if (t) { document.getElementById('tokDlg').classList.add('hidden'); openRoom(t.room); setTimeout(() => expandTask(typeof rootOf === 'function' ? rootOf(t) : t.id), 400); return; }
    toast('แชทนี้เปิดในออฟฟิศไม่ได้ (อยู่นอกโฟลเดอร์ออฟฟิศ หรือเก่าเกิน 14 วัน)');
  }

  async function load() {
    const d = dlg(), body = d.querySelector('.tokbody');
    clearTimeout(S.timer);
    const q = new URLSearchParams({ days: S.days, group: S.group, room: S.room });
    let r; try { r = await (await fetch('/api/tokens?' + q)).json(); } catch (e) { body.innerHTML = `<p class="muted">โหลดไม่ได้: ${esc(e.message)}</p>`; return; }
    if (r.scanning) {
      const p = r.progress || {};
      body.innerHTML = `<p class="muted tokwait">⏳ กำลังอ่านไฟล์แชท ${p.done || 0}/${p.total || '?'} ไฟล์… (ครั้งแรกใช้เวลาสักครู่ ครั้งต่อไปเร็ว)</p>`;
      S.timer = setTimeout(load, 1500); return;
    }
    S.data = r; render();
  }
  function bar(v, max) { return `<span class="tokbar"><i style="width:${max ? Math.max(1, (v / max) * 100).toFixed(1) : 0}%"></i></span>`; }
  function render() {
    const d = dlg(), r = S.data, t = r.total, body = d.querySelector('.tokbody');
    const rs = d.querySelector('.tokRoom');
    rs.innerHTML = '<option value="">ทุกห้อง</option>' + (state.rooms || []).map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
    rs.value = S.room; d.querySelector('.tokRange').value = String(S.days);
    const inAll = t.in + t.cw5 + t.cw1;
    let h = `<div class="tokcards">
      <div><small>ราคาเทียบ API</small><b>${fmtC(t.cost)}</b></div>
      <div><small>คำตอบของ AI</small><b>${fmtN(t.n)}</b></div>
      <div title="token ที่ AI เขียนออกมา (รวมการคิด)"><small>Output</small><b>${fmtN(t.out)}</b></div>
      <div title="input ใหม่ + เขียนลง cache"><small>Input + เขียน cache</small><b>${fmtN(inAll)}</b></div>
      <div title="อ่านประวัติแชทซ้ำจาก cache (ถูกกว่า input ปกติมาก แต่จำนวนเยอะ)"><small>อ่าน cache</small><b>${fmtN(t.cr)}</b></div>
    </div>
    <p class="muted toknote">${esc(r.from)} ถึง ${esc(r.to)}${S.room ? ' · ห้อง ' + esc(roomName(S.room)) : ''} · token เป็นตัวเลขจริงจากไฟล์แชท · ราคาคิดตามราคา API (ถ้าใช้แพ็กเกจรายเดือน ไม่ได้จ่ายตามนี้ ใช้ดูว่าส่วนไหนกินเยอะ)${r.since ? ' · มีข้อมูลตั้งแต่ ' + esc(r.since) : ''}${r.kept ? ` · รวมแชทที่ Claude ลบไฟล์ไปแล้ว ${r.kept} แชท (เก็บไว้แค่ตัวเลข)` : ''}${t.unpriced ? ` · ไม่มีราคาของ ${fmtN(t.unpriced)} token (AI ภายนอก)` : ''}</p>
    <div class="toktabs">${GROUPS.map(([k, l]) => `<button type="button" data-tokg="${k}" class="${S.group === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const rows = r.rows || [];
    if (!rows.length) h += '<p class="muted">ไม่มีการใช้งานในช่วงนี้</p>';
    else if (S.group === 'file') {
      const max = Math.max(...rows.map((x) => x.readTok + x.writeTok));
      h += `<p class="muted toknote">≈ ประมาณจากขนาดเนื้อหา · "อ่าน" = เนื้อหาไฟล์ที่ถูกโหลดเข้า context (อยู่ในประวัติแชทต่อไปอีกหลายคำตอบ) · "เขียน" = ที่ AI เขียนลงไฟล์</p>
      <table class="toktbl"><tr><th>ไฟล์</th><th>อ่าน</th><th>≈ token อ่าน</th><th>เขียน</th><th>≈ token เขียน</th><th>แชท</th><th></th></tr>
      ${rows.map((x) => `<tr title="${esc(x.label)}"><td class="tokname">${esc(x.label.split(/[\\/]/).slice(-2).join('/'))}<small>${esc(x.label)}</small></td><td>${x.reads}×</td><td>${fmtN(x.readTok)}</td><td>${x.writes}×</td><td>${fmtN(x.writeTok)}</td><td>${x.chats}</td><td>${bar(x.readTok + x.writeTok, max)}</td></tr>`).join('')}</table>`;
    } else {
      const max = Math.max(...rows.map((x) => x.cost)) || 1;
      const head = S.group === 'chat' ? '<th>แชท</th><th>ห้อง</th>' : S.group === 'room' ? '<th>ห้อง</th>' : S.group === 'day' ? '<th>วัน</th>' : '<th>โมเดล</th>';
      const list = S.group === 'day' ? [...rows].sort((a, b) => (a.key < b.key ? 1 : -1)) : rows;
      h += `<table class="toktbl"><tr>${head}<th>คำตอบ</th><th>Output</th><th>Input+เขียน</th><th>อ่าน cache</th><th>ราคา</th><th>%</th></tr>
      ${list.map((x) => {
        const name = S.group === 'chat' ? `<td class="tokname tokclick" data-tokchat="${esc(x.key)}" data-toktask="${esc(x.task || '')}" title="คลิกเพื่อเปิดแชท">${x.task ? '🏢 ' : ''}${esc(x.label)}</td><td class="tokclick" data-tokroom="${esc(x.room ?? '')}">${esc(roomName(x.room))}</td>`
          : S.group === 'room' ? `<td class="tokname tokclick" data-tokroom="${esc(x.key === '(นอกออฟฟิศ)' ? '' : x.key)}" title="ดูแชทในห้องนี้">${esc(x.key === '(นอกออฟฟิศ)' ? 'นอกโฟลเดอร์ออฟฟิศ' : roomName(x.key))}</td>`
          : S.group === 'model' ? `<td class="tokname">${esc(modelName(x.label))}${x.priced ? '' : ' <small>(ไม่มีราคา)</small>'}</td>`
          : `<td class="tokname">${esc(x.label)}</td>`;
        return `<tr>${name}<td>${fmtN(x.n)}</td><td>${fmtN(x.out)}</td><td>${fmtN(x.in + x.cw5 + x.cw1)}</td><td>${fmtN(x.cr)}</td><td><b>${fmtC(x.cost)}</b></td><td>${bar(x.cost, max)}<small>${t.cost ? ((x.cost / t.cost) * 100).toFixed(0) : 0}%</small></td></tr>`;
      }).join('')}</table>`;
      if (S.group === 'chat' && rows[0] && t.cost && rows[0].cost / t.cost > 0.15) h += `<p class="toktip">💡 แชทที่ยาวมากจะกิน cache สูงขึ้นทุกคำตอบ เพราะต้องอ่านประวัติทั้งหมดซ้ำ — ถ้าเปลี่ยนเรื่องคุย เริ่มแชทใหม่จะประหยัดกว่า</p>`;
    }
    body.innerHTML = h;
  }
  window.TokenReport = { open() { dlg().classList.remove('hidden'); load(); } };
  const btn = document.getElementById('btnTokens'); if (btn) btn.onclick = () => TokenReport.open();
})();
