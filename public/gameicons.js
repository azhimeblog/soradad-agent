// ===== ไอคอน 2D แบบเกม (วาดโดย Codex) แทนอีโมจิบนปุ่ม — เฉพาะสกิน 🛡️ RPG ผจญภัย และ 🗡️ MMO คลาสสิก =====
// เดินหาอีโมจิในปุ่ม/ชิป แล้วแทนด้วย <img class="gi" alt="อีโมจิเดิม"> · สลับไปสกินอื่น = คืนเป็นอีโมจิเหมือนเดิม
// ปุ่มที่แอปวาดข้อความใหม่ (เช่นชิปนับงาน) จะถูกแทนให้อีกครั้งอัตโนมัติผ่าน MutationObserver
// ภาพอยู่ที่ art/gicons/<ชื่อ>.webp (64px) · ต้นฉบับ + brief อยู่ที่ 1-toptreader/mmo-ui/gicons/
(function () {
  const MAP = {
    '💹': 'ports', '⌨': 'keyboard', '🙋': 'hand', '✅': 'check', '🏰': 'castle', '🛡': 'shield', '⏰': 'clock', '🧮': 'abacus',
    '👤': 'user', '☀': 'sun', '🌙': 'moon', '🎵': 'music', '🎶': 'music', '🔊': 'sound', '🔈': 'sound', '🔇': 'mute', '👥': 'team', '⚙': 'gear',
    '📜': 'scroll', '🏠': 'house', '📁': 'folder', '📂': 'folderopen', '📎': 'clip', '📊': 'chart', '💬': 'chat', '🚀': 'rocket',
    '🙈': 'eyeclosed', '🔗': 'link', '↗': 'external', '📤': 'outbox', '🔄': 'refresh', '💾': 'save', '⬇': 'download', '⬆': 'upload',
    '📦': 'crate', '⭐': 'star', '✏': 'quill', '🎨': 'palette', '↩': 'reply', '▶': 'play', '📋': 'clipboard', '⏳': 'hourglass',
    '👀': 'eye', '👁': 'eye', '🔓': 'unlock', '🤖': 'robot', '🧠': 'brain', '🎙': 'mic', '🎤': 'mic', '➤': 'send',
    '🟠': 'orb_orange', '🔵': 'orb_blue', '🔷': 'gem_cyan', '🟢': 'orb_green', '🔒': 'lock', '🔍': 'search', '🔎': 'search', '🔔': 'bell', '🗑': 'trash', '🔑': 'key', '🗺': 'map', '🧭': 'compass', '❄': 'snowflake',
  };
  // แถบล่าง: <option> ใส่รูปไม่ได้ → ตัดอีโมจิออกจากข้อความตัวเลือก แล้ววางไอคอนของตัวที่เลือกอยู่ไว้ชิดซ้ายในกล่องแทน
  const SELQ = '#quickbar select';
  const SKINS = ['rpg', 'mmo'];
  const SEL = 'button, .chip, .mmoTitle';
  const RE = new RegExp('(' + Object.keys(MAP).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\uFE0F?', 'gu');
  const on = () => SKINS.includes(document.documentElement.dataset.ui);
  let busy = false, queued = false;

  function swapIn(root) {
    const els = root.matches && root.matches(SEL) ? [root] : [];
    els.push(...(root.querySelectorAll ? root.querySelectorAll(SEL) : []));
    for (const el of els) {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
      while (w.nextNode()) { RE.lastIndex = 0; if (RE.test(w.currentNode.nodeValue)) nodes.push(w.currentNode); }
      for (const t of nodes) {
        const frag = document.createDocumentFragment(), s = t.nodeValue; let last = 0; RE.lastIndex = 0; let m;
        while ((m = RE.exec(s))) {
          if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
          const img = document.createElement('img'); img.className = 'gi'; img.alt = m[0]; img.draggable = false;
          img.src = 'art/gicons/' + MAP[m[1]] + '.webp'; frag.appendChild(img); last = m.index + m[0].length;
        }
        if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
        t.replaceWith(frag);
      }
    }
  }
  function selIcons() {
    for (const s of document.querySelectorAll(SELQ)) {
      for (const o of s.options) {
        if (o.dataset.gs != null && o.text === o.dataset.gs) continue; // ทำไปแล้วและแอปยังไม่ได้เขียนข้อความใหม่
        RE.lastIndex = 0; const m = RE.exec(o.text);
        if (m && m.index === 0) { o.dataset.gt = o.text; o.dataset.gi = MAP[m[1]]; o.text = o.text.slice(m[0].length).trimStart(); o.dataset.gs = o.text; }
      }
      let img = s.previousElementSibling;
      if (!img || !img.classList.contains('gsel')) { img = document.createElement('img'); img.className = 'gi gsel'; img.alt = ''; img.draggable = false; s.before(img); s.classList.add('has-gi'); }
      const o = s.options[s.selectedIndex], n = o && o.dataset.gi, src = n ? 'art/gicons/' + n + '.webp' : '';
      if ((img.getAttribute('src') || '') !== src) { if (src) img.src = src; else img.removeAttribute('src'); }
      img.style.visibility = n ? '' : 'hidden';
    }
  }
  function swapOut() {
    document.querySelectorAll('img.gsel').forEach((i) => i.remove());
    document.querySelectorAll('select.has-gi').forEach((s) => s.classList.remove('has-gi'));
    document.querySelectorAll('option[data-gt]').forEach((o) => { if (o.text === o.dataset.gs) o.text = o.dataset.gt; delete o.dataset.gt; delete o.dataset.gi; delete o.dataset.gs; });
    document.querySelectorAll('img.gi').forEach((i) => i.replaceWith(document.createTextNode(i.alt)));
  }
  function run() {
    queued = false; busy = true;
    try { if (on()) { swapIn(document.body); selIcons(); } else if (document.querySelector('img.gi, option[data-gt]')) swapOut(); } finally { busy = false; obs.takeRecords(); }
  }
  // เปลี่ยนตัวเลือก (หรือแอปตั้งค่า select เองโดยไม่ส่ง event) → อัปเดตไอคอนในกล่อง
  document.addEventListener('change', (e) => { if (on() && e.target.matches && e.target.matches(SELQ)) { busy = true; try { selIcons(); } finally { busy = false; obs.takeRecords(); } } });
  setInterval(() => { if (on() && document.querySelector(SELQ)) { busy = true; try { selIcons(); } finally { busy = false; obs.takeRecords(); } } }, 1000);
  const obs = new MutationObserver(() => { if (busy || queued) return; queued = true; setTimeout(run, 30); });
  function start() {
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    new MutationObserver(() => { queued = true; setTimeout(run, 30); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-ui'] });
    run();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
