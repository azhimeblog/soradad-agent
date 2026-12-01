// ===== 📝 ไฟล์ที่งานแก้ไป (แท็บเช็คงาน) · 🔍 เทียบก่อน/หลัง · ↩️ ย้อนกลับ =====
// ข้อมูลมาจาก t.changes ที่เซิร์ฟเวอร์สรุปไว้ตอนจบงาน (changes.js) — งานแบบอ่านอย่างเดียว/วางแผนไม่มีรายการนี้
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const KIND = { add: ['＋', 'ไฟล์ใหม่'], mod: ['✎', 'แก้'], del: ['－', 'ลบ'] };

  function fileRow(t, c, i) {
    const [ic, label] = KIND[c.k] || ['?', c.k];
    const canUndo = !c.undone && (c.b || c.k === 'add');
    const canView = c.k !== 'del' || c.b;
    const why = c.k !== 'add' && !c.b ? 'ไม่มีสำเนาเดิม (แก้ผ่านคำสั่ง หรือไฟล์ใหญ่เกิน 5 MB) — ย้อนอัตโนมัติไม่ได้' : '';
    return `<li class="chg-${c.k}${c.undone ? ' undone' : ''}" title="${esc(c.abs || c.p)}">
      <span class="chgk" title="${label}">${ic}</span><code>${esc(c.p)}</code>
      ${c.undone ? '<small class="muted">↩️ ย้อนแล้ว</small>' : ''}
      <span class="chgb">${canView ? `<button data-chg-view="${t.id}:${i}" title="เทียบก่อน/หลัง">🔍</button>` : ''}${canUndo ? `<button data-chg-undo="${t.id}:${i}" title="${c.k === 'add' ? 'เอาไฟล์ใหม่นี้ออก' : 'ย้อนกลับเป็นก่อนงานนี้'}">↩️</button>` : why ? `<span class="muted" title="${why}">—</span>` : ''}</span></li>`;
  }
  // thread = งานทั้งหมดในเธรด (สั่ง + คุยต่อ) เรียงเก่า → ใหม่
  function html(thread) {
    const withChg = thread.filter((t) => Array.isArray(t.changes));
    if (!withChg.length) return '';
    const multi = withChg.length > 1;
    const total = withChg.reduce((n, t) => n + t.changes.length, 0);
    let out = `<div class="chgbox"><div class="chghead"><b>📝 ไฟล์ที่งานนี้แก้ (${total})</b></div>`;
    withChg.forEach((t, k) => {
      const undoable = t.changes.filter((c) => !c.undone && (c.b || c.k === 'add')).length;
      out += `<div class="chgtask">${multi ? `<div class="chgsub">ครั้งที่ ${thread.indexOf(t) + 1} · ${esc((t.prompt || '').replace(/\s+/g, ' ').slice(0, 60))}</div>` : ''}`;
      if (!t.changes.length) out += '<div class="muted chgnone">ไม่มีไฟล์ถูกเพิ่ม/แก้/ลบ</div>';
      else {
        out += `<ul class="chglist">${t.changes.map((c, i) => fileRow(t, c, i)).join('')}</ul>`;
        if (t.changesMore) out += `<div class="muted chgnone">…และอีก ${t.changesMore} ไฟล์</div>`;
        if (undoable > 1) out += `<button class="chgall" data-chg-all="${t.id}">↩️ ย้อนทั้งหมด (${undoable} ไฟล์)</button>`;
      }
      if (t.changesPartial) out += '<div class="muted chgnone">⚠️ โฟลเดอร์ใหญ่มาก ตรวจได้ไม่ครบทุกไฟล์</div>';
      out += '</div>';
      void k;
    });
    return out + '</div>';
  }

  // ---------- เทียบก่อน/หลัง (บรรทัดต่อบรรทัด) ----------
  function lineDiff(a, b) {
    let s = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++;
    let e = 0; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
    const A = a.slice(s, a.length - e), B = b.slice(s, b.length - e), ops = [];
    for (let i = 0; i < s; i++) ops.push([' ', a[i]]);
    if (A.length * B.length > 4e6) { A.forEach((x) => ops.push(['-', x])); B.forEach((x) => ops.push(['+', x])); }
    else {
      const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
      let i = 0, j = 0;
      while (i < n && j < m) { if (A[i] === B[j]) { ops.push([' ', A[i]]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) ops.push(['-', A[i++]]); else ops.push(['+', B[j++]]); }
      while (i < n) ops.push(['-', A[i++]]); while (j < m) ops.push(['+', B[j++]]);
    }
    for (let i = a.length - e; i < a.length; i++) ops.push([' ', a[i]]);
    return ops;
  }
  function diffHTML(before, after) {
    const ops = lineDiff((before ?? '').split(/\r?\n/), (after ?? '').split(/\r?\n/));
    const keep = new Array(ops.length).fill(false);
    ops.forEach((o, i) => { if (o[0] !== ' ') for (let k = Math.max(0, i - 3); k <= Math.min(ops.length - 1, i + 3); k++) keep[k] = true; });
    let out = '', gap = false, add = 0, del = 0;
    ops.forEach((o, i) => {
      if (o[0] === '+') add++; else if (o[0] === '-') del++;
      if (!keep[i]) { if (!gap) { out += '<div class="dl gap">⋯</div>'; gap = true; } return; }
      gap = false;
      out += `<div class="dl ${o[0] === '+' ? 'add' : o[0] === '-' ? 'del' : ''}"><span>${o[0] === ' ' ? '&nbsp;' : o[0]}</span>${esc(o[1]) || '&nbsp;'}</div>`;
    });
    return { html: out || '<div class="muted">ไม่มีความต่าง</div>', add, del };
  }
  function dlg() {
    let d = document.getElementById('chgDlg');
    if (d) return d;
    d = document.createElement('div'); d.id = 'chgDlg'; d.className = 'hidden';
    d.innerHTML = '<div class="sbox chgdbox"><div class="mhead"><b class="chgdt"></b><span class="chgds"></span><button type="button" class="chgdu"></button><button type="button" class="icon chgdc">✕</button></div><div class="chgdb"></div></div>';
    document.body.appendChild(d);
    const close = () => d.classList.add('hidden');
    d.querySelector('.chgdc').onclick = close;
    d.onclick = (e) => { if (e.target === d) close(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !d.classList.contains('hidden')) close(); });
    return d;
  }
  async function view(tid, i) {
    const d = dlg(), t = state.tasks.find((x) => x.id === tid), c = t && t.changes && t.changes[i];
    d.querySelector('.chgdt').textContent = (KIND[c ? c.k : 'mod'] || [''])[0] + ' ' + (c ? c.p : '');
    d.querySelector('.chgds').textContent = '';
    d.querySelector('.chgdb').innerHTML = '<p class="muted">กำลังโหลด…</p>';
    const u = d.querySelector('.chgdu');
    u.classList.toggle('hidden', !c || c.undone || !(c.b || c.k === 'add'));
    u.textContent = c && c.k === 'add' ? '↩️ เอาไฟล์นี้ออก' : '↩️ ย้อนไฟล์นี้';
    u.onclick = () => undo(tid, i).then((ok) => ok && d.classList.add('hidden'));
    d.classList.remove('hidden');
    try {
      const r = await api(`/api/tasks/${tid}/changes/${i}`);
      let body = '';
      if (r.changedSince) body += '<p class="chgwarn">⚠️ ไฟล์นี้ถูกแก้อีกหลังงานนี้จบ — ด้านขวาคือเนื้อหาปัจจุบัน</p>';
      if (r.binary) body += '<p class="muted">ไฟล์นี้ไม่ใช่ข้อความ (เช่น รูป/ไฟล์ Office) เทียบทีละบรรทัดไม่ได้ — เปิดดูไฟล์จริงได้จากแท็บ 📁 ไฟล์</p>';
      else if (!r.hasBefore && r.k !== 'add') body += '<p class="muted">ไม่มีสำเนาก่อนแก้ของไฟล์นี้ — แสดงได้แค่เนื้อหาปัจจุบัน</p><pre class="chgpre">' + esc(r.after || '') + '</pre>';
      else {
        const x = diffHTML(r.k === 'add' ? '' : r.before, r.k === 'del' ? '' : r.after);
        d.querySelector('.chgds').textContent = ` +${x.add} −${x.del} บรรทัด`;
        body += `<div class="chgdiff">${x.html}</div>`;
      }
      d.querySelector('.chgdb').innerHTML = body;
    } catch (e) { d.querySelector('.chgdb').innerHTML = `<p class="muted">เปิดไม่ได้: ${esc(e.message)}</p>`; }
  }
  // api() ของแอปโยน error ตามข้อความจากเซิร์ฟเวอร์ — ใช้ fetch เองเพื่ออ่านสถานะ 409 (ไฟล์ถูกแก้ทีหลัง)
  async function post(url, body) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    let j = {}; try { j = await r.json(); } catch {}
    return { status: r.status, ...j };
  }
  function refresh(task) {
    if (task && typeof upsertTask === 'function') upsertTask(task);
    if (state.tab === 'check' && typeof renderTaskList === 'function') {
      const root = task && typeof rootOf === 'function' ? rootOf(task) : null;
      renderTaskList(); if (root) expandTask(root);
    }
  }
  async function undo(tid, i) {
    const t = state.tasks.find((x) => x.id === tid), c = t && t.changes && t.changes[i]; if (!c) return false;
    const q = c.k === 'add' ? `เอาไฟล์ใหม่ "${c.p}" ที่งานนี้สร้างออก?\n(ไฟล์จะถูกย้ายไปเก็บในข้อมูลของออฟฟิศ ไม่ได้ลบถาวร)` : `ย้อน "${c.p}" กลับเป็นก่อนงานนี้?\n(เนื้อหาปัจจุบันจะถูกเก็บสำรองไว้ก่อน)`;
    if (!confirm(q)) return false;
    let r = await post(`/api/tasks/${tid}/changes/${i}/undo`);
    if (r.status === 409 && confirm(`${r.error}\n\nย้อนทับเลยไหม?`)) r = await post(`/api/tasks/${tid}/changes/${i}/undo`, { force: true });
    if (r.status !== 200) { if (r.status !== 409) toast('ย้อนไม่ได้: ' + (r.error || r.status)); return false; }
    toast('↩️ ย้อนแล้ว: ' + c.p); refresh(r.task); return true;
  }
  async function undoAll(tid) {
    const t = state.tasks.find((x) => x.id === tid); if (!t) return;
    const n = t.changes.filter((c) => !c.undone && (c.b || c.k === 'add')).length;
    if (!confirm(`ย้อนไฟล์ทั้งหมด ${n} ไฟล์ของงานนี้กลับเป็นก่อนงาน?\n(ไฟล์ใหม่ที่งานสร้างจะถูกย้ายออก · เนื้อหาปัจจุบันถูกเก็บสำรองไว้ก่อน)`)) return;
    let r = await post(`/api/tasks/${tid}/changes/all/undo`);
    const conflicts = (r.failed || []).filter((f) => f.code === 409);
    if (conflicts.length && confirm(`${conflicts.length} ไฟล์ถูกแก้อีกหลังงานจบ:\n${conflicts.slice(0, 8).map((f) => '• ' + f.p).join('\n')}\n\nย้อนทับไฟล์เหล่านี้ด้วยไหม?`)) r = await post(`/api/tasks/${tid}/changes/all/undo`, { force: true });
    const left = (r.failed || []).length;
    toast(`↩️ ย้อนแล้ว ${(r.done || []).length} ไฟล์${left ? ` · ข้าม ${left} ไฟล์` : ''}`);
    refresh(r.task);
  }
  document.addEventListener('click', (e) => {
    const v = e.target.closest('[data-chg-view]'), u = e.target.closest('[data-chg-undo]'), a = e.target.closest('[data-chg-all]');
    if (v) { const [tid, i] = v.dataset.chgView.split(':'); view(tid, +i); }
    else if (u) { const [tid, i] = u.dataset.chgUndo.split(':'); undo(tid, +i); }
    else if (a) undoAll(a.dataset.chgAll);
  });
  window.Changes = { html };
})();
