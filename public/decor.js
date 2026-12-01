// ===== 🎨 แต่งห้อง: สีห้อง · สีพรม · ของแต่ง 4 ช่อง =====
// เก็บที่ /api/decor → office.decor[roomId] (ค่าที่รับได้ต้องตรงกับ server.js) · office.js วาดจาก state.office.decor
(function () {
  const ITEMS = [
    ['', '— ว่าง —'], ['bigplant', '🌴 ต้นไม้ใหญ่'], ['sofa', '🛋️ โซฟา'], ['bean', '🫘 บีนแบ็ก'], ['trophy', '🏆 ถ้วยรางวัล'],
    ['board', '📋 ไวท์บอร์ด'], ['coffee', '☕ มุมกาแฟ'], ['dumbbell', '🏋️ ชั้นดัมเบล'], ['lamp', '💡 โคมไฟตั้งพื้น'],
    ['books', '📚 ชั้นหนังสือเตี้ย'], ['fish', '🐠 ตู้ปลา'],
  ];
  const SLOTS = ['มุมหน้าซ้าย', 'หลังห้อง (ขวา)', 'ข้างขวา', 'ข้างซ้าย'];
  const WALLS = ['#FD5003', '#044394', '#e0505f', '#ff9f43', '#ffd23f', '#5fbf7a', '#2f9c8f', '#4d8bff', '#8a4fff', '#d6336c', '#8a5a30', '#5b6b82'];
  const RUGS = ['#f4ece0', '#e9dcc4', '#fde2c8', '#ffe9a8', '#d9f0d3', '#cfe8f5', '#e4dcf7', '#f7d6e0', '#d8d8d8', '#5e6168'];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let roomId = null;

  const cur = () => {
    const d = ((state.office && state.office.decor) || {})[roomId] || {};
    return { color: d.color || '', rug: d.rug || '', items: Array.isArray(d.items) ? [...d.items, '', '', '', ''].slice(0, 4) : ['', '', '', ''] };
  };
  async function save(d) {
    const empty = !d.color && !d.rug && d.items.every((k) => !k);
    try {
      state.office = await api('/api/decor', { body: { room: roomId, decor: empty ? null : d } });
      state._roomSig = null; if (typeof render === 'function') render();
      paint();
    } catch (e) { if (typeof toast === 'function') toast('บันทึกไม่สำเร็จ: ' + e.message); }
  }
  function sw(list, val, key, defLabel) {
    return `<div class="dcSw"><button type="button" data-k="${key}" data-v="" class="def ${val ? '' : 'on'}" title="${defLabel}">${defLabel}</button>`
      + list.map((c) => `<button type="button" data-k="${key}" data-v="${c}" class="${val.toLowerCase() === c.toLowerCase() ? 'on' : ''}" style="background:${c}" title="${c}"></button>`).join('') + '</div>';
  }
  function paint() {
    const box = document.getElementById('decorDlg'); if (!box || !roomId && roomId !== '') return;
    const r = typeof roomById === 'function' ? roomById(roomId) : null;
    const d = cur();
    box.querySelector('.dcTitle').textContent = '🎨 แต่งห้อง · ' + (r ? r.name : roomId);
    box.querySelector('.dcBody').innerHTML =
      `<b>สีห้อง (ผนังกั้น + ขอบพรม)</b>${sw(WALLS, d.color, 'color', 'ตามตัวละคร')}`
      + `<b>สีพรม</b>${sw(RUGS, d.rug, 'rug', 'แบบเดิม')}`
      + `<b>ของแต่งห้อง</b><div class="dcSlots">${SLOTS.map((n, i) => `<label>${n}${i === 1 && r && r.kind === 'video' ? ' <small>(ห้องวิดีโอมีไฟสตูดิโอตรงนี้)</small>' : ''}<select data-slot="${i}">${ITEMS.map(([k, l]) => `<option value="${k}" ${d.items[i] === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}</div>`
      + `<p class="muted">ขอบบนของผนังกั้นห้องเป็นสีทีม · จัดทีมได้ที่ปุ่ม 👥 ทีม ห้องในทีมเดียวกันจะนั่งติดกัน</p>`;
    box.querySelectorAll('.dcSw button').forEach((b) => b.onclick = () => { const n = cur(); n[b.dataset.k] = b.dataset.v; save(n); });
    box.querySelectorAll('select[data-slot]').forEach((s) => s.onchange = () => { const n = cur(); n.items[+s.dataset.slot] = s.value; save(n); });
  }
  function ensure() {
    let box = document.getElementById('decorDlg');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'decorDlg'; box.className = 'hidden';
    box.innerHTML = `<div class="dcBox sbox"><div class="mhead"><b class="dcTitle">🎨 แต่งห้อง</b><button type="button" class="dcReset">↺ คืนค่าเดิม</button><button type="button" class="icon dcClose">✕</button></div><div class="dcBody"></div></div>`;
    document.body.appendChild(box);
    const close = () => { box.classList.add('hidden'); roomId = null; };
    box.querySelector('.dcClose').onclick = close;
    box.onclick = (e) => { if (e.target === box) close(); };
    box.querySelector('.dcReset').onclick = () => save({ color: '', rug: '', items: ['', '', '', ''] });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.classList.contains('hidden')) close(); });
    return box;
  }
  window.Decor = {
    open(id) { roomId = id; ensure().classList.remove('hidden'); paint(); },
    refresh() { const b = document.getElementById('decorDlg'); if (b && !b.classList.contains('hidden')) paint(); },
  };
})();
