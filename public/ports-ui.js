// ===== 💹 พอร์ต MT5 จาก SORADAD — ปุ่มบนแถบบน (ขึ้นเมื่อใส่ key แล้ว) · หน้าต่างพอร์ต · กล่องตั้งค่า API key =====
// ข้อมูลจาก /api/ports (ports.js) — key อยู่ฝั่งเซิร์ฟเวอร์เท่านั้น หน้าเว็บเห็นแค่ 4 ตัวท้าย
// ใช้ของจาก app.js: $, api, esc, toast
(function () {
  let P = null, draft = '', testMsg = null;
  const ST = { online: ['🟢', 'ออนไลน์'], late: ['🟡', 'ซิงก์ช้า'], offline: ['🔴', 'ออฟไลน์'], error: ['⛔', 'ล็อกอิน MT5 ไม่ผ่าน'], waiting: ['⚪', 'รอซิงก์ครั้งแรก'] };
  const st = (s) => ST[s] || ['⚪', s || '-'];
  const num = (n, d = 2) => (n == null || isNaN(n) ? '–' : Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const usd = (n, sign) => (n == null ? '–' : `${sign && n > 0 ? '+' : n < 0 ? '−' : ''}$${num(Math.abs(n))}`);
  const money = (n, cur, sign) => (n == null ? '–' : `${sign && n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n))} ${esc(cur || '')}`);
  const pn = (n) => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
  const ago = (at) => { if (!at) return ''; const m = Math.round((Date.now() - at) / 60e3); return m < 1 ? 'เมื่อสักครู่' : m < 60 ? `${m} นาทีที่แล้ว` : `${Math.round(m / 60)} ชม.ที่แล้ว`; };
  const dTH = (d) => new Date(d + 'T00:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });

  // ---------- ปุ่มบนแถบบน ----------
  function chip() {
    const b = $('#chipPorts'); if (!b) return;
    b.classList.toggle('hidden', !(P && P.hasKey));
    if (!P || !P.hasKey) return;
    const s = P.feed && P.feed.summary;
    if (!s) { b.textContent = P.error ? '💹 ⚠️' : '💹 …'; b.className = 'chip portsChip' + (P.error ? ' bad' : ''); b.title = P.error || 'กำลังโหลดพอร์ตจาก SORADAD'; return; }
    const bad = (s.offline || 0) + (s.error || 0);
    b.textContent = `💹 ${usd(s.today_usd, true)} ${bad ? `🔴${bad}` : `🟢${s.online}/${s.ports}`}`;
    b.className = 'chip portsChip' + (bad || P.error ? ' bad' : '');
    b.title = `พอร์ต SORADAD — วันนี้ ${usd(s.today_usd, true)}${bad ? ` · ${bad} พอร์ตออฟไลน์/error` : ''} · Equity ${usd(s.equity_usd)} · เดือนนี้ ${usd(s.month_usd, true)}${P.error ? '\n⚠️ ' + P.error : ''}\nคลิกดูทุกพอร์ต`;
  }

  // ---------- แผงพอร์ตบนจอ (บนสุดของกล่อง "กิจกรรมล่าสุด") — ทุกพอร์ต 1 บรรทัด · ย่อได้ (จำใน localStorage) ----------
  let folded = false; try { folded = localStorage.getItem('oa-ports-fold') === '1'; } catch (e) {}
  function panel() {
    const box = $('#portsBox'); if (!box) return;
    if (!P || !P.hasKey) { box.innerHTML = ''; return; }
    const f = P.feed, s = f && f.summary;
    const bad = s ? (s.offline || 0) + (s.error || 0) : 0;
    const head = `<h4 class="pbHead" title="คลิกเพื่อ${folded ? 'แสดง' : 'ย่อ'}รายการพอร์ต"><span title="พอร์ต MT5 จาก SORADAD">💹 พอร์ต</span><small>${s ? `วันนี้ <b class="${pn(s.today_usd)}">${usd(s.today_usd, true)}</b> · ${bad ? `🔴 ${bad}` : '🟢'} ${s.online}/${s.ports}` : P.error ? '⚠️' : '…'}</small><i>${folded ? '▸' : '▾'}</i></h4>`;
    if (folded || !f) { box.innerHTML = head + (!f && !folded && P.error ? `<div class="pbErr">⚠️ ${esc(P.error)}</div>` : ''); return; }
    const order = { error: 0, offline: 1, late: 2, waiting: 3, online: 4 };
    const ports = [...f.ports].sort((a, b) => (a.kind === 'demo') - (b.kind === 'demo') || (order[a.status] ?? 5) - (order[b.status] ?? 5));
    box.innerHTML = head + (P.error ? `<div class="pbErr">⚠️ ${esc(P.error)}</div>` : '') + '<ul class="pbList">' + ports.map((p) => {
      const [ic, lb] = st(p.status), k = p.to_usd || 1, down = p.status === 'offline' || p.status === 'error' || p.status === 'waiting';
      const tip = [`${p.name || p.ea}${p.kind === 'demo' ? ' (เดโม)' : ''} — ${lb}${p.status_message ? ': ' + p.status_message : ''}`,
        [p.ea, p.symbol, p.broker].filter(Boolean).join(' · '),
        `Balance ${money(p.balance, p.currency)} · Equity ${money(p.equity, p.currency)}`,
        `วันนี้ ${money(p.today, p.currency, true)} · เดือนนี้ ${money(p.month, p.currency, true)}`,
        p.paused ? '⏸️ หยุดเปิดไม้ใหม่' : ''].filter(Boolean).join('\n');
      return `<li class="${p.kind === 'demo' ? 'demo' : ''}" title="${esc(tip)}"><span class="pbSt" aria-label="${esc(lb)}">${ic}</span><span class="pbName">${esc(p.name || p.ea || '-')}${p.kind === 'demo' ? ' <i>เดโม</i>' : ''}${p.paused ? ' ⏸️' : ''}</span>`
        + (down ? `<span class="pbDown">${esc(lb)}</span>` : `<b class="pbNum ${pn(p.today)}">${p.today == null ? '–' : usd(p.today * k, true)}</b><span class="pbDD ${p.dd_pct >= 10 ? 'neg' : ''}">DD ${p.dd_pct == null ? '–' : num(p.dd_pct, 1) + '%'}</span>`) + '</li>';
    }).join('') + '</ul>';
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('#portsBox .pbHead')) { folded = !folded; try { localStorage.setItem('oa-ports-fold', folded ? '1' : '0'); } catch (x) {} panel(); return; }
    if (e.target.closest('#portsBox li, #portsBox .pbErr')) open();
  });

  // ---------- หน้าต่างพอร์ต ----------
  function dlg() {
    let d = document.getElementById('portsDlg'); if (d) return d;
    d = document.createElement('div'); d.id = 'portsDlg'; d.className = 'hidden';
    d.innerHTML = `<div class="sbox portsbox"><div class="mhead"><b>💹 พอร์ต MT5 · SORADAD</b><small class="pAt muted"></small>
      <button type="button" class="pRe" title="ดึงข้อมูลใหม่">↻</button><button type="button" class="icon pX">✕</button></div><div class="pbody"></div></div>`;
    document.body.appendChild(d);
    const close = () => d.classList.add('hidden');
    d.querySelector('.pX').onclick = close;
    d.onclick = (e) => { if (e.target === d) close(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !d.classList.contains('hidden')) close(); });
    d.querySelector('.pRe').onclick = () => test(true);
    return d;
  }
  function tile(label, value, sub, cls) { return `<div class="ptile"><small>${label}</small><b class="${cls || ''}">${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`; }
  function daily(list) {
    if (!list || !list.length) return '';
    const W = 640, H = 120, mid = H / 2, n = list.length, bw = W / n, max = Math.max(1e-9, ...list.map((x) => Math.abs(x.p || 0)));
    const total = list.reduce((a, x) => a + (x.p || 0), 0), last30 = list.slice(-30).reduce((a, x) => a + (x.p || 0), 0);
    const bars = list.map((x, i) => {
      const h = Math.max(x.p ? 1.5 : 0, Math.abs(x.p || 0) / max * (mid - 6)), y = x.p >= 0 ? mid - h : mid;
      const tip = `${dTH(x.d)}: ${usd(x.p, true)}${x.pct != null ? ` (${x.pct > 0 ? '+' : ''}${x.pct}%)` : ''} · ${x.n || 0} ไม้`;
      return `<g class="pday"><rect class="hit" x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}"/>`
        + (h ? `<rect class="${pn(x.p)}" x="${(i * bw + 1).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>` : '')
        + `<title>${esc(tip)}</title></g>`;
    }).join('');
    return `<div class="pchart"><div class="pch"><b>กำไรรายวัน (ไม้ที่ปิดแล้ว · ทุกพอร์ตจริงรวมกัน)</b><small class="muted">30 วัน <b class="${pn(last30)}">${usd(last30, true)}</b> · ${n} วัน <b class="${pn(total)}">${usd(total, true)}</b></small></div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="กำไรรายวัน ${n} วัน"><line x1="0" x2="${W}" y1="${mid}" y2="${mid}" class="zero"/>${bars}</svg>
      <div class="paxis"><small>${dTH(list[0].d)}</small><small>${dTH(list[n - 1].d)}</small></div></div>`;
  }
  function row(p) {
    const [ic, lb] = st(p.status), k = p.to_usd || 1;
    const sub = (v) => (p.currency !== 'USD' && v != null ? `<small>${usd(v * k, true)}</small>` : '');
    return `<tr class="ps-${esc(p.status)}${p.kind === 'demo' ? ' demo' : ''}">
      <td><span title="${esc(p.status_message || lb)}">${ic} ${lb}</span><small>${p.sync_age_min != null ? `ซิงก์ ${p.sync_age_min} นาทีที่แล้ว` : ''}${p.paused ? ' · ⏸️ หยุดเปิดไม้ใหม่' : ''}</small>${p.status_message ? `<small class="neg">${esc(p.status_message)}</small>` : ''}</td>
      <td><b>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name || p.ea || '-')} ↗</a>` : esc(p.name || '-')}</b>${p.kind === 'demo' ? ' <i class="ptag">เดโม</i>' : p.kind === 'cent' ? ' <i class="ptag">เซนต์</i>' : ''}<small>${esc([p.ea, p.symbol].filter(Boolean).join(' · '))}</small><small>${esc([p.broker, p.login].filter(Boolean).join(' · '))}</small></td>
      <td class="num">${money(p.balance, p.currency)}<small>Equity ${money(p.equity, p.currency)}</small></td>
      <td class="num ${p.dd_pct > 0 ? 'neg' : ''}">${p.dd_pct != null ? num(p.dd_pct) + '%' : '–'}<small>Margin ${p.margin_level != null ? num(p.margin_level, 0) + '%' : 'ไม่มีไม้'}</small></td>
      <td class="num"><b class="${pn(p.today)}">${money(p.today, p.currency, true)}</b>${sub(p.today)}</td>
      <td class="num"><b class="${pn(p.month)}">${money(p.month, p.currency, true)}</b>${sub(p.month)}</td>
      <td class="num">${p.gain_pct != null ? `<span class="${pn(p.gain_pct)}">${num(p.gain_pct)}%</span>` : '–'}<small>Max DD ${p.max_dd_pct != null ? num(p.max_dd_pct) + '%' : '–'}</small></td></tr>`;
  }
  function paintDlg() {
    const d = document.getElementById('portsDlg'); if (!d || d.classList.contains('hidden')) return;
    d.querySelector('.pAt').textContent = P && P.at ? `อัปเดต ${ago(P.at)} · ดึงเองทุก 3 นาที` : '';
    const body = d.querySelector('.pbody');
    if (!P || !P.hasKey) { body.innerHTML = '<p class="muted">ยังไม่ได้ใส่ API key — ไปที่ ⚙️ ตั้งค่า › 💹 พอร์ต SORADAD</p>'; return; }
    const f = P.feed, warn = P.error ? `<div class="pwarn">⚠️ ${esc(P.error)}${f ? ' — ด้านล่างคือข้อมูลล่าสุดที่ดึงได้' : ''}</div>` : '';
    if (!f) { body.innerHTML = warn || '<p class="muted">กำลังโหลด…</p>'; return; }
    const s = f.summary || {}, bad = (s.offline || 0) + (s.error || 0);
    const ports = [...f.ports].sort((a, b) => (a.kind === 'demo') - (b.kind === 'demo'));
    body.innerHTML = warn + `<div class="ptiles">
        ${tile('Equity รวม', usd(s.equity_usd), `Balance ${usd(s.balance_usd)} · ลอยตัว <span class="${pn(s.floating_usd)}">${usd(s.floating_usd, true)}</span>`)}
        ${tile('กำไรวันนี้', usd(s.today_usd, true), 'ไม้ที่ปิดแล้ว', pn(s.today_usd))}
        ${tile('กำไรเดือนนี้', usd(s.month_usd, true), 'ไม้ที่ปิดแล้ว', pn(s.month_usd))}
        ${tile('สถานะพอร์ต', `${bad ? '🔴' : '🟢'} ${s.online || 0}/${s.ports || 0} ออนไลน์`, [s.late && `🟡 ช้า ${s.late}`, s.offline && `🔴 ออฟไลน์ ${s.offline}`, s.error && `⛔ error ${s.error}`, s.waiting && `⚪ รอ ${s.waiting}`, s.demo && `เดโม ${s.demo}`].filter(Boolean).join(' · ') || 'ทุกพอร์ตปกติ')}
      </div>${daily(f.daily)}
      <div class="ptable"><table><thead><tr><th>สถานะ</th><th>พอร์ต</th><th class="num">Balance</th><th class="num">DD ตอนนี้</th><th class="num">วันนี้</th><th class="num">เดือนนี้</th><th class="num">Gain</th></tr></thead>
      <tbody>${ports.map(row).join('') || '<tr><td colspan="7" class="muted">ยังไม่มีพอร์ตในบัญชี SORADAD</td></tr>'}</tbody></table></div>
      <small class="muted">ยอดรวมเป็นดอลลาร์ ไม่รวมพอร์ตเดโม · กำไรวันนี้/เดือนนี้นับเฉพาะไม้ที่ปิดแล้ว ตามเวลาไทย · ข้อมูลพอร์ตอัปเดตจาก MT5 ทุก ~5 นาที${f.thb_per_usd ? ` · 1 USD ≈ ${num(f.thb_per_usd)} บาท` : ''}</small>`;
  }
  function open() { dlg().classList.remove('hidden'); paintDlg(); if (P && P.hasKey && (!P.at || Date.now() - P.at > 4 * 60e3)) test(true); }

  // ---------- กล่องตั้งค่า ----------
  function paintSettings() {
    const box = $('#setPorts'); if (!box || !P || box.contains(document.activeElement)) return;
    const s = P.feed && P.feed.summary;
    const state = !P.hasKey ? '<span class="no">❌ ยังไม่ได้ใส่ API key</span>'
      : P.error ? `<span class="no">⚠️ ${esc(P.error)}</span>` : s ? `<span class="ok">✅ เชื่อมต่อแล้ว — ${s.ports} พอร์ตจริง · อัปเดต ${ago(P.at)}</span>` : '<span class="muted">กำลังเชื่อมต่อ…</span>';
    box.innerHTML = `<h4>💹 พอร์ต MT5 จาก SORADAD</h4>
      <p class="muted provNote">ดูสถานะพอร์ต กำไรวันนี้/เดือนนี้ และ DD จาก soradad.com ในแอปนี้ (อ่านอย่างเดียว สั่งเทรดไม่ได้) · สร้าง key ที่ soradad.com › แดชบอร์ด › 🔌 API ข้อมูลพอร์ต · key เก็บในเครื่องนี้เท่านั้น</p>
      <div class="aiItem prov"><b>🔌 API key ${P.hasKey ? `<small class="muted">(…${esc(P.keyEnd)})</small>` : ''}</b>${state}
        <div class="provRow"><input type="password" autocomplete="off" placeholder="${P.hasKey ? 'วาง key ใหม่ถ้าต้องการเปลี่ยน' : 'วาง key ที่ขึ้นต้นด้วย sra_'}" value="${esc(draft)}" data-pk>
          <button type="button" data-psave>💾 บันทึก + ทดสอบ</button>${P.hasKey ? '<button type="button" data-ptest>🔌 ทดสอบ</button><button type="button" data-pdel title="ลบ key ออกจากเครื่องนี้">🗑️</button><button type="button" data-popen>💹 ดูพอร์ต</button>' : ''}
          <a href="https://soradad.com/dashboard" target="_blank" rel="noopener">สร้าง key ↗</a></div>
        ${testMsg ? `<small class="${testMsg.ok ? 'ok' : 'no'}">${esc(testMsg.msg)}</small>` : ''}</div>`;
    const k = box.querySelector('[data-pk]'); k.oninput = () => { draft = k.value; };
    box.querySelector('[data-psave]').onclick = () => { const v = draft.trim(); if (!v) return toast('วาง API key ก่อนนะ'); setKey(v); };
    const t = box.querySelector('[data-ptest]'); if (t) t.onclick = () => test(false);
    const del = box.querySelector('[data-pdel]'); if (del) del.onclick = () => { if (confirm('ลบ API key ของ SORADAD ออกจากเครื่องนี้?')) setKey(''); };
    const o = box.querySelector('[data-popen]'); if (o) o.onclick = open;
  }

  // ---------- ข้อมูล ----------
  function paint() { chip(); panel(); paintSettings(); paintDlg(); if (window.CATHOUSE && CATHOUSE.holoUpdate) CATHOUSE.holoUpdate(); }
  async function load() { try { P = await api('/api/ports'); paint(); } catch (e) {} }
  async function setKey(key) {
    testMsg = { ok: true, msg: key ? 'กำลังทดสอบ…' : '' }; if (document.activeElement) document.activeElement.blur(); paintSettings();
    try { const { result: res, ...info } = await api('/api/ports', { body: { key } }); draft = ''; testMsg = res; P = info; paint(); toast(key ? (res && res.ok ? 'บันทึก key แล้ว — ดูพอร์ตได้ที่ปุ่ม 💹 แถบบน' : 'บันทึก key แล้ว แต่ยังดึงข้อมูลไม่ได้') : 'ลบ key แล้ว'); }
    catch (e) { testMsg = { ok: false, msg: 'บันทึกไม่ได้: ' + e.message }; paintSettings(); }
  }
  async function test(quiet) {
    if (!quiet) { testMsg = { ok: true, msg: 'กำลังทดสอบ…' }; paintSettings(); }
    try { const { result: res, ...info } = await api('/api/ports/test', { body: {} }); if (!quiet) testMsg = res; P = info; paint(); if (quiet && res && !res.ok) toast(res.msg); }
    catch (e) { if (!quiet) { testMsg = { ok: false, msg: e.message }; paintSettings(); } }
  }
  document.addEventListener('click', (e) => { if (e.target.closest('#chipPorts')) open(); });
  window.onPortsEvent = (ev) => { P = ev.ports; paint(); };
  window.PortsUI = { load, open, data: () => P };
  const sb = $('#btnSettings'); if (sb) sb.addEventListener('click', () => setTimeout(load, 60));
  load();
  setInterval(() => { chip(); panel(); paintDlg(); }, 60e3); // "อัปเดต x นาทีที่แล้ว"
})();
