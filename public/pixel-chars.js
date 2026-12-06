// ===== ตัวละครพิกเซล (32×46) + แมวประจำบ้าน (24×18) — วาดด้วยโค้ด ไม่ต้องมีไฟล์รูป =====
// แทนที่ charSVG เดิม (ใช้ในแผงห้อง/ตั้งค่า/ทีม) ด้วยภาพพิกเซล และมี PIXC.frame() ให้ฉากใช้ทำอนิเมชัน
(function (root) {
  const { Raster, sh, mix } = PIX;
  const INK = '#2d2240', PINK = '#ff8fab', W = 32, H = 46;

  // ---------- ท่าทาง ----------
  const POSES = {
    idle0: {}, idle1: { dy: 1 }, blink: { eyes: 'closed' },
    walk0: { legs: [-1, 0], swing: 1 }, walk1: { dy: -1 }, walk2: { legs: [0, -1], swing: -1 }, walk3: { dy: -1 },
    sit0: { sit: 1, arms: ['type', 'type'], ay: [0, -1] }, sit1: { sit: 1, arms: ['type', 'type'], ay: [-1, 0] },
    rest0: { sit: 1 }, rest1: { sit: 1, dy: 1, eyes: 'closed' },
    wave0: { arms: ['down', 'up'] }, wave1: { arms: ['down', 'up2'] },
    cheer0: { arms: ['up', 'up'], eyes: 'happy', dy: -2, noLegsLift: 1 }, cheer1: { arms: ['up', 'up'], eyes: 'happy' },
    lift0: { arms: ['mid', 'mid'], bar: 'mid' }, lift1: { arms: ['up', 'up'], bar: 'up', dy: -1 },
    drink0: { arms: ['down', 'mug'] }, drink1: { arms: ['down', 'mug2'], eyes: 'closed' },
    squat0: {}, squat1: { dy: 3, squat: 1 },
    sing0: { arms: ['down', 'mic'], mouth: 'open' }, sing1: { arms: ['up', 'mic'], mouth: 'open', eyes: 'closed', dy: -1 }, sing2: { arms: ['down', 'mic'], eyes: 'happy', dy: 1 },
    talk0: { mouth: 'open' }, talk1: {},
    sweep0: { arms: ['type', 'type'], ay: [0, -1], broom: 0 }, sweep1: { arms: ['type', 'type'], ay: [-1, 0], broom: 3, dy: 1 },
  };

  // ---------- ส่วนประกอบตามสายพันธุ์ ----------
  function look(a) {
    const b = a.body, l = a.belly;
    const s = { arms: b, feet: sh(b, -0.12), belly: l, head: 'ball', ears: null, earsFront: null, face: null, eyes: 'normal', mouth: 'smile', nose: null, tail: null, extra: null };
    switch (a.species) {
      case 'bear':
        s.ears = (R, Y) => { for (const x of [8, 25]) { R.ball(x, Y - 6, 3.3, 3.3, b); R.ellipse(x, Y - 6, 1.6, 1.6, sh(l, -0.08)); } };
        s.face = (R, Y) => R.ellipse(16.5, Y + 4, 4.5, 3, l); s.nose = 'dark'; break;
      case 'cat':
        s.ears = (R, Y) => {
          R.fillPoly([[5.5, Y - 1], [7.5, Y - 13], [14.5, Y - 6]], b); R.fillPoly([[27.5, Y - 1], [25.5, Y - 13], [18.5, Y - 6]], b);
          R.fillPoly([[8, Y - 4], [8.6, Y - 10], [12, Y - 6]], '#ff9fba'); R.fillPoly([[25, Y - 4], [24.4, Y - 10], [21, Y - 6]], '#ff9fba');
        };
        s.mouth = 'w'; s.nose = 'pink';
        s.extra = (R, Y) => { R.px([[5, Y + 3], [6, Y + 3], [7, Y + 4], [26, Y + 3], [27, Y + 3], [25, Y + 4]], '#2d224066'); };
        s.tail = (R, B, f) => { const w = f & 1; [[8, B + 3], [5.5, B + 1.5], [4, B - 1], [4 + w, B - 4], [5.5 + w, B - 7]].forEach(([x, y]) => R.ball(x, y, 1.9, 1.9, b)); };
        break;
      case 'bunny':
        s.ears = (R, Y, f) => {
          R.ball(12.5, Y - 14, 2.7, 7, b); R.ball(20.5 + (f & 1 ? 0.5 : 0), Y - 15, 2.7, 7, b);
          R.ellipse(12.5, Y - 13.5, 1, 5, '#ffc2d1'); R.ellipse(20.5 + (f & 1 ? 0.5 : 0), Y - 14.5, 1, 5, '#ffc2d1');
        };
        s.nose = 'pink'; s.mouth = 'w'; break;
      case 'chick':
        s.ears = (R, Y) => R.px([[15, Y - 9], [16, Y - 10], [16, Y - 9], [17, Y - 11], [17, Y - 10], [18, Y - 9], [18, Y - 12]], sh(b, -0.15));
        s.mouth = 'beak'; s.feet = '#ffb347'; s.arms = sh(b, -0.06); break;
      case 'frog':
        s.ears = (R, Y) => { for (const x of [11, 22]) { R.ball(x, Y - 6.5, 4.2, 3.8, b); R.ellipse(x, Y - 6.5, 2.7, 2.5, '#ffffff'); R.rect(x - 1, Y - 7, 2, 2, INK); R.set(x - 1, Y - 7, '#ffffff'); } };
        s.eyes = 'none'; s.mouth = 'wide'; s.face = (R, Y) => R.ellipse(16.5, Y + 4, 7, 3, l); break;
      case 'robot':
        s.head = 'robot'; s.eyes = 'robot'; s.mouth = 'none'; s.arms = sh(b, -0.1); s.feet = '#8a93a8';
        s.ears = (R, Y) => { R.rect(16, Y - 12, 1, 4, '#8a93a8'); R.ball(16.5, Y - 13, 1.8, 1.8, '#ff6b8a'); R.rect(3, Y - 2, 3, 5, '#8a93a8'); R.rect(27, Y - 2, 3, 5, '#8a93a8'); };
        s.extra = (R, Y, B) => { R.ball(16.5, B - 1, 2, 2, '#ff6b8a'); }; break;
      case 'panda':
        s.ears = (R, Y) => { R.ball(8, Y - 6, 3.2, 3.2, INK); R.ball(25, Y - 6, 3.2, 3.2, INK); };
        s.face = (R, Y) => { R.ellipse(12.5, Y + 1, 2.8, 2.4, INK); R.ellipse(20.5, Y + 1, 2.8, 2.4, INK); };
        s.eyes = 'panda'; s.nose = 'dark'; s.arms = '#3a3150'; s.feet = '#3a3150'; break;
      case 'fox':
        s.ears = (R, Y) => {
          const f = (i, j) => (j < Y - 10 ? INK : b);
          R.fillPoly([[5.5, Y], [6.5, Y - 14], [14.5, Y - 6]], f); R.fillPoly([[27.5, Y], [26.5, Y - 14], [18.5, Y - 6]], f);
        };
        s.face = (R, Y) => { R.ellipse(16.5, Y + 4, 7.5, 3.4, l); R.fillPoly([[7, Y + 1], [12, Y + 2], [9, Y + 5]], l); R.fillPoly([[26, Y + 1], [21, Y + 2], [24, Y + 5]], l); };
        s.nose = 'dark'; s.mouth = 'w';
        s.tail = (R, B, f) => { const w = f & 1; R.ball(5 + w * 0.5, B - 3, 4.2, 6.5, b, {}); R.ellipse(4.5 + w * 0.5, B - 8, 2.6, 2.2, '#fff8f0'); }; break;
      case 'owl':
        s.ears = (R, Y) => { R.fillPoly([[6.5, Y - 4], [7, Y - 11], [12.5, Y - 7]], b); R.fillPoly([[26.5, Y - 4], [26, Y - 11], [20.5, Y - 7]], b); };
        s.eyes = 'owl'; s.mouth = 'beakS';
        s.extra = (R, Y, B) => { const c = sh(b, -0.1); R.px([[14, B], [15, B + 1], [16, B], [17, B + 1], [18, B], [15, B + 3], [16, B + 4], [17, B + 3], [18, B + 4]], c); }; break;
      case 'penguin':
        s.face = (R, Y) => { R.ellipse(13.5, Y + 1, 3.6, 4.2, '#ffffff'); R.ellipse(19.5, Y + 1, 3.6, 4.2, '#ffffff'); R.ellipse(16.5, Y + 3.5, 5.5, 3.5, '#ffffff'); };
        s.mouth = 'beak'; s.feet = '#ffa53b'; break;
      case 'dino':
        s.ears = (R, Y) => { const c = sh(b, -0.25); for (let k = 0; k < 3; k++) R.fillPoly([[10 + 4 * k, Y - 7], [12 + 4 * k, Y - 12], [14.5 + 4 * k, Y - 7]], c); };
        s.tail = (R, B) => R.fillPoly([[11, B - 3], [1, B + 6], [3, B + 7.5], [12, B + 4]], b);
        s.extra = (R, Y) => R.px([[15, Y + 3], [18, Y + 3]], INK); break;
      case 'hamster':
        s.head = 'wide';
        s.ears = (R, Y) => { for (const x of [8, 25]) { R.ball(x, Y - 7, 2.6, 2.6, b); R.set(x, Y - 7, '#ffc2d1'); R.set(x - 1, Y - 7, '#ffc2d1'); } };
        s.face = (R, Y) => { R.ellipse(16.5, Y + 4, 6.5, 3.2, l); R.ball(8.5, Y + 3, 3, 2.6, l); R.ball(24.5, Y + 3, 3, 2.6, l); };
        s.nose = 'pink'; break;
      case 'dog': {
        const ear = sh(b, -0.38);
        s.earsFront = (R, Y, f) => { R.ball(6.5, Y + 1 + (f & 1 ? 0.5 : 0), 3, 5.6, ear); R.ball(26.5, Y + 1, 3, 5.6, ear); };
        s.face = (R, Y) => R.ellipse(16.5, Y + 4, 4.8, 3, l); s.nose = 'big'; s.mouth = 'tongue';
        s.extra = (R, Y) => R.ellipse(20.5, Y - 4, 2.5, 2, sh(b, -0.2));
        s.tail = (R, B, f) => { const up = f & 1; R.ball(6, B - (up ? 6 : 3), 1.8, 3.4, b); }; break;
      }
      case 'unicorn':
        s.ears = (R, Y) => { R.fillPoly([[7.5, Y - 4], [8.5, Y - 10], [13, Y - 7]], b); R.fillPoly([[25.5, Y - 4], [24.5, Y - 10], [20, Y - 7]], b); };
        s.extra = (R, Y) => {
          R.fillPoly([[14.5, Y - 7], [16.5, Y - 17], [18.5, Y - 7]], (i, j) => ((j + i) % 3 === 0 ? '#e9b93b' : '#ffe07a'));
          [['#ffb3d9', 8, Y - 6], ['#ffe07a', 11, Y - 9], ['#b9a8ff', 6, Y - 1], ['#9fe4ff', 6, Y + 4]].forEach(([c, x, y]) => R.ball(x, y, 2.8, 2.8, c));
        };
        s.tail = (R, B) => { R.ball(5, B - 1, 3, 4, '#b9a8ff'); R.ball(4, B - 5, 2.4, 2.4, '#ffb3d9'); }; break;
      case 'koala':
        s.ears = (R, Y) => { for (const x of [5.5, 27.5]) { R.ball(x, Y - 4, 4.8, 4.8, b); R.ellipse(x, Y - 4, 2.7, 2.7, '#f1f1f6'); } };
        s.nose = 'koala'; s.eyes = 'sleepy'; break;
      case 'duck':
        s.ears = (R, Y) => R.px([[16, Y - 9], [16, Y - 10], [17, Y - 11], [17, Y - 10]], sh(b, -0.12));
        s.mouth = 'bill'; s.feet = '#ffa53b'; break;
    }
    return s;
  }

  // ---------- แบบ "คน" (ค่าเริ่มต้น) — เรียงตาม ROSTER ใน characters.js ----------
  let STYLE = 'human';
  try { STYLE = localStorage.getItem('oa-charStyle') || 'human'; } catch (e) {}
  if (!['human', 'animal', 'cat', 'hero'].includes(STYLE)) STYLE = 'human';
  try { document.documentElement.dataset.charstyle = STYLE; } catch (e) {}
  const HUMANS = [
    { g: 'm', skin: '#f1c7a0', hair: '#4a2f1d', style: 'neat', shirt: '#2f3f6e', pants: '#2d2a40', th: 'หัวหน้าทีมใจดี' },
    { g: 'f', skin: '#f6d5b8', hair: '#e46a9a', style: 'long', shirt: '#ffb3c7', pants: '#5b5f7a', th: 'สาวตาไวสายตรวจงาน' },
    { g: 'f', skin: '#f6d5b8', hair: '#e8e4f0', style: 'bob', shirt: '#9fd3ff', pants: '#4a4760', th: 'นักเขียนสายโฟกัส' },
    { g: 'm', skin: '#e0ac80', hair: '#2d2240', style: 'short', shirt: '#ffd23f', pants: '#3d6b8f', th: 'ผู้ประสานงานสายร่าเริง' },
    { g: 'f', skin: '#c98e62', hair: '#3a2414', style: 'long', shirt: '#8fe3c4', pants: '#6b4426', th: 'สาวใจเย็นสายจัดระเบียบ' },
    { g: 'm', skin: '#f1c7a0', hair: '#3d3a52', style: 'spiky', shirt: '#6d8fb5', pants: '#2d2a40', th: 'โปรแกรมเมอร์สายเนิร์ด', eyes: 'visor' },
    { g: 'm', skin: '#f6d5b8', hair: '#1d1428', style: 'neat', shirt: '#f4f1fb', pants: '#4d944c', th: 'นักวิเคราะห์ข้อมูล' },
    { g: 'f', skin: '#f1c7a0', hair: '#e2742a', style: 'ponytail', shirt: '#ffa86b', pants: '#3d3a52', th: 'สาวนักเทรดไหวพริบดี' },
    { g: 'm', skin: '#e0ac80', hair: '#c9c3d6', style: 'bald', shirt: '#9a6b4a', pants: '#4e2f19', th: 'ปราชญ์ SEO ผู้รอบรู้' },
    { g: 'm', skin: '#f6d5b8', hair: '#1d1428', style: 'short', shirt: '#3f4f7e', pants: '#2d2a40', th: 'แอดมินเว็บสายสุขุม' },
    { g: 'm', skin: '#f1c7a0', hair: '#5a3a22', style: 'hood', shirt: '#7fcf6e', pants: '#4a4760', th: 'เด็กไฟแรงชุดไดโน' },
    { g: 'f', skin: '#f6d5b8', hair: '#8a5a33', style: 'bob', shirt: '#f5c99b', pants: '#6b4a8f', th: 'สาวอาร์ตสายกราฟิก' },
    { g: 'm', skin: '#a8714d', hair: '#2d1d14', style: 'curly', shirt: '#c99568', pants: '#3d6b8f', th: 'หนุ่มขยันดูแลลูกค้า' },
    { g: 'f', skin: '#f6d5b8', hair: '#c9a6ff', style: 'long', shirt: '#ffffff', pants: '#9fd3ff', th: 'ครีเอทีฟไอเดียบรรเจิด', rainbow: 1 },
    { g: 'f', skin: '#e0ac80', hair: '#6b4a2f', style: 'bun', shirt: '#b9bfcc', pants: '#4a4760', th: 'แอดมินตอบแชทใจเย็น', eyes: 'sleepy' },
    { g: 'm', skin: '#f1c7a0', hair: '#e0c080', style: 'short', shirt: '#fffdf2', pants: '#4d8bff', th: 'นักออกแบบ flow ช่างพูด', collar: '#4d8bff' },
    { g: 'm', skin: '#f1c7a0', hair: '#1d1428', style: 'neat', shirt: '#3a3346', pants: '#2d2a40', th: 'ผู้กำกับวิดีโอ' },
    { g: 'f', skin: '#f6d5b8', hair: '#7a4a2a', style: 'pigtails', shirt: '#dcb48e', pants: '#4a4760', th: 'สาวมือตัดต่อ' },
    { g: 'f', skin: '#c98e62', hair: '#1d1428', style: 'bun', shirt: '#e0709a', pants: '#3d3a52', th: 'ผู้ดูแลช่อง YouTube' },
    { g: 'm', skin: '#f1c7a0', hair: '#e6b24a', style: 'short', shirt: '#ffd97a', pants: '#6b4426', th: 'นักวางแผนสายระเบียบ' },
  ];
  const idxOf = (a) => (typeof a.idx === 'number' ? a.idx : Math.max(0, (root.ROSTER || []).findIndex((r) => r.name === a.name)));
  // สีที่ผู้ใช้ปรับเอง (มาจาก /api/office → window.CHAR_STYLE[idx])
  const custom = (a) => (a.human ? null : (root.CHAR_STYLE || {})[idxOf(a)] || null);
  function defaultsOf(i) {
    const a = (root.ROSTER || [])[i] || {}, h = HUMANS[i % HUMANS.length];
    return STYLE === 'human' ? { accent: a.accent, shirt: h.shirt, pants: h.pants, hair: h.hair, skin: h.skin } : { accent: a.accent, body: a.body };
  }
  function humanLook(a) {
    const cs = custom(a) || {};
    const base = a.human || HUMANS[idxOf(a) % HUMANS.length]; // a.human = ตัวละครพิเศษ (เช่น พี่นัท)
    const h = { ...base, ...['shirt', 'pants', 'hair', 'skin'].reduce((o, k) => (cs[k] ? { ...o, [k]: cs[k] } : o), {}) };
    if (cs.hair) h.rainbow = 0;
    const hc = h.hair, hl = sh(hc, 0.32), st = h.style;
    const hcol = (j, Y) => (h.rainbow ? ['#ffb3d9', '#c9a6ff', '#9fe4ff', '#ffe07a'][(((j - Y + 20) >> 1) % 4 + 4) % 4] : hc);
    const s = { head: 'human', bodyCol: h.shirt, plainBody: 1, arms: h.shirt, belly: h.shirt, feet: h.pants, hand: h.skin, skin: h.skin, eyes: h.eyes || 'normal', lash: h.g === 'f', mouth: 'smile', nose: null, tail: null, ears: null, face: null, extra: null };
    // ผมด้านหลัง (วาดก่อนลำตัว)
    s.tail = (R, B) => {
      const Y = B - 14;
      if (st === 'long') R.ellipse(16.5, Y + 5, 11, 10.5, (i, j) => hcol(j, Y));
      if (st === 'ponytail') R.ball(27, Y + 3, 3, 6.5, hc);
      if (st === 'pigtails') { R.ball(5.5, Y + 4, 3, 5.5, hc); R.ball(27.5, Y + 4, 3, 5.5, hc); }
    };
    // หู ฮู้ด มวยผม (วาดก่อนหัว)
    s.ears = (R, Y) => {
      if (st === 'hood') {
        R.ball(16.5, Y, 12, 10.6, h.shirt);
        for (let k = 0; k < 3; k++) R.fillPoly([[10 + 4 * k, Y - 9], [12 + 4 * k, Y - 14], [14.5 + 4 * k, Y - 9]], sh(h.shirt, -0.28));
        return;
      }
      R.ball(6.8, Y + 1, 1.7, 2.2, h.skin); R.ball(26.2, Y + 1, 1.7, 2.2, h.skin);
      if (st === 'bun') R.ball(16.5, Y - 10, 3.8, 3.4, hc);
    };
    // ผมด้านหน้า (วาดหลังหัว ก่อนตา)
    s.face = (R, Y) => {
      if (st === 'hood') { R.rect(10, Y - 3, 13, 2, hc); return; }
      if (st === 'bald') { R.rect(6, Y - 4, 2, 5, hc); R.rect(25, Y - 4, 2, 5, hc); R.px([[12, Y - 7], [13, Y - 7]], sh(h.skin, 0.4)); return; }
      if (st === 'curly') for (let k = 0; k <= 8; k++) { const t = Math.PI + (k / 8) * Math.PI; R.ball(16.5 + Math.cos(t) * 9.6, Y - 2 + Math.sin(t) * 7.4, 2.9, 2.7, hc); }
      R.ellipse(16.5, Y - 2, 10.8, 8, (i, j, nx, ny) => (j <= Y - 3 ? (ny < -0.72 && nx < -0.05 ? hl : hcol(j, Y)) : null));
      const c = (j) => hcol(j, Y);
      if (st === 'neat') { for (let x = 8; x <= 19; x++) R.set(x, Y - 2, c(Y - 2)); for (let x = 8; x <= 13; x++) R.set(x, Y - 1, c(Y - 1)); }
      else if (st === 'bob') { for (let x = 8; x <= 25; x++) R.set(x, Y - 2, c(Y - 2)); R.rect(6, Y - 3, 3, 8, c(Y)); R.rect(24, Y - 3, 3, 8, c(Y)); }
      else {
        for (let x = 8; x <= 25; x++) { if (x % 3) R.set(x, Y - 2, c(Y - 2)); if (x % 4 === 1) R.set(x, Y - 1, c(Y - 1)); }
        if (st === 'long') { for (let j = Y - 3; j < Y + 8; j++) { R.rect(6, j, 3, 1, c(j)); R.rect(24, j, 3, 1, c(j)); } }
        else { R.rect(6, Y - 3, 2, 3, hc); R.rect(25, Y - 3, 2, 3, hc); }
      }
      if (st === 'spiky') [[9, 7, 10, 13, 13, 8], [13, 8, 15, 14, 18, 8], [18, 8, 21, 13, 23, 7], [22, 6, 26, 10, 25, 4]].forEach(([a, b, c2, d, e, f]) => R.fillPoly([[a, Y - b], [c2, Y - d], [e, Y - f]], hc));
      if (st === 'ponytail') R.rect(25, Y - 4, 2, 2, '#ff5d8f');
      if (st === 'pigtails') { R.rect(6, Y, 2, 2, '#ff5d8f'); R.rect(25, Y, 2, 2, '#ff5d8f'); }
    };
    // คอเสื้อ กระดุม
    s.extra = (R, Y, B) => {
      R.px([[15, B - 6], [16, B - 5], [17, B - 5], [18, B - 6]], h.skin);
      if (h.collar) { R.rect(11, B - 6, 4, 2, h.collar); R.rect(19, B - 6, 4, 2, h.collar); }
      else if (st !== 'hood') R.px([[16, B - 2], [16, B + 1]], sh(h.shirt, -0.3));
    };
    return s;
  }
  if (STYLE === 'human' && root.ROSTER) root.ROSTER.forEach((r, i) => { if (HUMANS[i]) r.th = HUMANS[i].th; });

  // ---------- เครื่องประดับ ----------
  function accessory(R, k, Y, B) {
    switch (k) {
      case 'crown': {
        const g = '#ffd23f', g2 = '#e0a100';
        R.rect(11, Y - 10, 11, 2, g); R.rect(11, Y - 9, 11, 1, g2);
        R.px([[11, Y - 11], [11, Y - 12], [16, Y - 11], [17, Y - 11], [16, Y - 12], [17, Y - 12], [16, Y - 13], [21, Y - 11], [21, Y - 12], [13, Y - 11], [19, Y - 11]], g);
        R.px([[16, Y - 10], [17, Y - 10]], '#ff4d7a'); break;
      }
      case 'tie': R.px([[16, B - 5], [17, B - 5]], '#d6365d'); R.rect(16, B - 4, 2, 1, '#ff6b8a'); R.rect(15, B - 3, 4, 4, '#ff6b8a'); R.rect(16, B + 1, 2, 1, '#ff6b8a'); R.px([[18, B - 3], [18, B - 2]], '#d6365d'); break;
      case 'bow': R.px([[22, Y - 10], [22, Y - 9], [22, Y - 8], [23, Y - 9], [25, Y - 9], [26, Y - 10], [26, Y - 9], [26, Y - 8]], '#ff5d8f'); R.set(24, Y - 9, '#c93a68'); break;
      case 'headphones': {
        for (let i = 7; i <= 26; i++) { const t = (i + 0.5 - 16.5) / 10; R.set(i, Math.round(Y - 9.6 * Math.sqrt(Math.max(0, 1 - t * t))) - 1, '#5b5f7a'); }
        R.rect(4, Y - 2, 4, 6, '#7b6cf6'); R.rect(25, Y - 2, 4, 6, '#7b6cf6'); R.rect(5, Y - 1, 1, 3, '#a99cff'); R.rect(26, Y - 1, 1, 3, '#a99cff'); break;
      }
      case 'cap':
        R.ellipse(16.5, Y - 6, 9.6, 4.2, (i, j) => (j <= Y - 5 ? (i > 19 ? '#e04f4f' : '#ff6b6b') : null));
        R.rect(19, Y - 5, 11, 2, '#c63f3f'); R.set(16, Y - 10, '#c63f3f'); break;
      case 'flower':
        R.px([[23, Y - 10], [21, Y - 8], [25, Y - 8], [22, Y - 6], [24, Y - 6], [22, Y - 9], [24, Y - 9]], '#ff9ec4'); R.px([[23, Y - 8], [23, Y - 7]], '#ffd23f'); break;
      case 'glasses': {
        const c = '#3d3550';
        for (const x0 of [10, 18]) { R.rect(x0, Y - 1, 6, 1, c); R.rect(x0, Y + 3, 6, 1, c); R.rect(x0, Y, 1, 3, c); R.rect(x0 + 5, Y, 1, 3, c); }
        R.rect(16, Y, 2, 1, c); break;
      }
      case 'bigglasses':
        for (const cx of [12.5, 20.5]) R.ellipse(cx, Y + 1, 4.4, 4.4, (i, j, nx, ny) => (nx * nx + ny * ny > 0.55 ? '#6b4a2f' : null)); break;
      case 'scarf': case 'redscarf': {
        const c = k === 'scarf' ? '#7bc6ff' : '#ff5d6c', c2 = sh(c, -0.25);
        R.rect(10, B - 6, 14, 3, c); R.rect(10, B - 4, 14, 1, c2);
        if (k === 'scarf') R.rect(19, B - 3, 2, 5, c2); else R.rect(12, B - 3, 2, 5, c2); break;
      }
      case 'beret': R.ellipse(14.5, Y - 8, 9.5, 3.2, (i) => (i > 18 ? '#c43d4b' : '#e0505f')); R.px([[14, Y - 11], [14, Y - 12]], '#c43d4b'); break;
      case 'bandana':
        for (let r = 0; r < 5; r++) R.rect(11 + r, B - 6 + r, 12 - 2 * r, 1, '#ff6b6b');
        R.px([[14, B - 5], [18, B - 5], [16, B - 3]], '#ffffff'); break;
      case 'headset':
        for (let i = 7; i <= 26; i++) { const t = (i + 0.5 - 16.5) / 10; R.set(i, Math.round(Y - 9.6 * Math.sqrt(Math.max(0, 1 - t * t))) - 1, '#4a4760'); }
        R.rect(4, Y - 1, 3, 5, '#4a4760'); R.line(6, Y + 4, 11, Y + 6, '#4a4760'); R.rect(11, Y + 5, 2, 2, '#ff6b8a'); break;
      case 'sailor':
        R.rect(10, Y - 12, 14, 4, '#ffffff'); R.rect(10, Y - 10, 14, 1, '#4d8bff'); R.rect(8, Y - 8, 18, 1, '#f0f0f0'); break;
    }
  }

  // ---------- ประกอบร่าง ----------
  function build(a, name, st) {
    const p = POSES[name] || POSES.idle0, s = STYLE === 'human' || a.human ? humanLook(a) : look(a), b = s.bodyCol || a.body;
    const R = new Raster(W, H);
    const dy = p.dy || 0, Y = 20 + dy + (p.sit ? 3 : 0), B = 34 + dy + (p.sit ? 3 : 0);
    const f = name.charCodeAt(name.length - 1) & 1;
    if (s.tail) s.tail(R, B, f);
    // ขา
    if (!p.sit) {
      const legs = p.squat ? [0, 0] : p.legs || [0, 0];
      const lh = p.squat ? 2 : 4;
      [[11, legs[0]], [18, legs[1]]].forEach(([x0, up], k) => {
        const sx = up ? 1 : 0;
        R.rect(x0 + sx, 43 - lh + up, 3, lh, s.feet);
        R.rect(x0 - (k ? 0 : 1) + sx, 43 + up, 4, 1, sh(s.feet, -0.18));
      });
    }
    // ลำตัว
    if (s.head === 'robot') { R.rect(10, B - 6, 13, 12, b); R.rect(10, B - 6, 13, 2, sh(b, 0.3)); R.rect(21, B - 4, 2, 10, sh(b, -0.25)); R.rect(13, B - 2, 7, 6, a.belly); }
    else if (s.plainBody) R.ball(16.5, B, 7, 6.4, b);
    else { R.ball(16.5, B, 7.2, 6.4, b); R.ellipse(17, B + 1, 4.2, 3.8, s.belly); R.ellipse(16.2, B, 2.2, 1.6, sh(s.belly, 0.3)); }
    // เครื่องประดับคอ
    for (const k of a.acc || []) if (['tie', 'scarf', 'redscarf', 'bandana'].includes(k)) accessory(R, k, Y, B);
    // แขน
    const arms = p.arms || ['down', 'down'], ay = p.ay || [0, 0], sw = p.swing || 0;
    arms.forEach((m, k) => {
      const side = k ? 1 : -1, cx = 16.5 + side * 7.5, yy = B + 1 + (ay[k] || 0) + (k ? -sw : sw);
      if (m === 'down') R.ball(cx, yy, 2.3, 3.3, s.arms);
      else if (m === 'type') R.ball(16.5 + side * 5, B + 2 + (ay[k] || 0), 2.6, 2.1, s.arms);
      else if (m === 'up') R.ball(16.5 + side * 9, B - 9, 2.2, 3.4, s.arms);
      else if (m === 'up2') R.ball(16.5 + side * 10, B - 8, 2.2, 3.4, s.arms);
      else if (m === 'mid') R.ball(16.5 + side * 9, B - 4, 2.4, 2.8, s.arms);
      else if (m === 'mic') { R.ball(22, B - 4, 2.3, 2.8, s.arms); R.line(22, Y + 6, 24, Y + 9, '#3d3a52'); R.ball(21.5, Y + 5, 2, 2, '#ffc24a'); }
      else if (m === 'mug' || m === 'mug2') {
        const mx = m === 'mug' ? 21 : 19, my = m === 'mug' ? B - 3 : Y + 3;
        R.ball(m === 'mug' ? 22 : 21, m === 'mug' ? B : B - 4, 2.3, 2.8, s.arms);
        R.rect(mx, my, 4, 4, '#f4ece0'); R.rect(mx + 3, my + 1, 1, 2, '#d9cdb8'); R.rect(mx, my, 4, 1, '#7a4a2a');
      }
      if (s.hand) { // มือ (สีผิว) ที่ปลายแขนเสื้อ
        const hx = (d) => Math.floor(16.5 + side * d) - 1;
        if (m === 'down') R.rect(Math.floor(cx) - 1, Math.floor(yy) + 2, 2, 2, s.hand);
        else if (m === 'type') R.rect(hx(5), B + 3 + (ay[k] || 0), 2, 2, s.hand);
        else if (m === 'up') R.rect(hx(9), B - 13, 2, 2, s.hand);
        else if (m === 'up2') R.rect(hx(10), B - 12, 2, 2, s.hand);
        else if (m === 'mid') R.rect(hx(9), B - 7, 2, 2, s.hand);
      }
    });
    if (p.broom != null) { // ไม้กวาด (พี่นัท)
      const o = p.broom;
      R.line(23, B - 9, 12 + o, 41, '#8a5631'); R.line(24, B - 9, 13 + o, 41, '#6b4426');
      R.fillPoly([[8 + o, 41], [16 + o, 41], [18 + o, 46], [5 + o, 46]], (i) => (i % 2 ? '#d9b04a' : '#b8902f'));
      R.rect(9 + o, 40, 6, 2, '#c0392b');
    }
    if (p.bar) { const by = p.bar === 'up' ? B - 13 : B - 7; R.rect(4, by, 25, 1, '#8a8ea3'); R.rect(3, by - 2, 2, 5, '#3d3a52'); R.rect(28, by - 2, 2, 5, '#3d3a52'); }
    // หัว
    if (s.ears) s.ears(R, Y, f);
    if (s.head === 'robot') {
      R.rect(6, Y - 8, 21, 17, b); R.rect(7, Y - 9, 19, 1, b); R.rect(7, Y + 9, 19, 1, sh(b, -0.3));
      R.rect(6, Y - 8, 21, 2, sh(b, 0.3)); R.rect(25, Y - 6, 2, 15, sh(b, -0.22));
      R.rect(9, Y - 4, 15, 9, INK); R.rect(9, Y - 4, 15, 1, '#463a63');
    } else if (s.head === 'human') R.ball(16.5, Y, 9.6, 8.6, s.skin);
    else if (s.head === 'wide') R.ball(16.5, Y, 11, 8.6, b);
    else R.ball(16.5, Y, 10, 8.6, b);
    if (s.face) s.face(R, Y);
    // ตา
    const eyes = p.eyes || 'open', E = [[12, Y], [20, Y]];
    if (s.eyes === 'robot') {
      if (st === 'working') { R.rect(11, Y, 4, 1, '#7ff3ff'); R.rect(19, Y, 4, 1, '#7ff3ff'); }
      else if (eyes === 'closed') { R.rect(12, Y + 1, 2, 1, '#7ff3ff'); R.rect(20, Y + 1, 2, 1, '#7ff3ff'); }
      else { R.rect(12, Y - 1, 2, 3, '#7ff3ff'); R.rect(20, Y - 1, 2, 3, '#7ff3ff'); }
    } else if (s.eyes === 'visor') {
      R.rect(9, Y - 1, 15, 4, '#3d3550'); R.rect(10, Y, 13, 2, st === 'working' ? '#7ff3ff' : '#5fb8ef'); R.set(11, Y, '#e6fbff');
    } else if (s.eyes === 'owl') {
      for (const [x] of E) { R.ellipse(x + 1, Y + 1, 3.8, 3.8, '#ffffff'); if (eyes === 'closed' || eyes === 'happy') R.rect(x - 1, Y + 1, 4, 1, INK); else { R.rect(x, Y, 2, 2, INK); R.set(x, Y, '#ffffff'); } }
    } else if (s.eyes !== 'none') {
      const sleepy = s.eyes === 'sleepy' && st === 'idle';
      for (const [x] of E) {
        if (eyes === 'closed' || sleepy) R.px([[x - 1, Y + 1], [x, Y + 2], [x + 1, Y + 2], [x + 2, Y + 1]], s.eyes === 'panda' ? '#ffffff' : INK);
        else if (eyes === 'happy') R.px([[x - 1, Y + 2], [x, Y + 1], [x + 1, Y + 1], [x + 2, Y + 2]], s.eyes === 'panda' ? '#ffffff' : INK);
        else if (s.eyes === 'panda') { R.rect(x, Y, 2, 2, '#1a1426'); R.set(x, Y, '#ffffff'); R.set(x + 1, Y + 2, '#ffffff'); }
        else { R.rect(x, Y, 2, 3, INK); R.set(x, Y, '#ffffff'); }
      }
      if (s.lash && eyes === 'open' && !(s.eyes === 'sleepy' && st === 'idle')) R.px([[11, Y], [22, Y]], INK);
    }
    // แก้ม จมูก ปาก
    if (s.head !== 'robot') R.px([[10, Y + 3], [11, Y + 3], [22, Y + 3], [23, Y + 3]], '#ff8fab99');
    else R.px([[7, Y + 6], [8, Y + 6], [24, Y + 6], [25, Y + 6]], '#ff8fab99');
    if (s.nose === 'dark') R.rect(16, Y + 3, 2, 1, INK);
    else if (s.nose === 'pink') R.rect(16, Y + 3, 2, 1, PINK);
    else if (s.nose === 'big') { R.rect(15, Y + 2, 4, 2, INK); R.set(15, Y + 2, '#6a5a80'); }
    else if (s.nose === 'koala') { R.ellipse(16.5, Y + 3, 2.2, 2.8, '#3d3550'); R.set(16, Y + 2, '#7a6f90'); }
    const my = Y + 5, mouth = p.mouth === 'open' ? 'open' : st === 'working' && !['beak', 'beakS', 'bill', 'none'].includes(s.mouth) ? 'o' : s.mouth;
    if (mouth === 'smile') { if (st === 'done' || eyes === 'happy') { R.rect(15, my, 4, 1, INK); R.rect(16, my + 1, 2, 1, PINK); } else R.px([[15, my - 1], [16, my], [17, my], [18, my - 1]], INK); }
    else if (mouth === 'w') R.px([[14, my - 1], [15, my], [16, my - 1], [17, my - 1], [18, my], [19, my - 1]], INK);
    else if (mouth === 'tongue') { R.px([[15, my - 1], [16, my], [17, my], [18, my - 1]], INK); if (st !== 'working') R.rect(16, my + 1, 2, 2, PINK); }
    else if (mouth === 'o' || mouth === 'open') { R.rect(16, my - 1, 2, 2, INK); if (mouth === 'open') R.set(16, my, PINK); }
    else if (mouth === 'wide') { R.rect(12, my - 1, 10, 1, INK); R.px([[11, my - 2], [22, my - 2]], INK); }
    else if (mouth === 'beak') { R.rect(15, Y + 3, 4, 1, '#ff9f43'); R.rect(16, Y + 4, 2, 1, '#e8801f'); }
    else if (mouth === 'beakS') { R.rect(16, Y + 3, 2, 2, '#ffb347'); R.set(16, Y + 4, '#e8801f'); }
    else if (mouth === 'bill') { R.ellipse(16.5, Y + 4, 4.2, 2, '#ffa53b'); R.rect(14, Y + 4, 6, 1, '#e08a20'); }
    if (s.extra) s.extra(R, Y, B);
    if (s.earsFront) s.earsFront(R, Y, f);
    for (const k of a.acc || []) if (!['tie', 'scarf', 'redscarf', 'bandana'].includes(k)) accessory(R, k, Y, B);
    // ขาตอนนั่ง (โผล่หน้าลำตัว)
    if (p.sit) { R.ball(12.5, 43, 2.8, 1.8, s.feet); R.ball(20.5, 43, 2.8, 1.8, s.feet); }
    R.outline();
    return R;
  }

  const mouthKey = (st) => (st === 'working' || st === 'done' ? st : 'n');
  // ---------- แบบ "แมว" — ใช้สไปรต์วาดมือของบ้านออฟฟิศแมว (cathouse.js โหลด atlas ให้) ----------
  const CATPOSE = { idle0: 'idle0', idle1: 'idle0', blink: 'idle1', walk0: 'walk0', walk1: 'walk1', walk2: 'walk2', walk3: 'walk3', sit0: 'sit0', sit1: 'sit1', rest0: 'sit0', rest1: 'doze',
    wave0: 'wave', wave1: 'idle0', cheer0: 'cheer', cheer1: 'cheer', lift0: 'cheer', lift1: 'cheer', drink0: 'talk', drink1: 'sit0', squat0: 'idle0', squat1: 'doze',
    sing0: 'talk', sing1: 'cheer', sing2: 'talk', talk0: 'wave', talk1: 'idle0', sweep0: 'walk0', sweep1: 'walk2' };
  const catCache = new Map();
  function catFrameOf(a, name, flip, base) {
    const CH = root.CATHOUSE; if (!CH) return null;
    const i = idxOf(a), cat = (a.key === 'npc-nut' ? 'coco' : CH.catOfIdx(i)) || CH.CAT_ORDER[i % CH.CAT_ORDER.length];
    const at = CH.ATLAS[CH.K(cat)], im = CH.IMG[CH.K(cat)];
    if (!at || !im || !im.complete || !im.naturalWidth) { CH.loadAll(); return null; }
    const pose = CATPOSE[name] || 'idle0', key = CH.K(cat) + '|' + pose + '|' + (flip ? 1 : 0);
    let s = catCache.get(key);
    if (!s) {
      const f = at.f[pose] || at.f.idle0, W = 128, H = 184, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
      if (flip) { g.translate(W, 0); g.scale(-1, 1); }
      g.drawImage(im, f.x, f.y, f.w, f.h, Math.round(W / 2 - f.w / 2), H - 2 - f.h, f.w, f.h);
      s = { url: cv.toDataURL(), x: base.x, y: base.y, w: base.w, h: base.h };
      catCache.set(key, s);
    }
    return s;
  }
  function frame(a, name, st, flip) {
    if ((STYLE === 'cat' || STYLE === 'hero' || (root.CATHOUSE && (root.CATHOUSE.market() || root.CATHOUSE.plaza()))) && !a.human) { // hero = คนวาดมือ ใช้ทางเดียวกับแมว (cathouse.js สลับ atlas ให้)
      const base = PIX.sprite(`ch|animal-base|${idxOf(a)}|idle0`, () => build(a, 'idle0', 'n'));
      const c = catFrameOf(a, name, flip, base);
      if (c) return c;
    }
    const cs = custom(a);
    const key = `ch|${STYLE}|${a.key || idxOf(a)}|${a.body}|${cs ? JSON.stringify(cs) : ''}|${name}|${mouthKey(st)}|${flip ? 1 : 0}`;
    const a2 = STYLE !== 'human' && cs && cs.body ? { ...a, body: cs.body } : a;
    return PIX.sprite(key, () => { const r = build(a2, name, st); return flip ? r.flipX() : r; });
  }

  // ภาพนิ่งสำหรับ avatar (แผงห้อง ตั้งค่า ทีม) — จุด (0,0) = เท้า เหมือน charSVG เดิม
  function charSVG(a, status) {
    const s = frame(a, status === 'done' ? 'cheer1' : 'idle0', status);
    return `<image href="${s.url}" x="-22" y="-60.5" width="44" height="63.25" style="image-rendering:pixelated"/>`;
  }

  // ---------- แมว ----------
  const CATS = [
    { name: 'ส้มโอ', th: 'แมวส้มลายเสือ', body: '#f0a04b', stripe: '#c46a1f', belly: '#ffe2bf', eye: '#3b2a1a', kind: 'tabby' },
    { name: 'ถ่าน', th: 'แมวดำตาเขียว', body: '#3b3447', stripe: null, belly: '#4b4358', eye: '#a6f05a', kind: 'solid' },
    { name: 'ข้าวหอม', th: 'แมวขาวแต้มเทา', body: '#f6f2ea', stripe: '#9a96a8', belly: '#ffffff', eye: '#4a90d9', kind: 'patch' },
    { name: 'มะลิ', th: 'วิเชียรมาศ', body: '#efe2c8', stripe: '#5a3f33', belly: '#f8f0df', eye: '#59b8ff', kind: 'point' },
  ];
  function buildCat(c, pose) {
    const R = new Raster(24, 18);
    const body = c.body, pt = c.kind === 'point' ? c.stripe : body;
    const dark = sh(body, -0.2);
    const pattern = (base) => (i, j, nx, ny) => {
      if (c.kind === 'tabby' && (i + (j >> 1)) % 3 === 0 && ny < 0.3) return c.stripe;
      if (c.kind === 'patch' && ((i - 10) ** 2 / 9 + (j - 9) ** 2 / 4 < 1 || (i - 17) ** 2 / 4 + (j - 5) ** 2 / 3 < 1)) return c.stripe;
      if (ny > 0.45) return sh(base, -0.18);
      if (ny < -0.55) return sh(base, 0.25);
      return base;
    };
    const ears = (x1, x2, y) => {
      R.fillPoly([[x1 - 2, y + 1.5], [x1 - 1.4, y - 3], [x1 + 1.6, y + 0.5]], pt); R.fillPoly([[x2 - 1.6, y + 0.5], [x2 + 1.4, y - 3], [x2 + 2, y + 1.5]], pt);
      R.set(Math.floor(x1 - 1), Math.floor(y - 0.5), '#ff9fba'); R.set(Math.floor(x2 + 0.5), Math.floor(y - 0.5), '#ff9fba');
    };
    const ball = (cx, cy, rx, ry, col) => R.ellipse(cx, cy, rx, ry, pattern(col));
    if (pose.startsWith('walk')) {
      const f = +pose.slice(4), lift = [[0, -1, -1, 0], [0, 0, 0, 0], [-1, 0, 0, -1], [0, 0, 0, 0]][f];
      [[9, lift[1], dark], [15, lift[3], dark]].forEach(([x, u, col]) => R.rect(x, 13 + u, 2, 4, c.kind === 'point' ? sh(pt, -0.1) : col));
      const tw = f >> 1;
      [[5, 10], [3.5, 8], [3, 6], [3.5 + tw, 4], [4.5 + tw, 2.6]].forEach(([x, y]) => R.ellipse(x, y, 1.3, 1.3, pt));
      ball(11, 11, 6.6, 3.6, body);
      [[6, lift[0]], [13, lift[2]]].forEach(([x, u]) => R.rect(x, 13 + u, 2, 4, c.kind === 'point' ? pt : body));
      ears(16.8, 19.6, 4.6);
      ball(18.3, 8.2, 3.9, 3.4, c.kind === 'point' ? mix(body, pt, 0.35) : body);
      if (c.kind === 'point') R.ellipse(20, 9, 2.2, 1.8, pt);
      R.set(19, 7, c.eye); R.set(19, 8, '#1d1230'); R.set(22, 9, '#ff8fab');
    } else if (pose.startsWith('sit')) {
      const f = +pose.slice(3);
      [[7.5, 15.5], [5.5, 15.2], [4, 14.2 - f], [3.6, 12.6 - f * 1.5]].forEach(([x, y]) => R.ellipse(x, y, 1.4, 1.3, pt));
      ball(11.5, 11.8, 4.6, 4.8, body);
      R.ellipse(12.5, 13, 2.4, 3, c.belly);
      R.rect(11, 13, 2, 4, c.kind === 'point' ? pt : body); R.rect(14, 13, 2, 4, c.kind === 'point' ? pt : body);
      ears(10.6, 15.2, 2.6);
      ball(13, 6, 3.9, 3.3, c.kind === 'point' ? mix(body, pt, 0.35) : body);
      if (c.kind === 'point') R.ellipse(13, 7, 2.4, 1.8, pt);
      R.px([[11, 6], [15, 6]], c.eye); R.px([[11, 5], [15, 5]], '#1d1230'); R.set(13, 7, '#ff8fab');
    } else { // sleep0/1
      const f = +pose.slice(5);
      ball(11.5, 13, 7, 3.4 + f * 0.4, body);
      R.ellipse(11, 16, 5, 1, pt);
      ears(15.4, 19, 9.6);
      ball(17, 12.2, 3.6, 3, c.kind === 'point' ? mix(body, pt, 0.35) : body);
      if (c.kind === 'point') R.ellipse(18, 13, 2, 1.6, pt);
      R.px([[16, 12], [17, 12], [19, 12]], '#1d1230');
    }
    R.outline(0.6);
    return R;
  }
  function catFrame(i, pose, flip) {
    return PIX.sprite(`cat|${i}|${pose}|${flip ? 1 : 0}`, () => { const r = buildCat(CATS[i], pose); return flip ? r.flipX() : r; });
  }

  // ปุ่มสลับ คน/สัตว์ ในหน้าตั้งค่า
  const tg = typeof document !== 'undefined' && document.getElementById('styleToggle');
  if (tg) {
    const NEXT = { human: ['animal', '🐾 เปลี่ยนเป็นสัตว์'], animal: ['cat', '🐱 เปลี่ยนเป็นแมว'], cat: ['hero', '🗡️ เปลี่ยนเป็นนักผจญภัย'], hero: ['human', '🧑 เปลี่ยนเป็นคน'] };
    tg.textContent = NEXT[STYLE][1];
    tg.onclick = () => { try { localStorage.setItem('oa-charStyle', NEXT[STYLE][0]); } catch (e) {} location.reload(); };
  }

  // พี่นัท — พนักงานทำความสะอาดประจำออฟฟิศ (ไม่ผูกกับห้องไหน)
  const NUT = { key: 'npc-nut', name: 'พี่นัท', th: 'พนักงานทำความสะอาดประจำออฟฟิศ', body: '#5fa8d3', accent: '#5fa8d3', acc: ['bandana'], human: { g: 'm', skin: '#d9a070', hair: '#2d1d14', style: 'short', shirt: '#5fa8d3', pants: '#3d4a63' } };
  root.PIXC = { NUT, POSES, frame, CATS, catFrame, STYLE, defaultsOf, SKINS: ['#f6d5b8', '#f1c7a0', '#e0ac80', '#c98e62', '#a8714d', '#7a4e33'] };
  root.charSVG = charSVG; // แทนตัวเดิมจาก characters.js
})(window);
