// ===== ตัวละครประจำออฟฟิศ — แต่ละตัวมีหน้าตา สี เครื่องประดับ และนิสัยไม่ซ้ำกัน =====
// ใช้ทั้งฝั่งเว็บ (window.ROSTER / charSVG) และฝั่งเซิร์ฟเวอร์ (require) เพื่อเลือกตัวละครให้ห้อง
(function (root) {
  const ROSTER = [
    { name: 'หมีบอส', species: 'bear', th: 'หมีสีน้ำผึ้ง', body: '#d6a77a', belly: '#f6e4cf', accent: '#b9a8ff', acc: ['crown', 'tie'],
      trait: 'ใจดี ใจกว้าง คอยดูแลทุกห้อง ชอบจิบชาน้ำผึ้งตอนประชุม', say: ['ทุกคนพร้อมไหม ลุยกัน!', 'งานไหนติด บอกบอสได้เลย', 'พักจิบชาก่อนนะ 🍯'], keys: '^$' },
    { name: 'มิว', species: 'cat', th: 'แมวชมพู', body: '#ffb3c7', belly: '#ffe6ee', accent: '#ffb3c7', acc: ['bow'],
      trait: 'ช่างสังเกต จับผิดเก่ง เจอจุดพลาดไวกว่าใคร', say: ['เมี้ยว~ เจอจุดผิดแล้ว!', 'ขอตรวจอีกรอบนะ', 'ลิงก์นี้ดูแปลกๆ เมี้ยว'], keys: 'audit|check|qa|backlink|review' },
    { name: 'โมจิ', species: 'bunny', th: 'กระต่ายขาว', body: '#f4f1fb', belly: '#ffffff', accent: '#9fd3ff', acc: ['headphones'],
      trait: 'สมาธิดี ใส่หูฟังแล้วพิมพ์รัว เขียนงานไวเหมือนกระต่ายวิ่ง', say: ['ขอเปิดเพลงแป๊บ 🎧', 'ร่างแรกเสร็จแล้ว!', 'คำนี้ดีกว่าไหมนะ'], keys: 'report|doc|content|article|blog|write' },
    { name: 'เจี๊ยบ', species: 'chick', th: 'ลูกเจี๊ยบ', body: '#ffe07a', belly: '#fff6c9', accent: '#ffd23f', acc: ['cap'],
      trait: 'ร่าเริง ตื่นเช้าสุดในออฟฟิศ ชอบประสานงานทุกคน', say: ['อรุณสวัสดิ์ทุกคน! ☀️', 'เจี๊ยบๆ ส่งต่อให้แล้ว', 'วันนี้ทำอะไรดี?'], keys: 'hub|social|team|community' },
    { name: 'อบเชย', species: 'frog', th: 'กบใจเย็น', body: '#93dba0', belly: '#e1f8e5', accent: '#8fe3c4', acc: ['flower'],
      trait: 'ใจเย็นที่สุด ชอบจัดโฟลเดอร์ให้เป็นระเบียบ', say: ['ค่อยๆ ทำ เดี๋ยวก็เสร็จ 🌸', 'จัดไฟล์ให้แล้วนะ', 'อ๊บๆ ไม่ต้องรีบ'], keys: 'freelance|job|fiverr|work' },
    { name: 'บีบี', species: 'robot', th: 'หุ่นยนต์', body: '#aac7ea', belly: '#e3eefc', accent: '#8fcfff', acc: [],
      trait: 'คิดเลขแม่น ชอบโค้ด ไม่เคยเหนื่อย แต่ชอบเล่นมุกเนิร์ด', say: ['บี๊บ บู๊บ คอมไพล์ผ่าน ✅', 'ตรวจพบ bug 0 ตัว', 'กำลังโหลดพลังงาน…'], keys: 'code|dev|api|script|hft|app' },
    { name: 'ไผ่', species: 'panda', th: 'แพนด้า', body: '#fbfbfd', belly: '#ffffff', accent: '#9ee0b0', acc: ['glasses'],
      trait: 'นักวิเคราะห์ข้อมูล ชอบกราฟสวยๆ กับไผ่สดๆ', say: ['ตัวเลขนี้น่าสนใจ 📊', 'ขอดูกราฟก่อนนะ', 'ข้อมูลไม่โกหก'], keys: 'data|dashboard|analytics|ledger|export|sheet|csv' },
    { name: 'ส้มจี๊ด', species: 'fox', th: 'จิ้งจอกส้ม', body: '#ffa86b', belly: '#fff1e3', accent: '#ffc58f', acc: ['scarf'],
      trait: 'ไหวพริบดี ตามตลาดตลอดเวลา ตัดสินใจไว', say: ['ตลาดวันนี้คึกคัก 📈', 'จังหวะนี้แหละ!', 'ขอเช็คกราฟแป๊บ'], keys: 'trade|trader|stock|finance|forex|crypto' },
    { name: 'ฮูกี้', species: 'owl', th: 'นกฮูกนักปราชญ์', body: '#b98f6d', belly: '#f1e1cf', accent: '#d9b48f', acc: ['bigglasses'],
      trait: 'รอบรู้ ค้นหาเก่ง เจ้าแห่ง SEO และคีย์เวิร์ด', say: ['ฮู้~ คีย์นี้น่าลอง', 'อันดับขึ้นแล้ว! 🦉', 'Google ชอบแบบนี้'], keys: 'seo|keyword|rank|search|serp' },
    { name: 'ปิงปิง', species: 'penguin', th: 'เพนกวิน', body: '#4f5d8a', belly: '#ffffff', accent: '#8fb8ff', acc: ['redscarf'],
      trait: 'สุขุม ทำงานเป็นระบบ ดูแลเว็บร้านค้าไม่ให้ล่ม', say: ['เว็บยังวิ่งดี 🐧', 'เช็คออเดอร์แล้ว', 'เย็นๆ ไว้ทุกคน'], keys: 'runathome|web|site|shop|store|woo' },
    { name: 'ถั่วงอก', species: 'dino', th: 'ไดโนน้อย', body: '#9be08a', belly: '#f3fbd7', accent: '#b5ef9a', acc: [],
      trait: 'ไฟแรง ชอบลองของใหม่ บางทีก็ซนไปหน่อย', say: ['ร้าววว! 🦖', 'ลองอันใหม่กัน!', 'เกมนี้สนุกมาก'], keys: 'game|popcorn|mod|test|lab|play' },
    { name: 'ข้าวปั้น', species: 'hamster', th: 'แฮมสเตอร์', body: '#f5c99b', belly: '#fff3e4', accent: '#ffd7ad', acc: ['beret'],
      trait: 'สายอาร์ต ชอบเก็บสะสมรูปและไฟล์สวยๆ แก้มตุ่ยตลอด', say: ['รูปนี้สวยจัง 🎨', 'เก็บไว้ก่อนนะ', 'ขอแต่งอีกนิด'], keys: 'image|img|photo|design|asset|art|graphic' },
    { name: 'โกโก้', species: 'dog', th: 'หมาน้อย', body: '#c99568', belly: '#f5e3d1', accent: '#ffd0a6', acc: ['bandana'],
      trait: 'ซื่อสัตย์ ตามงานลูกค้าไม่มีหลุด กระดิกหางเมื่องานเสร็จ', say: ['โฮ่ง! งานลูกค้ามาแล้ว', 'ตามให้แล้วครับ 🐾', 'ไม่ลืมแน่นอน'], keys: 'smith|client|customer|crm|sale' },
    { name: 'ยูนิ', species: 'unicorn', th: 'ยูนิคอร์น', body: '#fff3fb', belly: '#ffffff', accent: '#e6c2ff', acc: [],
      trait: 'ครีเอทีฟ ไอเดียบรรเจิด ชอบทำวิดีโอและโฆษณา', say: ['ไอเดียใหม่มาแล้ว ✨', 'ใส่สีเพิ่มดีไหม', 'วิดีโอนี้ต้องปัง'], keys: 'creative|ads|marketing|reel' },
    { name: 'มะพร้าว', species: 'koala', th: 'โคอาล่า', body: '#b9bfcc', belly: '#eef0f5', accent: '#c3cad8', acc: ['headset'],
      trait: 'ง่วงนิดๆ แต่ละเอียดมาก ตอบคำถามลูกค้าใจเย็น', say: ['หาว~ แต่ตอบครบนะ', 'ขอบคุณที่รอครับ', 'เช็คให้อีกรอบ 😴'], keys: 'support|chat|line|facebook|inbox' },
    { name: 'ดั๊กกี้', species: 'duck', th: 'เป็ดกะลาสี', body: '#fffdf2', belly: '#ffffff', accent: '#a8d8ff', acc: ['sailor'],
      trait: 'ช่างพูด ชอบสรุปงานให้ทุกคนฟัง เป็นนักออกแบบ flow ตัวยง', say: ['ก๊าบๆ สรุปให้ฟังนะ', 'flow นี้ลื่นขึ้นแล้ว', 'ออกเรือ! ⛵'], keys: 'user-flow|flow|ux|ui|journey' },
    { name: 'นิล', species: 'cat', th: 'แมวดำผู้กำกับ', body: '#4a4760', belly: '#8f8aa8', accent: '#c9b8ff', acc: ['beret'],
      trait: 'ผู้กำกับตัวจริง เห็นภาพคลิปในหัวก่อนเขียนสคริปต์เสมอ ชอบ hook ที่หยุดนิ้วคนดูได้', say: ['3 วิแรกต้องปัง! 🎬', 'คัท! เอาใหม่อีกเทค', 'ไอเดียนี้ไวรัลแน่'], keys: 'ไอเดีย|สคริปต์|director|script' },
    { name: 'ป๊อปคอร์น', species: 'bunny', th: 'กระต่ายนักตัดต่อ', body: '#dcb48e', belly: '#fff1e2', accent: '#ffcf99', acc: ['headphones'],
      trait: 'มือตัดต่อ ตัดจังหวะเป๊ะตามบีต ชอบใส่ซับให้อ่านง่าย', say: ['เรนเดอร์เสร็จแล้ว 🎞️', 'ขอปรับซับอีกนิด', 'จังหวะนี้ลงบีตพอดี'], keys: 'ตัดต่อ|เรนเดอร์|edit|render' },
    { name: 'บับเบิ้ล', species: 'penguin', th: 'เพนกวินดูแลช่อง', body: '#e0709a', belly: '#ffffff', accent: '#ff9ec4', acc: ['headset'],
      trait: 'ดูแลช่อง YouTube ละเอียดเรื่องชื่อคลิป แฮชแท็ก และไม่เคยกดอัปโหลดเองโดยไม่ถาม', say: ['คลิปพร้อมแล้ว รออนุมัตินะ 📤', 'อย่าลืม #Shorts', 'ชื่อคลิปไม่เกิน 100 ตัว'], keys: 'อัปโหลด|youtube|upload' },
    { name: 'ทองคำ', species: 'dog', th: 'โกลเด้นนักวางแผน', body: '#e6b24a', belly: '#fff3d6', accent: '#ffd97a', acc: ['glasses'],
      trait: 'ใจดี ขยัน จัดของเป็นระเบียบ ชอบงานที่ต้องวางแผนหลายขั้น', say: ['วางแผนเสร็จแล้ว 📋', 'ทีละขั้นนะ', 'เรียบร้อยครับ 🐾'], keys: 'floor|strong|nordage|plan' },
  ];

  function mix(hex, w, t) {
    const a = parseInt(hex.slice(1), 16), b = parseInt(w.slice(1), 16);
    const ch = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
  }
  function roomPalette(a) {
    const c = a.accent;
    return { c, l: mix(c, '#ffffff', 0.7), floor: '#eef2f8', wl: '#ffffff', wr: '#f4f7fc', rug: mix(c, '#ffffff', 0.35), slab: '#c7d2e4' };
  }

  const INK = '#2d2a43';
  function eyes(x, y) {
    return `<g class="blink"><ellipse cx="${-x}" cy="${y}" rx="2.2" ry="2.9" fill="${INK}"/><ellipse cx="${x}" cy="${y}" rx="2.2" ry="2.9" fill="${INK}"/></g><circle cx="${-x + 0.8}" cy="${y - 1.1}" r=".8" fill="#fff"/><circle cx="${x + 0.8}" cy="${y - 1.1}" r=".8" fill="#fff"/>`;
  }
  function smile(status, y = -28.6) {
    if (status === 'working') return `<ellipse cx="0" cy="${y + 1}" rx="1.6" ry="1.9" fill="${INK}"/>`;
    return `<path d="M-2.8,${y} q2.8,${status === 'done' ? 3.6 : 2.6} 5.6,0" stroke="${INK}" fill="${status === 'done' ? '#ff7f99' : 'none'}" stroke-width="1.3" stroke-linecap="round"/>`;
  }
  const blush = (x = 10, y = -27.5) => `<ellipse cx="${-x}" cy="${y}" rx="3.2" ry="1.9" fill="#ff8fab" opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="3.2" ry="1.9" fill="#ff8fab" opacity=".55"/>`;

  // ---------- species ----------
  function species(a, st) {
    const b = a.body, l = a.belly;
    let back = '', ears = '', head = `<circle cx="0" cy="-34" r="15" fill="${b}"/>`, face = `<ellipse cx="0" cy="-30.5" rx="10.5" ry="7.5" fill="${l}"/>`;
    let ey = eyes(5, -33), mouth = smile(st), bl = blush(), arms = b, feet = b, bellyCol = l, extra = '';
    switch (a.species) {
      case 'bear':
        ears = `<circle cx="-11.5" cy="-45" r="6" fill="${b}"/><circle cx="11.5" cy="-45" r="6" fill="${b}"/><circle cx="-11.5" cy="-45" r="3" fill="${l}"/><circle cx="11.5" cy="-45" r="3" fill="${l}"/>`;
        extra = `<ellipse cx="0" cy="-30" rx="2" ry="1.4" fill="${INK}"/>`; mouth = smile(st, -27.4); break;
      case 'cat':
        ears = `<path d="M-14,-40 L-11,-56 L-2,-47Z" fill="${b}"/><path d="M14,-40 L11,-56 L2,-47Z" fill="${b}"/><path d="M-11,-44 L-9.6,-52 L-5,-47Z" fill="#ff9fba"/><path d="M11,-44 L9.6,-52 L5,-47Z" fill="#ff9fba"/>`;
        extra = `<path d="M-14,-31 h-6 M-14,-29 h-6 M14,-31 h6 M14,-29 h6" stroke="${INK}" stroke-width=".6" opacity=".4"/>`;
        back = `<path d="M10,-6 q14,-2 12,-18" stroke="${b}" stroke-width="4" fill="none" stroke-linecap="round"/>`; break;
      case 'bunny':
        ears = `<g transform="rotate(-12 -6 -48)"><ellipse cx="-6" cy="-58" rx="4.6" ry="12.5" fill="${b}" stroke="#0001"/><ellipse cx="-6" cy="-57" rx="2.1" ry="8" fill="#ffc2d1"/></g><g transform="rotate(12 6 -48)"><ellipse cx="6" cy="-58" rx="4.6" ry="12.5" fill="${b}" stroke="#0001"/><ellipse cx="6" cy="-57" rx="2.1" ry="8" fill="#ffc2d1"/></g>`;
        head = `<circle cx="0" cy="-34" r="15" fill="${b}" stroke="#0001"/>`; face = ''; extra = `<path d="M-1.2,-30 h2.4 l-1.2,1.4Z" fill="#ff8fab"/>`; break;
      case 'chick':
        ears = `<path d="M-1,-48 q-4,-9 2,-10 q-2,5 3,6 q-3,1 -5,4Z" fill="${b}" stroke="#e8b800" stroke-width=".6"/>`;
        face = ''; mouth = `<path d="M-3,-30 L3,-30 L0,-26.2Z" fill="#ff9f43"/>`; feet = '#ffb347'; break;
      case 'frog':
        ears = `<circle cx="-8" cy="-45" r="7" fill="${b}"/><circle cx="8" cy="-45" r="7" fill="${b}"/><circle cx="-8" cy="-45" r="4.4" fill="#fff"/><circle cx="8" cy="-45" r="4.4" fill="#fff"/>`;
        ey = eyes(8, -45); face = `<ellipse cx="0" cy="-29" rx="11" ry="6" fill="${l}"/>`; break;
      case 'robot':
        ears = `<line x1="0" y1="-48" x2="0" y2="-57" stroke="#8a93a8" stroke-width="1.6"/><circle cx="0" cy="-58.5" r="3.2" fill="#ff6b8a"/><rect x="-18" y="-38" width="4" height="9" rx="2" fill="#8a93a8"/><rect x="14" y="-38" width="4" height="9" rx="2" fill="#8a93a8"/>`;
        head = `<rect x="-15" y="-49" width="30" height="28" rx="10" fill="${b}"/>`;
        face = `<rect x="-11" y="-42" width="22" height="13" rx="6" fill="${INK}"/>`;
        ey = st === 'working' ? `<path d="M-8,-35 h5 M3,-35 h5" stroke="#7ff3ff" stroke-width="2.4" stroke-linecap="round"/>` : `<g class="blink"><rect x="-7" y="-38.5" width="4" height="5" rx="2" fill="#7ff3ff"/><rect x="3" y="-38.5" width="4" height="5" rx="2" fill="#7ff3ff"/></g>`;
        mouth = ''; bl = blush(13, -24); extra = `<circle cx="0" cy="-12" r="2.5" fill="#ff6b8a"/><circle cx="0" cy="-12" r="4.5" fill="none" stroke="#fff" stroke-width="1"/>`; break;
      case 'panda':
        ears = `<circle cx="-11.5" cy="-45" r="5.6" fill="${INK}"/><circle cx="11.5" cy="-45" r="5.6" fill="${INK}"/>`;
        face = `<ellipse cx="-5.5" cy="-33" rx="4" ry="4.8" fill="${INK}" transform="rotate(20 -5.5 -33)"/><ellipse cx="5.5" cy="-33" rx="4" ry="4.8" fill="${INK}" transform="rotate(-20 5.5 -33)"/>`;
        ey = `<g class="blink"><circle cx="-5.2" cy="-33.4" r="1.7" fill="#fff"/><circle cx="5.2" cy="-33.4" r="1.7" fill="#fff"/></g>`;
        extra = `<ellipse cx="0" cy="-29" rx="1.8" ry="1.2" fill="${INK}"/>`; mouth = smile(st, -27);
        arms = INK; feet = INK; head = `<circle cx="0" cy="-34" r="15" fill="${b}" stroke="#0001"/>`; break;
      case 'fox':
        ears = `<path d="M-14,-39 L-12,-57 L-2,-46Z" fill="${b}"/><path d="M14,-39 L12,-57 L2,-46Z" fill="${b}"/><path d="M-12.6,-52 L-12,-57 L-9,-54Z" fill="${INK}"/><path d="M12.6,-52 L12,-57 L9,-54Z" fill="${INK}"/>`;
        face = `<path d="M-15,-32 q7,1 15,10 q8,-9 15,-10 q-2,10 -15,13 q-13,-3 -15,-13Z" fill="${l}"/>`;
        extra = `<ellipse cx="0" cy="-27.5" rx="1.9" ry="1.3" fill="${INK}"/>`; mouth = '';
        back = `<g transform="rotate(-35 12 -8)"><ellipse cx="18" cy="-10" rx="6" ry="12" fill="${b}"/><ellipse cx="18" cy="-19" rx="4" ry="4" fill="#fff"/></g>`; break;
      case 'owl':
        ears = `<path d="M-14,-42 L-12,-54 L-5,-46Z" fill="${b}"/><path d="M14,-42 L12,-54 L5,-46Z" fill="${b}"/>`;
        face = `<circle cx="-5.5" cy="-34" r="6" fill="#fff"/><circle cx="5.5" cy="-34" r="6" fill="#fff"/>`;
        ey = `<g class="blink"><circle cx="-5.5" cy="-34" r="3" fill="${INK}"/><circle cx="5.5" cy="-34" r="3" fill="${INK}"/></g><circle cx="-4.5" cy="-35" r="1" fill="#fff"/><circle cx="6.5" cy="-35" r="1" fill="#fff"/>`;
        mouth = `<path d="M-2,-28.5 L2,-28.5 L0,-25.5Z" fill="#ffb347"/>`; bl = blush(11, -26);
        extra = `<path d="M-4,-14 l2,2 l2,-2 l2,2 l2,-2 M-4,-9 l2,2 l2,-2 l2,2 l2,-2" stroke="${b}" stroke-width="1" fill="none"/>`; break;
      case 'penguin':
        face = `<path d="M0,-27 C-12,-25 -13,-38 -7,-40 C-3,-41 -1,-38 0,-36 C1,-38 3,-41 7,-40 C13,-38 12,-25 0,-27Z" fill="#fff"/>`;
        mouth = `<path d="M-3,-30 L3,-30 L0,-26.5Z" fill="#ffa53b"/>`; feet = '#ffa53b'; bl = blush(9, -28.5); break;
      case 'dino':
        ears = `<path d="M-6,-48 l3,-7 l3,6 l3,-7 l3,7 l-12,1Z" fill="#6fc86a"/>`;
        back = `<path d="M8,-4 q16,2 18,-8 q-6,4 -16,-4Z" fill="${b}"/><path d="M13,-21 l4,2 l-3,3 M14,-14 l4,1 l-3,3" fill="#6fc86a" stroke="#6fc86a"/>`;
        extra = `<circle cx="-2.5" cy="-29" r=".8" fill="${INK}"/><circle cx="2.5" cy="-29" r=".8" fill="${INK}"/>`; mouth = smile(st, -27.2); break;
      case 'hamster':
        ears = `<circle cx="-10.5" cy="-46" r="4.5" fill="${b}"/><circle cx="10.5" cy="-46" r="4.5" fill="${b}"/><circle cx="-10.5" cy="-46" r="2.4" fill="#ffc2d1"/><circle cx="10.5" cy="-46" r="2.4" fill="#ffc2d1"/>`;
        head = `<ellipse cx="0" cy="-33" rx="17" ry="14.5" fill="${b}"/>`;
        face = `<ellipse cx="0" cy="-28.5" rx="13" ry="8" fill="${l}"/>`; ey = eyes(5.5, -35);
        extra = `<ellipse cx="0" cy="-31" rx="1.5" ry="1" fill="#ff8fab"/>`; mouth = smile(st, -29); bl = blush(12, -29); break;
      case 'dog':
        ears = '';
        extra = `<ellipse cx="-14" cy="-35" rx="4.5" ry="9" fill="#8d5f3a" transform="rotate(15 -14 -35)"/><ellipse cx="14" cy="-35" rx="4.5" ry="9" fill="#8d5f3a" transform="rotate(-15 14 -35)"/><ellipse cx="0" cy="-30" rx="2.2" ry="1.6" fill="${INK}"/><ellipse cx="5" cy="-38" rx="3.5" ry="3" fill="#8d5f3a" opacity=".6"/>`;
        mouth = smile(st, -27.4);
        if (st !== 'working') mouth += `<path d="M-1.2,-26.4 q1.2,2.8 2.4,0Z" fill="#ff7f99"/>`;
        back = `<path class="wag" d="M10,-8 q8,-3 9,-11" stroke="${b}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`; break;
      case 'unicorn':
        ears = `<path d="M-12,-42 L-11,-52 L-5,-46Z" fill="${b}" stroke="#0001"/><path d="M12,-42 L11,-52 L5,-46Z" fill="${b}" stroke="#0001"/>`;
        head = `<circle cx="0" cy="-34" r="15" fill="${b}" stroke="#0001"/>`; face = '';
        extra = `<path d="M-2.8,-47 L0,-62 L2.8,-47Z" fill="#ffd96a" stroke="#e9b93b" stroke-width=".6"/><path d="M-2,-50 l4,-1.2 M-1.4,-54 l2.8,-1" stroke="#e9b93b" stroke-width=".7"/>
          <circle cx="-13" cy="-42" r="4" fill="#ffb3d9"/><circle cx="-16" cy="-36" r="3.6" fill="#b9a8ff"/><circle cx="-16" cy="-29" r="3.2" fill="#9fe4ff"/><circle cx="-9" cy="-47" r="3.4" fill="#ffe07a"/>`;
        back = `<path d="M10,-6 q12,0 12,-12 q-2,6 -10,4" fill="#b9a8ff"/>`; break;
      case 'koala':
        ears = `<circle cx="-14" cy="-42" r="8" fill="${b}"/><circle cx="14" cy="-42" r="8" fill="${b}"/><circle cx="-14" cy="-42" r="5" fill="#f4f4f8"/><circle cx="14" cy="-42" r="5" fill="#f4f4f8"/>`;
        face = ''; extra = `<ellipse cx="0" cy="-30.5" rx="3" ry="3.8" fill="#4a4760"/>`; mouth = smile(st, -25.6);
        ey = st === 'idle' ? `<path d="M-7,-34 q2,1.6 4,0 M3,-34 q2,1.6 4,0" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"/>` : eyes(5.5, -34); break;
      case 'duck':
        ears = `<path d="M0,-48 q-3,-7 2,-8 q-1,4 2,5Z" fill="${b}" stroke="#0002" stroke-width=".5"/>`;
        head = `<circle cx="0" cy="-34" r="15" fill="${b}" stroke="#0001"/>`; face = '';
        mouth = `<ellipse cx="0" cy="-28.5" rx="5.5" ry="2.8" fill="#ffa53b"/><path d="M-4,-28.4 h8" stroke="#e08a20" stroke-width=".6"/>`;
        feet = '#ffa53b'; bl = blush(10, -30); break;
    }
    return { back, ears, head, face, ey, mouth, bl, arms, feet, bellyCol, extra };
  }

  // ---------- accessories ----------
  function accessory(k, a) {
    switch (k) {
      case 'crown': return `<path d="M-7.5,-50 L-7.5,-57 L-3.7,-52.5 L0,-59 L3.7,-52.5 L7.5,-57 L7.5,-50Z" fill="#ffd23f" stroke="#e0a100" stroke-width=".8"/><circle cx="0" cy="-53" r="1.2" fill="#ff6b8a"/>`;
      case 'tie': return `<path d="M0,-21 l-2.6,2 l1.6,8 l1,1.5 l1,-1.5 l1.6,-8Z" fill="#ff6b8a"/>`;
      case 'bow': return `<g transform="translate(9 -46) rotate(20)"><path d="M0,0 L-6,-4 L-6,4Z M0,0 L6,-4 L6,4Z" fill="#ff5d8f"/><circle r="1.8" fill="#ff8fb0"/></g>`;
      case 'headphones': return `<path d="M-15,-34 a15,15 0 0 1 30,0" stroke="#5b5f7a" stroke-width="2.6" fill="none"/><rect x="-19" y="-38" width="6" height="10" rx="3" fill="#7b6cf6"/><rect x="13" y="-38" width="6" height="10" rx="3" fill="#7b6cf6"/>`;
      case 'cap': return `<path d="M-13,-41 a13,10 0 0 1 26,0Z" fill="#ff6b6b"/><path d="M5,-41 q10,-1 14,2 l-14,0Z" fill="#e04f4f"/><circle cx="0" cy="-50.5" r="1.4" fill="#e04f4f"/>`;
      case 'flower': return `<g transform="translate(9 -50)">${[0, 72, 144, 216, 288].map((d) => `<circle cx="${(3.2 * Math.cos(d * Math.PI / 180)).toFixed(2)}" cy="${(3.2 * Math.sin(d * Math.PI / 180)).toFixed(2)}" r="2.6" fill="#ff9ec4"/>`).join('')}<circle r="2" fill="#ffd23f"/></g>`;
      case 'glasses': return `<g fill="none" stroke="#3d3a52" stroke-width="1.2"><circle cx="-5.5" cy="-33.2" r="4.6"/><circle cx="5.5" cy="-33.2" r="4.6"/><path d="M-1,-33.5 h2"/></g>`;
      case 'bigglasses': return `<g fill="none" stroke="#6b4a2f" stroke-width="1.4"><circle cx="-5.5" cy="-34" r="7"/><circle cx="5.5" cy="-34" r="7"/></g>`;
      case 'scarf': return `<path d="M-11,-22 q11,5 22,0 l0,3.5 q-11,5 -22,0Z" fill="#7bc6ff"/><path d="M6,-19 l2,9 l3,-1 l-1,-9Z" fill="#5fb0ef"/>`;
      case 'redscarf': return `<path d="M-11,-22 q11,5 22,0 l0,3.5 q-11,5 -22,0Z" fill="#ff5d6c"/><path d="M-7,-19 l-2,9 l3,1 l1,-9Z" fill="#e2414f"/>`;
      case 'beret': return `<ellipse cx="-2" cy="-47" rx="12" ry="4.5" fill="#e0505f" transform="rotate(-12 -2 -47)"/><circle cx="-3" cy="-52" r="1.5" fill="#e0505f"/>`;
      case 'bandana': return `<path d="M-10,-21 q10,4 20,0 l-10,9Z" fill="#ff6b6b"/><circle cx="-3" cy="-18" r=".8" fill="#fff"/><circle cx="3" cy="-18" r=".8" fill="#fff"/><circle cx="0" cy="-15" r=".8" fill="#fff"/>`;
      case 'headset': return `<path d="M-15,-36 a15,15 0 0 1 30,0" stroke="#4a4760" stroke-width="2" fill="none"/><rect x="-19" y="-40" width="5" height="9" rx="2.5" fill="#4a4760"/><path d="M-16,-32 q2,8 10,7" stroke="#4a4760" stroke-width="1.4" fill="none"/><circle cx="-6" cy="-25" r="1.6" fill="#ff6b8a"/>`;
      case 'sailor': return `<path d="M-11,-44 h22 l-2,-7 h-18Z" fill="#fff" stroke="#0002"/><rect x="-10" y="-47" width="20" height="3" fill="#4d8bff"/><path d="M-13,-44 h26" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`;
      default: return '';
    }
  }

  // ตัวละครเต็มตัว จุด (0,0) = เท้า
  function charSVG(a, status) {
    const s = species(a, status);
    const acc = (a.acc || []).map((k) => accessory(k, a));
    const neckAcc = acc.filter((_, i) => ['tie', 'scarf', 'redscarf', 'bandana'].includes(a.acc[i])).join('');
    const headAcc = acc.filter((_, i) => !['tie', 'scarf', 'redscarf', 'bandana'].includes(a.acc[i])).join('');
    return `<ellipse cx="0" cy="0" rx="15" ry="5" fill="#2d2a43" opacity=".15"/>
    <g class="bob">${s.back}
      <ellipse cx="-5.5" cy="-1.5" rx="4.6" ry="2.6" fill="${s.feet}" stroke="#0001"/><ellipse cx="5.5" cy="-1.5" rx="4.6" ry="2.6" fill="${s.feet}" stroke="#0001"/>
      <ellipse cx="0" cy="-12" rx="12.5" ry="11.5" fill="${a.body}" stroke="#0001"/><ellipse cx="0" cy="-10" rx="7.5" ry="6.8" fill="${s.bellyCol}"/>
      <ellipse class="armL" cx="-12" cy="-12" rx="3.6" ry="5.2" fill="${s.arms}" stroke="#0001"/><ellipse class="armR" cx="12" cy="-12" rx="3.6" ry="5.2" fill="${s.arms}" stroke="#0001"/>
      ${neckAcc}${s.ears}${s.head}${s.face}${s.ey}${s.bl}${s.mouth}${s.extra}${headAcc}
    </g>`;
  }

  const api = { ROSTER, charSVG, roomPalette };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(typeof window !== 'undefined' ? window : globalThis);
