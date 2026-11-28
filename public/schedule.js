// ===== ⏰ งานตั้งเวลา + 🕒 คิวงาน =====
// ปุ่ม ⏰ บนแถบบน = หน้าต่างจัดการ (คิว · จำนวนงานที่ทำพร้อมกัน · งานตั้งเวลาทั้งหมด) · ปุ่ม "⏰ ตั้งเวลา" ในแท็บสั่งงาน = ตั้งงานนี้ให้ทำทีหลัง/ทำประจำ
// ใช้ของจาก app.js: state, $, api, esc, toast, short, roomById, fmtTime, Attach, openRoom
(function () {
  state.schedules = []; state.queue = { max: 2, running: 0, queued: [] };
  const DAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
  const pad = (n) => String(n).padStart(2, '0');
  const dtLocal = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const when2txt = (w) => {
    if (!w) return '';
    if (w.type === 'once') return '📅 ครั้งเดียว ' + new Date(w.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
    if (w.type === 'interval') return w.every % 60 === 0 ? `🔁 ทุก ${w.every / 60} ชั่วโมง` : `🔁 ทุก ${w.every} นาที`;
    const d = w.days && w.days.length && w.days.length < 7 ? 'ทุกวัน' + w.days.slice().sort().map((x) => DAYS[x]).join(' ') : 'ทุกวัน';
    return `🔁 ${d} เวลา ${w.time} น.`;
  };
  const nextTxt = (ms) => {
    if (!ms) return '—';
    const d = ms - Date.now();
    if (d < 60e3) return 'เร็วๆ นี้';
    if (d < 3600e3) return `อีก ${Math.round(d / 60e3)} นาที`;
    if (d < 864e5) return `อีก ${Math.floor(d / 3600e3)} ชม. ${Math.round((d % 3600e3) / 60e3)} นาที`;
    return new Date(ms).toLocaleString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };
  const roomName = (id) => { const r = roomById(id); return r ? r.name : id || 'ห้องหลัก'; };

  async function load() {
    try { state.schedules = await api('/api/schedules'); } catch (e) {}
    try { state.queue = await api('/api/queue'); } catch (e) {}
    badge(); paintRoomNote(); paintMgr();
  }
  function badge() {
    const b = $('#btnSched'); if (!b) return;
    const q = state.queue.queued.length, on = state.schedules.filter((s) => s.enabled).length;
    b.innerHTML = `⏰${q ? `<span class="sbadge">${q}</span>` : ''}`;
    b.title = `งานตั้งเวลา ${on} งาน · รอคิว ${q} งาน · ทำพร้อมกันได้ ${state.queue.max} งาน`;
  }
  // แถบเล็กในแท็บสั่งงาน: ห้องนี้มีงานตั้งเวลาอะไรบ้าง
  function paintRoomNote() {
    const el = $('#schedNote'); if (!el) return;
    const mine = state.schedules.filter((s) => s.room === state.sel);
    el.innerHTML = mine.length ? `⏰ ห้องนี้มีงานตั้งเวลา ${mine.length} งาน${mine.some((s) => s.enabled) ? ` · ถัดไป ${nextTxt(Math.min(...mine.filter((s) => s.enabled && s.nextRun).map((s) => s.nextRun)))}` : ''} <a href="#" data-open>ดู/แก้</a>` : '';
    const a = el.querySelector('[data-open]'); if (a) a.onclick = (e) => { e.preventDefault(); openMgr(state.sel); };
  }

  // ---------- หน้าต่างตั้งเวลา (สร้าง/แก้) ----------
  function openEdit(s) {
    s = s || {};
    const w = s.when || { type: 'daily', time: '08:00', days: [] };
    document.getElementById('schedDlg')?.remove();
    const dlg = document.createElement('div'); dlg.id = 'schedDlg'; dlg.className = 'schedOverlay';
    const roomsOpt = state.rooms.map((r) => `<option value="${esc(r.id)}" ${r.id === (s.room ?? state.sel ?? '') ? 'selected' : ''}>${esc(r.name)} — ${esc(r.agent.name)}</option>`).join('');
    const every = w.type === 'interval' ? w.every : 60;
    dlg.innerHTML = `<div class="sbox schedBox"><div class="mhead"><b>⏰ ${s.id ? 'แก้งานตั้งเวลา' : 'ตั้งเวลางาน'}</b><span style="flex:1"></span><button class="icon" data-x>✕</button></div>
      <div class="schedBody">
        <label>ชื่องาน <input id="sdName" value="${esc(s.name || '')}" placeholder="เช่น สรุปยอดขายเมื่อวาน"></label>
        <label>ห้อง/แผนก <select id="sdRoom">${roomsOpt}</select></label>
        <label>งานที่จะสั่ง <textarea id="sdPrompt" rows="4" placeholder="พิมพ์งาน…">${esc(s.prompt || '')}</textarea></label>
        <label>ให้ AI ตัวไหนทำ <select id="sdEngine"><option value="">🤖 ตามค่าประจำห้อง</option>${(state.engines.list || []).map((e) => `<option value="${e.id}" ${e.id === s.engine ? 'selected' : ''} ${e.installed ? '' : 'disabled'}>${e.icon} ${esc(e.name)}${e.installed ? '' : ' (ยังไม่ได้ติดตั้ง)'}</option>`).join('')}</select></label>
        <label>โมเดล <span id="sdModelWrap"></span></label>
        <label>สิทธิ์ <select id="sdMode"><option value="read">👀 อ่าน/วิเคราะห์อย่างเดียว</option><option value="edit">✏️ สร้าง/แก้ไฟล์ได้</option><option value="full">🔓 สิทธิ์เต็ม</option></select></label>
        <fieldset class="sdWhen"><legend>ทำเมื่อไหร่</legend>
          <label class="opt"><input type="radio" name="sdType" value="daily"> 🔁 ประจำ เวลา <input type="time" id="sdTime" value="${esc(w.time || '08:00')}"></label>
          <div class="sdDays">${DAYS.map((d, i) => `<label><input type="checkbox" value="${i}" ${(w.days || []).includes(i) ? 'checked' : ''}> ${d}</label>`).join('')}<small class="muted">ไม่ติ๊กเลย = ทุกวัน</small></div>
          <label class="opt"><input type="radio" name="sdType" value="interval"> 🔁 ทุกๆ <input type="number" id="sdEvery" min="1" value="${every % 60 === 0 ? every / 60 : every}" style="width:70px"> <select id="sdUnit"><option value="60" ${every % 60 === 0 ? 'selected' : ''}>ชั่วโมง</option><option value="1" ${every % 60 !== 0 ? 'selected' : ''}>นาที</option></select> <small class="muted">(อย่างน้อย 15 นาที)</small></label>
          <label class="opt"><input type="radio" name="sdType" value="once"> 📅 ครั้งเดียว <input type="datetime-local" id="sdAt" value="${dtLocal(w.type === 'once' ? w.at : Date.now() + 3600e3)}"></label>
        </fieldset>
        <label class="chk"><input type="checkbox" id="sdOn" ${s.enabled === false ? '' : 'checked'}> เปิดใช้งาน</label>
        <p class="muted" style="font-size:12px;margin:0">ถ้าเครื่องปิดอยู่ตอนถึงเวลา น้องจะทำทันทีครั้งเดียวตอนเปิดแอป · ถ้ารอบก่อนยังไม่เสร็จจะข้ามรอบนั้น · งานเข้าคิวเหมือนงานปกติ</p>
        <div class="row"><span style="flex:1"></span><button data-x>ยกเลิก</button><button class="primary" id="sdSave">💾 บันทึก</button></div>
      </div></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#sdMode').value = s.mode || 'read';
    const paintModel = async () => {
      const eng = dlg.querySelector('#sdEngine').value, w = dlg.querySelector('#sdModelWrap');
      if (!eng) { w.innerHTML = '<small class="muted">ใช้โมเดลประจำห้อง (เลือก AI ก่อนถ้าจะระบุโมเดล)</small>'; return; }
      w.innerHTML = '<small class="muted">กำลังโหลดรายชื่อโมเดล…</small>';
      await modelsOf(eng);
      w.innerHTML = modelSelectHTML(eng, eng === s.engine ? s.model || '' : '', 'sdModel', '⚙️ ค่าเริ่มต้นของ AI');
    };
    dlg.querySelector('#sdEngine').onchange = paintModel; paintModel();
    dlg.querySelector(`input[name=sdType][value=${w.type}]`).checked = true;
    dlg.onclick = (e) => { if (e.target === dlg || e.target.closest('[data-x]')) dlg.remove(); };
    dlg.querySelector('#sdSave').onclick = async () => {
      const type = dlg.querySelector('input[name=sdType]:checked').value;
      const when = type === 'once' ? { type, at: new Date(dlg.querySelector('#sdAt').value).getTime() }
        : type === 'interval' ? { type, every: Math.round(Number(dlg.querySelector('#sdEvery').value) * Number(dlg.querySelector('#sdUnit').value)) }
          : { type, time: dlg.querySelector('#sdTime').value, days: [...dlg.querySelectorAll('.sdDays input:checked')].map((x) => +x.value) };
      if (type === 'interval' && when.every < 15) return toast('ตั้งถี่สุดได้ทุก 15 นาที');
      try {
        const r = await api('/api/schedules', { body: { id: s.id, name: dlg.querySelector('#sdName').value, room: dlg.querySelector('#sdRoom').value, prompt: dlg.querySelector('#sdPrompt').value, mode: dlg.querySelector('#sdMode').value, engine: dlg.querySelector('#sdEngine').value, model: dlg.querySelector('#sdModel') ? dlg.querySelector('#sdModel').value : '', when, enabled: dlg.querySelector('#sdOn').checked } });
        dlg.remove();
        toast(`ตั้งเวลาแล้ว ⏰ ${r.nextRun ? 'ทำครั้งถัดไป ' + nextTxt(r.nextRun) : ''}`);
        if (s._fromTask) { $('#tPrompt').value = ''; }
        load();
      } catch (e) { toast('บันทึกไม่ได้: ' + e.message); }
    };
  }

  // ---------- หน้าต่างจัดการ: คิว + งานตั้งเวลา ----------
  let mgrFilter = null;
  function openMgr(room) {
    mgrFilter = room ?? null;
    document.getElementById('schedMgr')?.remove();
    const m = document.createElement('div'); m.id = 'schedMgr'; m.className = 'schedOverlay';
    m.innerHTML = `<div class="sbox mgrBox"><div class="mhead"><b>⏰ ตารางงาน & คิว</b><span style="flex:1"></span><button id="smNew" class="primary">＋ ตั้งเวลางานใหม่</button><button class="icon" data-x>✕</button></div><div class="mgrBody" id="mgrBody"></div></div>`;
    document.body.appendChild(m);
    m.onclick = (e) => { if (e.target === m || e.target.closest('[data-x]')) m.remove(); };
    m.querySelector('#smNew').onclick = () => openEdit({ room: mgrFilter ?? state.sel ?? '' });
    paintMgr();
  }
  function paintMgr() {
    const body = $('#mgrBody'); if (!body) return;
    const qTasks = state.queue.queued.map((id) => state.tasks.find((t) => t.id === id)).filter(Boolean);
    const runTasks = state.tasks.filter((t) => t.status === 'running');
    const list = state.schedules.filter((s) => mgrFilter === null || s.room === mgrFilter).sort((a, b) => (a.enabled === b.enabled ? (a.nextRun || 9e15) - (b.nextRun || 9e15) : a.enabled ? -1 : 1));
    const day = new Date(); day.setHours(0, 0, 0, 0);
    const today = state.tasks.filter((t) => t.endedAt >= day.getTime());
    const cost = today.reduce((a, t) => a + (typeof t.cost === 'number' ? t.cost : 0), 0);
    const tok = today.reduce((a, t) => a + (t.tokens ? (t.tokens.total_tokens || (t.tokens.input_tokens || 0) + (t.tokens.output_tokens || 0)) : 0), 0);
    const byEng = {}; for (const t of today) byEng[t.engine || 'claude'] = (byEng[t.engine || 'claude'] || 0) + 1;
    body.innerHTML = `<section class="usageBox"><h4>📊 วันนี้</h4><div>งานจบ <b>${today.length}</b> งาน · ${Object.entries(byEng).map(([e, n]) => engOf(e).icon + ' ' + esc(engOf(e).name) + ' ' + n).join(' · ') || '—'}<br>Claude 💲<b>${cost.toFixed(2)}</b> (ประมาณค่าที่ Claude Code รายงาน) · AI อื่น 🔢 <b>${tok >= 1000 ? (tok / 1000).toFixed(1) + 'k' : tok}</b> โทเคน</div></section>
      <section><h4>🕒 คิวงาน</h4>
        <div class="qrow">กำลังทำ <b>${runTasks.length}</b> · รอคิว <b>${qTasks.length}</b> · ให้ทำพร้อมกันได้สูงสุด
          <select id="qMax">${[1, 2, 3, 4, 5, 6, 8, 10].map((n) => `<option ${n === state.queue.max ? 'selected' : ''}>${n}</option>`).join('')}</select> งาน
          <small class="muted">— ยิ่งเยอะยิ่งเสร็จเร็ว แต่ติดลิมิตบัญชีเร็วขึ้น · ห้องเดียวกันทำทีละงานเสมอ</small></div>
        ${runTasks.length || qTasks.length ? `<ul class="qlist">${runTasks.map((t) => `<li><span class="pill running">⏳ กำลังทำ</span> <b>${esc(roomName(t.room))}</b> ${esc(short(t.prompt, 60))}</li>`).join('')}
          ${qTasks.map((t, i) => `<li><span class="pill queued">🕒 #${i + 1}</span> <b>${esc(roomName(t.room))}</b> ${t.scheduleName ? '⏰ ' : ''}${esc(short(t.prompt, 60))}<span style="flex:1"></span>${i ? `<button data-first="${t.id}" title="ย้ายไปหัวคิว">⏫</button>` : ''}<button data-cancel="${t.id}" title="ยกเลิก">✕</button></li>`).join('')}</ul>` : '<p class="muted">ว่าง — ไม่มีงานรอคิว</p>'}
      </section>
      <section><h4>⏰ งานตั้งเวลา${mgrFilter !== null ? ` · ห้อง ${esc(roomName(mgrFilter))} <a href="#" id="smAll">ดูทุกห้อง</a>` : ''}</h4>
        ${list.length ? `<ul class="slist">${list.map((s) => `<li class="${s.enabled ? '' : 'off'}">
          <div class="st"><b>${esc(s.name)}</b> <small>📁 ${esc(roomName(s.room))} · ${s.engine ? engOf(s.engine).icon + ' ' + esc(engOf(s.engine).name) + (s.model ? ' · ' + esc(s.model) : '') + ' · ' : ''}${s.mode === 'full' ? '🔓' : s.mode === 'edit' ? '✏️' : '👀'}</small></div>
          <div class="sw">${when2txt(s.when)}</div>
          <div class="sn">${s.enabled ? `ถัดไป: <b>${nextTxt(s.nextRun)}</b>` : '⏸ ปิดอยู่'}${s.lastRun ? ` · ล่าสุด ${fmtTime(s.lastRun)}` : ''}${s.runs ? ` · ทำไปแล้ว ${s.runs} ครั้ง` : ''}${s.lastError ? ` · <span class="serr">⚠️ ${esc(s.lastError)}</span>` : ''}</div>
          <div class="sp" title="${esc(s.prompt)}">${esc(short(s.prompt, 120))}</div>
          <div class="sa"><button data-toggle="${s.id}">${s.enabled ? '⏸ ปิด' : '▶ เปิด'}</button><button data-run="${s.id}">⚡ ทำเลยตอนนี้</button><button data-edit="${s.id}">✏️ แก้</button><button data-del="${s.id}" class="danger">🗑</button></div></li>`).join('')}</ul>`
        : '<p class="muted">ยังไม่มีงานตั้งเวลา — กด "＋ ตั้งเวลางานใหม่" หรือพิมพ์งานในแท็บสั่งงานแล้วกด ⏰ ตั้งเวลา</p>'}
      </section>`;
    const on = (sel, fn) => body.querySelectorAll(sel).forEach((b) => b.onclick = fn);
    body.querySelector('#qMax').onchange = (e) => api('/api/queue', { body: { max: +e.target.value } }).then((q) => { state.queue = q; badge(); toast(`ให้ทำพร้อมกันได้ ${q.max} งาน`); });
    const all = body.querySelector('#smAll'); if (all) all.onclick = (e) => { e.preventDefault(); mgrFilter = null; paintMgr(); };
    on('[data-first]', (e) => api(`/api/queue/${e.currentTarget.dataset.first}/first`, { body: {} }));
    on('[data-cancel]', (e) => api(`/api/tasks/${e.currentTarget.dataset.cancel}/stop`, { body: {} }));
    on('[data-toggle]', (e) => api(`/api/schedules/${e.currentTarget.dataset.toggle}/toggle`, { body: {} }).catch((err) => toast(err.message)));
    on('[data-run]', (e) => api(`/api/schedules/${e.currentTarget.dataset.run}/run`, { body: {} }).then(() => toast('สั่งให้ทำแล้ว — เข้าคิวเรียบร้อย 🚀')));
    on('[data-edit]', (e) => openEdit(state.schedules.find((s) => s.id === e.currentTarget.dataset.edit)));
    on('[data-del]', (e) => { const s = state.schedules.find((x) => x.id === e.currentTarget.dataset.del); if (s && confirm(`ลบงานตั้งเวลา "${s.name}"?`)) api(`/api/schedules/${s.id}/delete`, { body: {} }); });
  }

  // ปุ่มในแท็บสั่งงาน: เอางานที่พิมพ์อยู่ไปตั้งเวลา
  const tb = $('#tSched');
  if (tb) tb.onclick = () => {
    const text = Attach.take('task', $('#tPrompt').value);
    if (text == null) return;
    openEdit({ room: state.sel ?? '', prompt: text, mode: document.querySelector('input[name=mode]:checked').value, engine: state.taskEngine[state.sel] || '', _fromTask: true });
  };
  const top = $('#btnSched'); if (top) top.onclick = () => openMgr(null);

  window.onSchedEvent = (ev) => {
    if (ev.type === 'schedules') state.schedules = ev.schedules;
    if (ev.type === 'queue') state.queue = ev.queue;
    badge(); paintRoomNote(); paintMgr();
  };
  window.Sched = { openEdit, openMgr, paintRoomNote, load };
  // ข้อความ "ถัดไปอีก x นาที" ให้สดอยู่เสมอ
  setInterval(() => { paintRoomNote(); if ($('#mgrBody') && !document.querySelector('#schedMgr select:focus')) paintMgr(); }, 30000);
  const wait = setInterval(() => { if (state.rooms && state.rooms.length) { clearInterval(wait); load(); } }, 300);
})();
