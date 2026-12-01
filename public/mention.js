// ===== @แชท: พิมพ์ @ ในช่องสั่งงาน/ตอบแชท เพื่ออ้างถึงแชท Claude หรืองานในออฟฟิศอื่น =====
// ในช่องพิมพ์จะเห็นเป็น "@ชื่อแชท" — ตอนส่ง api() เรียก Mention.encode() เปลี่ยนเป็น @[ชื่อ](chat:<id>) ให้เซิร์ฟเวอร์แนบเนื้อหาแชทนั้นไปให้น้องอ่าน
// ใช้ของจาก app.js: state, esc, $, fmtTime, roomById, short
(function () {
  const FIELDS = '[data-attkey], #tPrompt, #qbText, #tbPrompt, #cvText, .replyBox textarea, .tReply textarea';
  const reg = new Map(); // label -> { kind, id }
  let pop = null, cur = null; // cur = { el, start, items, sel }

  const cleanLabel = (s) => String(s || '').replace(/[\[\]()@\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || 'ไม่มีชื่อ';
  function labelFor(kind, id, title) {
    let base = cleanLabel(title), label = base, n = 2;
    while (reg.has(label) && reg.get(label).id !== id) label = `${base} (${n++})`;
    reg.set(label, { kind, id });
    return label;
  }

  // 📰 สรุปกิจกรรมทั้งวัน (ทุกแชท + งานในออฟฟิศ) — เซิร์ฟเวอร์สร้างให้ตอนงานเริ่ม (digest.js)
  const DIGESTS = [
    { kind: 'digest', id: 'today', title: 'กิจกรรมวันนี้', sub: '📰 ทุกแชทและงานในออฟฟิศของวันนี้ — ใช้สรุปงานประจำวัน', icon: '📰' },
    { kind: 'digest', id: 'yesterday', title: 'กิจกรรมเมื่อวาน', sub: '📰 ทุกแชทและงานในออฟฟิศของเมื่อวาน', icon: '🗓️' },
  ];
  for (const d of DIGESTS) reg.set(d.title, { kind: d.kind, id: d.id });
  function candidates(q) {
    q = q.toLowerCase();
    const roomName = (id) => { const r = typeof roomById === 'function' ? roomById(id) : null; return r ? r.name : id || ''; };
    const rank = { working: 0, waiting: 1, idle: 2 };
    const chats = (state.chats || []).slice().sort((a, b) => (rank[a.state] ?? 3) - (rank[b.state] ?? 3) || b.mtime - a.mtime)
      .map((c) => ({ kind: 'chat', id: c.id, title: c.title || '(ไม่มีชื่อ)', sub: `💬 แชท · ${roomName(c.room)} · ${c.state === 'working' ? 'กำลังทำ' : c.state === 'waiting' ? 'รอคุณตอบ' : fmtTime(c.mtime)}`, icon: c.state === 'working' ? '⌨️' : c.state === 'waiting' ? '🙋' : '💬' }));
    const tasks = (state.tasks || []).filter((t) => t.status !== 'queued').slice(0, 60)
      .map((t) => ({ kind: 'task', id: t.id, title: short(String(t.prompt || '').split('\n')[0], 50), sub: `🚀 งานในออฟฟิศ · ${roomName(t.room)} · ${t.status === 'done' ? 'เสร็จ' : t.status === 'running' ? 'กำลังทำ' : t.status === 'error' ? 'ไม่สำเร็จ' : t.status} · ${fmtTime(t.createdAt)}`, icon: t.status === 'done' ? '✅' : t.status === 'running' ? '⏳' : '⚠️' }));
    const all = DIGESTS.concat(chats, tasks);
    return (q ? all.filter((x) => (x.title + ' ' + x.sub).toLowerCase().includes(q)) : all).slice(0, 12);
  }

  function close() { if (pop) pop.remove(); pop = null; cur = null; }
  function render() {
    if (!cur) return;
    if (!cur.items.length) { if (pop) pop.innerHTML = '<div class="mpEmpty">ไม่พบแชทหรืองานที่ตรงกัน</div>'; }
    else pop.innerHTML = `<div class="mpHead">อ้างถึงแชท/งาน — น้องจะได้อ่านเนื้อหาแชทนั้นด้วย</div>` + cur.items.map((x, i) => `<div class="mpItem ${i === cur.sel ? 'on' : ''}" data-i="${i}"><span class="mpIc">${x.icon}</span><span class="mpT"><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span></div>`).join('');
    pop.querySelectorAll('.mpItem').forEach((d) => {
      d.onmousedown = (e) => { e.preventDefault(); pick(+d.dataset.i); };
    });
    const on = pop.querySelector('.mpItem.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function place(el) {
    const r = el.getBoundingClientRect(), h = Math.min(320, pop.offsetHeight || 320);
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - 380)) + 'px';
    pop.style.width = Math.min(420, Math.max(300, r.width)) + 'px';
    const below = r.bottom + 4, above = r.top - 4 - h;
    pop.style.top = (below + h < innerHeight - 8 || above < 8 ? below : above) + 'px';
  }
  function open(el, start, q) {
    if (!pop) { pop = document.createElement('div'); pop.id = 'mentionPop'; document.body.appendChild(pop); }
    cur = { el, start, items: candidates(q), sel: 0 };
    render(); place(el);
  }
  function pick(i) {
    const x = cur && cur.items[i]; if (!x) return close();
    const el = cur.el, label = labelFor(x.kind, x.id, x.title);
    const pos = el.selectionStart, v = el.value;
    const ins = '@' + label + ' ';
    el.value = v.slice(0, cur.start) + ins + v.slice(pos);
    const caret = cur.start + ins.length;
    el.setSelectionRange(caret, caret);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    close(); el.focus();
  }

  // ตรวจจับ @ ตอนพิมพ์
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.matches || !el.matches(FIELDS) || el.disabled) return;
    const pos = el.selectionStart ?? el.value.length;
    const before = el.value.slice(0, pos);
    const m = /(^|\s)@([^\s@]{0,30})$/.exec(before);
    if (!m) return close();
    open(el, pos - m[2].length - 1, m[2]);
  });
  document.addEventListener('keydown', (e) => {
    if (!cur || e.target !== cur.el) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); cur.sel = (cur.sel + 1) % Math.max(1, cur.items.length); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cur.sel = (cur.sel - 1 + cur.items.length) % Math.max(1, cur.items.length); render(); }
    else if ((e.key === 'Enter' || e.key === 'Tab') && cur.items.length) { e.preventDefault(); e.stopImmediatePropagation(); pick(cur.sel); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  }, true);
  document.addEventListener('focusout', (e) => { if (cur && e.target === cur.el) setTimeout(() => { if (cur && document.activeElement !== cur.el) close(); }, 150); });
  window.addEventListener('resize', close);

  // ตอนส่ง: "@ชื่อ" ที่เลือกจากรายการ → @[ชื่อ](kind:id)
  function encodeText(s) {
    if (typeof s !== 'string' || !reg.size || s.indexOf('@') < 0) return s;
    const labels = [...reg.keys()].sort((a, b) => b.length - a.length);
    for (const l of labels) {
      const { kind, id } = reg.get(l);
      s = s.split('@' + l).join(`@[${l}](${kind}:${id})`); // ชื่อยาวก่อน — token ที่แปลงแล้วขึ้นต้น "@[" จึงไม่ถูกแปลงซ้ำ
    }
    return s;
  }
  window.Mention = {
    encode(body) {
      if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
      const out = { ...body };
      for (const k of ['prompt', 'text', 'message']) if (typeof out[k] === 'string') out[k] = encodeText(out[k]);
      return out;
    },
  };
})();
