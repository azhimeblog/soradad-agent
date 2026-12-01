// ===== 🧮 สรุปการใช้ token: ต่อแชท · ห้อง · วัน · โมเดล · ไฟล์ =====
// อ่านจากไฟล์แชทของ Claude Code (~/.claude/projects/**/*.jsonl ของทุกบัญชี) — ตัวเลข token เป็นของจริงที่ API ส่งกลับมาในแต่ละคำตอบ
// ราคาเป็น "ราคาเทียบ API" (แพ็กเกจรายเดือนไม่ได้คิดตามนี้ ใช้เทียบว่าส่วนไหนกินเยอะ)
// token ต่อไฟล์เป็นค่าประมาณ: ขนาดเนื้อหาที่น้องเปิดอ่าน (เข้า context) และที่เขียนออกไป
// Claude Code ลบไฟล์แชทที่เก่ากว่า 30 วันเอง → เก็บตัวเลขสรุปของแชทที่ถูกลบไว้ใน data/token-cache.json ต่อ (ไม่เก็บเนื้อหาแชท) ดูย้อนหลังได้ 400 วัน
const fs = require('fs');
const path = require('path');
const readline = require('readline');

// ราคาต่อ 1 ล้าน token (USD): [input, output, cache read] · cache write 5 นาที = 1.25× input, 1 ชม. = 2× input · fast mode = 2×
const PRICES = [
  ['claude-fable-5-2', 8, 40, 0.2], ['claude-mythos-5-2', 8, 40, 0.2],
  ['claude-fable-5-1', 10, 50, 1], ['claude-mythos-5-1', 10, 50, 1], ['claude-fable-5', 10, 50, 1], ['claude-mythos-5', 10, 50, 1],
  ['claude-opus-5-5', 4, 20, 0.2], ['claude-opus-5', 5, 25, 0.5], ['claude-opus-4-8', 5, 25, 0.5], ['claude-opus-4-7', 5, 25, 0.5], ['claude-opus-4-6', 5, 25, 0.5], ['claude-opus-4-5', 5, 25, 0.5],
  ['claude-opus-4', 15, 75, 1.5],
  ['claude-sonnet-5-5', 2, 10, 0.1], ['claude-sonnet-5', 2, 10, 0.2], ['claude-sonnet-4', 3, 15, 0.3],
  ['claude-haiku-5-5', 0.1, 0.5, 0.01], ['claude-haiku-4-5', 1, 5, 0.1], ['claude-3-5-haiku', 0.8, 4, 0.08],
];
const priceOf = (model) => { const m = String(model || '').toLowerCase(); const p = PRICES.find(([k]) => m.startsWith(k)); return p ? { in: p[1], out: p[2], cr: p[3] } : null; };
const costOf = (model, u) => {
  const p = priceOf(model); if (!p) return null;
  const x = u.fast ? 2 : 1;
  return x * (u.in * p.in + u.out * p.out + u.cw5 * p.in * 1.25 + u.cw1 * p.in * 2 + u.cr * p.cr) / 1e6;
};
// ประมาณ token จากข้อความ: อักษรละติน ~4 ตัว/token · ไทยและอักษรอื่น ~1.6 ตัว/token
const estTok = (s) => { if (!s) return 0; let a = 0, o = 0; for (let i = 0; i < s.length; i++) (s.charCodeAt(i) < 128 ? a++ : o++); return Math.round(a / 4 + o / 1.6); };
const dayOf = (ts) => { const d = new Date(ts); return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => (x && typeof x.text === 'string' ? x.text : '')).join('\n') : '');

module.exports = function ({ DATA_DIR, projectDirs, roomOf, taskOfSession, chatTitle }) {
  const CACHE_FILE = path.join(DATA_DIR, 'token-cache.json');
  const KEEP_DAYS = 400;
  let cache = {}; // ไฟล์ → { key, sid, cwd, title, first, msgs: [[id, ts, model, in, out, cw5, cw1, cr, fast]], files: {"วัน\tไฟล์": [อ่าน, tokอ่าน, เขียน, tokเขียน]} }
  try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch {}
  let scanning = null, progress = { done: 0, total: 0 }, lastScan = 0;

  async function parseFile(file, sid) {
    const out = { sid, cwd: '', title: '', first: 0, msgs: [], files: {} };
    const seen = new Set(), toolPath = new Map();
    const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
    for await (const line of rl) {
      if (!line || line.length < 20) continue;
      let j; try { j = JSON.parse(line); } catch { continue; }
      if (j.cwd && !out.cwd) out.cwd = j.cwd;
      if (j.type === 'custom-title' && j.customTitle) out.title = j.customTitle;
      const ts = Date.parse(j.timestamp) || 0;
      if (ts && (!out.first || ts < out.first)) out.first = ts;
      const m = j.message;
      if (j.type === 'user' && m) {
        if (!out.title && typeof m.content === 'string') out.title = m.content.replace(/\s+/g, ' ').slice(0, 80);
        else if (!out.title && Array.isArray(m.content)) { const t = m.content.find((c) => c.type === 'text'); if (t) out.title = String(t.text).replace(/\s+/g, ' ').slice(0, 80); }
        if (Array.isArray(m.content)) for (const c of m.content) {
          if (c.type !== 'tool_result') continue;
          const fp = toolPath.get(c.tool_use_id); if (!fp) continue;
          const k = dayOf(ts) + '\t' + fp, f = (out.files[k] ||= [0, 0, 0, 0]);
          f[0]++; f[1] += estTok(textOf(c.content));
        }
      }
      if (j.type !== 'assistant' || !m) continue;
      if (Array.isArray(m.content)) for (const c of m.content) {
        if (c.type !== 'tool_use' || !c.input) continue;
        const fp = c.input.file_path || c.input.notebook_path;
        if (!fp || typeof fp !== 'string') continue;
        if (c.name === 'Read') toolPath.set(c.id, fp);
        else if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(c.name)) {
          const k = dayOf(ts) + '\t' + fp, f = (out.files[k] ||= [0, 0, 0, 0]);
          f[2]++; f[3] += estTok(String(c.input.content || c.input.new_string || c.input.new_source || '') + (Array.isArray(c.input.edits) ? c.input.edits.map((e) => e.new_string || '').join('') : ''));
        }
      }
      const u = m.usage; if (!u || !m.id || m.model === '<synthetic>') continue; // <synthetic> = ข้อความที่ Claude Code สร้างเอง ไม่ได้เรียก API
      const id = m.id + (j.requestId ? '|' + j.requestId : '');
      if (seen.has(id)) continue; seen.add(id); // คำตอบเดียวถูกแบ่งหลายบรรทัด (ข้อความ/เครื่องมือ) แต่ usage ซ้ำกัน
      const cc = u.cache_creation || {};
      const cw1 = cc.ephemeral_1h_input_tokens || 0, cwAll = u.cache_creation_input_tokens || 0;
      out.msgs.push([id, ts, m.model || '', u.input_tokens || 0, u.output_tokens || 0, Math.max(0, cwAll - cw1), cw1, u.cache_read_input_tokens || 0, u.speed === 'fast' ? 1 : 0]);
    }
    return out;
  }

  function listFiles() {
    const out = [], since = Date.now() - KEEP_DAYS * 864e5;
    for (const PD of projectDirs()) {
      let projs; try { projs = fs.readdirSync(PD, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch { continue; }
      for (const p of projs) {
        const dir = path.join(PD, p.name);
        let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
        for (const e of ents) {
          if (e.isFile() && e.name.endsWith('.jsonl')) out.push({ file: path.join(dir, e.name), sid: e.name.slice(0, -6) });
          else if (e.isDirectory()) { // แชทย่อย (subagents) นับรวมกับแชทหลัก
            const sd = path.join(dir, e.name, 'subagents');
            try { for (const f of fs.readdirSync(sd)) if (f.endsWith('.jsonl')) out.push({ file: path.join(sd, f), sid: e.name }); } catch {}
          }
        }
      }
    }
    return out.filter((x) => { try { const st = fs.statSync(x.file); x.key = Math.round(st.mtimeMs) + ':' + st.size; return st.mtimeMs >= since; } catch { return false; } });
  }

  function scan() {
    if (scanning) return scanning;
    scanning = (async () => {
      const files = listFiles(), next = {};
      progress = { done: 0, total: files.length };
      for (const f of files) {
        const c = cache[f.file];
        if (c && c.key === f.key) next[f.file] = c;
        else { try { next[f.file] = { key: f.key, ...(await parseFile(f.file, f.sid)) }; } catch {} }
        progress.done++;
      }
      // แชทที่ไฟล์ถูกลบไปแล้ว (หรือเก่าเกินช่วงที่อ่าน) → เก็บตัวเลขเดิมไว้ ถ้ายังไม่เก่าเกิน KEEP_DAYS
      const cut = Date.now() - KEEP_DAYS * 864e5;
      for (const [file, c] of Object.entries(cache)) {
        if (next[file] || !c || !Array.isArray(c.msgs)) continue;
        const last = c.msgs.reduce((m, r) => Math.max(m, r[1] || 0), c.first || 0);
        if (last >= cut) next[file] = { ...c, gone: c.gone || Date.now() };
      }
      cache = next; lastScan = Date.now();
      try { fs.writeFileSync(CACHE_FILE, JSON.stringify(cache)); } catch {}
    })().finally(() => { scanning = null; });
    return scanning;
  }

  // ---- สรุปตามช่วงเวลา/กลุ่ม ----
  const Z = () => ({ in: 0, out: 0, cw5: 0, cw1: 0, cr: 0, n: 0, cost: 0, unpriced: 0 });
  const addU = (a, r) => {
    const u = { in: r[3], out: r[4], cw5: r[5], cw1: r[6], cr: r[7], fast: r[8] };
    a.in += u.in; a.out += u.out; a.cw5 += u.cw5; a.cw1 += u.cw1; a.cr += u.cr; a.n++;
    const c = costOf(r[2], u); if (c == null) a.unpriced += u.in + u.out + u.cw5 + u.cw1 + u.cr; else a.cost += c;
  };
  function report({ days = 7, from, to, group = 'chat', room = '' } = {}) {
    const t1 = to ? Date.parse(to) + 864e5 : Date.now() + 60e3, t0 = from ? Date.parse(from) : Date.now() - Number(days) * 864e5;
    // แชทที่ถูกแยก (fork) มีประวัติเดิมติดมาด้วย → นับแต่ละคำตอบครั้งเดียว ให้แชทที่เกิดก่อน
    const entries = Object.values(cache).sort((a, b) => (a.first || 0) - (b.first || 0));
    const seen = new Set(), groups = new Map(), total = Z(), sessions = new Map();
    const sessInfo = (e) => {
      let s = sessions.get(e.sid);
      if (!s) {
        const task = taskOfSession(e.sid), rid = roomOf(e.cwd);
        s = { sid: e.sid, cwd: e.cwd, room: rid, title: chatTitle(e.sid) || (task ? task.prompt : '') || e.title || e.sid.slice(0, 8), task: task ? task.id : null };
        sessions.set(e.sid, s);
      } else if (!s.cwd && e.cwd) { s.cwd = e.cwd; s.room = roomOf(e.cwd); }
      return s;
    };
    const bucket = (key, init) => { let g = groups.get(key); if (!g) { g = { key, ...init, ...Z() }; groups.set(key, g); } return g; };
    for (const e of entries) {
      const s = sessInfo(e);
      if (room && s.room !== room) continue;
      for (const r of e.msgs) {
        if (r[1] < t0 || r[1] >= t1 || seen.has(r[0])) continue;
        seen.add(r[0]);
        addU(total, r);
        let g;
        if (group === 'chat') g = bucket(s.sid, { label: s.title, room: s.room, cwd: s.cwd, task: s.task, last: 0 });
        else if (group === 'room') g = bucket(s.room ?? '(นอกออฟฟิศ)', { label: s.room ?? '', cwd: s.room == null ? s.cwd : '' });
        else if (group === 'day') g = bucket(dayOf(r[1]), { label: dayOf(r[1]) });
        else if (group === 'model') g = bucket(r[2] || '(ไม่ทราบ)', { label: r[2] || '(ไม่ทราบ)', priced: !!priceOf(r[2]) });
        if (g) { addU(g, r); if (group === 'chat' && r[1] > g.last) g.last = r[1]; }
      }
    }
    let rows;
    if (group === 'file') {
      const d0 = dayOf(t0), d1 = dayOf(t1 - 1), files = new Map();
      for (const e of entries) {
        const s = sessInfo(e);
        if (room && s.room !== room) continue;
        for (const [k, v] of Object.entries(e.files || {})) {
          const [d, fp] = k.split('\t'); if (d < d0 || d > d1) continue;
          const key = fp.toLowerCase();
          let f = files.get(key); if (!f) { f = { key, label: fp, reads: 0, readTok: 0, writes: 0, writeTok: 0, chats: new Set() }; files.set(key, f); }
          f.reads += v[0]; f.readTok += v[1]; f.writes += v[2]; f.writeTok += v[3]; f.chats.add(s.sid);
        }
      }
      rows = [...files.values()].map((f) => ({ ...f, chats: f.chats.size })).sort((a, b) => b.readTok + b.writeTok - (a.readTok + a.writeTok)).slice(0, 300);
    } else rows = [...groups.values()].sort((a, b) => b.cost - a.cost || (b.in + b.out + b.cw5 + b.cw1 + b.cr) - (a.in + a.out + a.cw5 + a.cw1 + a.cr)).slice(0, 500);
    const oldest = entries.reduce((m, e) => (e.first && (!m || e.first < m) ? e.first : m), 0);
    return { group, from: dayOf(t0), to: dayOf(t1 - 1), total, rows, scannedAt: lastScan, files: Object.keys(cache).length, kept: entries.filter((e) => e.gone).length, since: oldest ? dayOf(oldest) : '' };
  }

  return {
    async get(q) {
      if (!lastScan || Date.now() - lastScan > 60e3) { const p = scan(); if (!lastScan) return { scanning: true, progress }; await p.catch(() => {}); }
      return report(q);
    },
    status: () => ({ scanning: !!scanning, progress, lastScan, kept: Object.values(cache).filter((c) => c.gone).length }),
    rescan: () => { lastScan = 0; return scan(); },
    estTok, priceOf,
  };
};
