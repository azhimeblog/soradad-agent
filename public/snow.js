// ===== ❄️ หิมะตก — เฉพาะฉาก 🏰 ลานเมืองหลวง (plaza) · เปิด/ปิดที่ปุ่ม ❄️ ในเมนู HUD (จำใน localStorage 'oa-snow', ค่าเริ่มต้น = เปิด) =====
// canvas โปร่งใสทับฉาก (ใต้ HUD) · เกล็ด 3 ชั้นความลึก ใกล้ = ใหญ่/เร็ว/ชัด · ลมพัดเปลี่ยนทิศช้าๆ · หยุดวาดเมื่อซ่อนหน้าต่าง
// ผู้ใช้ตั้ง "ลดการเคลื่อนไหว" ในระบบ → วาดเกล็ดนิ่งครั้งเดียว ไม่ขยับ
(function () {
  const stage = document.getElementById('stage'); if (!stage) return;
  const cv = document.createElement('canvas'); cv.id = 'snowFx'; cv.setAttribute('aria-hidden', 'true');
  stage.appendChild(cv);
  const ctx = cv.getContext('2d');
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let enabled = true; try { enabled = localStorage.getItem('oa-snow') !== '0'; } catch (e) {}
  let flakes = [], W = 0, H = 0, DPR = 1, raf = 0, last = 0, wind = 0, windT = 0;
  const active = () => enabled && document.documentElement.classList.contains('mmo-hud');

  function size() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = stage.clientWidth; H = stage.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = Math.min(460, Math.round((W * H) / 4200));
    while (flakes.length < n) flakes.push(make(true));
    flakes.length = n;
  }
  function make(anyY) {
    const z = Math.random(); // 0 = ไกล · 1 = ใกล้
    return { x: Math.random() * W, y: anyY ? Math.random() * H : -10, z, r: 1.2 + z * z * 4.2, vy: 18 + z * 55, sw: Math.random() * Math.PI * 2, sws: 0.6 + Math.random() * 1.2, a: 0.5 + z * 0.5 };
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      ctx.globalAlpha = f.a * 0.55; ctx.fillStyle = '#6f86ad'; ctx.beginPath(); ctx.arc(f.x, f.y + 0.6, f.r + 0.9, 0, Math.PI * 2); ctx.fill(); // ขอบเทาฟ้า ให้เห็นบนพื้นหินสีอ่อน
      ctx.globalAlpha = f.a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      if (f.r > 3) { ctx.globalAlpha = f.a * 0.22; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 2.2, 0, Math.PI * 2); ctx.fill(); } // เกล็ดใกล้มีแสงฟุ้ง
    }
    ctx.globalAlpha = 1;
  }
  function tick(t) {
    raf = 0; if (!active() || document.hidden) return;
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    windT += dt; wind = Math.sin(windT * 0.13) * 22 + Math.sin(windT * 0.47) * 8; // ลมพัดไปมาช้าๆ
    for (const f of flakes) {
      f.sw += f.sws * dt;
      f.y += f.vy * dt; f.x += (wind * (0.4 + f.z) + Math.sin(f.sw) * (6 + f.z * 10)) * dt;
      if (f.y > H + 8) Object.assign(f, make(false), { x: Math.random() * W });
      if (f.x > W + 8) f.x = -8; else if (f.x < -8) f.x = W + 8;
    }
    draw(); raf = requestAnimationFrame(tick);
  }
  function sync() {
    const on = active();
    document.documentElement.classList.toggle('snow-on', on);
    const b = document.querySelector('#mmoMenu [data-m="snow"]'); if (b) { b.classList.toggle('off', !enabled); b.title = enabled ? 'หิมะตก: เปิด (คลิกเพื่อปิด)' : 'หิมะตก: ปิด (คลิกเพื่อเปิด)'; }
    if (!on) { if (raf) cancelAnimationFrame(raf); raf = 0; ctx.clearRect(0, 0, W, H); return; }
    if (cv.width !== Math.round(stage.clientWidth * DPR) || !flakes.length) size();
    if (still) { draw(); return; }
    if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
  }
  function toggle() { enabled = !enabled; try { localStorage.setItem('oa-snow', enabled ? '1' : '0'); } catch (e) {} sync(); }
  window.addEventListener('resize', () => { if (active()) { size(); if (still) draw(); } });
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); // mmohud สลับคลาส mmo-hud ตามฉาก
  sync();
  window.SNOW = { toggle, on: () => enabled };
})();
