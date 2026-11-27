// Office Agent — เซิร์ฟเวอร์ในเครื่อง (ไม่ต้องติดตั้งแพ็กเกจเพิ่ม)
// รัน: node server.js   แล้วเปิด http://localhost:4777
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const crypto = require('crypto');

const os = require('os');
const PORT = Number(process.env.PORT) || 4777;
const APP_DIR = __dirname;
// ค่าเริ่มต้น: ทั้ง Desktop (ทุกโฟลเดอร์งาน = 1 ห้อง)
const DESKTOP = path.join(os.homedir(), 'Desktop');
const ROOT = path.resolve(process.env.OFFICE_ROOT || (fs.existsSync(DESKTOP) ? DESKTOP : path.join(APP_DIR, '..')));
const PROJECTS_DIR = path.join(os.homedir(), '.claude', 'projects');
// แอปที่ติดตั้งแล้ว (Electron) ส่ง OFFICE_DATA = %APPDATA%\Office Agent\data เพราะเขียนไฟล์ในโฟลเดอร์โปรแกรมไม่ได้
const DATA_DIR = path.resolve(process.env.OFFICE_DATA || path.join(APP_DIR, 'data'));
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');
const PUBLIC = path.join(APP_DIR, 'public');
fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- tasks store ----------
let tasks = [];
try { tasks = JSON.parse(fs.readFileSync(TASKS_FILE, 'utf8')); } catch {}
for (const t of tasks) {
  if (t.status === 'running') { t.status = 'error'; t.error = 'เซิร์ฟเวอร์ถูกปิดระหว่างทำงาน'; }
  // งานเก่าเก็บ room แบบอิง user-flow — แปลงเป็นอิงโฟลเดอร์ออฟฟิศปัจจุบัน
  if (!t.cwd) t.cwd = path.resolve(APP_DIR, '..', t.room || '');
  if (!String(t.room || '').startsWith('@')) t.room = roomIdOf(t.cwd) ?? t.room;
}
// แผนกเสมือน = บทบาทที่ทำงานในโฟลเดอร์ย่อย เช่น ทีมวิดีโอใน runathome/shorts (ตั้งค่าใน data/departments.json)
const DEPTS_FILE = path.join(DATA_DIR, 'departments.json');
const DEFAULT_DEPTS = [
  { id: '@video-idea', name: 'วิดีโอ · ไอเดีย & สคริปต์', path: 'runathome/shorts', kind: 'video',
    role: 'ฝ่ายไอเดียและสคริปต์ของทีมวิดีโอ Shorts: เลือกหัวข้อจากบทความ/สินค้าในเว็บ เขียน hook 3 วินาทีแรก สคริปต์ไม่เกิน 60 วินาที และแคปชั่น ใช้รูปแบบเดียวกับไฟล์ YOUTUBE-SHORTS.md และ HANDOFF-riso-clips.md ที่มีอยู่' },
  { id: '@video-edit', name: 'วิดีโอ · ตัดต่อ & เรนเดอร์', path: 'runathome/shorts', kind: 'video', chats: true,
    role: 'ฝ่ายตัดต่อและเรนเดอร์ของทีมวิดีโอ Shorts: สร้างคลิปแนวตั้ง 9:16 ตามโครงคลิปเดิมในโฟลเดอร์นี้ (แต่ละคลิปมีโฟลเดอร์ของตัวเองและ renders/) เช็คความยาวและขนาดด้วย ffprobe และอัปเดตสถานะใน HANDOFF-riso-clips.md' },
  { id: '@video-upload', name: 'วิดีโอ · อัปโหลด YouTube', path: 'runathome/shorts', kind: 'video',
    role: 'ฝ่ายอัปโหลด YouTube Shorts: ห้ามอัปโหลดเองเด็ดขาด หน้าที่คือเตรียมคลิปที่พร้อมโพสต์ให้คนอนุมัติ โดยสร้างไฟล์ JSON หนึ่งไฟล์ต่อหนึ่งคลิปในโฟลเดอร์ .office-uploads/ (สร้างโฟลเดอร์ถ้ายังไม่มี) รูปแบบ {"file":"<path ของ mp4 เทียบกับโฟลเดอร์นี้>","title":"<ไม่เกิน 100 ตัวอักษร มี #Shorts>","description":"<คำอธิบาย + ลิงก์บทความ + แฮชแท็ก>","tags":["..."],"privacy":"private"} ใช้ข้อความจาก YOUTUBE-SHORTS.md ถ้ามี และข้ามคลิปที่สถานะใน HANDOFF ยังไม่พร้อมโพสต์' },
];
function loadDepts() {
  let d; try { d = JSON.parse(fs.readFileSync(DEPTS_FILE, 'utf8')); } catch { d = null; }
  if (!Array.isArray(d)) d = DEFAULT_DEPTS.filter((x) => fs.existsSync(path.join(ROOT, x.path)));
  return d.filter((x) => x && /^@[a-z0-9_-]+$/i.test(x.id) && x.path);
}
var DEPTS = [];
DEPTS = loadDepts();
function roomPath(id) {
  if (id && id.startsWith('@')) { const d = DEPTS.find((x) => x.id === id); if (!d) throw new Error('ไม่พบแผนก'); return d.path; }
  return id || '';
}
function roomIdOf(cwd) {
  const rel = path.relative(ROOT, path.resolve(cwd));
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const relU = rel.split(path.sep).join('/');
  const d = (DEPTS || []).filter((x) => x.chats).find((x) => relU === x.path || relU.startsWith(x.path + '/'));
  if (d) return d.id;
  return rel.split(path.sep)[0] || '';
}
const procs = new Map();
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.writeFile(TASKS_FILE, JSON.stringify(tasks.slice(-300), null, 1), () => {});
  }, 400);
}

// ---------- SSE ----------
const clients = new Set();
function broadcast(obj) {
  const msg = `data: ${JSON.stringify(obj)}\n\n`;
  for (const res of clients) res.write(msg);
}

// ---------- fs helpers ----------
const HIDE = new Set(['__pycache__', 'node_modules', '.git', 'desktop.ini', 'vendor', 'dist', 'build', '.next']);
function hidden(name, full) {
  return name.startsWith('.') || name.startsWith('~$') || HIDE.has(name) || full === APP_DIR;
}
function safe(rel) {
  const p = path.resolve(ROOT, rel || '');
  if (p !== ROOT && !p.startsWith(ROOT + path.sep)) throw new Error('path นอกโฟลเดอร์ออฟฟิศ');
  return p;
}
function relOf(full) { return path.relative(ROOT, full).split(path.sep).join('/'); }

function walkStats(dir, depth, acc) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (hidden(e.name, full)) continue;
    if (e.isDirectory()) { acc.dirs++; if (depth > 0 && acc.files < 5000) walkStats(full, depth - 1, acc); }
    else {
      let st; try { st = fs.statSync(full); } catch { continue; }
      acc.files++; acc.size += st.size;
      if (st.mtimeMs > acc.last) { acc.last = st.mtimeMs; acc.lastFile = relOf(full); }
      if (Date.now() - st.mtimeMs < 864e5) acc.recent++;
    }
  }
  return acc;
}
// ---------- บัญชี Claude หลายบัญชี (แต่ละบัญชี = โฟลเดอร์ตั้งค่า CLAUDE_CONFIG_DIR ของตัวเอง) ----------
// บัญชีหลัก = ~/.claude เดิม · บัญชีเพิ่ม = ~/.claude-accounts/<id> (ล็อกอินเองครั้งแรกในหน้าต่าง Terminal ที่แอปเปิดให้)
const ACC_FILE = path.join(DATA_DIR, 'accounts.json');
const ACC_ROOT = path.join(os.homedir(), '.claude-accounts');
let accounts = { active: 'default', autoSwitch: true, list: [{ id: 'default', name: 'บัญชีหลัก', dir: '' }] };
try { const a = JSON.parse(fs.readFileSync(ACC_FILE, 'utf8')); if (a && Array.isArray(a.list) && a.list.length) accounts = { ...accounts, ...a }; } catch {}
const saveAccounts = () => fs.writeFileSync(ACC_FILE, JSON.stringify(accounts, null, 1));
const accById = (id) => accounts.list.find((a) => a.id === id) || accounts.list[0];
const accActive = () => accById(accounts.active);
const accDir = (a) => a.dir || path.join(os.homedir(), '.claude');
const accProjects = (a) => path.join(accDir(a), 'projects');
function accEnv(a) {
  const env = { ...process.env };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  if (a.dir) env.CLAUDE_CONFIG_DIR = a.dir; else delete env.CLAUDE_CONFIG_DIR;
  return env;
}
function accInfo(a) {
  const loggedIn = fs.existsSync(path.join(accDir(a), '.credentials.json'));
  let email = '', plan = '';
  try { const j = JSON.parse(fs.readFileSync(a.dir ? path.join(a.dir, '.claude.json') : path.join(os.homedir(), '.claude.json'), 'utf8')); email = (j.oauthAccount || {}).emailAddress || ''; plan = (j.oauthAccount || {}).planDisplayName || ''; } catch {}
  return { id: a.id, name: a.name, loggedIn, email, plan, limit: a.limit || null, active: a.id === accounts.active };
}
const accountsPublic = () => ({ active: accounts.active, autoSwitch: accounts.autoSwitch !== false, list: accounts.list.map(accInfo) });
const isLimitMsg = (s) => /hit your .*limit|usage limit|limit reached|limit · resets|rate.?limit/i.test(String(s || ''));
// เปิดหน้าต่าง Terminal ของบัญชีนั้น (ใช้ล็อกอิน) — ค่า env ส่งตรง ไม่ต่อเป็นสตริงคำสั่ง
function openAccountTerminal(a, cmd = 'claude auth login') {
  fs.mkdirSync(accDir(a), { recursive: true });
  spawn('cmd.exe', ['/c', 'start', '"Claude login"', 'cmd.exe', '/k', cmd], { cwd: ROOT, env: accEnv(a), detached: true, windowsHide: false, windowsVerbatimArguments: true }).unref();
}
// ให้บัญชีปลายทางมีไฟล์แชทเดิม ก่อน --resume (แชทอยู่ในโฟลเดอร์ projects ของบัญชีที่เริ่มแชท)
function ensureTranscript(id, a) {
  const src = chatFile(id);
  const dst = path.join(accProjects(a), path.basename(path.dirname(src)), id + '.jsonl');
  if (path.resolve(src) === path.resolve(dst)) return;
  let copy = true;
  try { copy = fs.statSync(src).mtimeMs > fs.statSync(dst).mtimeMs; } catch {}
  if (copy) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
}
function markLimit(accId, msg) {
  const a = accounts.list.find((x) => x.id === accId); if (!a) return;
  a.limit = { msg: String(msg).slice(0, 200), at: Date.now() };
  // สลับอัตโนมัติไปบัญชีอื่นที่ล็อกอินแล้วและยังไม่ติดลิมิต
  if (accounts.autoSwitch !== false && accounts.active === accId) {
    const next = accounts.list.find((x) => x.id !== accId && accInfo(x).loggedIn && !x.limit);
    if (next) { accounts.active = next.id; broadcast({ type: 'accountSwitched', from: a.name, to: next.name }); }
  }
  saveAccounts(); broadcast({ type: 'accounts', accounts: accountsPublic() });
}
function clearLimit(accId) {
  const a = accounts.list.find((x) => x.id === accId);
  if (a && a.limit) { delete a.limit; saveAccounts(); broadcast({ type: 'accounts', accounts: accountsPublic() }); }
}

// ตอนเปิดเซิร์ฟเวอร์: ถ้างานล่าสุด (3 วัน) ของบัญชีไหนจบด้วยข้อความติดลิมิต → ทำเครื่องหมายไว้ก่อน
{
  const lt = [...tasks].reverse().find((t) => t.endedAt && Date.now() - t.endedAt < 3 * 864e5 && (t.status === 'done' || isLimitMsg(t.error)));
  if (lt && lt.status === 'error') { const a = accById(lt.account || 'default'); if (!a.limit) a.limit = { msg: String(lt.error).slice(0, 200), at: lt.endedAt }; }
}

// ---------- ชื่อออฟฟิศ + สีตัวละครที่ปรับเอง (data/office.json) ----------
const OFFICE_FILE = path.join(DATA_DIR, 'office.json');
let office = { name: '', charStyle: {} };
try { office = { ...office, ...JSON.parse(fs.readFileSync(OFFICE_FILE, 'utf8')) }; } catch {}
const saveOffice = () => fs.writeFileSync(OFFICE_FILE, JSON.stringify(office, null, 1));
const HEX = /^#[0-9a-f]{6}$/i;
function setCharStyle(idx, style) {
  if (!Number.isInteger(idx) || idx < 0 || idx > 200) throw new Error('ตัวละครไม่ถูกต้อง');
  if (!style) { delete office.charStyle[idx]; saveOffice(); return; }
  const clean = {};
  for (const k of ['accent', 'shirt', 'pants', 'hair', 'skin', 'body']) if (HEX.test(String(style[k] || ''))) clean[k] = String(style[k]).toLowerCase();
  if (Object.keys(clean).length) office.charStyle[idx] = clean; else delete office.charStyle[idx];
  saveOffice();
}

// โฟลเดอร์เก็บไฟล์แนบ = ในโฟลเดอร์ที่งานจะทำจริง (งาน/แชท/ห้อง) เพื่อให้ claude อ่านได้โดยไม่ต้องขอสิทธิ์นอกโฟลเดอร์
const runs = new Map(); // คำสั่งที่รันจากแชท: id -> { status, out, code }
const STAGE_DIR =path.join(DATA_DIR, 'attach-staging'); // ที่พักไฟล์แนบของคำสั่งหลายแผนก
function attachDir(target) {
  const i = target.indexOf(':'), k = target.slice(0, i), id = target.slice(i + 1);
  if (k === 'stage') {
    // ล้างไฟล์ที่พักเก่ากว่า 3 วัน
    try { for (const f of fs.readdirSync(STAGE_DIR)) { const fp = path.join(STAGE_DIR, f); if (Date.now() - fs.statSync(fp).mtimeMs > 3 * 864e5) fs.rmSync(fp, { force: true }); } } catch {}
    return STAGE_DIR;
  }
  let cwd;
  if (k === 'task') { const t = tasks.find((x) => x.id === id); if (!t) throw new Error('ไม่พบงาน'); cwd = t.cwd; }
  else if (k === 'chat') { const c = chats().find((x) => x.id === id); if (!c) throw new Error('ไม่พบแชท'); cwd = c.cwd; }
  else if (k === 'room') cwd = safe(roomPath(id));
  else throw new Error('ไม่รู้ว่าจะแนบไว้ที่ไหน');
  const full = safe(path.relative(ROOT, cwd)); // กันออกนอกโฟลเดอร์ออฟฟิศ
  return path.join(full, '.office-attachments');
}

// ---------- ห้องที่ซ่อนจากออฟฟิศ (โฟลเดอร์จริงยังอยู่) ----------
const HIDDEN_FILE = path.join(DATA_DIR, 'hidden-rooms.json');
let hiddenRooms = new Set();
try { hiddenRooms = new Set(JSON.parse(fs.readFileSync(HIDDEN_FILE, 'utf8'))); } catch {}
function setHidden(id, on) {
  if (!id) throw new Error('ซ่อนห้องหลักไม่ได้');
  if (on) hiddenRooms.add(id); else hiddenRooms.delete(id);
  fs.writeFileSync(HIDDEN_FILE, JSON.stringify([...hiddenRooms], null, 1));
  roomsCache.at = 0;
}
// ย้ายโฟลเดอร์ไป Recycle Bin (กู้คืนได้) — path ส่งผ่าน env ไม่ต่อเป็นสตริงคำสั่ง
function trashFolder(full) {
  return new Promise((resolve, reject) => {
    const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($env:OA_TRASH_PATH, 'OnlyErrorDialogs', 'SendToRecycleBin')"],
      { env: { ...process.env, OA_TRASH_PATH: full }, windowsHide: true });
    let err = '';
    ps.stderr.on('data', (d) => { err += d; });
    ps.on('error', reject);
    ps.on('close', (code) => (code === 0 && !fs.existsSync(full) ? resolve() : reject(new Error(err.trim().split('\n')[0] || 'ย้ายไปถังขยะไม่สำเร็จ (อาจมีไฟล์เปิดค้างอยู่)'))));
  });
}
async function trashRoom(id, confirmName) {
  if (!id || id.startsWith('@')) throw new Error('ลบได้เฉพาะโฟลเดอร์จริงบน Desktop');
  if (/[\\/]/.test(id) || id.startsWith('.')) throw new Error('ชื่อห้องไม่ถูกต้อง');
  if (confirmName !== id) throw new Error('พิมพ์ชื่อโฟลเดอร์ไม่ตรง ยกเลิกการลบ');
  const full = safe(id);
  if (!fs.existsSync(full) || !fs.statSync(full).isDirectory()) throw new Error('ไม่พบโฟลเดอร์');
  if (APP_DIR === full || APP_DIR.startsWith(full + path.sep)) throw new Error('โฟลเดอร์นี้มีตัวแอปออฟฟิศอยู่ข้างใน ลบไม่ได้');
  if (tasks.some((t) => t.status === 'running' && (t.room === id || String(t.cwd || '').startsWith(full)))) throw new Error('มีงานกำลังทำอยู่ในห้องนี้ รอให้เสร็จก่อน');
  await trashFolder(full);
  hiddenRooms.delete(id);
  fs.writeFileSync(HIDDEN_FILE, JSON.stringify([...hiddenRooms], null, 1));
  roomsCache.at = 0;
}

let roomsCache = { at: 0, data: null };
function rooms() {
  if (roomsCache.data && Date.now() - roomsCache.at < 15000) return roomsCache.data;
  roomsCache = { at: Date.now(), data: scanRooms() };
  return roomsCache.data;
}
function scanRooms() {
  const out = [];
  const rootStats = walkStats(ROOT, 0, { files: 0, dirs: 0, size: 0, last: 0, recent: 0, lastFile: '' });
  out.push({ id: '', name: path.basename(ROOT) === 'Desktop' ? 'ล็อบบี้ Desktop' : 'ห้องหลัก', folder: path.basename(ROOT), isRoot: true, ...rootStats });
  let entries = [];
  try { entries = fs.readdirSync(ROOT, { withFileTypes: true }); } catch {}
  for (const e of entries) {
    const full = path.join(ROOT, e.name);
    if (!e.isDirectory() || hidden(e.name, full) || hiddenRooms.has(e.name)) continue;
    out.push({ id: e.name, name: e.name, folder: e.name, ...walkStats(full, 3,{ files: 0, dirs: 0, size: 0, last: 0, recent: 0, lastFile: '' }) });
  }
  DEPTS = loadDepts();
  for (const d of DEPTS) {
    if (hiddenRooms.has(d.id)) continue;
    let full; try { full = safe(d.path); if (!fs.statSync(full).isDirectory()) continue; } catch { continue; }
    out.push({ id: d.id, name: d.name, folder: d.path, path: d.path, virtual: true, kind: d.kind || '', role: d.role || '', ...walkStats(full, 2, { files: 0, dirs: 0, size: 0, last: 0, recent: 0, lastFile: '' }) });
  }
  assignAgents(out);
  return out;
}

// ---------- ตัวละครประจำห้อง (ห้องละตัว ไม่ซ้ำ จำไว้ใน data/agents.json) ----------
const { ROSTER } = require('./public/characters.js');
const AGENTS_FILE = path.join(DATA_DIR, 'agents.json');
let agentMap = {};
try { agentMap = JSON.parse(fs.readFileSync(AGENTS_FILE, 'utf8')); } catch {}
function assignAgents(rooms) {
  let changed = false;
  const ids = new Set(rooms.map(r => r.id));
  const used = new Map(); // idx -> room
  for (const r of rooms) if (agentMap[r.id] != null && ROSTER[agentMap[r.id]]) used.set(agentMap[r.id], r.id);
  const pending = rooms.filter(r => agentMap[r.id] == null || !ROSTER[agentMap[r.id]]);
  for (const r of pending) {
    let idx = -1;
    if (r.isRoot && !used.has(0)) idx = 0;
    if (idx < 0) idx = ROSTER.findIndex((a, i) => i > 0 && !used.has(i) && new RegExp(a.keys, 'i').test(r.name));
    if (idx < 0) idx = ROSTER.findIndex((a, i) => i > 0 && !used.has(i));
    if (idx < 0) { // ห้องมากกว่าจำนวนตัวละคร — ใช้ตัวที่ซ้ำน้อยสุด
      const count = ROSTER.map((_, i) => [...Object.entries(agentMap)].filter(([k, v]) => ids.has(k) && v === i).length);
      idx = count.indexOf(Math.min(...count.slice(1)), 1);
    }
    agentMap[r.id] = idx; used.set(idx, r.id); changed = true;
  }
  for (const r of rooms) r.agentIdx = agentMap[r.id];
  if (changed) fs.writeFile(AGENTS_FILE, JSON.stringify(agentMap, null, 1), () => {});
}
function setAgent(room, idx) {
  if (!ROSTER[idx]) throw new Error('ไม่มีตัวละครนี้');
  const cur = rooms();
  if (!cur.some(r => r.id === room)) throw new Error('ไม่พบห้อง');
  // ถ้าตัวนี้อยู่ห้องอื่น ให้สลับกัน
  const other = cur.find(r => r.id !== room && agentMap[r.id] === idx);
  if (other) agentMap[other.id] = agentMap[room];
  agentMap[room] = idx;
  fs.writeFileSync(AGENTS_FILE, JSON.stringify(agentMap, null, 1));
  roomsCache.at = 0;
}
function list(rel) {
  const dir = safe(rel);
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (hidden(e.name, full)) continue;
    let st; try { st = fs.statSync(full); } catch { continue; }
    out.push({ name: e.name, path: relOf(full), type: e.isDirectory() ? 'dir' : 'file', size: st.size, mtime: st.mtimeMs, ext: path.extname(e.name).slice(1).toLowerCase() });
  }
  out.sort((a, b) => (a.type === b.type ? b.mtime - a.mtime : a.type === 'dir' ? -1 : 1));
  return out;
}

const MIME = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8', md: 'text/plain; charset=utf-8', txt: 'text/plain; charset=utf-8', csv: 'text/plain; charset=utf-8',
  py: 'text/plain; charset=utf-8', log: 'text/plain; charset=utf-8', xml: 'text/plain; charset=utf-8', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', pdf: 'application/pdf',
  mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', ico: 'image/x-icon',
};

// ---------- แชท Claude Code ทุกแชทในเครื่อง (อ่านอย่างเดียว) ----------
// อ่านจาก ~/.claude/projects/*/<session>.jsonl  — เฉพาะส่วนท้ายไฟล์เพื่อความเร็ว
const chatCache = new Map(); // file -> { key, data }
function readSlice(file, size, fromEnd) {
  const fd = fs.openSync(file, 'r');
  try {
    const st = fs.fstatSync(fd);
    const len = Math.min(size, st.size);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, fromEnd ? st.size - len : 0);
    let lines = buf.toString('utf8').split('\n');
    if (fromEnd && len < st.size) lines = lines.slice(1); else if (!fromEnd && len < st.size) lines = lines.slice(0, -1);
    const out = [];
    for (const l of lines) { if (!l.trim()) continue; try { out.push(JSON.parse(l)); } catch {} }
    return out;
  } finally { fs.closeSync(fd); }
}
function cleanText(s) {
  return String(s || '')
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .replace(/<(command-[a-z-]+|local-command-[a-z-]+|session-mentions|pasted_content)[^>]*>[\s\S]*?<\/\1>/g, '')
    .replace(/<\/?[a-z_-]+>/g, '')
    .trim();
}
function msgParts(j) {
  const c = j.message && j.message.content;
  if (typeof c === 'string') return [{ type: 'text', text: c }];
  return Array.isArray(c) ? c : [];
}
function parseChat(file, st) {
  const tail = readSlice(file, 600 * 1024, true);
  let head = null;
  const d = { id: path.basename(file, '.jsonl'), file, mtime: st.mtimeMs, size: st.size, title: '', cwd: '', entry: '', lastPrompt: '', cost: null, lastText: '', state: 'idle', lastTool: '' };
  let lastKind = null, lastKindTs = 0;
  for (const j of tail) {
    if (j.type === 'custom-title' || j.type === 'agent-name') d.title = j.customTitle || j.agentName || d.title;
    if (j.type === 'last-prompt') d.lastPrompt = cleanText(j.lastPrompt);
    if (j.type === 'cost-state') d.cost = j.totalCostUSD;
    if (j.cwd) d.cwd = j.cwd;
    if (j.entrypoint) d.entry = j.entrypoint;
    if (j.isSidechain) continue;
    if (j.type === 'assistant') {
      const parts = msgParts(j);
      const txt = parts.filter(p => p.type === 'text').map(p => p.text).join('\n').trim();
      if (txt) d.lastText = txt;
      const tool = parts.find(p => p.type === 'tool_use');
      if (tool) d.lastTool = tool.name;
      lastKind = j.message.stop_reason === 'end_turn' && !tool ? 'end' : 'busy';
      lastKindTs = Date.parse(j.timestamp) || 0;
    } else if (j.type === 'user') {
      const parts = msgParts(j);
      const isPrompt = parts.some(p => p.type === 'text') && !parts.some(p => p.type === 'tool_result');
      if (isPrompt && !d.lastPrompt) d.lastPrompt = cleanText(parts.filter(p => p.type === 'text').map(p => p.text).join('\n'));
      lastKind = 'busy'; lastKindTs = Date.parse(j.timestamp) || 0;
    } else if (j.type === 'system' && j.subtype === 'stop_hook_summary') {
      lastKind = 'end'; lastKindTs = Date.parse(j.timestamp) || 0;
    }
  }
  if (!d.cwd || !d.title) {
    head = readSlice(file, 64 * 1024, false);
    for (const j of head) {
      if (!d.cwd && j.cwd) d.cwd = j.cwd;
      if (!d.entry && j.entrypoint) d.entry = j.entrypoint;
      if (!d.title && j.type === 'user') { const t = cleanText(msgParts(j).filter(p => p.type === 'text').map(p => p.text).join(' ')); if (t) d.title = t.slice(0, 60); }
    }
  }
  const age = Date.now() - st.mtimeMs;
  if (lastKind === 'busy' && age < 3 * 60e3) d.state = 'working';
  else if (lastKind === 'end' && age < 60 * 60e3) d.state = 'waiting'; // เพิ่งตอบเสร็จ รอคุณสั่งต่อ
  else d.state = 'idle';
  d.lastText = cleanText(d.lastText).slice(-600);
  d.lastPrompt = d.lastPrompt.slice(0, 300);
  d.lastAt = lastKindTs || st.mtimeMs;
  return d;
}
function chats() {
  const out = [];
  let dirs = [];
  // อ่านแชทจากทุกบัญชี (แชทเดียวกันที่ถูกคัดลอกไปอีกบัญชี → เก็บอันที่ใหม่กว่า)
  for (const acc of accounts.list) {
    const PD = accProjects(acc);
    try { dirs = fs.readdirSync(PD, { withFileTypes: true }).filter(e => e.isDirectory()).map((e) => ({ name: e.name, PD, acc: acc.id })); } catch { continue; }
    chatsIn(dirs, out);
  }
  const best = new Map();
  for (const c of out) { const b = best.get(c.id); if (!b || c.mtime > b.mtime) best.set(c.id, c); }
  const list = [...best.values()];
  list.sort((a, b) => b.mtime - a.mtime);
  return list;
}
function chatsIn(dirs, out) {
  const since = Date.now() - 14 * 864e5;
  for (const dir of dirs) {
    let files = [];
    try { files = fs.readdirSync(path.join(dir.PD, dir.name)).filter(f => f.endsWith('.jsonl')); } catch { continue; }
    for (const f of files) {
      const file = path.join(dir.PD, dir.name, f);
      let st; try { st = fs.statSync(file); } catch { continue; }
      if (st.mtimeMs < since) continue;
      const key = st.mtimeMs + ':' + st.size;
      let c = chatCache.get(file);
      if (!c || c.key !== key) {
        try { c = { key, data: parseChat(file, st) }; } catch { continue; }
        chatCache.set(file, c);
      }
      const d = c.data;
      if (d.entry === 'sdk-cli') continue; // งานที่สั่งจากออฟฟิศเอง (แสดงในแท็บเช็คงานอยู่แล้ว)
      if (!d.cwd) continue;
      const room = roomIdOf(d.cwd);
      if (room === null || hiddenRooms.has(room)) continue;
      // ถ้าสถานะขึ้นกับเวลา คำนวณใหม่ทุกครั้ง
      const age = Date.now() - d.mtime;
      const state = d.state === 'working' && age >= 3 * 60e3 ? 'idle' : d.state === 'waiting' && age >= 60 * 60e3 ? 'idle' : d.state;
      const { file: _f, ...pub } = d;
      const appId = appMap.get(d.id);
      out.push({ ...pub, state, room, account: dir.acc, appLink: appId ? 'claude://claude.ai/epitaxy/' + appId : null });
    }
  }
}
function chatDetail(id) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('bad id');
  for (const file of [chatFile(id)]) {
    const items = [];
    for (const j of readSlice(file, 1.5 * 1024 * 1024, true)) {
      if (j.isSidechain) continue;
      if (j.type === 'user') {
        const parts = msgParts(j);
        if (parts.some(p => p.type === 'tool_result')) continue;
        const t = cleanText(parts.filter(p => p.type === 'text').map(p => p.text).join('\n'));
        if (t) items.push({ k: 'user', v: t.slice(0, 2000), at: j.timestamp });
      } else if (j.type === 'assistant') {
        for (const p of msgParts(j)) {
          if (p.type === 'text' && p.text.trim()) items.push({ k: 'text', v: cleanText(p.text).slice(0, 3000), at: j.timestamp });
          else if (p.type === 'tool_use') items.push({ k: 'tool', v: `${p.name} ${shortInput(p.input)}`, at: j.timestamp });
        }
      }
    }
    return { id, items: items.slice(-80) };
  }
  throw new Error('ไม่พบแชท');
}
// แบบเต็ม (สำหรับหน้าจอแชทเต็มจอ): ข้อความไม่ตัด + รายละเอียดเครื่องมือ (input / ผลลัพธ์) — อ่านท้ายไฟล์สูงสุด 12MB
function chatDetailFull(id) {
  const file = chatFile(id);
  const items = [], byTool = new Map();
  const txt = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => (x.type === 'text' ? x.text : x.type === 'image' ? '[รูปภาพ]' : '')).join('\n') : '');
  for (const j of readSlice(file, 12 * 1024 * 1024, true)) {
    if (j.isSidechain) continue;
    if (j.type === 'user') {
      const parts = msgParts(j);
      for (const p of parts) if (p.type === 'tool_result') { const it = byTool.get(p.tool_use_id); if (it) { it.result = cleanText(txt(p.content)).slice(0, 6000); it.err = !!p.is_error; } }
      if (parts.some(p => p.type === 'tool_result') || j.isMeta) continue;
      const raw = parts.filter(p => p.type === 'text').map(p => p.text).join('\n');
      // ข้อความที่ระบบแทรกเอง (แจ้งงานเบื้องหลัง, ข้อความจากแอป) → โน้ตเล็ก ไม่ใช่ข้อความของผู้ใช้
      if (/^\s*<(task-notification|side-sessions-event|ci-monitor-event|local-command|command-name)/.test(raw)) {
        const s = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        items.push({ k: 'tool', name: '🔔 แจ้งเตือนระบบ', v: '🔔 แจ้งเตือนระบบ ' + s.slice(0, 80), result: s.slice(0, 3000), at: j.timestamp });
        continue;
      }
      const t = cleanText(raw);
      if (t) items.push({ k: 'user', v: t.slice(0, 60000), at: j.timestamp });
    } else if (j.type === 'assistant') {
      for (const p of msgParts(j)) {
        if (p.type === 'text' && p.text.trim()) items.push({ k: 'text', v: cleanText(p.text).slice(0, 60000), at: j.timestamp });
        else if (p.type === 'tool_use') {
          let input = ''; try { input = JSON.stringify(p.input, null, 1); } catch {}
          const it = { k: 'tool', name: p.name, v: `${p.name} ${shortInput(p.input)}`, input: input.slice(0, 4000), at: j.timestamp };
          byTool.set(p.id, it); items.push(it);
        }
      }
    }
  }
  const c = chatCache.get(file);
  return { id, title: c ? c.data.title : '', cwd: c ? c.data.cwd : '', items: items.slice(-800), truncated: items.length > 800 };
}
// ---------- สลับบัญชีแล้วทำงานต่อ: เปิดแชทเดิมใน Terminal / สรุปส่งต่อเป็น Markdown ----------
function chatFile(id) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error('bad id');
  let best = null, bm = -1;
  for (const [file, c] of chatCache) if (path.basename(file, '.jsonl') === id && c.data.mtime > bm) { best = file; bm = c.data.mtime; }
  if (!best) throw new Error('ไม่พบแชท');
  return best;
}
function chatHandoff(id) {
  const file = chatFile(id), c = chatCache.get(file).data;
  const prompts = [], texts = [], files = new Set(), cmds = [];
  for (const j of readSlice(file, 3 * 1024 * 1024, true)) {
    if (j.isSidechain) continue;
    if (j.type === 'user') {
      const parts = msgParts(j);
      if (parts.some(p => p.type === 'tool_result')) continue;
      const t = cleanText(parts.filter(p => p.type === 'text').map(p => p.text).join('\n'));
      if (t) prompts.push(t);
    } else if (j.type === 'assistant') {
      for (const p of msgParts(j)) {
        if (p.type === 'text' && p.text.trim()) texts.push(cleanText(p.text));
        else if (p.type === 'tool_use' && p.input) {
          if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(p.name) && p.input.file_path) files.add(p.input.file_path);
          if (p.name === 'Bash' && p.input.command) cmds.push(String(p.input.command).split('\n')[0].slice(0, 140));
        }
      }
    }
  }
  const cut = (s, n) => (s.length > n ? s.slice(0, n) + ' …' : s);
  const lastText = texts.slice(-2).join('\n\n');
  let md = `# ทำงานต่อจากแชทก่อนหน้า: ${c.title || '(ไม่มีชื่อ)'}\n\n`;
  md += `> แชทนี้เริ่มไว้ในบัญชี Claude อื่น — ด้านล่างคือสรุปบริบทเพื่อทำงานต่อ\n\n`;
  md += `- **โฟลเดอร์งาน:** \`${c.cwd}\`\n- **แชทเดิม (session id):** \`${id}\`\n- **อัปเดตล่าสุด:** ${new Date(c.mtime).toLocaleString('th-TH')}\n`;
  md += `- **บันทึกแชทเต็ม:** \`${file}\` (เปิดอ่านไฟล์นี้ได้ถ้าต้องการรายละเอียดทั้งหมด)\n\n`;
  md += `## สิ่งที่ผู้ใช้สั่งล่าสุด\n\n${prompts.slice(-6).map((p, i) => `${i + 1}. ${cut(p.replace(/\s*\n\s*/g, ' '), 400)}`).join('\n') || '-'}\n\n`;
  md += `## คำตอบล่าสุดของ Claude\n\n${cut(lastText, 3000) || '-'}\n\n`;
  if (files.size) md += `## ไฟล์ที่ถูกสร้าง/แก้ในแชทนี้\n\n${[...files].slice(-30).map(f => `- \`${f}\``).join('\n')}\n\n`;
  if (cmds.length) md += `## คำสั่งที่รันล่าสุด\n\n${cmds.slice(-8).map(x => `- \`${x.replace(/`/g, "'")}\``).join('\n')}\n\n`;
  md += `## งานต่อไป\n\nอ่านบริบทด้านบน (และไฟล์บันทึกแชทถ้าจำเป็น) แล้วทำงานต่อจากจุดที่ค้างไว้ ถ้าไม่แน่ใจว่าค้างตรงไหน ให้สรุปสั้นๆ ก่อนแล้วถามฉัน\n`;
  return { id, title: c.title, cwd: c.cwd, markdown: md };
}
function continueInTerminal(id) {
  const file = chatFile(id), c = chatCache.get(file).data;
  if (!c.cwd || !fs.existsSync(c.cwd)) throw new Error('ไม่พบโฟลเดอร์ของแชทนี้แล้ว');
  // id ผ่านการตรวจรูปแบบ UUID แล้ว — เปิดหน้าต่าง cmd ใหม่ใน cwd ของแชท แล้ว resume แชทเดิมด้วยบัญชีที่เลือกอยู่ในออฟฟิศ
  const acc = accActive();
  ensureTranscript(id, acc);
  const env = accEnv(acc);
  spawn('cmd.exe', ['/c', 'start', '"Claude"', 'cmd.exe', '/k', `claude --resume ${id}`], { cwd: c.cwd, env, detached: true, windowsHide: false, windowsVerbatimArguments: true }).unref();
  return { ok: true };
}

let lastChatSig = '';
setInterval(() => {
  try {
    const list = chats();
    const sig = JSON.stringify(list.map(c => [c.id, c.state, c.mtime]));
    if (sig !== lastChatSig) { lastChatSig = sig; broadcast({ type: 'chats', chats: list }); }
  } catch {}
}, 4000);

// ---------- จับคู่แชท CLI กับแชทในแอป Claude (อ่านจาก log ของแอป) เพื่อทำลิงก์เปิดแชท ----------
const APP_LOG_DIR = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Claude', 'logs');
const appMap = new Map(); // cli session id -> local_ id ในแอป
const logSeen = {}; // file -> bytes ที่อ่านแล้ว
function scanAppLogs() {
  let files = [];
  try { files = fs.readdirSync(APP_LOG_DIR).filter((f) => /^main\d*\.log$/.test(f)); } catch { return; }
  files.sort((a, b) => b.localeCompare(a)); // เก่าก่อน (main3 → main) ให้ค่าใหม่ทับ
  for (const f of files) {
    const file = path.join(APP_LOG_DIR, f);
    let st; try { st = fs.statSync(file); } catch { continue; }
    let from = logSeen[file] || 0;
    if (st.size < from) from = 0; // log ถูกหมุนไฟล์
    if (st.size === from) continue;
    const fd = fs.openSync(file, 'r');
    try {
      const CH = 4 << 20; let pos = from, carry = '';
      while (pos < st.size) {
        const len = Math.min(CH, st.size - pos), buf = Buffer.alloc(len);
        fs.readSync(fd, buf, 0, len, pos); pos += len;
        const text = carry + buf.toString('utf8');
        const re = /Mapping internal session (local_[0-9a-f-]{36}) to CLI session ([0-9a-f-]{36})/g;
        let m; while ((m = re.exec(text))) appMap.set(m[2], m[1]);
        carry = text.slice(-200);
      }
    } finally { fs.closeSync(fd); }
    logSeen[file] = st.size;
  }
}
setTimeout(scanAppLogs, 100);
setInterval(scanAppLogs, 15000);

// ---------- ทีม + คำสั่งลัด (เก็บใน data/) ----------
const TEAMS_FILE = path.join(DATA_DIR, 'teams.json');
const PRESETS_FILE = path.join(DATA_DIR, 'presets.json');
const yt = require('./youtube.js')({ DATA_DIR, PORT, safe, ROOT, broadcast, inboxDirs: () => [...new Set(DEPTS.filter((d) => d.kind === 'video').map((d) => { try { return safe(d.path); } catch { return null; } }).filter(Boolean))] });
const DEFAULT_TEAMS = [{ id: 'web', name: 'ทีมเว็บไซต์', rooms: ['runathome', 'smithth', 'spinbiketh'] }, { id: 'video', name: 'ทีมวิดีโอ Shorts', rooms: ['@video-idea', '@video-edit', '@video-upload'] }];
const DEFAULT_PRESETS = [
  { label: '📋 สรุปงานล่าสุด', prompt: 'ดูไฟล์ที่ถูกแก้หรือสร้างล่าสุดในโฟลเดอร์นี้ (ช่วง 2 วัน) แล้วสรุปว่าทำอะไรไปบ้าง และมีอะไรค้างอยู่ สั้นๆ เป็นข้อๆ', mode: 'read' },
  { label: '🔍 เช็คสถานะ SEO', prompt: 'จากไฟล์ในโฟลเดอร์นี้ สรุปสถานะงาน SEO ของเว็บนี้: ทำอะไรไปแล้ว ผลเป็นยังไง และ 3 อย่างที่ควรทำต่อ', mode: 'read' },
  { label: '⚠️ หาจุดที่ต้องระวัง', prompt: 'ตรวจไฟล์ในโฟลเดอร์นี้ หาปัญหา งานที่ทำไม่เสร็จ หรือจุดที่อาจผิดพลาด แล้วสรุปเป็นข้อๆ พร้อมระดับความสำคัญ', mode: 'read' },
];
function loadJSON(file, def) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; } }
function saveJSON(file, v) { fs.writeFileSync(file, JSON.stringify(v, null, 1)); }

// ---------- task runner (Claude Code CLI) ----------
function shortInput(input) {
  if (!input) return '';
  const v = input.file_path || input.path || input.pattern || input.command || input.description || input.query || input.url || '';
  return String(v).replace(ROOT, '').slice(0, 120);
}
function publicTask(t, withLog) {
  const { log, ...rest } = t;
  return withLog ? t : { ...rest, logCount: (log || []).length, lastLog: (log || []).slice(-1)[0] || null };
}
function pushLog(t, k, v) {
  t.log.push({ k, v: String(v).slice(0, 4000), at: Date.now() });
  if (t.log.length > 300) t.log.splice(0, t.log.length - 300);
  broadcast({ type: 'log', id: t.id, entry: t.log[t.log.length - 1] });
}
function update(t) { save(); broadcast({ type: 'task', task: publicTask(t) }); }

function startTask({ room, prompt, mode, batch, resume, cwdOverride, replyTitle, noFork, parent, allow }) {
  const cwd = cwdOverride ? safe(path.relative(ROOT, cwdOverride)) : safe(roomPath(room));
  if (!fs.statSync(cwd).isDirectory()) throw new Error('ไม่ใช่โฟลเดอร์');
  const t = {
    id: crypto.randomBytes(5).toString('hex'), room: room || '', batch: batch || null, prompt, mode: mode === 'full' ? 'full' : mode === 'edit' ? 'edit' : 'read',
    cwd, replyTo: resume || null, replyTitle: replyTitle || null, status: 'running', createdAt: Date.now(), endedAt: null, result: '', error: '', cost: null, log: [],
  };
  const acc = accActive();
  t.account = acc.id; t.accountName = acc.name;
  if (parent) t.parent = parent;
  tasks.push(t);
  const dept = DEPTS.find((x) => x.id === room);
  const roomLabel = dept ? dept.name : room ? `ห้อง "${room}"` : 'ห้องหลัก';
  const fullPrompt = resume ? prompt :
    `คุณคือพนักงานประจำ${roomLabel} ของออฟฟิศนี้ ทำงานในโฟลเดอร์ปัจจุบัน (${cwd})\n` +
    (dept && dept.role ? `หน้าที่ของคุณ: ${dept.role}\n` : '') +
    `ตอบเป็นภาษาไทย กระชับ และจบด้วยสรุปผลงานสั้นๆ ว่าทำอะไรไป / ไฟล์ไหนถูกสร้างหรือแก้\n` +
    (t.mode === 'read' ? `โหมดนี้อ่าน/วิเคราะห์อย่างเดียว ห้ามแก้หรือสร้างไฟล์\n` : t.mode === 'full'
      ? `โหมดสิทธิ์เต็ม: รันคำสั่ง ติดตั้ง และแก้ไฟล์ได้โดยไม่ต้องขออนุญาต แต่ก่อนทำสิ่งที่ย้อนกลับไม่ได้ (ลบไฟล์จำนวนมาก, เผยแพร่/โพสต์/ส่งข้อความออกภายนอก, จ่ายเงิน) ให้หยุดแล้วถามผู้ใช้ก่อน\n`
      : `แก้หรือสร้างไฟล์ได้เฉพาะในโฟลเดอร์นี้\n`) +
    `\nงานที่ได้รับ:\n${prompt}`;
  // อาร์กิวเมนต์ทั้งหมดเป็นค่าคงที่ — ข้อความงานส่งผ่าน stdin เท่านั้น
  const args = ['-p', '--output-format', 'stream-json', '--verbose'];
  if (t.mode === 'edit') args.push('--permission-mode', 'acceptEdits');
  if (t.mode === 'full') args.push('--permission-mode', 'bypassPermissions');
  // อนุญาตเฉพาะสิ่งที่น้องขอไว้ (กดอนุญาตในแชท) → เขียนเป็นไฟล์ settings ชั่วคราว ไม่ส่งข้อความผ่าน shell
  if (Array.isArray(allow) && allow.length) {
    const f = path.join(DATA_DIR, 'allow-' + t.id + '.json');
    fs.writeFileSync(f, JSON.stringify({ permissions: { allow: allow.map(String).slice(0, 30) } }));
    args.push('--settings', f);
    t.allowed = allow.slice(0, 30);
  }
  // ตอบต่อจากแชทเดิม: จำบริบทแชทเดิม แต่แยกเป็นแชทใหม่ (ไม่ไปแก้แชทเดิมในแอป) — id ตรวจรูปแบบ UUID ก่อนส่งให้ shell
  // noFork = คุยต่อในเธรดเดิมของงานออฟฟิศ (ต่อท้ายแชทเดิม) · ไม่งั้นแยกเป็นแชทใหม่ที่จำบริบทเดิม
  if (resume) { try { ensureTranscript(resume, acc); } catch {} args.push('--resume', resume); if (!noFork) args.push('--fork-session'); }
  const env = accEnv(acc);
  let child;
  try {
    child = spawn('claude', args, { cwd, env, shell: true, windowsHide: true });
  } catch (e) {
    t.status = 'error'; t.error = 'เรียก claude ไม่ได้: ' + e.message; t.endedAt = Date.now(); update(t); return t;
  }
  procs.set(t.id, child);
  child.stdin.end(fullPrompt, 'utf8');
  pushLog(t, 'sys', 'เริ่มงาน…');
  let buf = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let ev; try { ev = JSON.parse(line); } catch { pushLog(t, 'out', line); continue; }
      if (ev.session_id && !t.sessionId) { t.sessionId = ev.session_id; update(t); } // เก็บไว้เปิดเป็นแชท/คุยต่อ
      if (ev.type === 'assistant' && ev.message && Array.isArray(ev.message.content)) {
        for (const c of ev.message.content) {
          if (c.type === 'text' && c.text.trim()) pushLog(t, 'text', c.text);
          else if (c.type === 'tool_use') pushLog(t, 'tool', `${c.name} ${shortInput(c.input)}`);
        }
      } else if (ev.type === 'result') {
        t.result = ev.result || '';
        // สิ่งที่น้องอยากทำแต่ยังไม่ได้รับอนุญาต → แสดงปุ่มอนุญาตในแชท
        t.denials = (Array.isArray(ev.permission_denials) ? ev.permission_denials : []).slice(0, 10).map((d) => {
          const i = d.tool_input || {};
          return { tool: String(d.tool_name || ''), input: String(i.command || i.file_path || i.url || i.pattern || i.path || '').slice(0, 600) };
        });
        t.cost = typeof ev.total_cost_usd === 'number' ? ev.total_cost_usd : null;
        if (ev.is_error) { t.status = 'error'; t.error = t.result || ev.subtype; } else t.status = 'done';
        if (t.status === 'error' && isLimitMsg(t.error)) { t.limitHit = true; markLimit(t.account, t.error); }
        else if (t.status === 'done') clearLimit(t.account);
        t.endedAt = Date.now(); update(t);
      }
    }
  });
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (d) => { if (d.trim()) pushLog(t, 'err', d.trim()); });
  child.on('error', (e) => { t.status = 'error'; t.error = e.message; t.endedAt = Date.now(); update(t); });
  child.on('close', (code) => {
    procs.delete(t.id);
    if (t.status === 'running') {
      t.status = code === 0 ? 'done' : 'error';
      if (code !== 0 && !t.error) t.error = `จบงานด้วยรหัส ${code}` + (t.log.filter(l => l.k === 'err').length ? ' (ดูบันทึก)' : '');
      const errText = t.error + ' ' + t.log.filter((l) => l.k === 'err' || l.k === 'out').map((l) => l.v).join(' ');
      if (t.status === 'error' && isLimitMsg(errText)) { t.limitHit = true; markLimit(t.account, t.error); }
      t.endedAt = Date.now();
    }
    update(t);
  });
  update(t);
  return t;
}
function stopTask(id) {
  const child = procs.get(id);
  const t = tasks.find(x => x.id === id);
  if (child) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
  if (t && t.status === 'running') { t.status = 'error'; t.error = 'ถูกหยุดโดยผู้ใช้'; t.endedAt = Date.now(); update(t); }
}

// ---------- http ----------
function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = ''; req.setEncoding('utf8');
    req.on('data', d => { b += d; if (b.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch (e) { reject(e); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    // กันเว็บอื่นยิงคำสั่งเข้ามา
    if (req.method === 'POST') {
      const origin = req.headers.origin;
      if (origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return send(res, 403, { error: 'forbidden' });
    }
    if (p === '/api/info') return send(res, 200, { root: ROOT, name: path.basename(ROOT) });
    // รันคำสั่งจากแชท (ผู้ใช้กดยืนยันเองทุกครั้ง): PowerShell ในโฟลเดอร์ของงาน/แชท · terminal=true เปิดหน้าต่างให้ดู/ตอบเอง
    if (p === '/api/run' && req.method === 'POST') {
      const body = await readBody(req);
      const command = String(body.command || '').trim();
      if (!command || command.length > 8000) return send(res, 400, { error: 'ไม่มีคำสั่ง หรือยาวเกินไป' });
      if (String(body.target || '').startsWith('stage:')) return send(res, 400, { error: 'เลือกห้องก่อน' });
      const cwd = path.dirname(attachDir(String(body.target || '')));
      fs.mkdirSync(cwd, { recursive: true });
      const env = { ...accEnv(accActive()), PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' };
      const enc = Buffer.from("$ProgressPreference='SilentlyContinue'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; $OutputEncoding=[Text.Encoding]::UTF8\n" + command, 'utf16le').toString('base64');
      if (body.terminal) {
        spawn('cmd.exe', ['/c', 'start', '"Office Agent"', 'powershell.exe', '-NoExit', '-NoProfile', '-EncodedCommand', enc], { cwd, env, detached: true, windowsHide: false, windowsVerbatimArguments: true }).unref();
        return send(res, 200, { ok: true, terminal: true, cwd });
      }
      const id = crypto.randomBytes(5).toString('hex');
      const r = { id, cmd: command, cwd, status: 'running', out: '', code: null, startedAt: Date.now() };
      runs.set(id, r);
      const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc], { cwd, env, windowsHide: true });
      r.child = child;
      const add = (d) => { r.out += d.toString('utf8').replace(/#< CLIXML\r?\n?/g, '').replace(/<Objs Version=[\s\S]*?<\/Objs>/g, ''); if (r.out.length > 300000) r.out = r.out.slice(-300000); };
      child.stdout.on('data', add); child.stderr.on('data', add);
      const kill = setTimeout(() => { add('\n⏱️ เกิน 15 นาที หยุดให้แล้ว\n'); spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }); }, 15 * 60e3);
      child.on('close', (code) => { clearTimeout(kill); r.status = 'done'; r.code = code; r.endedAt = Date.now(); delete r.child; });
      child.on('error', (e) => { add('\n' + e.message); r.status = 'done'; r.code = -1; });
      if (runs.size > 50) runs.delete(runs.keys().next().value);
      return send(res, 200, { id, cwd });
    }
    let mr;
    if ((mr = p.match(/^\/api\/run\/([a-f0-9]+)$/))) { const r = runs.get(mr[1]); if (!r) return send(res, 404, { error: 'ไม่พบ' }); const { child, ...pub } = r; return send(res, 200, pub); }
    if ((mr = p.match(/^\/api\/run\/([a-f0-9]+)\/stop$/)) && req.method === 'POST') { const r = runs.get(mr[1]); if (r && r.child) spawn('taskkill', ['/pid', String(r.child.pid), '/T', '/F'], { windowsHide: true }); return send(res, 200, { ok: true }); }
    // แนบไฟล์: บันทึกลง <โฟลเดอร์ที่งานจะทำ>/.office-attachments/ เพื่อให้น้องเปิดอ่านได้ (ส่งไฟล์มาเป็น body ดิบ)
    if (p === '/api/attach' && req.method === 'POST') {
      const dir = attachDir(url.searchParams.get('target') || '');
      const clean = String(url.searchParams.get('name') || 'file').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/^\.+/, '').slice(-120) || 'file';
      const stamp = new Date(Date.now() + 7 * 3600e3).toISOString().replace(/[-:T]/g, '').slice(0, 14);
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `${stamp}-${clean}`);
      let size = 0;
      await new Promise((ok, bad) => {
        const ws = fs.createWriteStream(file);
        req.on('data', (d) => { size += d.length; if (size > 100 * 1024 * 1024) { req.unpipe(ws); ws.destroy(); fs.rm(file, () => {}); bad(new Error('ไฟล์ใหญ่เกิน 100MB')); } });
        req.pipe(ws); ws.on('finish', ok); ws.on('error', bad); req.on('error', bad);
      });
      return send(res, 200, { name: clean, rel: '.office-attachments/' + path.basename(file), abs: file, size });
    }
    if (p === '/api/rooms') return send(res, 200, rooms());
    if (p === '/api/chats') return send(res, 200, chats());
    let mc;
    if ((mc = p.match(/^\/api\/chats\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/reply$/)) && req.method === 'POST') {
      const body = await readBody(req);
      const text = String(body.text || '').trim();
      if (!text) return send(res, 400, { error: 'ยังไม่ได้พิมพ์ข้อความ' });
      const c = chats().find((x) => x.id === mc[1]);
      if (!c) return send(res, 404, { error: 'ไม่พบแชท' });
      const t = startTask({ room: c.room, cwdOverride: c.cwd, resume: c.id, replyTitle: c.title, prompt: text.slice(0, 20000), mode: body.mode });
      return send(res, 200, publicTask(t));
    }
    if ((mc = p.match(/^\/api\/chats\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/handoff$/))) return send(res, 200, chatHandoff(mc[1]));
    if ((mc = p.match(/^\/api\/chats\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/continue$/)) && req.method === 'POST') return send(res, 200, continueInTerminal(mc[1]));
    if ((mc = p.match(/^\/api\/chats\/([a-f0-9-]+)$/))) return send(res, 200, url.searchParams.get('full') === '1' ? chatDetailFull(mc[1]) : chatDetail(mc[1]));
    if (p === '/api/files') return send(res, 200, list(url.searchParams.get('path') || ''));
    if (p === '/api/raw' || p.startsWith('/f/')) {
      // /f/<path> ให้ลิงก์ภายในไฟล์ HTML (เช่น รูป img/...) ใช้ได้
      const full = safe(p.startsWith('/f/') ? decodeURIComponent(p.slice(3)) : url.searchParams.get('path'));
      const st = fs.statSync(full);
      const ext = path.extname(full).slice(1).toLowerCase();
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (range && st.size) {
        const start = range[1] ? +range[1] : st.size - +range[2], end = range[1] && range[2] ? Math.min(+range[2], st.size - 1) : st.size - 1;
        res.writeHead(206, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, 'Cache-Control': 'no-store' });
        return fs.createReadStream(full, { start, end }).pipe(res);
      }
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
      return fs.createReadStream(full).pipe(res);
    }
    if (p === '/api/open' && req.method === 'POST') {
      const { path: rel, reveal } = await readBody(req);
      const full = safe(rel);
      spawn('explorer.exe', reveal ? [`/select,${full}`] : [full], { detached: true, windowsHide: false }).unref();
      return send(res, 200, { ok: true });
    }
    if (p === '/api/agent' && req.method === 'POST') {
      const { room, idx } = await readBody(req);
      setAgent(String(room ?? ''), Number(idx));
      return send(res, 200, { ok: true });
    }
    if (p === '/api/accounts' && req.method === 'GET') return send(res, 200, accountsPublic());
    if (p.startsWith('/api/accounts/') && req.method === 'POST') {
      const body = await readBody(req), act = p.slice('/api/accounts/'.length);
      const a = body.id ? accounts.list.find((x) => x.id === body.id) : null;
      if (act === 'active') { if (!a) throw new Error('ไม่พบบัญชี'); accounts.active = a.id; }
      else if (act === 'add') {
        const id = 'acc-' + crypto.randomBytes(3).toString('hex');
        const n = { id, name: String(body.name || '').replace(/[\x00-\x1f<>]/g, '').trim().slice(0, 30) || `บัญชี ${accounts.list.length + 1}`, dir: path.join(ACC_ROOT, id) };
        accounts.list.push(n);
        saveAccounts();
        openAccountTerminal(n);
      } else if (act === 'login') { if (!a) throw new Error('ไม่พบบัญชี'); openAccountTerminal(a); }
      else if (act === 'rename') { if (!a) throw new Error('ไม่พบบัญชี'); a.name = String(body.name || '').replace(/[\x00-\x1f<>]/g, '').trim().slice(0, 30) || a.name; }
      else if (act === 'remove') {
        if (!a || a.id === 'default') throw new Error('ลบบัญชีหลักไม่ได้');
        accounts.list = accounts.list.filter((x) => x !== a);
        if (accounts.active === a.id) accounts.active = 'default';
      } else if (act === 'clearlimit') { if (a) delete a.limit; }
      else if (act === 'auto') accounts.autoSwitch = !!body.on;
      else throw new Error('ไม่รู้จักคำสั่ง');
      saveAccounts();
      const pub = accountsPublic();
      broadcast({ type: 'accounts', accounts: pub });
      return send(res, 200, pub);
    }
    if (p === '/api/office' && req.method === 'GET') return send(res, 200, office);
    if (p === '/api/office' && req.method === 'POST') {
      const body = await readBody(req);
      if (typeof body.name === 'string') office.name = body.name.replace(/[\x00-\x1f<>]/g, '').trim().slice(0, 40);
      if (typeof body.brand === 'string') office.brand = body.brand.replace(/[\x00-\x1f<>]/g, '').trim().slice(0, 30); // โลโก้มุมซ้ายบน (*คำ* = สีส้ม)
      saveOffice(); broadcast({ type: 'office', office });
      return send(res, 200, office);
    }
    if (p === '/api/charstyle' && req.method === 'POST') {
      const { idx, style } = await readBody(req);
      setCharStyle(Number(idx), style || null);
      broadcast({ type: 'office', office });
      return send(res, 200, office);
    }
    if (p === '/api/rooms/hidden') {
      return send(res, 200, [...hiddenRooms].map((id) => { const d = DEPTS.find((x) => x.id === id); let exists = false; try { exists = fs.existsSync(safe(d ? d.path : id)); } catch {} return { id, name: d ? d.name : id, exists }; }));
    }
    if (p === '/api/rooms/hide' && req.method === 'POST') {
      const { room, hidden: on } = await readBody(req);
      setHidden(String(room || ''), on !== false);
      return send(res, 200, { ok: true });
    }
    if (p === '/api/rooms/trash' && req.method === 'POST') {
      const { room, confirm } = await readBody(req);
      await trashRoom(String(room || ''), String(confirm || ''));
      return send(res, 200, { ok: true });
    }
    if (p === '/api/mkdir' && req.method === 'POST') {
      const { name } = await readBody(req);
      const clean = String(name || '').trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, '').slice(0, 60);
      if (!clean || clean.startsWith('.')) return send(res, 400, { error: 'ชื่อห้องไม่ถูกต้อง' });
      fs.mkdirSync(safe(clean));
      roomsCache.at = 0;
      return send(res, 200, { ok: true, id: clean });
    }
    if (p === '/api/tasks' && req.method === 'GET') {
      const room = url.searchParams.get('room');
      const list = room === null ? tasks : tasks.filter(t => t.room === room);
      return send(res, 200, list.slice(-100).reverse().map(t => publicTask(t)));
    }
    // ---- YouTube Shorts ----
    if (p === '/api/youtube/status') return send(res, 200, await yt.status());
    if (p === '/api/youtube/connect') { res.writeHead(302, { Location: yt.connectUrl() }); return res.end(); }
    if (p === '/api/youtube/disconnect' && req.method === 'POST') { yt.disconnect(); return send(res, 200, { ok: true }); }
    if (p === '/api/youtube/folder' && req.method === 'POST') { spawn('explorer.exe', [path.dirname(yt.clientFile)], { detached: true }).unref(); return send(res, 200, { ok: true }); }
    if (p === '/oauth/youtube') {
      try { await yt.handleCallback(url.searchParams); return send(res, 200, '<meta charset="utf-8"><body style="font-family:sans-serif;padding:40px"><h2>เชื่อม YouTube สำเร็จ ✅</h2><p>ปิดแท็บนี้แล้วกลับไปที่ Office Agent ได้เลย</p><script>setTimeout(()=>{location.href="/"},1500)</script>', 'text/html; charset=utf-8'); }
      catch (e) { return send(res, 400, '<meta charset="utf-8"><body style="font-family:sans-serif;padding:40px"><h2>เชื่อมไม่สำเร็จ</h2><p>' + String(e.message).replace(/</g, '&lt;') + '</p><a href="/">กลับ</a>', 'text/html; charset=utf-8'); }
    }
    if (p === '/api/uploads' && req.method === 'GET') return send(res, 200, yt.list());
    if (p === '/api/uploads' && req.method === 'POST') return send(res, 200, await yt.add(await readBody(req)));
    if ((mc = p.match(/^\/api\/uploads\/(u[0-9a-f]{8})$/)) && req.method === 'POST') return send(res, 200, yt.update(mc[1], await readBody(req)));
    if ((mc = p.match(/^\/api\/uploads\/(u[0-9a-f]{8})\/remove$/)) && req.method === 'POST') { yt.remove(mc[1]); return send(res, 200, { ok: true }); }
    if ((mc = p.match(/^\/api\/uploads\/(u[0-9a-f]{8})\/upload$/)) && req.method === 'POST') return send(res, 200, await yt.upload(mc[1]));

    // ---- ทีม / สั่งงานทีเดียวหลายแผนก / คำสั่งลัด ----
    if (p === '/api/teams' && req.method === 'GET') {
      const list = loadJSON(TEAMS_FILE, DEFAULT_TEAMS);
      // ทีมวิดีโอเพิ่มให้ครั้งเดียว ถ้าเคยบันทึกทีมไว้ก่อนมีทีมวิดีโอ
      if (!list.some((t) => t.id === 'video') && !loadJSON(path.join(DATA_DIR, 'video-team-added.json'), false) && DEPTS.length) {
        list.push(DEFAULT_TEAMS[1]); saveJSON(TEAMS_FILE, list); saveJSON(path.join(DATA_DIR, 'video-team-added.json'), true);
      }
      return send(res, 200, list);
    }
    if (p === '/api/teams' && req.method === 'POST') {
      const body = await readBody(req);
      const clean = (Array.isArray(body) ? body : []).slice(0, 20).map((t, i) => ({
        id: String(t.id || 'team' + i).replace(/[^a-z0-9_-]/gi, '').slice(0, 30) || 'team' + i,
        name: String(t.name || 'ทีมใหม่').slice(0, 40),
        rooms: (Array.isArray(t.rooms) ? t.rooms : []).map(String).filter((r) => { try { return fs.statSync(safe(roomPath(r))).isDirectory(); } catch { return false; } }).slice(0, 20),
      }));
      saveJSON(TEAMS_FILE, clean);
      return send(res, 200, clean);
    }
    if (p === '/api/presets' && req.method === 'GET') return send(res, 200, loadJSON(PRESETS_FILE, DEFAULT_PRESETS));
    if (p === '/api/presets' && req.method === 'POST') {
      const body = await readBody(req);
      const clean = (Array.isArray(body) ? body : []).slice(0, 30).map((x) => ({ label: String(x.label || '').slice(0, 40), prompt: String(x.prompt || '').slice(0, 4000), mode: x.mode === 'edit' ? 'edit' : 'read' })).filter((x) => x.label && x.prompt);
      saveJSON(PRESETS_FILE, clean);
      return send(res, 200, clean);
    }
    if (p === '/api/broadcast' && req.method === 'POST') {
      const body = await readBody(req);
      const prompt = String(body.prompt || '').trim();
      const list = [...new Set((Array.isArray(body.rooms) ? body.rooms : []).map(String))].filter((r) => { try { return fs.statSync(safe(roomPath(r))).isDirectory(); } catch { return false; } }).slice(0, 12);
      if (!prompt) return send(res, 400, { error: 'ยังไม่ได้พิมพ์งาน' });
      if (!list.length) return send(res, 400, { error: 'ยังไม่ได้เลือกแผนก' });
      const batch = 'b' + crypto.randomBytes(4).toString('hex');
      // ไฟล์แนบของคำสั่งหลายแผนก: อัปโหลดไว้ที่พักก่อน แล้วคัดลอกเข้า .office-attachments ของทุกห้องที่สั่ง (ชื่อไฟล์เดียวกัน)
      const att = (Array.isArray(body.attachments) ? body.attachments : []).map(String).filter((n) => /^[^\\/:*?"<>|]+$/.test(n) && !n.startsWith('.') && fs.existsSync(path.join(STAGE_DIR, n)));
      for (const room of list) {
        if (!att.length) break;
        const dir = path.join(safe(roomPath(room)), '.office-attachments');
        fs.mkdirSync(dir, { recursive: true });
        for (const n of att) fs.copyFileSync(path.join(STAGE_DIR, n), path.join(dir, n));
      }
      const started = list.map((room) => publicTask(startTask({ room, prompt: prompt.slice(0, 20000), mode: body.mode, batch })));
      return send(res, 200, { batch, tasks: started });
    }
    if (p === '/api/tasks' && req.method === 'POST') {
      const body = await readBody(req);
      if (!body.prompt || !String(body.prompt).trim()) return send(res, 400, { error: 'ยังไม่ได้พิมพ์งาน' });
      return send(res, 200, publicTask(startTask({ room: body.room || '', prompt: String(body.prompt).slice(0, 20000), mode: body.mode })));
    }
    let m;
    if ((m = p.match(/^\/api\/tasks\/([a-f0-9]+)$/))) {
      const t = tasks.find(x => x.id === m[1]);
      return t ? send(res, 200, t) : send(res, 404, { error: 'not found' });
    }
    if ((m = p.match(/^\/api\/tasks\/([a-f0-9]+)\/stop$/)) && req.method === 'POST') { stopTask(m[1]); return send(res, 200, { ok: true }); }
    // เปิดงานเป็นแชท: บทสนทนาเต็มจากไฟล์แชทของงานนั้น (รวมทุกครั้งที่คุยต่อ)
    if ((m = p.match(/^\/api\/tasks\/([a-f0-9]+)\/convo$/))) {
      const t = tasks.find((x) => x.id === m[1]);
      if (!t || !t.sessionId) return send(res, 404, { error: 'งานนี้ยังไม่มีแชท (งานเก่าก่อนมีระบบนี้)' });
      chats(); // รีเฟรชแคชไฟล์แชท
      const full = url.searchParams.get('full') === '1';
      return send(res, 200, { ...(full ? chatDetailFull(t.sessionId) : chatDetail(t.sessionId)), sessionId: t.sessionId });
    }
    // พิมพ์คุยต่อในเธรดเดิมของงาน (ใช้บัญชีที่เลือกอยู่ — คัดลอกแชทข้ามบัญชีให้เอง)
    if ((m = p.match(/^\/api\/tasks\/([a-f0-9]+)\/continue$/)) && req.method === 'POST') {
      const t = tasks.find((x) => x.id === m[1]);
      const body = await readBody(req), text = String(body.text || '').trim();
      if (!t || !t.sessionId) return send(res, 400, { error: 'งานนี้คุยต่อไม่ได้ (ไม่มีแชท)' });
      if (!text) return send(res, 400, { error: 'ยังไม่ได้พิมพ์ข้อความ' });
      if (tasks.some((x) => x.status === 'running' && x.sessionId === t.sessionId)) return send(res, 409, { error: 'แชทนี้กำลังทำงานอยู่ รอให้เสร็จก่อน' });
      chats();
      const root = tasks.find((x) => x.id === (t.parent || t.id)) || t;
      const allow = Array.isArray(body.allow) ? body.allow.map(String).filter((x) => /^[A-Za-z_][\w-]*(\(.{0,600}\))?$/s.test(x)) : null; // เช่น Bash(python x.py) · Write · WebFetch
      const nt = startTask({ room: t.room, cwdOverride: t.cwd, resume: t.sessionId, noFork: true, parent: root.id, replyTitle: root.prompt.slice(0, 60), prompt: text.slice(0, 20000), mode: body.mode, allow });
      nt.sessionId = t.sessionId;
      return send(res, 200, publicTask(nt));
    }
    if (p === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write(': hi\n\n');
      clients.add(res);
      const ping = setInterval(() => res.write(': ping\n\n'), 20000);
      req.on('close', () => { clients.delete(res); clearInterval(ping); });
      return;
    }
    // static
    const file = path.resolve(PUBLIC, '.' + (p === '/' ? '/index.html' : p));
    if (!file.startsWith(PUBLIC)) return send(res, 403, 'forbidden', 'text/plain');
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, 'not found', 'text/plain');
      send(res, 200, data, MIME[path.extname(file).slice(1)] || 'application/octet-stream');
    });
  } catch (e) {
    send(res, 500, { error: e.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  🏢 Office Agent พร้อมแล้ว → http://localhost:${PORT}`);
  console.log(`  📂 โฟลเดอร์ออฟฟิศ: ${ROOT}\n`);
});
