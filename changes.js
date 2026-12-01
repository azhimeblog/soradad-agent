// ===== ไฟล์ที่แต่ละงานแก้ไป: ดูได้ว่าแก้อะไร · เทียบก่อน/หลัง · ย้อนกลับได้ =====
// เริ่มงาน (โหมดแก้ไฟล์/สิทธิ์เต็ม) → จดรายการไฟล์ในโฟลเดอร์งาน (ที่อยู่ · เวลาแก้ · ขนาด)
// ระหว่างงาน → น้องเปิดอ่านไฟล์ไหน (Claude ต้องอ่านก่อนแก้เสมอ) เก็บสำเนาไฟล์นั้นไว้ก่อน ถ้ายังไม่ถูกแก้ในงานนี้
// จบงาน → เทียบรายการใหม่ ได้ไฟล์ที่ เพิ่ม/แก้/ลบ เก็บใน t.changes · สำเนาอยู่ที่ data/changes/<งาน>/
const fs = require('fs');
const path = require('path');

const SKIP_DIRS = new Set(['node_modules', '.git', '.svn', '.hg', '__pycache__', '.venv', 'venv', '.next', '.nuxt', '.cache', '.pytest_cache', '.mypy_cache', 'dist', 'build', '.turbo', '.parcel-cache', '.office-attachments']);
const MAX_ENTRIES = 40000, MAX_DEPTH = 12, MAX_BACKUP = 5 * 1024 * 1024, MAX_TASK_BACKUP = 150 * 1024 * 1024, MAX_LIST = 300;
const KEEP_DAYS = 30;

module.exports = function ({ DATA_DIR }) {
  const ROOT = path.join(DATA_DIR, 'changes');
  const live = new Map(); // task id → { cwd, idx: Map(ที่อยู่ตัวเล็ก → [mtime, size, ที่อยู่จริง]), partial, backups: Map(abs → {n, existed, size}), bytes }
  const norm = (p) => path.resolve(p).toLowerCase();
  const dirOf = (id) => path.join(ROOT, String(id).replace(/[^a-z0-9_-]/gi, ''));

  function walk(root) {
    const idx = new Map(); let partial = false;
    const stack = [[root, 0]];
    while (stack.length) {
      const [dir, depth] = stack.pop();
      let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
      for (const e of ents) {
        if (idx.size >= MAX_ENTRIES) { partial = true; break; }
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('$')) { if (depth < MAX_DEPTH) stack.push([full, depth + 1]); else partial = true; } continue; }
        if (!e.isFile()) continue;
        try { const st = fs.statSync(full); idx.set(full.toLowerCase(), [Math.round(st.mtimeMs), st.size, full]); } catch {}
      }
      if (partial && idx.size >= MAX_ENTRIES) break;
    }
    return { idx, partial };
  }
  const inside = (root, p) => { const r = norm(root), q = norm(p); return q === r || q.startsWith(r + path.sep); };
  const isDataPath = (p) => inside(DATA_DIR, p);

  // ---- เริ่มงาน ----
  function begin(t) {
    if (!t || t.mode === 'read' || t.mode === 'plan' || !t.cwd) return;
    try {
      const t0 = Date.now();
      const { idx, partial } = walk(t.cwd);
      live.set(t.id, { cwd: t.cwd, idx, partial, backups: new Map(), bytes: 0, ms: Date.now() - t0 });
    } catch {}
  }

  // ---- ระหว่างงาน: เห็นน้องใช้เครื่องมือกับไฟล์ ----
  function onTool(t, name, input) {
    const L = live.get(t.id); if (!L || !input) return;
    const fp = input.file_path || input.notebook_path || input.path;
    if (!fp || typeof fp !== 'string') return;
    if (!/^(Read|Edit|MultiEdit|Write|NotebookEdit)$/.test(name)) return;
    let abs; try { abs = path.resolve(L.cwd, fp); } catch { return; }
    const key = norm(abs);
    if (L.backups.has(key) || isDataPath(abs)) return;
    let st = null; try { st = fs.statSync(abs); } catch {}
    if (!st) { if (name !== 'Read') L.backups.set(key, { abs, existed: false }); return; } // ไฟล์ใหม่ — ไม่มีของเดิมให้เก็บ
    if (!st.isFile()) return;
    // เก็บสำเนาเฉพาะไฟล์ที่ยังไม่ถูกแก้ในงานนี้ (ในโฟลเดอร์งานเทียบกับรายการตอนเริ่ม · นอกโฟลเดอร์เก็บตอนเปิดอ่านเท่านั้น)
    const before = L.idx.get(key);
    if (inside(L.cwd, abs)) { if (!before || before[0] !== Math.round(st.mtimeMs) || before[1] !== st.size) return; }
    else if (name !== 'Read') return;
    if (st.size > MAX_BACKUP || L.bytes + st.size > MAX_TASK_BACKUP) return;
    try {
      const d = path.join(dirOf(t.id), 'b'); fs.mkdirSync(d, { recursive: true });
      const n = L.backups.size + 1;
      fs.copyFileSync(abs, path.join(d, String(n)));
      L.backups.set(key, { abs, existed: true, n, size: st.size, mtime: Math.round(st.mtimeMs) });
      L.bytes += st.size;
    } catch {}
  }

  // ---- จบงาน: เทียบแล้วสรุปรายการ ----
  function end(t) {
    const L = live.get(t.id); if (!L) return;
    live.delete(t.id);
    const out = [];
    const rel = (abs) => (inside(L.cwd, abs) ? path.relative(L.cwd, abs) : abs);
    const bk = (abs) => L.backups.get(norm(abs));
    const stamp = (abs) => { try { const s = fs.statSync(abs); return [Math.round(s.mtimeMs), s.size]; } catch { return null; } };
    try {
      const after = walk(L.cwd);
      for (const [key, [m, s, abs]] of after.idx) {
        if (isDataPath(abs)) continue;
        const b = L.idx.get(key);
        if (!b) out.push({ k: 'add', abs, p: rel(abs), am: m, as: s });
        else if (b[0] !== m || b[1] !== s) out.push({ k: 'mod', abs, p: rel(abs), am: m, as: s, bs: b[1] });
      }
      for (const [key, [, s, abs]] of L.idx) if (!after.idx.has(key) && !isDataPath(abs) && !(after.partial && fs.existsSync(abs))) out.push({ k: 'del', abs, p: rel(abs), bs: s });
      // ไฟล์นอกโฟลเดอร์งานที่น้องแตะผ่านเครื่องมือ
      for (const [, b] of L.backups) {
        if (inside(L.cwd, b.abs)) continue;
        const now = stamp(b.abs);
        if (!b.existed && now) out.push({ k: 'add', abs: b.abs, p: b.abs, am: now[0], as: now[1] });
        else if (b.existed && !now) out.push({ k: 'del', abs: b.abs, p: b.abs, bs: b.size });
        else if (b.existed && now && (now[0] !== b.mtime || now[1] !== b.size)) out.push({ k: 'mod', abs: b.abs, p: b.abs, am: now[0], as: now[1], bs: b.size });
      }
    } catch {}
    for (const c of out) { const b = bk(c.abs); if (b && b.existed) c.b = b.n; }
    out.sort((a, b) => a.p.localeCompare(b.p));
    t.changes = out.slice(0, MAX_LIST);
    t.changesMore = Math.max(0, out.length - MAX_LIST);
    t.changesPartial = L.partial || undefined;
    // ไม่มีอะไรเปลี่ยน → ลบสำเนาทิ้ง
    const used = new Set(t.changes.map((c) => c.b).filter(Boolean));
    try {
      const d = path.join(dirOf(t.id), 'b');
      if (!used.size) fs.rmSync(dirOf(t.id), { recursive: true, force: true });
      else for (const f of fs.readdirSync(d)) if (!used.has(Number(f))) fs.rmSync(path.join(d, f), { force: true });
    } catch {}
  }

  // ---- เทียบก่อน/หลัง ----
  const isText = (buf) => buf.length <= 600 * 1024 && !buf.subarray(0, 8192).includes(0);
  function diff(t, i) {
    const c = (t.changes || [])[i]; if (!c) throw new Error('ไม่พบไฟล์นี้ในงาน');
    let before = null, after = null;
    if (c.b) try { before = fs.readFileSync(path.join(dirOf(t.id), 'b', String(c.b))); } catch {}
    try { after = fs.readFileSync(c.abs); } catch {}
    const r = { p: c.p, k: c.k, undone: !!c.undone, hasBefore: !!before, exists: !!after };
    if ((before && !isText(before)) || (after && !isText(after))) { r.binary = true; return r; }
    r.before = before ? before.toString('utf8') : null;
    r.after = after ? after.toString('utf8') : null;
    const now = after ? [Math.round(fs.statSync(c.abs).mtimeMs), after.length] : null;
    r.changedSince = c.k !== 'del' && !!now && (now[0] !== c.am || now[1] !== c.as);
    return r;
  }

  // ---- ย้อนกลับ ----
  // แก้ → เอาสำเนาเดิมกลับมา · ลบ → กู้คืน · เพิ่ม → ย้ายไฟล์ใหม่ไปเก็บ (ไม่ลบทิ้งถาวร)
  // ของที่อยู่ในไฟล์ตอนนี้ถูกเก็บไว้ที่ data/changes/<งาน>/undone/ ก่อนทับเสมอ
  function undo(t, i, force) {
    const c = (t.changes || [])[i]; if (!c) throw new Error('ไม่พบไฟล์นี้ในงาน');
    if (c.undone) throw new Error('ย้อนไฟล์นี้ไปแล้ว');
    if (c.k !== 'add' && !c.b) throw new Error('ไม่มีสำเนาเดิมของไฟล์นี้ (แก้ผ่านคำสั่ง หรือไฟล์ใหญ่เกิน) — ย้อนให้อัตโนมัติไม่ได้');
    let now = null; try { const s = fs.statSync(c.abs); now = [Math.round(s.mtimeMs), s.size]; } catch {}
    if (!force && c.k !== 'del' && now && (now[0] !== c.am || now[1] !== c.as)) throw Object.assign(new Error('ไฟล์นี้ถูกแก้อีกหลังงานจบ — ถ้าย้อนจะทับของที่แก้ทีหลังด้วย'), { code: 409 });
    if (!force && c.k === 'del' && now) throw Object.assign(new Error('มีไฟล์ชื่อนี้อยู่แล้ว — ถ้ากู้คืนจะทับไฟล์นั้น'), { code: 409 });
    const ud = path.join(dirOf(t.id), 'undone'); fs.mkdirSync(ud, { recursive: true });
    if (now) fs.copyFileSync(c.abs, path.join(ud, `${i}-${path.basename(c.abs)}`));
    if (c.k === 'add') { if (now) fs.rmSync(c.abs, { force: true }); }
    else { fs.mkdirSync(path.dirname(c.abs), { recursive: true }); fs.copyFileSync(path.join(dirOf(t.id), 'b', String(c.b)), c.abs); }
    c.undone = Date.now();
    return c;
  }

  // ---- ล้างสำเนาเก่า (งานที่ไม่มีแล้ว หรือเก่ากว่า 30 วัน) ----
  function prune(taskIds) {
    let ds; try { ds = fs.readdirSync(ROOT); } catch { return; }
    const keep = new Set(taskIds);
    for (const d of ds) {
      const full = path.join(ROOT, d);
      try { if (!keep.has(d) || Date.now() - fs.statSync(full).mtimeMs > KEEP_DAYS * 864e5) fs.rmSync(full, { recursive: true, force: true }); } catch {}
    }
  }

  return { begin, onTool, end, diff, undo, prune, active: (id) => live.has(id) };
};
