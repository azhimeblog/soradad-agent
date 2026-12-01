// ===== 📰 สรุปกิจกรรมของวัน (ใช้กับ @[กิจกรรมวันนี้](digest:today)) =====
// รวมทุกแชท Claude Code ที่มีการคุยในวันนั้น (ผู้ใช้ถามอะไร · AI ตอบสรุปว่าอะไร · ไฟล์ที่เขียน) + งานที่สั่งจากออฟฟิศ (ผล · ไฟล์ที่แก้)
// ให้น้องสรุปงานได้จากข้อมูลชุดเดียว ไม่ต้องให้สิทธิ์เต็มไปอ่านไฟล์แชทเอง และใช้ token น้อยกว่ามาก
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const SKIP_PATH = /[\\/](AppData[\\/]Local[\\/]Temp|\.claude)[\\/]/i; // ไฟล์ชั่วคราว/ไฟล์ระบบ ไม่นับเป็นงาน
const MAX_TOTAL = 90000, MAX_TURNS = 12, MAX_Q = 400, MAX_A = 700;
const dayStart = (d) => { const x = new Date(d + 'T00:00:00'); return x.getTime(); };
const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
// ข้อความที่ระบบแทรกเอง (ไม่ใช่สิ่งที่ผู้ใช้พิมพ์)
const isNoise = (t) => !t || /^<(system-reminder|command-|local-command|task-notification|side-sessions-event|ci-monitor-event)/.test(t) || /^Caveat: The messages below/.test(t) || /^\[Request interrupted/.test(t);

module.exports = function ({ projectDirs, roomOf, roomName, officeSession, tasks }) {
  function resolveDate(id) {
    const now = Date.now();
    if (id === 'today') return ymd(now);
    if (id === 'yesterday') return ymd(now - 864e5);
    return /^\d{4}-\d{2}-\d{2}$/.test(id) ? id : ymd(now);
  }

  async function readDay(file, t0, t1, seen) {
    const turns = [], written = new Set();
    let cwd = '', title = '', cur = null;
    const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
    for await (const line of rl) {
      if (!line || line.length < 20) continue;
      let j; try { j = JSON.parse(line); } catch { continue; }
      if (j.cwd && !cwd) cwd = j.cwd;
      if (j.type === 'custom-title' && j.customTitle) title = j.customTitle;
      if (j.isSidechain || j.isMeta) continue;
      const ts = Date.parse(j.timestamp) || 0, m = j.message;
      if (!m) continue;
      if (j.type === 'user' && !title) { const t = typeof m.content === 'string' ? m.content : (Array.isArray(m.content) && (m.content.find((c) => c.type === 'text') || {}).text) || ''; if (!isNoise(t)) title = clip(t, 70); }
      if (ts < t0 || ts >= t1) continue;
      if (j.uuid) { if (seen.has(j.uuid)) continue; seen.add(j.uuid); } // แชทที่แยก (fork) มีประวัติเดิมติดมา
      if (j.type === 'user') {
        const parts = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : Array.isArray(m.content) ? m.content : [];
        if (parts.some((p) => p.type === 'tool_result')) continue;
        const text = parts.filter((p) => p.type === 'text').map((p) => p.text).join('\n');
        if (isNoise(text.trim())) continue;
        cur = { at: ts, q: clip(text, MAX_Q), a: '' };
        turns.push(cur);
      } else if (j.type === 'assistant' && Array.isArray(m.content)) {
        for (const c of m.content) {
          if (c.type === 'text' && c.text && c.text.trim()) { if (!cur) { cur = { at: ts, q: '', a: '' }; turns.push(cur); } cur.a = c.text; } // เก็บข้อความสุดท้ายของแต่ละรอบ = คำตอบสรุป
          else if (c.type === 'tool_use' && c.input && /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(c.name)) { const fp = c.input.file_path || c.input.notebook_path; if (fp && !SKIP_PATH.test(fp)) written.add(String(fp)); }
        }
      }
    }
    return { cwd, title, turns, written: [...written] };
  }

  function listFiles(t0) {
    const out = [];
    for (const PD of projectDirs()) {
      let projs; try { projs = fs.readdirSync(PD, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch { continue; }
      for (const p of projs) {
        const dir = path.join(PD, p.name);
        let fs2; try { fs2 = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')); } catch { continue; }
        for (const f of fs2) { const full = path.join(dir, f); try { if (fs.statSync(full).mtimeMs >= t0) out.push({ file: full, sid: f.slice(0, -6) }); } catch {} }
      }
    }
    return out;
  }

  async function build(id, { exclude } = {}) {
    const day = resolveDate(id), t0 = dayStart(day), t1 = t0 + 864e5;
    const seen = new Set(), chats = [];
    for (const f of listFiles(t0)) {
      if (officeSession(f.sid)) continue; // งานที่สั่งจากออฟฟิศ → อยู่ในหมวดงานออฟฟิศด้านล่างแล้ว
      try {
        const r = await readDay(f.file, t0, t1, seen);
        if (!r.turns.length) continue;
        const room = roomOf(r.cwd);
        chats.push({ ...r, sid: f.sid, room, roomLabel: room == null ? (r.cwd || '?') : roomName(room) });
      } catch {}
    }
    const tk = tasks().filter((t) => t.createdAt >= t0 && t.createdAt < t1 && !(exclude && exclude(t)));
    chats.sort((a, b) => String(a.roomLabel).localeCompare(String(b.roomLabel)) || a.turns[0].at - b.turns[0].at);
    const hm = (t) => new Date(t).toTimeString().slice(0, 5);
    let out = `# กิจกรรมวันที่ ${day}\n\nแชท Claude Code ${chats.length} แชท · งานที่สั่งจากออฟฟิศ ${tk.length} งาน\n`;
    // ทยอยใส่ทีละแชท ถ้าเกินขนาด ตัดคำตอบให้สั้นลง
    const chatBlock = (c, aMax) => {
      const turns = c.turns.slice(-MAX_TURNS);
      let s = `\n## 💬 ${clip(c.title || c.sid.slice(0, 8), 80)} — ${c.roomLabel}\n`;
      if (c.turns.length > turns.length) s += `(คุยกัน ${c.turns.length} รอบ แสดง ${turns.length} รอบล่าสุด)\n`;
      for (const t of turns) s += `- ${hm(t.at)} ผู้ใช้: ${t.q || '(ต่อจากเดิม)'}\n  AI: ${clip(t.a, aMax) || '(ไม่มีข้อความสรุป)'}\n`;
      if (c.written.length) s += `- ไฟล์ที่เขียน/แก้: ${c.written.slice(0, 15).map((p) => '`' + p + '`').join(', ')}${c.written.length > 15 ? ` และอีก ${c.written.length - 15} ไฟล์` : ''}\n`;
      return s;
    };
    let aMax = MAX_A, body;
    for (;;) {
      body = chats.map((c) => chatBlock(c, aMax)).join('');
      if (body.length + out.length < MAX_TOTAL * 0.8 || aMax <= 150) break;
      aMax = Math.round(aMax * 0.6);
    }
    out += body;
    if (tk.length) {
      out += `\n## 🏢 งานที่สั่งจากออฟฟิศ\n`;
      for (const t of tk) {
        const ch = Array.isArray(t.changes) ? t.changes : [];
        out += `- ${hm(t.createdAt)} [${roomName(t.room)}] ${t.status === 'done' ? '✅' : t.status === 'error' ? '❌' : '⏳'} ${clip(t.prompt, 250)}\n  ผล: ${clip(t.result || t.error || '', 500) || '(ยังไม่มีผล)'}\n`
          + (ch.length ? `  ไฟล์ที่เปลี่ยน: ${ch.slice(0, 10).map((c) => `${c.k === 'add' ? '+' : c.k === 'del' ? '-' : '~'}${c.p}`).join(', ')}${ch.length > 10 ? ` และอีก ${ch.length - 10}` : ''}\n` : '');
      }
    }
    if (out.length > MAX_TOTAL) out = out.slice(0, MAX_TOTAL) + '\n…(ตัดส่วนท้ายออกเพราะยาวเกิน)';
    return { day, text: out, chats: chats.length, tasks: tk.length };
  }

  return { build, resolveDate };
};
