// ===== 🎵 เพลง lofi สำหรับนั่งทำงาน — แต่งสดด้วย Web Audio (ไม่มีไฟล์เพลง ไม่ติดลิขสิทธิ์ เล่นวนไม่ซ้ำ) =====
// คอร์ดแจ๊สเปียโนไฟฟ้า · เบสนุ่ม · กลองสวิงเบาๆ · เสียงแผ่นเสียงแตกๆ · ฝนตก (เลือกได้)
// ปุ่ม 🎵 ที่แถบบน: เล่น/หยุด · เพลงใหม่ · ระดับเสียง · ฝน — จำค่าไว้ใน localStorage
(function (root) {
  if (document.documentElement.classList.contains('wallpaper')) return; // โหมดวอลเปเปอร์ไม่เล่นเพลง
  const LS = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const SS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const S = { on: LS('oa-music-on', '0') === '1', vol: +LS('oa-music-vol', '0.5'), rain: LS('oa-music-rain', '0') === '1', playing: false };
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
  let ctx = null, master, lp, comp, pianoBus, bassBus, drumBus, verb, wowGain, rainGain, vinylGain, noiseBuf;
  let timer = null, nextBar = 0, bar = 0, track = null;

  // ---------- เสียงพื้นฐาน ----------
  function setup() {
    if (ctx) return true;
    const C = root.AudioContext || root.webkitAudioContext; if (!C) return false;
    ctx = new C();
    master = ctx.createGain(); master.gain.value = 0;
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.3;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    lp.connect(comp); comp.connect(master); master.connect(ctx.destination);
    // ห้องเสียง (reverb) จาก impulse ที่สร้างเอง
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    verb.buffer = ir;
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.32; verb.connect(verbOut); verbOut.connect(lp);
    pianoBus = ctx.createGain(); pianoBus.gain.value = 0.7; pianoBus.connect(lp); pianoBus.connect(verb);
    bassBus = ctx.createGain(); bassBus.gain.value = 0.6; const bassLP = ctx.createBiquadFilter(); bassLP.type = 'lowpass'; bassLP.frequency.value = 420; bassBus.connect(bassLP); bassLP.connect(lp);
    drumBus = ctx.createGain(); drumBus.gain.value = 0.5; const drumLP = ctx.createBiquadFilter(); drumLP.type = 'lowpass'; drumLP.frequency.value = 5200; drumBus.connect(drumLP); drumLP.connect(lp);
    // เทปยืด (wow): คลื่นช้าๆ ไปแกว่งระดับเสียงเปียโน
    const wow = ctx.createOscillator(); wow.frequency.value = 0.45; wowGain = ctx.createGain(); wowGain.gain.value = 7; wow.connect(wowGain); wow.start();
    // noise ใช้ทำกลอง แผ่นเสียง และฝน
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // แผ่นเสียง: ฟู่เบาๆ + แกรบสุ่ม
    const hiss = ctx.createBufferSource(); hiss.buffer = noiseBuf; hiss.loop = true;
    const hissF = ctx.createBiquadFilter(); hissF.type = 'bandpass'; hissF.frequency.value = 2600; hissF.Q.value = 0.6;
    vinylGain = ctx.createGain(); vinylGain.gain.value = 0.012; hiss.connect(hissF); hissF.connect(vinylGain); vinylGain.connect(master); hiss.start();
    // ฝน
    const rain = ctx.createBufferSource(); rain.buffer = noiseBuf; rain.loop = true; rain.playbackRate.value = 0.7;
    const rl = ctx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 1400;
    const rh = ctx.createBiquadFilter(); rh.type = 'highpass'; rh.frequency.value = 350;
    rainGain = ctx.createGain(); rainGain.gain.value = 0;
    rain.connect(rl); rl.connect(rh); rh.connect(rainGain); rainGain.connect(master); rain.start();
    return true;
  }
  const env = (g, t, a, peak, d, sus, rel, end) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(sus, 0.0001), t + a + d); g.gain.setValueAtTime(Math.max(sus, 0.0001), end); g.gain.exponentialRampToValueAtTime(0.0001, end + rel); };

  // เปียโนไฟฟ้านุ่มๆ
  function epiano(note, t, dur, vel) {
    const f = N(note), g = ctx.createGain(), filt = ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.setValueAtTime(900 + vel * 1600, t); filt.frequency.exponentialRampToValueAtTime(700, t + dur);
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2.001;
    const bell = ctx.createGain(); bell.gain.setValueAtTime(0.25 * vel, t); bell.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    [o1, o2].forEach((o) => wowGain.connect(o.detune));
    o1.connect(filt); o2.connect(bell); bell.connect(filt); filt.connect(g); g.connect(pianoBus);
    env(g, t, 0.012, 0.16 * vel, 0.9, 0.07 * vel, 0.9, t + dur);
    o1.start(t); o2.start(t); o1.stop(t + dur + 1); o2.stop(t + dur + 1);
  }
  function bass(note, t, dur, vel) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = N(note); o2.type = 'triangle'; o2.frequency.value = N(note);
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(bassBus);
    env(g, t, 0.02, 0.5 * vel, 0.3, 0.32 * vel, 0.25, t + dur);
    o.start(t); o2.start(t); o.stop(t + dur + 0.4); o2.stop(t + dur + 0.4);
  }
  function lead(note, t, dur, vel) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'sine'; o.frequency.value = N(note); wowGain.connect(o.detune);
    f.type = 'lowpass'; f.frequency.value = 2200;
    o.connect(f); f.connect(g); g.connect(pianoBus);
    env(g, t, 0.03, 0.09 * vel, 0.5, 0.04 * vel, 0.8, t + dur);
    o.start(t); o.stop(t + dur + 1);
  }
  function noise(t, dur, type, freq, q, vol, dest) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 1;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || drumBus);
    const off = Math.random() * 2; s.start(t, off); s.stop(t + dur + 0.05);
  }
  function kick(t, vel) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    g.gain.setValueAtTime(0.9 * vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g); g.connect(drumBus); o.start(t); o.stop(t + 0.35);
  }
  function snare(t, vel) {
    noise(t, 0.2, 'bandpass', 1700, 0.8, 0.38 * vel);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 185; o.type = 'triangle';
    g.gain.setValueAtTime(0.18 * vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(drumBus); o.start(t); o.stop(t + 0.12);
  }
  const hat = (t, vel, open) => noise(t, open ? 0.22 : 0.045, 'highpass', 7200, 0.5, 0.11 * vel);
  const crackle = (t) => noise(t, 0.008, 'highpass', 2500, 0.3, 0.05 + Math.random() * 0.06, master);

  // ---------- แต่งเพลง ----------
  const QUAL = { M7: [0, 4, 7, 11, 14], m7: [0, 3, 7, 10, 14], d7: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14, 17] };
  const PROGS = [ // [ขั้นของสเกลเมเจอร์ (semitone), คุณภาพคอร์ด]
    [[2, 'm7'], [7, 'd7'], [0, 'M7'], [9, 'm7']],
    [[0, 'M7'], [9, 'm7'], [2, 'm7'], [7, 'd7']],
    [[5, 'M7'], [4, 'm7'], [2, 'm7'], [0, 'M7']],
    [[9, 'm9'], [5, 'M7'], [0, 'M7'], [7, 'd7']],
    [[2, 'm9'], [7, 'd7'], [4, 'm7'], [9, 'm7']],
    [[5, 'M7'], [7, 'd7'], [4, 'm7'], [9, 'm9']],
  ];
  const NAMES_A = ['coffee', 'rainy', 'sleepy', 'late', 'soft', 'warm', 'quiet', 'sunday', 'midnight', 'cozy', 'paper', 'window'];
  const NAMES_B = ['desk', 'commit', 'steam', 'notes', 'cat nap', 'deadline', 'keyboard', 'lamp', 'clouds', 'tea', 'pixels', 'office'];
  const KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function newTrack() {
    const seed = Math.floor(Math.random() * 1e9), R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)];
    const key = 48 + Math.floor(R() * 7); // C3..F#3
    return {
      seed, R, key, bpm: 68 + Math.floor(R() * 14), prog: pick(PROGS), swing: 0.12 + R() * 0.1,
      kickVar: Math.floor(R() * 3), melody: 0.25 + R() * 0.4, halfBars: R() < 0.35,
      name: `${pick(NAMES_A)} ${pick(NAMES_B)}`, keyName: KEYS[key % 12], bars: 32,
    };
  }
  const voicing = (rootNote, q) => { let notes = QUAL[q].map((i) => rootNote + i); while (notes[0] < 55) notes = notes.map((n) => n + 12); while (notes[0] > 62) notes = notes.map((n) => n - 12); return notes; };
  const PENTA = [0, 2, 4, 7, 9];

  function scheduleBar(t) {
    const T = track, R = T.R, beat = 60 / T.bpm, barLen = beat * 4, step = beat / 4;
    const ci = (T.halfBars ? Math.floor(bar / 2) : bar) % T.prog.length, [deg, q] = T.prog[ci];
    const rootNote = T.key + deg, notes = voicing(rootNote, q);
    const breakdown = bar % 16 >= 14 && bar > 8; // พักกลองช่วงท้ายทุก 16 ห้อง
    const intro = bar < 2;
    // เปียโน: กดคอร์ดแบบไล่นิ้ว + บางห้องกดซ้ำจังหวะยก
    notes.forEach((n, i) => epiano(n, t + i * 0.018 + R() * 0.01, barLen * 0.9, 0.7 + R() * 0.25));
    if (R() < 0.5) notes.slice(1, 4).forEach((n, i) => epiano(n, t + beat * 2.5 + i * 0.015, beat * 1.3, 0.45));
    // เบส
    if (!intro) { bass(rootNote - 12, t, beat * 1.7, 0.9); bass(rootNote - 12 + (R() < 0.5 ? 7 : 12), t + beat * 2 + step * T.swing * 2, beat * 1.4, 0.7); }
    // เมโลดี้บางๆ
    if (!intro) for (let k = 0; k < 4; k++) if (R() < T.melody * (k === 0 ? 0.6 : 0.35)) {
      const n = T.key + 24 + PENTA[Math.floor(R() * 5)] + (R() < 0.3 ? 12 : 0);
      lead(n, t + k * beat + (R() < 0.5 ? beat / 2 : 0), beat * (0.8 + R()), 0.8);
    }
    // กลอง 16 ช่อง พร้อมสวิง
    if (!breakdown && !intro) for (let s = 0; s < 16; s++) {
      const st = t + s * step + (s % 2 ? step * T.swing * 2 : 0) + (R() - 0.5) * 0.008;
      const kicks = [[0, 10], [0, 7, 10], [0, 6, 11]][T.kickVar];
      if (kicks.includes(s)) kick(st, s === 0 ? 1 : 0.75);
      if (s === 4 || s === 12) snare(st, 0.85 + R() * 0.15);
      if (s % 2 === 0) hat(st, s % 4 === 0 ? 0.9 : 0.55 + R() * 0.3, s === 14 && R() < 0.3);
      else if (R() < 0.12) hat(st, 0.35);
    }
    for (let k = 0; k < 6; k++) if (R() < 0.6) crackle(t + R() * barLen);
  }
  function tick() {
    if (!S.playing) return;
    const ahead = 2.5; // มองล่วงหน้านานหน่อย เผื่อหน้าต่างถูกย่อแล้วตัวจับเวลาช้าลง
    while (nextBar < ctx.currentTime + ahead) {
      if (!track || bar >= track.bars) { track = newTrack(); bar = 0; paint(); }
      scheduleBar(nextBar);
      nextBar += (60 / track.bpm) * 4; bar++;
    }
  }

  // ---------- ควบคุม ----------
  const vol = () => 0.0001 + S.vol * S.vol * 1.8;
  function play() {
    if (!setup()) return;
    ctx.resume();
    S.playing = true; S.on = true; SS('oa-music-on', '1');
    if (!track) track = newTrack();
    nextBar = Math.max(nextBar, ctx.currentTime + 0.15);
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(vol(), ctx.currentTime + 1.2);
    rainGain.gain.setTargetAtTime(S.rain ? 0.09 : 0, ctx.currentTime, 0.6);
    clearInterval(timer); timer = setInterval(tick, 200); tick();
    paint();
  }
  function pause() {
    S.playing = false; S.on = false; SS('oa-music-on', '0');
    clearInterval(timer);
    if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.6); setTimeout(() => { if (!S.playing) { ctx.suspend(); track = null; bar = 0; nextBar = 0; } }, 700); }
    paint();
  }
  function next() {
    if (!S.playing) { track = newTrack(); bar = 0; return play(); }
    // เฟดออก แล้วเริ่มเพลงใหม่
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0.0001, t + 0.5);
    clearInterval(timer);
    setTimeout(() => { if (!S.playing) return; track = newTrack(); bar = 0; nextBar = ctx.currentTime + 0.1; master.gain.linearRampToValueAtTime(vol(), ctx.currentTime + 1); timer = setInterval(tick, 200); tick(); paint(); }, 2700);
    paint();
  }
  function setVol(v) { S.vol = Math.max(0, Math.min(1, v)); SS('oa-music-vol', String(S.vol)); if (ctx && S.playing) master.gain.setTargetAtTime(vol(), ctx.currentTime, 0.1); }
  function setRain(on) { S.rain = on; SS('oa-music-rain', on ? '1' : '0'); if (ctx) rainGain.gain.setTargetAtTime(on && S.playing ? 0.09 : 0, ctx.currentTime, 0.6); paint(); }

  // ---------- ปุ่มและหน้าต่างเล็ก ----------
  const zoom = document.querySelector('.zoom');
  const btn = document.createElement('button'); btn.id = 'btnMusic'; btn.title = 'เพลง lofi สำหรับทำงาน';
  if (zoom) zoom.insertBefore(btn, document.getElementById('btnSound') || document.getElementById('btnAcc'));
  const pop = document.createElement('div'); pop.id = 'musicPop'; pop.className = 'hidden';
  document.body.appendChild(pop);
  function paint() {
    btn.innerHTML = S.playing ? '<span class="eq"><i></i><i></i><i></i></span>' : '🎵';
    btn.classList.toggle('on', S.playing);
    if (pop.classList.contains('hidden')) return;
    const T = track;
    pop.innerHTML = `<div class="mh"><b>🎧 Lofi ทำงานเพลินๆ</b><span style="flex:1"></span><button class="icon" data-m="x">✕</button></div>
      <div class="now">${S.playing && T ? `♪ <b>${T.name}</b><small>${T.bpm} BPM · คีย์ ${T.keyName} · แต่งสดไม่ซ้ำ</small>` : '<small>กด ▶ เพื่อเริ่ม — เพลงแต่งสดในเครื่อง ไม่มีโฆษณา ไม่ติดลิขสิทธิ์</small>'}</div>
      <div class="ctl"><button data-m="play" class="primary">${S.playing ? '⏸ หยุด' : '▶ เล่น'}</button><button data-m="next" title="แต่งเพลงใหม่">⏭ เพลงใหม่</button>
      <label class="rain"><input type="checkbox" data-m="rain" ${S.rain ? 'checked' : ''}> 🌧️ ฝนตก</label></div>
      <label class="vol">🔈 <input type="range" min="0" max="100" value="${Math.round(S.vol * 100)}" data-m="vol"> 🔊</label>`;
  }
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const m = b.dataset.m;
    if (m === 'x') { pop.classList.add('hidden'); return; }
    if (m === 'play') S.playing ? pause() : play();
    if (m === 'next') next();
  });
  pop.addEventListener('input', (e) => { if (e.target.dataset.m === 'vol') setVol(e.target.value / 100); });
  pop.addEventListener('change', (e) => { if (e.target.dataset.m === 'rain') setRain(e.target.checked); });
  btn.onclick = (e) => { e.stopPropagation(); pop.classList.toggle('hidden'); if (!pop.classList.contains('hidden')) { const r = btn.getBoundingClientRect(); pop.style.top = r.bottom + 8 + 'px'; pop.style.left = Math.max(8, Math.min(innerWidth - 300, r.left - 120)) + 'px'; if (!S.playing && !ctx) play(); } paint(); };
  document.addEventListener('click', (e) => { if (!pop.contains(e.target) && e.target !== btn) pop.classList.add('hidden'); });
  // เคยเปิดเพลงค้างไว้ → เล่นต่อเมื่อผู้ใช้แตะหน้าจอครั้งแรก (เบราว์เซอร์ไม่ให้เล่นเสียงเองก่อนมีการกด)
  if (S.on) { const resume = () => { document.removeEventListener('pointerdown', resume, true); if (!S.playing) play(); }; document.addEventListener('pointerdown', resume, true); }
  paint();
  // วัดระดับเสียงจริงที่ออกลำโพง (ใช้ตรวจว่าเพลงเล่นอยู่)
  function level() {
    if (!ctx) return 0;
    if (!level.an) { level.an = ctx.createAnalyser(); level.an.fftSize = 2048; master.connect(level.an); }
    const d = new Float32Array(level.an.fftSize); level.an.getFloatTimeDomainData(d);
    return Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length);
  }
  root.LOFI = { play, pause, next, setVol, setRain, level, get ctxState() { return ctx && ctx.state; }, get state() { return { ...S, track: track && { name: track.name, bpm: track.bpm, key: track.keyName, bar } }; } };
})(window);
