// ===== 📊 ลิมิตที่เหลือของแต่ละ AI · รีเซ็ตเมื่อไหร่ · ต่ออายุวันไหน =====
// แสดง 2 ที่: หน้าตั้งค่า (#setUsage) และปุ่ม 📊 ในแถบสั่งงานด่วน (เปิดกล่องลอย)
// ใช้ของจาก app.js: $, api, esc, toast, state
(function () {
  let U = null, loading = null, pop = null;
  const ENG = [['claude', '🟠', 'Claude'], ['codex', '🟢', 'ChatGPT (Codex)'], ['agy', '🔷', 'Antigravity'], ['gemini', '✨', 'Gemini']];
  const installed = (id) => { try { const e = state.engines.list.find((x) => x.id === id); return !e || e.installed; } catch { return true; } };
  const engMeta = (id) => { try { const e = state.engines.list.find((x) => x.id === id); if (e) return [e.icon, e.name]; } catch {} const f = ENG.find((x) => x[0] === id); return [f[1], f[2]]; };

  // ---------- เวลา ----------
  const DAY = 864e5;
  function left(at) {
    const d = at - Date.now(); if (d <= 0) return 'ถึงเวลาแล้ว';
    const m = Math.round(d / 60e3); if (m < 60) return `อีก ${m} นาที`;
    const h = Math.floor(m / 60); if (h < 24) return `อีก ${h} ชม.${m % 60 ? ' ' + (m % 60) + ' น.' : ''}`;
    const days = Math.floor(h / 24); return `อีก ${days} วัน${h % 24 && days < 3 ? ' ' + (h % 24) + ' ชม.' : ''}`;
  }
  const when = (at) => {
    const d = new Date(at), today = new Date(); const sameDay = d.toDateString() === today.toDateString();
    const tm = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    return sameDay ? `วันนี้ ${tm}` : `${d.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })} ${tm}`;
  };
  const dateTH = (at) => new Date(at).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const ago = (at) => { const m = Math.round((Date.now() - at) / 60e3); return m < 1 ? 'เมื่อสักครู่' : m < 60 ? `${m} นาทีที่แล้ว` : m < 1440 ? `${Math.round(m / 60)} ชม.ที่แล้ว` : `${Math.round(m / 1440)} วันที่แล้ว`; };

  // ---------- วาด ----------
  function bar(label, w) {
    if (!w) return `<div class="ubar"><div class="ul"><span>${label}</span><b>–</b></div><div class="track"></div><small>ยังไม่มีข้อมูล</small></div>`;
    const rem = Math.max(0, Math.min(100, 100 - (w.used || 0))), cls = rem < 15 ? 'low' : rem < 40 ? 'mid' : '';
    const sub = w.reset ? 'รีเซ็ตแล้ว — เริ่มนับใหม่' : w.resetsAt ? `รีเซ็ต ${when(w.resetsAt)} (${left(w.resetsAt)})` : '';
    return `<div class="ubar ${cls}"><div class="ul"><span>${label}</span><b>เหลือ ${rem}%</b></div><div class="track"><div class="fill" style="width:${rem}%"></div></div><small>${sub}${w.status === 'rejected' ? ' · ⛔ ใช้หมดแล้ว' : ''}</small></div>`;
  }
  function renewHTML(id, r, u) {
    const soon = r && r.at && r.at - Date.now() < 3 * DAY;
    const txt = r && r.at ? `<span class="${soon ? 'soon' : ''}">📅 ต่ออายุ ${dateTH(r.at)} (${left(r.at)})</span>${r.source === 'account' ? ' <small class="umeta">จากบัญชี</small>' : ''}` : '<span class="umeta">📅 ยังไม่ได้ตั้งวันต่ออายุ</span>';
    const stale = id === 'codex' && !r && u.accountUntil ? `<small class="umeta">บัญชีบอกรอบล่าสุดหมด ${dateTH(u.accountUntil)} — ถ้าตัดบัตรอัตโนมัติ ตั้งวันเองด้านล่าง</small>` : '';
    return `<div class="urenew">${txt}</div>${stale}
      <div class="urenew"><small class="umeta">วันตัดบัตร</small><input type="date" data-renew="${id}" value="${esc((r && r.source === 'manual' && r.date) || '')}">
      <select data-cycle="${id}"><option value="month" ${!r || r.cycle !== 'year' ? 'selected' : ''}>ทุกเดือน</option><option value="year" ${r && r.cycle === 'year' ? 'selected' : ''}>ทุกปี</option></select>
      ${r && r.source === 'manual' ? `<button type="button" data-unrenew="${id}" title="ลบวันที่ตั้งเอง">✕</button>` : ''}</div>`;
  }
  function card(id) {
    const u = U[id]; if (!u) return '';
    const [icon, name] = engMeta(id);
    const head = `<div class="uh"><b>${icon} ${esc(name)}</b><small>${esc([u.plan, u.account].filter(Boolean).join(' · '))}</small></div>`;
    let body = '';
    if (u.windows) body = bar('⏱️ รอบ 5 ชม.', u.windows.five_hour) + bar('📆 รอบสัปดาห์', u.windows.seven_day);
    else body = `<small class="umeta">${esc(u.note || 'ไม่มีตัวเลขโควต้าในเครื่อง')}</small>`;
    const lim = u.limitedAt && Date.now() - u.limitedAt < 7 * DAY ? `<small class="umeta">⛔ ติดลิมิตล่าสุด ${when(u.limitedAt)}</small>` : '';
    const meta = u.windows ? `<div class="umeta">${u.at ? 'อัปเดต ' + ago(u.at) : 'ยังไม่มีข้อมูล — ' + (id === 'claude' ? 'กด 🔄 เช็ค หรือสั่งงานสักงาน' : 'สั่งงานให้ตัวนี้สักงานก่อน')}${u.canCheck ? ` <button type="button" data-ucheck ${u.checking ? 'disabled' : ''}>${u.checking ? '⏳ กำลังเช็ค…' : '🔄 เช็คตอนนี้'}</button>` : ''}</div>` : '';
    return `<div class="ucard">${head}${body}${lim}${meta}${renewHTML(id, u.renew, u)}</div>`;
  }
  const listHTML = () => `<div class="usageList">${ENG.filter(([id]) => installed(id) && U[id]).map(([id]) => card(id)).join('')}</div>`;
  function paint() {
    const box = $('#setUsage');
    if (box && U && !box.contains(document.activeElement)) box.innerHTML = `<h4>📊 ลิมิตที่เหลือ & วันต่ออายุ</h4>${listHTML()}<small class="muted">Claude อัปเดตเองทุกครั้งที่ทำงาน · 🔄 เช็คตอนนี้ = ให้ Haiku ตอบคำเดียว (ใช้ลิมิตนิดเดียว) · ChatGPT อ่านจากงานล่าสุดของ Codex</small>`;
    if (pop && U && !pop.contains(document.activeElement)) pop.querySelector('.usageBody').innerHTML = listHTML();
    chip();
  }
  // ปุ่ม 📊 ในแถบสั่งงาน: โชว์ % ที่เหลือ (รอบ 5 ชม.) ของ AI ที่เลือกอยู่
  function chip() {
    const b = $('#qbUsage'); if (!b || !U) return;
    let eng = ($('#qbEngine') && $('#qbEngine').value) || '';
    if (!eng) { try { eng = roomEngine($('#qbRoom') ? $('#qbRoom').value : ''); } catch { eng = 'claude'; } }
    const u = U[eng] || U.claude, w = u && u.windows && (u.windows.five_hour || u.windows.seven_day);
    const rem = w ? Math.max(0, 100 - (w.used || 0)) : null, wk = u && u.windows && u.windows.seven_day ? Math.max(0, 100 - (u.windows.seven_day.used || 0)) : null;
    const low = Math.min(rem ?? 100, wk ?? 100);
    b.textContent = rem == null ? '📊' : `📊 ${rem}%`;
    b.className = 'qbUsage ' + (low < 15 ? 'low' : low < 40 ? 'mid' : '');
    b.title = rem == null ? 'ลิมิตที่เหลือของแต่ละ AI' : `${engMeta(eng)[1]}: เหลือรอบ 5 ชม. ${rem}%${wk != null ? ` · สัปดาห์ ${wk}%` : ''} — คลิกดูทุกตัว`;
  }

  // ---------- ข้อมูล ----------
  async function load(autoCheck) {
    if (loading) return loading;
    loading = (async () => {
      try { U = await api('/api/usage'); paint(); } catch (e) {}
      // ข้อมูล Claude เก่าเกิน 30 นาที ตอนเปิดดู → เช็คให้เองครั้งหนึ่ง
      if (autoCheck && U && U.claude && installed('claude') && (!U.claude.at || Date.now() - U.claude.at > 30 * 60e3) && !U.claude.checking) check(true);
    })().finally(() => { loading = null; });
    return loading;
  }
  async function check(quiet) {
    if (U && U.claude) { U.claude.checking = true; paint(); }
    try { U = await api('/api/usage/check', { body: {} }); paint(); if (!quiet) toast('อัปเดตลิมิต Claude แล้ว'); }
    catch (e) { if (U && U.claude) U.claude.checking = false; paint(); if (!quiet) toast(e.message); }
  }
  async function setRenew(engine, date, cycle) {
    try { U = await api('/api/usage/renew', { body: { engine, date, cycle } }); document.activeElement && document.activeElement.blur(); paint(); toast(date ? 'บันทึกวันต่ออายุแล้ว' : 'ลบวันต่ออายุแล้ว'); }
    catch (e) { toast('ไม่สำเร็จ: ' + e.message); }
  }

  // ---------- กล่องลอยจากปุ่ม 📊 ----------
  function togglePop() {
    if (pop) { pop.remove(); pop = null; return; }
    pop = document.createElement('div'); pop.className = 'usagePop';
    pop.innerHTML = `<h4>📊 ลิมิตที่เหลือ & วันต่ออายุ</h4><div class="usageBody">${U ? listHTML() : 'กำลังโหลด…'}</div>`;
    document.body.appendChild(pop);
    const r = $('#qbUsage').getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, r.left - 40)) + 'px';
    pop.style.top = Math.max(8, r.top - pop.offsetHeight - 8) + 'px';
    load(true).then(() => { if (pop) { const rr = $('#qbUsage').getBoundingClientRect(); pop.style.top = Math.max(8, rr.top - pop.offsetHeight - 8) + 'px'; } });
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('#qbUsage')) return togglePop();
    if (pop && !pop.contains(e.target)) { pop.remove(); pop = null; }
    if (e.target.closest('[data-ucheck]')) return check(false);
    const un = e.target.closest('[data-unrenew]'); if (un) return setRenew(un.dataset.unrenew, '');
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.renew !== undefined) return t.value ? setRenew(t.dataset.renew, t.value, t.parentElement.querySelector('[data-cycle]').value) : null;
    if (t.dataset.cycle !== undefined) { const d = t.parentElement.querySelector('[data-renew]').value; if (d) setRenew(t.dataset.cycle, d, t.value); else toast('เลือกวันตัดบัตรก่อน'); }
    if (t.id === 'qbEngine' || t.id === 'qbRoom') chip();
  });
  window.onUsageEvent = (ev) => { const ch = U && U.claude && U.claude.checking; U = ev.usage; if (ch && U.claude) U.claude.checking = U.claude.checking || false; paint(); };
  window.UsageUI = { load, paint };
  const st = $('#btnSettings'); if (st) st.addEventListener('click', () => setTimeout(() => load(true), 60));
  load(false);
  setInterval(paint, 60e3); // นับถอยหลังเวลารีเซ็ต
})();
