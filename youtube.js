// ===== YouTube Shorts: เชื่อมบัญชี + คิวอัปโหลด (อัปโหลดเฉพาะตอนคุณกดอนุมัติเท่านั้น) =====
// ต้องมี data/youtube/client_secret.json (OAuth client แบบ Desktop app จาก Google Cloud ของคุณเอง)
// token เก็บใน data/youtube/token.json — ไม่ส่งไปไหนนอกจาก Google
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { execFile } = require('child_process');

module.exports = function youtube({ DATA_DIR, PORT, safe, ROOT, broadcast, inboxDirs }) {
  const YT_DIR = path.join(DATA_DIR, 'youtube');
  fs.mkdirSync(YT_DIR, { recursive: true });
  const CLIENT_FILE = path.join(YT_DIR, 'client_secret.json');
  const TOKEN_FILE = path.join(YT_DIR, 'token.json');
  const QUEUE_FILE = path.join(DATA_DIR, 'uploads.json');
  const REDIRECT = `http://127.0.0.1:${PORT}/oauth/youtube`;
  const SCOPE = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly';
  let pendingState = null;

  const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
  const client = () => { const j = readJSON(CLIENT_FILE, null); const c = j && (j.installed || j.web); return c && c.client_id ? c : null; };
  let queue = readJSON(QUEUE_FILE, []);
  for (const q of queue) if (q.status === 'uploading') { q.status = 'error'; q.error = 'เซิร์ฟเวอร์ปิดระหว่างอัปโหลด'; }
  const saveQueue = () => fs.writeFileSync(QUEUE_FILE, JSON.stringify(queue, null, 1));
  const pub = (q) => ({ ...q, file: path.relative(ROOT, q.file).split(path.sep).join('/') });
  const emit = (q) => broadcast({ type: 'upload', item: pub(q) });

  // ---------- HTTP helper ----------
  function request(method, url, { headers = {}, body = null, stream = null } = {}) {
    return new Promise((resolve, reject) => {
      const req = https.request(url, { method, headers }, (res) => {
        let data = ''; res.setEncoding('utf8');
        res.on('data', (d) => (data += d));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
      });
      req.on('error', reject);
      if (stream) stream.pipe(req); else { if (body) req.write(body); req.end(); }
    });
  }
  const form = (o) => Object.entries(o).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');

  // ---------- OAuth ----------
  function connectUrl() {
    const c = client();
    if (!c) throw new Error('ยังไม่มีไฟล์ client_secret.json');
    pendingState = crypto.randomBytes(12).toString('hex');
    return 'https://accounts.google.com/o/oauth2/v2/auth?' + form({
      client_id: c.client_id, redirect_uri: REDIRECT, response_type: 'code', scope: SCOPE,
      access_type: 'offline', prompt: 'consent', state: pendingState,
    });
  }
  async function handleCallback(params) {
    if (!pendingState || params.get('state') !== pendingState) throw new Error('state ไม่ตรง ลองกดเชื่อมใหม่');
    pendingState = null;
    if (params.get('error')) throw new Error(params.get('error'));
    const c = client();
    const r = await request('POST', 'https://oauth2.googleapis.com/token', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ code: params.get('code'), client_id: c.client_id, client_secret: c.client_secret, redirect_uri: REDIRECT, grant_type: 'authorization_code' }),
    });
    const j = JSON.parse(r.body || '{}');
    if (!j.refresh_token && !j.access_token) throw new Error(j.error_description || j.error || 'แลก token ไม่สำเร็จ');
    const old = readJSON(TOKEN_FILE, {});
    const tok = { ...old, ...j, refresh_token: j.refresh_token || old.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 };
    fs.writeFileSync(TOKEN_FILE, JSON.stringify(tok));
    channelCache = null;
  }
  async function accessToken() {
    const tok = readJSON(TOKEN_FILE, null);
    if (!tok || !tok.refresh_token) throw new Error('ยังไม่ได้เชื่อมบัญชี YouTube');
    if (tok.access_token && tok.expires_at > Date.now() + 60e3) return tok.access_token;
    const c = client();
    const r = await request('POST', 'https://oauth2.googleapis.com/token', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ client_id: c.client_id, client_secret: c.client_secret, refresh_token: tok.refresh_token, grant_type: 'refresh_token' }),
    });
    const j = JSON.parse(r.body || '{}');
    if (!j.access_token) throw new Error('ต่ออายุการเชื่อมต่อไม่ได้ ลองกดเชื่อม YouTube ใหม่');
    fs.writeFileSync(TOKEN_FILE, JSON.stringify({ ...tok, access_token: j.access_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 }));
    return j.access_token;
  }
  let channelCache = null;
  async function status() {
    const out = { hasClient: !!client(), connected: false, channel: null, redirect: REDIRECT };
    const tok = readJSON(TOKEN_FILE, null);
    out.connected = !!(tok && tok.refresh_token);
    if (out.connected) {
      try {
        if (!channelCache) {
          const r = await request('GET', 'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: 'Bearer ' + (await accessToken()) } });
          const j = JSON.parse(r.body || '{}');
          channelCache = j.items && j.items[0] ? j.items[0].snippet.title : '(ไม่พบช่อง)';
        }
        out.channel = channelCache;
      } catch (e) { out.error = e.message; }
    }
    return out;
  }
  function disconnect() { try { fs.unlinkSync(TOKEN_FILE); } catch {} channelCache = null; }

  // ---------- ข้อมูลไฟล์วิดีโอ (ffprobe) ----------
  function probe(file) {
    return new Promise((resolve) => {
      execFile('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', file], { windowsHide: true }, (err, stdout) => {
        if (err) return resolve(null);
        try {
          const j = JSON.parse(stdout), s = (j.streams || [])[0] || {};
          resolve({ width: s.width, height: s.height, duration: Math.round(parseFloat(j.format && j.format.duration) * 10) / 10 });
        } catch { resolve(null); }
      });
    });
  }
  function checks(info) {
    if (!info) return ['อ่านข้อมูลไฟล์ไม่ได้ (ไม่มี ffprobe หรือไฟล์เสีย)'];
    const w = [];
    if (info.height <= info.width) w.push('วิดีโอไม่ใช่แนวตั้ง — YouTube อาจไม่นับเป็น Shorts');
    if (info.duration > 180) w.push(`ยาว ${info.duration} วิ — Shorts ต้องไม่เกิน 3 นาที`);
    return w;
  }

  // ---------- คิว ----------
  async function add({ file, title, description, tags, privacy, source }) {
    const full = safe(file);
    if (!/\.(mp4|mov|webm)$/i.test(full) || !fs.existsSync(full)) throw new Error('ต้องเป็นไฟล์วิดีโอ .mp4 / .mov / .webm');
    const dup = queue.find((q) => q.file === full && q.status !== 'done' && q.status !== 'error');
    if (dup) return dup;
    const info = await probe(full);
    let t = String(title || path.basename(full).replace(/\.[^.]+$/, '')).slice(0, 100);
    let d = String(description || '').slice(0, 4900);
    if (!/#shorts/i.test(t + ' ' + d)) d = (d ? d + '\n\n' : '') + '#Shorts';
    const q = {
      id: 'u' + crypto.randomBytes(4).toString('hex'), file: full, title: t, description: d,
      tags: (Array.isArray(tags) ? tags : String(tags || '').split(',')).map((x) => String(x).trim().replace(/^#/, '')).filter(Boolean).slice(0, 30),
      privacy: ['private', 'unlisted', 'public'].includes(privacy) ? privacy : 'private',
      status: 'draft', source: source || 'manual', info, warnings: checks(info), createdAt: Date.now(),
    };
    queue.unshift(q); saveQueue(); emit(q);
    return q;
  }
  function update(id, body) {
    const q = queue.find((x) => x.id === id);
    if (!q) throw new Error('ไม่พบรายการ');
    if (q.status === 'uploading' || q.status === 'done') throw new Error('รายการนี้อัปโหลดไปแล้ว แก้ไม่ได้');
    if (body.title != null) q.title = String(body.title).slice(0, 100);
    if (body.description != null) q.description = String(body.description).slice(0, 4900);
    if (body.tags != null) q.tags = String(body.tags).split(',').map((x) => x.trim().replace(/^#/, '')).filter(Boolean).slice(0, 30);
    if (['private', 'unlisted', 'public'].includes(body.privacy)) q.privacy = body.privacy;
    if (q.status === 'error') q.status = 'draft';
    saveQueue(); emit(q);
    return q;
  }
  function remove(id) {
    const q = queue.find((x) => x.id === id);
    if (q && q.status === 'uploading') throw new Error('กำลังอัปโหลดอยู่');
    queue = queue.filter((x) => x.id !== id); saveQueue();
    broadcast({ type: 'upload', removed: id });
  }
  // อัปโหลดจริง — เรียกจากปุ่ม "อนุมัติและอัปโหลด" ของคุณเท่านั้น
  async function upload(id) {
    const q = queue.find((x) => x.id === id);
    if (!q) throw new Error('ไม่พบรายการ');
    if (q.status === 'uploading' || q.status === 'done') return q;
    const token = await accessToken();
    q.status = 'uploading'; q.progress = 0; q.error = ''; saveQueue(); emit(q);
    (async () => {
      try {
        const size = fs.statSync(q.file).size;
        const meta = JSON.stringify({
          snippet: { title: q.title, description: q.description, tags: q.tags, categoryId: '17' },
          status: { privacyStatus: q.privacy, selfDeclaredMadeForKids: false },
        });
        const init = await request('POST', 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json; charset=UTF-8', 'Content-Length': Buffer.byteLength(meta), 'X-Upload-Content-Type': 'video/*', 'X-Upload-Content-Length': size },
          body: meta,
        });
        if (init.status !== 200 || !init.headers.location) throw new Error(`เริ่มอัปโหลดไม่ได้ (${init.status}) ${(init.body || '').slice(0, 300)}`);
        const stream = fs.createReadStream(q.file);
        let sent = 0, lastEmit = 0;
        stream.on('data', (c) => { sent += c.length; const now = Date.now(); if (now - lastEmit > 800) { lastEmit = now; q.progress = Math.round(sent / size * 100); emit(q); } });
        const put = await request('PUT', init.headers.location, { headers: { 'Content-Length': size, 'Content-Type': 'video/*' }, stream });
        const j = JSON.parse(put.body || '{}');
        if (!j.id) throw new Error(`อัปโหลดไม่สำเร็จ (${put.status}) ${(put.body || '').slice(0, 300)}`);
        q.status = 'done'; q.progress = 100; q.videoId = j.id; q.url = 'https://youtube.com/shorts/' + j.id;
        q.uploadedPrivacy = j.status && j.status.privacyStatus; q.uploadedAt = Date.now();
      } catch (e) { q.status = 'error'; q.error = e.message; }
      saveQueue(); emit(q);
    })();
    return q;
  }

  // ---------- รับรายการที่น้องฝ่ายอัปโหลดเตรียมไว้ (<โฟลเดอร์แผนก>/.office-uploads/*.json) ----------
  async function importInbox() {
    for (const dir of inboxDirs()) {
      const inbox = path.join(dir, '.office-uploads');
      let files = [];
      try { files = fs.readdirSync(inbox).filter((f) => f.endsWith('.json')); } catch { continue; }
      for (const f of files) {
        const src = path.join(inbox, f);
        try {
          const j = JSON.parse(fs.readFileSync(src, 'utf8'));
          const file = path.isAbsolute(j.file) ? path.relative(ROOT, j.file) : path.relative(ROOT, path.resolve(dir, j.file));
          await add({ ...j, file, source: 'agent' });
          fs.renameSync(src, src + '.imported');
        } catch (e) {
          try { fs.renameSync(src, src + '.error'); fs.writeFileSync(src + '.error.txt', String(e.message)); } catch {}
        }
      }
    }
  }
  setInterval(() => importInbox().catch(() => {}), 10000);
  setTimeout(() => importInbox().catch(() => {}), 1500);

  return {
    status, connectUrl, handleCallback, disconnect, add, update, remove, upload,
    list: () => queue.slice(0, 200).map(pub),
    clientFile: CLIENT_FILE,
  };
};
