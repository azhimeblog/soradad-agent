// ===== ตั้งค่า AI ภายนอก (Kimi, OpenRouter) — ใส่ API key · เลือกโมเดล · ทดสอบ · ใช้เป็นตัวสำรอง =====
// ใช้ของจาก app.js: state, api, esc, $, toast, modelsOf, renderEngineRow, renderQbEngine
let provInfo = null;
const provDraft = {}; // key ที่พิมพ์ค้างไว้ ไม่ให้หายตอนหน้าวาดใหม่

window.renderProviderSettings = async function () {
  const box = $('#setProviders'); if (!box) return;
  if (!provInfo) { try { provInfo = await api('/api/providers'); } catch (e) { box.innerHTML = ''; return; } }
  const items = Object.values(provInfo);
  for (const p of items) if (p.hasKey && state.models[p.id] === undefined) modelsOf(p.id).then(() => window.renderProviderSettings());
  box.innerHTML = `<h4>🌐 AI ภายนอก (ใช้ API key)</h4>
    <p class="muted provNote">น้องยังอ่าน/แก้ไฟล์ได้เหมือนเดิม แต่ส่งคำถามไปให้โมเดลของเจ้านั้นตอบ · <b>คิดเงินตามจำนวน token จากบัญชีของเจ้านั้น</b> (ไม่ใช้โควตา Claude) · ไฟล์ที่น้องอ่านจะถูกส่งออกไปให้ผู้ให้บริการ — อย่าใช้กับโฟลเดอร์ที่มีข้อมูลลูกค้าหรือรหัสผ่าน</p>
    ${items.map((p) => {
      const list = Array.isArray(state.models[p.id]) ? state.models[p.id] : [];
      const loading = state.models[p.id] === 'loading';
      return `<div class="aiItem prov" data-prov="${p.id}"><b>${p.icon} ${esc(p.name)}</b>
        <span class="${p.hasKey ? 'ok' : 'no'}">${p.hasKey ? `✅ ใส่ key แล้ว (…${esc(p.keyEnd)})` : '❌ ยังไม่ได้ใส่ API key'}</span>
        <div class="provRow"><input type="password" autocomplete="off" placeholder="${p.hasKey ? 'วาง key ใหม่ถ้าต้องการเปลี่ยน' : 'วาง API key ที่นี่'}" value="${esc(provDraft[p.id] || '')}" data-k>
          <button type="button" data-save>💾 บันทึก key</button>${p.hasKey ? '<button type="button" data-test>🔌 ทดสอบ</button><button type="button" data-del title="ลบ key ออกจากเครื่องนี้">🗑️</button>' : ''}
          <a href="${esc(p.keyPage)}" target="_blank" rel="noopener">ขอ API key ↗</a></div>
        ${p.hasKey ? `<div class="provRow"><span class="lbl2">🧠 โมเดลหลัก:</span>
          <select data-model><option value="">— เลือกโมเดล —</option>${list.map((m) => `<option value="${esc(m.id)}" ${m.id === p.model ? 'selected' : ''} title="${esc(m.desc || '')}">${esc(m.id)}${m.desc ? ' — ' + esc(m.desc) : ''}</option>`).join('')}${p.model && !list.some((m) => m.id === p.model) ? `<option value="${esc(p.model)}" selected>${esc(p.model)}</option>` : ''}</select>
          ${loading ? '<small class="muted">กำลังโหลดรายชื่อโมเดล…</small>' : list.length ? `<small class="muted">${list.length} โมเดล</small>` : '<small class="muted">โหลดรายชื่อไม่ได้ — พิมพ์ชื่อโมเดลเองได้</small><input data-mtext placeholder="เช่น kimi-k2.5" style="width:160px">'}</div>
          <label class="chk"><input type="checkbox" data-fb ${p.fallback ? 'checked' : ''}> ใช้เป็นตัวสำรอง เมื่อ AI ตัวอื่นติดลิมิต (งานที่ส่งต่อจะใช้โมเดลหลักนี้)</label>
          <small class="muted" data-result></small>` : ''}
      </div>`;
    }).join('')}`;
  box.querySelectorAll('[data-prov]').forEach((el) => {
    const id = el.dataset.prov, res = el.querySelector('[data-result]');
    const k = el.querySelector('[data-k]');
    k.oninput = () => { provDraft[id] = k.value; };
    const post = async (body, msg) => {
      try { provInfo = await api('/api/providers', { body: { id, ...body } }); delete state.models[id]; if (msg) toast(msg); }
      catch (e) { toast('บันทึกไม่ได้: ' + e.message); }
      window.renderProviderSettings();
      try { state.engines = await api('/api/engines'); renderEngineRow(); renderQbEngine(); } catch (e) {}
    };
    el.querySelector('[data-save]').onclick = async () => {
      const v = (provDraft[id] || '').trim();
      if (!v) return toast('วาง API key ก่อนนะ');
      delete provDraft[id];
      await post({ key: v }, 'บันทึก key แล้ว — กด 🔌 ทดสอบ แล้วเลือกโมเดลหลัก');
    };
    const del = el.querySelector('[data-del]');
    if (del) del.onclick = () => { if (confirm(`ลบ API key ของ ${provInfo[id].name} ออกจากเครื่องนี้?`)) post({ key: '' }, 'ลบ key แล้ว'); };
    const test = el.querySelector('[data-test]');
    if (test) test.onclick = async () => {
      if (res) res.textContent = 'กำลังทดสอบ…';
      try { const r = await api('/api/providers/test', { body: { id } }); if (res) { res.textContent = r.msg; res.className = r.ok ? 'ok' : 'no'; } }
      catch (e) { if (res) res.textContent = 'ทดสอบไม่ได้: ' + e.message; }
    };
    const ms = el.querySelector('[data-model]');
    if (ms) ms.onchange = () => post({ model: ms.value }, ms.value ? `${provInfo[id].name} ใช้ ${ms.value} เป็นโมเดลหลักแล้ว` : '');
    const mt = el.querySelector('[data-mtext]');
    if (mt) mt.onchange = () => post({ model: mt.value.trim() }, 'ตั้งโมเดลหลักแล้ว');
    const fb = el.querySelector('[data-fb]');
    if (fb) fb.onchange = () => post({ fallback: fb.checked }, fb.checked ? 'เปิดใช้เป็นตัวสำรองแล้ว' : 'ปิดตัวสำรองแล้ว');
  });
};
