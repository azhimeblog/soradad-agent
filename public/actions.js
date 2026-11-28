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
  // ให้เซิร์ฟเวอร์แปลงชื่อไฟล์ → ไฟล์จริง (รองรับห้องที่ลิงก์จากโฟลเดอร์อื่น และลิงก์ file:///) · จำผลไว้ 30 วินาที
  const resCache = new Map();
  async function resolveFiles(list, cwd) {
    const need = list.filter((r) => { const c = resCache.get(cwd + '|' + r); return !c || Date.now() - c.at > 30000; });
    if (need.length) {
      try { const out = await api('/api/resolve', { body: { paths: need, cwd } }); need.forEach((r, i) => resCache.set(cwd + '|' + r, { at: Date.now(), v: out[i] })); } catch (e) {}
    }
    return list.map((r) => (resCache.get(cwd + '|' + r) || {}).v || null);
  }
  async function openFile(raw, ctx) {
    const [f] = await resolveFiles([raw.trim()], (ctx && ctx.cwd) || '');
    if (!f) return toast('หาไฟล์นี้ไม่เจอ หรืออยู่นอกโฟลเดอร์ออฟฟิศ/ห้องที่ลิงก์ไว้');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (f.dir) return openPath(f.rel, false);
    preview(f.rel, f.ext);
  }
  const cleanRef = (s) => { s = String(s || '').trim(); if (/^file:/i.test(s)) { s = s.replace(/^file:\/*/i, ''); try { s = decodeURIComponent(s); } catch (e) {} } return s.replace(/#.*$/, ''); };
  const MEDIA = { img: /^(png|jpe?g|gif|webp|bmp|svg|avif)$/, vid: /^(mp4|webm|mov|m4v)$/, aud: /^(mp3|wav|ogg|m4a)$/ };

  // ---------- รูป/วิดีโอที่น้องพูดถึง → แสดงใต้ข้อความเลย ----------
  async function mediaStrip(box) {
    const refs = [...new Set([...box.querySelectorAll('.flink')].map((el) => el.dataset.ref).filter((r) => r && /\.(png|jpe?g|gif|webp|bmp|svg|avif|mp4|webm|mov|m4v|mp3|wav|ogg|m4a)$/i.test(r)))].slice(0, 12);
    const sig = refs.join('|');
    if (!refs.length || box.dataset.mediaSig === sig) return;
    box.dataset.mediaSig = sig;
    const ctx = ctxOf(box);
    const files = (await resolveFiles(refs, (ctx && ctx.cwd) || '')).filter(Boolean);
    box.querySelector(':scope > .mediaStrip')?.remove();
    if (!files.length) return;
    const strip = document.createElement('div'); strip.className = 'mediaStrip';
    strip.innerHTML = files.map((f) => {
      const src = '/f/' + f.rel.split('/').map(encodeURIComponent).join('/');
      const media = MEDIA.img.test(f.ext) ? `<img src="${src}" loading="lazy" alt="">` : MEDIA.vid.test(f.ext) ? `<video src="${src}" controls preload="metadata"></video>` : `<audio src="${src}" controls preload="none"></audio>`;
      return `<figure class="mediaItem" data-rel="${esc(f.rel)}" data-abs="${esc(f.abs)}" data-ext="${esc(f.ext)}" title="${esc(f.abs)} — คลิกขวาเพื่อเปิดตำแหน่งไฟล์">${media}<figcaption>${esc(f.name)} <small>${fmtSize(f.size)}</small></figcaption></figure>`;
    }).join('');
    box.appendChild(strip);
    strip.querySelectorAll('.mediaItem img').forEach((img) => img.onclick = (e) => { const it = e.target.closest('.mediaItem'); preview(it.dataset.rel, it.dataset.ext); });
  }

  // ---------- คลิกขวาที่ไฟล์: เปิดดู · เปิดตำแหน่งไฟล์ · เปิดด้วยโปรแกรม · คัดลอกที่อยู่ ----------
  function fileMenu(e, f) {
    e.preventDefault(); e.stopPropagation();
    document.getElementById('fileCtx')?.remove();
    const m = document.createElement('div'); m.id = 'fileCtx';
    m.innerHTML = `<div class="fcHead">${esc(f.name || f.rel)}</div>
      ${f.dir ? '' : '<button data-a="view">👁️ เปิดดูในแอป</button>'}
      <button data-a="reveal">📂 เปิดตำแหน่งไฟล์ (Explorer)</button>
      <button data-a="open">🖥️ เปิดด้วยโปรแกรม</button>
      <button data-a="copy">📋 คัดลอกที่อยู่ไฟล์</button>`;
    document.body.appendChild(m);
    const r = m.getBoundingClientRect();
    m.style.left = Math.min(e.clientX, innerWidth - r.width - 6) + 'px';
    m.style.top = Math.min(e.clientY, innerHeight - r.height - 6) + 'px';
    m.onclick = async (ev) => {
      const a = ev.target.closest('[data-a]'); if (!a) return;
      m.remove();
      if (a.dataset.a === 'view') preview(f.rel, f.ext);
      else if (a.dataset.a === 'reveal') openPath(f.rel, true);
      else if (a.dataset.a === 'open') openPath(f.rel, false);
      else { await copyText(f.abs || f.rel); toast('คัดลอกที่อยู่ไฟล์แล้ว 📋'); }
    };
  }
  const closeMenu = () => document.getElementById('fileCtx')?.remove();
  document.addEventListener('click', (e) => { if (!e.target.closest('#fileCtx')) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  window.addEventListener('blur', closeMenu);
  document.addEventListener('contextmenu', async (e) => {
    const mi = e.target.closest('.mediaItem');
    if (mi) return fileMenu(e, { rel: mi.dataset.rel, abs: mi.dataset.abs, ext: mi.dataset.ext, name: mi.querySelector('figcaption').firstChild.textContent.trim() });
    const fl = e.target.closest('.flink');
    if (fl) { e.preventDefault(); const [f] = await resolveFiles([fl.dataset.ref], (ctxOf(fl) || {}).cwd || ''); return f ? fileMenu(e, f) : toast('หาไฟล์นี้ไม่เจอ'); }
    const li = e.target.closest('#fileList li[data-p]');
    if (li) { const rel = li.dataset.p; const root = norm(state.info.root); return fileMenu(e, { rel, ext: li.dataset.ext, dir: li.dataset.t === 'dir', name: rel.split('/').pop(), abs: rel.startsWith('~') ? '' : (root + '/' + rel).replace(/\//g, '\\') }); }
  });
  // ---------- ลิงก์เว็บ → เปิดในหน้าต่างเว็บในแอป ----------
  const URL_RE = /\bhttps?:\/\/[^\s<>"'`]+/gi;
  const trimUrl = (u) => u.replace(/[.,;:!?)\]}>'"]+$/, '');
  function openWeb(url) {
    url = trimUrl(String(url || '').trim());
    if (!/^https?:\/\//i.test(url)) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    let w = $('#webView');
    if (!w) {
      w = document.createElement('div');
      w.id = 'webView';
      w.innerHTML = `<div class="wvbox"><div class="mhead wvhead">
          <button class="icon" data-w="reload" title="โหลดใหม่">⟳</button>
          <input class="wvurl" spellcheck="false">
          <button data-w="ext" title="เปิดในเบราว์เซอร์ของเครื่อง">🌐 เปิดในเบราว์เซอร์</button>
          <button class="icon" data-w="close" title="ปิด (Esc)">✕</button></div>
        <iframe class="wvframe" allow="clipboard-read; clipboard-write; fullscreen; autoplay"></iframe></div>`;
      document.body.appendChild(w);
      const f = w.querySelector('iframe'), inp = w.querySelector('.wvurl');
      w.onclick = (e) => {
        const b = e.target.closest('[data-w]');
        if (e.target === w || (b && b.dataset.w === 'close')) w.classList.add('hidden');
        else if (b && b.dataset.w === 'reload') f.src = f.src;
        else if (b && b.dataset.w === 'ext') window.open(inp.value, '_blank', 'noopener');
      };
      inp.onkeydown = (e) => { if (e.key === 'Enter') { let u = inp.value.trim(); if (!/^https?:\/\//i.test(u)) u = 'http://' + u; inp.value = u; f.src = u; } };
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !w.classList.contains('hidden')) w.classList.add('hidden'); });
    }
    w.querySelector('.wvurl').value = url;
    w.querySelector('iframe').src = url;
    w.classList.remove('hidden');
  }
  // ลิงก์ในข้อความ: [ชื่อ](url) · `url` · url เปล่าๆ
  document.addEventListener('click', (e) => {
    const a = e.target.closest('.mdx a[href], .mdv a[href], .wlink');
    if (!a || e.ctrlKey || e.metaKey) return;
    const url = a.dataset.url || a.getAttribute('href');
    if (!/^https?:\/\//i.test(url || '')) return;
    e.preventDefault(); e.stopPropagation(); openWeb(url);
  }, true);
  function webLinks(box) {
    box.querySelectorAll('code:not(.wlink):not(.flink)').forEach((el) => {
      if (el.closest('pre')) return;
      const m = el.textContent.trim().match(/^https?:\/\/\S+$/i);
      if (m) { el.classList.add('wlink'); el.dataset.url = m[0]; el.title = 'เปิด ' + m[0]; }
    });
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (/https?:\/\//i.test(n.nodeValue) && !n.parentElement.closest('a, code, pre, .wlink, textarea, input') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const n of nodes) {
      const frag = document.createDocumentFragment(); let last = 0; const s = n.nodeValue;
      s.replace(URL_RE, (raw, at) => {
        const u = trimUrl(raw);
        frag.append(s.slice(last, at));
        const a = document.createElement('a'); a.href = u; a.className = 'wlink'; a.dataset.url = u; a.textContent = u;
        frag.append(a); last = at + u.length; return raw;
      });
      frag.append(s.slice(last)); n.replaceWith(frag);
    }
  }
  function linkify(box) {
    webLinks(box);
    box.querySelectorAll('code:not(.flink):not(.wlink), .mdlink:not(.flink)').forEach((el) => {
      if (el.closest('pre')) return;
      const txt = el.dataset.ref ? cleanRef(el.dataset.ref) : cleanRef((el.classList.contains('mdlink') ? el.getAttribute('title') || el.textContent : el.textContent).trim());
      if (/^https?:/i.test(txt) || (!el.dataset.ref && !FILE_RE.test(txt)) || txt.length > 400) return;
      el.classList.add('flink'); el.dataset.ref = txt; el.title = 'เปิดไฟล์ ' + txt + ' (คลิกขวา = เปิดตำแหน่งไฟล์)';
      el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openFile(txt, ctxOf(el)); };
    });
    mediaStrip(box);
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
  // งานล่าสุดของเธรดที่ยังรออนุญาต: ถ้ารอบที่กดอนุญาตไปแล้วล้มเหลว (ไม่มีคำขอใหม่) → ย้อนไปโชว์คำขอเดิมให้กดใหม่ได้
  function pendingDeny(id) {
    const th = threadOf(rootOf(state.tasks.find((x) => x.id === id) || { id }));
    for (let i = th.length - 1; i >= 0; i--) {
      const t = th[i];
      if (t.status === 'running' || t.status === 'queued') return null;
      if (t.denials && t.denials.length) return t;
      if (!(t.status === 'error' && t.allowed && t.allowed.length)) return null;
    }
    return null;
  }
  function denials(root) {
    // การ์ดงานในแท็บเช็คงาน
    root.querySelectorAll('#taskList li[data-id] .res:not([data-deny])').forEach((res) => {
      res.dataset.deny = '1';
      const t = pendingDeny(res.closest('li').dataset.id);
      if (t) res.insertAdjacentHTML('afterend', denialBoxHTML(t));
    });
    // แชทเต็มจอ (เธรดงาน)
    const col = root.querySelector && root.querySelector('#cvBody .cvcol:not([data-deny])');
    if (col && CV.kind === 'task') {
      col.dataset.deny = '1';
      const t = pendingDeny(CV.id);
      if (t) col.insertAdjacentHTML('beforeend', denialBoxHTML(t));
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
  window.OfficeActions = { openFile, runCommand, approve, openWeb };
})();
