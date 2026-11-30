// ===== 🔔 แจ้งเตือน + สั่งงานผ่าน Discord / Telegram =====
// - แจ้งเตือน: งานเสร็จ · งานไม่สำเร็จ · แผนรออนุมัติ · เลเวลอัป
// - ตอบกลับ (reply) ข้อความแจ้งเตือน = สั่งต่อจากงานนั้น · แผน: "อนุมัติ" / "ไม่เอา" / ข้อความ = ขอแก้แผน
// - ข้อความใหม่ "ชื่อห้อง: งาน" = สั่งงานใหม่ · "สถานะ" · "ช่วย"
// - ปลอดภัย: รับคำสั่งเฉพาะบัญชีที่จับคู่ด้วยรหัส (pair) ในห้อง/แชทที่จับคู่เท่านั้น
// - token เก็บที่ %LOCALAPPDATA%\OfficeAgent\notify.json (นอก repo / นอก OneDrive) · ไม่ส่งกลับไปหน้าเว็บ
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = function createNotify(D) {
  // D: { DATA_DIR, tasks(), startTask, planAction, update, publicTask, rooms(), roomInfo(id), queueInfo(), engineName(id), broadcast, log }
  const SECRET_DIR = process.env.OFFICE_SECRETS || path.join(process.env.LOCALAPPDATA || path.join(require('os').homedir(), 'AppData', 'Local'), 'OfficeAgent');
  const CFG_FILE = path.join(SECRET_DIR, 'notify.json');
  const MAP_FILE = path.join(D.DATA_DIR, 'notify-map.json');
  const DISCORD_API = process.env.DISCORD_API || 'https://discord.com/api/v10';
  const TELEGRAM_API = process.env.TELEGRAM_API || 'https://api.telegram.org';
  const DEF = {
    discord: { token: '', enabled: true, chatId: '', userIds: [], userName: '', botName: '', botId: '' },
    telegram: { token: '', enabled: true, chatId: '', userIds: [], userName: '', botName: '' },
    events: { done: true, error: true, plan: true, level: true, chat: true, handoff: true },
    remoteMode: 'plan', remoteFull: false, media: true,
  };
  let cfg = JSON.parse(JSON.stringify(DEF));
  try { const j = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')); cfg = { ...cfg, ...j, discord: { ...cfg.discord, ...(j.discord || {}) }, telegram: { ...cfg.telegram, ...(j.telegram || {}) }, events: { ...cfg.events, ...(j.events || {}) } }; } catch {}
  const save = () => { fs.mkdirSync(SECRET_DIR, { recursive: true }); fs.writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 1)); };
  let msgMap = {}; // "discord:<id>" | "telegram:<id>" -> taskId
  try { msgMap = JSON.parse(fs.readFileSync(MAP_FILE, 'utf8')); } catch {}
  const saveMap = () => { const k = Object.keys(msgMap); if (k.length > 600) for (const x of k.slice(0, k.length - 500)) delete msgMap[x]; fs.writeFile(MAP_FILE, JSON.stringify(msgMap), () => {}); };
  const pairing = {}; // service -> { code, until }
  const status = { discord: { state: 'off', error: '' }, telegram: { state: 'off', error: '' } };
  const log = (...a) => { try { D.log && D.log('[notify]', ...a); } catch {} };
  const changed = () => D.broadcast({ type: 'notify', notify: publicCfg() });

  function publicCfg() {
    const pub = (s) => ({ enabled: cfg[s].enabled, hasToken: !!cfg[s].token, paired: !!(cfg[s].chatId && cfg[s].userIds.length), userName: cfg[s].userName, botName: cfg[s].botName, botId: cfg[s].botId || '', state: status[s].state, error: status[s].error, last: status[s].last || null, pairing: pairing[s] && pairing[s].until > Date.now() ? { code: pairing[s].code, until: pairing[s].until } : null });
    return { discord: pub('discord'), telegram: pub('telegram'), events: cfg.events, remoteMode: cfg.remoteMode, remoteFull: !!cfg.remoteFull, media: cfg.media !== false, secretFile: CFG_FILE };
  }

  // ---------- ส่งข้อความ ----------
  const clip = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  async function http(url, opt = {}) {
    const r = await fetch(url, { ...opt, signal: opt.signal || AbortSignal.timeout(opt.timeout || 20000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false) throw new Error(j.description || j.message || `HTTP ${r.status}`);
    return j;
  }
  const dHeaders = () => ({ Authorization: `Bot ${cfg.discord.token}`, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (office-agent, 1.3)' });
  async function sendDiscord(text, replyTo, chatId, buttons) {
    const ch = chatId || cfg.discord.chatId; if (!cfg.discord.token || !ch) return null;
    const body = { content: clip(text, 1950), allowed_mentions: { parse: [] } };
    if (buttons) body.components = dcComponents(buttons);
    if (replyTo) body.message_reference = { message_id: replyTo, fail_if_not_exists: false };
    const j = await http(`${DISCORD_API}/channels/${ch}/messages`, { method: 'POST', headers: dHeaders(), body: JSON.stringify(body) });
    return j.id;
  }
  async function sendTelegram(text, replyTo, chatId, buttons) {
    const ch = chatId || cfg.telegram.chatId; if (!cfg.telegram.token || !ch) return null;
    const body = { chat_id: ch, text: clip(text, 4000), disable_web_page_preview: true };
    if (buttons) body.reply_markup = tgMarkup(buttons);
    if (replyTo) body.reply_parameters = { message_id: Number(replyTo), allow_sending_without_reply: true };
    const j = await http(`${TELEGRAM_API}/bot${cfg.telegram.token}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return j.result && String(j.result.message_id);
  }
  const SEND = { discord: sendDiscord, telegram: sendTelegram };

  // ---------- แนบรูป/วิดีโอ ----------
  const MB = 1024 * 1024, mb = (n) => (n / MB).toFixed(1) + ' MB';
  const fileBlob = (f) => new Blob([fs.readFileSync(f.abs)]);
  const tooBigNote = (list) => (list.length ? '\n📎 ไฟล์ใหญ่เกินส่ง: ' + list.map((f) => `${f.name} (${mb(f.size)})`).join(', ') : '');
  // Discord: แนบในข้อความเดียวกัน (รวมไม่เกิน ~9.5 MB ตามลิมิตบอท) — ตอบกลับข้อความนี้ได้เหมือนเดิม
  async function sendDiscordMedia(text, media) {
    let sum = 0; const pick = [], big = [];
    for (const f of media) { if (sum + f.size <= 9.5 * MB) { pick.push(f); sum += f.size; } else big.push(f); }
    if (!pick.length) return [await sendDiscord(text + tooBigNote(big))];
    const fd = new FormData();
    fd.append('payload_json', JSON.stringify({ content: clip(text + tooBigNote(big), 1950), allowed_mentions: { parse: [] }, attachments: pick.map((f, i) => ({ id: i, filename: f.name })) }));
    pick.forEach((f, i) => fd.append(`files[${i}]`, fileBlob(f), f.name));
    try {
      const j = await http(`${DISCORD_API}/channels/${cfg.discord.chatId}/messages`, { method: 'POST', headers: { Authorization: `Bot ${cfg.discord.token}`, 'User-Agent': dHeaders()['User-Agent'] }, body: fd, timeout: 120000 });
      return [j.id];
    } catch (e) { log('discord', 'แนบไฟล์ไม่ได้:', e.message); return [await sendDiscord(text + `\n📎 แนบรูปไม่สำเร็จ (${e.message})`)]; }
  }
  // Telegram: ข้อความก่อน แล้วส่งรูป/วิดีโอตอบใต้ข้อความนั้น (รูป ≤ 10 MB · วิดีโอ ≤ 50 MB)
  async function sendTelegramMedia(text, media) {
    const ok = media.filter((f) => f.size <= (f.video ? 50 : 10) * MB), big = media.filter((f) => !ok.includes(f));
    const id = await sendTelegram(text + tooBigNote(big)); const ids = [id];
    if (!ok.length) return ids;
    const api = (m) => `${TELEGRAM_API}/bot${cfg.telegram.token}/${m}`;
    const reply = JSON.stringify({ message_id: Number(id), allow_sending_without_reply: true });
    const one = async (f, asDoc) => {
      const fd = new FormData(); const kind = asDoc ? 'document' : f.video ? 'video' : 'photo';
      fd.append('chat_id', cfg.telegram.chatId); fd.append('reply_parameters', reply); fd.append(kind, fileBlob(f), f.name);
      const j = await http(api(asDoc ? 'sendDocument' : f.video ? 'sendVideo' : 'sendPhoto'), { method: 'POST', body: fd, timeout: 120000 });
      return j.result && String(j.result.message_id);
    };
    try {
      if (ok.length === 1) { try { ids.push(await one(ok[0])); } catch { ids.push(await one(ok[0], true)); } return ids; }
      const fd = new FormData();
      fd.append('chat_id', cfg.telegram.chatId); fd.append('reply_parameters', reply);
      fd.append('media', JSON.stringify(ok.map((f, i) => ({ type: f.video ? 'video' : 'photo', media: `attach://f${i}` }))));
      ok.forEach((f, i) => fd.append(`f${i}`, fileBlob(f), f.name));
      try { const j = await http(api('sendMediaGroup'), { method: 'POST', body: fd, timeout: 180000 }); for (const m of j.result || []) ids.push(String(m.message_id)); }
      catch { for (const f of ok) { try { ids.push(await one(f, true)); } catch (e) { log('telegram', 'แนบไฟล์ไม่ได้:', f.name, e.message); } } } // รูปทรงแปลก/ใหญ่ → ส่งเป็นไฟล์แทน
    } catch (e) { log('telegram', 'แนบไฟล์ไม่ได้:', e.message); }
    return ids;
  }
  const SEND_MEDIA = { discord: sendDiscordMedia, telegram: sendTelegramMedia };
  async function broadcastMsg(text, taskId, media) {
    const files = cfg.media !== false && Array.isArray(media) ? media.slice(0, 4) : [];
    for (const s of ['discord', 'telegram']) {
      const c = cfg[s]; if (!c.enabled || !c.token || !c.chatId) continue;
      try {
        const ids = files.length ? await SEND_MEDIA[s](text, files) : [await SEND[s](text)];
        if (taskId) { for (const id of ids) if (id) msgMap[`${s}:${id}`] = taskId; saveMap(); } // ตอบกลับที่รูปก็สั่งต่อได้
        if (/^ส่งข้อความไม่ได้/.test(status[s].error || '')) { status[s].error = ''; changed(); } // ส่งได้แล้ว → ล้าง error เก่า
      } catch (e) { status[s].error = 'ส่งข้อความไม่ได้: ' + e.message + (s === 'discord' && /Missing Permissions|Missing Access/i.test(e.message) ? ' — บอทไม่มีสิทธิ์โพสต์ในห้องนี้: กด "➕ เชิญบอท / อัปเดตสิทธิ์" แล้วเลือกเซิร์ฟเวอร์เดิม หรือเช็คสิทธิ์ห้อง (ดูช่อง · ส่งข้อความ · แนบไฟล์ · อ่านข้อความเก่า)' : ''); log(s, e.message); changed(); }
    }
  }
  const mediaFor = (text, cwd, extra) => { try { return cfg.media !== false && D.mediaOf ? D.mediaOf(text, cwd, extra) : []; } catch { return []; } };

  // ---------- เหตุการณ์จากออฟฟิศ ----------
  function taskText(t) {
    const r = D.roomInfo(t.room), eng = D.engineName(t.engine || 'claude') + (t.model ? ' · ' + t.model : '');
    // หัวข้อ = งานต้นเรื่องของเธรด (ไม่ใช่ข้อความภายในอย่าง "แผนได้รับอนุมัติแล้ว…")
    const root = (t.parent && D.tasks().find((x) => x.id === t.parent)) || t;
    const sub = t === root ? '' : /^แผนได้รับอนุมัติแล้ว/.test(t.prompt) ? '\n✅ ทำตามแผนที่อนุมัติ' : `\n💬 ต่อ: ${clip(t.prompt.split('\n\n[')[0], 120)}`;
    t = Object.assign(Object.create(t), { prompt: root.prompt.split('\n\n[')[0] + sub });
    const head = `${r.team ? '[' + r.team + '] ' : ''}${r.agent} · ${r.name}`;
    const dur = t.endedAt && t.startedAt ? ` · ${Math.max(1, Math.round((t.endedAt - t.startedAt) / 60000))} นาที` : '';
    if (t.mode === 'plan' && t.status === 'done') {
      return `📋 ${head} — แผนพร้อมแล้ว รออนุมัติ\n📝 ${clip(t.prompt.split('\n\n[')[0], 160)}\n🤖 ${eng}\n\n${clip(t.result, 1400)}\n\n↩️ ตอบกลับข้อความนี้: "อนุมัติ" = ลงมือ · "ไม่เอา" = ยกเลิก · หรือพิมพ์สิ่งที่อยากให้ปรับ`;
    }
    if (t.status === 'done') return `✅ ${head} — เสร็จแล้ว${dur}\n📝 ${clip(t.prompt.split('\n\n[')[0], 160)}\n🤖 ${eng}\n\n${clip(t.result || '(ไม่มีข้อความสรุป)', 1400)}\n\n↩️ ตอบกลับข้อความนี้เพื่อสั่งต่อจากงานนี้`;
    const why = t.authFail ? '🔑 ล็อกอินหมดอายุ' : t.limitHit ? '⛔ ติดลิมิต' : '⚠️ ไม่สำเร็จ';
    return `${why} — ${head}\n📝 ${clip(t.prompt.split('\n\n[')[0], 160)}\n🤖 ${eng}\n\n${clip(t.error || t.result, 800)}${t.fallbackTo ? '\n\n↪️ ส่งต่อให้ AI ตัวอื่นทำแทนแล้ว' : ''}`;
  }
  function onTask(t) {
    if (t.status === 'error' && /ถูกหยุดโดยผู้ใช้/.test(t.error || '')) return;
    const ev = t.mode === 'plan' && t.status === 'done' ? 'plan' : t.status === 'done' ? 'done' : 'error';
    if (!cfg.events[ev]) return;
    broadcastMsg(taskText(t), t.id, ev === 'done' ? mediaFor(t.result, t.cwd, t.media) : []);
  }
  const chatSent = {}; // กันแจ้งแชทเดิมถี่เกิน
  function onChat(c) {
    if (!cfg.events.chat) return;
    if (chatSent[c.id] && Date.now() - chatSent[c.id] < 60e3) return;
    chatSent[c.id] = Date.now();
    const r = D.roomInfo(c.room);
    broadcastMsg(`💬 แชท Claude ตอบเสร็จแล้ว รอคุณอยู่
🗂️ ${clip(c.title || '(ไม่มีชื่อ)', 100)}
📁 ${r.name}

${clip(c.lastText || '', 1300)}

↩️ ตอบกลับข้อความนี้เพื่อสั่งต่อในแชทนี้ (น้องจำบริบทเดิม · แยกเป็นแชทใหม่ ไม่แก้แชทเดิมในแอป)`, 'chat:' + c.id, mediaFor(c.lastText, c.cwd));
  }
  // งานส่งต่อที่ต้องให้ผู้ใช้อนุมัติ (เสี่ยง / เกินลิมิต / ตั้งให้ถามทุกขั้น)
  function onHandoff(c, item) {
    if (cfg.events.handoff === false) return;
    const a = D.roomInfo(item.fromRoom), b = D.roomInfo(item.to);
    broadcastMsg(`🔗 งานส่งต่อรอคุณอนุมัติ
🎯 ${clip(c.title, 100)}
📄 ${a.agent} (${a.name}) → ${b.agent} (${b.name})
${item.reason ? '❓ ' + item.reason + '\n' : ''}
${clip(item.task, 1200)}

↩️ ตอบกลับข้อความนี้: "อนุมัติ" = ส่งต่อเลย · "ไม่เอา" = ไม่ส่งต่อ · หรือพิมพ์งานใหม่ทั้งข้อความเพื่อแก้ก่อนส่ง`, `handoff:${c.id}:${item.id}`);
  }
  function onLevel(room, level, title) {
    if (!cfg.events.level) return;
    const r = D.roomInfo(room);
    broadcastMsg(`🎉 ${r.agent} (${r.name}) เลเวลอัปเป็น Lv.${level}${title ? ' ' + title : ''}!`);
  }

  // ---------- คำสั่งจาก Discord / Telegram ----------
  const helpText = () => {
    const rs = D.rooms().filter((r) => !r.isRoot).map((r) => r.name).slice(0, 15);
    return `🏢 Office Agent — สั่งงานได้แบบนี้\n• ตอบกลับ (reply) ข้อความแจ้งเตือน = สั่งต่อจากงานนั้น\n• แผนที่รออนุมัติ: ตอบ "อนุมัติ" / "ไม่เอา" / หรือพิมพ์สิ่งที่อยากให้ปรับ\n• งานส่งต่อรออนุมัติ 🔗: ตอบ "อนุมัติ" / "ไม่เอา" / หรือพิมพ์งานใหม่เพื่อแก้ก่อนส่ง\n• งานใหม่: พิมพ์งานได้เลย แล้วกดเลือกหมวด → ห้องจากปุ่ม (หรือพิมพ์ "ชื่อห้อง: งาน" เช่น "${rs[0] || 'การตลาด'}: สรุปไฟล์ล่าสุด")\n• ส่งรูป/ไฟล์ให้น้องดู: แนบรูปตอนตอบกลับ หรือใส่คำบรรยาย "ชื่อห้อง: งาน" ใต้รูป\n• "สถานะ" = ดูงานที่กำลังทำ/รอคิว\n\nโหมดงานใหม่จากที่นี่: ${MODE_TH[cfg.remoteMode]}\nห้อง: ${rs.join(' · ') || '(ยังไม่มี)'}`;
  };
  const MODE_TH = { read: '👀 อ่านอย่างเดียว', plan: '📋 วางแผนก่อน', edit: '✏️ แก้ไฟล์ได้', full: '🔓 สิทธิ์เต็ม' };
  const capMode = (m) => (m === 'full' && !cfg.remoteFull ? 'edit' : ['read', 'plan', 'edit', 'full'].includes(m) ? m : 'read');
  function statusText() {
    const ts = D.tasks(), q = D.queueInfo();
    const run = ts.filter((t) => t.status === 'running'), wait = ts.filter((t) => t.status === 'queued'), plans = ts.filter((t) => t.mode === 'plan' && t.planState === 'awaiting');
    const line = (t) => `• ${D.roomInfo(t.room).name}: ${clip(t.prompt.split('\n\n[')[0], 60)}`;
    return `📊 สถานะออฟฟิศ\n⏳ กำลังทำ ${run.length}/${q.max}${run.length ? '\n' + run.map(line).join('\n') : ''}\n🕒 รอคิว ${wait.length}${wait.length ? '\n' + wait.slice(0, 8).map(line).join('\n') : ''}\n📋 แผนรออนุมัติ ${plans.length}${plans.length ? '\n' + plans.slice(0, 5).map(line).join('\n') : ''}`;
  }
  function threadLatest(t) {
    const root = t.parent || t.id, all = D.tasks().filter((x) => x.id === root || x.parent === root);
    return all.sort((a, b) => a.createdAt - b.createdAt).pop() || t;
  }
  function continueTask(t0, text) {
    const t = threadLatest(t0), root = t.parent || t.id;
    if (D.tasks().some((x) => (x.id === root || x.parent === root) && (x.status === 'running' || x.status === 'queued'))) throw new Error('งานนี้ยังทำอยู่ รอให้เสร็จก่อนแล้วค่อยสั่งต่อนะ');
    const mode = capMode(t.mode === 'plan' ? 'edit' : t.mode);
    if ((t.engine || 'claude') === 'claude' && t.sessionId) {
      const nt = D.startTask({ room: t.room, cwdOverride: t.cwd, resume: t.sessionId, noFork: true, parent: root, replyTitle: t.prompt.slice(0, 60), prompt: text.slice(0, 20000), mode, model: t.model });
      nt.sessionId = t.sessionId; return nt;
    }
    return D.startTask({ room: t.room, cwdOverride: t.cwd, mode, engine: t.engine, model: t.model, parent: root,
      prompt: `ต่อจากงานก่อนหน้า ("${t.prompt.split('\n\n[')[0].slice(0, 300)}") ซึ่งสรุปไว้ว่า:\n${(t.result || '').slice(0, 3000)}\n\nงานต่อไป: ${text.slice(0, 15000)}` });
  }
  async function handle(svc, m) {
    const c = cfg[svc], files = (m.files || []).slice(0, 5);
    const text = String(m.text || '').trim();
    status[svc].last = { from: m.userName || String(m.userId || ''), at: Date.now(), known: !!(c.userIds.includes(String(m.userId)) && String(m.chatId) === c.chatId) };
    log(svc, 'message from', status[svc].last.from, 'chat', m.chatId, text ? `(${text.length} chars)` : files.length ? '' : '(empty — Message Content Intent off?)', files.length ? `+ ${files.length} ไฟล์` : '');
    changed();
    if (!text && !files.length) return;
    const reply = (s) => { log(svc, 'ตอบ:', String(s).split('\n')[0].slice(0, 90)); return SEND[svc](s, m.msgId, m.chatId).catch((e) => log(svc, e.message)); };
    // จับคู่บัญชี
    const pm = text.match(/^\/?(?:pair|start)\s+(\d{6})$/i);
    if (pm) {
      const p = pairing[svc];
      if (p && p.code === pm[1] && p.until > Date.now()) {
        c.chatId = String(m.chatId); c.userIds = [String(m.userId)]; c.userName = m.userName || ''; save(); delete pairing[svc]; status[svc].error = '';
        reply(`✅ เชื่อมกับ Office Agent แล้ว — ข้อความแจ้งเตือนจะส่งมาที่นี่ และสั่งงานได้เฉพาะบัญชีนี้ (${m.userName || m.userId})\n\n` + helpText());
        changed();
      } else reply('❌ รหัสจับคู่ไม่ถูกหรือหมดอายุ — กด "จับคู่" ในแอปใหม่');
      return;
    }
    // คนอื่น / ห้องอื่น = เงียบ
    if (!c.chatId || String(m.chatId) !== c.chatId || !c.userIds.includes(String(m.userId))) return;
    // ไฟล์ที่ส่งมา → บันทึกลง .office-attachments ของงาน/แชท/ห้องนั้น แล้วต่อรายการท้ายข้อความ (แบบเดียวกับลากไฟล์ใส่ในแอป)
    const withFiles = async (target, body) => {
      if (!files.length) return body;
      const saved = await saveFiles(svc, target, files);
      if (saved.skipped.length) reply('📎 ข้ามไฟล์: ' + saved.skipped.join(', '));
      if (!saved.list.length) { if (!body) throw Object.assign(new Error('no files'), { quiet: true }); return body; } // ไม่มีอะไรให้ทำต่อ → ไม่เริ่มงานเปล่า
      return (body || 'ดูไฟล์แนบแล้วทำตามนี้') + '\n\n📎 ไฟล์แนบ (เปิดอ่านไฟล์เหล่านี้ประกอบงานด้วย):\n' + saved.list.map((x) => `- \`${x.rel}\` (${x.kind} · ${kb(x.size)})`).join('\n');
    };
    try {
      const tid = m.replyTo && msgMap[`${svc}:${m.replyTo}`];
      if (tid && String(tid).startsWith('handoff:')) {
        const [, cid, pid] = String(tid).split(':');
        if (/^(อนุมัติ|ok|โอเค|approve|ลุย|go|yes|ได้|ตกลง)\s*$/i.test(text)) { const r = D.chainAction(cid, 'approve', { pid }); return reply(`✅ อนุมัติแล้ว — ส่งงานต่อให้ ${D.roomInfo(r.to).agent} (${D.roomInfo(r.to).name}) แล้ว`); }
        if (/^(ไม่เอา|ยกเลิก|reject|no|cancel)\s*$/i.test(text)) { D.chainAction(cid, 'reject', { pid }); return reply('✕ ไม่ส่งต่องานนี้แล้ว'); }
        if (text.length < 4) return reply('พิมพ์ "อนุมัติ" / "ไม่เอา" หรือพิมพ์งานใหม่ทั้งข้อความเพื่อแก้ก่อนส่ง');
        const r = D.chainAction(cid, 'approve', { pid, task: text });
        return reply(`✏️ แก้ข้อความแล้วส่งต่อให้ ${D.roomInfo(r.to).agent} (${D.roomInfo(r.to).name}) แล้ว`);
      }
      if (tid && String(tid).startsWith('chat:')) {
        const cid = String(tid).slice(5);
        const nt = D.replyChat(cid, await withFiles('chat:' + cid, text), capMode(cfg.remoteMode === 'plan' ? 'edit' : cfg.remoteMode));
        mapTask(svc, m.msgId, nt.id);
        return reply(`🚀 ส่งข้อความต่อในแชทนั้นแล้ว (${MODE_TH[nt.mode]})${nt.status === 'queued' ? ' · รอคิว' : ''} — ตอบเสร็จจะแจ้งที่นี่`);
      }
      const t = tid && D.tasks().find((x) => x.id === tid);
      if (m.replyTo && tid && !t) return reply('หางานนั้นไม่เจอแล้ว (อาจถูกล้างไป) — สั่งใหม่แบบ "ชื่อห้อง: งาน" ได้เลย');
      if (t) {
        if (t.mode === 'plan' && t.planState === 'awaiting') {
          if (/^(อนุมัติ|ok|โอเค|approve|ลุย|go|yes|ได้|ตกลง)/i.test(text)) {
            const full = /สิทธิ์เต็ม|full/i.test(text) && cfg.remoteFull;
            const nt = D.planAction(t.id, { action: 'approve', mode: full ? 'full' : 'edit', note: await withFiles('task:' + t.id, text.replace(/^(อนุมัติ|ok|โอเค|approve|ลุย|go|yes|ได้|ตกลง)\s*/i, '')) });
            mapTask(svc, m.msgId, nt.id);
            return reply(`✅ อนุมัติแล้ว — ${D.roomInfo(t.room).agent} เริ่มลงมือ (${MODE_TH[full ? 'full' : 'edit']}) เสร็จแล้วจะแจ้งที่นี่`);
          }
          if (/^(ไม่เอา|ยกเลิก|reject|no|cancel)(\s|$)/i.test(text)) { D.planAction(t.id, { action: 'reject' }); return reply('✕ ไม่อนุมัติแผนนี้แล้ว'); }
          const nt = D.planAction(t.id, { action: 'revise', note: await withFiles('task:' + t.id, text) }); mapTask(svc, m.msgId, nt.id);
          return reply('🔁 ส่งให้น้องปรับแผนแล้ว แผนใหม่จะส่งมาที่นี่');
        }
        const nt = continueTask(t, await withFiles('task:' + threadLatest(t).id, text)); mapTask(svc, m.msgId, nt.id);
        return reply(`🚀 รับแล้ว — ${D.roomInfo(nt.room).agent} ทำต่อจากงานเดิม (${MODE_TH[nt.mode]})${nt.status === 'queued' ? ' · รอคิว' : ''}`);
      }
      if (/^(สถานะ|status)$/i.test(text)) return reply(statusText());
      if (/^(ช่วย|help|ห้อง|rooms|\/help|\/start)$/i.test(text)) return reply(helpText());
      const nm = text.match(files.length ? /^(.{1,60}?)\s*[:：]\s*([\s\S]*)$/ : /^(.{1,60}?)\s*[:：]\s*([\s\S]{2,})$/);
      if (nm) {
        const key = nm[1].trim().toLowerCase();
        const rs = D.rooms();
        const room = rs.find((r) => r.name.toLowerCase() === key) || rs.find((r) => r.name.toLowerCase().startsWith(key)) || (/^(ห้องหลัก|ล็อบบี้|lobby|main)$/i.test(key) ? rs.find((r) => r.isRoot) : null);
        if (!room) return startPick(svc, m, text, files);
        const nt = D.startTask({ room: room.id, prompt: await withFiles('room:' + room.id, nm[2].trim().slice(0, 20000)), mode: capMode(cfg.remoteMode) });
        mapTask(svc, m.msgId, nt.id);
        return reply(`🚀 ส่งงานให้ ${D.roomInfo(room.id).agent} (${room.name}) แล้ว · ${MODE_TH[nt.mode]}${nt.status === 'queued' ? ' · รอคิวลำดับ ' + (D.queueInfo().queued.indexOf(nt.id) + 1) : ''}`);
      }
      if (m.replyTo && !tid) return reply('↩️ ข้อความที่คุณตอบกลับ ไม่ใช่แจ้งเตือนที่ Office Agent ตัวนี้ส่ง (อาจมาจากอีกเครื่อง/อีกตัว หรือเก่ามาก) — ' + (files.length ? 'ส่งรูปใหม่พร้อมคำบรรยาย "ชื่อห้อง: งาน" ได้เลย' : 'พิมพ์ "ชื่อห้อง: งาน" เพื่อสั่งงานใหม่'));
      return startPick(svc, m, text, files); // ไม่ได้บอกห้อง → ให้กดเลือกหมวด/ห้องจากปุ่ม
    } catch (e) { if (e.quiet) return; return reply('⚠️ ' + e.message); }
  }
  // ---------- ปุ่มเลือกห้อง: หมวด (ทีม) → ห้อง · หรือส่งทั้งทีม ----------
  const picks = new Map(); // id -> { svc, chatId, text, files, at, msgId }
  const PICK_TTL = 30 * 60e3;
  // หมวด = ทีมที่ตั้งไว้ในแอป · ห้องที่ไม่อยู่ทีมไหนรวมเป็น "แผนกอื่นๆ" · ล็อบบี้อยู่บนสุด
  function categories() {
    const rs = D.rooms(), teams = D.teams ? D.teams() : [], used = new Set(), cats = [];
    const root = rs.find((r) => r.isRoot);
    if (root) cats.push({ label: '🏠 ล็อบบี้ (หัวหน้า)', rooms: [root], direct: true });
    for (const t of teams) {
      const rooms = (t.rooms || []).map((id) => rs.find((r) => r.id === id)).filter(Boolean);
      if (!rooms.length) continue;
      rooms.forEach((r) => used.add(r.id));
      cats.push({ label: '👥 ' + t.name, rooms, team: true });
    }
    const rest = rs.filter((r) => !r.isRoot && !used.has(r.id));
    if (rest.length) cats.push({ label: '📁 แผนกอื่นๆ', rooms: rest });
    return cats;
  }
  const chunk = (a, n) => { const out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; };
  const tgMarkup = (btns) => ({ inline_keyboard: chunk(btns, 2).map((r) => r.map((b) => ({ text: b.text, callback_data: b.data }))) });
  const dcComponents = (btns) => chunk(btns.slice(0, 25), 5).map((r) => ({ type: 1, components: r.map((b) => ({ type: 2, style: b.primary ? 1 : b.danger ? 4 : 2, label: clip(b.text, 80), custom_id: b.data })) }));
  function pickView(id, p, ci) {
    const cats = categories(), head = `📝 ${clip(p.text || '(ไฟล์แนบ)', 300)}${p.files.length ? `\n📎 แนบ ${p.files.length} ไฟล์` : ''}\n\n`;
    if (ci == null && cats.length === 1) ci = 0;
    if (ci == null) {
      return { text: head + '👇 ให้หมวดไหนทำ?', buttons: cats.map((c, i) => ({ text: `${c.label} (${c.rooms.length})`, data: `pk:${id}:${c.direct ? 'r:' + i + ':0' : 'c:' + i}` })).concat([{ text: '✕ ยกเลิก', data: `pk:${id}:x`, danger: true }]) };
    }
    const c = cats[ci]; if (!c) return { text: head + 'หมวดนี้ไม่มีแล้ว', buttons: [] };
    const list = c.rooms.slice(0, 20);
    const btns = list.map((r, ri) => ({ text: `${D.roomInfo(r.id).agent} · ${r.name}`, data: `pk:${id}:r:${ci}:${ri}` }));
    if (c.team && c.rooms.length > 1) btns.unshift({ text: `👥 ส่งทั้งทีม (${c.rooms.length} แผนก)`, data: `pk:${id}:a:${ci}`, primary: true });
    if (cats.length > 1) btns.push({ text: '⬅️ กลับ', data: `pk:${id}:b` });
    btns.push({ text: '✕ ยกเลิก', data: `pk:${id}:x`, danger: true });
    return { text: head + `${c.label} — ให้ห้องไหนทำ?${c.rooms.length > 20 ? '\n(แสดง 20 ห้องแรก — ห้องอื่นพิมพ์ "ชื่อห้อง: งาน")' : ''}`, buttons: btns };
  }
  async function startPick(svc, m, text, files) {
    for (const [k, v] of picks) if (Date.now() - v.at > PICK_TTL) picks.delete(k);
    const id = crypto.randomBytes(3).toString('hex');
    const p = { svc, chatId: String(m.chatId), text, files, at: Date.now() };
    picks.set(id, p);
    const v = pickView(id, p, null);
    p.msgId = await SEND[svc](v.text, m.msgId, m.chatId, v.buttons);
  }
  async function editPick(svc, ev, text, buttons) {
    if (svc === 'telegram') {
      if (ev.cbId) http(`${TELEGRAM_API}/bot${cfg.telegram.token}/answerCallbackQuery`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ callback_query_id: ev.cbId }) }).catch(() => {});
      return http(`${TELEGRAM_API}/bot${cfg.telegram.token}/editMessageText`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: ev.chatId, message_id: Number(ev.msgId), text: clip(text, 4000), disable_web_page_preview: true, reply_markup: buttons && buttons.length ? tgMarkup(buttons) : { inline_keyboard: [] } }) }).catch((e) => log(svc, e.message));
    }
    // Discord: ตอบ interaction ทันที (ต้องภายใน 3 วิ) แล้วค่อยแก้ข้อความ
    if (ev.iid && !ev.acked) { ev.acked = true; await http(`${DISCORD_API}/interactions/${ev.iid}/${ev.itoken}/callback`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 6 }) }).catch((e) => log(svc, e.message)); }
    return http(`${DISCORD_API}/channels/${ev.chatId}/messages/${ev.msgId}`, { method: 'PATCH', headers: dHeaders(), body: JSON.stringify({ content: clip(text, 1950), components: buttons && buttons.length ? dcComponents(buttons) : [] }) }).catch((e) => log(svc, e.message));
  }
  async function bodyWithFiles(svc, target, text, files) {
    if (!files.length) return text;
    const saved = await saveFiles(svc, target, files);
    if (!saved.list.length) return text || 'ดูไฟล์แนบแล้วทำตามนี้';
    return (text || 'ดูไฟล์แนบแล้วทำตามนี้') + '\n\n📎 ไฟล์แนบ (เปิดอ่านไฟล์เหล่านี้ประกอบงานด้วย):\n' + saved.list.map((x) => `- \`${x.rel}\` (${x.kind} · ${kb(x.size)})`).join('\n');
  }
  async function onPick(svc, ev) {
    const c = cfg[svc];
    // กดได้เฉพาะบัญชีที่จับคู่ ในห้อง/แชทที่จับคู่
    if (!c.chatId || String(ev.chatId) !== c.chatId || !c.userIds.includes(String(ev.userId))) return;
    const mm = /^pk:([0-9a-f]{6}):(c|r|a|b|x)(?::(\d+))?(?::(\d+))?$/.exec(String(ev.data || ''));
    if (!mm) return;
    const [, id, act, a1, a2] = mm, p = picks.get(id);
    if (!p || p.svc !== svc) return editPick(svc, ev, '⌛ ปุ่มนี้หมดเวลาแล้ว — พิมพ์งานใหม่อีกครั้ง', []);
    if (act === 'x') { picks.delete(id); return editPick(svc, ev, `✕ ยกเลิกแล้ว\n📝 ${clip(p.text, 200)}`, []); }
    if (act === 'b') { const v = pickView(id, p, null); return editPick(svc, ev, v.text, v.buttons); }
    if (act === 'c') { const v = pickView(id, p, Number(a1)); return editPick(svc, ev, v.text, v.buttons); }
    const cat = categories()[Number(a1)];
    if (!cat) return editPick(svc, ev, 'หมวดนี้ไม่มีแล้ว — พิมพ์งานใหม่อีกครั้ง', []);
    picks.delete(id); // กดแล้วใช้ซ้ำไม่ได้ (กันสั่งงานซ้ำ)
    const mode = capMode(cfg.remoteMode);
    await editPick(svc, ev, `⏳ กำลังส่งงาน…\n📝 ${clip(p.text, 200)}`, []);
    try {
      if (act === 'a') { // ส่งทั้งทีม
        const batch = 'b' + crypto.randomBytes(4).toString('hex'), names = [];
        for (const r of cat.rooms) {
          const nt = D.startTask({ room: r.id, prompt: (await bodyWithFiles(svc, 'room:' + r.id, p.text, p.files)).slice(0, 20000), mode, batch });
          mapTask(svc, ev.msgId, nt.id); names.push(D.roomInfo(r.id).agent);
        }
        return editPick(svc, ev, `🚀 ส่งงานให้${cat.label.replace(/^👥 /, '')} ${cat.rooms.length} แผนกแล้ว · ${MODE_TH[mode]}\n👥 ${names.join(', ')}\n📝 ${clip(p.text, 300)}\n\nเสร็จแล้วจะแจ้งที่นี่ทีละแผนก`, []);
      }
      const room = cat.rooms[Number(a2)];
      if (!room) return editPick(svc, ev, 'ห้องนี้ไม่มีแล้ว — พิมพ์งานใหม่อีกครั้ง', []);
      const nt = D.startTask({ room: room.id, prompt: (await bodyWithFiles(svc, 'room:' + room.id, p.text, p.files)).slice(0, 20000), mode });
      mapTask(svc, ev.msgId, nt.id); // ตอบกลับข้อความนี้ = สั่งต่อจากงานนี้
      const ri = D.roomInfo(room.id);
      return editPick(svc, ev, `🚀 ส่งงานให้ ${ri.agent} (${room.name}) แล้ว · ${MODE_TH[mode]}${nt.status === 'queued' ? (D.queueInfo().queued.indexOf(nt.id) >= 0 ? ' · รอคิวลำดับ ' + (D.queueInfo().queued.indexOf(nt.id) + 1) : ' · รอคิว') : ''}\n📝 ${clip(p.text, 300)}\n\n↩️ ตอบกลับข้อความนี้เพื่อสั่งต่อจากงานนี้`, []);
    } catch (e) { return editPick(svc, ev, '⚠️ ส่งงานไม่ได้: ' + e.message, []); }
  }

  // ---------- ไฟล์ที่ส่งมาจาก Discord / Telegram ----------
  const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  const kindOf = (n) => (/\.(png|jpe?g|gif|webp|bmp|heic)$/i.test(n) ? 'รูป' : /\.(mp4|mov|webm|m4v)$/i.test(n) ? 'วิดีโอ' : /\.(mp3|ogg|oga|wav|m4a)$/i.test(n) ? 'เสียง' : 'ไฟล์');
  const MAX_IN = 20 * 1048576; // Telegram ให้บอทโหลดได้ไม่เกิน 20 MB
  async function saveFiles(svc, target, list) {
    const dir = D.attachDir(target); fs.mkdirSync(dir, { recursive: true });
    const stamp = new Date(Date.now() + 7 * 3600e3).toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const out = { list: [], skipped: [] };
    for (const f of list) {
      const name = String(f.name || 'file').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/^\.+/, '').slice(-100) || 'file';
      if (f.size && f.size > MAX_IN) { out.skipped.push(`${name} (ใหญ่เกิน 20 MB)`); continue; }
      try {
        const buf = await f.get();
        if (buf.length > MAX_IN) { out.skipped.push(`${name} (ใหญ่เกิน 20 MB)`); continue; }
        const file = path.join(dir, `${stamp}-${svc}-${name}`);
        fs.writeFileSync(file, buf);
        out.list.push({ rel: '.office-attachments/' + path.basename(file), name, size: buf.length, kind: kindOf(name) });
      } catch (e) { out.skipped.push(`${name} (โหลดไม่ได้: ${e.message})`); log(svc, 'โหลดไฟล์ไม่ได้', name, e.message); }
    }
    return out;
  }
  // Discord: โหลดเฉพาะลิงก์ CDN ของ Discord (หรือ API ทดสอบ)
  const discordFile = (a) => ({ name: a.filename, size: a.size, get: async () => {
    const u = new URL(a.url);
    if (!/(^|\.)(discordapp\.com|discordapp\.net|discord\.com)$/i.test(u.hostname) && !a.url.startsWith(DISCORD_API)) throw new Error('ลิงก์ไฟล์ไม่ใช่ของ Discord');
    const r = await fetch(a.url, { signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
    return Buffer.from(await r.arrayBuffer());
  } });
  // Telegram: getFile → ลิงก์ไฟล์ของบอท
  const tgFile = (id, name, size) => ({ name, size, get: async () => {
    const j = await http(`${TELEGRAM_API}/bot${cfg.telegram.token}/getFile?file_id=${encodeURIComponent(id)}`);
    const r = await fetch(`${TELEGRAM_API}/file/bot${cfg.telegram.token}/${j.result.file_path}`, { signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return Buffer.from(await r.arrayBuffer());
  } });
  function tgFilesOf(msg) {
    const out = [];
    if (Array.isArray(msg.photo) && msg.photo.length) { const p = msg.photo[msg.photo.length - 1]; out.push(tgFile(p.file_id, `photo-${msg.message_id}.jpg`, p.file_size)); }
    for (const k of ['document', 'video', 'audio', 'voice', 'animation']) {
      const d = msg[k]; if (!d || (k === 'document' && msg.animation)) continue;
      const ext = { video: '.mp4', audio: '.mp3', voice: '.ogg', animation: '.mp4' }[k] || '';
      out.push(tgFile(d.file_id, d.file_name || `${k}-${msg.message_id}${ext}`, d.file_size));
    }
    return out;
  }
  function mapTask(svc, msgId, taskId) { if (msgId) { msgMap[`${svc}:${msgId}`] = taskId; saveMap(); } }

  // ---------- Telegram: รับข้อความด้วย long polling ----------
  let tgAbort = null, tgOffset = 0, tgRun = 0; const tgGroups = {};
  async function tgLoop(run) {
    while (run === tgRun) {
      try {
        tgAbort = new AbortController();
        const j = await http(`${TELEGRAM_API}/bot${cfg.telegram.token}/getUpdates?timeout=45&offset=${tgOffset}&allowed_updates=${encodeURIComponent('["message","callback_query"]')}`, { signal: tgAbort.signal, timeout: 60000 });
        if (run !== tgRun) return;
        status.telegram = { state: 'on', error: '' };
        for (const u of j.result || []) {
          tgOffset = u.update_id + 1;
          if (u.callback_query) { const q = u.callback_query; await onPick('telegram', { data: q.data, userId: q.from && q.from.id, chatId: q.message && q.message.chat.id, msgId: q.message && String(q.message.message_id), cbId: q.id }).catch((e) => log('telegram', e.message)); continue; }
          const msg = u.message; if (!msg) continue;
          const mm = { text: msg.text || msg.caption || '', files: tgFilesOf(msg), userId: msg.from && msg.from.id, userName: msg.from && (msg.from.username || msg.from.first_name), chatId: msg.chat.id, msgId: String(msg.message_id), replyTo: msg.reply_to_message && String(msg.reply_to_message.message_id) };
          if (!mm.text && !mm.files.length) continue;
          if (msg.media_group_id) { // อัลบั้มรูปมาเป็นหลายข้อความ → รวมกันก่อน (คำบรรยายอยู่แค่รูปแรก)
            const gid = msg.media_group_id, g = tgGroups[gid];
            if (!g) tgGroups[gid] = { m: mm };
            else { g.m.files.push(...mm.files); if (!g.m.text) g.m.text = mm.text; if (!g.m.replyTo) g.m.replyTo = mm.replyTo; clearTimeout(g.t); }
            const gg = tgGroups[gid];
            gg.t = setTimeout(() => { delete tgGroups[gid]; handle('telegram', gg.m).catch((e) => log('telegram', e.message)); }, 1500);
            continue;
          }
          await handle('telegram', mm);
        }
      } catch (e) {
        if (run !== tgRun) return;
        status.telegram = { state: 'error', error: e.message }; changed();
        await new Promise((r) => setTimeout(r, /Unauthorized|Not Found/i.test(e.message) ? 60000 : 5000));
      }
    }
  }
  async function startTelegram() {
    tgRun++; if (tgAbort) tgAbort.abort();
    status.telegram = { state: 'off', error: '' };
    if (!cfg.telegram.token || !cfg.telegram.enabled) return changed();
    try {
      const me = await http(`${TELEGRAM_API}/bot${cfg.telegram.token}/getMe`);
      cfg.telegram.botName = me.result.username; save();
      status.telegram = { state: 'on', error: '' };
    } catch (e) { status.telegram = { state: 'error', error: 'token ใช้ไม่ได้: ' + e.message }; return changed(); }
    changed();
    tgLoop(tgRun);
  }

  // ---------- Discord: รับข้อความผ่าน Gateway (WebSocket) ----------
  let ws = null, hb = null, dRun = 0, seq = null;
  function stopDiscord() { dRun++; clearInterval(hb); hb = null; if (ws) { try { ws.close(); } catch {} ws = null; } }
  async function startDiscord() {
    stopDiscord(); const run = dRun;
    status.discord = { state: 'off', error: '' };
    if (!cfg.discord.token || !cfg.discord.enabled) return changed();
    let gw;
    try {
      const me = await http(`${DISCORD_API}/users/@me`, { headers: dHeaders() });
      cfg.discord.botName = me.username; cfg.discord.botId = me.id; save();
      gw = await http(`${DISCORD_API}/gateway/bot`, { headers: dHeaders() });
    } catch (e) { status.discord = { state: 'error', error: 'token ใช้ไม่ได้: ' + e.message }; return changed(); }
    if (run !== dRun) return;
    const WS = globalThis.WebSocket; if (!WS) { status.discord = { state: 'error', error: 'Node รุ่นนี้ไม่มี WebSocket' }; return changed(); }
    ws = new WS(`${gw.url}?v=10&encoding=json`);
    const sendWS = (o) => { try { ws && ws.readyState === 1 && ws.send(JSON.stringify(o)); } catch {} };
    ws.onmessage = async (ev) => {
      let p; try { p = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString()); } catch { return; }
      if (p.s != null) seq = p.s;
      if (p.op === 10) {
        clearInterval(hb); hb = setInterval(() => sendWS({ op: 1, d: seq }), p.d.heartbeat_interval);
        // GUILDS(1) | GUILD_MESSAGES(512) | DIRECT_MESSAGES(4096) | MESSAGE_CONTENT(32768)
        sendWS({ op: 2, d: { token: cfg.discord.token, intents: 1 | 512 | 4096 | 32768, properties: { os: 'windows', browser: 'office-agent', device: 'office-agent' } } });
      } else if (p.op === 7 || p.op === 9) { try { ws.close(); } catch {} }
      else if (p.op === 0 && p.t === 'READY') { status.discord = { state: 'on', error: '' }; changed(); }
      else if (p.op === 0 && p.t === 'INTERACTION_CREATE' && p.d && p.d.type === 3) {
        const d = p.d, u = (d.member && d.member.user) || d.user || {};
        await onPick('discord', { data: d.data && d.data.custom_id, userId: u.id, chatId: d.channel_id, msgId: d.message && d.message.id, iid: d.id, itoken: d.token }).catch((e) => log('discord', e.message));
      }
      else if (p.op === 0 && p.t === 'MESSAGE_CREATE') {
        const d = p.d; if (!d || (d.author && d.author.bot)) return;
        await handle('discord', { text: d.content, files: (d.attachments || []).map(discordFile), userId: d.author && d.author.id, userName: d.author && (d.author.global_name || d.author.username), chatId: d.channel_id, msgId: d.id, replyTo: d.message_reference && d.message_reference.message_id });
      }
    };
    ws.onclose = (ev) => {
      clearInterval(hb); hb = null;
      if (run !== dRun) return;
      if (ev && ev.code === 4014) { // เปิด intent แล้วจะต่อได้เองภายใน 30 วิ
        status.discord = { state: 'error', error: 'ยังไม่ได้เปิด "Message Content Intent" ใน Discord Developer Portal (Bot → Privileged Gateway Intents) — เปิดแล้วรอ 30 วิ จะต่อเอง' }; changed();
        setTimeout(() => { if (run === dRun) startDiscord(); }, 30000); return;
      }
      if (ev && ev.code === 4004) { status.discord = { state: 'error', error: 'token ใช้ไม่ได้' }; changed(); return; }
      status.discord = { state: 'error', error: 'หลุดการเชื่อมต่อ กำลังต่อใหม่…' }; changed();
      setTimeout(() => { if (run === dRun) startDiscord(); }, 5000);
    };
    ws.onerror = () => {};
  }

  // ---------- ตั้งค่า (จากหน้าเว็บ) ----------
  function setCfg(b) {
    let restartD = false, restartT = false;
    if (typeof b.discordToken === 'string' && b.discordToken.trim()) { cfg.discord.token = b.discordToken.trim(); cfg.discord.enabled = true; restartD = true; }
    if (typeof b.telegramToken === 'string' && b.telegramToken.trim()) { cfg.telegram.token = b.telegramToken.trim(); cfg.telegram.enabled = true; restartT = true; }
    for (const s of ['discord', 'telegram']) if (b[s] && typeof b[s].enabled === 'boolean' && b[s].enabled !== cfg[s].enabled) { cfg[s].enabled = b[s].enabled; if (s === 'discord') restartD = true; else restartT = true; }
    if (b.events) for (const k of Object.keys(cfg.events)) if (typeof b.events[k] === 'boolean') cfg.events[k] = b.events[k];
    if (['read', 'plan', 'edit', 'full'].includes(b.remoteMode)) cfg.remoteMode = b.remoteMode;
    if (typeof b.remoteFull === 'boolean') cfg.remoteFull = b.remoteFull;
    if (typeof b.media === 'boolean') cfg.media = b.media;
    if (b.unpair && cfg[b.unpair]) { Object.assign(cfg[b.unpair], { chatId: '', userIds: [], userName: '' }); }
    if (b.forget && cfg[b.forget]) { Object.assign(cfg[b.forget], { ...DEF[b.forget] }); if (b.forget === 'discord') restartD = true; else restartT = true; }
    save();
    if (owner) { if (restartD) startDiscord(); if (restartT) startTelegram(); }
    changed();
    return publicCfg();
  }
  function startPair(svc) {
    if (!cfg[svc] || !cfg[svc].token) throw new Error('ใส่ token ของบอทก่อน');
    pairing[svc] = { code: String(crypto.randomInt(100000, 999999)), until: Date.now() + 10 * 60e3 };
    changed();
    return { ...pairing[svc], link: svc === 'telegram' && cfg.telegram.botName ? `https://t.me/${cfg.telegram.botName}?start=${pairing[svc].code}` : '' };
  }
  async function test(svc) {
    if (!cfg[svc] || !cfg[svc].chatId) throw new Error('ยังไม่ได้จับคู่');
    const msg = '🔔 ทดสอบจาก Office Agent — ถ้าเห็นข้อความนี้ แปลว่าแจ้งเตือนใช้ได้แล้ว\n\n' + helpText();
    // แนบไอคอนแอปเป็นรูปตัวอย่าง (ถ้าเปิดแนบรูปไว้) — เห็นรูป = แนบรูปใช้ได้
    const icon = path.join(__dirname, 'desktop', 'icon.png');
    let st = null; try { st = fs.statSync(icon); } catch {}
    if (cfg.media !== false && st) await SEND_MEDIA[svc](msg + '\n\n🖼️ รูปตัวอย่าง: ถ้าเห็นไอคอนแอป แปลว่าแนบรูปได้', [{ abs: icon, name: 'office-agent.png', size: st.size, video: false }]);
    else await SEND[svc](msg);
    if (/^ส่งข้อความไม่ได้/.test(status[svc].error || '')) { status[svc].error = ''; changed(); }
    return { ok: true };
  }

  // เปิด Office Agent หลายตัวพร้อมกัน (เช่น ตัวติดตั้ง + ตัวรันจากโค้ด) → ให้ตัวแรกตัวเดียวคุมบอท กันคำสั่งถูกทำซ้ำ
  const LOCK = path.join(SECRET_DIR, 'notify.lock');
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  function ownLock() {
    try { const l = JSON.parse(fs.readFileSync(LOCK, 'utf8')); if (l.pid !== process.pid && alive(l.pid) && Date.now() - l.at < 90e3) return false; } catch {}
    fs.mkdirSync(SECRET_DIR, { recursive: true }); fs.writeFileSync(LOCK, JSON.stringify({ pid: process.pid, at: Date.now() })); return true;
  }
  let owner = false;
  function boot() {
    const was = owner; owner = ownLock();
    if (owner && !was) { startDiscord(); startTelegram(); }
    if (!owner) { stopDiscord(); tgRun++; if (tgAbort) tgAbort.abort(); for (const s of ['discord', 'telegram']) status[s] = { state: cfg[s].token ? 'standby' : 'off', error: cfg[s].token ? 'บอททำงานอยู่ใน Office Agent อีกตัวที่เปิดอยู่' : '' }; changed(); }
  }
  boot(); setInterval(boot, 30e3);
  process.on('exit', () => { try { const l = JSON.parse(fs.readFileSync(LOCK, 'utf8')); if (l.pid === process.pid) fs.unlinkSync(LOCK); } catch {} });
  return { onTask, onLevel, onChat, onHandoff, publicCfg, setCfg, startPair, test, handle, onPick, _cfg: () => cfg };
};
