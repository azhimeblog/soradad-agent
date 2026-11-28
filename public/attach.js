// ===== แนบไฟล์ / ลิงก์ เหมือนในแชท Claude: ลากไฟล์มาวางที่ไหนก็ได้, วางรูปจากคลิปบอร์ด (Ctrl+V), ปุ่ม 📎, ลากลิงก์จากเบราว์เซอร์ =====
// ช่องที่แนบได้ต้องมี data-attkey (และ data-att = "task:<id>" | "chat:<id>" | "room:<id>")
// ตอนส่ง: Attach.take(key, text) → ต่อรายการไฟล์แนบท้ายข้อความ (คืน null ถ้ายังอัปโหลดไม่เสร็จ)
// ใช้ของจาก app.js: $, esc, toast, fmtSize, state
(function (root) {
  const ATT = new Map(); // key -> [{name,size,status,rel,err}]
  const kindOf = (n) => (/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(n) ? 'รูปภาพ' : /\.pdf$/i.test(n) ? 'PDF' : /\.(docx?|xlsx?|csv|pptx?|txt|md)$/i.test(n) ? 'เอกสาร' : /\.(mp4|mov|webm)$/i.test(n) ? 'วิดีโอ' : 'ไฟล์');
  const iconOf = (n) => ({ 'รูปภาพ': '🖼️', PDF: '📕', 'เอกสาร': '📄', 'วิดีโอ': '🎬' }[kindOf(n)] || '📎');
  const SKIP_DIRS = new Set(['node_modules', '.git', '__pycache__', '.venv', 'venv', '.next', '.cache']);
  const MAX_FILES = 2000, MAX_BYTES = 500 * 1024 * 1024;

  function targetOf(el) {
    const k = el.dataset.attkey;
    if (k === 'qb') return 'room:' + $('#qbRoom').value;
    if (k === 'task') return 'room:' + (state.sel ?? '');
    return el.dataset.att || '';
  }
  // หาช่องที่จะรับไฟล์เมื่อวางนอกช่อง: แชทเต็มจอ → แท็บสั่งงาน → แถบสั่งงานด่วน
  function fallbackField() {
    const cv = $('#cvText'); if (cv && !cv.disabled && !$('#chatView').classList.contains('hidden')) return cv;
    if (!$('#team').classList.contains('hidden')) return $('#tbPrompt');
    if (state.sel !== null && state.tab === 'task' && !$('#panel').classList.contains('hidden')) return $('#tPrompt');
    const rb = document.querySelector('#panel:not(.hidden) .tReply textarea'); if (rb && state.tab === 'check') return rb;
    return $('#qbText');
  }
  const trayOf = (el) => document.querySelector(`.atttray[data-for="${CSS.escape(el.dataset.attkey)}"]`);
  function ensureTray(el) {
    let tray = trayOf(el);
    if (tray && tray.isConnected) return tray;
    tray = document.createElement('div');
    tray.className = 'atttray'; tray.dataset.for = el.dataset.attkey;
    if (el.id === 'qbText') $('#quickbar').appendChild(tray); else el.insertAdjacentElement('afterend', tray);
    paint(el, tray);
    return tray;
  }
  function paint(el, tray = trayOf(el)) {
    if (!tray) return;
    const list = ATT.get(el.dataset.attkey) || [];
    const quick = el.id === 'qbText';
    tray.classList.toggle('empty', !list.length);
    tray.innerHTML = `${quick ? '' : '<button type="button" class="attbtn" title="แนบไฟล์ (หรือลากไฟล์มาวาง / Ctrl+V รูป)">📎 แนบไฟล์</button><button type="button" class="attdir" title="แนบทั้งโฟลเดอร์ (หรือลากโฟลเดอร์มาวาง)">📁 โฟลเดอร์</button><button type="button" class="attlink" title="แนบลิงก์เว็บ">🔗 ลิงก์</button>'}
      ${list.map((x, i) => `<span class="attchip ${x.status}" title="${esc(x.err || x.rel || '')}">${x.status === 'up' ? '⏳' : x.status === 'err' ? '⚠️' : x.folder ? '📁' : iconOf(x.name)} ${esc(x.name.length > 28 ? x.name.slice(0, 26) + '…' : x.name)} <small>${x.folder ? (x.status === 'up' ? `${x.done}/${x.count} ไฟล์` : `${x.count} ไฟล์ · ${fmtSize(x.size)}`) : fmtSize(x.size)}</small><button type="button" data-rm="${i}" title="เอาออก">✕</button></span>`).join('')}
      ${!quick && !list.length ? '<span class="atthint">ลากไฟล์หรือโฟลเดอร์มาวาง หรือ Ctrl+V รูปได้</span>' : ''}`;
    const pick = tray.querySelector('.attbtn'); if (pick) pick.onclick = () => openPicker(el);
    const pd = tray.querySelector('.attdir'); if (pd) pd.onclick = () => openDirPicker(el);
    const lk = tray.querySelector('.attlink'); if (lk) lk.onclick = () => addLink(el);
    tray.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { list.splice(+b.dataset.rm, 1); paint(el); });
  }
  function openPicker(el) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true;
    inp.onchange = () => upload(el, [...inp.files]);
    inp.click();
  }
  function openDirPicker(el) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.webkitdirectory = true;
    inp.onchange = () => {
      const fs = [...inp.files]; if (!fs.length) return;
      const top = fs[0].webkitRelativePath.split('/')[0];
      const items = fs.map((f) => ({ file: f, sub: f.webkitRelativePath.split('/').slice(1, -1) }))
        .filter((x) => !x.sub.some((s) => SKIP_DIRS.has(s)));
      uploadFolder(el, top, items);
    };
    inp.click();
  }
  // อ่านโฟลเดอร์ที่ลากมาวาง (ทุกชั้น) → [{file, sub:[โฟลเดอร์ย่อย]}]
  async function readDir(entry, sub, out) {
    const reader = entry.createReader();
    for (;;) {
      const batch = await new Promise((ok, bad) => reader.readEntries(ok, bad));
      if (!batch.length) break;
      for (const e of batch) {
        if (out.length > MAX_FILES) return;
        if (e.isDirectory) { if (!SKIP_DIRS.has(e.name)) await readDir(e, [...sub, e.name], out); }
        else out.push({ file: await new Promise((ok, bad) => e.file(ok, bad)), sub });
      }
    }
  }
  async function uploadFolder(el, name, items) {
    const key = el.dataset.attkey, target = targetOf(el);
    if (!target || /:$/.test(target) && key !== 'task' && key !== 'qb') return toast('ยังไม่รู้ว่าจะแนบไว้ห้องไหน');
    if (!items.length) return toast(`โฟลเดอร์ ${name} ไม่มีไฟล์`);
    const size = items.reduce((s, x) => s + x.file.size, 0);
    if (items.length > MAX_FILES || size > MAX_BYTES) return toast(`โฟลเดอร์ ${name} ใหญ่เกินไป (${items.length} ไฟล์ · ${fmtSize(size)}) — แนบได้ไม่เกิน ${MAX_FILES} ไฟล์ / 500MB`);
    const list = ATT.get(key) || []; ATT.set(key, list);
    ensureTray(el);
    const it = { name, size, status: 'up', folder: true, count: items.length, done: 0 };
    list.push(it); paint(el);
    try {
      const r = await fetch(`/api/attach/folder?target=${encodeURIComponent(target)}&name=${encodeURIComponent(name)}`, { method: 'POST' });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || r.statusText);
      Object.assign(it, { rel: j.rel, abs: j.abs, into: j.into });
      let next = 0, failed = 0;
      const worker = async () => {
        while (next < items.length) {
          const { file, sub } = items[next++];
          try {
            const u = await fetch(`/api/attach?target=${encodeURIComponent(target)}&into=${encodeURIComponent(j.into)}&sub=${encodeURIComponent(sub.join('/'))}&name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file });
            if (!u.ok) failed++;
          } catch (e) { failed++; }
          it.done++; if (it.done % 5 === 0 || it.done === items.length) paint(el);
        }
      };
      await Promise.all([1, 2, 3, 4].map(worker));
      it.status = 'ok';
      if (failed) { it.err = `อัปโหลดไม่สำเร็จ ${failed} ไฟล์`; toast(`แนบโฟลเดอร์ ${name} แล้ว แต่มี ${failed} ไฟล์ที่ไม่สำเร็จ`); }
      else toast(`แนบโฟลเดอร์ ${name} แล้ว 📁 (${items.length} ไฟล์)`);
    } catch (e) { it.status = 'err'; it.err = e.message; toast('แนบโฟลเดอร์ไม่ได้: ' + e.message); }
    paint(el); el.focus();
  }
  function addLink(el, url) {
    url = url || prompt('วางลิงก์ (URL) ที่จะให้น้องเปิดอ่าน');
    if (!url) return;
    url = url.trim();
    if (!/^https?:\/\//i.test(url)) return toast('ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://');
    el.value = (el.value.trim() ? el.value.replace(/\s*$/, '\n') : '') + url + ' ';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus();
    toast('ใส่ลิงก์แล้ว 🔗 น้องจะเปิดอ่านให้ตอนทำงาน');
  }
  async function upload(el, files) {
    if (!files.length) return;
    const key = el.dataset.attkey, target = targetOf(el);
    if (!target || /:$/.test(target) && key !== 'task' && key !== 'qb') return toast('ยังไม่รู้ว่าจะแนบไว้ห้องไหน');
    const list = ATT.get(key) || []; ATT.set(key, list);
    ensureTray(el);
    for (const f of files) {
      const it = { name: f.name || `วางรูป-${Date.now()}.png`, size: f.size, status: 'up' };
      list.push(it); paint(el);
      try {
        const r = await fetch(`/api/attach?target=${encodeURIComponent(target)}&name=${encodeURIComponent(it.name)}`, { method: 'POST', body: f });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || r.statusText);
        Object.assign(it, j, { status: 'ok' });
      } catch (e) { it.status = 'err'; it.err = e.message; toast('แนบไม่ได้: ' + e.message); }
      paint(el);
    }
    el.focus();
  }
  // ต่อรายการไฟล์แนบท้ายข้อความตอนกดส่ง
  function take(key, text) {
    const list = ATT.get(key) || [];
    if (list.some((x) => x.status === 'up')) { toast('รอแนบไฟล์ให้เสร็จก่อนนะ ⏳'); return null; }
    const ok = list.filter((x) => x.status === 'ok');
    ATT.delete(key);
    document.querySelectorAll(`[data-attkey="${CSS.escape(key)}"]`).forEach((el) => paint(el));
    if (!ok.length) return text;
    const block = '\n\n📎 ไฟล์แนบ (เปิดอ่านไฟล์เหล่านี้ประกอบงานด้วย):\n' + ok.map((x) => (x.folder
      ? `- \`${x.rel}\` (โฟลเดอร์ "${x.name}" · ${x.count} ไฟล์ · ${fmtSize(x.size)} — ดูไฟล์ข้างในทั้งหมด)`
      : `- \`${x.rel}\` (${kindOf(x.name)} · ${fmtSize(x.size)})`)).join('\n');
    return (String(text || '').trim() || 'ดูไฟล์แนบแล้วสรุปให้หน่อย') + block;
  }
  // ชื่อไฟล์/โฟลเดอร์ที่อัปโหลดแล้ว (ใช้กับคำสั่งหลายแผนกที่ต้องคัดลอกไปทุกห้อง)
  const staged = (key) => (ATT.get(key) || []).filter((x) => x.status === 'ok').map((x) => x.into || x.rel.split('/').pop());
  const count = (key) => (ATT.get(key) || []).filter((x) => x.status === 'ok').length;

  // ---------- ลาก/วาง/แปะ ----------
  const fieldFrom = (t) => (t && t.closest ? t.closest('[data-attkey]') : null);
  let dragDepth = 0;
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].some((t) => t === 'Files' || t === 'text/uri-list');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; dragDepth++; document.body.classList.add('att-dragging'); });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove('att-dragging'); });
  window.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  // ลากโฟลเดอร์มาวางที่ฉากออฟฟิศ = เพิ่มเป็นแผนกใหม่ (แอปเดสก์ท็อปรู้ตำแหน่งจริงของโฟลเดอร์ · เบราว์เซอร์ธรรมดาไม่รู้ → เปิดหน้าต่างเลือกโฟลเดอร์แทน)
  // รายชื่อไฟล์/โฟลเดอร์ชั้นแรกในโฟลเดอร์ที่ลากมา (ใช้ช่วยเซิร์ฟเวอร์หาโฟลเดอร์จริงให้ถูกตัว)
  async function topNames(entry) {
    try { const r = entry.createReader(); const out = []; for (let k = 0; k < 3; k++) { const b = await new Promise((ok, bad) => r.readEntries(ok, bad)); if (!b.length) break; out.push(...b.map((x) => x.name)); } return out.slice(0, 40); } catch (e) { return []; }
  }
  // ให้ผู้ใช้เลือกเมื่อเจอโฟลเดอร์ชื่อเดียวกันหลายที่
  function choosePath(name, list) {
    return new Promise((resolve) => {
      const dlg = document.createElement('div'); dlg.id = 'addRoomDlg';
      dlg.innerHTML = `<div class="sbox addRoomBox"><div class="mhead"><b>📁 เจอ "${esc(name)}" หลายที่ — ใช้อันไหน?</b><span style="flex:1"></span><button class="icon" data-x>✕</button></div>
        <div class="addRoomBody">${list.map((x, i) => `<button data-i="${i}">${esc(x.path)}<small>ไฟล์ตรงกัน ${Math.round(x.score * 100)}%</small></button>`).join('')}
        <button data-other>🔍 ไม่ใช่สักอัน — เลือกเอง</button></div></div>`;
      document.body.appendChild(dlg);
      dlg.onclick = (e) => {
        const b = e.target.closest('button');
        if (e.target === dlg || (b && b.hasAttribute('data-x'))) { dlg.remove(); resolve(null); }
        else if (b && b.hasAttribute('data-other')) { dlg.remove(); resolve('pick'); }
        else if (b && b.dataset.i) { dlg.remove(); resolve(list[+b.dataset.i].path); }
      };
    });
  }
  // เบราว์เซอร์ธรรมดา: ขอให้เซิร์ฟเวอร์หาโฟลเดอร์จากชื่อ + ไฟล์ข้างใน
  async function locate(entry) {
    toast(`กำลังหาโฟลเดอร์ ${entry.name} ในเครื่อง… 🔍`);
    let list = [];
    try { list = await api('/api/rooms/find', { body: { name: entry.name, children: await topNames(entry) } }); } catch (e) {}
    if (list.length === 1 || (list.length > 1 && list[0].score === 1 && list[1].score < 1)) return list[0].path;
    if (list.length > 1) return choosePath(entry.name, list);
    return 'pick';
  }
  async function addDeptsFromDrop(dirFiles, dirEntries = []) {
    let paths = window.OADesktop ? dirFiles.map((f) => window.OADesktop.pathForFile(f)).filter(Boolean) : [];
    if (!paths.length && dirEntries.length) {
      for (const en of dirEntries) {
        const p = await locate(en);
        if (p === 'pick') { toast(`หาโฟลเดอร์ ${en.name} ไม่เจอ — เลือกจากหน้าต่างแทนนะ`); addRoom(); return; }
        if (p) paths.push(p);
      }
      if (!paths.length) return;
    }
    if (!paths.length) { toast('เบราว์เซอร์บอกตำแหน่งโฟลเดอร์ไม่ได้ — เลือกโฟลเดอร์จากหน้าต่างแทนนะ'); return addRoom(); }
    let last = null; const done = [], bad = [];
    for (const p of paths) {
      try { const r = await api('/api/rooms/link', { body: { path: p } }); last = r.id; done.push(p.split(/[\\/]/).pop()); }
      catch (err) { bad.push(`${p.split(/[\\/]/).pop()}: ${err.message}`); }
    }
    if (last !== null) { state._roomSig = null; await loadRooms(); openRoom(last, 'files'); }
    toast(done.length ? `เพิ่มแผนก ${done.join(', ')} แล้ว 🎉` + (bad.length ? ` · เพิ่มไม่ได้ ${bad.length}` : '') : 'เพิ่มแผนกไม่ได้: ' + bad.join(' · '));
  }
  const onStage = (t) => t && t.closest && t.closest('#stage') && !fieldFrom(t);
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragDepth = 0; document.body.classList.remove('att-dragging');
    // โฟลเดอร์ต้องอ่านผ่าน entry (ต้องเรียกทันทีในตอน drop)
    const entries = [...(e.dataTransfer.items || [])].map((i) => (i.kind === 'file' && i.webkitGetAsEntry ? i.webkitGetAsEntry() : null)).filter(Boolean);
    if (onStage(e.target) && entries.some((x) => x.isDirectory)) {
      const dirs = entries.filter((x) => x.isDirectory), dirNames = new Set(dirs.map((x) => x.name));
      return addDeptsFromDrop([...(e.dataTransfer.files || [])].filter((f) => dirNames.has(f.name)), dirs);
    }
    const el = fieldFrom(e.target) || fallbackField();
    if (!el) return;
    if (entries.some((x) => x.isDirectory)) {
      const loose = [];
      (async () => {
        for (const en of entries) {
          if (en.isDirectory) {
            toast(`กำลังอ่านโฟลเดอร์ ${en.name}…`);
            const items = []; try { await readDir(en, [], items); } catch (err) { toast('อ่านโฟลเดอร์ไม่ได้: ' + err.message); continue; }
            await uploadFolder(el, en.name, items);
          } else loose.push(await new Promise((ok, bad) => en.file(ok, bad)));
        }
        if (loose.length) upload(el, loose);
      })();
      return;
    }
    const files = [...(e.dataTransfer.files || [])];
    if (files.length) return upload(el, files);
    const url = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') || '').split('\n').find((l) => /^https?:\/\//i.test(l.trim()));
    if (url) addLink(el, url);
  });
  document.addEventListener('paste', (e) => {
    const el = fieldFrom(e.target); if (!el) return;
    const files = [...(e.clipboardData && e.clipboardData.files || [])];
    if (files.length) { e.preventDefault(); upload(el, files.map((f) => (f.name && f.name !== 'image.png' ? f : new File([f], `วางรูป-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.png`, { type: f.type })))); }
  });
  // ช่องที่ถูกวาดใหม่ (เช่น ช่องตอบในการ์ดงาน) → ใส่แถบแนบไฟล์ให้อัตโนมัติ
  let pending = false;
  new MutationObserver(() => {
    if (pending) return; pending = true;
    requestAnimationFrame(() => { pending = false; document.querySelectorAll('[data-attkey]').forEach((el) => { if (!el.disabled && el.offsetParent !== null) ensureTray(el); }); });
  }).observe(document.body, { childList: true, subtree: true });

  const qa = document.getElementById('qbAttach'); if (qa) qa.onclick = () => openPicker(document.getElementById('qbText'));
  root.Attach = { take, staged, count, upload, uploadFolder, addDeptsFromDrop, addLink, pick: openPicker, pickDir: openDirPicker };
})(window);
