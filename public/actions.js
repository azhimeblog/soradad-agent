// ===== ทำงานจากในแชทได้เลย: กดชื่อไฟล์เพื่อเปิดอ่าน · ปุ่ม ▶ รันคำสั่งในกล่องโค้ด · กดอนุญาตสิ่งที่น้องขอ · โหมดสิทธิ์เต็ม =====
// ใช้ของจาก app.js / chatview.js: $, api, esc, toast, state, preview, copyText, upsertTask, render, renderTaskList, expandTask,
//   rootOf, threadLatest, CV, refreshChatView, roomById
(function () {
  const SHELL_LANGS = /^(|powershell|ps1|ps|pwsh|bash|sh|shell|cmd|bat|console|terminal)$/i;
  const FILE_RE = /^(?:[A-Za-z]:[\\/]|~[\\/]|\.{1,2}[\\/])?(?:[^\s<>:"|?*`]+[\\/])*[^\s<>:"|?*`\\/]+\.[A-Za-z0-9]{1,8}$/;
  const norm = (p) => String(p || '').replace(/\\/g, '/').replace(/\/+$/, '');

  // ---------- บริบทของข้อความ: แชท/งานไหน โฟลเดอร์ไหน ----------
  function ctxOf(el) {
    const roomCwd = (id) => norm(state.info.root) + (id ? '/' + ((roomById(id) || {}).path || id) : '');
    if (el.closest('#chatView') && CV.kind) {
      if (CV.kind === 'task') { const t = threadLatest(CV.id); return t ? { target: 'task:' + t.id, cwd: norm(t.cwd), task: t } : null; }
      const c = state.chats.find((x) => x.id === CV.id); return c ? { target: 'chat:' + c.id, cwd: norm(c.cwd), chat: c } : null;
    }
    const tl = el.closest('#taskList li[data-id]');
    if (tl) { const t = threadLatest(tl.dataset.id); return t ? { target: 'task:' + t.id, cwd: norm(t.cwd), task: t, li: tl } : null; }
    const cl = el.closest('#chatList li[data-id]');
    if (cl) { const c = state.chats.find((x) => x.id === cl.dataset.id); return c ? { target: 'chat:' + c.id, cwd: norm(c.cwd), chat: c, li: cl } : null; }
    if (el.closest('#live') && state.liveId) { const t = state.tasks.find((x) => x.id === state.liveId); if (t) return { target: 'task:' + t.id, cwd: norm(t.cwd), task: t }; }
    if (state.sel !== null) return { target: 'room:' + state.sel, cwd: roomCwd(state.sel) };
    return null;
  }

  // ---------- 1) ชื่อไฟล์ → กดเปิดอ่าน ----------
  function openFile(raw, ctx) {
    let p = norm(raw.trim().replace(/^["'`]|["'`]$/g, ''));
    const root = norm(state.info.root);
    if (!/^[A-Za-z]:\//.test(p)) p = norm((ctx && ctx.cwd) || root) + '/' + p.replace(/^\.\//, '');
    // จัดการ ../
    const parts = []; for (const s of p.split('/')) { if (s === '..') parts.pop(); else if (s !== '.') parts.push(s); }
    p = parts.join('/');
    if (p.toLowerCase().indexOf(root.toLowerCase() + '/') !== 0) return toast('ไฟล์นี้อยู่นอกโฟลเดอร์ออฟฟิศ เปิดในนี้ไม่ได้');
    const rel = p.slice(root.length + 1), ext = (rel.split('.').pop() || '').toLowerCase();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    preview(rel, ext);
  }
  function linkify(box) {
    box.querySelectorAll('code:not(.flink), .mdlink:not(.flink)').forEach((el) => {
      if (el.closest('pre')) return;
      const txt = (el.classList.contains('mdlink') ? el.getAttribute('title') || el.textContent : el.textContent).trim();
      if (/^https?:/i.test(txt) || !FILE_RE.test(txt) || txt.length > 260) return;
      el.classList.add('flink'); el.title = 'เปิดไฟล์ ' + txt;
      el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openFile(txt, ctxOf(el)); };
    });
  }

  // ---------- 2) กล่องโค้ด → คัดลอก / รัน / เปิดใน Terminal ----------
  function codeTools(box) {
    box.querySelectorAll('pre.code:not([data-tools])').forEach((pre) => {
      pre.dataset.tools = '1';
      const langEl = pre.querySelector('.lang'), lang = langEl ? langEl.textContent.trim() : '';
      const cmd = [...pre.childNodes].filter((n) => !(n.classList && n.classList.contains('lang'))).map((n) => n.textContent).join('').trim();
      if (!cmd) return;
      const bar = document.createElement('div');
      bar.className = 'codebar';
      const shell = SHELL_LANGS.test(lang) && cmd.split('\n').length <= 40;
      bar.innerHTML = `<button data-c="copy">📋 คัดลอก</button>${shell ? '<button data-c="run" class="primary">▶ รัน</button><button data-c="term" title="เปิดหน้าต่าง PowerShell แล้วรัน (ใช้กับคำสั่งที่ต้องตอบคำถาม)">🖥️ รันใน Terminal</button>' : ''}`;
      pre.insertAdjacentElement('afterend', bar);
      bar.querySelector('[data-c=copy]').onclick = async () => { await copyText(cmd); toast('คัดลอกแล้ว 📋'); };
      const run = bar.querySelector('[data-c=run]'); if (run) run.onclick = () => runCommand(cmd, ctxOf(pre), bar, false);
      const term = bar.querySelector('[data-c=term]'); if (term) term.onclick = () => runCommand(cmd, ctxOf(pre), bar, true);
    });
  }
  async function runCommand(cmd, ctx, after, terminal) {
    if (!ctx) return toast('ยังไม่รู้ว่าจะรันในโฟลเดอร์ไหน');
    if (!confirm(`${terminal ? 'เปิด PowerShell แล้วรัน' : 'รัน'}คำสั่งนี้ในโฟลเดอร์\n${ctx.cwd}\n\n${cmd.length > 900 ? cmd.slice(0, 900) + '\n…' : cmd}\n\nคำสั่งจะทำงานบนเครื่องคุณจริง ตรวจให้แน่ใจก่อนกด OK`)) return;
    try {
      const r = await api('/api/run', { body: { target: ctx.target, command: cmd, terminal } });
      if (terminal) return toast('เปิดหน้าต่าง PowerShell แล้ว 🖥️');
      let box = after.nextElementSibling;
      if (!box || !box.classList.contains('runout')) { box = document.createElement('div'); box.className = 'runout'; after.insertAdjacentElement('afterend', box); }
      box.innerHTML = `<div class="rh"><b>⏳ กำลังรัน…</b><span style="flex:1"></span><button data-r="stop">⏹ หยุด</button></div><pre></pre>`;
      box.querySelector('[data-r=stop]').onclick = () => api(`/api/run/${r.id}/stop`, { body: {} });
      poll(r.id, box, cmd, ctx);
    } catch (e) { toast('รันไม่ได้: ' + e.message); }
  }
  async function poll(id, box, cmd, ctx) {
    let x;
    try { x = await api('/api/run/' + id); } catch (e) { box.querySelector('b').textContent = '⚠️ ' + e.message; return; }
    const pre = box.querySelector('pre');
    const atBottom = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 30;
    pre.textContent = x.out || (x.status === 'running' ? '' : '(ไม่มีผลลัพธ์)');
    if (atBottom) pre.scrollTop = pre.scrollHeight;
    if (x.status === 'running') return setTimeout(() => poll(id, box, cmd, ctx), 1000);
    const ok = x.code === 0;
    box.querySelector('.rh').innerHTML = `<b>${ok ? '✅ เสร็จ' : '⚠️ จบด้วยรหัส ' + x.code}</b><span style="flex:1"></span><button data-r="send">📤 ส่งผลให้น้องดู</button><button data-r="copy">📋 คัดลอกผล</button>`;
    box.querySelector('[data-r=copy]').onclick = async () => { await copyText(x.out || ''); toast('คัดลอกผลแล้ว'); };
    box.querySelector('[data-r=send]').onclick = () => {
      const msg = `ผมรันคำสั่งนี้แล้ว${ok ? '' : ' (มีข้อผิดพลาด)'}:\n\`\`\`powershell\n${cmd}\n\`\`\`\nผลลัพธ์:\n\`\`\`\n${(x.out || '').slice(-6000)}\n\`\`\`\nช่วยดูผลแล้วทำต่อให้หน่อย`;
      const field = box.closest('#chatView') ? $('#cvText') : (ctx.li && ctx.li.querySelector('.tReply textarea')) || $('#tPrompt');
      if (!field || field.disabled) { copyText(msg); return toast('คัดลอกข้อความแล้ว — ไปวางในช่องตอบได้เลย'); }
      field.value = msg; field.dispatchEvent(new Event('input', { bubbles: true })); field.focus();
      toast('ใส่ผลในช่องตอบแล้ว กดส่งได้เลย ✉️');
    };
  }

  // ---------- 3) น้องขอสิทธิ์ → กดอนุญาตในแชท ----------
  const WRITE_TOOLS = /^(Write|Edit|MultiEdit|NotebookEdit)$/;
  const SHELL_TOOLS = /^(Bash|PowerShell)$/;
  // อนุญาตเฉพาะคำสั่งนั้นเป๊ะๆ (ไม่ใช่ทั้งเครื่องมือ)
  function patternOf(d) { return SHELL_TOOLS.test(d.tool) && d.input ? `${d.tool}(${d.input})` : d.tool; }
  function denialBoxHTML(t) {
    const list = t.denials || [];
    return `<div class="denybox" data-task="${t.id}"><div class="dh">🔐 น้องขอสิทธิ์ทำ ${list.length} อย่างที่ยังไม่ได้รับอนุญาต</div>
      <ul>${list.map((d) => `<li><b>${esc(d.tool)}</b> ${d.input ? `<code>${esc(d.input.length > 240 ? d.input.slice(0, 240) + '…' : d.input)}</code>` : ''}</li>`).join('')}</ul>
      <div class="da"><button data-d="allow" class="primary">✅ อนุญาตเฉพาะที่ขอ แล้วทำต่อ</button><button data-d="full">🔓 ให้สิทธิ์เต็ม แล้วทำต่อ</button>${list.some((d) => SHELL_TOOLS.test(d.tool) && d.input) ? '<button data-d="run">▶ รันเองตอนนี้</button>' : ''}</div></div>`;
  }
  async function approve(t, kind) {
    const pats = [...new Set((t.denials || []).map(patternOf))];
    const needWrite = (t.denials || []).some((d) => WRITE_TOOLS.test(d.tool));
    const body = kind === 'full'
      ? { text: 'ให้สิทธิ์เต็มแล้ว ทำต่อตามที่ขอไว้ได้เลย', mode: 'full' }
      : { text: `อนุญาตแล้ว ทำต่อได้เลย (อนุญาตเฉพาะ: ${pats.join(', ')})`, mode: needWrite || t.mode === 'edit' ? 'edit' : t.mode === 'full' ? 'full' : 'edit', allow: pats };
    try {
      const nt = await api(`/api/tasks/${t.id}/continue`, { body });
      upsertTask(nt); state.liveId = nt.id;
      toast(kind === 'full' ? 'ให้สิทธิ์เต็มแล้ว น้องกำลังทำต่อ 🔓' : 'อนุญาตแล้ว น้องกำลังทำต่อ ✅');
      render();
      if (CV.kind === 'task') { CV.until = Date.now() + 20000; CV.sig = ''; refreshChatView(true); }
      if (state.tab === 'check') { renderTaskList(); expandTask(rootOf(nt)); }
    } catch (e) { toast('ทำไม่ได้: ' + e.message); }
  }
  function denials(root) {
    // การ์ดงานในแท็บเช็คงาน
    root.querySelectorAll('#taskList li[data-id] .res:not([data-deny])').forEach((res) => {
      res.dataset.deny = '1';
      const t = threadLatest(res.closest('li').dataset.id);
      if (t && t.status !== 'running' && t.denials && t.denials.length) res.insertAdjacentHTML('afterend', denialBoxHTML(t));
    });
    // แชทเต็มจอ (เธรดงาน)
    const col = root.querySelector && root.querySelector('#cvBody .cvcol:not([data-deny])');
    if (col && CV.kind === 'task') {
      col.dataset.deny = '1';
      const t = threadLatest(CV.id);
      if (t && t.status !== 'running' && t.denials && t.denials.length) col.insertAdjacentHTML('beforeend', denialBoxHTML(t));
    }
    root.querySelectorAll('.denybox:not([data-bound])').forEach((box) => {
      box.dataset.bound = '1';
      const t = state.tasks.find((x) => x.id === box.dataset.task); if (!t) return;
      box.querySelector('[data-d=allow]').onclick = () => approve(t, 'allow');
      box.querySelector('[data-d=full]').onclick = () => { if (confirmFull()) approve(t, 'full'); };
      const rb = box.querySelector('[data-d=run]');
      if (rb) rb.onclick = () => { const d = t.denials.find((x) => SHELL_TOOLS.test(x.tool) && x.input); runCommand(d.input, ctxOf(box), box, false); };
    });
  }

  // ---------- 4) เลือกโหมดสิทธิ์เต็ม → ยืนยันครั้งแรก ----------
  function confirmFull() {
    if (sessionStorage.getItem('oa-full-ok')) return true;
    const ok = confirm('🔓 โหมดสิทธิ์เต็ม\n\nน้องจะรันคำสั่ง ติดตั้งโปรแกรม แก้/ลบไฟล์ และใช้อินเทอร์เน็ตได้เองโดยไม่ถามทีละขั้น\n(สั่งไว้แล้วว่าก่อนลบไฟล์จำนวนมาก โพสต์/ส่งอะไรออกภายนอก หรือจ่ายเงิน ให้หยุดถามก่อน)\n\nใช้เฉพาะงานที่ไว้ใจ — ตกลงไหม?');
    if (ok) sessionStorage.setItem('oa-full-ok', '1');
    return ok;
  }
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!(el.matches && el.matches('select, input[type=radio]')) || el.value !== 'full') return;
    if (!confirmFull()) { if (el.tagName === 'SELECT') el.value = 'edit'; else { const ed = document.querySelector(`input[type=radio][name="${el.name}"][value=edit]`); if (ed) ed.checked = true; } }
  }, true);

  // ---------- เฝ้าดูข้อความที่วาดใหม่ ----------
  let pending = false;
  const scan = () => { pending = false; document.querySelectorAll('.mdx, .mdv').forEach((b) => { linkify(b); codeTools(b); }); denials(document); };
  new MutationObserver(() => { if (!pending) { pending = true; setTimeout(scan, 40); } }).observe(document.body, { childList: true, subtree: true });
  window.OfficeActions = { openFile, runCommand, approve };
})();
