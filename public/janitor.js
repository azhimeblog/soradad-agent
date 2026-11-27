// ===== พี่นัท — พนักงานทำความสะอาด: เดินเก็บเศษขนม กระดาษ ฝุ่น ขนแมว ทั่วออฟฟิศ =====
// ใช้ของจาก life.js / office.js / app.js: route, goTo, step, mkEl, reorder, bubble, approach, sims, cats, pick, rnd, P, $, layout, state, toast, PIXC
(function () {
  const NUT = PIXC.NUT;
  const DIRT_MAX = 6;
  const dirt = []; // {id,x,y,kind,access,el}
  let dirtSeq = 0, sig = '';
  const nut = { x: 0, y: 0, z: 0, mode: 'idle', at: null, path: [], target: null, wait: 3, flip: false, phase: 0, say: '', sayUntil: 0, el: null, bub: null, href: '', bubText: null, job: null };
  const KINDS = [
    { k: 'crumbs', label: 'เศษขนม', px: [[0, 0, '#c99059'], [3, 1, '#b97f4b'], [-2, 2, '#d9a86c'], [1, 3, '#c99059'], [5, -1, '#e6b24a']] },
    { k: 'paper', label: 'กระดาษ', px: [[0, 0, '#ffffff'], [1, 0, '#f1efe8'], [2, 0, '#ffffff'], [0, 1, '#e6e3da'], [1, 1, '#ffffff'], [2, 1, '#d9d5c9'], [1, -1, '#ffffff']] },
    { k: 'dust', label: 'ฝุ่น', px: [[0, 0, '#9a8f80aa'], [2, 1, '#8a8070aa'], [-2, 1, '#a89c8baa'], [1, 2, '#8a8070aa'], [-1, -1, '#b0a594aa'], [3, -1, '#9a8f80aa']] },
    { k: 'fur', label: 'ขนแมว', px: [[0, 0, '#f0a04b'], [1, 1, '#f0a04b'], [2, 0, '#3b3447'], [-1, 1, '#f6f2ea'], [0, 2, '#f0a04b']] },
  ];
  const LINES = {
    work: ['🧹 กวาดๆ', '🧽 ถูพื้นแป๊บ', '✨ สะอาดแล้ว!', '🗑️ เก็บขยะก่อนนะ'],
    idle: ['🙂 สวัสดีครับ', '☕ พักแป๊บนะ', '🌿 ออฟฟิศสะอาดน่าทำงาน', '🐱 ใครทำขนแมวร่วงเนี่ย'],
    poke: ['สวัสดีครับ พี่นัทเองครับ 🧹', 'มีตรงไหนสกปรกบอกพี่ได้เลย', 'ทำงานกันเหนื่อยไหม ☕', 'เดี๋ยวพี่เก็บให้ครับ ✨'],
  };

  // ---------- จุดที่เดินถึงได้ (ใช้วางขยะ + จุดเดินตรวจ) ----------
  function spots() {
    const out = [];
    for (const z of Object.values(layout.zones)) if (z.spots) { out.push({ ...z.spots.front, j: 1 }); out.push({ ...z.spots.front2, j: 1 }); }
    for (const s of layout.spots || []) { const a = approach(s, 0.8); if (a) out.push(a); }
    for (const w of layout.wander || []) out.push({ x: w.x, y: w.y, z: 0, access: [] });
    return out;
  }
  function spawnDirt(near) {
    if (dirt.length >= DIRT_MAX) return;
    const list = spots(); if (!list.length) return;
    const s = near || pick(list);
    const kind = s.fur ? KINDS[3] : pick(KINDS);
    const d = { id: ++dirtSeq, x: s.x + rnd(-0.25, 0.25), y: s.y + rnd(-0.25, 0.25), kind, access: s.access || [] };
    dirt.push(d);
    paintDirt(d);
  }
  function dirtLayer() {
    let g = $('#office #dirtLayer');
    const objs = $('#office #objs');
    if (!g && objs) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'dirtLayer'; g.setAttribute('pointer-events', 'none'); objs.parentNode.insertBefore(g, objs); }
    return g;
  }
  function paintDirt(d) {
    const g = dirtLayer(); if (!g) return;
    const [sx, sy] = P(d.x, d.y, 0);
    d.el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    d.el.setAttribute('transform', `translate(${Math.round(sx)},${Math.round(sy)})`);
    d.el.innerHTML = d.kind.px.map(([x, y, c]) => `<rect x="${x * 2 - 4}" y="${y * 2 - 2}" width="2" height="2" fill="${c}"/>`).join('');
    g.appendChild(d.el);
  }
  function sparkle(x, y) {
    const g = dirtLayer(); if (!g) return;
    const [sx, sy] = P(x, y, 0.2);
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    s.setAttribute('class', 'sparkle');
    s.setAttribute('transform', `translate(${Math.round(sx)},${Math.round(sy)})`);
    s.innerHTML = '<rect x="-1" y="-6" width="2" height="12" fill="#fff6b0"/><rect x="-6" y="-1" width="12" height="2" fill="#fff6b0"/><rect x="5" y="-9" width="2" height="2" fill="#ffffff"/><rect x="-8" y="4" width="2" height="2" fill="#ffffff"/>';
    g.appendChild(s);
    setTimeout(() => s.remove(), 900);
  }

  // ---------- วาง/วาดพี่นัท ----------
  function placeNut() {
    const objsG = $('#office #objs'), bubbles = $('#office #bubbles');
    if (!objsG) return;
    if (!nut.el) {
      nut.el = mkEl('agent npc', 32, 46, 'data-npc', 'nut');
      nut.bub = document.createElementNS('http://www.w3.org/2000/svg', 'g'); nut.bub.setAttribute('class', 'abubble');
    }
    if (sig !== layout.sig) { // ผังเปลี่ยน → เริ่มใหม่ที่ทางเดิน + ล้างขยะเก่า
      sig = layout.sig;
      const w = pick(layout.wander) || { x: 2, y: 2 };
      Object.assign(nut, { x: w.x, y: w.y, z: 0, at: { x: w.x, y: w.y, access: [] }, mode: 'idle', path: [], target: null, job: null, wait: 2 });
      dirt.length = 0;
      for (let i = 0; i < 3; i++) spawnDirt();
    } else { const g = dirtLayer(); if (g) { g.innerHTML = ''; dirt.forEach(paintDirt); } }
    nut.href = '';
    objsG.appendChild(nut.el); bubbles.appendChild(nut.bub);
    drawNut();
  }
  const _placeAgents = window.placeAgents;
  window.placeAgents = function () { _placeAgents(); placeNut(); };

  function animOf(now) {
    const t = now / 1000 + nut.phase;
    if (nut.mode === 'walk') return 'walk' + (Math.floor(t * 7) % 4);
    if (nut.mode === 'sweep') return 'sweep' + (Math.floor(t * 3) % 2);
    if (now < nut.sayUntil) return 'talk' + (Math.floor(t * 5) % 2);
    return t % 3.4 < 0.15 ? 'blink' : 'idle' + (Math.floor(t * 1.4) % 2);
  }
  function drawNut() {
    if (!nut.el) return;
    const now = Date.now();
    const spr = PIXC.frame(NUT, animOf(now), 'idle', nut.flip);
    if (spr.url !== nut.href) { nut.href = spr.url; nut.el.lastChild.setAttribute('href', spr.url); }
    const [sx, sy] = P(nut.x, nut.y, nut.z);
    nut.el.setAttribute('transform', `translate(${Math.round(sx)},${Math.round(sy)})`);
    reorder(nut.el, nut.x + nut.y);
    const txt = now < nut.sayUntil ? nut.say : '';
    if (txt !== nut.bubText) { nut.bubText = txt; bubble(nut.bub, txt, 'idle', 0, 0, true); }
    if (txt) nut.bub.setAttribute('transform', `translate(${Math.round(sx)},${Math.round(sy) - 50})`);
  }
  const say = (t, ms = 2600) => { nut.say = t; nut.sayUntil = Date.now() + ms; };

  // ---------- พฤติกรรม ----------
  function think() {
    if (nut.mode === 'walk' || nut.wait > 0) return;
    if (nut.mode === 'sweep' && nut.job) { // กวาดเสร็จ → เก็บขยะ
      const i = dirt.indexOf(nut.job);
      if (i >= 0) { dirt.splice(i, 1); if (nut.job.el) nut.job.el.remove(); sparkle(nut.job.x, nut.job.y); }
      if (Math.random() < 0.5) say(pick(['✨ สะอาดแล้ว!', `🗑️ เก็บ${nut.job.kind.label}เรียบร้อย`]));
      nut.job = null; nut.mode = 'idle'; nut.wait = rnd(1.5, 4);
      return;
    }
    if (nut.mode === 'sweep') { nut.mode = 'idle'; nut.wait = rnd(2, 5); return; }
    // มีขยะ → ไปจุดที่ใกล้ที่สุด
    if (dirt.length) {
      const d = dirt.slice().sort((a, b) => Math.hypot(a.x - nut.x, a.y - nut.y) - Math.hypot(b.x - nut.x, b.y - nut.y))[0];
      nut.job = d;
      goTo(nut, { x: d.x - 0.35, y: d.y - 0.1, z: 0, access: d.access, cleaning: true });
      return;
    }
    // ไม่มีขยะ → เดินตรวจ กวาดเล่นๆ หรือพักจิบน้ำ
    const r = Math.random();
    if (r < 0.6) { const s = pick(spots()); if (s) goTo(nut, { x: s.x, y: s.y, z: 0, access: s.access || [], patrol: true }); }
    else { say(pick(LINES.idle)); nut.wait = rnd(5, 9); }
  }
  function arrive(m) {
    const t = m.target;
    m.x = t.x; m.y = t.y; m.at = t; m.target = null;
    if (t.cleaning || (t.patrol && Math.random() < 0.5)) {
      m.mode = 'sweep'; m.wait = t.cleaning ? rnd(4, 7) : rnd(3, 5);
      if (Math.random() < 0.45) say(pick(LINES.work));
    } else { m.mode = 'idle'; m.wait = rnd(2, 5); }
  }
  // คลิกพี่นัท → ทักทาย
  window.pokeNpc = () => {
    say(pick(LINES.poke), 3200);
    if (typeof toast === 'function') toast(`🧹 ${NUT.name} — ${NUT.th} · ตอนนี้มีที่ต้องเก็บ ${dirt.length} จุด`);
    if (window.SFX) SFX.play('talk');
  };

  // ขยะเกิดเองเป็นระยะ: ใกล้โต๊ะ ครัว และตามทางที่แมวเดิน
  function dirtTick() {
    if (document.hidden || !layout.sig) return;
    if (Math.random() < 0.55) spawnDirt();
    const c = cats.find((x) => x.mode !== 'walk' && x.at && Math.random() < 0.15);
    if (c && c.at) { const a = approach(c.at, 0.5); if (a) spawnDirt({ ...a, fur: true }); }
  }
  setInterval(dirtTick, 22000);

  let last = performance.now(), acc = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.5, (now - last) / 1000); last = now; acc += dt;
    if (acc < 1 / 30 || document.hidden || !nut.el || !nut.el.isConnected) return;
    const f = acc; acc = 0;
    think();
    step(nut, f, 1.25, arrive);
    drawNut();
  }
  requestAnimationFrame(loop);
  window.JANITOR = { nut, dirt, spawnDirt };
})();
