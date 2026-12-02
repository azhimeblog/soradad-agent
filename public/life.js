// ===== ชีวิตในบ้านไม้กลางป่า: ตัวละครเดินหากัน ส่งงาน/รับงาน ไปยิม ครัว กองไฟ และแมว 4 ตัวเดินเล่นทั้งบ้าน =====
// ใช้ของจาก app.js / office.js: state, P, roomStatus, roomById, short, esc, $, layout, aisleX, aisleY, Y0, ZD, AIS, PIXC
const SPEED = 1.5, CAT_SPEED = 1.15;
const WEIGHTS = [['seat', 34], ['gym', 12], ['pantry', 12], ['yard', 15], ['visit', 14], ['cat', 6], ['front', 3], ['stroll', 4]];
const sims = {}; // roomId -> sim
const rnd = (a, b) => a + Math.random() * (b - a);
const same = (a, b) => !!a && !!b && Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const near = (sp, s) => s && Math.abs(sp.x - s.x) < 0.3 && Math.abs(sp.y - s.y) < 0.3;
const taken = (sp, me) => Object.values(sims).some((s) => s !== me && (near(sp, s.target) || (s.mode !== 'walk' && near(sp, s.at))));
const bossSim = () => { const r = state.rooms.find((x) => x.isRoot); return r ? sims[r.id] : null; };
const nick = (sim) => (sim && sim.r ? sim.r.agent.nick || sim.r.agent.name : 'เพื่อน');

// จุดยืนคุยกับใครสักคน: ถ้าเขานั่งโต๊ะ → ยืนหน้าโต๊ะ, ถ้าอยู่ที่อื่น → ยืนห่างจุดนั้นเล็กน้อยบนทางที่เดินเข้าไป
function meetSpot(me, other) {
  const oz = other && layout.zones[other.room];
  if (!oz || !oz.spots) return null;
  const at = other.mode === 'walk' || !other.at ? oz.spots.seat : other.at;
  if (at.key === 'seat' || at.key === 'front' || at.key === 'meet') {
    const f = [oz.spots.front, oz.spots.front2].find((s) => !taken(s, me));
    return f ? { ...f, key: 'meet' } : null;
  }
  return approach(at, 0.8, me);
}
function approach(at, gap, me) {
  const acc = at.access || [];
  const a = acc[0] || { x: at.x, y: at.y + 1 };
  const dx = at.x - a.x, dy = at.y - a.y, L = Math.hypot(dx, dy);
  const p = L > gap + 0.1 ? { x: at.x - dx / L * gap, y: at.y - dy / L * gap } : { x: a.x, y: a.y };
  const sp = { key: 'meet', x: p.x, y: p.y, z: 0, mode: 'stand', access: acc };
  return me && taken(sp, me) ? null : sp;
}

function chooseSpot(sim, kind) {
  const z = layout.zones[sim.room];
  if (!z || !z.spots) return null;
  if (kind === 'seat' || kind === 'front') return z.spots[kind];
  if (kind === 'gym' || kind === 'pantry' || kind === 'yard') {
    const free = layout.spots.filter((s) => s.key === kind && !taken(s, sim));
    return free.length ? pick(free) : z.spots.seat;
  }
  if (kind === 'visit') { // เดินไปหาเพื่อนแผนกอื่นถึงที่
    const others = Object.values(sims).filter((s) => s !== sim && s.r && s.mode !== 'walk' && !s.visitor);
    if (!others.length) return z.spots.seat;
    const o = pick(others), sp = meetSpot(sim, o);
    return sp ? { ...sp, visit: o.room } : z.spots.seat;
  }
  if (kind === 'cat') {
    const c = pick(cats.filter((c) => c.mode !== 'walk' && c.at && c.z < 0.2));
    const sp = c && approach(c.at, 0.7, sim);
    return sp ? { ...sp, cat: c.i } : z.spots.seat;
  }
  if (kind === 'stroll') { const w = pick(layout.wander); return { key: 'stroll', x: w.x, y: w.y, z: 0, mode: 'stand', say: ['🚶 เดินยืดขา', '🎧 เดินฟังเพลงนกร้อง', '🌿 สูดอากาศป่า'], access: [] }; }
  return z.spots.seat;
}
function pickKind() {
  const total = WEIGHTS.reduce((s, w) => s + w[1], 0);
  let n = Math.random() * total;
  for (const [k, w] of WEIGHTS) { n -= w; if (n <= 0) return k; }
  return 'seat';
}

// เส้นทาง: ออกจากจุดเดิม → ทางเดิน → เลี้ยวที่ทางเดินแนวตั้ง → เข้าจุดใหม่
function route(from, to) {
  if (layout.route) return layout.route(from, to); // ฉากที่มีผังทางเดินของตัวเอง (meadow.js)
  const out = [...(from.access || [])];
  const a = out.length ? out[out.length - 1] : { x: from.x, y: from.y };
  const inn = [...(to.access || [])].reverse();
  const b = inn.length ? inn[0] : { x: to.x, y: to.y };
  if (Math.abs(a.y - b.y) > 0.05) {
    let best = aisleX(0), bd = Infinity;
    for (let j = 0; j <= layout.cols; j++) { const vx = aisleX(j), d = Math.abs(vx - (a.x + b.x) / 2); if (d < bd) { bd = d; best = vx; } }
    out.push({ x: best, y: a.y }, { x: best, y: b.y });
  }
  out.push(...inn, { x: to.x, y: to.y });
  return out;
}
function goTo(m, spot) {
  if (!spot) return;
  m.path = route(m.at || { x: m.x, y: m.y }, spot);
  m.target = spot; m.mode = 'walk'; m.wait = 0;
}
function seatNow(sim) {
  const s = layout.zones[sim.room].spots.seat;
  Object.assign(sim, { x: s.x, y: s.y, z: s.z, at: s, mode: 'sit', path: [], target: null });
}
// คุยกัน: บับเบิลสลับกันทีละประโยค
function talk(a, b, lines, gap = 2300) {
  const now = Date.now();
  lines.forEach((text, k) => { const who = k % 2 ? b : a; if (who) who.sayQ.push({ t: now + k * gap, text }); });
  const until = now + lines.length * gap + 600;
  for (const s of [a, b]) if (s) { s.talkUntil = until; s.partner = s === a ? b : a; }
  if (b) { b.wait = Math.max(b.wait, lines.length * gap / 1000 + 1); b.visitor = a; }
}
const face = (s, t) => { if (!s || !t) return; const scr = (t.x - t.y) - (s.x - s.y); if (Math.abs(scr) > 0.05) s.flip = scr < 0; };

// ---------- รับรู้งานเข้า/งานเสร็จ → บอสเดินไปส่งงาน, น้องเดินเอางานไปส่งบอส ----------
const seen = {};
let seenInit = false;
function scanTasks() {
  for (const t of state.tasks) {
    const p = seen[t.id];
    seen[t.id] = t.status;
    if (!seenInit) continue;
    if ((p === undefined || p === 'queued') && t.status === 'running') { if (window.SFX) SFX.play('start'); onTaskStart(t); }
    else if (p === 'running' && t.status !== 'running') { if (window.SFX) SFX.play(t.status === 'done' ? 'done' : 'error'); onTaskEnd(t); }
  }
  seenInit = true;
}
function onTaskStart(t) {
  // งานส่งต่อ: น้องแผนกที่ทำเสร็จเดินถือเอกสารไปส่งให้แผนกถัดไปเอง (ไม่ผ่านบอส)
  const src = t.handoffFrom && sims[t.handoffFrom.room], dst = sims[t.room];
  if (src && dst && src !== dst) {
    src.errands.push({ to: t.room, t: Date.now(), lines: [pick([`📄 ส่งงานต่อให้${nick(dst)}นะ`, '📄 ส่วนของเราเสร็จแล้ว ต่อเลย!', '🔗 รับช่วงต่อด้วยนะ']), pick(['👍 รับช่วงต่อเลย!', '💪 เดี๋ยวจัดให้', '🫡 ได้เลย'])] });
    return;
  }
  const boss = bossSim(), me = sims[t.room];
  if (!boss || !me || boss === me) return;
  boss.errands.push({ to: t.room, t: Date.now(), lines: [pick([`📋 งานใหม่ถึง${nick(me)}!`, '📋 ฝากงานนี้ด้วยนะ', '🚀 งานด่วนมาแล้ว']), pick(['👍 รับทราบ!', '💪 จัดให้เลย', '🫡 ได้เลยบอส'])] });
}
function onTaskEnd(t) {
  const boss = bossSim(), me = sims[t.room], ok = t.status === 'done';
  if (!me) return;
  if (!boss || boss === me) { me.cheerUntil = Date.now() + 5000; return; }
  me.errands.push({ to: boss.room, t: Date.now(), cheer: ok, lines: ok
    ? [pick(['📦 ส่งงานแล้วครับบอส!', '✅ งานเสร็จแล้ว!', '📊 สรุปผลมาให้แล้ว']), pick(['✨ เยี่ยมมาก!', '👏 เก่งมาก', '🎉 ขอบใจนะ']), pick(['😊 ยินดีครับ', '🐾 ไปพักแป๊บนะ'])]
    : ['😵 งานติดปัญหา ช่วยดูหน่อย', '🤝 เดี๋ยวช่วยดูนะ'] });
}

// ---------- DOM ----------
const NS = 'http://www.w3.org/2000/svg';
function mkEl(cls, w, h, attr, val) {
  const el = document.createElementNS(NS, 'g');
  el.setAttribute('class', cls); el.setAttribute(attr, val);
  el.innerHTML = `<ellipse class="shd" cx="0" cy="0" rx="${w / 3.2}" ry="${w / 10}" fill="#14301c" opacity=".28"/><image class="spr" x="${-w / 2}" y="${-h + 2}" width="${w}" height="${h}"/>`;
  return el;
}
function placeAgents() {
  const objsG = $('#office #objs'), bubbles = $('#office #bubbles');
  if (!objsG) return;
  const alive = new Set();
  for (const r of state.rooms) {
    if (!layout.zones[r.id]) continue;
    alive.add(r.id);
    let sim = sims[r.id];
    if (!sim) sim = sims[r.id] = { room: r.id, x: 0, y: 0, z: 0, mode: 'sit', at: null, path: [], target: null, wait: rnd(3, 16), flip: false, phase: Math.random() * 10, errands: [], sayQ: [], say: '', sayUntil: 0, talkUntil: 0, cheerUntil: 0, sig: '', bubText: null, href: '' };
    sim.r = r;
    sim.st = roomStatus(r.id);
    if (!sim.el) { sim.el = mkEl('agent', 32, 46, 'data-room', r.id); sim.bub = document.createElementNS(NS, 'g'); sim.bub.setAttribute('class', 'abubble'); }
    sim.el.setAttribute('data-room', r.id);
    if (sim.sig !== layout.sig) { sim.sig = layout.sig; seatNow(sim); }
    sim.href = '';
    objsG.appendChild(sim.el); bubbles.appendChild(sim.bub);
    draw(sim, true);
  }
  for (const id of Object.keys(sims)) if (!alive.has(id)) delete sims[id];
  placeCats(objsG, bubbles);
}
const depthOf = (e) => (e.__d != null ? e.__d : (e.__d = parseFloat(e.getAttribute('data-d')) || 0));
function reorder(el, d) {
  el.__d = d;
  const prev = el.previousElementSibling, next = el.nextElementSibling;
  if ((prev && depthOf(prev) > d) || (next && depthOf(next) < d)) {
    const parent = el.parentNode;
    let ref = null;
    for (const c of parent.children) { if (c !== el && depthOf(c) > d) { ref = c; break; } }
    if (ref !== el.nextElementSibling) parent.insertBefore(el, ref);
  }
}
function bubble(g, txt, st, sx, sy, small) {
  if (!txt) { g.innerHTML = ''; return; }
  const w = Math.round(txt.length * (small ? 5.2 : 6) + 16), err = st === 'error';
  const stroke = err ? '#d6365d' : st === 'working' ? '#FD5003' : '#3a2414';
  g.innerHTML = `<rect x="${-w / 2}" y="-12" width="${w}" height="17" fill="#fffdf6" stroke="${stroke}" stroke-width="1.5"/><path d="M-3,5 h6 l-3,4Z" fill="${stroke}"/>
    <text x="0" y="0.5" font-size="${small ? 8.5 : 9.5}" text-anchor="middle" fill="#2d2240">${esc(txt)}${st === 'working' ? '<tspan class="dots"><tspan>.</tspan><tspan>.</tspan><tspan>.</tspan></tspan>' : ''}</text>`;
}
function bubbleText(sim, now) {
  while (sim.sayQ.length && now >= sim.sayQ[0].t) { sim.say = sim.sayQ.shift().text; sim.sayUntil = now + 2600; }
  if (now < sim.sayUntil) return sim.say; // คำพูดตอนคุยกันมาก่อน
  const st = sim.st || { s: 'idle' };
  if (st.s === 'working') return st.chat && st.n === 1 ? `💬 ${short(st.chat.title || 'แชท', 18)}` : `⌨️ กำลังทำงาน${st.n > 1 ? ` (${st.n})` : ''}`;
  if (st.s === 'waiting') return `🙋 รอคุณตอบ${st.n > 1 ? ` (${st.n})` : ''}`;
  if (st.s === 'error') return '😵 ติดปัญหา';
  if (state.chatter && state.chatter.room === sim.room && now < state.chatter.until) return state.chatter.text;
  return '';
}
function animOf(sim, now) {
  const t = now / 1000 + sim.phase, st = sim.st ? sim.st.s : 'idle', m = sim.mode;
  const f = (hz, n) => Math.floor(t * hz) % n;
  if (m === 'walk') return 'walk' + f(8, 4);
  if (m === 'sit') return st === 'working' ? 'sit' + f(7, 2) : (t % 9 < 6 ? 'sit' + f(2.5, 2) : 'rest0');
  if (m === 'ride') return 'sit' + f(5, 2);
  if (m === 'run') return 'walk' + f(12, 4);
  if (m === 'lift') return 'lift' + f(1.6, 2);
  if (m === 'exercise') return 'squat' + f(1.4, 2);
  if (m === 'sing') return 'sing' + f(2.4, 3);
  if (m === 'drink') return 'drink' + f(0.7, 2);
  if (m === 'relax') return t % 7 > 5 ? 'rest1' : 'rest0';
  if (m === 'wave') return 'wave' + f(4, 2);
  if (now < sim.cheerUntil || (st === 'done' && t % 8 < 1.2)) return 'cheer' + f(4, 2);
  if (now < sim.sayUntil) return 'talk' + f(5, 2);
  return t % 3.4 < 0.15 ? 'blink' : 'idle' + f(1.6, 2);
}
function draw(sim, force) {
  const now = Date.now();
  const [sx, sy] = P(sim.x, sim.y, sim.z);
  const st = sim.st ? sim.st.s : 'idle';
  if (sim.partner && now < sim.talkUntil) face(sim, sim.partner);
  const spr = PIXC.frame(sim.r.agent, animOf(sim, now), st, sim.flip);
  if (force || spr.url !== sim.href) { sim.href = spr.url; sim.el.lastChild.setAttribute('href', spr.url); }
  sim.el.setAttribute('class', `agent ${st} m-${sim.mode}`);
  sim.el.setAttribute('transform', `translate(${Math.round(sx)},${Math.round(sy)})`);
  sim.el.firstChild.setAttribute('cy', Math.round(sim.z * 18));
  reorder(sim.el, sim.x + sim.y + (sim.z > 0.35 ? 1.4 : 0));
  const txt = bubbleText(sim, now);
  if (txt !== sim.bubText || force) { sim.bubText = txt; bubble(sim.bub, txt, now < sim.sayUntil ? 'idle' : st); }
  if (txt) sim.bub.setAttribute('transform', `translate(${Math.round(sx)},${Math.round(sy) - 50})`);
}

// ---------- พฤติกรรมตัวละคร ----------
function think(sim) {
  const st = sim.st ? sim.st.s : 'idle';
  const z = layout.zones[sim.room];
  if (!z || !z.spots || sim.mode === 'walk') return;
  const now = Date.now();
  if (now > sim.talkUntil) { sim.partner = null; sim.visitor = null; }
  if (st !== sim.lastSt) { sim.lastSt = st; sim.waved = false; }
  if (st === 'working') { if (!same(sim.at, z.spots.seat)) goTo(sim, z.spots.seat); return; }
  if (now < sim.talkUntil) return; // กำลังคุยอยู่ ยืนให้คุยจบก่อน
  // ธุระ: ส่งงาน/รับงาน
  while (sim.errands.length && now - sim.errands[0].t > 120e3) sim.errands.shift();
  if (sim.errands.length) {
    const e = sim.errands[0], other = sims[e.to];
    const sp = other && meetSpot(sim, other);
    if (!other) sim.errands.shift();
    else if (sp) { sim.errands.shift(); goTo(sim, { ...sp, errand: e }); return; }
  }
  if (st === 'waiting' && !sim.waved) {
    if (!same(sim.at, z.spots.front)) { goTo(sim, z.spots.front); return; }
    if (sim.wait > 0) return;
    sim.waved = true;
  }
  if (sim.wait > 0) return;
  let kind = pickKind();
  if (sim.at && sim.at.key === kind && !['gym', 'pantry', 'yard'].includes(kind)) kind = 'seat';
  if (same(sim.at, z.spots.seat) && kind === 'seat') kind = 'yard';
  goTo(sim, chooseSpot(sim, kind));
}
function arrive(sim) {
  const t = sim.target, now = Date.now();
  sim.x = t.x; sim.y = t.y; sim.z = t.z; sim.at = t; sim.target = null;
  const st = sim.st ? sim.st.s : 'idle';
  sim.mode = st === 'waiting' && t.key === 'front' && !sim.waved ? 'wave' : t.mode;
  if (t.key === 'seat') sim.flip = false;
  sim.wait = sim.mode === 'wave' ? rnd(15, 25) : t.key === 'seat' ? rnd(12, 30) : t.key === 'stroll' ? rnd(2, 4) : rnd(6, 14);
  if (t.errand) { const o = sims[t.errand.to]; face(sim, o); if (window.SFX) SFX.play('talk'); talk(sim, o, t.errand.lines); if (t.errand.cheer) sim.cheerUntil = now + t.errand.lines.length * 2300 + 2500; sim.wait = t.errand.lines.length * 2.3 + 1.5; return; }
  if (t.visit) {
    const o = sims[t.visit];
    if (o && o.st && o.st.s !== 'working') {
      face(sim, o);
      const mine = sim.r.agent.say || [], theirs = o.r.agent.say || [];
      talk(sim, o, [pick([`👋 หวัดดี${nick(o)}`, `☕ ${nick(o)} ว่างไหม`, '💬 ขอปรึกษาหน่อย']), pick(['🙂 ว่าไง', '👍 ได้เลย', ...theirs]), pick(['📎 ส่งไฟล์ให้แล้วนะ', '🐱 เห็นส้มโอไหม?', '🌲 เย็นนี้ผิงไฟกัน', ...mine]), pick(['😄 จริงด้วย', '🙌 โอเค!', '🐾 เดี๋ยวตามไป'])]);
      sim.wait = 10;
    } else if (o) { talk(sim, null, [pick([`🤫 ${nick(o)} ยุ่งอยู่ ไว้ก่อนนะ`, '👀 แอบดูงานแป๊บ'])]); sim.wait = 3; }
    return;
  }
  if (t.cat != null) { const c = cats[t.cat]; if (c) { face(sim, c); talk(sim, null, [`🐱 ลูบ${c.c.name}แป๊บ`]); petCat(c.i, true); sim.wait = 5; } return; }
  if (st === 'idle' && t.say && Math.random() < 0.7) { sim.say = pick(t.say); sim.sayUntil = now + 3000; }
}
function step(m, dt, speed, onArrive) {
  if (m.mode !== 'walk') { m.wait -= dt; if (m.tz != null && m.z < m.tz) m.z = Math.min(m.tz, m.z + dt * 5); return; }
  const p = m.path[0];
  if (!p) { onArrive(m); return; }
  if (m.z > 0) m.z = Math.max(0, m.z - dt * 3);
  const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), mv = speed * dt;
  const scr = dx - dy;
  if (Math.abs(scr) > 0.01) m.flip = scr < 0;
  if (d <= mv) { m.x = p.x; m.y = p.y; m.path.shift(); }
  else { m.x += dx / d * mv; m.y += dy / d * mv; }
  if (!m.path.length) onArrive(m);
}

// ---------- แมว ----------
const cats = PIXC.CATS.map((c, i) => ({ i, c, x: 0, y: 0, z: 0, tz: 0, mode: 'sit', at: null, path: [], target: null, wait: rnd(1, 6), flip: false, phase: Math.random() * 10, heartUntil: 0, say: '', sayUntil: 0, sig: '', href: '', bubText: null }));
const catTaken = (sp, me) => cats.some((c) => c !== me && (near(sp, c.target) || (c.mode !== 'walk' && near(sp, c.at))));
function placeCats(objsG, bubbles) {
  for (const c of cats) {
    if (!c.el) { c.el = mkEl('cat', 24, 18, 'data-cat', c.i); c.bub = document.createElementNS(NS, 'g'); c.bub.setAttribute('class', 'abubble'); }
    if (c.sig !== layout.sig) {
      c.sig = layout.sig;
      const sp = pick(layout.catSpots.filter((s) => !catTaken(s, c))) || layout.catSpots[0];
      Object.assign(c, { x: sp.x, y: sp.y, z: sp.z, tz: sp.z, at: sp, mode: sp.pose, path: [], target: null });
    }
    c.href = '';
    objsG.appendChild(c.el); bubbles.appendChild(c.bub);
    drawCat(c);
  }
}
function catThink(c) {
  if (c.mode === 'walk' || c.wait > 0) return;
  const r = Math.random();
  let sp = null;
  if (r < 0.36) { const free = layout.catSpots.filter((s) => !s.eat && !catTaken(s, c)); sp = free.length && pick(free); }
  else if (r < 0.52) { const s = pick(Object.values(sims).filter((s) => s.mode !== 'walk' && s.at)); sp = s && approach(s.at, 0.55); if (sp) sp = { ...sp, pose: 'sit', follow: s.room }; }
  else if (r < 0.62) sp = layout.catSpots.find((s) => s.eat && !catTaken(s, c));
  else if (r < 0.85) { const w = pick(layout.wander); sp = { x: w.x + rnd(-0.3, 0.3), y: w.y, z: 0, pose: 'sit', access: [] }; }
  else { const s = pick(layout.spots); sp = s && approach(s, 0.9); if (sp) sp = { ...sp, pose: 'sit' }; }
  if (!sp) { c.wait = 2; return; }
  c.tz = 0;
  goTo(c, sp);
}
function catArrive(c) {
  const t = c.target;
  c.x = t.x; c.y = t.y; c.at = t; c.target = null; c.tz = t.z || 0;
  c.mode = t.pose || 'sit';
  c.wait = c.mode === 'sleep' ? rnd(25, 50) : t.eat ? rnd(6, 10) : rnd(5, 12);
  if (t.eat) { c.say = '🍗 งั่มๆ'; c.sayUntil = Date.now() + 2500; }
  else if (t.follow && Math.random() < 0.6) { c.say = pick(['เมี้ยว?', '🐾', 'เหมียว~']); c.sayUntil = Date.now() + 2200; const s = sims[t.follow]; if (s) face(c, s); }
  else if (c.mode === 'sleep') { c.say = '💤'; c.sayUntil = Date.now() + 2500; }
}
function petCat(i, byAgent) {
  const c = cats[i]; if (!c) return;
  const now = Date.now();
  c.heartUntil = now + 2800;
  c.say = `${c.c.name}: ${pick(['เมี้ยว~ 💕', 'prrr~ 😻', 'เหมียวว 🐾'])}`;
  c.sayUntil = now + 2800;
  if (c.mode === 'sleep') c.mode = 'sit';
  if (c.mode !== 'walk') c.wait = Math.max(c.wait, 4);
  if (!byAgent && window.SFX) SFX.play('meow');
  if (!byAgent && typeof toast === 'function') toast(`🐱 ${c.c.name} (${c.c.th}) ชอบให้ลูบหัว`);
}
function drawCat(c) {
  const now = Date.now(), t = now / 1000 + c.phase;
  const pose = c.mode === 'walk' ? 'walk' + (Math.floor(t * 9) % 4) : c.mode === 'sleep' ? 'sleep' + (Math.floor(t * 0.6) % 2) : 'sit' + (Math.floor(t * 0.8) % 2);
  const spr = PIXC.catFrame(c.i, pose, c.flip);
  if (spr.url !== c.href) { c.href = spr.url; c.el.lastChild.setAttribute('href', spr.url); }
  const [sx, sy] = P(c.x, c.y, c.z);
  c.el.setAttribute('transform', `translate(${Math.round(sx)},${Math.round(sy)})`);
  c.el.firstChild.setAttribute('cy', Math.round(c.z * 18));
  reorder(c.el, c.x + c.y + (c.z > 0.35 ? 1.4 : 0) + 0.01);
  const txt = now < c.sayUntil ? c.say : '';
  if (txt !== c.bubText) { c.bubText = txt; bubble(c.bub, txt, 'idle', 0, 0, true); }
  if (txt) c.bub.setAttribute('transform', `translate(${Math.round(sx)},${Math.round(sy) - 24})`);
}

// ---------- loop ----------
let lifeLast = performance.now(), lifeAcc = 0;
function lifeLoop(now) {
  requestAnimationFrame(lifeLoop);
  const dt = Math.min(0.5, (now - lifeLast) / 1000); lifeLast = now;
  lifeAcc += dt;
  if (lifeAcc < 1 / 30 || document.hidden) return;
  const frame = lifeAcc; lifeAcc = 0;
  for (const sim of Object.values(sims)) {
    if (!sim.r || !sim.el || !sim.el.isConnected) continue;
    think(sim);
    step(sim, frame, SPEED, arrive);
    draw(sim, false);
  }
  for (const c of cats) {
    if (!c.el || !c.el.isConnected) continue;
    catThink(c);
    step(c, frame, CAT_SPEED, catArrive);
    drawCat(c);
  }
}
requestAnimationFrame(lifeLoop);
setInterval(() => { for (const sim of Object.values(sims)) if (sim.r) sim.st = roomStatus(sim.room); scanTasks(); }, 700);
