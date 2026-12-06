// ===== สกิน UI: 🎮 พิกเซล (เดิม) / 💼 จริงจัง (pro.js) / ⚔️ Diablo / 🐉 D&D / 🫧 กระจกละมุน — จำใน localStorage 'oa-ui' (ค่าเริ่มต้นตั้งใน <head>) =====
// โหมด Diablo มีลูกแก้วแดง (งานที่กำลังทำ) · ลูกแก้วน้ำเงิน (งานเสร็จวันนี้) · แถบ EXP รวมทั้งออฟฟิศ
// ใช้ของจาก app.js: state, $, lvInfo, XP_NEED, render, renderPanelHead
(function () {
  const UIS = [{ id: 'pixel', icon: '🎮', name: 'พิกเซล' }, { id: 'pro', icon: '💼', name: 'จริงจัง' }, { id: 'diablo', icon: '⚔️', name: 'Diablo' }, { id: 'dnd', icon: '🐉', name: 'D&D' }, { id: 'glass', icon: '🫧', name: 'กระจกละมุน' }, { id: 'mmo', icon: '🗡️', name: 'MMO คลาสสิก' }, { id: 'rpg', icon: '🛡️', name: 'RPG ผจญภัย' }];
  const cur = () => document.documentElement.dataset.ui || 'pixel';
  function setUI(id) {
    if (!UIS.some((x) => x.id === id) || id === cur()) return;
    document.documentElement.dataset.ui = id;
    try { localStorage.setItem('oa-ui', id); } catch (e) {}
    buttons(); hud();
    state.vb = null; // ผังโหมดจริงจังคนละขนาดกับฉากพิกเซล → จัดพอดีจอใหม่
    if (typeof renderSettings === 'function') renderSettings();
    if (typeof render === 'function') render(); // ป้ายชื่อในฉากเปลี่ยนสีตามสกิน
    if (state.sel !== null && typeof renderPanelHead === 'function') renderPanelHead();
  }
  function buttons() {
    const c = UIS.find((x) => x.id === cur()), next = UIS[(UIS.indexOf(c) + 1) % UIS.length];
    const b = $('#btnUI'); if (b) { b.textContent = c.icon; b.title = `หน้าตา UI: ${c.name} — คลิกเพื่อเปลี่ยนเป็น ${next.name}`; }
    const s = $('#setUI'); if (s) s.innerHTML = UIS.map((x) => `<button data-uiopt="${x.id}" class="${x.id === c.id ? 'primary' : ''}">${x.icon} ${x.name}</button>`).join('');
  }
  // ---------- ลูกเต๋า d20 (สกิน D&D) — คลิกเพื่อทอย ----------
  const D = document.createElement('div'); D.className = 'dnd20'; D.textContent = '20'; D.title = 'ทอย d20 🎲';
  let spin = 0;
  D.onclick = () => {
    const n = 1 + Math.floor(Math.random() * 20); spin += 360 + Math.floor(Math.random() * 4) * 90;
    D.style.transform = `rotate(${spin}deg) scale(1.15)`; D.className = 'dnd20';
    setTimeout(() => { D.textContent = n; D.style.transform = `rotate(${spin}deg)`; if (n === 20) D.classList.add('nat20'); if (n === 1) D.classList.add('nat1'); }, 250);
  };
  document.body.appendChild(D);
  // ---------- HUD แบบ Diablo ----------
  const orb = (side, tip) => {
    const d = document.createElement('div'); d.className = 'dorb ' + side; d.title = tip;
    d.innerHTML = '<div class="glass"><div class="liq"></div><div class="shine"></div></div><div class="rim"></div><div class="num"></div>';
    document.body.appendChild(d); return d;
  };
  const L = orb('l', 'ลูกแก้วแดง = งานที่น้องๆ กำลังทำอยู่ตอนนี้');
  const R = orb('r', 'ลูกแก้วน้ำเงิน = งานที่เสร็จวันนี้');
  const X = document.createElement('div'); X.className = 'dxp'; X.innerHTML = '<i></i><span></span>'; document.body.appendChild(X);
  function hud() {
    if (cur() !== 'diablo' || typeof state === 'undefined' || !state.rooms) return;
    const tasks = state.tasks || [], day = new Date(); day.setHours(0, 0, 0, 0);
    const running = tasks.filter((t) => t.status === 'running').length;
    const doneToday = tasks.filter((t) => t.status === 'done' && t.endedAt >= day.getTime()).length;
    const rooms = Math.max(1, state.rooms.length);
    L.querySelector('.liq').style.height = `${Math.max(running ? 18 : 6, Math.min(100, (running / rooms) * 100))}%`;
    L.querySelector('.num').innerHTML = `<div><b>${running}</b>กำลังทำ</div>`;
    R.querySelector('.liq').style.height = `${Math.max(6, Math.min(100, doneToday * 10))}%`;
    R.querySelector('.num').innerHTML = `<div><b>${doneToday}</b>เสร็จวันนี้</div>`;
    // EXP รวมทั้งออฟฟิศ (ใช้สูตรเลเวลเดียวกับน้อง แต่หาร 3 เพราะรวมหลายห้อง)
    const total = Object.values(state.xp || {}).reduce((s, x) => s + (x.xp || 0), 0) / 3;
    const lv = Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * total)) / 2));
    const lo = XP_NEED(lv), hi = XP_NEED(lv + 1), pct = Math.max(0, Math.min(1, (total - lo) / (hi - lo)));
    X.querySelector('i').style.width = (pct * 100).toFixed(1) + '%';
    X.querySelector('span').textContent = `ออฟฟิศ Lv.${lv} · ${Math.round(total - lo)}/${hi - lo} EXP`;
    X.title = 'EXP รวมของน้องทุกห้อง';
  }
  const b = $('#btnUI'); if (b) b.onclick = () => { const i = UIS.findIndex((x) => x.id === cur()); setUI(UIS[(i + 1) % UIS.length].id); };
  const s = $('#setUI'); if (s) s.onclick = (e) => { const t = e.target.closest("[data-uiopt]"); if (t) setUI(t.dataset.uiopt); };
  window.addEventListener('storage', (e) => { if (e.key === 'oa-ui' && e.newValue && e.newValue !== cur()) { document.documentElement.dataset.ui = e.newValue; buttons(); hud(); state.vb = null; if (typeof render === 'function') render(); } });
  buttons();
  setInterval(hud, 1500); hud();
  window.OfficeUI = { setUI, hud };
})();
