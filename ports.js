// ===== 💹 พอร์ต MT5 จาก SORADAD (soradad.com/api/market?feed=ports) — อ่านอย่างเดียว =====
// - API key (sra_…) เก็บใน %LOCALAPPDATA%\OfficeAgent\soradad.json ที่เดียวกับ token บอท — ไม่อยู่ใน data/ ไม่อยู่ใน repo และไม่ส่งกลับไปหน้าเว็บ
// - เรียกจากฝั่งเซิร์ฟเวอร์เท่านั้น (API ไม่เปิด CORS) · ดึงทุก 3 นาที (ฝั่งเว็บแคช 60 วิ จำกัด 120 ครั้ง/ชม.) · โดน 429 → รอตาม Retry-After
// - ข้อมูลพอร์ตเก็บแค่ในหน่วยความจำ ไม่เขียนลงดิสก์
const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');

const SECRET_DIR = process.env.OFFICE_SECRETS || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'OfficeAgent');
const FILE = path.join(SECRET_DIR, 'soradad.json');
const API = 'https://soradad.com/api/market?feed=ports';
const KEY_RE = /^sra_[A-Za-z0-9_-]{32}$/; // sra_ + 24 ไบต์ base64url (ตรงกับฝั่ง soradad.com)
const POLL = 3 * 60e3, MIN_GAP = 60e3;

module.exports = function createPorts({ broadcast }) {
  // OFFICE_PORTS_URL ใช้ตอนทดสอบกับเซิร์ฟเวอร์ปลอมในเครื่องเท่านั้น
  const url = /^http:\/\/127\.0\.0\.1:\d+\//.test(process.env.OFFICE_PORTS_URL || '') ? process.env.OFFICE_PORTS_URL : API;
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch {}
  const save = () => { fs.mkdirSync(SECRET_DIR, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(cfg, null, 1)); };
  const S = { feed: null, at: 0, error: '', badKey: false, waitUntil: 0, lastTry: 0, busy: null, timer: null };

  function get(key) {
    const lib = url.startsWith('https:') ? https : require('http');
    return new Promise((resolve) => {
      const req = lib.request(url, { method: 'GET', headers: { Authorization: 'Bearer ' + key, Accept: 'application/json', 'User-Agent': 'office-agent' } }, (res) => {
        let d = ''; res.setEncoding('utf8');
        res.on('data', (c) => { d += c; if (d.length > 5e6) req.destroy(new Error('ข้อมูลใหญ่ผิดปกติ')); });
        res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, json: j, retry: Number(res.headers['retry-after']) || 0 }); });
      });
      req.on('error', (e) => resolve({ status: 0, err: e.message }));
      req.setTimeout(20000, () => req.destroy(new Error('หมดเวลารอ soradad.com')));
      req.end();
    });
  }

  const publicInfo = () => ({
    hasKey: !!cfg.key, keyEnd: cfg.key ? String(cfg.key).slice(-4) : '',
    at: S.at, error: S.error, badKey: S.badKey, waitUntil: S.waitUntil > Date.now() ? S.waitUntil : 0,
    feed: S.feed,
  });
  const changed = () => { try { broadcast({ type: 'ports', ports: publicInfo() }); } catch {} };

  // ดึงข้อมูล 1 ครั้ง — force = กดเองจากหน้าตั้งค่า (ยังเคารพ 429 และเว้นอย่างน้อย 60 วิ เพราะฝั่งเว็บแคชไว้อยู่แล้ว)
  function fetchNow(force) {
    if (S.busy) return S.busy;
    if (!cfg.key) return Promise.resolve({ ok: false, msg: 'ยังไม่ได้ใส่ API key' });
    if (S.waitUntil > Date.now()) return Promise.resolve({ ok: false, msg: `soradad.com ขอให้รออีก ${Math.ceil((S.waitUntil - Date.now()) / 1000)} วินาที` });
    if (S.badKey && !force) return Promise.resolve({ ok: false, msg: S.error });
    if (force && S.feed && !S.error && Date.now() - S.lastTry < MIN_GAP) return Promise.resolve({ ok: true, msg: msgOk() });
    S.lastTry = Date.now();
    S.busy = get(cfg.key).then((r) => {
      if (r.status === 200 && r.json && r.json.v === 1 && Array.isArray(r.json.ports)) {
        S.feed = r.json; S.at = Date.now(); S.error = ''; S.badKey = false;
      } else if (r.status === 401) {
        S.badKey = true; S.error = 'API key ใช้ไม่ได้ (ผิด หรือถูกยกเลิก/สร้างใหม่แล้ว) — สร้าง key ใหม่ที่ soradad.com แล้ววางใหม่';
      } else if (r.status === 429) {
        S.waitUntil = Date.now() + Math.max(60, Math.min(3600, r.retry || 300)) * 1000;
        S.error = 'เรียกถี่เกินที่ soradad.com กำหนด — รอสักครู่แล้วจะดึงให้เอง';
      } else if (r.status === 200) {
        S.error = 'soradad.com ตอบกลับในรูปแบบที่แอปไม่รู้จัก (อาจเปลี่ยนเวอร์ชัน API)';
      } else {
        S.error = r.status ? `soradad.com ตอบกลับ ${r.status}${r.json && r.json.message ? ': ' + String(r.json.message).slice(0, 120) : ''} — จะลองใหม่รอบถัดไป` : `เชื่อมต่อ soradad.com ไม่ได้: ${r.err} — จะลองใหม่รอบถัดไป`;
      }
      changed();
      return S.error ? { ok: false, msg: S.error } : { ok: true, msg: msgOk() };
    }).finally(() => { S.busy = null; });
    return S.busy;
  }
  function msgOk() {
    const s = (S.feed && S.feed.summary) || {};
    return `✅ เชื่อมต่อแล้ว — พอร์ตจริง ${s.ports ?? 0} พอร์ต (ออนไลน์ ${s.online ?? 0}${s.demo ? ` · เดโม ${s.demo}` : ''})`;
  }

  function schedule() {
    clearInterval(S.timer);
    if (!cfg.key) return;
    S.timer = setInterval(() => { fetchNow(false).catch(() => {}); }, POLL);
    S.timer.unref && S.timer.unref();
  }

  function setKey(key) {
    key = String(key || '').trim();
    if (key && !KEY_RE.test(key)) throw new Error('รูปแบบ key ไม่ถูกต้อง — key ของ SORADAD คือ sra_ ตามด้วย 32 ตัวอักษร');
    if (key) cfg.key = key; else delete cfg.key;
    save();
    Object.assign(S, { feed: null, at: 0, error: '', badKey: false, waitUntil: 0, lastTry: 0 });
    schedule(); changed();
    return key ? fetchNow(true) : Promise.resolve({ ok: true, msg: 'ลบ key ออกจากเครื่องนี้แล้ว' });
  }

  schedule();
  if (cfg.key) setTimeout(() => fetchNow(false).catch(() => {}), 5000).unref();
  return { FILE, publicInfo, setKey, test: () => fetchNow(true) };
};
