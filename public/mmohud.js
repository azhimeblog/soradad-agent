// ===== HUD แบบเกม MMO — โชว์เฉพาะฉาก 🏰 ลานเมืองหลวง (plaza) =====
// มุมซ้ายบน = หน้าต่างสถานะ (เลเวลออฟฟิศ · แถบพร้อมทำงาน · แถบ EXP) · ขวาบน = แผนที่ย่อ (คลิกจุด = เปิดแผนก)
// ซ้ายล่าง = กล่องแชทโลก (ดึงจากงาน/แชทจริง · พิมพ์แล้ว Enter = สั่งงานแผนกที่เลือกในแถบล่าง) · ขวาล่าง = ปุ่มเมนู
// ใช้ของจาก app.js / office.js: state, $, esc, short, roomById, roomStatus, orderedRooms, openRoom, XP_NEED, SCENE, CATHOUSE
(function () {
  const on = () => typeof SCENE !== 'undefined' && SCENE === 'plaza' && !(window.PRO && PRO.on());
  const stage = document.getElementById('stage'); if (!stage) return;
  const box = document.createElement('div'); box.id = 'mmoHud';
  box.innerHTML = `
    <div id="mmoStatus" class="mmoWin"><img id="mmoAva" alt=""><div class="mmoSt"><div class="mmoLv"></div>
      <div class="mmoBar hp"><span>HP</span><i><b></b><em></em></i></div><div class="mmoBar sp"><span>SP</span><i><b></b><em></em></i></div></div></div>
    <div id="mmoMap" class="mmoWin"><div class="mmoTitle">🗺️ <span id="mmoMapName"></span></div><svg id="mmoMapSvg" viewBox="0 0 160 110"></svg></div>
    <div id="mmoChat" class="mmoWin"><div class="mmoTabs"><button data-t="all" class="on">ทั้งหมด</button><button data-t="work">งาน</button><button data-t="chat">แชท</button></div>
      <ul id="mmoLog"></ul><form id="mmoSay" autocomplete="off"><span>💬 พูด :</span><input id="mmoSayText" placeholder="พิมพ์สั่งงานแล้วกด Enter…"></form></div>
    <div id="mmoMenu"><button data-m="quest" title="เควส = แชทที่รอคุณตอบ">📜<small>เควส</small><b class="mmoBadge"></b></button><button data-m="team" title="ทีม">👥<small>ทีม</small></button><button data-m="sched" title="งานตั้งเวลา">⏰<small>ตารางงาน</small></button><button data-m="tokens" title="สรุป token">🧮<small>คลัง</small></button><button data-m="view" title="สลับมุมมอง: isometric / หน้าตรง">🧭<small>มุมมอง</small></button><button data-m="snow" title="หิมะตก">❄️<small>หิมะ</small></button><button data-m="set" title="ตั้งค่า">⚙️<small>ตั้งค่า</small></button></div>`;
  stage.appendChild(box);

  let tab = 'all';
  box.querySelector('.mmoTabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; box.querySelectorAll('.mmoTabs button').forEach((x) => x.classList.toggle('on', x === b)); update(); };
  // พูดในแชท = สั่งงานผ่านแถบล่างเดิม (ห้อง/โหมด/AI ตามที่เลือกไว้ในแถบล่าง)
  $('#mmoSay').onsubmit = (e) => {
    e.preventDefault();
    const t = $('#mmoSayText').value.trim(), qb = $('#qbText'), f = $('#quickbar'); if (!t || !qb || !f) return;
    qb.value = t; f.requestSubmit(); $('#mmoSayText').value = '';
  };
  box.querySelector('#mmoMenu').onclick = (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const m = b.dataset.m;
    if (m === 'snow') { if (window.SNOW) SNOW.toggle(); return; }
    if (m === 'view') { const C = window.CATHOUSE; if (C && C.setPlazaView) { const v = C.plazaView() === 'iso' ? 'front' : 'iso'; C.setPlazaView(v); toast(v === 'iso' ? '🧭 มุมมอง isometric' : '🧭 มุมมองหน้าตรง'); } return; }
    if (m === 'quest') { const c = (state.chats || []).find((x) => x.state === 'waiting' || x.state === 'ask'); const w = c || (state.chats || []).find((x) => x.state !== 'idle' && x.state !== 'working'); if (w) openRoom(w.room, 'chats'); else toast('📜 ไม่มีเควสค้าง — ไม่มีแชทที่รอคุณตอบ'); return; }
    const id = { team: 'btnTeam', sched: 'btnSched', tokens: 'btnTokens', set: 'btnSettings' }[m];
    const el = document.getElementById(id); if (el) el.click();
  };
  $('#mmoMapSvg').onclick = (e) => { const d = e.target.closest('[data-room]'); if (d) openRoom(d.dataset.room); };

  const nameOfRoom = (r) => (r ? (r.agent && r.agent.name) || r.name : '?');
  function lines() {
    const out = [];
    for (const c of (state.chats || [])) {
      if (c.state === 'idle') continue;
      const r = roomById(c.room);
      out.push({ k: 'chat', t: c.updatedAt || c.createdAt || 0, h: `<span class="ch">[${esc(r ? r.name : c.room)}]</span> <b>${esc(nameOfRoom(r))}</b>: ${c.state === 'working' ? '⌨️ ' + esc(short(c.title || 'กำลังคุยงาน', 40)) : '🙋 รอคุณตอบ — ' + esc(short(c.title || 'แชท', 30))}`, room: c.room });
    }
    for (const t of (state.tasks || []).slice(0, 12)) {
      const r = roomById(t.room), ic = t.status === 'running' ? '⏳ กำลังทำ' : t.status === 'queued' ? '🕒 ต่อคิว' : t.status === 'done' ? '✅ เสร็จแล้ว' : '⚠️ ติดปัญหา';
      out.push({ k: 'work', t: t.endedAt || t.createdAt || 0, h: `<span class="wk">[งาน]</span> <b>${esc(nameOfRoom(r))}</b>: ${ic} · ${esc(short(String(t.prompt || '').replace(/\s+/g, ' '), 46))}`, room: t.room });
    }
    return out.filter((x) => tab === 'all' || x.k === tab).sort((a, b) => a.t - b.t).slice(-30);
  }
  let sig = '';
  function update() {
    document.documentElement.classList.toggle('mmo-hud', on());
    if (!on() || typeof state === 'undefined' || !state.rooms) return;
    const stb = $('#mmoStatus').getBoundingClientRect(), sgt = stage.getBoundingClientRect().top;
    if (stb.height) stage.style.setProperty('--mmo-st-b', Math.round(stb.bottom - sgt + 8) + 'px'); // ป๊อปอัปมุมซ้ายบนวางใต้หน้าต่างสถานะ
    const rooms = orderedRooms();
    // หน้าต่างสถานะ
    const total = Object.values(state.xp || {}).reduce((s, x) => s + (x.xp || 0), 0) / 3;
    const lv = Math.max(1, Math.floor((1 + Math.sqrt(1 + 0.08 * total)) / 2));
    const lo = XP_NEED(lv), hi = XP_NEED(lv + 1), pct = Math.max(0, Math.min(1, (total - lo) / (hi - lo)));
    const idle = rooms.filter((r) => roomStatus(r.id).s === 'idle' || roomStatus(r.id).s === 'done').length;
    box.querySelector('.mmoLv').innerHTML = `Lv. ${lv} / <b>${esc((state.office && state.office.name) || 'Office Agent')}</b>`;
    const hp = box.querySelector('.hp'), sp = box.querySelector('.sp');
    hp.querySelector('b').style.width = (rooms.length ? (idle / rooms.length) * 100 : 100) + '%';
    hp.querySelector('em').textContent = `พร้อมทำงาน ${idle} / ${rooms.length}`; hp.title = 'HP = แผนกที่ว่างพร้อมรับงาน';
    sp.querySelector('b').style.width = (pct * 100).toFixed(1) + '%';
    sp.querySelector('em').textContent = `EXP ${Math.round(total - lo)} / ${hi - lo}`; sp.title = 'SP = EXP รวมของทั้งออฟฟิศ';
    const CH = window.CATHOUSE, root = rooms.find((r) => r.isRoot) || rooms[0];
    if (CH && root) { const info = CH.roomInfo(root.id), u = info && CH.thumb(info.cat); const ava = $('#mmoAva'); if (u && ava.getAttribute('src') !== u) ava.src = u; }
    // แผนที่ย่อ
    $('#mmoMapName').textContent = 'ลานเมืองหลวง';
    const zs = (CH && CH.zonesNow && CH.zonesNow()) || {}, ids = Object.keys(zs).filter((k) => k !== '+add');
    if (ids.length) {
      let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
      for (const k of ids) { const z = zs[k]; minX = Math.min(minX, z.x); minY = Math.min(minY, z.y); maxX = Math.max(maxX, z.x + z.w); maxY = Math.max(maxY, z.y + z.h); }
      const sx = 136 / Math.max(1, maxX - minX), sy = 80 / Math.max(1, maxY - minY), s = Math.min(sx, sy);
      const ox = 80 - ((maxX - minX) * s) / 2, oy = 58 - ((maxY - minY) * s) / 2;
      const COL = { working: '#4fc3ff', waiting: '#ffb02e', done: '#6ee07a', error: '#ff5a5a', idle: '#e8e2d0' };
      $('#mmoMapSvg').innerHTML = `<rect x="2" y="2" width="156" height="106" rx="4" fill="#cfc7b4"/><path d="M10 96 Q80 70 150 96" stroke="#b8ae98" stroke-width="10" fill="none"/><circle cx="80" cy="96" r="7" fill="#7cc4ef" stroke="#fff" stroke-width="1.5"/>` +
        ids.map((k) => { const z = zs[k], st = roomStatus(k).s, r = roomById(k); return `<g data-room="${esc(k)}" style="cursor:pointer"><title>${esc(r ? r.name : k)}</title><rect x="${(ox + (z.x - minX) * s + 3).toFixed(1)}" y="${(oy + (z.y - minY) * s + 3).toFixed(1)}" width="${Math.max(6, z.w * s - 6).toFixed(1)}" height="${Math.max(5, z.h * s * 0.55).toFixed(1)}" rx="2" fill="#8a6a4a"/><circle cx="${(ox + (z.x - minX + z.w / 2) * s).toFixed(1)}" cy="${(oy + (z.y - minY) * s + z.h * s * 0.75).toFixed(1)}" r="4" fill="${COL[st] || COL.idle}" stroke="#2a1d12" stroke-width="1"/></g>`; }).join('');
    }
    // แชท
    const L = lines(), s2 = tab + '|' + L.map((x) => x.h).join('\n');
    if (s2 !== sig) {
      sig = s2;
      const log = $('#mmoLog');
      log.innerHTML = L.length ? L.map((x) => `<li data-room="${esc(x.room)}">${x.h}</li>`).join('') : '<li class="muted">[ระบบ] ยังเงียบอยู่ — พิมพ์สั่งงานด้านล่างได้เลย</li>';
      log.querySelectorAll('li[data-room]').forEach((li) => li.onclick = () => openRoom(li.dataset.room, li.textContent.startsWith('[งาน]') ? 'check' : 'chats'));
      log.scrollTop = log.scrollHeight;
    }
    const q = (state.chats || []).filter((x) => x.state !== 'idle' && x.state !== 'working').length;
    const bd = box.querySelector('.mmoBadge'); bd.textContent = q || ''; bd.style.display = q ? '' : 'none';
  }
  setInterval(update, 1000); update();
  window.MMOHUD = { update };
})();
