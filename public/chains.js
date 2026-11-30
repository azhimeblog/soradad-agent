// ===== งานส่งต่อ (chain): ความคืบหน้าแต่ละเป้าหมาย + กล่องอนุมัติงานที่น้องขอส่งต่อ =====
// แสดงที่กล่องมุมซ้ายบน (#chainBox) · ใช้ของจาก app.js: state, api, esc, $, toast, roomById, short, fmtTime, openRoom
(function () {
  let list = [], seenPending = null;
  const drafts = {}; // pid -> ข้อความที่แก้ค้างไว้
  const rName = (id) => { const r = roomById(id); return r ? (r.isRoot ? 'ล็อบบี้' : r.name) : (id || 'ล็อบบี้'); };
  const agentOf = (id) => { const r = roomById(id); return r && r.agent ? r.agent.name : ''; };
  const ST = { queued: '⏳', running: '⌨️', done: '✅', error: '⚠️' };
  const CST = { running: ['working', 'กำลังส่งต่อ'], waiting: ['waiting', '🙋 รอคุณอนุมัติ'], done: ['done', '✅ เสร็จทั้งเป้าหมาย'], limit: ['error', '⛔ ถึงลิมิต'], error: ['error', '⚠️ ติดปัญหา'], stopped: ['idle', '⏹ หยุดแล้ว'] };

  function render() {
    const box = $('#chainBox'); if (!box) return;
    const show = list.filter((c) => !c._hidden && (c.status !== 'done' && c.status !== 'stopped' || Date.now() - (c.endedAt || 0) < 30 * 60e3)).slice(0, 4);
    if (!show.length) { box.innerHTML = ''; return; }
    box.querySelectorAll('textarea[data-pid]').forEach((ta) => { drafts[ta.dataset.pid] = ta.value; });
    box.innerHTML = `<h4>🔗 งานส่งต่อ</h4>` + show.map((c) => {
      const st = CST[c.status] || ['idle', c.status];
      const steps = c.steps.map((s) => `<span class="chStep ${s.status}" data-task="${s.task}" data-room="${esc(s.room)}" title="${esc(s.title)}">${ST[s.status] || '•'} ${esc(short(rName(s.room), 16))}</span>`).join('<span class="chArr">→</span>');
      const pend = c.pending.map((p) => `<div class="chPend">
          <div class="chPh">📄 <b>${esc(short(rName(p.fromRoom), 18))}</b> → <b>${esc(short(rName(p.to), 18))}</b>${agentOf(p.to) ? ` <small>(${esc(agentOf(p.to))})</small>` : ''}${p.reason ? `<small class="chWhy">· ${esc(p.reason)}</small>` : ''}</div>
          <textarea data-pid="${p.id}" rows="3">${esc(drafts[p.id] ?? p.task)}</textarea>
          <div class="chBtns"><button class="primary" data-a="approve" data-c="${c.id}" data-p="${p.id}">✅ อนุมัติ ส่งต่อเลย</button><button data-a="reject" data-c="${c.id}" data-p="${p.id}">✕ ไม่อนุมัติ</button></div>
        </div>`).join('');
      const notes = (c.notes || []).slice(-2).map((n) => `<div class="chNote">ℹ️ ${esc(n)}</div>`).join('');
      const live = ['running', 'waiting', 'limit', 'error'].includes(c.status);
      return `<div class="chain ${c.status}">
        <div class="chHead"><span class="pill ${st[0]}">${st[1]}</span><b title="${esc(c.title)}">${esc(short(c.title, 40))}</b></div>
        <div class="chSteps">${steps || '<small class="muted">กำลังเริ่ม…</small>'}</div>
        ${pend}${notes}
        <div class="chFoot"><small class="muted">${c.steps.length}/${c.max} ขั้น · ${fmtTime(c.createdAt)}${c.approveAll ? ' · ถามทุกขั้น' : ''}</small>${live ? `<button data-a="stop" data-c="${c.id}" title="หยุดทั้งเป้าหมาย (งานที่กำลังทำจะถูกหยุดด้วย)">⏹ หยุด</button>` : `<button data-a="hide" data-c="${c.id}" title="ซ่อนจากกล่องนี้">ซ่อน</button>`}</div>
      </div>`;
    }).join('');
    box.querySelectorAll('[data-a]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); act(b.dataset.a, b.dataset.c, b.dataset.p); });
    box.querySelectorAll('.chStep').forEach((s) => s.onclick = (e) => { e.stopPropagation(); openRoom(s.dataset.room, 'check'); });
    box.querySelectorAll('textarea[data-pid]').forEach((ta) => { ta.oninput = () => { drafts[ta.dataset.pid] = ta.value; }; ta.onclick = (e) => e.stopPropagation(); });
  }
  async function act(a, cid, pid) {
    try {
      if (a === 'hide') { const c = list.find((x) => x.id === cid); if (c) c._hidden = true; await api(`/api/chains/${cid}/clear`, { body: {} }); return; }
      if (a === 'stop' && !confirm('หยุดทั้งเป้าหมายนี้? งานที่กำลังทำอยู่จะถูกหยุดด้วย')) return;
      const body = { pid };
      if (a === 'approve') { const ta = document.querySelector(`#chainBox textarea[data-pid="${pid}"]`); if (ta) body.task = ta.value; }
      list = await api(`/api/chains/${cid}/${a}`, { body });
      delete drafts[pid];
      toast(a === 'approve' ? 'อนุมัติแล้ว — ส่งงานต่อให้แผนกถัดไป 🚀' : a === 'reject' ? 'ไม่อนุมัติงานนี้' : 'หยุดเป้าหมายแล้ว');
      render();
    } catch (e) { toast('ทำไม่ได้: ' + e.message); }
  }
  function notifyNew() {
    const now = new Set(list.flatMap((c) => c.pending.map((p) => p.id)));
    if (seenPending) for (const id of now) if (!seenPending.has(id)) {
      toast('🙋 มีงานส่งต่อรอคุณอนุมัติ — ดูที่กล่อง "งานส่งต่อ" มุมซ้ายบน');
      if (window.SFX) try { SFX.play('done'); } catch (e) {}
      break;
    }
    seenPending = now;
  }
  window.Chains = {
    set(c) { const hidden = new Set(list.filter((x) => x._hidden).map((x) => x.id)); list = (c || []).map((x) => (hidden.has(x.id) ? { ...x, _hidden: true } : x)); notifyNew(); render(); },
    list: () => list,
  };
  api('/api/chains').then((c) => { window.Chains.set(c); }).catch(() => {});
})();
