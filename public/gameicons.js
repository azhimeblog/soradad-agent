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
  };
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
  function swapOut() { document.querySelectorAll('img.gi').forEach((i) => i.replaceWith(document.createTextNode(i.alt))); }
  function run() {
    queued = false; busy = true;
    try { if (on()) swapIn(document.body); else if (document.querySelector('img.gi')) swapOut(); } finally { busy = false; obs.takeRecords(); }
  }
  const obs = new MutationObserver(() => { if (busy || queued) return; queued = true; setTimeout(run, 30); });
  function start() {
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    new MutationObserver(() => { queued = true; setTimeout(run, 30); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-ui'] });
    run();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
