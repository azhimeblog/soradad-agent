// ===== AI ภายนอกผ่าน API key (Kimi, OpenRouter) =====
// ใช้ตัวทำงานของ Claude Code เดิม (อ่าน/แก้ไฟล์/รันคำสั่งได้เหมือนเดิม) แต่ส่งคำขอไปที่ endpoint แบบ Anthropic ของเจ้านั้น
// API key เก็บใน %LOCALAPPDATA%\OfficeAgent\providers.json (ที่เดียวกับ token แจ้งเตือน — ไม่อยู่ใน data/ และไม่อยู่ใน repo)
const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');

const SECRET_DIR = process.env.OFFICE_SECRETS || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'OfficeAgent');
const FILE = path.join(SECRET_DIR, 'providers.json');

const PROVIDERS = {
  kimi: {
    name: 'Kimi (Moonshot)', icon: '🌙', base: 'https://api.moonshot.ai/anthropic',
    models: 'https://api.moonshot.ai/v1/models', check: 'https://api.moonshot.ai/v1/models', keyPage: 'https://platform.moonshot.ai/console/api-keys',
  },
  openrouter: {
    name: 'OpenRouter', icon: '🔀', base: 'https://openrouter.ai/api',
    models: 'https://openrouter.ai/api/v1/models', check: 'https://openrouter.ai/api/v1/key', keyPage: 'https://openrouter.ai/keys',
  },
};
// ชื่อโมเดลของ OpenRouter มี / และ : (เช่น moonshotai/kimi-k2) — ส่งผ่าน env ไม่ผ่านบรรทัดคำสั่ง
const PMODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/;

let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch {}
const save = () => { fs.mkdirSync(SECRET_DIR, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(cfg, null, 1)); };
const get = (id) => cfg[id] || {};
const hasKey = (id) => !!(PROVIDERS[id] && get(id).key);

function getJSON(url, key) {
  return new Promise((resolve) => {
    const req = https.request(url, { method: 'GET', headers: key ? { Authorization: 'Bearer ' + key } : {} }, (res) => {
      let d = ''; res.setEncoding('utf8');
      res.on('data', (c) => { d += c; });
      res.on('end', () => { let j = null; try { j = JSON.parse(d); } catch {} resolve({ status: res.statusCode, json: j, text: d.slice(0, 300) }); });
    });
    req.on('error', (e) => resolve({ status: 0, json: null, text: e.message }));
    req.setTimeout(20000, () => req.destroy(new Error('timeout')));
    req.end();
  });
}

module.exports = {
  PROVIDERS, PMODEL_RE, FILE,
  isProvider: (id) => !!PROVIDERS[id],
  hasKey,
  defaultModel: (id) => (PMODEL_RE.test(get(id).model || '') ? get(id).model : ''),
  fallbackAllowed: (id) => !!get(id).fallback,
  // สิ่งที่ส่งให้หน้าเว็บ — ไม่ส่ง key กลับไป แสดงแค่ 4 ตัวท้าย
  publicInfo() {
    const out = {};
    for (const [id, p] of Object.entries(PROVIDERS)) {
      const c = get(id);
      out[id] = { id, name: p.name, icon: p.icon, base: p.base, keyPage: p.keyPage, hasKey: !!c.key, keyEnd: c.key ? String(c.key).slice(-4) : '', model: c.model || '', fallback: !!c.fallback };
    }
    return out;
  },
  set(id, { key, model, fallback }) {
    if (!PROVIDERS[id]) throw new Error('ไม่รู้จักผู้ให้บริการนี้');
    const c = { ...get(id) };
    if (key !== undefined) { const k = String(key).trim(); if (k && !/^[\x21-\x7e]{8,300}$/.test(k)) throw new Error('รูปแบบ API key ไม่ถูกต้อง'); if (k) c.key = k; else delete c.key; }
    if (model !== undefined) { const m = String(model).trim(); if (m && !PMODEL_RE.test(m)) throw new Error('ชื่อโมเดลไม่ถูกต้อง'); c.model = m; }
    if (fallback !== undefined) c.fallback = !!fallback;
    cfg[id] = c; save();
  },
  // ทดสอบว่า key ใช้ได้ (ไม่เสียเงิน — เรียกแค่ API ดูรายการโมเดล/ข้อมูล key)
  async test(id) {
    const p = PROVIDERS[id], c = get(id);
    if (!p) throw new Error('ไม่รู้จักผู้ให้บริการนี้');
    if (!c.key) return { ok: false, msg: 'ยังไม่ได้ใส่ API key' };
    const r = await getJSON(p.check, c.key);
    if (r.status === 200) {
      let extra = '';
      if (id === 'openrouter' && r.json && r.json.data) { const d = r.json.data; extra = d.limit_remaining != null ? ` · เครดิตเหลือ $${Number(d.limit_remaining).toFixed(2)}` : d.usage != null ? ` · ใช้ไปแล้ว $${Number(d.usage).toFixed(2)}` : ''; }
      return { ok: true, msg: 'เชื่อมต่อได้ ✅' + extra };
    }
    if (r.status === 401 || r.status === 403) return { ok: false, msg: 'API key ไม่ถูกต้องหรือถูกยกเลิก' };
    return { ok: false, msg: `เชื่อมต่อไม่ได้ (${r.status || 'ไม่มีอินเทอร์เน็ต'}) ${r.text || ''}`.trim() };
  },
  // รายชื่อโมเดล (ดึงสดจากผู้ให้บริการ) — OpenRouter เอาเฉพาะโมเดลที่ใช้เครื่องมือได้ (จำเป็นต่อการอ่าน/แก้ไฟล์)
  async listModels(id) {
    const p = PROVIDERS[id];
    if (!p) return [];
    const r = await getJSON(p.models, id === 'kimi' ? get(id).key : null);
    const data = (r.json && (r.json.data || r.json.models)) || [];
    let list = data.filter((m) => m && PMODEL_RE.test(String(m.id || '')));
    if (id === 'openrouter') list = list.filter((m) => !Array.isArray(m.supported_parameters) || m.supported_parameters.includes('tools'));
    return list.map((m) => {
      let desc = '';
      if (m.pricing && m.pricing.prompt != null) {
        const inp = Number(m.pricing.prompt) * 1e6, out = Number(m.pricing.completion) * 1e6;
        desc = inp === 0 && out === 0 ? 'ฟรี' : `$${inp.toFixed(2)} / $${out.toFixed(2)} ต่อ 1M token`;
      }
      if (m.context_length) desc += (desc ? ' · ' : '') + Math.round(m.context_length / 1000) + 'k context';
      return { id: String(m.id), name: String(m.name || m.id).slice(0, 80), desc };
    }).sort((a, b) => a.id.localeCompare(b.id)).slice(0, 500);
  },
  // env สำหรับรัน claude ให้คุยกับผู้ให้บริการนี้แทน Anthropic
  env(id, model, baseEnv) {
    const p = PROVIDERS[id], c = get(id);
    if (!p || !c.key) throw new Error(`ยังไม่ได้ใส่ API key ของ ${p ? p.name : id}`);
    const m = PMODEL_RE.test(model || '') ? model : PMODEL_RE.test(c.model || '') ? c.model : '';
    if (!m) throw new Error(`ยังไม่ได้เลือกโมเดลของ ${p.name} — เลือกใน ⚙️ ตั้งค่า › AI ภายนอก`);
    const env = { ...baseEnv };
    delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
    env.ANTHROPIC_BASE_URL = p.base;
    env.ANTHROPIC_AUTH_TOKEN = c.key;
    env.ANTHROPIC_API_KEY = ''; // ต้องว่าง ไม่งั้น claude ใช้ key ของ Anthropic แทน
    for (const k of ['ANTHROPIC_MODEL', 'ANTHROPIC_DEFAULT_OPUS_MODEL', 'ANTHROPIC_DEFAULT_SONNET_MODEL', 'ANTHROPIC_DEFAULT_HAIKU_MODEL', 'ANTHROPIC_SMALL_FAST_MODEL', 'CLAUDE_CODE_SUBAGENT_MODEL']) env[k] = m;
    env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = '1';
    // แยกโฟลเดอร์ตั้งค่า ไม่ใช้ล็อกอิน Claude ของคุณ และแชทของ AI ภายนอกไม่ไปปนกับแชท Claude
    env.CLAUDE_CONFIG_DIR = path.join(SECRET_DIR, 'provider-home', id);
    fs.mkdirSync(env.CLAUDE_CONFIG_DIR, { recursive: true });
    return { env, model: m };
  },
};
