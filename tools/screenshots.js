// ถ่ายภาพหน้าจอสำหรับ README / DEVLOG จากออฟฟิศตัวอย่าง (ไม่ใช้ข้อมูลจริงของเครื่อง)
// ใช้: node tools/screenshots.js            → เขียนภาพลง docs/images/
// ต้องมี Google Chrome ในเครื่อง + devDependency puppeteer-core
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');

const ROOT_DIR = path.resolve(__dirname, '..');
const OUT = path.join(ROOT_DIR, 'docs', 'images');
const PORT = 4790;
const DEMO = path.join(os.tmpdir(), 'office-agent-demo');
const OFFICE = path.join(DEMO, 'office');
const DATA = path.join(DEMO, 'data');
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = (n) => [...Array(n)].map(() => Math.floor(Math.random() * 16).toString(16)).join('');

// ---------- ออฟฟิศตัวอย่าง ----------
function buildDemo() {
  fs.rmSync(DEMO, { recursive: true, force: true });
  const rooms = {
    'การตลาด': { 'แผนโพสต์-ธันวาคม.md': '# แผนโพสต์ธันวาคม\n', 'ยอดขาย.csv': 'เดือน,ยอด\nพ.ย.,128000\n', 'cover-draft.png': path.join(OUT, '07-wallpaper.png') },
    'เว็บไซต์ร้านค้า': { 'index.html': '<h1>ร้านค้า</h1>', 'seo-report.md': '# SEO\n' },
    'บัญชีการเงิน': { 'รายรับ-รายจ่าย.csv': 'รายการ,จำนวน\nขายสินค้า,128000\n' },
    'ทีมวิดีโอ': { 'script-ep1.md': '# EP1\n', 'thumbnail.png': path.join(OUT, '06-characters.png') },
  };
  for (const [room, files] of Object.entries(rooms)) {
    const d = path.join(OFFICE, room);
    fs.mkdirSync(d, { recursive: true });
    for (const [name, v] of Object.entries(files)) {
      if (v.endsWith('.png') && fs.existsSync(v)) fs.copyFileSync(v, path.join(d, name)); else fs.writeFileSync(path.join(d, name), v);
    }
  }
  fs.mkdirSync(DATA, { recursive: true });
  const now = Date.now(), min = 60e3;
  const T = (room, prompt, engine, model, mode, ago, dur, result, extra = {}) => ({
    id: hex(10), room, prompt, mode, cwd: path.join(OFFICE, room), status: 'done', createdAt: now - ago * min, startedAt: now - ago * min, endedAt: now - (ago - dur) * min,
    result, error: '', cost: null, log: [{ k: 'sys', v: 'เริ่มงาน…', at: now - ago * min }, { k: 'text', v: result.split('\n')[0], at: now - (ago - dur) * min }],
    engine, model, xp: 50, account: engine, accountName: engine, replyTo: null, replyTitle: null, batch: null, ...extra,
  });
  const tasks = [
    T('บัญชีการเงิน', 'สรุปรายรับรายจ่ายเดือนนี้เป็นตาราง', 'claude', 'haiku', 'read', 55, 1,
      '## สรุปเดือนพฤศจิกายน\n\n| รายการ | บาท |\n|---|---:|\n| รายรับ | 128,000 |\n| รายจ่าย | 74,500 |\n| **กำไร** | **53,500** |\n\nสรุป: อ่าน `รายรับ-รายจ่าย.csv` แล้ว ไม่ได้แก้ไฟล์', { cost: 0.0042 }),
    T('เว็บไซต์ร้านค้า', 'เช็ค SEO หน้าแรก แล้วแก้ meta description ให้ดีขึ้น', 'claude', 'sonnet', 'edit', 42, 3,
      'แก้ meta description ใน `index.html` ให้มีคีย์เวิร์ดหลักและยาว 150 ตัวอักษร แล้วสรุปไว้ใน `seo-report.md`\n\n- title ✅\n- meta description ✏️ แก้แล้ว\n- รูปไม่มี alt 3 รูป ⚠️', { cost: 0.0832 }),
    T('การตลาด', 'ทำแผนโพสต์ Facebook เดือนธันวาคม 8 โพสต์', 'agy', 'gemini-3.8-flash-low', 'edit', 28, 1,
      'สร้าง `แผนโพสต์-ธันวาคม.md` แล้ว 8 โพสต์ (โปรปีใหม่ 3 · รีวิวลูกค้า 3 · เบื้องหลัง 2)\n\nภาพปกที่ใช้ได้เลย: `cover-draft.png`', { tokens: { total_tokens: 13277 } }),
    T('ทีมวิดีโอ', 'เลือกภาพปกคลิป EP1 และเขียนแคปชันสั้นๆ', 'codex', 'gpt-6.2-sol', 'read', 12, 1,
      'แนะนำใช้ `thumbnail.png` เป็นปก EP1 — ตัวละครเยอะ สีสด อ่านง่ายบนมือถือ\n\nแคปชัน: **“ออฟฟิศพิกเซลที่สั่งงาน AI ได้จริง 🏢✨”**', { tokens: { input_tokens: 39843, output_tokens: 117 } }),
    T('เว็บไซต์ร้านค้า', 'เพิ่มหน้า "ติดต่อเรา" พร้อมฟอร์มส่งข้อความ', 'claude', 'sonnet', 'plan', 6, 1,
      '## แผนการทำงาน: หน้า "ติดต่อเรา"\n\n**1) เป้าหมาย** — มีหน้าติดต่อเราที่ลูกค้ากรอกชื่อ อีเมล ข้อความ แล้วกดส่งได้\n\n**2) ขั้นตอน**\n1. สร้าง `contact.html` ใช้ส่วนหัว/ท้ายเดียวกับ `index.html`\n2. ฟอร์ม 3 ช่อง + ตรวจว่ากรอกครบก่อนส่ง\n3. เพิ่มลิงก์ "ติดต่อเรา" ในเมนูของ `index.html`\n\n**3) ไฟล์ที่จะสร้าง/แก้** — สร้าง `contact.html` · แก้ `index.html` (เมนู 1 บรรทัด)\n\n**4) คำสั่งที่จะรัน** — ไม่มี\n\n**5) ต้องถามก่อน** — จะให้ฟอร์มส่งไปที่อีเมลไหน หรือแค่โชว์ข้อความ "ส่งแล้ว" ไปก่อน?',
      { cost: 0.0124, planState: 'awaiting', xp: 15 }),
  ];
  fs.writeFileSync(path.join(DATA, 'tasks.json'), JSON.stringify(tasks, null, 1));
  fs.writeFileSync(path.join(DATA, 'xp.json'), JSON.stringify({ seeded: true, rooms: {
    'การตลาด': { xp: 1450, done: 22, err: 1 }, 'เว็บไซต์ร้านค้า': { xp: 640, done: 11, err: 0 }, 'ทีมวิดีโอ': { xp: 320, done: 6, err: 0 }, 'บัญชีการเงิน': { xp: 130, done: 3, err: 0 }, '': { xp: 60, done: 1, err: 0 },
  } }, null, 1));
  fs.writeFileSync(path.join(DATA, 'engines.json'), JSON.stringify({ rooms: { 'การตลาด': 'agy' }, models: { 'การตลาด': { agy: 'gemini-3.8-flash-low' }, 'บัญชีการเงิน': { claude: 'haiku' } }, fallback: true }, null, 1));
  fs.writeFileSync(path.join(DATA, 'queue.json'), JSON.stringify({ max: 3 }));
  const day = 864e5;
  fs.writeFileSync(path.join(DATA, 'schedules.json'), JSON.stringify([
    { id: hex(8), name: 'สรุปยอดขายเมื่อวาน', room: 'บัญชีการเงิน', prompt: 'สรุปยอดขายเมื่อวานเทียบกับสัปดาห์ก่อน', mode: 'read', engine: 'claude', model: 'haiku', when: { type: 'daily', time: '08:00', days: [1, 2, 3, 4, 5] }, enabled: true, runs: 18, lastRun: now - 20 * 3600e3, nextRun: now + 4 * 3600e3 },
    { id: hex(8), name: 'ไอเดียโพสต์ใหม่', room: 'การตลาด', prompt: 'คิดไอเดียโพสต์ใหม่ 3 อันจากเทรนด์ล่าสุด', mode: 'read', engine: 'agy', model: 'gemini-3.8-flash-low', when: { type: 'interval', every: 360 }, enabled: true, runs: 41, lastRun: now - 3600e3, nextRun: now + 5 * 3600e3 },
    { id: hex(8), name: 'เช็คอันดับ SEO รายสัปดาห์', room: 'เว็บไซต์ร้านค้า', prompt: 'เช็คอันดับคีย์เวิร์ดหลัก 10 คำ แล้วสรุปการเปลี่ยนแปลง', mode: 'read', engine: 'codex', model: '', when: { type: 'daily', time: '17:00', days: [5] }, enabled: true, runs: 7, lastRun: now - 6 * day, nextRun: now + day },
  ], null, 1));
}

// ---------- ถ่ายภาพ ----------
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  buildDemo();
  const srv = spawn(process.execPath, [path.join(ROOT_DIR, 'server.js')], { env: { ...process.env, PORT: String(PORT), OFFICE_ROOT: OFFICE, OFFICE_DATA: DATA, OFFICE_SECRETS: path.join(DEMO, 'secrets') }, stdio: 'ignore', windowsHide: true });
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${PORT}/api/info`); break; } catch { await sleep(200); } }
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--window-size=1600,960', '--autoplay-policy=no-user-gesture-required', '--lang=th-TH'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 960, deviceScaleFactor: 1 });
    await page.evaluateOnNewDocument(() => { localStorage.setItem('oa-theme', 'light'); localStorage.setItem('oa-ui', 'pixel'); localStorage.setItem('oa-scene', 'city'); localStorage.setItem('oa-music-on', '0'); localStorage.setItem('oa-plaza-view', 'front'); localStorage.setItem('oa-snow', '0'); });
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await sleep(1500);
    // ฉากกลางวันเสมอ + ฟังก์ชันช่วย
    await page.evaluate(() => {
      window.dayPhase = () => ({ k: 'day', tint: '#ffffff', a: 0 });
      document.getElementById('rootName').textContent = '📂 C:\\Users\\you\\Desktop';
      window.__shot = { fake: [] };
      // งานจำลองที่ "กำลังทำ" / "รอคิว" (เฉพาะในหน้านี้ ไม่ส่งไปเซิร์ฟเวอร์)
      window.__fakeActive = () => {
        const now = Date.now(), mk = (room, status, prompt, engine, model, pos) => ({ id: 'f' + Math.random().toString(16).slice(2, 11), room, status, prompt, engine, model, mode: 'read', createdAt: now - 60e3, startedAt: status === 'running' ? now - 40e3 : null, endedAt: null, result: '', logCount: 1, lastLog: { k: 'tool', v: 'Read ยอดขาย.csv' }, queuePos: pos });
        const f = [mk('การตลาด', 'running', 'เขียนแคปชันโพสต์ 8 อันตามแผน', 'agy', 'gemini-3.8-flash-low'), mk('เว็บไซต์ร้านค้า', 'running', 'ใส่ alt ให้รูปที่ยังไม่มี', 'claude', 'sonnet'),
          mk('การตลาด', 'queued', 'ทำภาพปกโพสต์ที่ 1-4', 'agy', '', 1), mk('ทีมวิดีโอ', 'queued', 'ตัดไฮไลต์ 30 วิจาก EP1', 'codex', 'gpt-6.2-sol', 2)];
        state.tasks.unshift(...f); state.queue = { max: 3, running: 2, queued: f.filter((x) => x.status === 'queued').map((x) => x.id) };
        if (window.onSchedEvent) onSchedEvent({ type: 'queue', queue: state.queue });
        render();
      };
    });
    // ONLY=19-plaza.png,20-... node tools/screenshots.js → ถ่ายเฉพาะภาพที่ระบุ (ภาพอื่นไม่ถูกเขียนทับ)
    const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((x) => x.trim())) : null;
    const shot = async (name, prep, wait = 900) => {
      if (ONLY && !ONLY.has(name)) return;
      await page.evaluate(prep);
      await sleep(wait);
      await page.screenshot({ path: path.join(OUT, name) });
      console.log('  ✓', name);
    };
    const reset = () => { document.querySelectorAll('#schedMgr,#schedDlg,#lvup,#fileCtx').forEach((e) => e.remove()); document.getElementById('decorDlg')?.classList.add('hidden'); document.getElementById('filterPop')?.classList.add('hidden'); document.getElementById('musicPop')?.classList.add('hidden'); document.getElementById('settings')?.classList.add('hidden'); if (state.sel !== null) closePanel(); };

    // 1) ฉาก
    for (const [file, scene] of [['08-scene-city.png', 'city'], ['09-scene-hospital.png', 'hospital'], ['10-scene-scifi.png', 'scifi']]) {
      await shot(file, `(${reset})(); setScene('${scene}'); render(); fit();`, 1400);
    }
    // 2) เลือก AI + โมเดลในแท็บสั่งงาน
    await shot('11-ai-model.png', `(${reset})(); setScene('city'); openRoom('การตลาด','task');
      document.getElementById('tPrompt').value = 'เขียนแคปชันโพสต์ปีใหม่ 3 แบบ โทนสนุก ใส่อีโมจิ';
      state.taskEngine['การตลาด'] = 'claude'; modelsOf('claude').then(() => { state.taskModel['การตลาด'] = { _eng: 'claude', id: 'sonnet' }; renderEngineRow(); document.getElementById('tEngine').scrollIntoView({ block: 'center' }); });`, 1800);
    // 3) ตารางงาน + คิว
    await shot('12-schedule-queue.png', `(${reset})(); __fakeActive(); Sched.openMgr(null);`, 1200);
    // 4) รูปที่น้องพูดถึง → แสดงในคำตอบ + เมนูคลิกขวา
    await shot('13-inline-media.png', `(${reset})(); state.tasks = state.tasks.filter((t) => !String(t.id).startsWith('f')); openRoom('ทีมวิดีโอ','check');
      setTimeout(() => { const li = document.querySelector('#taskList li'); li && li.querySelector('.top')?.click(); }, 300);
      setTimeout(() => { const it = document.querySelector('#panel .mediaItem'); if (it) { it.scrollIntoView({ block: 'center' }); const r = it.getBoundingClientRect(); it.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 90, clientY: r.top + 70 })); } }, 1600);`, 2600);
    // 5) Diablo UI + เลเวล
    await shot('14-diablo-ui.png', `(${reset})(); setScene('hospital'); OfficeUI.setUI('diablo'); __fakeActive(); openRoom('การตลาด','task'); OfficeUI.hud();`, 1500);
    // 6) LEVEL UP
    await shot('15-level-up.png', `(${reset})(); OfficeUI.setUI('pixel'); setScene('scifi'); state.tasks = state.tasks.filter((t) => !String(t.id).startsWith('f')); render(); fit();
      state.xp['ทีมวิดีโอ'] = { xp: 620, done: 7 }; onXP({ room: 'ทีมวิดีโอ', gained: 64, xp: 620, level: 4, up: true });`, 700);
    // 7) วางแผนก่อน → อนุมัติ
    await shot('17-plan-first.png', `(${reset})(); OfficeUI.setUI('pixel'); setScene('city'); render(); fit();
      const pt = state.tasks.find((t) => t.mode === 'plan'); openRoom('เว็บไซต์ร้านค้า','task'); state.liveId = pt.id;
      document.querySelector('input[name=mode][value=plan]').checked = true;
      renderLive().then(() => { const b = document.querySelector('#live .planbox'); if (b) { b.querySelector('textarea').value = 'ให้แค่โชว์ "ส่งแล้ว" ไปก่อน ยังไม่ต้องส่งอีเมล'; b.scrollIntoView({ block: 'end' }); } });`, 1600);
    // 8) แจ้งเตือน Discord / Telegram (หน้าตั้งค่า)
    await shot('18-notify.png', `(${reset})(); document.getElementById('btnSettings').click(); setTimeout(() => { NotifyUI.load().then(() => { const b = document.getElementById('setNotify'); b.scrollIntoView({ block: 'start' }); }); }, 400);`, 1800);
    // 9) เพลง lofi
    await shot('16-lofi.png', `(${reset})(); setScene('city'); render(); fit(); document.getElementById('btnMusic').click();`, 3500);
    // 10) v1.6: ลานเมืองหลวง MMO (สกิน RPG + ไอคอน 2D + HUD) · แต่งร้าน · หอการค้า (สกิน MMO) · บ้านแมว
    await shot('19-plaza-mmo.png', `(${reset})(); OfficeUI.setUI('rpg'); setScene('plaza'); render(); fit();`, 5000);
    await shot('20-plaza-room.png', `(${reset})(); OfficeUI.setUI('rpg'); setScene('plaza'); __fakeActive(); openRoom('การตลาด','task');`, 2500);
    await shot('21-plaza-decor.png', `(${reset})(); state.tasks = state.tasks.filter((t) => !String(t.id).startsWith('f')); OfficeUI.setUI('rpg'); setScene('plaza'); render(); Decor.open('การตลาด');`, 2000);
    await shot('22-market.png', `(${reset})(); OfficeUI.setUI('mmo'); setScene('market'); render(); fit();`, 3500);
    await shot('23-cathouse.png', `(${reset})(); OfficeUI.setUI('pixel'); setScene('cathouse'); render(); fit();`, 3500);
    // บอร์ดพอร์ต SORADAD บนโฮโลแกรม — พอร์ตสมมติ (เฉพาะในหน้านี้ ไม่ต่อ soradad.com) · ซูมเข้าโฮโลแกรม · ต้องเป็นภาพสุดท้าย (แทน PortsUI.data ไว้)
    await shot('25-plaza-ports.png', `(${reset})(); OfficeUI.setUI('rpg'); setScene('plaza'); render(); fit(); {
      const P = (name, status, today, dd, x) => ({ name, status, today, dd_pct: dd, currency: 'USD', to_usd: 1, kind: 'real', ...x });
      const feed = { v: 1, summary: { ports: 6, online: 4, late: 1, offline: 1, error: 0, today_usd: 135.65 }, ports: [
        P('Gold Grid A', 'online', 84.2, 3.1), P('Gold Scalper', 'online', -12.5, 6.4), P('Swing XAU', 'late', 41, 11.2), P('Night Hedge', 'offline', null, null),
        P('Trend Cent', 'online', 1520, 2, { currency: 'USC', to_usd: 0.01, kind: 'cent' }), P('Breakout B', 'online', 7.75, 1.4)] };
      PortsUI.data = () => ({ hasKey: true, feed, error: '' }); CATHOUSE.holoUpdate();
      state.vb = { x: 160, y: 400, w: 1600, h: 960 }; document.getElementById('office').setAttribute('viewBox', '160 400 1600 960'); document.getElementById('chBubbles').style.display = 'none'; }`, 4000);
    // ลานเมืองแบบ isometric + หิมะตก (ใช้พอร์ตสมมติจากภาพก่อนหน้า) — ต้องต่อจาก 25
    await shot('27-plaza-iso.png', `(${reset})(); document.getElementById('chBubbles').style.display = ''; if (!SNOW.on()) SNOW.toggle(); CATHOUSE.setPlazaView('iso'); fit(); CATHOUSE.holoUpdate();`, 5000);
    await shot('28-plaza-iso-room.png', `(${reset})(); __fakeActive(); openRoom('การตลาด','task');`, 2500);
    await browser.close();
  } finally { srv.kill(); }
  console.log('เสร็จ →', OUT);
}
main().catch((e) => { console.error(e); process.exit(1); });
