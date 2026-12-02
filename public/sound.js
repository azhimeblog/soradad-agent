// ===== เสียงเอฟเฟกต์ 8-bit — สังเคราะห์สดด้วย Web Audio ไม่ต้องมีไฟล์เสียง =====
// SFX.play('done' | 'error' | 'start' | 'ping' | 'meow' | 'talk' | 'click') · ปุ่ม 🔊/🔇 ที่แถบบน (จำค่าไว้ใน localStorage)
(function (root) {
  const VOL = 0.13;
  let ctx = null, master = null, muted = false;
  try { muted = localStorage.getItem('oa-mute') === '1'; } catch (e) {}
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note → Hz

  function ac() {
    if (!ctx) {
      const C = root.AudioContext || root.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : VOL;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(f, t0, dur, type = 'square', vol = 1, slideTo = null) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = document.documentElement.dataset.ui === 'pro' ? 'sine' : type;
    o.frequency.setValueAtTime(f, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.setValueAtTime(vol, t0 + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  const SOUNDS = {
    click: (t) => tone(N(84), t, 0.035, 'square', 0.25),
    start: (t) => { tone(N(72), t, 0.07, 'square', 0.6); tone(N(79), t + 0.07, 0.11, 'square', 0.6); },
    done: (t) => { // ติ๊ง-ติ๊ง-ติ๊ง-ติ๊ง~ แบบเก็บเหรียญ
      [72, 76, 79, 84].forEach((n, i) => tone(N(n), t + i * 0.08, i === 3 ? 0.32 : 0.09, 'square', 0.7));
      tone(N(48), t, 0.4, 'triangle', 0.8);
    },
    error: (t) => { [67, 63, 58].forEach((n, i) => tone(N(n), t + i * 0.13, 0.15, 'square', 0.6)); tone(N(43), t + 0.39, 0.3, 'triangle', 0.8); },
    ping: (t) => { tone(N(88), t, 0.09, 'triangle', 1); tone(N(93), t + 0.1, 0.22, 'triangle', 1); },
    meow: (t) => { tone(N(81), t, 0.14, 'triangle', 0.9, N(88)); tone(N(88), t + 0.13, 0.26, 'triangle', 0.9, N(76)); tone(N(88), t + 0.13, 0.2, 'square', 0.12, N(76)); },
    talk: (t) => { for (let k = 0; k < 5; k++) tone(N(70 + Math.floor(Math.random() * 10)), t + k * 0.065, 0.05, 'square', 0.3); },
  };
  const last = {};
  function play(name) {
    if (muted || !SOUNDS[name] || document.hidden && name === 'click') return;
    const pro = document.documentElement.dataset.ui === 'pro';
    if (pro && ['click', 'talk', 'meow', 'start'].includes(name)) return; // โหมดจริงจัง: เหลือแค่เสียงงานเสร็จ/ติดปัญหา/แจ้งเตือน
    const now = performance.now();
    if (now - (last[name] || 0) < (name === 'click' ? 60 : 350)) return; // กันเสียงซ้อนรัว
    last[name] = now;
    if (!ac()) return;
    SOUNDS[name](ctx.currentTime + 0.01);
  }
  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('oa-mute', m ? '1' : '0'); } catch (e) {}
    if (master) master.gain.value = m ? 0 : VOL;
    const b = document.getElementById('btnSound');
    if (b) { b.textContent = m ? '🔇' : '🔊'; b.title = m ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'; }
  }

  // เบราว์เซอร์ให้เล่นเสียงได้หลังผู้ใช้คลิกครั้งแรก
  root.addEventListener('pointerdown', () => ac(), { once: true, capture: true });
  // เสียงคลิกปุ่มเบาๆ
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && b.id !== 'btnSound') play('click'); }, true);
  // ปุ่ม 🔊 ที่แถบบน
  const zoom = document.querySelector('.zoom');
  if (zoom) {
    const b = document.createElement('button');
    b.id = 'btnSound';
    b.onclick = () => { setMuted(!muted); if (!muted) { ac(); play('done'); } };
    zoom.insertBefore(b, document.getElementById('btnTeam'));
  }
  setMuted(muted);
  // ปุ่มสลับธีม สว่าง/มืด (ค่าเริ่มต้นตั้งใน <head> ของ index.html)
  if (zoom) {
    const t = document.createElement('button');
    t.id = 'btnTheme';
    const st = document.getElementById('setTheme'); // ปุ่มเดียวกันในหน้าตั้งค่า
    const label = () => { const dark = document.documentElement.dataset.theme === 'dark'; t.textContent = dark ? '☀️' : '🌙'; t.title = dark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'; if (st) { st.textContent = dark ? '☀️ โหมดสว่าง' : '🌙 โหมดมืด'; st.title = t.title; } };
    t.onclick = () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('oa-theme', next); } catch (e) {}
      label();
      if (typeof render === 'function') render(); // เปลี่ยนฉากเป็นกลางวัน/กลางคืนตามธีม
    };
    if (st) st.onclick = () => t.onclick();
    label();
    zoom.insertBefore(t, document.getElementById('btnSound'));
  }
  root.SFX ={ play, setMuted, get muted() { return muted; } };
})(window);
