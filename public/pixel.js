// ===== Pixel engine — วาดพิกเซลอาร์ตไอโซเมตริก (2:1) ลง buffer แล้วแปลงเป็นรูปให้ SVG ใช้ =====
// 1 หน่วยโลก = ช่องกว้าง 32px สูง 16px · ความสูง z 1 หน่วย = 18px · 1px ภาพ = 1 หน่วย SVG
(function (root) {
  const TW = 16, TH = 8, ZS = 18;
  const PX = (x, y, z = 0) => [(x - y) * TW, (x + y) * TH - z * ZS];

  // ---------- สี ----------
  const cc = new Map();
  function C(c) { // '#rrggbb' | '#rrggbbaa' → uint32 (ABGR little-endian)
    if (typeof c === 'number') return c;
    let v = cc.get(c);
    if (v !== undefined) return v;
    const h = c.slice(1);
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
    v = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
    cc.set(c, v);
    return v;
  }
  const hx = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function mix(a, b, t) { const A = rgb(a), B = rgb(b); return '#' + hx(A[0] + (B[0] - A[0]) * t) + hx(A[1] + (B[1] - A[1]) * t) + hx(A[2] + (B[2] - A[2]) * t); }
  const SHADOW = '#2b1d45', LIGHT = '#fff4cf';
  // เงาเอียงไปม่วง แสงเอียงไปเหลืองอุ่น — ดูเป็นพิกเซลอาร์ตกว่า darken ตรงๆ
  const sh = (h, amt) => (amt >= 0 ? mix(h, LIGHT, amt) : mix(h, SHADOW, -amt));
  const tri = (base) => ({ top: base, L: sh(base, -0.16), R: sh(base, -0.32) });

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dith = (i, j, t) => t * 16 > BAYER[((j & 3) << 2) | (i & 3)] + 0.5;
  function hash(x, y, s = 0) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, s = 0) { // value noise 0..1
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  // ---------- Raster ----------
  class Raster {
    constructor(w, h, ox = 0, oy = 0) { this.w = Math.max(1, w | 0); this.h = Math.max(1, h | 0); this.ox = ox; this.oy = oy; this.d = new Uint32Array(this.w * this.h); }
    static world(points, pad = 2) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const p of points) { const [sx, sy] = PX(p[0], p[1], p[2] || 0); a = Math.min(a, sx); b = Math.min(b, sy); c = Math.max(c, sx); d = Math.max(d, sy); }
      const ox = Math.floor(a) - pad, oy = Math.floor(b) - pad;
      return new Raster(Math.ceil(c) + pad - ox, Math.ceil(d) + pad - oy, ox, oy);
    }
    p(x, y, z = 0) { const s = PX(x, y, z); return [s[0] - this.ox, s[1] - this.oy]; }
    set(i, j, c) {
      if (c == null || i < 0 || j < 0 || i >= this.w || j >= this.h) return;
      const v = C(c), a = v >>> 24;
      if (!a) return;
      const k = j * this.w + i;
      if (a === 255) { this.d[k] = v; return; }
      const o = this.d[k], oa = o >>> 24, t = a / 255;
      if (!oa) { this.d[k] = v; return; }
      const r = (o & 255) * (1 - t) + (v & 255) * t, g = ((o >> 8) & 255) * (1 - t) + ((v >> 8) & 255) * t, b = ((o >> 16) & 255) * (1 - t) + ((v >> 16) & 255) * t;
      this.d[k] = ((Math.max(oa, a) << 24) | (b << 16) | (g << 8) | r) >>> 0;
    }
    get(i, j) { return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.d[j * this.w + i]; }
    rect(i, j, w, h, c) { for (let y = j; y < j + h; y++) for (let x = i; x < i + w; x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c); }
    px(list, c) { for (const [i, j] of list) this.set(i, j, c); }
    // เติมรูปหลายเหลี่ยม (พิกัดภาพ) — ใช้กฎจุดกึ่งกลางพิกเซล ขอบจึงเป็นขั้นบันไดคมๆ
    fillPoly(pts, fn) {
      let minY = Infinity, maxY = -Infinity;
      for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      const j0 = Math.max(0, Math.floor(minY)), j1 = Math.min(this.h - 1, Math.ceil(maxY));
      const isF = typeof fn === 'function';
      for (let j = j0; j <= j1; j++) {
        const yc = j + 0.5, xs = [];
        for (let k = 0; k < pts.length; k++) {
          const [x0, y0] = pts[k], [x1, y1] = pts[(k + 1) % pts.length];
          if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) xs.push(x0 + (yc - y0) / (y1 - y0) * (x1 - x0));
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const i0 = Math.max(0, Math.ceil(xs[k] - 0.5)), i1 = Math.min(this.w - 1, Math.floor(xs[k + 1] - 0.5));
          for (let i = i0; i <= i1; i++) this.set(i, j, isF ? fn(i, j) : fn);
        }
      }
    }
    // ผิวบนระนาบโลก: kind 'top' (z คงที่) | 'L' (y คงที่ หันเข้าหาจอซ้าย) | 'R' (x คงที่ หันขวา)
    // shader(x,y,z,i,j) ได้พิกัดโลกจริงของพิกเซลนั้น → ทำลายไม้ อิฐ หญ้า ได้ง่าย
    face(wp, kind, shader) {
      const sp = wp.map((p) => this.p(p[0], p[1], p[2] || 0));
      if (typeof shader !== 'function') return this.fillPoly(sp, shader);
      const k = kind === 'top' ? wp[0][2] || 0 : kind === 'L' ? wp[0][1] : wp[0][0];
      const ox = this.ox, oy = this.oy;
      this.fillPoly(sp, (i, j) => {
        const sx = i + 0.5 + ox, sy = j + 0.5 + oy;
        let x, y, z;
        if (kind === 'top') { z = k; const a = sx / TW, b = (sy + z * ZS) / TH; x = (a + b) / 2; y = (b - a) / 2; }
        else if (kind === 'L') { y = k; x = sx / TW + y; z = ((x + y) * TH - sy) / ZS; }
        else { x = k; y = x - sx / TW; z = ((x + y) * TH - sy) / ZS; }
        return shader(x, y, z, i, j);
      });
    }
    box(x, y, z, dx, dy, dz, col, opt = {}) {
      if (typeof col === 'string') col = tri(col);
      const x1 = x + dx, y1 = y + dy, z1 = z + dz;
      if (dz > 0) {
        this.face([[x1, y, z], [x1, y1, z], [x1, y1, z1], [x1, y, z1]], 'R', col.R);
        this.face([[x, y1, z], [x1, y1, z], [x1, y1, z1], [x, y1, z1]], 'L', col.L);
      }
      this.face([[x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]], 'top', col.top);
      if (opt.edge !== false && typeof col.top === 'string') {
        const hl = opt.hl || sh(col.top, 0.3);
        this.wline([x, y1, z1], [x1, y1, z1], hl);
        this.wline([x1, y, z1], [x1, y1, z1], hl);
        if (dz > 0.15 && typeof col.L === 'string') this.wline([x1, y1, z], [x1, y1, z1], sh(col.L, 0.18));
      }
    }
    line(x0, y0, x1, y1, c) {
      x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.floor(x1); y1 = Math.floor(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      for (let n = 0; n < 4000; n++) {
        this.set(x0, y0, c);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * e;
        if (e2 >= dy) { e += dy; x0 += sx; }
        if (e2 <= dx) { e += dx; y0 += sy; }
      }
    }
    wline(a, b, c) { const p = this.p(a[0], a[1], a[2] || 0), q = this.p(b[0], b[1], b[2] || 0); this.line(p[0] - 0.01, p[1] - 0.01, q[0] - 0.01, q[1] - 0.01, c); }
    ellipse(cx, cy, rx, ry, fn) {
      const isF = typeof fn === 'function';
      for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++) for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++) {
        const nx = (i + 0.5 - cx) / rx, ny = (j + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.set(i, j, isF ? fn(i, j, nx, ny) : fn);
      }
    }
    // ลูกบอลแรเงา 4 โทน + dither แสงจากซ้ายบน
    ball(cx, cy, rx, ry, base, o = {}) {
      const ramp = o.ramp || [sh(base, -0.42), sh(base, -0.2), base, sh(base, 0.38)];
      const lx = o.lx ?? -0.55, ly = o.ly ?? -0.75;
      this.ellipse(cx, cy, rx, ry, (i, j, nx, ny) => {
        const L = (nx * lx + ny * ly) * 0.9 + (1 - nx * nx - ny * ny) * 0.45; // -0.9..1.35
        const v = Math.max(0, Math.min(2.999, (L + 0.55) * 1.25));
        let k = Math.floor(v);
        if (k < 3 && dith(i, j, v - k) && v - k > 0.72) k++;
        return ramp[k];
      });
    }
    // เส้นขอบแบบ sel-out: พิกเซลใสที่ติดพิกเซลทึบ → สีเข้มของเพื่อนบ้าน
    outline(amt = 0.62) {
      const src = this.d.slice(), w = this.w, h = this.h;
      const darkC = new Map();
      const dk = (v) => {
        let o = darkC.get(v);
        if (o === undefined) { const hex = '#' + hx(v & 255) + hx((v >> 8) & 255) + hx((v >> 16) & 255); o = C(mix(hex, '#1d1230', amt)); darkC.set(v, o); }
        return o;
      };
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i;
        if ((src[k] >>> 24) > 100) continue;
        let n = 0;
        if (i > 0 && (src[k - 1] >>> 24) === 255) n = src[k - 1];
        else if (i < w - 1 && (src[k + 1] >>> 24) === 255) n = src[k + 1];
        else if (j > 0 && (src[k - w] >>> 24) === 255) n = src[k - w];
        else if (j < h - 1 && (src[k + w] >>> 24) === 255) n = src[k + w];
        if (n) this.d[k] = dk(n);
      }
    }
    flipX() { const r = new Raster(this.w, this.h, this.ox, this.oy); for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) r.d[j * this.w + i] = this.d[j * this.w + (this.w - 1 - i)]; return r; }
    url() {
      const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h;
      cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer.slice(0)), this.w, this.h), 0, 0);
      const s = cv.toDataURL('image/png'), bin = atob(s.slice(s.indexOf(',') + 1)), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([u], { type: 'image/png' }));
    }
  }

  // ---------- sprite cache ----------
  const cache = new Map();
  function sprite(key, build) {
    let s = cache.get(key);
    if (!s) { const r = build(); s = { url: r.url(), x: r.ox, y: r.oy, w: r.w, h: r.h }; cache.set(key, s); }
    return s;
  }
  const img = (s, extra = '') => `<image href="${s.url}" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" ${extra}/>`;

  root.PIX = { TW, TH, ZS, PX, C, mix, sh, tri, dith, hash, noise, Raster, sprite, img };
})(window);
