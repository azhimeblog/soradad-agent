// ===== สำรอง / ย้ายข้อมูลออฟฟิศ (ตั้งค่า > 💾) — Export เป็นไฟล์ .json แล้ว Import ที่อีกตัว/อีกเครื่อง =====
// ใช้ของจาก app.js: $, api, esc, toast
(function () {
  const box = $('#dataBox'); if (!box) return;
  box.innerHTML = `<h4>💾 สำรอง / ย้ายข้อมูล</h4>
    <p class="muted">ส่งออกรายชื่อบัญชี ประวัติงาน ทีม ตัวละคร ชื่อออฟฟิศ ตั้งเวลา ฯลฯ เป็นไฟล์เดียว แล้วนำเข้าที่ตัวที่ติดตั้ง หรืออีกเครื่องได้</p>
    <div class="rmRow"><button id="dataExport" class="primary">⬇️ Export ข้อมูล</button><button id="dataImport">⬆️ Import จากไฟล์</button></div>
    <p class="muted dnote">🔒 ไม่รวมข้อมูลล็อกอิน Claude, token บอท Discord/Telegram และ token YouTube — ไปเครื่องใหม่ต้องล็อกอินบัญชีใหม่ (กด 🔑 ในเมนู 👤) · ก่อน Import ระบบสำรองข้อมูลเดิมให้เสมอ</p>`;

  $('#dataExport').onclick = async () => {
    try {
      const data = await api('/api/data/export');
      const n = Object.keys(data.files).length;
      const name = `office-agent-backup-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.json`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
      a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      toast(`ส่งออกแล้ว ${n} ไฟล์ข้อมูล → ${name} 💾`);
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
      const msg = `นำเข้าข้อมูลจาก ${f.name}\n(ส่งออกเมื่อ ${data.exportedAt ? new Date(data.exportedAt).toLocaleString('th-TH') : '-'} · เวอร์ชัน ${data.version || '-'})\n\n`
        + `• บัญชี: ${accs.length ? accs.join(', ') : '-'}\n• ประวัติงาน: ${tasks} งาน (รวมกับของเดิม ไม่ลบ)\n• ไฟล์ทั้งหมด: ${Object.keys(fl).join(', ')}\n\n`
        + `ตั้งค่าอื่นๆ จะถูกแทนที่ด้วยของในไฟล์ (สำรองของเดิมไว้ให้แล้ว) — นำเข้าเลยไหม?`;
      if (!confirm(msg)) return;
      try {
        const r = await fetch('/api/data/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || r.statusText);
        if (j.restarting) { toast(`นำเข้าแล้ว ${j.files.length} ไฟล์ กำลังเปิดออฟฟิศใหม่… 🔄`); setTimeout(() => location.reload(), 5000); }
        else toast(`นำเข้าแล้ว ${j.files.length} ไฟล์ — ปิดแล้วเปิดออฟฟิศใหม่เพื่อโหลดข้อมูล`);
      } catch (e) { toast('นำเข้าไม่ได้: ' + e.message); }
    };
    inp.click();
  };
})();
