// ===== 🔔 ตั้งค่าแจ้งเตือน + สั่งงานผ่าน Discord / Telegram (หน้าตั้งค่า) =====
// token พิมพ์ในช่องนี้แล้วส่งตรงไปเซิร์ฟเวอร์ในเครื่อง · เซิร์ฟเวอร์ไม่ส่ง token กลับมาหน้าเว็บ
// ใช้ของจาก app.js: $, api, esc, toast, copyText
(function () {
  let N = null;
  const MODE = { read: '👀 อ่านอย่างเดียว', plan: '📋 วางแผนก่อน (แนะนำ)', edit: '✏️ แก้ไฟล์ได้', full: '🔓 สิทธิ์เต็ม' };
  const GUIDE = {
    discord: `<ol>
      <li>เปิด <a href="https://discord.com/developers/applications" data-ext>discord.com/developers/applications</a> → <b>New Application</b> ตั้งชื่อเช่น Office Agent</li>
      <li>เมนู <b>Bot</b> → <b>Reset Token</b> → คัดลอก แล้ววางในช่องด้านบน กด บันทึก</li>
      <li>หน้า Bot เดิม เลื่อนลงไป <b>Privileged Gateway Intents</b> → เปิด <b>Message Content Intent</b> → Save</li>
      <li>กดลิงก์ <b>➕ เชิญบอทเข้าเซิร์ฟเวอร์</b> ที่จะขึ้นมา → เลือกเซิร์ฟเวอร์ของคุณ</li>
      <li>กด <b>🔗 จับคู่บัญชี</b> แล้วพิมพ์รหัสในห้องที่มีบอท (หรือ DM บอท)</li></ol>`,
    telegram: `<ol>
      <li>ใน Telegram คุยกับ <a href="https://t.me/BotFather" data-ext>@BotFather</a> → พิมพ์ <code>/newbot</code> → ตั้งชื่อ → จะได้ token</li>
      <li>วาง token ในช่องด้านบน กด บันทึก</li>
      <li>กด <b>🔗 จับคู่บัญชี</b> → กด <b>เปิด Telegram</b> → กด <b>Start</b> ในแชทกับบอท</li></ol>`,
  };
  function card(s) {
    const c = N[s], name = s === 'discord' ? 'Discord' : 'Telegram', icon = s === 'discord' ? '🟣' : '🔵';
    const dot = !c.hasToken ? '⚪ ยังไม่ได้ตั้งค่า' : c.state === 'on' ? `🟢 ออนไลน์${c.botName ? ' · @' + esc(c.botName) : ''}` : c.state === 'error' ? `🔴 ${esc(c.error || 'มีปัญหา')}` : c.state === 'standby' ? `⏸ ${esc(c.error)}` : '🟡 กำลังเชื่อมต่อ…';
    const invite = s === 'discord' && c.botId ? `<a href="https://discord.com/oauth2/authorize?client_id=${esc(c.botId)}&scope=bot&permissions=101376" data-ext class="btnlink" title="ดูช่อง · ส่งข้อความ · แนบไฟล์ · อ่านข้อความเก่า (กดซ้ำได้ เพื่ออัปเดตสิทธิ์บอทที่อยู่ในเซิร์ฟเวอร์แล้ว)">➕ เชิญบอท / อัปเดตสิทธิ์</a>` : '';
    const pair = c.pairing
      ? `<div class="paircode">รหัสจับคู่: <b>${esc(c.pairing.code)}</b> (หมดอายุใน 10 นาที)<br>${s === 'telegram' && c.botName ? `<a href="https://t.me/${esc(c.botName)}?start=${esc(c.pairing.code)}" data-ext class="btnlink">📲 เปิด Telegram แล้วกด Start</a>` : `พิมพ์ <code>pair ${esc(c.pairing.code)}</code> ในห้อง Discord ที่มีบอท หรือ DM บอท`}</div>` : '';
    return `<div class="ncard" data-svc="${s}">
      <div class="nh"><b>${icon} ${name}</b><span class="nst">${dot}</span></div>
      <div class="nrow"><input type="password" autocomplete="off" spellcheck="false" placeholder="${c.hasToken ? '•••••••• บันทึกไว้แล้ว (วางใหม่เพื่อเปลี่ยน)' : 'วาง Bot Token ที่นี่'}" data-tok><button data-n="save">💾 บันทึก</button></div>
      ${c.hasToken ? `<div class="nrow">${c.paired ? `<span class="ok">✅ จับคู่กับ <b>${esc(c.userName || 'บัญชีของคุณ')}</b> แล้ว</span><button data-n="test">📨 ส่งข้อความทดสอบ</button><button data-n="unpair">เลิกจับคู่</button>` : `<button data-n="pair" class="primary">🔗 จับคู่บัญชี</button>`}${invite}</div>${pair}
        <div class="nrow small"><label><input type="checkbox" data-n="enabled" ${c.enabled ? 'checked' : ''}> เปิดใช้</label><button data-n="forget" class="danger">ลบ token</button></div>` : ''}
      ${c.hasToken && c.state === 'on' ? `<div class="nlast">${c.last ? `📨 ได้รับข้อความล่าสุดจาก <b>${esc(c.last.from)}</b> เมื่อ ${new Date(c.last.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}${c.last.known ? '' : ' (ยังไม่ได้จับคู่)'}` : '📭 บอทยังไม่ได้รับข้อความเลย — ถ้าพิมพ์แล้วเงียบ เช็คว่าบอทอยู่ในห้องนั้นและมีสิทธิ์ดูห้อง'}</div>` : ''}
      <details ${c.hasToken ? '' : 'open'}><summary>วิธีตั้งค่า ${name}</summary>${GUIDE[s]}</details>
    </div>`;
  }
  function paint() {
    const box = $('#setNotify'); if (!box || !N) return;
    // กำลังพิมพ์/วาง token อยู่ → อย่าวาดทับ (ค่าในช่องจะหาย)
    if ([...box.querySelectorAll('[data-tok]')].some((i) => i.value || document.activeElement === i)) return;
    const ev = N.events;
    box.innerHTML = `<h4>🔔 แจ้งเตือน & สั่งงานผ่าน Discord / Telegram</h4>
      <p class="muted">งานเสร็จ/แผนรออนุมัติจะส่งไปที่แชท · <b>ตอบกลับ</b> ข้อความนั้นเพื่อสั่งต่อ · พิมพ์ <code>ชื่อห้อง: งาน</code> เพื่อสั่งงานใหม่ · <code>สถานะ</code> ดูคิว — รับคำสั่งเฉพาะบัญชีที่จับคู่เท่านั้น</p>
      <div class="ncards">${card('discord')}${card('telegram')}</div>
      <div class="nopts">
        <div><b>แจ้งเมื่อ</b> <label><input type="checkbox" data-ev="done" ${ev.done ? 'checked' : ''}> ✅ งานเสร็จ</label> <label><input type="checkbox" data-ev="error" ${ev.error ? 'checked' : ''}> ⚠️ ไม่สำเร็จ</label> <label><input type="checkbox" data-ev="plan" ${ev.plan ? 'checked' : ''}> 📋 แผนรออนุมัติ</label> <label title="งานที่น้องจะส่งต่อให้แผนกอื่น แต่ต้องให้คุณอนุมัติก่อน — ตอบกลับเพื่ออนุมัติได้"><input type="checkbox" data-ev="handoff" ${ev.handoff !== false ? 'checked' : ''}> 🔗 งานส่งต่อรออนุมัติ</label> <label><input type="checkbox" data-ev="level" ${ev.level ? 'checked' : ''}> 🎉 เลเวลอัป</label> <label title="แชท Claude Code ที่คุณคุยอยู่ (เช่นในแอป Claude) ตอบเสร็จแล้วรอคุณ"><input type="checkbox" data-ev="chat" ${ev.chat ? 'checked' : ''}> 💬 แชท Claude ตอบเสร็จ</label></div>
        <div><label title="รูป/วิดีโอที่คำตอบพูดถึง (เฉพาะไฟล์ในโฟลเดอร์ของงานนั้น สูงสุด 4 ไฟล์) แนบไปกับแจ้งเตือน"><input type="checkbox" data-n="media" ${N.media ? 'checked' : ''}> 🖼️ แนบรูป/วิดีโอในแจ้งเตือน</label> <small class="muted">เฉพาะไฟล์ในโฟลเดอร์ของงานนั้น · Discord รวม ≤ 9.5 MB · Telegram รูป ≤ 10 MB วิดีโอ ≤ 50 MB</small></div>
        <div><b>งานใหม่ที่สั่งจากแชท</b> <select data-n="remoteMode">${['read', 'plan', 'edit'].concat(N.remoteFull ? ['full'] : []).map((m) => `<option value="${m}" ${N.remoteMode === m ? 'selected' : ''}>${MODE[m]}</option>`).join('')}</select>
          <label title="อนุญาตให้งานจากแชทใช้สิทธิ์เต็ม (รันคำสั่ง/ติดตั้งได้) — ถ้าบัญชีแชทหลุด คนอื่นสั่งเครื่องคุณได้"><input type="checkbox" data-n="remoteFull" ${N.remoteFull ? 'checked' : ''}> อนุญาต 🔓 สิทธิ์เต็มจากแชท</label></div>
        <small class="muted">token เก็บในเครื่องที่ ${esc(N.secretFile)} (นอกโฟลเดอร์โปรเจกต์และ OneDrive)</small>
      </div>`;
  }
  async function load() { try { N = await api('/api/notify'); paint(); } catch (e) {} }
  const post = async (body, msg) => { try { N = await api('/api/notify', { body }); paint(); if (msg) toast(msg); } catch (e) { toast('ไม่สำเร็จ: ' + e.message); } };
  document.addEventListener('click', async (e) => {
    const box = $('#setNotify'); if (!box || !box.contains(e.target)) return;
    const ext = e.target.closest('[data-ext]'); if (ext) { e.preventDefault(); window.open(ext.href, '_blank', 'noopener'); return; }
    const b = e.target.closest('button[data-n]'); if (!b) return;
    const s = b.closest('[data-svc]') && b.closest('[data-svc]').dataset.svc, act = b.dataset.n;
    if (act === 'save') {
      const inp = b.parentElement.querySelector('[data-tok]'), v = inp.value.trim();
      if (!v) return toast('วาง token ก่อน');
      inp.value = '';
      return post({ [s + 'Token']: v }, 'บันทึก token แล้ว กำลังเชื่อมต่อ…');
    }
    if (act === 'pair') { try { await api('/api/notify/pair', { body: { service: s } }); await load(); } catch (err) { toast(err.message); } return; }
    if (act === 'test') { try { await api('/api/notify/test', { body: { service: s } }); toast('ส่งข้อความทดสอบแล้ว 📨'); } catch (err) { toast('ส่งไม่ได้: ' + err.message); } return; }
    if (act === 'unpair') { if (confirm('เลิกจับคู่บัญชีนี้? แจ้งเตือนจะหยุดส่ง และสั่งงานจากแชทไม่ได้จนกว่าจะจับคู่ใหม่')) post({ unpair: s }, 'เลิกจับคู่แล้ว'); return; }
    if (act === 'forget') { if (confirm('ลบ token และการจับคู่ของ ' + s + '?')) post({ forget: s }, 'ลบแล้ว'); }
  });
  document.addEventListener('change', (e) => {
    const box = $('#setNotify'); if (!box || !box.contains(e.target)) return;
    const t = e.target;
    if (t.dataset.ev) return post({ events: { [t.dataset.ev]: t.checked } });
    if (t.dataset.n === 'enabled') return post({ [t.closest('[data-svc]').dataset.svc]: { enabled: t.checked } });
    if (t.dataset.n === 'media') return post({ media: t.checked }, t.checked ? 'แนบรูปในแจ้งเตือนแล้ว' : 'ปิดแนบรูปแล้ว');
    if (t.dataset.n === 'remoteMode') return post({ remoteMode: t.value }, 'ตั้งโหมดงานจากแชทแล้ว');
    if (t.dataset.n === 'remoteFull') {
      if (t.checked && !confirm('อนุญาตให้งานที่สั่งจากแชทใช้ 🔓 สิทธิ์เต็ม (รันคำสั่ง ติดตั้งโปรแกรม แก้ไฟล์ได้ทุกอย่าง)?\n\nถ้ามีคนเข้าบัญชี Discord/Telegram ของคุณได้ เขาจะสั่งเครื่องนี้ได้')) { t.checked = false; return; }
      return post({ remoteFull: t.checked });
    }
  });
  window.onNotifyEvent = (ev) => { N = ev.notify; paint(); };
  window.NotifyUI = { load, paint };
  // วาดเมื่อเปิดหน้าตั้งค่า
  const st = $('#btnSettings'); if (st) st.addEventListener('click', () => setTimeout(load, 50));
})();
