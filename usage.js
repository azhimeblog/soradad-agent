// ===== 📊 ลิมิตการใช้งานของแต่ละ AI: เหลือเท่าไหร่ · รีเซ็ตเมื่อไหร่ · ต่ออายุวันไหน =====
// - Claude: อ่านจาก rate_limit_event ที่ claude CLI ส่งมาเองทุกครั้งที่ทำงาน (หน้าต่าง 5 ชม. + 7 วัน) · เก็บแยกตามบัญชี
//           ปุ่ม "เช็คตอนนี้" = สั่ง Haiku ตอบคำเดียว (ใช้ลิมิตนิดเดียว) เพื่อให้ได้ตัวเลขล่าสุด
// - ChatGPT (Codex): อ่าน rate_limits ล่าสุดจากไฟล์ session ของ codex (~/.codex/sessions) + แพ็กเกจ/วันหมดอายุจากบัญชี (ถอดในเครื่อง ไม่ส่งไปไหน)
// - Antigravity / Gemini: ไม่มีตัวเลขโควต้าในเครื่อง → แสดงเวลาที่ติดลิมิตล่าสุด
// - วันต่ออายุ: ตั้งเองได้ทุกตัว (วันที่ตัดบัตร) → ระบบเลื่อนเป็นรอบเดือนถัดไปให้เอง
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

module.exports = function createUsage(D) {
  // D: { DATA_DIR, broadcast, accActive(), accList(), accEnv(acc), engLimit, log }
  const FILE = path.join(D.DATA_DIR, 'usage.json');
  let U = { claude: {}, renew: {}, cycle: {} }; // claude: accId -> { windows, at, status } · renew: engine -> 'YYYY-MM-DD' · cycle: engine -> 'month'|'year'
  try { U = { ...U, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch {}
  const save = () => fs.writeFile(FILE, JSON.stringify(U, null, 1), () => {});
  const changed = () => { try { D.broadcast({ type: 'usage', usage: get() }); } catch {} };
  const ms = (s) => (s ? (s > 1e12 ? s : s * 1000) : null);

  // ---------- Claude ----------
  function fromClaude(info, accId) {
    if (!info || typeof info !== 'object') return;
    const w = info.unifiedWindows || {};
    const win = (k) => (w[k] ? { used: Math.round((Number(w[k].utilization) || 0) * 100), resetsAt: ms(w[k].resetsAt), status: w[k].status || '' } : null);
    const prev = U.claude[accId] || {};
    const windows = { five_hour: win('five_hour') || prev.windows?.five_hour || null, seven_day: win('seven_day') || prev.windows?.seven_day || null };
    if (!w.five_hour && info.rateLimitType === 'five_hour') windows.five_hour = { ...(windows.five_hour || {}), resetsAt: ms(info.resetsAt), status: info.status };
    if (!w.seven_day && /seven_day/.test(info.rateLimitType || '')) windows.seven_day = { ...(windows.seven_day || {}), resetsAt: ms(info.resetsAt), status: info.status };
    U.claude[accId] = { windows, at: Date.now(), status: info.status || '', overage: !!info.isUsingOverage };
    save(); changed();
  }
  function claudePlan(acc) {
    // อ่านเฉพาะชื่อแพ็กเกจจากไฟล์ล็อกอินของ claude (ไม่แตะ token)
    try {
      const dir = (acc && acc.dir) || path.join(os.homedir(), '.claude');
      const o = JSON.parse(fs.readFileSync(path.join(dir, '.credentials.json'), 'utf8')).claudeAiOauth || {};
      const tier = String(o.rateLimitTier || '').match(/max_(\d+)x/);
      const n = { max: 'Max', pro: 'Pro', team: 'Team', enterprise: 'Enterprise', free: 'Free' }[o.subscriptionType] || o.subscriptionType || '';
      return n ? n + (tier ? ` ${tier[1]}x` : '') : '';
    } catch { return ''; }
  }
  let checking = null;
  function checkClaude() {
    if (checking) return checking;
    const acc = D.accActive();
    checking = new Promise((resolve) => {
      let buf = '', got = false;
      const p = spawn('claude', ['-p', '--output-format', 'stream-json', '--verbose', '--model', 'haiku', '--no-session-persistence', '--tools', '""'],
        { cwd: os.tmpdir(), env: D.accEnv(acc), shell: true, windowsHide: true });
      const timer = setTimeout(() => { try { p.kill(); } catch {} }, 90000);
      p.stdin.end('Reply with one word: ok', 'utf8');
      p.stdout.setEncoding('utf8');
      p.stdout.on('data', (d) => {
        buf += d; let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1);
          try { const ev = JSON.parse(line); if (ev.type === 'rate_limit_event') { got = true; fromClaude(ev.rate_limit_info, acc.id); } } catch {}
        }
      });
      const end = () => { clearTimeout(timer); checking = null; resolve(got); };
      p.on('error', end); p.on('close', end);
    });
    return checking;
  }

  // ---------- ChatGPT (Codex) ----------
  const CODEX = path.join(os.homedir(), '.codex');
  let codexCache = null;
  function newestCodexFiles(n) {
    const out = [], root = path.join(CODEX, 'sessions');
    const kids = (d) => { try { return fs.readdirSync(d).sort().reverse(); } catch { return []; } };
    for (const y of kids(root)) for (const m of kids(path.join(root, y))) for (const d of kids(path.join(root, y, m))) {
      const dir = path.join(root, y, m, d);
      for (const f of kids(dir).filter((f) => f.endsWith('.jsonl'))) {
        try { out.push({ f: path.join(dir, f), t: fs.statSync(path.join(dir, f)).mtimeMs }); } catch {}
      }
      if (out.length >= n * 3) return out.sort((a, b) => b.t - a.t).slice(0, n);
    }
    return out.sort((a, b) => b.t - a.t).slice(0, n);
  }
  function readTail(file, bytes) {
    const fd = fs.openSync(file, 'r');
    try { const size = fs.fstatSync(fd).size, len = Math.min(size, bytes), b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, size - len); return b.toString('utf8'); }
    finally { fs.closeSync(fd); }
  }
  function codex() {
    if (codexCache && Date.now() - codexCache.read < 20000) return codexCache;
    const r = { read: Date.now(), windows: null, at: null, plan: '', until: null, checked: null };
    for (const { f, t } of newestCodexFiles(5)) {
      let lines; try { lines = readTail(f, 400 * 1024).split('\n').reverse(); } catch { continue; }
      for (const l of lines) {
        if (!l.includes('"rate_limits"')) continue;
        try {
          const j = JSON.parse(l), rl = (j.payload && j.payload.rate_limits) || j.rate_limits;
          if (!rl) continue;
          const win = (x) => (x ? { used: Math.round(Number(x.used_percent) || 0), resetsAt: ms(x.resets_at) || (x.resets_in_seconds ? t + x.resets_in_seconds * 1000 : null), minutes: x.window_minutes } : null);
          const ws = [win(rl.primary), win(rl.secondary)].filter(Boolean);
          r.windows = { five_hour: ws.find((w) => w.minutes && w.minutes <= 600) || null, seven_day: ws.find((w) => w.minutes && w.minutes > 600) || null };
          r.at = j.timestamp ? Date.parse(j.timestamp) : t;
          break;
        } catch {}
      }
      if (r.windows) break;
    }
    try {
      // แพ็กเกจ + วันหมดรอบ อยู่ในส่วน claims ของ id_token (ถอดอ่านในเครื่อง)
      const tok = JSON.parse(fs.readFileSync(path.join(CODEX, 'auth.json'), 'utf8')).tokens.id_token;
      const a = JSON.parse(Buffer.from(tok.split('.')[1], 'base64url').toString('utf8'))['https://api.openai.com/auth'] || {};
      r.plan = a.chatgpt_plan_type ? a.chatgpt_plan_type[0].toUpperCase() + a.chatgpt_plan_type.slice(1) : '';
      r.until = a.chatgpt_subscription_active_until ? Date.parse(a.chatgpt_subscription_active_until) : null;
      r.checked = a.chatgpt_subscription_last_checked ? Date.parse(a.chatgpt_subscription_last_checked) : null;
    } catch {}
    return (codexCache = r);
  }

  // ---------- วันต่ออายุ ----------
  // วันที่ตั้งไว้ผ่านไปแล้ว → เลื่อนทีละรอบ (เดือน/ปี) จนเป็นวันในอนาคต
  function nextRenew(date, cycle) {
    if (!date) return null;
    const d0 = new Date(date + 'T00:00:00'); if (isNaN(d0)) return null;
    const day = d0.getDate(), now = new Date(); now.setHours(0, 0, 0, 0);
    let y = d0.getFullYear(), m = d0.getMonth();
    const at = () => { const last = new Date(y, m + 1, 0).getDate(); return new Date(y, m, Math.min(day, last)); };
    let d = at();
    while (d < now) { if (cycle === 'year') y++; else { m++; if (m > 11) { m = 0; y++; } } d = at(); }
    return d.getTime();
  }
  function setRenew(engine, date, cycle) {
    if (!/^(claude|codex|agy|gemini)$/.test(engine)) throw new Error('ไม่รู้จัก AI นี้');
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('รูปแบบวันที่ไม่ถูก');
    if (date) U.renew[engine] = date; else delete U.renew[engine];
    if (cycle === 'year' || cycle === 'month') U.cycle[engine] = cycle;
    save(); changed(); return get();
  }

  // ---------- รวมส่งหน้าเว็บ ----------
  function fix(windows) {
    // เลยเวลารีเซ็ตแล้ว = เริ่มนับใหม่ (ยังไม่มีงานมาอัปเดตตัวเลข)
    const o = {};
    for (const [k, w] of Object.entries(windows || {})) {
      if (!w) { o[k] = null; continue; }
      o[k] = w.resetsAt && w.resetsAt < Date.now() ? { ...w, used: 0, reset: true, resetsAt: null } : { ...w };
    }
    return o;
  }
  function get() {
    const acc = D.accActive(), cu = U.claude[acc.id] || {}, cx = codex();
    const renew = (e, auto) => {
      const manual = U.renew[e];
      if (manual) return { at: nextRenew(manual, U.cycle[e]), date: manual, cycle: U.cycle[e] || 'month', source: 'manual' };
      if (auto) return { at: auto, date: '', cycle: 'month', source: 'account' };
      return null;
    };
    const lim = (e) => (D.engLimit[e] ? D.engLimit[e] : null);
    return {
      claude: { plan: claudePlan(acc), account: acc.name || '', windows: fix(cu.windows), at: cu.at || null, limitedAt: lim('claude'), renew: renew('claude'), canCheck: true, checking: !!checking },
      codex: { plan: cx.plan, windows: fix(cx.windows), at: cx.at, limitedAt: lim('codex'), renew: renew('codex', cx.until && cx.until > Date.now() ? cx.until : null), accountUntil: cx.until, accountChecked: cx.checked },
      agy: { plan: '', windows: null, at: null, limitedAt: lim('agy'), renew: renew('agy'), note: 'Antigravity ไม่บอกตัวเลขโควต้า — แสดงเวลาที่ติดลิมิตล่าสุดแทน' },
      gemini: { plan: '', windows: null, at: null, limitedAt: lim('gemini'), renew: renew('gemini') },
    };
  }
  return { fromClaude, checkClaude, get, setRenew, changed };
};
