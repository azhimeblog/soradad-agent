// ===== สำรอง / ย้ายข้อมูลออฟฟิศ (ตั้งค่า > 💾) =====
// Export ปกติ = ข้อมูลออฟฟิศ (ไม่มีล็อกอิน) · ย้ายเครื่อง = แนบล็อกอินทุกบัญชี + token บอท/YouTube เข้ารหัสด้วยรหัสผ่าน
// ใช้ของจาก app.js: $, api, esc, toast
(function () {
  const box = $('#dataBox'); if (!box) return;
  box.innerHTML = `<h4>💾 สำรอง / ย้ายข้อมูล</h4>
    <p class="muted">ส่งออกรายชื่อบัญชี ประวัติงาน ทีม ตัวละคร ชื่อออฟฟิศ ตั้งเวลา ฯลฯ เป็นไฟล์เดียว แล้วนำเข้าที่ตัวที่ติดตั้ง หรืออีกเครื่องได้</p>
    <div class="rmRow"><button id="dataExport" class="primary">⬇️ Export ข้อมูล</button><button id="dataImport">⬆️ Import จากไฟล์</button></div>
    <p class="muted dnote">🔒 แบบปกติไม่รวมข้อมูลล็อกอิน — ไปเครื่องใหม่ต้องกด 🔑 ล็อกอินบัญชีใหม่ · ก่อน Import ระบบสำรองข้อมูลเดิมให้เสมอ</p>
    <div class="migrate">
      <b>📦 ย้ายเครื่อง (รวมล็อกอิน)</b>
      <p class="muted">สำหรับย้ายไปเครื่องใหม่แล้ว<b>เลิกใช้เครื่องนี้</b> — แนบล็อกอินทุกบัญชี Claude, token บอท Discord/Telegram และ YouTube ไปด้วย เข้ารหัสด้วยรหัสผ่านที่คุณตั้ง ไปถึงแล้วใช้ได้เลยไม่ต้องล็อกอินใหม่</p>
      <div class="rmRow"><button id="dataMigrate" class="danger">📦 Export สำหรับย้ายเครื่อง</button></div>
      <p class="muted dnote">⚠️ ใครได้ไฟล์ + รหัสผ่านไป = ใช้บัญชีคุณได้ เก็บไฟล์ให้ดีและลบทิ้งหลังย้ายเสร็จ · อย่าใช้สองเครื่องพร้อมกัน (ล็อกอินจะหลุดสลับกันตอนต่ออายุ)</p>
    </div>`;

  // ---------- กล่องรหัสผ่าน (ไม่ใช้ prompt เพื่อไม่ให้ตัวอักษรโชว์) ----------
  function askPassword({ title, confirm2, note, checkbox }) {
    return new Promise((resolve) => {
      const dlg = document.createElement('dialog');
      dlg.className = 'pwdlg';
      dlg.innerHTML = `<form method="dialog"><b>${esc(title)}</b>
        ${note ? `<p class="muted">${note}</p>` : ''}
        <input type="password" id="pw1" placeholder="รหัสผ่าน (อย่างน้อย 8 ตัว)" autocomplete="new-password" minlength="8" required>
        ${confirm2 ? '<input type="password" id="pw2" placeholder="พิมพ์รหัสผ่านอีกครั้ง" autocomplete="new-password" required>' : ''}
        ${checkbox ? `<label class="pwcb"><input type="checkbox" id="pwcb"> ${checkbox}</label>` : ''}
        <p class="pwerr"></p>
        <div class="rmRow"><span style="flex:1"></span><button value="cancel" formnovalidate>ยกเลิก</button><button value="ok" class="primary">ตกลง</button></div></form>`;
      document.body.appendChild(dlg);
      const err = dlg.querySelector('.pwerr');
      dlg.querySelector('form').onsubmit = (e) => {
        if (e.submitter && e.submitter.value === 'cancel') return;
        const a = dlg.querySelector('#pw1').value, b = confirm2 ? dlg.querySelector('#pw2').value : a;
        if (a.length < 8) { e.preventDefault(); err.textContent = 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'; return; }
        if (a !== b) { e.preventDefault(); err.textContent = 'รหัสผ่านสองช่องไม่ตรงกัน'; return; }
        dlg.dataset.pw = a; dlg.dataset.cb = checkbox && dlg.querySelector('#pwcb').checked ? '1' : '';
      };
      dlg.onclose = () => { const pw = dlg.returnValue === 'ok' ? dlg.dataset.pw : null; const cb = dlg.dataset.cb === '1'; dlg.remove(); resolve(pw ? { pw, cb } : null); };
      dlg.showModal();
      dlg.querySelector('#pw1').focus();
    });
  }
  function download(data, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');

  $('#dataExport').onclick = async () => {
    try {
      const data = await api('/api/data/export');
      const name = `office-agent-backup-${stamp()}.json`;
      download(data, name);
      toast(`ส่งออกแล้ว ${Object.keys(data.files).length} ไฟล์ข้อมูล → ${name} 💾`);
    } catch (e) { toast('ส่งออกไม่ได้: ' + e.message); }
  };

  $('#dataMigrate').onclick = async () => {
    const r = await askPassword({ title: '📦 ตั้งรหัสผ่านสำหรับไฟล์ย้ายเครื่อง', confirm2: true, note: 'ต้องใช้รหัสนี้ตอน Import ที่เครื่องใหม่ — ถ้าลืม เปิดไฟล์ไม่ได้ (ข้อมูลออฟฟิศยังนำเข้าได้ แต่ล็อกอินต้องทำใหม่)' });
    if (!r) return;
    try {
      const data = await api('/api/data/export-full', { body: { password: r.pw } });
      const name = `office-agent-MIGRATE-${stamp()}.json`;
      download(data, name);
      const s = data.secretsInfo;
      toast(`ส่งออกสำหรับย้ายเครื่องแล้ว 📦 ล็อกอิน ${s.accounts.length} บัญชี${s.notify ? ' + บอท' : ''}${s.youtube ? ' + YouTube' : ''} → ${name}`);
    } catch (e) { toast('ส่งออกไม่ได้: ' + e.message); }
  };

  $('#dataImport').onclick = () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      let data;
      try { data = JSON.parse(await f.text()); } catch { return toast('ไฟล์นี้ไม่ใช่ JSON'); }
      if (!data || data.app !== 'office-agent' || !data.files) return toast('ไม่ใช่ไฟล์สำรองของ Office Agent');
      const fl = data.files, accs = fl['accounts.json'] && fl['accounts.json'].list ? fl['accounts.json'].list.map((a) => a.name) : [];
      const tasks = Array.isArray(fl['tasks.json']) ? fl['tasks.json'].length : 0;
      const mig = data.kind === 'migration' && data.secrets, si = data.secretsInfo || {};
      const msg = `นำเข้าข้อมูลจาก ${f.name}\n(ส่งออกเมื่อ ${data.exportedAt ? new Date(data.exportedAt).toLocaleString('th-TH') : '-'} · เวอร์ชัน ${data.version || '-'})\n\n`
        + `• บัญชี: ${accs.length ? accs.join(', ') : '-'}\n• ประวัติงาน: ${tasks} งาน (รวมกับของเดิม ไม่ลบ)\n• ไฟล์ทั้งหมด: ${Object.keys(fl).join(', ')}\n`
        + (mig ? `• 🔐 ล็อกอินที่แนบมา: ${(si.accounts || []).join(', ') || '-'}${si.notify ? ' · token บอท' : ''}${si.youtube ? ' · YouTube' : ''}\n` : '')
        + `\nตั้งค่าอื่นๆ จะถูกแทนที่ด้วยของในไฟล์ (สำรองของเดิมไว้ให้แล้ว) — นำเข้าเลยไหม?`;
      if (!confirm(msg)) return;
      const body = { ...data };
      if (mig) {
        const r = await askPassword({ title: '🔐 ใส่รหัสผ่านของไฟล์ย้ายเครื่อง', note: 'รหัสที่ตั้งไว้ตอน Export ที่เครื่องเก่า', checkbox: 'แทนที่ "บัญชีหลัก" ของเครื่องนี้ด้วยบัญชีจากเครื่องเก่า (ถ้าเครื่องนี้ล็อกอินบัญชีหลักไว้แล้ว)' });
        if (!r) return;
        body.password = r.pw; body.replaceDefault = r.cb;
      }
      try {
        const res = await fetch('/api/data/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || res.statusText);
        const m = j.migrated;
        const extra = m ? ` · ล็อกอินแล้ว: ${m.restored.join(', ') || '-'}${m.skipped.length ? ` · ข้าม: ${m.skipped.join(', ')}` : ''}${m.notify ? ' · บอท ✓' : ''}${m.youtube ? ' · YouTube ✓' : ''}` : '';
        if (j.restarting) { toast(`นำเข้าแล้ว ${j.files.length} ไฟล์${extra} — กำลังเปิดออฟฟิศใหม่… 🔄`); setTimeout(() => location.reload(), 5000); }
        else toast(`นำเข้าแล้ว ${j.files.length} ไฟล์${extra} — ปิดแล้วเปิดออฟฟิศใหม่เพื่อโหลดข้อมูล`);
      } catch (e) { toast('นำเข้าไม่ได้: ' + e.message); }
    };
    inp.click();
  };
})();
