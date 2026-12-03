// ===== ย้ายเครื่อง: แพ็กข้อมูลล็อกอินทุกบัญชี + token บอท + token YouTube แบบเข้ารหัสด้วยรหัสผ่านของผู้ใช้ =====
// - เข้ารหัส AES-256-GCM, กุญแจจาก scrypt(รหัสผ่าน, salt) → ไม่มีรหัสผ่าน = เปิดไฟล์ไม่ได้
// - ใช้เฉพาะ "ย้ายเครื่อง" (เครื่องเก่าเลิกใช้) — ถ้าสองเครื่องใช้ล็อกอินชุดเดียวกันพร้อมกัน มักหลุดสลับกันตอนต่ออายุ
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');

const SECRET_DIR = () => process.env.OFFICE_SECRETS || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'OfficeAgent');
const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
// ไฟล์ .claude.json ของบัญชีหลักอยู่ใน home, ของบัญชีเพิ่มอยู่ในโฟลเดอร์บัญชี — เอาเฉพาะส่วนที่จำเป็นต่อการใช้งาน
const claudeJsonPath = (acc, dir) => (acc.dir ? path.join(dir, '.claude.json') : path.join(os.homedir(), '.claude.json'));
const KEEP = ['oauthAccount', 'hasCompletedOnboarding', 'userID', 'lastOnboardingVersion'];

function collect({ accounts, accDir, DATA_DIR }) {
  const out = { claude: [], notify: null, youtube: {} };
  for (const acc of accounts.list) {
    const dir = accDir(acc);
    let cred = null; try { cred = fs.readFileSync(path.join(dir, '.credentials.json'), 'utf8'); } catch {}
    if (!cred) continue;
    const cj = readJSON(claudeJsonPath(acc, dir)) || {};
    const part = {}; for (const k of KEEP) if (cj[k] !== undefined) part[k] = cj[k];
    out.claude.push({ id: acc.id, name: acc.name, credentials: cred, claudeJson: part });
  }
  try { out.notify = fs.readFileSync(path.join(SECRET_DIR(), 'notify.json'), 'utf8'); } catch {}
  try { out.providers = fs.readFileSync(path.join(SECRET_DIR(), 'providers.json'), 'utf8'); } catch {} // API key ของ AI ภายนอก
  try { out.soradad = fs.readFileSync(path.join(SECRET_DIR(), 'soradad.json'), 'utf8'); } catch {} // API key พอร์ต SORADAD
  const yt = path.join(DATA_DIR, 'youtube');
  try { for (const f of fs.readdirSync(yt)) { const p = path.join(yt, f); if (fs.statSync(p).isFile()) out.youtube[f] = fs.readFileSync(p, 'base64'); } } catch {}
  return out;
}

function encrypt(obj, password) {
  if (String(password || '').length < 8) throw new Error('รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร');
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(String(password), salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { alg: 'aes-256-gcm', kdf: 'scrypt', N: 1 << 15, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}
function decrypt(box, password) {
  if (!box || box.alg !== 'aes-256-gcm') throw new Error('รูปแบบไฟล์ล็อกอินไม่ถูกต้อง');
  const key = crypto.scryptSync(String(password || ''), Buffer.from(box.salt, 'base64'), 32, { N: box.N || 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  try { return JSON.parse(Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8')); }
  catch { throw new Error('รหัสผ่านไม่ถูกต้อง'); }
}

// คืนค่าล็อกอินลงเครื่องนี้ · บัญชีหลัก (~/.claude) จะถูกแทนที่เฉพาะเมื่อ replaceDefault = true
function restore(sec, { accounts, ACC_ROOT, DATA_DIR, replaceDefault }) {
  const report = { restored: [], skipped: [], notify: false, youtube: 0 };
  for (const item of sec.claude || []) {
    const acc = accounts.list.find((a) => a.id === item.id);
    if (!acc) { report.skipped.push(item.name + ' (ไม่มีในรายชื่อบัญชี)'); continue; }
    if (acc.id === 'default' || !acc.dir) {
      const dir = path.join(os.homedir(), '.claude');
      if (fs.existsSync(path.join(dir, '.credentials.json')) && !replaceDefault) { report.skipped.push(item.name + ' (เครื่องนี้ล็อกอินบัญชีหลักไว้แล้ว)'); continue; }
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, '.credentials.json'), item.credentials);
      mergeClaudeJson(path.join(os.homedir(), '.claude.json'), item.claudeJson);
    } else {
      // โฟลเดอร์จากเครื่องเก่าอาจเป็นชื่อผู้ใช้อื่น → ใช้โฟลเดอร์บัญชีของเครื่องนี้แทน
      if (!acc.dir || !fs.existsSync(path.dirname(acc.dir)) || !acc.dir.toLowerCase().startsWith(os.homedir().toLowerCase())) acc.dir = path.join(ACC_ROOT, acc.id);
      fs.mkdirSync(acc.dir, { recursive: true });
      fs.writeFileSync(path.join(acc.dir, '.credentials.json'), item.credentials);
      mergeClaudeJson(path.join(acc.dir, '.claude.json'), item.claudeJson);
    }
    report.restored.push(item.name);
  }
  if (sec.notify) {
    const f = path.join(SECRET_DIR(), 'notify.json');
    fs.mkdirSync(SECRET_DIR(), { recursive: true });
    if (fs.existsSync(f)) fs.copyFileSync(f, f + '.before-import');
    fs.writeFileSync(f, sec.notify); report.notify = true;
  }
  if (sec.providers) {
    const f = path.join(SECRET_DIR(), 'providers.json');
    fs.mkdirSync(SECRET_DIR(), { recursive: true });
    if (fs.existsSync(f)) fs.copyFileSync(f, f + '.before-import');
    fs.writeFileSync(f, sec.providers); report.providers = true;
  }
  if (sec.soradad) {
    const f = path.join(SECRET_DIR(), 'soradad.json');
    fs.mkdirSync(SECRET_DIR(), { recursive: true });
    if (fs.existsSync(f)) fs.copyFileSync(f, f + '.before-import');
    fs.writeFileSync(f, sec.soradad); report.soradad = true;
  }
  const yt = path.join(DATA_DIR, 'youtube');
  for (const [name, b64] of Object.entries(sec.youtube || {})) {
    if (!/^[\w.-]+$/.test(name)) continue;
    fs.mkdirSync(yt, { recursive: true }); fs.writeFileSync(path.join(yt, name), Buffer.from(b64, 'base64')); report.youtube++;
  }
  return report;
}
function mergeClaudeJson(file, part) {
  const cur = readJSON(file) || {};
  fs.writeFileSync(file, JSON.stringify({ ...cur, ...(part || {}) }, null, 2));
}

module.exports = { collect, encrypt, decrypt, restore };
