// ===== แนบไฟล์ / ลิงก์ เหมือนในแชท Claude: ลากไฟล์มาวางที่ไหนก็ได้, วางรูปจากคลิปบอร์ด (Ctrl+V), ปุ่ม 📎, ลากลิงก์จากเบราว์เซอร์ =====
// ช่องที่แนบได้ต้องมี data-attkey (และ data-att = "task:<id>" | "chat:<id>" | "room:<id>")
// ตอนส่ง: Attach.take(key, text) → ต่อรายการไฟล์แนบท้ายข้อความ (คืน null ถ้ายังอัปโหลดไม่เสร็จ)
// ใช้ของจาก app.js: $, esc, toast, fmtSize, state
(function (root) {
  const ATT = new Map(); // key -> [{name,size,status,rel,err}]
  const kindOf = (n) => (/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(n) ? 'รูปภาพ' : /\.pdf$/i.test(n) ? 'PDF' : /\.(docx?|xlsx?|csv|pptx?|txt|md)$/i.test(n) ? 'เอกสาร' : /\.(mp4|mov|webm)$/i.test(n) ? 'วิดีโอ' : 'ไฟล์');
  const iconOf = (n) => ({ 'รูปภาพ': '🖼️', PDF: '📕', 'เอกสาร': '📄', 'วิดีโอ': '🎬' }[kindOf(n)] || '📎');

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
    tray.innerHTML = `${quick ? '' : '<button type="button" class="attbtn" title="แนบไฟล์ (หรือลากไฟล์มาวาง / Ctrl+V รูป)">📎 แนบไฟล์</button><button type="button" class="attlink" title="แนบลิงก์เว็บ">🔗 ลิงก์</button>'}
      ${list.map((x, i) => `<span class="attchip ${x.status}" title="${esc(x.err || x.rel || '')}">${x.status === 'up' ? '⏳' : x.status === 'err' ? '⚠️' : iconOf(x.name)} ${esc(x.name.length > 28 ? x.name.slice(0, 26) + '…' : x.name)} <small>${fmtSize(x.size)}</small><button type="button" data-rm="${i}" title="เอาออก">✕</button></span>`).join('')}
      ${!quick && !list.length ? '<span class="atthint">ลากไฟล์มาวาง หรือ Ctrl+V รูปได้</span>' : ''}`;
    const pick = tray.querySelector('.attbtn'); if (pick) pick.onclick = () => openPicker(el);
    const lk = tray.querySelector('.attlink'); if (lk) lk.onclick = () => addLink(el);
    tray.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { list.splice(+b.dataset.rm, 1); paint(el); });
  }
  function openPicker(el) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true;
    inp.onchange = () => upload(el, [...inp.files]);
    inp.click();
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
    const block = '\n\n📎 ไฟล์แนบ (เปิดอ่านไฟล์เหล่านี้ประกอบงานด้วย):\n' + ok.map((x) => `- \`${x.rel}\` (${kindOf(x.name)} · ${fmtSize(x.size)})`).join('\n');
    return (String(text || '').trim() || 'ดูไฟล์แนบแล้วสรุปให้หน่อย') + block;
  }
  // ชื่อไฟล์ที่อัปโหลดแล้ว (ใช้กับคำสั่งหลายแผนกที่ต้องคัดลอกไฟล์ไปทุกห้อง)
  const staged = (key) => (ATT.get(key) || []).filter((x) => x.status === 'ok').map((x) => x.rel.split('/').pop());
  const count = (key) => (ATT.get(key) || []).filter((x) => x.status === 'ok').length;

  // ---------- ลาก/วาง/แปะ ----------
  const fieldFrom = (t) => (t && t.closest ? t.closest('[data-attkey]') : null);
  let dragDepth = 0;
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].some((t) => t === 'Files' || t === 'text/uri-list');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; dragDepth++; document.body.classList.add('att-dragging'); });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove('att-dragging'); });
  window.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragDepth = 0; document.body.classList.remove('att-dragging');
    const el = fieldFrom(e.target) || fallbackField();
    if (!el) return;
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
  root.Attach = { take, staged, count, upload, addLink, pick: openPicker };
})(window);
