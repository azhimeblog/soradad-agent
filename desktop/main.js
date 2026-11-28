// Office Agent — แอปเดสก์ท็อป (Electron)
// เปิดเซิร์ฟเวอร์ office-agent ให้เอง · ไอคอนมุมขวาล่าง · โหมดวอลเปเปอร์หลังไอคอน Desktop · แจ้งเตือนเมื่องานเสร็จ
// รัน: npm start (ในโฟลเดอร์ office-agent) หรือ start-desktop.cmd · แพ็กตัวติดตั้ง: npm run dist · ปล่อยอัปเดต: npm run release
const { app, BrowserWindow, Tray, Menu, Notification, nativeImage, utilityProcess, shell, screen, dialog, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { execFile } = require('child_process');

const OFFICE_DIR = path.resolve(__dirname, '..');
// ไฟล์ที่โปรแกรมภายนอกต้องอ่าน (PowerShell, ไอคอนแจ้งเตือน) อยู่นอก app.asar เมื่อแพ็กแล้ว
const ASSET_DIR = __dirname.replace(/app\.asar([\\/]|$)/, 'app.asar.unpacked$1');
const PORT = Number(process.env.PORT) || 4777;
const BASE = `http://localhost:${PORT}/`;
const ICON = path.join(ASSET_DIR, 'icon.png');
const TRAY_ICON = path.join(ASSET_DIR, 'tray.png');
const CLAUDE_INSTALL = 'irm https://claude.ai/install.ps1 | iex';
const STARTED = Date.now();
const startHidden = process.argv.includes('--hidden');

// หน้าต่างวอลเปเปอร์อยู่หลังทุกอย่าง — อย่าให้ Chromium คิดว่ามันถูกบังแล้วหยุดวาด
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.setAppUserModelId('com.homefittools.office-agent');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

// ---------- ตั้งค่า ----------
const SETTINGS_FILE = path.join(app.getPath('userData'), 'settings.json');
const settings = Object.assign({ wallpaper: false, notify: true }, (() => { try { return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')); } catch { return {}; } })());
const saveSettings = () => { try { fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true }); fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2)); } catch {} };

// ---------- เซิร์ฟเวอร์ ----------
const LOG_FILE = path.join(app.getPath('userData'), 'server.log');
let server = null, serverExternal = false, restarts = 0, quitting = false;

function ping() {
  return new Promise((resolve) => {
    const req = http.get(BASE + 'api/office', { timeout: 1500 }, (res) => { res.resume(); resolve(res.statusCode === 200); });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}
async function waitServer(ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await ping()) return true; await new Promise((r) => setTimeout(r, 300)); }
  return false;
}
function log(line) { try { fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${line}\n`); } catch {} }

function startServer() {
  const env = { ...process.env };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT; delete env.ELECTRON_RUN_AS_NODE;
  // ตัวที่ติดตั้งแล้ว: เก็บข้อมูลงานแยกต่อเครื่องใน %APPDATA%\Office Agent\data (รันจากโฟลเดอร์ = ใช้ office-agent/data เดิม)
  if (app.isPackaged && !env.OFFICE_DATA) env.OFFICE_DATA = path.join(app.getPath('userData'), 'data');
  if (settings.officeRoot && fs.existsSync(settings.officeRoot)) env.OFFICE_ROOT = settings.officeRoot;
  const cwd = app.isPackaged ? app.getPath('userData') : OFFICE_DIR;
  server = utilityProcess.fork(path.join(OFFICE_DIR, 'server.js'), [], { cwd, env, stdio: 'pipe', serviceName: 'Office Agent Server' });
  server.stdout?.on('data', (d) => log(String(d).trimEnd()));
  server.stderr?.on('data', (d) => log('ERR ' + String(d).trimEnd()));
  server.on('exit', (code) => {
    log(`server exited (${code})`);
    server = null;
    if (quitting || restartingServer) return;
    if (restarts++ < 5) setTimeout(startServer, 2000 * restarts); // ล่มเอง → เปิดใหม่ให้
    else dialog.showErrorBox('Office Agent', `เซิร์ฟเวอร์หยุดทำงานหลายครั้ง ดูรายละเอียดได้ที่\n${LOG_FILE}`);
  });
}
let restartingServer = false;
async function restartServer() {
  if (serverExternal) return false;
  restartingServer = true;
  if (server) { const s = server; await new Promise((r) => { s.once('exit', r); s.kill(); setTimeout(r, 4000); }); }
  restartingServer = false; restarts = 0;
  startServer();
  await waitServer();
  for (const w of [win, wallWin]) if (w && !w.isDestroyed()) w.webContents.reload();
  return true;
}

// ---------- เลือกโฟลเดอร์ออฟฟิศ (ทุกโฟลเดอร์ย่อย = 1 ห้อง) ----------
async function chooseRoot() {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'เลือกโฟลเดอร์ออฟฟิศ — ทุกโฟลเดอร์ย่อยข้างในจะกลายเป็น 1 ห้อง',
    defaultPath: settings.officeRoot || path.join(app.getPath('home'), 'Desktop'),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (canceled || !filePaths[0]) return;
  settings.officeRoot = filePaths[0]; saveSettings();
  if (serverExternal) dialog.showMessageBox({ type: 'info', message: 'บันทึกแล้ว', detail: 'ตอนนี้ใช้เซิร์ฟเวอร์ที่เปิดจาก start-office.cmd อยู่ ปิดตัวนั้นแล้วเปิดแอปใหม่เพื่อใช้โฟลเดอร์ใหม่' });
  else await restartServer();
  buildTray();
}
async function resetRoot() { delete settings.officeRoot; saveSettings(); await restartServer(); buildTray(); }

// ---------- เช็กว่ามี Claude Code ไหม (ใช้สั่งงาน) ----------
function hasClaude() {
  return new Promise((resolve) => execFile('where.exe', ['claude'], { windowsHide: true }, (err, out) => resolve(!err && /\S/.test(String(out)))));
}
async function checkClaude(force) {
  if (await hasClaude()) { if (force) dialog.showMessageBox({ type: 'info', title: 'Office Agent', message: 'พบ Claude Code ในเครื่องแล้ว ✅', detail: 'สั่งงานได้เลย (ถ้ายังไม่เคยล็อกอิน ให้เปิด PowerShell พิมพ์ claude แล้วล็อกอินครั้งแรก)' }); return; }
  if (!force && settings.skipClaudeCheck) return;
  const { response, checkboxChecked } = await dialog.showMessageBox({
    type: 'warning', title: 'Office Agent', icon: ICON,
    message: 'ยังไม่พบ Claude Code ในเครื่องนี้',
    detail: `ออฟฟิศเปิดดูได้ แต่จะสั่งงานน้องๆ ไม่ได้จนกว่าจะติดตั้ง Claude Code\n\n1) เปิด PowerShell แล้ววางคำสั่งนี้:\n   ${CLAUDE_INSTALL}\n2) ปิด-เปิด PowerShell ใหม่ พิมพ์  claude  แล้วล็อกอินด้วยบัญชีของคุณ\n3) ปิดแล้วเปิด Office Agent ใหม่`,
    buttons: ['📋 คัดลอกคำสั่งติดตั้ง', '🌐 เปิดหน้าวิธีติดตั้ง', 'ไว้ทีหลัง'], defaultId: 0, cancelId: 2,
    checkboxLabel: 'ไม่ต้องเตือนอีก', checkboxChecked: false,
  });
  if (checkboxChecked) { settings.skipClaudeCheck = true; saveSettings(); }
  if (response === 0) { clipboard.writeText(CLAUDE_INSTALL); notify('คัดลอกแล้ว', 'เปิด PowerShell แล้ววาง (คลิกขวา) เพื่อติดตั้ง Claude Code'); }
  if (response === 1) shell.openExternal('https://docs.claude.com/en/docs/claude-code/setup');
}

// ---------- อัปเดตอัตโนมัติ (GitHub Releases) ----------
let updateReady = null;
function setupUpdates() {
  if (!app.isPackaged) return; // รันจากโฟลเดอร์ = ใช้โค้ดล่าสุดอยู่แล้ว
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch (e) { log('updater unavailable: ' + e.message); return; }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', (e) => log('update error: ' + (e && e.message)));
  autoUpdater.on('update-available', (i) => log('update available: ' + i.version));
  autoUpdater.on('update-downloaded', (i) => {
    updateReady = { version: i.version, install: () => { quitting = true; autoUpdater.quitAndInstall(false, true); } };
    buildTray();
    const n = new Notification({ title: `🔄 Office Agent ${i.version} พร้อมอัปเดต`, body: 'คลิกเพื่อรีสตาร์ตและอัปเดตตอนนี้ (หรือจะอัปเดตเองตอนปิดโปรแกรมครั้งถัดไป)', icon: ICON });
    n.on('click', () => updateReady.install());
    n.show();
  });
  const check = () => autoUpdater.checkForUpdates().catch((e) => log('update check failed: ' + e.message));
  setTimeout(check, 10e3);
  setInterval(check, 4 * 3600e3);
  return check;
}
let checkUpdates = null;

// ---------- หน้าต่างหลัก ----------
let win = null, wallWin = null, tray = null;

function guardLinks(w) {
  // ลิงก์/แท็บใหม่ทั้งหมด (ไฟล์, YouTube, เว็บนอก) เปิดในเบราว์เซอร์ปกติ
  w.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(BASE)) { e.preventDefault(); shell.openExternal(url); } });
}

function showMain() {
  if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return; }
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 900, minHeight: 600, title: 'Office Agent', icon: ICON,
    autoHideMenuBar: true, backgroundColor: '#1b2a4a', show: false,
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.js') },
  });
  guardLinks(win);
  win.loadURL(BASE);
  win.once('ready-to-show', () => win.show());
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault(); win.hide(); // ปิดหน้าต่าง = ซ่อนไว้ ออฟฟิศยังทำงานต่อ
    if (!settings.hintShown) {
      settings.hintShown = true; saveSettings();
      notify('Office Agent ยังทำงานอยู่', 'คลิกไอคอนบ้านที่มุมขวาล่างเพื่อเปิด หรือคลิกขวาเพื่อปิดโปรแกรม');
    }
  });
}

// ---------- โหมดวอลเปเปอร์ ----------
function runWP(args) {
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(ASSET_DIR, 'wallpaper.ps1'), ...args],
      { windowsHide: true, timeout: 30000 }, (err, out, errOut) => resolve(String(out || '').trim() || String(errOut || err || '').trim()));
  });
}

async function startWallpaper() {
  if (wallWin && !wallWin.isDestroyed()) return;
  const disp = screen.getPrimaryDisplay();
  const b = disp.bounds;
  wallWin = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height, frame: false, thickFrame: false, show: false, skipTaskbar: true,
    focusable: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    backgroundColor: '#1b2a4a', title: 'Office Agent Wallpaper',
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  guardLinks(wallWin);
  wallWin.webContents.setAudioMuted(true); // เสียงเอฟเฟกต์ให้ดังจากหน้าต่างหลักอย่างเดียว
  wallWin.on('closed', () => { wallWin = null; });
  await wallWin.loadURL(BASE + '?wallpaper=1');
  const buf = wallWin.getNativeWindowHandle();
  const hwnd = buf.length >= 8 ? buf.readBigUInt64LE(0).toString() : String(buf.readUInt32LE(0));
  const px = screen.dipToScreenRect(null, b);
  wallWin.showInactive();
  const res = await runWP(['attach', hwnd, String(px.x), String(px.y), String(px.width), String(px.height)]);
  log('wallpaper attach: ' + res);
  if (!res.startsWith('OK')) {
    // ฝังหลังไอคอนไม่ได้ → ใช้หน้าต่างเต็มจอชั้นล่างสุดแทน
    wallWin.setAlwaysOnTop(false); wallWin.blur();
    notify('โหมดวอลเปเปอร์', 'ฝังหลังไอคอน Desktop ไม่ได้ (' + res + ') จึงแสดงเป็นหน้าต่างเต็มจอแทน');
  }
  // ให้หน้าเว็บคำนวณขนาดใหม่หลังย้ายเข้า Desktop
  setTimeout(() => wallWin && !wallWin.isDestroyed() && wallWin.webContents.executeJavaScript('window.dispatchEvent(new Event("resize"))').catch(() => {}), 800);
}
async function stopWallpaper() {
  if (wallWin && !wallWin.isDestroyed()) { wallWin.destroy(); wallWin = null; }
  await runWP(['refresh']);
}
async function setWallpaper(on) {
  settings.wallpaper = on; saveSettings();
  if (on) await startWallpaper(); else await stopWallpaper();
  buildTray();
}

// ---------- แจ้งเตือน ----------
function notify(title, body) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, icon: ICON, silent: false });
  n.on('click', showMain);
  n.show();
}
const notified = new Set();
function listenEvents() {
  const req = http.get(BASE + 'api/events', (res) => {
    let buf = '';
    res.setEncoding('utf8');
    res.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
        if (data) { try { onEvent(JSON.parse(data)); } catch {} }
      }
    });
    res.on('end', () => setTimeout(listenEvents, 3000));
  });
  req.on('error', () => setTimeout(listenEvents, 3000));
}
function onEvent(ev) {
  if (!settings.notify) return;
  if (ev.type === 'task' && ev.task) {
    const t = ev.task;
    if ((t.status === 'done' || t.status === 'error') && t.endedAt > STARTED && !notified.has(t.id)) {
      notified.add(t.id);
      const where = t.room ? (String(t.room).startsWith('@') ? 'แผนก ' + t.room : 'ห้อง ' + t.room) : 'ห้องหลัก';
      const what = String(t.prompt || '').replace(/\s+/g, ' ').slice(0, 90);
      notify(t.status === 'done' ? `✅ งานเสร็จแล้ว · ${where}` : `⚠️ งานมีปัญหา · ${where}`, t.status === 'done' ? what : (t.error || what).slice(0, 120));
    }
  } else if (ev.type === 'upload' && ev.item) {
    const q = ev.item;
    if (q.status === 'draft' && q.createdAt > STARTED && !notified.has('u' + q.id)) {
      notified.add('u' + q.id);
      notify('📤 มีคลิปใหม่รออนุมัติ', String(q.title || q.file || '').slice(0, 100));
    }
  }
}

// ---------- ไอคอนมุมขวาล่าง ----------
function loginArgs() { return app.isPackaged ? ['--hidden'] : [app.getAppPath(), '--hidden']; }
function getAutoStart() { return app.getLoginItemSettings({ path: process.execPath, args: loginArgs() }).openAtLogin; }
function setAutoStart(on) { app.setLoginItemSettings({ openAtLogin: on, path: process.execPath, args: loginArgs() }); buildTray(); }

function buildTray() {
  if (!tray) {
    tray = new Tray(nativeImage.createFromPath(TRAY_ICON).resize({ width: 16, height: 16 }));
    tray.setToolTip('Office Agent');
    tray.on('click', showMain);
  }
  const rootLabel = settings.officeRoot ? path.basename(settings.officeRoot) : 'Desktop';
  tray.setContextMenu(Menu.buildFromTemplate([
    ...(updateReady ? [{ label: `🔄 รีสตาร์ตเพื่ออัปเดตเป็น ${updateReady.version}`, click: () => updateReady.install() }, { type: 'separator' }] : []),
    { label: '🏠 เปิดออฟฟิศ', click: showMain },
    { label: '🌐 เปิดในเบราว์เซอร์', click: () => shell.openExternal(BASE) },
    { type: 'separator' },
    { label: '🌲 โหมดวอลเปเปอร์ (หลังไอคอน Desktop)', type: 'checkbox', checked: !!settings.wallpaper, click: (m) => setWallpaper(m.checked) },
    { label: '🔔 แจ้งเตือนเมื่องานเสร็จ', type: 'checkbox', checked: !!settings.notify, click: (m) => { settings.notify = m.checked; saveSettings(); } },
    { label: '🚀 เปิดเองตอนเปิดเครื่อง', type: 'checkbox', checked: getAutoStart(), click: (m) => setAutoStart(m.checked) },
    { type: 'separator' },
    { label: `📂 โฟลเดอร์ออฟฟิศ: ${rootLabel}`, submenu: [
      { label: '📁 เลือกโฟลเดอร์ใหม่…', click: chooseRoot },
      { label: '↩️ กลับไปใช้ Desktop', enabled: !!settings.officeRoot, click: resetRoot },
      { label: '🗂️ เปิดโฟลเดอร์นี้ใน Explorer', click: () => shell.openPath(settings.officeRoot || path.join(app.getPath('home'), 'Desktop')) },
    ] },
    { label: '🛠️ อื่นๆ', submenu: [
      { label: '🤖 เช็ก Claude Code', click: () => checkClaude(true) },
      ...(app.isPackaged ? [{ label: '🔄 เช็กอัปเดตตอนนี้', click: () => checkUpdates && checkUpdates() }] : []),
      { label: '📝 ดู log เซิร์ฟเวอร์', click: () => shell.openPath(LOG_FILE) },
      { label: '💾 เปิดโฟลเดอร์ข้อมูลงาน', click: () => shell.openPath(app.isPackaged ? path.join(app.getPath('userData'), 'data') : path.join(OFFICE_DIR, 'data')) },
      { label: `ℹ️ เวอร์ชัน ${app.getVersion()}${serverExternal ? ' · ใช้เซิร์ฟเวอร์ที่เปิดอยู่แล้ว' : ''}`, enabled: false },
    ] },
    { type: 'separator' },
    { label: '⏻ ปิดโปรแกรม', click: quitApp },
  ]));
}

async function runningTasks() {
  return new Promise((resolve) => {
    http.get(BASE + 'api/tasks', (res) => {
      let s = ''; res.on('data', (d) => (s += d));
      res.on('end', () => { try { resolve(JSON.parse(s).filter((t) => t.status === 'running').length); } catch { resolve(0); } });
    }).on('error', () => resolve(0));
  });
}
async function quitApp() {
  const n = serverExternal ? 0 : await runningTasks();
  if (n) {
    const { response } = await dialog.showMessageBox({ type: 'warning', buttons: ['ปิดเลย', 'ยกเลิก'], defaultId: 1, cancelId: 1, title: 'Office Agent',
      message: `มีงานกำลังทำอยู่ ${n} งาน`, detail: 'ถ้าปิดตอนนี้ งานที่ค้างจะถูกหยุด' });
    if (response !== 0) return;
  }
  quitting = true;
  if (wallWin && !wallWin.isDestroyed()) { wallWin.destroy(); await runWP(['refresh']); }
  app.quit();
}

// ---------- เริ่มทำงาน ----------
app.on('second-instance', showMain);
app.on('window-all-closed', () => {}); // อยู่ที่ไอคอนมุมขวาล่างต่อ
app.on('before-quit', () => { quitting = true; });

app.whenReady().then(async () => {
  // หน้าต่างเว็บในแอป (iframe ในแชท): ให้เว็บที่ห้ามฝัง (X-Frame-Options / frame-ancestors) เปิดในกรอบได้ — เฉพาะ subframe เท่านั้น
  const { session } = require('electron');
  session.defaultSession.webRequest.onHeadersReceived({ urls: ['http://*/*', 'https://*/*'] }, (d, cb) => {
    if (d.resourceType !== 'subFrame') return cb({});
    const h = {};
    for (const [k, v] of Object.entries(d.responseHeaders || {})) {
      const lk = k.toLowerCase();
      if (lk === 'x-frame-options') continue;
      if (lk === 'content-security-policy') { h[k] = v.map((p) => p.replace(/(^|;)\s*frame-ancestors[^;]*/gi, '$1')); continue; }
      h[k] = v;
    }
    cb({ responseHeaders: h });
  });
  serverExternal = await ping();
  if (!serverExternal) startServer();
  if (!(await waitServer())) {
    dialog.showErrorBox('Office Agent', `เปิดเซิร์ฟเวอร์ไม่สำเร็จ (พอร์ต ${PORT})\nดูรายละเอียดได้ที่ ${LOG_FILE}`);
  }
  buildTray();
  listenEvents();
  if (!startHidden) showMain();
  if (settings.wallpaper) startWallpaper();
  checkUpdates = setupUpdates();
  setTimeout(() => checkClaude(false), startHidden ? 3000 : 1500);
  // เปลี่ยนความละเอียดจอ / เสียบจอ → จัดวอลเปเปอร์ใหม่
  const rewall = () => { if (settings.wallpaper) { if (wallWin && !wallWin.isDestroyed()) wallWin.destroy(); wallWin = null; setTimeout(startWallpaper, 1500); } };
  screen.on('display-metrics-changed', rewall);
  screen.on('display-added', rewall);
  screen.on('display-removed', rewall);
});
