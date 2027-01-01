// Заходинск: вся графика рисуется кодом по пикселям при запуске, картинок нет.
// Клетка 64×32. Ось x идёт вправо-вниз, ось y влево-вниз. Свет слева спереди.
export const TW = 64, TH = 32;
const H2 = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 974634777) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const hash = H2;
const noise = (x, y, s) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v); return (H2(a, b, s) * (1 - f) + H2(a + 1, b, s) * f) * (1 - g) + (H2(a, b + 1, s) * (1 - f) + H2(a + 1, b + 1, s) * f) * g; };
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const bayer = (x, y) => BAY[(x & 3) + (y & 3) * 4];
const cc = {};
export const C = h => cc[h] || (cc[h] = h.length > 7 ? (parseInt(h.slice(7, 9), 16) << 24 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16)) >>> 0 : (255 << 24 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16)) >>> 0);
const ch = (c, i) => c >>> (i * 8) & 255, mk = (r, g, b, a = 255) => (a << 24 | Math.min(255, b) << 16 | Math.min(255, g) << 8 | Math.min(255, r)) >>> 0;
const mul = (c, f) => mk(ch(c, 0) * f, ch(c, 1) * f, ch(c, 2) * f, ch(c, 3));
const mix = (a, b, t) => mk(ch(a, 0) + (ch(b, 0) - ch(a, 0)) * t, ch(a, 1) + (ch(b, 1) - ch(a, 1)) * t, ch(a, 2) + (ch(b, 2) - ch(a, 2)) * t);
const INK = C('#1d2440'), WARM = C('#ffd474'), WARM2 = C('#ffb347');

/* ---------- холст спрайта ---------- */
class Spr {
  constructor(w, h, bx, by) { this.w = w; this.h = h; this.bx = bx; this.by = by; this.d = new Uint32Array(w * h); this.l = new Uint32Array(w * h); this.smoke = []; this.glow = []; }
  p(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) { this.d[y * this.w + x] = c; this.l[y * this.w + x] = 0; } }
  lit(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.l[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
  r(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, c); }
  ell(cx, cy, rx, ry, f) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry; if (a * a + b * b <= 1) this.tex(x, y, typeof f === 'function' ? f(a, b, x, y) : f); } }
  line(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.p(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); }
  // коробка: ближний угол (cx,cy), a длина левой грани, b правой, h высота; L,R,T красят по (u,v)
  box(cx, cy, a, b, h, L, R, T) {
    for (let u = 0; u < a; u++) for (let v = 0; v < h; v++) this.tex(cx - 1 - u, cy - 1 - (u >> 1) - v, L(u, v));
    for (let u = 0; u < b; u++) for (let v = 0; v < h; v++) this.tex(cx + u, cy - 1 - (u >> 1) - v, R(u, v));
    if (T) this.top(cx, cy - h, a, b, T);
  }
  tex(x, y, c) { if (!c) return; if (c.lit) { this.p(x, y, c.c); this.lit(x, y, c.lit); } else this.p(x, y, c); }
  top(cx, cy, a, b, T) {
    for (let y = Math.floor(cy - (a + b) / 2) - 1; y <= cy; y++) for (let x = cx - a; x < cx + b; x++) {
      const dx = x + .5 - cx, dy = 2 * (cy - y - .5), p = (dx + dy) / 2, q = (dy - dx) / 2; if (p >= 0 && q >= 0 && p < b && q < a) this.tex(x, y, T(p, q, x, y));
    }
  }
  // двускатная крыша: скат смотрит влево (mir: вправо), фронтон на другой грани
  gable(cx, cy, a, b, h, k, tex, face, o = {}) {
    const ov = o.ov ?? 2, m = o.mir, half = b / 2;
    for (let u = 0; u < b; u++) { const e = Math.floor(k * Math.min(u + .5, b - u - .5)); for (let v = 0; v < e; v++) { const c = face(u, h + v); this.tex(m ? cx - 1 - u : cx + u, cy - 1 - (u >> 1) - h - v, c); } }
    const A = [-ov, a + ov], t0 = -ov, W = a + b + ov * 4, top = cy - h - (a + b) / 2 - k * half - 6;
    for (let y = Math.floor(top); y <= cy - h + ov + 2; y++) for (let i = -W; i <= W; i++) {
      const X = i + .5, Y = y + .5, t = (cy - h - Y + X / 2) / (1 + k), u = t - X;            // X влево отрицателен
      if (t < t0 || t > half + .6 || u < A[0] || u > A[1]) continue;
      this.tex(m ? cx - 1 - i : cx + i, y, tex(u, t, half));
    }
  }
  cyl(cx, cy, r, h, f, top, r2 = r) {
    for (let v = 0; v <= h; v++) { const rr = r + (r2 - r) * v / h; for (let x = -Math.ceil(rr); x < rr; x++) { const a = (x + .5) / rr; if (Math.abs(a) > 1) continue; const e = Math.sqrt(1 - a * a) * rr / 2; for (const yy of v === 0 ? Array.from({ length: Math.ceil(e) + 1 }, (_, i) => i) : [e]) this.tex(Math.floor(cx + x), Math.floor(cy - v + yy), f(a, v)); } }
    if (top) this.ell(cx, cy - h, r2, r2 / 2, top);
  }
  shadow(cx, cy, a, b, n) { const c = C('#1b2f5e48'); for (let y = cy - (a + b + n) / 2 - 2; y < cy; y++) for (let x = cx - a; x < cx + b + n; x++) { const dx = x + .5 - cx, dy = 2 * (cy - y - .5), p = (dx + dy) / 2, q = (dy - dx) / 2; if (p >= 0 && q >= 0 && q < a && p < b + n && !this.get(x, y | 0)) this.p(x, y, c); } }
  outline(f = .55) {                                       // тёмный контур по краю, как в ручной пиксельной графике
    const { w, h, d } = this, o = d.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = d[y * w + x]; if (ch(c, 3) < 255) continue; const e = (X, Y) => X < 0 || Y < 0 || X >= w || Y >= h || ch(d[Y * w + X], 3) < 255; if (e(x - 1, y) || e(x + 1, y) || e(x, y - 1) || e(x, y + 1)) { const m = mul(c, f); o[y * w + x] = mix(m, INK, .25); } }
    this.d = o; return this;
  }
  done() {
    const mkc = a => { const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; const g = c.getContext('2d'), im = g.createImageData(this.w, this.h); new Uint32Array(im.data.buffer).set(a); g.putImageData(im, 0, 0); return c; };
    return { c: mkc(this.d), l: this.l.some(v => v) ? mkc(this.l) : null, w: this.w, h: this.h, bx: this.bx, by: this.by, smoke: this.smoke, glow: this.glow, spin: this.spin, top: this.topY(), d: this.d };
  }
  topY() { for (let i = 0; i < this.d.length; i++) if (ch(this.d[i], 3) === 255) return Math.floor(i / this.w); return 0; }
}

/* ---------- буквы для вывесок 3×5 и 5×5 ---------- */
const F = { А: '010101111101101', Б: '111100111101111', В: '110101110101111', Г: '111100100100100', Е: '111100110100111', И: '101101111111101', К: '101101110101101', Л: '011101101101101', Н: '101101111101101', О: '111101101101111', Р: '111101111100100', С: '111100100100111', Т: '111010010010010', У: '101101111001111', Х: '101101010101101', Ш: '10101101011010110101 11111', Ы: '', Ь: '100100111101111', Я: '111101111011101', З: '111001011001111', П: '111101101101101', М: '1000111011101011000110001', Ч: '101101111001001', Ж: '', Й: '', Д: '011101101111101', Э: '111001011001111', Ц: '' };
F.Б = '1111' + '1000' + '1110' + '1001' + '1110'; F.В = '1110' + '1001' + '1110' + '1001' + '1110'; F.И = '10001' + '10011' + '10101' + '11001' + '10001'; F.Ы = '10001' + '10001' + '11101' + '10101' + '11101'; F.Д = '01110' + '01010' + '01010' + '11111' + '10001';
F.М = '10001' + '11011' + '10101' + '10001' + '10001'; F.Ш = '10101' + '10101' + '10101' + '10101' + '11111';
const textW = t => [...t].reduce((a, c) => a + (c === ' ' ? 2 : (F[c] || '').length / 5 + 1), -1);
const textAt = (t, x, y) => { if (x < 0 || y < 0 || y > 4) return false; for (const c of t) { if (c === ' ') { x -= 2; if (x < 0) return false; continue; } const g = F[c] || '', w = g.length / 5; if (x < w) return g[y * w + x] === '1'; x -= w + 1; if (x < 0) return false; } return false; };

/* ---------- материалы ---------- */
const tone = (c, u, v, s, k = .07) => mul(c, 1 - k + 2 * k * H2(u, v, s));
const M = {
  logs: (c, s) => (u, v) => { const k = v % 4; return k === 0 ? mul(c, .62) : k === 3 ? mul(c, 1.14) : tone(c, u >> 2, v >> 2, s, .09); },
  plank: (c, s) => (u, v) => u % 4 === 0 ? mul(c, .78) : tone(c, u >> 2, 0, s, .08),
  board: (c, s) => (u, v) => v % 3 === 0 ? mul(c, .84) : tone(c, u >> 3, v / 3 | 0, s, .05),
  plaster: (c, s) => (u, v) => H2(u, v, s) > .93 ? mul(c, .92) : v < 3 ? mul(c, .8) : c,
  brick: (c, s) => (u, v) => v % 3 === 0 || (u + (v / 3 | 0) % 2 * 3) % 6 === 0 ? mul(c, .78) : tone(c, (u + (v / 3 | 0) % 2 * 3) / 6 | 0, v / 3 | 0, s, .12),
  panel: (c, s) => (u, v) => v % 11 === 0 || u % 13 === 0 ? mul(c, .86) : tone(c, u / 13 | 0, v / 11 | 0, s, .04),
};
const SN = [C('#ffffff'), C('#eef5fb'), C('#dbe7f3'), C('#c3d5e9'), C('#a9c0dd')];
const snowy = (x, y, s, k = 0) => { const n = noise(x / 5, y / 5, s) + k; return n < .3 ? SN[2] : n < .68 ? SN[1] : SN[0]; };
const shade = f => (u, v) => { const c = f(u, v); return !c ? c : c.lit ? { c: mul(c.c, .84), lit: c.lit } : mul(c, .74); };
// окна: сетка n×m с рамой; seed решает, где горит свет
function windows(base, o) {
  const { u0, v0, w, h, du, dv, n, m = 1, frame = C('#f4efe2'), glass = C('#5f86a8'), seed = 1, on = .68, sill, warm = WARM } = o;
  return (u, v) => {
    const i = Math.floor((u - u0 + 1) / du), j = Math.floor((v - v0 + 1) / dv);
    if (i < 0 || j < 0 || i >= n || j >= m) return base(u, v);
    const x = u - u0 - i * du, y = v - v0 - j * dv;
    if (x < -1 || y < -1 || x > w || y > h) return base(u, v);
    if (x === -1 || y === -1 || x === w || y === h) return sill && y === -1 ? sill : frame;
    const g = (x + y) % 5 === 1 && y > 1 ? mul(glass, 1.28) : y >= h - 1 ? mul(glass, .8) : glass, lit = H2(i * 7 + seed, j * 13 + seed, seed) < on;
    return w > 3 && x === (w >> 1) && o.mull !== 0 ? frame : lit ? { c: g, lit: y === 0 ? WARM2 : warm } : g;
  };
}
const rect = (base, u0, v0, w, h, f) => (u, v) => u >= u0 && u < u0 + w && v >= v0 && v < v0 + h ? (typeof f === 'function' ? f(u - u0, v - v0) : f) : base(u, v);
const door = (base, u0, w, h, c) => rect(base, u0, 0, w, h, (x, y) => x === 0 || x === w - 1 || y === h - 1 ? C('#f4efe2') : x === w - 2 && y === (h >> 1) - 1 ? C('#ffd474') : tone(c, x, 0, 3));
const sign = (base, t, mid, v0, bg, fg, right) => { const w = textW(t), x0 = Math.round(mid - w / 2) - 2; return rect(base, x0, v0, w + 4, 9, (x, y) => { const X = (right ? x : w + 3 - x) - 2, Y = 6 - y; return textAt(t, X, Y) ? { c: fg, lit: fg } : x === 0 || x === w + 3 || y === 0 || y === 8 ? mul(bg, .8) : bg; }); };
// крыша со снегом зимой
const roof = (c, W, s, o = {}) => (u, t, half) => {
  const edge = W ? 1 + noise(u / 4, 2, s) * 4 : 99;
  if (u < -.4 || t < -1) return W && t > -1 && u < -.4 ? SN[2] : o.trim || mul(c, .7);
  if (W && t > edge) return t > half - 1 ? SN[0] : t < edge + 1.3 ? SN[3] : snowy(u, t * 2, s);
  return Math.floor(t) % 3 === 0 ? mul(c, .8) : tone(c, u / 4 + (Math.floor(t / 3) % 2) * 2 | 0, t / 3 | 0, s, .1);
};
const flat = (c, W, s) => (p, q) => W ? (p < 1.5 || q < 1.5 ? SN[3] : snowy(p, q, s)) : p < 1.5 || q < 1.5 ? mul(c, 1.1) : tone(c, p / 6 | 0, q / 6 | 0, s);
function chimney(s, x, y, h, W, c = C('#9c5a4a'), smoke = 1) {
  s.box(x, y, 4, 4, h, (u, v) => v % 3 === 0 ? mul(c, .8) : c, shade((u, v) => v % 3 === 0 ? mul(c, .8) : c), () => W ? SN[1] : mul(c, .5)); if (smoke) s.smoke.push([x, y - h - 3]);
}
function bush(s, x, y, W, sea) { const g = sea === 'autumn' ? C('#b9793a') : C('#5d9a55'); s.ell(x, y, 6.5, 5, (a, b, X, Y) => W ? (b < -.15 + H2(X, 1, 3) * .55 ? SN[b < -.4 ? 0 : 1] : mul(C('#3f7a62'), a > .3 ? .8 : 1)) : b < -.3 ? mul(g, 1.25) : b > .4 ? mul(g, .75) : g); }
function barrel(s, x, y, W) { s.cyl(x, y, 3, 6, (a, v) => v === 2 || v === 5 ? C('#5b5f70') : mul(C('#a46b3c'), 1.1 - Math.max(0, a) * .4), W ? SN[1] : C('#7c4d2a')); }

// Вывеска: доска идёт вдоль стены, а каждая буква стоит ровно, так она читается. dir 1 на левой грани, -1 на правой
function plate(s, x, y, t, dir, bg, fg, k = 1) {
  const w = (textW(t) + 4) * k, h = 9 * k; if (bg) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) s.p(x + i, y + dir * (i >> 1) + j, j < k || j >= h - k || i < k || i >= w - k ? mul(bg, .72) : bg);
  let X = 2; for (const c of t) { const g = F[c] || '', gw = g.length / 5, oy = y + dir * Math.round((X + gw / 2) * k / 2); for (let j = 0; j < 5; j++) for (let i = 0; i < gw; i++) if (g[j * gw + i] === '1') for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const px = x + (X + i) * k + a, py = oy + (2 + j) * k + b; s.p(px, py, fg); s.lit(px, py, fg); } X += gw + 1; }
}

/* ---------- здания ---------- */
const P = {
  brown: C('#a8693f'), red: C('#b5483c'), ochre: C('#e0a845'), cream: C('#efe2c4'), teal: C('#4f9a97'), blue: C('#4d78b8'), green: C('#6a9e6a'), brick: C('#b55f4b'), grey: C('#8d96a8'), white: C('#f2f0ea'), roofR: C('#9b3f3a'), roofB: C('#3f5a86'), roofG: C('#3f7464'), dark: C('#5a3f35'), pink: C('#e39a98'), steel: C('#9fb0c4'),
};
const one = (h = 96) => new Spr(84, h, 36, h - 4), two = (h = 150) => new Spr(160, h, 68, h - 4);
const DRAW = {
  izba(W, l, sd) {
    const s = one(), h = [15, 17, 27][l - 1], a = 27, b = 24, w = P.brown, L0 = M.logs(w, sd), fr = C('#8fd0e8');
    const win = { u0: 5, v0: 5, w: 4, h: 5, du: 10, dv: 12, n: 2, m: l === 3 ? 2 : 1, frame: fr, seed: sd + 2, on: .8 };
    let R = windows(L0, { ...win, u0: 13, n: 1, seed: sd + 5 }); R = door(R, 4, 6, 10, C('#7a4630'));
    s.box(36, 88, a, b, h, windows(L0, win), shade(R));
    const gf = (u, v) => { const x = u - 12, y = v - h; return x * x + (y - 3) * (y - 3) < 5 ? { c: fr, lit: WARM } : v % 3 === 0 ? mul(w, .7) : mul(w, 1.05); };
    s.gable(36, 88, a, b, h, .78, roof([P.roofR, P.roofG, P.roofB][sd % 3], W, sd, { trim: C('#f4efe2') }), shade(gf));
    chimney(s, 29, 88 - h - 17, 8, W); if (!W) bush(s, 9, 80, W, '');
    return s;
  },
  duplex(W, l, sd) {
    const s = one(112), h = [25, 27, 38][l - 1], a = 27, b = 25, c = [P.red, P.ochre, P.green][sd % 3], L0 = M.board(c, sd);
    const w = { u0: 4, v0: 5, w: 4, h: 6, du: 8, dv: 12, n: 3, m: l === 3 ? 3 : 2, seed: sd }; let R = windows(L0, { ...w, u0: 15, n: 1 }); R = door(R, 4, 7, 11, C('#3f5a86')); R = rect(R, 3, 14, 9, 8, (x, y) => y < 4 ? (x % 2 ? C('#f4efe2') : mul(c, .6)) : y < 7 ? { c: C('#5f86a8'), lit: WARM } : C('#f4efe2'));
    s.box(36, 104, a, b, h, windows(L0, w), shade(R)); s.gable(36, 104, a, b, h, .85, roof(P.roofB, W, sd, { trim: P.white }), shade((u, v) => Math.abs(u - 12) < 3 && v > h + 1 && v < h + 7 ? { c: C('#5f86a8'), lit: WARM } : L0(u, v)));
    chimney(s, 27, 104 - h - 19, 9, W); if (!W) bush(s, 9, 96, W, ''); return s;
  },
  panel(W, l, sd) {
    const fl = [4, 6, 8][l - 1], h = fl * 11 + 2, s = two(h + 84), a = 56, b = 50, cy = s.by - 4, c = [C('#e9d6b2'), C('#cfe0dc'), C('#ead0c0')][sd % 3], ac = [P.teal, P.red, P.blue][sd % 3], L0 = M.panel(c, sd);
    const bal = (f, us) => (u, v) => { for (const x of us) if (u >= x && u < x + 8 && v > 12) { const y = (v - 13) % 11; if (y < 4) return y === 3 ? mul(ac, 1.25) : u % 2 ? ac : mul(ac, .8); } return f(u, v); };
    let L = windows(L0, { u0: 5, v0: 5, w: 5, h: 5, du: 13, dv: 11, n: 4, m: fl, seed: sd }); L = bal(L, [16, 42]);
    let R = windows(L0, { u0: 5, v0: 5, w: 5, h: 5, du: 12, dv: 11, n: 4, m: fl, seed: sd + 9 }); R = rect(R, 19, 0, 12, 13, (x, y) => y > 10 ? (W ? SN[1] : ac) : x === 0 || x === 11 ? mul(c, .8) : { c: C('#456'.length === 4 ? '#44607a' : '#44607a'), lit: WARM2 }); R = bal(R, [40]);
    s.box(68, cy, a, b, h, L, shade(R), flat(P.grey, W, sd)); s.box(66, cy - h - 20, 10, 10, 7, () => c, () => mul(c, .75), flat(c, W, sd)); s.line(84, cy - h - 30, 84, cy - h - 46, INK); s.line(80, cy - h - 43, 88, cy - h - 43, INK); s.line(81, cy - h - 40, 87, cy - h - 40, INK);
    bush(s, 14, cy - 16, W); bush(s, 24, cy - 11, W); s.glow.push([86, cy - 16, 16]); return s;
  },
  tower(W, l, sd) {
    const fl = [9, 12, 15][l - 1], h = fl * 9, s = two(h + 100), a = 46, b = 44, cy = s.by - 8, au = [C('#4ee0a0'), C('#55c8e0'), C('#9a7bea')];
    const wall = (u, v) => { const k = v / h, t = k < .5 ? mix(au[0], au[1], k * 2) : mix(au[1], au[2], k * 2 - 1); return v % 9 === 0 ? C('#e7edf4') : u % 8 === 0 ? { c: mix(C('#e7edf4'), t, .55), lit: t } : null; };
    const gl = sd2 => (u, v) => wall(u, v) || (() => { const on = H2(u >> 3, v / 9 | 0, sd2) < .6, g = (u + v) % 9 === 3 ? C('#a8cde4') : C('#52789c'); return on ? { c: g, lit: WARM } : g; })();
    s.box(68, cy + 4, a + 5, b + 5, 12, M.brick(P.grey, 1), shade(door(M.brick(P.grey, 1), 18, 14, 10, C('#35506e'))), flat(P.grey, W, 1)); s.box(68, cy - 8, a, b, h, gl(sd), shade(gl(sd + 4)), flat(P.white, W, sd));
    s.box(68, cy - h - 16, 24, 24, 10, gl(7), shade(gl(8)), flat(P.white, W, 2)); for (let i = 0; i < 20; i++) { s.p(68, cy - h - 38 - i, P.steel); s.p(69, cy - h - 38 - i, mul(P.steel, .7)); } s.p(68, cy - h - 59, C('#ff5a5a')); s.lit(68, cy - h - 59, C('#ff5a5a')); s.glow.push([68, cy - h - 58, 9, 'r']); s.glow.push([68, cy - 20, 26]); return s;
  },
  bakery(W, l, sd) {
    const s = one(104), h = [18, 20, 30][l - 1], a = 27, b = 25, c = C('#f0c878'), L0 = M.plaster(c, 3), aw = (x, y) => (x >> 2) % 2 ? C('#d9574a') : C('#fff4e0');
    let L = windows(L0, { u0: 5, v0: 20, w: 4, h: 5, du: 9, dv: 11, n: 2, m: l === 3 ? 1 : 0, seed: 2 }); L = rect(L, 3, 4, 20, 8, (x, y) => x === 0 || x === 19 || y === 0 ? C('#7a4630') : y < 4 && (x % 4 < 3) ? C('#d99a4e') : { c: C('#8db4c8'), lit: WARM }); L = rect(L, 2, 11, 22, 4, aw); let R = door(L0, 4, 7, 11, C('#a4552f')); 
    s.box(36, 96, a, b, h, L, shade(R)); s.gable(36, 96, a, b, h, .7, roof(C('#b5623f'), W, 5, { trim: P.white }), shade(L0)); chimney(s, 28, 96 - h - 16, 9, W); plate(s, 39, 96 - 1 - (l === 3 ? 27 : 21), 'ХЛЕБ', -1, C('#7a4630'), C('#ffe3a0')); s.glow.push([24, 86, 15]); return s;
  },
  fish(W, l, sd) {
    const s = one(100), h = [17, 19, 28][l - 1], a = 26, b = 25, L0 = M.plank(C('#5a8fb5'), 2); let L = rect(L0, 4, 4, 17, 8, (x, y) => x === 0 || x === 16 || y === 0 ? P.white : y === 1 || y === 3 ? (x % 4 === 1 ? C('#dfe9ee') : C('#b9cfd9')) : { c: C('#86b4cc'), lit: WARM }); L = rect(L, 3, 12, 19, 3, (x) => (x >> 2) % 2 ? C('#2f5f86') : P.white); if (l === 3) L = windows(L, { u0: 5, v0: 19, w: 4, h: 5, du: 9, dv: 9, n: 2, seed: 3 });
    let R = door(L0, 4, 7, 11, C('#33566f'));  s.box(36, 92, a, b, h, L, shade(R)); s.gable(36, 92, a, b, h, .7, roof(C('#4b5f7c'), W, 8, { trim: P.white }), shade(L0)); barrel(s, 7, 88, W); barrel(s, 15, 92, W); plate(s, 39, 92 - 1 - (l === 3 ? 27 : 21), 'РЫБА', -1, P.white, C('#2f5f86')); s.glow.push([24, 82, 13]); return s;
  },
  shop(W, l, sd) {
    const fl = [2, 3, 4][l - 1], h = fl * 12 + 3, s = one(h + 62), a = 28, b = 27, cy = s.by - 3, c = C('#86b7a4'), L0 = M.plaster(c, 4); let L = windows(L0, { u0: 3, v0: 16, w: 5, h: 6, du: 9, dv: 12, n: 3, m: fl - 1, seed: 5 }); L = rect(L, 2, 2, 24, 9, (x, y) => x % 8 === 0 || y === 0 || y === 8 ? P.white : { c: C('#9fc7d8'), lit: WARM }); let R = windows(L0, { u0: 4, v0: 16, w: 5, h: 6, du: 10, dv: 12, n: 2, m: fl - 1, seed: 6 }); R = rect(R, 2, 2, 23, 9, (x, y) => x === 11 || y === 8 ? P.white : { c: C('#9fc7d8'), lit: WARM });
    const cor = f => (u, v) => v > h - 4 ? P.white : f(u, v); s.box(36, cy, a, b, h, cor(L), shade(cor(R)), flat(P.grey, W, 6)); plate(s, 11, cy - h - 17, 'МОДА', 1, C('#c04a52'), C('#fff0b8')); s.glow.push([22, cy - 10, 15], [22, cy - h - 2, 12]); return s;
  },
  sled(W, l, sd) {
    const s = one(100), h = [19, 22, 30][l - 1], a = 28, b = 26, L0 = M.plank(C('#d9943f'), 3); let R = rect(L0, 5, 0, 15, 13, (x, y) => x === 0 || x === 14 || y === 12 ? P.white : Math.abs(x - 7) === Math.abs(y - 6) || x === 7 ? C('#8a5424') : C('#b9752f')); s.box(36, 92, a, b, h, windows(L0, { u0: 4, v0: 6, w: 5, h: 6, du: 10, dv: 11, n: 2, m: l === 3 ? 2 : 1, seed: 4 }), shade(R)); s.gable(36, 92, a, b, h, .8, roof(C('#6b4a3a'), W, 2, { trim: P.white }), shade((u, v) => Math.abs(u - 13) < 3 && v < h + 7 ? { c: C('#5f86a8'), lit: WARM } : L0(u, v)));
    const g = C('#c33f3f'); s.line(2, 88, 16, 95, g); s.line(3, 84, 17, 91, g); s.line(2, 88, 3, 84, g); s.line(16, 95, 20, 92, g); s.line(8, 90, 9, 87, g); s.line(13, 93, 14, 90, g); chimney(s, 28, 92 - h - 18, 8, W); s.glow.push([56, 82, 12]); return s;
  },
  hotel(W, l, sd) {
    const fl = [3, 4, 5][l - 1], h = fl * 12 + 2, s = two(h + 112), a = 56, b = 46, cy = s.by - 4, c = C('#f3e3c8'), L0 = M.board(c, 7), w = { u0: 5, v0: 4, w: 5, h: 6, du: 10, dv: 12, n: 5, m: fl, frame: P.red, seed: 11, on: .8 }; let R = windows(L0, { ...w, n: 4, seed: 12, du: 11 }); R = rect(R, 15, 0, 15, 14, (x, y) => y > 11 ? C('#c9434a') : x === 0 || x === 14 ? P.red : { c: C('#87b0c8'), lit: WARM }); 
    s.box(68, cy, a, b, h, windows(L0, w), shade(R)); s.gable(68, cy, a, b, h, 1, (u, t, half) => { const i = Math.floor((u - 6) / 15), x = u - 6 - i * 15; if (i >= 0 && i < 3 && x < 6 && t > 6 && t < 13) return x < 1 || x >= 5 || t > 12 || t < 7 ? P.white : { c: C('#5f86a8'), lit: WARM }; return roof(C('#b8434a'), W, 9, { trim: P.white })(u, t, half); }, shade((u, v) => Math.hypot(u - 23, v - h - 9) < 4 ? { c: C('#87b0c8'), lit: WARM } : L0(u, v)));
    for (const x of [22, 92]) { const y0 = cy - (Math.abs(x - 68) >> 1) - h - 2; s.line(x, y0, x, y0 - 18, INK); for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) s.p(x + 1 + i, y0 - 18 + j + (i >> 2), (i + j) % 4 < 2 ? C('#ffcf5a') : P.red); } chimney(s, 50, cy - h - 38, 12, W); plate(s, 79, cy - 31, 'ОТЕЛЬ', -1, C('#8c2f38'), C('#ffe3a0')); s.glow.push([90, cy - 16, 20], [40, cy - 20, 20]); bush(s, 10, cy - 20, W); return s;
  },
  factory(W, l, sd) {
    const h = [28, 32, 42][l - 1], s = two(h + 128), a = 58, b = 54, cy = s.by - 3, L0 = M.brick(P.brick, 4), w = { u0: 5, v0: 6, w: 7, h: 9, du: 13, dv: 15, n: 4, m: l === 3 ? 2 : 1, frame: C('#e8d9c0'), seed: 3, on: .9 }; let R = windows(L0, { ...w, u0: 30, n: 2 }); R = rect(R, 6, 0, 17, 16, (x, y) => y % 4 === 0 ? C('#556') || C('#555566') : C('#7c8798')); s.box(68, cy, a, b, h, windows(L0, w), shade(R), flat(P.grey, W, 3));
    for (let i = 2; i >= 0; i--) { const x = 68 - 4 - i * 18 + 0, y = cy - h - 2 - i * 9; s.gable(x + 2, y, 15, 46, 0, .0, () => 0, () => 0); for (let q = 0; q < 46; q++) for (let v = 0; v < 11; v++) { s.tex(x + q, y - (q >> 1) - v, v === 10 ? P.white : q % 9 === 0 ? P.white : { c: C('#8fb9cf'), lit: C('#ffe7a6') }); } for (let u = 0; u < 15; u++) { const t = Math.floor(11 * (1 - u / 15)); for (let v = 0; v < t; v++) s.p(x - 1 - u, y - (u >> 1) - v, W ? SN[v === t - 1 ? 0 : 2] : mul(P.brick, .9)); } }
    const cx = 118, yy = cy - 34; s.cyl(cx, yy, 6, h + 44, (q, v) => { const c = (v / 9 | 0) % 2 ? P.white : C('#c9434a'); return mul(c, q < -.2 ? 1 : q < .4 ? .88 : .7); }, C('#3a3040'), 4.5); s.smoke.push([cx, yy - h - 48]); s.smoke.push([cx + 2, yy - h - 48]);
    const mit = ['01110', '01111', '01111', '11110', '01110', '01110']; for (let j = 0; j < 12; j++) for (let i = 0; i < 10; i++) if (mit[j >> 1][i >> 1] === '1') { const X = 28 + i, Y = cy - h - 4 + j - ((40 - i) >> 1) + 10; s.p(X, Y, j > 9 ? P.white : C('#ffcf5a')); s.lit(X, Y, C('#ffcf5a')); } s.glow.push([30, cy - 24, 18], [84, cy - 14, 18]); return s;
  },
  lab(W, l, sd) {
    const h = [26, 32, 40][l - 1], s = two(h + 120), a = 56, b = 54, cy = s.by - 4, c = C('#e6ecf2'), L0 = M.panel(c, 2), gr = C('#5cf0a8'), str = f => (u, v) => v === h - 5 || v === h - 6 ? { c: C('#3fae84'), lit: gr } : f(u, v), w = { u0: 4, v0: 5, w: 8, h: 6, du: 13, dv: 12, n: 4, m: l === 3 ? 2 : 1, frame: P.steel, seed: 8, on: .8 }; let R = windows(L0, w); R = rect(R, 20, 0, 13, 13, (x, y) => x === 6 || y === 12 ? P.steel : { c: C('#7fd6c0'), lit: gr }); s.box(68, cy, a, b, h, str(windows(L0, w)), shade(str(R)), flat(P.grey, W, 3));
    const dx = 66, dy = cy - h - 30; s.cyl(dx, dy + 2, 17, 6, (q) => mul(c, q < 0 ? 1 : .8), c); for (let y = -17; y <= 0; y++) for (let x = -17; x <= 17; x++) { const d = Math.hypot(x, y); if (d > 17) continue; const slit = x > 2 && x < 7, k = 1 - (x + 17) / 60 + (-y) / 90; s.p(dx + x, dy + y - 3, slit ? C('#1e3b46') : W && y < -9 + noise(x / 3, 1, 2) * 4 ? SN[x < 0 ? 0 : 2] : mul(c, Math.min(1.05, k))); if (slit) s.lit(dx + x, dy + y - 3, gr); } s.line(108, cy - h - 26, 108, cy - h - 40, P.steel); s.ell(104, cy - h - 43, 8, 6, (q, r) => q + r > .5 ? mul(c, .7) : c); s.line(104, cy - h - 43, 97, cy - h - 50, INK); s.glow.push([70, dy - 10, 24, 'g'], [88, cy - 14, 18, 'g']); return s;
  },
  kotel(W, l, sd) {
    const s = one(112), h = [17, 20, 25][l - 1], a = 26, b = 24, L0 = M.brick(C('#a9614e'), 6); let L = windows(L0, { u0: 5, v0: 6, w: 5, h: 6, du: 10, dv: 10, n: 2, seed: 2, on: 1, warm: C('#ff9a4a') }); let R = door(L0, 5, 7, 11, C('#4a5366')); s.box(36, 104, a, b, h, L, shade(R), flat(P.grey, W, 2));
    for (let i = 0; i < l; i++) { const x = 30 + i * 9 - (l - 1) * 3, y = 104 - h - 12 - i * 2; s.cyl(x, y, 3.4, 34 + l * 4 - i * 6, (q, v) => mul(v > 28 && v < 33 ? P.white : C('#8f4f42'), q < 0 ? 1.1 : .8), C('#2d2530'), 2.8); s.smoke.push([x, y - 38 - l * 4 + i * 6]); } for (let i = 0; i < 24; i++) { const x = 4 + H2(i, 1, 3) * 15, y = 100 - H2(i, 2, 3) * 6 * (1 - Math.abs(x - 11) / 9); s.r(x, y, 2, 2, H2(i, 3) > .5 ? C('#33363f') : C('#4b4f5c')); } s.glow.push([22, 92, 14, 'o']); return s;
  },
  wind(W, l, sd) { const H = [70, 82, 94][l - 1], s = new Spr(84, H + 40, 36, H + 36), y = H + 20; s.ell(36, y, 10, 5, W ? SN[2] : C('#a8adb8')); s.cyl(36, y, 4, H, (q, v) => v > H - 16 && v < H - 11 ? C('#c9434a') : mul(P.white, q < 0 ? 1 : .78), P.white, 2); s.r(33, y - H - 4, 7, 4, P.white); s.r(33, y - H - 1, 7, 1, P.steel); s.spin = [36, y - H - 2, 26 + l * 3]; s.box(58, y + 2, 8, 7, 7, () => C('#6d9a8a'), () => C('#4f7466'), flat(P.grey, W, 1)); return s; },
  geo(W, l, sd) {
    const s = two(120), cy = s.by - 4; s.top(68, cy, 60, 60, (p, q) => (Math.floor(p / 4) % 2 ? C('#b98a5c') : C('#a87a4f'))); s.ell(68, cy - 30, 46, 23, (a, b, x, y) => { const d = a * a + b * b; if (d > .8) { const k = H2(x >> 2, y >> 2, 3); return W && k > .5 ? SN[1] : mul(P.grey, .7 + k * .5); } const n = noise(x / 6, y / 3, 4); return { c: n > .6 ? C('#9df0e6') : n > .35 ? C('#58cfd0') : C('#3aaebd'), lit: n > .6 ? C('#a8fff2') : C('#3fb9c4') }; });
    for (let i = 0; i < 3 + l; i++) { const x = 40 + H2(i, 4) * 54, y = cy - 40 + H2(i, 5) * 20; s.ell(x, y, 2.5, 2.5, C('#f0c8a0')); s.r(x - 3, y - 4, 6, 3, [P.red, P.ochre, P.blue, P.green][i % 4]); } const L0 = M.logs(P.brown, 3); s.box(100, cy - 34, 14, 14, 12, L0, shade(door(L0, 4, 6, 9, P.dark))); s.gable(100, cy - 34, 14, 14, 12, .8, roof(P.roofG, W, 3), shade(L0)); s.smoke.push([50, cy - 34, 1], [70, cy - 28, 1], [86, cy - 36, 1]); s.glow.push([68, cy - 30, 40, 'c']); return s;
  },
  plant(W, l, sd) {
    const s = two(168), cy = s.by - 3, c = C('#c8cfda'), L0 = M.panel(C('#7f94b0'), 2); const T = (x, y, r, h) => { for (let v = 0; v <= h; v++) { const k = v / h, rr = r * (1 - .38 * Math.sin(Math.min(1, k * 1.25) * Math.PI / 2) + Math.max(0, k - .8) * .5); for (let q = -Math.ceil(rr); q < rr; q++) { const a = (q + .5) / rr; if (Math.abs(a) > 1) continue; const e = Math.sqrt(1 - a * a) * rr / 2; for (let z = v === 0 ? 0 : e - 2; z <= e; z++) s.p(x + q, Math.round(y - v + z), mul(k > .86 ? C('#d2555a') : k > .78 ? P.white : c, a < -.3 ? 1.05 : a < .3 ? .94 : .78)); } } s.ell(x, y - h, r * .72, r * .36, C('#5a6070')); s.smoke.push([x - 4, y - h - 3], [x + 4, y - h - 3], [x, y - h - 4]); };
    T(74, cy - 42, 20, 70); if (l > 1) T(112, cy - 32, 18, 62); s.box(60, cy - 4, 46, 40, l > 2 ? 34 : 24, windows(L0, { u0: 4, v0: 6, w: 7, h: 8, du: 11, dv: 13, n: 4, m: l > 2 ? 2 : 1, seed: 4, on: 1, warm: C('#ffb45a') }), shade(door(L0, 12, 12, 14, C('#46536b'))), flat(P.grey, W, 2)); s.glow.push([36, cy - 22, 22, 'o']); return s;
  },
  lamp(W, l, sd) { const s = one(70), y = 52; s.ell(36, y, 6, 3, W ? SN[2] : C('#98a0ac')); s.r(35, y - 30 - l * 3, 2, 30 + l * 3, C('#33405e')); const t = y - 32 - l * 3; for (const x of l === 1 ? [36] : l === 2 ? [30, 42] : [28, 36, 44]) { s.line(36, t + 2, x, t, C('#33405e')); s.r(x - 3, t - 7, 6, 7, C('#33405e')); s.r(x - 2, t - 6, 4, 5, C('#ffe9a8')); for (let i = 0; i < 20; i++) s.lit(x - 2 + i % 4, t - 6 + (i / 4 | 0), C('#fff2c0')); s.r(x - 3, t - 9, 6, 2, W ? SN[0] : C('#33405e')); s.glow.push([x, t - 3, 22]); } s.glow.push([36, y, 26]); if (l > 1) { s.r(20, y + 2, 12, 2, C('#a8693f')); s.r(21, y + 4, 2, 4, INK); s.r(29, y + 4, 2, 4, INK); s.r(20, y - 3, 12, 2, C('#b97c4f')); } return s; },
  snowman(W, l, sd) {
    const s = one(70); const man = (x, y, k, sc, hat) => { s.ell(x, y - 6 * k, 8 * k, 7 * k, (a, b) => a - b * .3 > .55 ? SN[3] : b > .5 ? SN[2] : SN[0]); s.ell(x, y - 17 * k, 6 * k, 5.5 * k, (a) => a > .5 ? SN[3] : SN[0]); s.ell(x, y - 26 * k, 4.6 * k, 4.4 * k, (a) => a > .5 ? SN[3] : SN[0]); s.r(x - 5 * k, y - 23 * k, 10 * k, 2, sc); s.r(x + 1, y - 22 * k, 2, 6 * k, sc); s.p(x - 2, y - 27 * k, INK); s.p(x + 1, y - 27 * k, INK); s.r(x - 1, y - 26 * k, 5, 1, C('#ff8a3c')); s.p(x, y - 17 * k, INK); s.p(x, y - 14 * k, INK); s.r(x - 5 * k, y - 31 * k, 10 * k, 1.5, hat); s.r(x - 3 * k, y - 36 * k, 6 * k, 5 * k, hat); s.line(x - 6 * k, y - 18 * k, x - 12 * k, y - 23 * k, C('#6b4a3a')); s.line(x + 6 * k, y - 18 * k, x + 12 * k, y - 22 * k, C('#6b4a3a')); };
    if (W) { if (l > 1) man(54, 48, .7, P.ochre, P.blue); if (l > 2) man(16, 50, .6, P.green, P.red); man(36, 60, 1, C('#d9574a'), C('#33405e')); }
    else { s.ell(36, 50, 22, 11, (a, b, x, y) => a * a + b * b > .82 ? mul(P.grey, .8 + H2(x >> 2, y >> 1) * .4) : C('#6b4a3a')); for (let i = 0; i < 26 + l * 12; i++) { const a = H2(i, 1) * 6.28, r = Math.sqrt(H2(i, 2)) * .8, x = 36 + Math.cos(a) * 22 * r, y = 50 + Math.sin(a) * 11 * r; s.r(x, y - 3, 1, 4, C('#4e8f4e')); s.r(x - 1, y - 5, 3, 2, [P.red, C('#ffcf5a'), C('#e39ad0'), P.white][i % 4]); } s.r(34, 32, 5, 9, C('#d9574a')); s.ell(36.5, 29, 3.5, 3.5, C('#f0c8a0')); s.r(33, 30, 7, 4, P.white); for (let i = 0; i < 8; i++) s.r(33 + i / 2, 27 - i, 7 - i, 1, C('#4d78b8')); }
    return s;
  },
  sauna(W, l, sd) {
    const s = one(92), h = [14, 16, 20][l - 1], a = 27, b = 24, L0 = M.logs(C('#7c4f34'), 5); let L = windows(L0, { u0: 12, v0: 5, w: 4, h: 4, du: 8, dv: 8, n: 1, frame: P.white, seed: 1, on: 1, warm: C('#ffb04a') }); let R = door(L0, 4, 7, 10, C('#a8693f')); s.box(36, 84, a, b, h, L, shade(R)); s.gable(36, 84, a, b, h, .7, roof(C('#4a6a58'), W, 6, { trim: C('#c98f58') }), shade((u, v) => v < h + 7 && u > 4 && u < 24 ? 0 || L0(u, v) : L0(u, v)));
    plate(s, 40, 84 - h - 8, 'БАНЯ', -1, C('#f0d6a4'), C('#7c3a24')); chimney(s, 28, 84 - h - 14, 10, W, C('#6c7284')); for (let j = 0; j < 3; j++) for (let i = 0; i < 5 - j; i++) s.ell(6 + i * 4 + j * 2, 84 - j * 3 - 2 + i, 2, 2, i % 2 ? C('#d9a66c') : C('#c48f55')); barrel(s, 62, 78, W); s.glow.push([22, 74, 12, 'o']); return s;
  },
  rink(W, l, sd) {
    const s = two(110), cy = s.by - 3, a = 60, b = 60; s.top(68, cy, a, b, (p, q, x, y) => { const e = Math.min(p, q, b - p, a - q); if (e < 2) return C('#3f6ca8'); const cen = Math.hypot(p - 30, q - 30); if (!W) return e < 6 ? C('#79b365') : noise(p / 5, q / 5, 2) > .6 ? C('#8fd6e0') : C('#5fb4cc'); if (Math.abs(cen - 9) < .8 || Math.abs(p - 30) < .7) return C('#d9574a'); return noise(p / 9, q / 3, 3) > .66 ? C('#f4fbff') : noise(p / 3, q / 9, 5) > .7 ? C('#b5d8ee') : C('#cfe9f7'); });
    const bd = f => (u, v) => v > 5 ? (W ? SN[0] : f) : v === 0 ? mul(f, .8) : u % 12 === 0 ? mul(f, .7) : v < 3 ? C('#4d78b8') : P.white; s.box(68, cy + 2, a, 3, 7, bd(P.white), () => C('#2f5486')); for (let u = 0; u < b; u++) for (let v = 0; v < 7; v++) s.p(68 + u, cy + 1 - (u >> 1) - v, mul(bd(P.white)(u, v), .82)); for (const [x, y] of [[8, cy - 30], [68, cy - 60], [127, cy - 30]]) { s.r(x, y - 26, 2, 26, C('#33405e')); s.r(x - 2, y - 30, 6, 4, C('#ffe9a8')); for (let i = 0; i < 24; i++) s.lit(x - 2 + i % 6, y - 30 + (i / 6 | 0), C('#fff2c0')); s.glow.push([x + 1, y - 26, 20]); } s.glow.push([68, cy - 30, 44]); s.skate = 1; return s;
  },
  deer(W, l, sd) {
    const s = two(118), cy = s.by - 3, a = 60, b = 60; s.top(68, cy, a, b, (p, q, x, y) => W ? snowy(x / 1.5, y / 1.5, 3, -.1) : noise(p / 6, q / 6, 2) > .5 ? C('#8fbf62') : C('#7fb056')); const L0 = M.plank(P.red, 3); s.box(72, cy - 32, 24, 22, 15, L0, shade(rect(L0, 5, 0, 12, 11, (x, y) => x === 0 || x === 11 || y === 10 ? P.white : C('#3a2a2a')))); s.gable(72, cy - 32, 24, 22, 15, .8, roof(P.dark, W, 3, { trim: P.white }), shade(L0)); for (let i = 0; i < 3; i++) s.ell(104 + i * 6, cy - 34 + i * 3, 5, 4, (q, r) => r < -.2 ? C('#f0d27a') : C('#d3ad4e'));
    const f = C('#b98a5c'), fence = (x0, y0, dx, n) => { for (let i = 0; i < n; i++) { const x = x0 + dx * i, y = y0 - (i >> 1); if (i % 10 < 2) s.r(x, y - 9, 1, 10, mul(f, i % 10 ? .75 : 1)); s.p(x, y - 7, f); s.p(x, y - 3, f); if (W && i % 10 < 2) s.p(x, y - 10, SN[0]); } }; fence(68, cy - 1, 1, b); fence(67, cy - 1, -1, a); s.pen = 1 + l; s.glow.push([86, cy - 36, 16]); return s;
  },
  school(W, l, sd) {
    const fl = [2, 3, 4][l - 1], h = fl * 13 + 2, s = two(h + 116), a = 58, b = 50, cy = s.by - 4, c = C('#f2cf72'), L0 = (u, v) => v > h - 3 ? P.white : M.plaster(c, 5)(u, v), w = { u0: 5, v0: 5, w: 6, h: 7, du: 11, dv: 13, n: 5, m: fl, seed: 21, on: .75 }; let R = windows(L0, { ...w, u0: 4, n: 4, du: 12, seed: 22 }); R = rect(R, 15, 0, 20, h, (x, y) => x % 6 === 1 || x % 6 === 2 ? P.white : y > h - 4 ? P.white : y < 12 && x > 6 && x < 13 ? { c: C('#7c4a33'), lit: WARM2 } : mul(c, .9)); s.box(68, cy, a, b, h, windows(L0, w), shade(R)); s.gable(68, cy, a, b, h, .5, roof(P.roofG, W, 7, { trim: P.white }), shade(L0));
    const tx = 74, ty = cy - h - 20; s.box(tx, ty, 9, 9, 24, (u, v) => Math.hypot(u - 4, v - 17) < 3.6 ? { c: P.white, lit: C('#fff2c0') } : c, (u, v) => Math.hypot(u - 4, v - 17) < 3.6 ? { c: mul(P.white, .85), lit: C('#fff2c0') } : mul(c, .74)); for (let i = 0; i < 12; i++) for (let x = -10 + i * .85; x < 10 - i * .85; x++) s.p(tx + x, ty - 24 - i - 1, W ? SN[x < 0 ? 0 : 2] : mul(P.roofG, x < 0 ? 1.1 : .8)); s.line(tx, ty - 36, tx, ty - 46, INK); s.r(tx + 1, ty - 46, 8, 5, C('#d9574a')); plate(s, 80, cy - 27, 'ШКОЛА', -1, C('#3f5a86'), P.white); s.glow.push([92, cy - 16, 20], [40, cy - 24, 20]); return s;
  },
  monument(W, l, sd) { const s = one(92), g = C('#b9a06a'); s.box(36, 78, 18, 18, 5, () => P.grey, () => mul(P.grey, .74), flat(P.grey, W, 1)); s.box(36, 70, 12, 12, 13, (u, v) => v > 10 ? P.white : C('#a7aebb'), (u, v) => v > 10 ? mul(P.white, .8) : C('#7b8396'), flat(P.white, W, 1)); const x = 36, y = 50; s.r(x - 4, y - 8, 3, 8, mul(g, .8)); s.r(x + 1, y - 8, 3, 8, mul(g, .65)); s.r(x - 5, y - 20, 10, 12, g); s.r(x + 3, y - 20, 2, 12, mul(g, .7)); s.ell(x, y - 24, 4, 4, mul(g, 1.15)); s.r(x - 5, y - 28, 10, 2, mul(g, .9)); s.r(x - 3, y - 31, 6, 3, mul(g, .9)); s.r(x + 6, y - 11, 8, 7, mul(g, .8)); s.r(x + 8, y - 13, 4, 2, mul(g, .6)); s.line(x - 5, y - 18, x - 11, y - 26, g); s.line(x - 5, y - 17, x - 11, y - 25, g); if (W) { s.r(x - 3, y - 32, 6, 1, SN[0]); s.r(x - 5, y - 21, 4, 1, SN[0]); } s.glow.push([36, 60, 20]); return s; },
  cinema(W, l, sd) {
    const h = [34, 40, 48][l - 1], s = two(h + 104), a = 56, b = 52, cy = s.by - 4, c = C('#6f5a9c'), L0 = M.panel(c, 3); let R = rect(L0, 4, 0, 44, 15, (x, y) => x % 11 === 0 || y === 14 ? C('#e9c15a') : { c: C('#9fc3dc'), lit: WARM }); const mar = f => (u, v) => { if (v < 16 || v > 30) return f(u, v); const e = v === 16 || v === 30 || u === 0 || u === b - 1; if (e) return (u + v) % 3 ? C('#b98a2c') : { c: C('#fff0b8'), lit: C('#fff6d0') }; return C('#a8324a'); };
    let L = rect(L0, 8, 8, 16, 20, (x, y) => x === 0 || y === 0 || x === 15 || y === 19 ? C('#e9c15a') : Math.hypot(x - 8, y - 12) < 4 ? C('#ffd34f') : y < 6 ? C('#2f4a6e') : C('#d9574a')); L = rect(L, 32, 8, 16, 20, (x, y) => x === 0 || y === 0 || x === 15 || y === 19 ? C('#e9c15a') : y < 5 ? P.white : Math.abs(x - 8) < (y - 2) / 3 ? C('#4f8f6a') : C('#9fd0e8')); s.box(68, cy, a, b, h, L, shade(mar(R)), flat(P.grey, W, 4)); for (let i = 0; i < 2; i++) { const x = 84 + i * 11, y = cy - h - 20 - i * 3; s.ell(x, y, 7, 7, (q, r) => Math.hypot(q, r) < .25 ? INK : Math.abs(Math.hypot(q, r) - .6) < .16 && (Math.atan2(r, q) * 1.6 + 9 | 0) % 2 ? INK : P.steel); } plate(s, 70, cy - 33, 'КИНО', -1, 0, C('#ffd34f'), 2); s.glow.push([92, cy - 20, 30], [92, cy - 34, 22]); return s;
  },
  palace(W, l, sd) {
    const s = two(190), cy = s.by - 4, i0 = C('#bfe6f7'), ice = sd2 => (u, v) => v % 7 === 0 || (u + (v / 7 | 0) % 2 * 4) % 9 === 0 ? { c: C('#8fc6e6'), lit: C('#7fd0ff') } : { c: tone(i0, u / 5 | 0, v / 7 | 0, sd2, .06), lit: C('#5f9fd0') }; const arch = (f, u0, w, h) => (u, v) => { const x = u - u0 - w / 2 + .5; return Math.abs(x) < w / 2 && v < h - Math.abs(x) ** 2 / (w / 3) ? { c: C('#3f7fb8'), lit: C('#ffe9a8') } : f(u, v); };
    const spire = (x, y, r, h, k) => { s.cyl(x, y, r, h, (q, v) => ({ c: mul(v % 8 === 0 ? C('#8fc6e6') : i0, q < -.2 ? 1.08 : q < .4 ? .95 : .78), lit: v % 8 === 0 ? C('#9fe0ff') : C('#5f9fd0') })); for (let v = 0; v < k; v++) { const rr = (r + 2) * (1 - v / k); for (let q = -rr; q <= rr; q++) { s.p(x + q, y - h - v, q < 0 ? SN[0] : C('#9ccbe8')); s.lit(x + q, y - h - v, q < 0 ? C('#d8f2ff') : C('#7fc0ee')); } } s.p(x, y - h - k, C('#ffe9a8')); s.lit(x, y - h - k, C('#fff6d0')); s.glow.push([x, y - h - k, 9]); };
    spire(68, cy - 46, 9, 84, 26); spire(20, cy - 28, 8, 46, 18); spire(116, cy - 28, 8, 46, 18); s.box(68, cy - 4, 50, 48, 34, arch(arch(ice(1), 8, 10, 22), 28, 10, 22), shade(arch(ice(2), 16, 16, 26)), () => SN[0]); for (let u = 0; u < 50; u += 6) s.r(66 - u, cy - 42 - (u >> 1), 3, 5, SN[0]); for (let u = 0; u < 48; u += 6) s.r(68 + u, cy - 42 - (u >> 1), 3, 5, SN[2]); spire(68, cy - 4, 7, 56, 20); s.glow.push([68, cy - 40, 52, 'c'], [92, cy - 18, 22]); return s;
  },
  rocket(W, l, sd) {
    const s = two(190), cy = s.by - 4; s.top(68, cy, 60, 60, (p, q) => { const d = Math.hypot(p - 30, q - 30); return Math.abs(d - 22) < 1.2 ? C('#ffcf5a') : (Math.min(p, q, 60 - p, 60 - q) < 3) ? ((p + q) / 4 & 1 ? INK : C('#ffcf5a')) : tone(C('#8b94a6'), p / 8 | 0, q / 8 | 0, 2); }); const x = 62, y = cy - 32, gr = C('#c9434a'); for (let v = 0; v < 116; v++) { s.p(96, y + 4 - v, gr); s.p(106, y - 1 - v, mul(gr, .8)); if (v % 10 < 2) s.line(96, y + 4 - v, 106, y - 1 - v, gr); if (v % 20 === 10) s.line(96, y + 4 - v, 106, y - 11 - v, mul(gr, .9)); } for (const v of [40, 86]) s.line(x + 9, y - v, 96, y - v + 2, gr);
    for (const q of [-1, 1]) for (let v = 0; v < 26; v++) { const w = 9 * (1 - v / 26); for (let i = 0; i < w; i++) s.p(x + q * (9 + i) - (q < 0 ? 1 : 0), y + 6 - v, q < 0 ? C('#d9574a') : C('#a83a40')); } s.cyl(x, y, 10, 74, (q, v) => { const c = v > 20 && v < 27 ? C('#d9574a') : v > 62 && v < 66 ? C('#3f6ca8') : P.white; return Math.hypot(q * 10, v - 48) < 5 ? (Math.hypot(q * 10, v - 48) < 3.6 ? { c: C('#5f9fd0'), lit: C('#a8f0ff') } : P.steel) : mul(c, q < -.3 ? 1 : q < .35 ? .92 : .74); }); for (let v = 0; v < 30; v++) { const r = 10 * Math.sqrt(1 - v / 30); for (let q = -r; q < r; q++) for (let z = 0; z < 2; z++) s.p(x + q, y - 74 - v + Math.round(Math.sqrt(Math.max(0, 1 - (q / r) ** 2)) * r / 2) + z, q < -3 ? C('#e8665a') : q < 3 ? C('#d9574a') : C('#a83a40')); } const k = C('#e9a83c'); s.line(x - 24, y + 12, x + 18, y + 14, k); s.line(x - 24, y + 13, x + 18, y + 15, mul(k, .8)); s.line(x - 24, y + 12, x - 28, y + 6, k); s.smoke.push([x - 8, y + 6, 1], [x + 10, y + 6, 1]); s.glow.push([x, y - 48, 12, 'c'], [x, y, 30]); s.p(101, y - 116, C('#ff5a5a')); s.glow.push([101, y - 114, 9, 'r']); return s;
  },
  station(W, l, sd) {                                       // вокзал: 3×1 клетки вдоль путей
    const h = 20 + l * 3, s = new Spr(150, 130 + l * 6, 104, 124 + l * 6), cy = s.by - 3, a = 86, b = 26, c = C('#dfe6b8'), L0 = M.board(C('#e7c66a'), 4), w = { u0: 5, v0: 3, w: 5, h: 7, du: 11, dv: 14, n: 7, m: 1, seed: 31, on: .9, frame: P.white }; let L = windows(L0, w); for (const u of [37]) L = rect(L, u, 0, 11, 14, (x, y) => x === 0 || x === 10 || y === 13 ? P.white : x === 5 ? P.white : { c: C('#8a5a3a'), lit: WARM2 }); 
    s.box(104, cy, a, b, h, L, shade(windows(L0, { ...w, u0: 9, n: 1 }))); s.gable(104, cy, a, b, h, .8, roof(P.roofG, W, 4, { trim: P.white }), shade((u, v) => Math.hypot(u - 13, v - h - 4) < 3 ? { c: C('#87b0c8'), lit: WARM } : L0(u, v))); const tx = 62, ty = cy - 21 + 4; const t0 = h + 18 + l * 3; s.box(tx, ty, 13, 13, t0, (u, v) => Math.hypot(u - 6, v - t0 + 8) < 5 ? { c: P.white, lit: C('#fff2c0') } : v < h - 2 ? 0 : L0(u, v), (u, v) => v < h - 2 ? 0 : Math.hypot(u - 6, v - t0 + 8) < 5 ? { c: mul(P.white, .85), lit: C('#fff2c0') } : mul(C('#e7c66a'), .74)); s.p(tx - 7, ty - t0 + 5, INK); s.line(tx - 7, ty - t0 + 5, tx - 7, ty - t0 + 2, INK); s.line(tx - 7, ty - t0 + 5, tx - 5, ty - t0 + 5, INK); for (let i = 0; i < 15; i++) for (let x = -14 + i; x < 14 - i; x++) s.p(tx + x, ty - t0 - i + 1 - (Math.abs(x) >> 1) + 0, W ? SN[x < 0 ? 0 : 2] : mul(P.roofG, x < 0 ? 1.1 : .8)); s.line(tx, ty - t0 - 9, tx, ty - t0 - 20, INK);
    plate(s, 70, cy - h - 21, 'ВОКЗАЛ', 1, C('#2b4f9e'), P.white); s.glow.push([60, cy - 20, 24], [90, cy - 10, 18], [30, cy - 30, 18]); return s;
  },
};
const cache = {};
export function building(k, l, sea, seed = 0) {
  const sd = ['izba', 'duplex', 'panel'].includes(k) ? seed % 3 : 0, W = sea === 'winter', key = k + l + sea + sd;
  if (cache[key]) return cache[key]; const s = DRAW[k](W, l, sd + 1); if (k !== 'geo' && k !== 'rink' && k !== 'deer' && k !== 'rocket') { const z = k === 'station' ? 0 : ['lamp', 'snowman', 'wind', 'monument'].includes(k) ? 0 : 1; s.outline(); if (z) { const big = s.w > 100; s.shadow(s.bx, s.by - (big ? 4 : 8), big ? 50 : 24, big ? 48 : 22, big ? 12 : 9); } } else s.outline(.75);
  const r = s.done(); r.skate = s.skate; r.pen = s.pen; return cache[key] = r;
}
// Леса на время стройки
export function scaffold(z, sea) { const key = 'sc' + z + sea; if (cache[key]) return cache[key]; const s = z === 2 ? two(120) : one(80), a = z === 2 ? 56 : 27, cy = s.by - 4, h = z === 2 ? 44 : 26, W = sea === 'winter'; s.box(s.bx, cy, a, a, 6, M.brick(P.grey, 1), shade(M.brick(P.grey, 1)), () => W ? SN[2] : C('#a88a6a')); const f = C('#e0a845'); for (const [d, k] of [[-1, 1], [1, .78]]) for (let u = 0; u < a; u++) for (let v = 6; v < h; v++) { const X = d < 0 ? s.bx - 1 - u : s.bx + u, Y = cy - 1 - (u >> 1) - v; if (u % 9 < 1 || v % 10 === 0 || (u + v) % 18 === 0) s.p(X, Y, mul(f, k)); } return cache[key] = s.outline().done(); }

/* ---------- деревья ---------- */
export function tree(kind, sea) {
  const key = 't' + kind + sea; if (cache[key]) return cache[key]; const W = sea === 'winter';
  if (kind < 5) {                                          // ель
    const h = [34, 42, 50, 28, 46][kind], s = new Spr(40, h + 10, 20, h + 6), g = [C('#2f6a5a'), C('#2a5f56'), C('#33705a'), C('#3a7a62'), C('#2c6650')][kind], n = 4 + (kind % 3); s.ell(21, h + 5, 10, 3.5, C('#1b2f5e38')); s.r(19, h, 3, 6, C('#6b4a3a'));
    for (let t = 0; t < n; t++) { const y1 = h + 1 - t * (h / (n + .7)), th = h / (n - .6), r = (13 - t * (10 / n)) * (h / 46 * .5 + .5); for (let j = 0; j < th; j++) { const w = r * (1 - j / th); for (let i = -w; i < w; i++) { const e = H2(i + 20 | 0, t, kind) * 2.2 * (1 - j / th); if (j < e) continue; const q = i / Math.max(w, 1); let c = q < -.25 ? mul(g, 1.2) : q > .4 ? mul(g, .72) : g; if (W && (j > th * .45 + H2(i | 0, t, 9) * 4 - q * 3 || (j - e < 2 && H2(i | 0, t, 5) > .45))) c = q > .35 ? SN[3] : q > 0 ? SN[1] : SN[0]; s.p(20 + i, y1 - j, c); } } }
    return cache[key] = s.outline(.7).done();
  }
  const s = new Spr(40, 52, 20, 48), tr = C('#e9e6dc'); s.ell(21, 47, 9, 3, C('#1b2f5e30')); for (let y = 12; y < 48; y++) { s.p(19, y, tr); s.p(20, y, H2(1, y >> 1, kind) > .7 ? INK : mul(tr, .85)); } // берёза
  if (W) { for (let i = 0; i < 9; i++) { const y = 10 + i * 3, d = i % 2 ? 1 : -1, L = 5 + H2(i, kind) * 7; s.line(20, y + 6, 20 + d * L, y - 2, C('#8b7f7c')); s.line(20, y + 5, 20 + d * L, y - 3, SN[1]); } } else { const g = sea === 'autumn' ? C('#e6b23c') : C('#7dbb5a'); for (let i = 0; i < 9; i++) s.ell(20 + (H2(i, 1, kind) - .5) * 18, 10 + H2(i, 2, kind) * 20, 6, 5, (a, b, x, y) => H2(x, y) > .86 ? 0 : b < -.2 ? mul(g, 1.15) : b > .5 ? mul(g, .75) : g); }
  return cache[key] = s.outline(.75).done();
}

/* ---------- люди ---------- */
const SKIN = ['#f6d3b3', '#eebf96', '#e0a67c', '#c98a5e', '#9c6644'].map(C), HAIR = ['#5a3a28', '#2c2430', '#c98b3f', '#a8482f', '#d9c9a8', '#8a8f9c'].map(C), COAT = ['#c9434a', '#3f6ca8', '#4f8f6a', '#e0a33c', '#7a5aa6', '#d9769a', '#2f8f9c', '#8a5a3a', '#e8734a', '#5b6784', '#b8b04a', '#3a4a7c'].map(C), HAT = ['pom', 'ush', 'bean', 'pom', 'none', 'cap', 'hood', 'pom', 'top', 'ears'];
export function look(a) {
  if (a === -1) return { skin: SKIN[1], hair: C('#e4e6ea'), hat: 'ush', hc: C('#8a5a3a'), coat: C('#5b6784'), scarf: C('#c9434a'), beard: 2, leg: C('#3c3a46'), nose: 1 };
  if (a === -2) return { skin: SKIN[0], hair: C('#c9602f'), hat: 'post', hc: C('#2b4f9e'), coat: C('#2b4f9e'), scarf: C('#ffcf5a'), beard: 0, leg: C('#35405e'), long: 1, bag: 1 };
  if (a === -3) return { skin: SKIN[1], hair: C('#2c2430'), hat: 'helm', hc: C('#ff9a3c'), coat: C('#2f8f9c'), scarf: 0, beard: 1, leg: C('#35405e') };
  if (a === -4) return { skin: SKIN[0], hair: C('#c98b3f'), hat: 'pom', hc: C('#e3659a'), coat: C('#ffcf5a'), scarf: C('#7ad0c0'), beard: 0, leg: C('#6a4a8c'), kid: 1, long: 1, freck: 1 };
  const r = i => H2(a, i, 77), kid = r(1) < .28, fem = a % 2 === 0; return { skin: SKIN[r(2) * 5 | 0], hair: HAIR[r(3) * 6 | 0], hat: HAT[r(4) * 10 | 0], hc: COAT[r(5) * 12 | 0], coat: COAT[r(6) * 12 | 0], scarf: r(7) < .6 ? COAT[r(8) * 12 | 0] : 0, beard: !fem && !kid && r(9) < .45 ? (r(10) < .5 ? 1 : 2) : 0, leg: [C('#35405e'), C('#3c3a46'), C('#5a4438')][r(11) * 3 | 0], kid, long: fem && r(12) < .85, glass: r(13) < .2 };
}
// Праздничные шапки: рисуются поверх обычных, x середина головы, y её верх
const HATS = {
  party: (s, x, y, c, d, g) => { for (let i = 0; i < 8; i++) { const w = 7 - i * .85; s.r(x - 3 + i * .45, y - 4 - i, Math.max(1, w), 1, i % 3 ? c : g); } s.r(x, y - 13, 2, 2, P.white); },
  crown: (s, x, y, c, d, g) => { s.r(x - 4, y - 5, 9, 3, g); for (const i of [-4, 0, 4]) s.r(x + i, y - 8, 1, 3, g); for (const i of [-3, 1]) s.p(x + i, y - 4, C('#d9443d')); },
  horn: (s, x, y) => { const h = C('#e3c27a'); s.r(x - 4, y - 5, 9, 2, C('#c9a050')); s.line(x - 3, y - 6, x - 6, y - 10, h); s.line(x - 6, y - 10, x - 5, y - 12, h); s.line(x + 3, y - 6, x + 6, y - 10, h); s.line(x + 6, y - 10, x + 5, y - 12, h); },
  santa: (s, x, y, c, d, g, r) => { s.r(x - 4, y - 4, 9, 2, P.white); s.r(x - 3, y - 7, 7, 3, r); s.r(x - 4, y - 9, 5, 2, r); s.r(x - 5, y - 8, 2, 3, mul(r, .8)); s.r(x - 6, y - 6, 3, 3, P.white); },
  yo: (s, x, y, c, d, g) => { s.r(x - 4, y - 7, 9, 3, P.white); s.r(x - 3, y - 4, 7, 1, C('#1d2440')); s.r(x, y - 3, 6, 1, C('#1d2440')); s.r(x + 1, y - 5, 2, 2, g); },
  witch: (s, x, y, c, d, g, r, o) => { s.r(x - 4, y - 5, 9, 3, c); s.r(x - 4, y - 2, 2, 6, c); s.r(x + 4, y - 2, 1, 5, d); for (const [i, j] of [[-2, -4], [1, -4], [3, -3]]) s.p(x + i, y + j, g); s.r(x - 1, y + 2, 2, 1, C('#e0705a')); },
  bunny: (s, x, y) => { s.r(x - 3, y - 4, 7, 2, P.white); for (const i of [-2, 2]) { s.r(x + i - 1, y - 12, 3, 8, P.white); s.r(x + i, y - 11, 1, 6, C('#e39a98')); } },
  wreath: (s, x, y) => { s.r(x - 4, y - 4, 9, 2, C('#4e8f4e')); [C('#fff6d0'), C('#ffcf5a'), C('#e3659a'), C('#7fb0ff'), C('#fff6d0')].forEach((q, i) => s.r(x - 4 + i * 2, y - 5 + i % 2, 1, 2, q)); },
  heart: (s, x, y, c, d, g, r) => { s.r(x - 4, y - 4, 9, 1, r); for (const i of [-4, 3]) { s.r(x + i, y - 7, 1, 3, C('#8d96a8')); s.r(x + i - 1, y - 10, 1, 2, r); s.r(x + i + 1, y - 10, 1, 2, r); s.r(x + i - 1, y - 9, 3, 1, r); s.p(x + i, y - 8, r); } },
  night: (s, x, y, c) => { const b = C('#5f86c8'); s.r(x - 4, y - 4, 9, 2, P.white); s.r(x - 3, y - 7, 7, 3, b); s.r(x - 5, y - 8, 5, 2, b); s.r(x - 6, y - 7, 2, 7, mul(b, .85)); s.r(x - 7, y, 3, 3, C('#ffcf5a')); },
  bw: (s, x, y) => { const b = C('#2f62b8'); s.r(x - 3, y - 7, 7, 2, P.white); s.r(x - 3, y - 5, 7, 1, b); s.r(x - 4, y - 4, 9, 2, b); s.r(x - 1, y - 10, 3, 3, b); },
  lucia: (s, x, y, c, d, g) => { s.r(x - 4, y - 4, 9, 2, C('#4e8f4e')); for (const i of [-3, 0, 3]) { s.r(x + i, y - 8, 1, 4, P.white); s.p(x + i, y - 9, g); } },
  pom: (s, x, y, c, d) => { s.r(x - 4, y - 4, 9, 2, P.white); s.r(x - 3, y - 7, 7, 3, c); s.r(x + 2, y - 7, 2, 3, d); s.r(x - 1, y - 10, 3, 3, P.white); },
  top: (s, x, y) => { const b = C('#3a3f5c'); s.r(x - 2, y - 11, 6, 8, b); s.r(x - 4, y - 3, 10, 1, mul(b, .75)); s.r(x - 2, y - 5, 6, 1, C('#d9443d')); },
};
export function person(a, sea, cos = '') {                            // лист: 4 кадра 14×22 [шаг1, шаг2, стоит, машет]
  const key = 'p' + a + (sea === 'summer') + cos; if (cache[key]) return cache[key]; const o = look(a), W = 14, H = 31, s = new Spr(W * 4, H, 0, 0), hot = sea === 'summer' && a >= 0 && o.hat !== 'cap' && o.hat !== 'none';
  for (let f = 0; f < 4; f++) { const x = f * W + 7, k = o.kid ? 3 : 0, g = H - 2, bt = g - 5 + (k ? 1 : 0), bh = o.kid ? 6 : 8, hy = bt - bh - 4; const lw = (d, up) => { s.r(x + d, bt, 2, g - bt - up, o.leg); s.r(x + d, g - 1 - up, 3, 1, INK); }; if (f < 2) { lw(-3, f ? 1 : 0); lw(1, f ? 0 : 1); } else { lw(-3, 0); lw(1, 0); }
    s.r(x - 4, bt - bh, 8, bh + 1, o.coat); s.r(x + 2, bt - bh, 2, bh + 1, mul(o.coat, .75)); s.r(x - 4, bt, 8, 1, mul(o.coat, .65)); if (f === 3) { s.r(x + 4, bt - bh - 4, 2, 5, mul(o.coat, .85)); s.p(x + 4, bt - bh - 5, o.skin); s.r(x - 5, bt - bh + 1, 1, 5, mul(o.coat, .8)); } else { s.r(x - 5, bt - bh + 1, 1, 5 - (f ? 1 : 0), mul(o.coat, .85)); s.r(x + 4, bt - bh + 1, 1, 4 + (f === 1 ? 1 : 0), mul(o.coat, .6)); }
    if (o.long) { s.r(x - 4, hy - 1, 2, 7, o.hair); s.r(x + 3, hy, 1, 6, mul(o.hair, .8)); } s.r(x - 3, hy - 2, 7, 6, o.skin); s.r(x - 3, hy - 3, 7, 2, o.hair); s.p(x - 3, hy, o.hair); s.p(x + 1, hy + 1, INK); s.p(x + 3, hy + 1, INK); s.p(x + 3, hy + 2, mul(o.skin, .86)); if (o.nose) s.p(x + 4, hy + 2, C('#e0705a')); if (o.beard === 2) { s.r(x - 1, hy + 3, 5, 3, o.hair); s.p(x - 2, hy + 2, o.hair); } else if (o.beard === 1) s.r(x, hy + 3, 4, 1, o.hair); if (o.scarf && !hot) { s.r(x - 3, hy + 4, 7, 2, o.scarf); s.r(x - 3, hy + 6, 2, 3, mul(o.scarf, .85)); } if (o.bag) { s.r(x - 5, bt - 4, 4, 4, C('#a8693f')); s.line(x - 4, bt - 5, x + 2, bt - bh, C('#a8693f')); }
    const c = o.hc, d = mul(c, .75), hat = cos || (hot ? 'none' : o.hat), GD = C('#ffcf5a'), RD = C('#d9443d'); if (cos && HATS[cos]) HATS[cos](s, x, hy, c, d, GD, RD, o); else if (hat === 'pom') { s.r(x - 4, hy - 4, 9, 2, P.white); s.r(x - 3, hy - 7, 7, 3, c); s.r(x + 2, hy - 7, 2, 3, d); s.r(x - 1, hy - 9, 3, 2, P.white); } else if (hat === 'ush') { s.r(x - 4, hy - 6, 9, 4, c); s.r(x - 4, hy - 4, 9, 2, mul(c, 1.35)); s.r(x - 4, hy - 2, 2, 5, mul(c, 1.35)); s.r(x + 4, hy - 2, 1, 4, d); } else if (hat === 'bean') { s.r(x - 3, hy - 6, 7, 4, c); s.r(x - 4, hy - 3, 9, 1, d); } else if (hat === 'cap' || hat === 'post') { s.r(x - 3, hy - 6, 7, 3, c); s.r(x, hy - 3, 6, 1, d); if (hat === 'post') s.r(x + 1, hy - 5, 2, 1, C('#ffcf5a')); } else if (hat === 'helm') { s.r(x - 3, hy - 6, 7, 3, c); s.r(x - 4, hy - 3, 10, 1, d); s.r(x + 2, hy - 5, 2, 2, C('#fff2c0')); } else if (hat === 'top') { s.r(x - 2, hy - 9, 6, 6, c); s.r(x - 4, hy - 3, 10, 1, d); s.r(x - 2, hy - 5, 6, 1, P.white); } else if (hat === 'hood') { s.r(x - 4, hy - 5, 9, 3, o.coat); s.r(x - 4, hy - 2, 2, 6, o.coat); s.r(x - 2, hy - 3, 6, 1, P.white); } else if (hat === 'ears') { s.r(x - 4, hy - 4, 9, 1, c); s.r(x - 4, hy - 3, 2, 5, c); s.r(x + 4, hy - 1, 1, 3, d); } }
  return cache[key] = { ...s.outline(.5).done(), fw: W, fh: H };
}
// Портрет 32×32 для табличек
export function portrait(a) {
  const key = 'f' + a; if (cache[key]) return cache[key]; const o = look(a), s = new Spr(32, 32, 0, 0), k = o.kid ? 1 : 0, bgs = ['#9cc4e4', '#f2c6a0', '#b9d8b0', '#d8c0e6', '#f0dc98'], bg = C(bgs[Math.abs(a) % 5]); s.r(0, 0, 32, 32, bg); for (let i = 0; i < 16; i++) s.p(H2(i, a, 1) * 32, H2(i, a, 2) * 30, mul(bg, 1.12)); const y = 15 + k;
  s.ell(16, 34, 13 - k * 2, 10, (q, r) => q > .45 ? mul(o.coat, .78) : o.coat); s.r(15, 27, 1, 5, mul(o.coat, .65)); s.r(13, 22, 6, 4, mul(o.skin, .84)); if (o.long) { s.r(7, y - 4, 4, 15, o.hair); s.r(21, y - 4, 4, 15, mul(o.hair, .8)); }
  s.ell(16, y, 8, 8.5, (q, r) => q > .55 ? mul(o.skin, .86) : o.skin); for (let x = -8; x < 8; x++) for (let j = -9; j < -3 + Math.abs(x) / 3; j++) if (x * x / 64 + j * j / 76 <= 1.05) s.p(16 + x, y + j, x > 4 ? mul(o.hair, .8) : o.hair);
  s.r(12, y, 2, 3, INK); s.r(18, y, 2, 3, INK); s.p(12, y, P.white); s.p(18, y, P.white); s.r(11, y - 2, 3, 1, mul(o.hair, .7)); s.r(18, y - 2, 3, 1, mul(o.hair, .7)); s.r(15, y + 2, 2, 2, o.nose ? C('#e0705a') : mul(o.skin, .82)); s.r(9, y + 3, 2, 1, C('#ee9a8a')); s.r(21, y + 3, 2, 1, C('#ee9a8a')); s.r(14, y + 5, 4, 1, C('#a8443f')); s.p(13, y + 4, C('#a8443f')); s.p(18, y + 4, C('#a8443f')); if (o.freck) for (const [i, j] of [[10, 2], [12, 4], [20, 2], [22, 4]]) s.p(i, y + j, mul(o.skin, .7));
  if (o.beard === 2) { for (let j = 2; j < 13; j++) { const w = 8.5 - Math.max(0, j - 5) * .85; for (let x = -w; x < w; x++) if (!(j < 5 && Math.abs(x) < 4.5) && !(j === 5 && Math.abs(x) < 2)) s.p(16 + x, y + j, x > 3 ? mul(o.hair, .85) : o.hair); } s.r(12, y + 4, 8, 1, o.hair); } else if (o.beard === 1) { s.r(12, y + 4, 8, 1, o.hair); s.r(11, y + 5, 2, 1, o.hair); s.r(19, y + 5, 2, 1, o.hair); } if (o.glass) { for (const x of [10, 17]) { s.r(x, y - 1, 5, 1, INK); s.r(x, y + 3, 5, 1, INK); s.r(x, y - 1, 1, 5, INK); s.r(x + 4, y - 1, 1, 5, INK); } s.r(15, y, 2, 1, INK); } if (o.scarf) { s.r(9, 24, 14, 4, o.scarf); s.r(9, 27, 14, 1, mul(o.scarf, .75)); s.r(11, 27, 4, 5, mul(o.scarf, .88)); } if (o.bag) s.line(6, 26, 20, 32, C('#a8693f'));
  const c = o.hc, d = mul(c, .78), T = y - 8, dome = (h, col) => { for (let j = 0; j < h; j++) { const w = 9 * Math.sqrt(1 - (j / h) ** 2); for (let x = -w; x < w; x++) s.p(16 + x, T + 2 - j, x > 3 ? mul(col, .8) : col); } }; if (o.hat === 'pom') { dome(8, c); s.r(7, T + 1, 18, 3, P.white); s.r(7, T + 3, 18, 1, SN[3]); s.ell(16, T - 6, 3, 2.6, P.white); } else if (o.hat === 'ush') { dome(8, c); s.r(7, T, 18, 4, mul(c, 1.4)); s.r(5, T + 2, 4, 11, mul(c, 1.4)); s.r(23, T + 2, 4, 11, mul(c, 1.15)); } else if (o.hat === 'bean') { dome(8, c); s.r(7, T + 1, 18, 2, d); } else if (o.hat === 'cap' || o.hat === 'post') { dome(7, c); s.r(8, T + 2, 17, 2, d); s.r(12, T + 3, 14, 2, mul(d, .8)); if (o.hat === 'post') { s.r(14, T - 2, 5, 3, C('#ffcf5a')); } } else if (o.hat === 'helm') { dome(8, c); s.r(6, T + 2, 20, 2, d); s.r(13, T - 3, 6, 5, C('#fff2c0')); s.r(14, T - 2, 4, 3, P.white); } else if (o.hat === 'top') { s.r(10, T - 7, 12, 9, c); s.r(19, T - 7, 3, 9, d); s.r(6, T + 2, 20, 2, d); s.r(10, T, 12, 2, P.white); } else if (o.hat === 'hood') { for (let an = 2.7; an < 6.75; an += .02) for (let q = 8.5; q < 11.5; q += .4) s.p(16 + Math.cos(an) * q, y + Math.sin(an) * q, q > 10.4 ? o.coat : P.white); } else if (o.hat === 'ears') { for (let an = 3.3; an < 6.1; an += .03) for (let q = 8.6; q < 10; q += .5) s.p(16 + Math.cos(an) * q, y + Math.sin(an) * q, c); s.ell(7, y + 1, 2.5, 3.5, c); s.ell(25, y + 1, 2.5, 3.5, d); }
  return cache[key] = s.done();
}
const ASCII = (rows, map, x0 = 0) => { const s = new Spr(rows[0].length, rows.length, rows[0].length >> 1, rows.length - 1); rows.forEach((r, y) => [...r].forEach((c, x) => map[c] && s.p(x, y, map[c]))); return s.outline(.55).done(); };
const DM = { b: C('#a8744a'), d: C('#8a5a38'), w: C('#f0e6d6'), a: C('#e3cfa4'), k: INK, r: C('#c9434a'), y: C('#ffcf5a'), n: C('#3a2a30') };
export const deer = f => cache['d' + f] || (cache['d' + f] = ASCII(['.a..a..a..............', '.aa.a.aa..............', '..aaaaa...............', '....ba................', '..bbbbb...............', '.bbkbbbb..............', 'nbbbbbb.b.............', '.bb.rrrr..............', '....rybbbbbbbbbbw.....', '....bbbbbbbbbbbbbw....', '....wbbbbbbbbbbbb.....', '....wwbbbbbbbbddd.....', '.....bbwwwwwbbdd......'].concat(f ? ['.....bb......dd.......', '....bb.......dd.......', '....bb........dd......', '....nn........nn......'] : ['.....bd......bd.......', '.....bd......bd.......', '.....bd......bd.......', '.....nn......nn.......']), DM));
// Олень Кузьма: главный олень города, в шарфе и с бубенчиком. Кадры: 0 стоит, 1 и 2 шаг, 3 жмурится
export const kuzma = f => cache['k' + f] || (cache['k' + f] = (() => {
  const s = new Spr(38, 42, 20, 40), b = C('#a8744a'), d = C('#86583a'), l = C('#c99868'), w = C('#f4ecdf'), a = C('#e8d3a6'), a2 = C('#c4a878'), n = C('#3a2a30');
  const leg = (x, dx, c) => { for (let i = 0; i < 11; i++) s.r(Math.round(x + dx * i / 10), 29 + i, 2, 1, i > 8 ? n : i > 5 ? mix(c, w, .25) : c); }, st = f === 1 ? [2, -2, -2, 2] : f === 2 ? [-2, 2, 2, -2] : [0, 0, 0, 0]; leg(17, st[1], d); leg(28, st[3], d);
  s.ell(22, 25, 10, 5.5, (x, y) => y < -.45 ? l : y > .5 ? w : x > .6 ? d : b); leg(14, st[0], b); leg(25, st[2], b); s.r(31, 21, 3, 3, w); s.r(31, 20, 2, 1, d);
  for (let i = 0; i < 11; i++) s.r(9 + i * .5, 15 + i, 6, 1, i > 6 ? w : b); s.r(13, 22, 3, 5, w);
  s.line(11, 11, 15, 3, a); s.line(12, 11, 16, 3, a2); s.line(12, 8, 8, 5, a); s.line(14, 5, 11, 0, a); s.line(15, 3, 17, 0, a); s.line(14, 12, 20, 5, a2); s.line(17, 8, 22, 8, a2); s.line(20, 5, 21, 1, a2);
  s.ell(10, 14, 5, 4, (x, y) => y < -.4 ? l : b); s.r(3, 14, 5, 4, l); s.r(2, 14, 2, 3, n); s.r(4, 17, 4, 1, w); if (f === 3) { s.r(8, 13, 3, 1, n); s.r(5, 18, 3, 1, n); } else { s.r(8, 12, 2, 2, n); s.p(8, 12, w); } s.r(14, 11, 4, 2, d); s.r(15, 12, 2, 1, C('#e39a98'));
  s.r(10, 19, 7, 3, C('#d9443d')); s.r(10, 21, 7, 1, C('#a32f2a')); s.r(16, 21, 3, 5, C('#d9443d')); s.r(11, 22, 3, 3, C('#ffcf5a')); s.p(12, 24, n); return s.outline(.5).done();
})());
export function fisher() { return cache.fisher || (cache.fisher = (() => { const s = new Spr(40, 34, 14, 30); const p = look(-1); s.r(8, 24, 10, 6, C('#a8693f')); s.r(8, 24, 10, 1, C('#c98f58')); s.r(8, 15, 10, 10, p.coat); s.r(15, 15, 3, 10, mul(p.coat, .75)); s.r(14, 23, 8, 3, p.leg); s.r(20, 24, 3, 6, p.leg); s.r(20, 29, 5, 1, INK); s.r(9, 8, 8, 7, p.skin); s.p(14, 10, INK); s.p(16, 10, INK); s.r(17, 11, 1, 1, C('#e0705a')); s.r(11, 12, 6, 5, p.hair); s.r(8, 4, 10, 4, p.hc); s.r(8, 6, 10, 2, mul(p.hc, 1.35)); s.r(8, 8, 2, 5, mul(p.hc, 1.35)); s.r(8, 15, 9, 2, p.scarf); s.r(16, 18, 5, 2, mul(p.coat, .85)); s.line(20, 18, 32, 12, C('#6b4a3a')); const r = s.outline(.5); for (let y = 13; y < 27; y++) r.p(32, y, C('#dfe9f2')); return r.done(); })()); }
export function wagon(kind, sea) {
  const key = 'w' + kind + sea; if (cache[key]) return cache[key]; const W = sea === 'winter', s = new Spr(104, 80, 78, 74), a = 70, b = 20, c = kind ? C('#3f7f6a') : C('#c9434a'), h = 21, y = 70; s.box(78, y, a, b, 4, () => INK, () => INK); const body = (u, v) => v === 5 || v === 6 ? C('#ffcf5a') : v > h - 3 ? mul(c, 1.15) : c; let L = windows(body, { u0: 6, v0: 9, w: 7, h: 6, du: 12, dv: 9, n: kind ? 5 : 1, seed: 3 + kind, on: .95, frame: P.white }); let R = windows(body, { u0: 3, v0: 10, w: 13, h: 6, du: 15, dv: 9, n: kind ? 0 : 1, on: 1, seed: 2, frame: P.white }); if (!kind) R = rect(R, 8, 4, 4, 4, { c: C('#fff2c0'), lit: C('#fffbe0') }); s.box(78, y - 3, a, b, h, L, shade(R), flat(mul(c, .7), W, 3)); if (!kind) { s.smoke.push([34, 24]); chimney(s, 34, 34, 7, W, INK, 0); s.glow.push([92, 52, 24]); } return cache[key] = s.outline().done();
}
export const sledge = () => cache.sledge || (cache.sledge = (() => { const s = new Spr(30, 26, 15, 22), g = C('#c33f3f'); s.r(6, 8, 7, 8, C('#4f8f6a')); s.r(9, 8, 1, 8, C('#ffcf5a')); s.r(14, 5, 9, 11, C('#3f6ca8')); s.r(18, 5, 1, 11, C('#ffcf5a')); s.r(14, 9, 9, 1, C('#ffcf5a')); s.r(9, 3, 6, 5, C('#e0a33c')); s.r(3, 16, 22, 2, C('#a8693f')); s.r(5, 18, 1, 3, g); s.r(21, 18, 1, 3, g); s.r(1, 21, 25, 1, g); s.r(26, 18, 1, 3, g); return s.outline(.5).done(); })());

const IC = { o: INK, y: C('#ffcf5a'), Y: C('#e59a2c'), w: P.white, r: C('#d9574a'), R: C('#a83a40'), b: C('#4d78b8'), B: C('#2b4f9e'), g: C('#5fae7a'), s: C('#f0c8a0'), n: C('#a8693f'), t: C('#9fe3ee'), p: C('#e3659a'), G: C('#8d96a8') };
const ICON = {
  coin: ['...oooo...', '..oyyyyo..', '.oywyyyYo.', 'oywyYYyyYo', 'oyyYyyyyYo', 'oyyYyyyyYo', 'oyyyYYyyYo', '.oyyyyyYo.', '..oYYYYo..', '...oooo...'],
  man: ['...oooo...', '..obbbbo..', '..owwwwo..', '..osssso..', '..osossо..'.replace('о', 'o'), '...osso...', '..orrrro..', '.orrrrRro.', '.orrrrRro.', '..oooooo..'],
  heat: ['....oo....', '...oro....', '..orro.o..', '..orYro ro'.replace(' ', 'o'), '.orYYrrro.', '.orYyYrro.', 'orYyyyYrro', 'orYywyYrro', '.orYwyYro.', '..oooooo..'],
  cozy: ['..oo..oo..', '.orro orro'.replace(' ', 'o'), 'orwrrrrrRo', 'orwrrrrrRo', 'orrrrrrrRo', '.orrrrrRo.', '..orrrRo..', '...orRo...', '....oo....', '..........'],
  hammer: ['..ooooo...', '.oGGGGGo..', 'oGGGGGGGo.', 'oooonnoGo.', '...onno.o.', '..onno....', '.onno.....', 'onno......', 'ono.......', 'oo........'],
  mail: ['..........', 'oooooooooo', 'oowwwwwwoo', 'owowwwwowo', 'owwowwowwo', 'owwwoowwwo', 'owwwwwwwwo', 'owwwrrwwwo', 'oooooooooo', '..........'],
  people: ['..oo..oo..', '.orroobbo.', '.ossoosso.', '.ossoosso.', 'orrrobbbbo', 'orrrobbbbo', 'orrrobbbbo', 'orrrobbbbo', '.oooooooo.', '..........'],
  gear: ['...oooo...', '.oooGGooo.', '.oGGGGGGo.', 'ooGGooGGoo', 'oGGo..oGGo', 'oGGo..oGGo', 'ooGGooGGoo', '.oGGGGGGo.', '.oooGGooo.', '...oooo...'],
  land: ['....oo....', '...oggo...', '..oggggo..', '...oggo...', '..oggggo..', '.oggggggo.', '..oggggo..', '.oggggggo.', '....nn....', '...onno...'],
  gift: ['..oo..oo..', '.oyyooyyo.', '..oyyyyo..', 'oooooooooo', 'orrryyrrro', 'oooooooooo', '.orryyrro.', '.orryyrro.', '.orryyrro.', '.oooooooo.'],
  home: ['....oo....', '...orro...', '..orrrro..', '.orrrrrro.', 'orrrrrrrro', 'oowwwwwwoo', '.owttwnwo.', '.owttwnwo.', '.owwwwnwo.', '.oooooooo.'],
  work: ['...oooo...', '..on..no..', 'oooooooooo', 'onnnnnnnno', 'onnnnnnnno', 'ooooyyoooo', 'onnnyynnno', 'onnnnnnnno', 'onnnnnnnno', 'oooooooooo'],
  clock: ['..oooooo..', '.owwwwwwo.', 'owwwowwwwo', 'owwwowwwwo', 'owwwowwwwo', 'owwwooowwo', 'owwwwwwwwo', 'owwwwwwwwo', '.owwwwwwo.', '..oooooo..'],
  mic: ['...oooo...', '..obbbbo..', '..obwbbo..', '..obbbbo..', '.oobbbboo.', '.o.oooo.o.', '..o....o..', '...oooo...', '....oo....', '..oooooo..'],
};
const icu = {};
export const icon = k => icu[k] || (icu[k] = (() => { const r = ICON[k], s = new Spr(10, 10, 0, 0); r.forEach((l, y) => [...l].forEach((c, x) => IC[c] && s.p(x, y, IC[c]))); return s.done().c.toDataURL(); })());

/* ---------- праздничная площадь ---------- */
const big = (w = 90, h = 110) => new Spr(w, h, w >> 1, h - 8), LT = ['#ffd474', '#ff7a6a', '#7fd0ff', '#9ff0a8', '#ffb0e0'].map(C);
const bulb = (s, x, y, i, r = 1) => { const c = LT[i % 5]; s.r(x, y, r, r, c); for (let a = 0; a < r; a++) for (let b = 0; b < r; b++) s.lit(x + a, y + b, c); };
const pages = (s, x, y, w, h, t) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const l = i < w / 2, k = l ? i / (w / 2) : (w - i) / (w / 2), yy = y - j - Math.sin(k * 1.6) * 4; s.p(x + i, yy, i === (w >> 1) ? C('#b9a37a') : j === 0 || j === h - 1 ? C('#8c3340') : (j % 4 === 2 && i % (w / 2) > 3 && i % (w / 2) < w / 2 - 4 && H2(i >> 1, j, 3) > .2) ? C('#7a6a5a') : l ? C('#f6eed6') : C('#fffaf0')); } if (t) { const q = textW(t); plate(s, x + (w >> 1) - (q >> 1) - 2, y - h - 14, t, 0, C('#8c3340'), C('#ffe3a0')); } };
const DEC = {
  tree(s, x, y, W) { const g = C('#2a6a52'), n = 7; s.r(x - 3, y - 8, 6, 9, C('#6b4a3a')); for (let t = 0; t < n; t++) { const y1 = y - 6 - t * 11, th = 19, r = 24 - t * 3; for (let j = 0; j < th; j++) { const w = r * (1 - j / th); for (let i = -w; i < w; i++) { if (j < H2(i + 30 | 0, t, 7) * 2.5) continue; const q = i / Math.max(w, 1); s.p(x + i, y1 - j, W && j > th * .6 - q * 4 && H2(i | 0, t, 9) > .4 ? SN[q > .3 ? 2 : 0] : q < -.25 ? mul(g, 1.25) : q > .4 ? mul(g, .72) : g); } } } for (let i = 0; i < 46; i++) { const k = H2(i, 1, 5), yy = y - 10 - k * 74, r = (1 - k) * 20 + 2; bulb(s, x + (H2(i, 2, 5) * 2 - 1) * r, yy, i, 2); } for (const [i, j] of [[0, -4], [0, -3], [-1, -2], [0, -2], [1, -2], [-3, -1], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, -1], [-1, 0], [0, 0], [1, 0], [-2, 1], [2, 1]]) { s.p(x + i, y - 88 + j, C('#ffe27a')); s.lit(x + i, y - 88 + j, C('#fff2c0')); } s.glow.push([x, y - 30, 34], [x, y - 84, 16]); for (const [i, c] of [[-20, '#d9443d'], [14, '#4d78b8'], [24, '#4e8f4e']]) { s.r(x + i, y - 5, 9, 8, C(c)); s.r(x + i + 4, y - 5, 1, 8, C('#ffcf5a')); s.r(x + i, y - 2, 9, 1, C('#ffcf5a')); } },
  star(s, x, y) { s.r(x - 1, y - 44, 3, 45, C('#a8693f')); for (let j = -17; j <= 17; j++) for (let i = -17; i <= 17; i++) { const a = Math.atan2(j, i) + Math.PI / 2, r = Math.hypot(i, j), R = 9 + 8 * Math.abs(Math.cos(a * 2.5)) ** 1.6; if (r < R) { const c = r < 5 ? C('#d9443d') : r > R - 2 ? C('#e59a2c') : C('#ffd75e'); s.p(x + i, y - 56 + j, c); s.lit(x + i, y - 56 + j, r < 5 ? C('#ff8a6a') : C('#fff0b0')); } } for (let i = -4; i < 5; i++) { s.line(x + i * 3, y - 40, x + i * 3, y - 32 - i % 2 * 3, LT[(i + 5) % 5]); } s.glow.push([x, y - 56, 34]); },
  cake(s, x, y) { s.cyl(x, y, 24, 5, () => P.white, C('#e7edf4')); s.cyl(x, y - 6, 17, 30, (q, v) => mul(v % 9 === 0 ? C('#9c6236') : C('#b97a48'), q < -.2 ? 1.08 : q < .4 ? .95 : .78), C('#c98f58')); s.ell(x, y - 37, 12, 6, P.white); s.ell(x, y - 37, 8, 4, C('#d9304a')); s.ell(x - 2, y - 38, 3, 1.5, C('#ff7a8a')); s.glow.push([x, y - 20, 22]); },
  ribbons(s, x, y) { s.r(x - 1, y - 66, 3, 67, C('#a8693f')); ['#d9443d', '#2f62b8', '#3f9a5a', '#ffcf5a'].forEach((c, k) => { for (const d of [-1, 1]) for (let i = 0; i < 30; i++) { const X = x + 1 + d * i, Y = y - 62 + k * 4 + i * .9 + Math.sin(i / 4 + k) * 2; s.r(X, Y, 1, 3, C(c)); } }); s.ell(x + .5, y - 68, 5, 5, C('#ffcf5a')); s.ell(x + .5, y - 68, 3, 3, C('#d9443d')); },
  hill(s, x, y, W) { for (let i = -38; i < 38; i++) { const h = i < -14 ? 34 * (1 - (-14 - i) / 30) : 34 * Math.max(0, 1 - (i + 14) / 52) ** 1.15; for (let j = 0; j < h; j++) s.p(x + i, y - j - Math.abs(i) * .1, i < -14 ? (j % 6 === 0 ? C('#8a5a3a') : C('#a8693f')) : j > h - 3 ? C('#bfe0f2') : SN[i % 7 === 0 ? 3 : 2]); } s.r(x - 24, y - 52, 2, 20, C('#8a5a3a')); s.r(x - 22, y - 52, 9, 6, C('#d9443d')); s.r(x + 2, y - 27, 12, 2, C('#d9443d')); s.r(x + 1, y - 24, 14, 1, INK); s.r(x + 5, y - 33, 5, 6, C('#4d78b8')); s.ell(x + 7.5, y - 36, 2.5, 2.5, SKIN[0]); s.r(x + 5, y - 40, 6, 2, C('#ffcf5a')); },
  heart(s, x, y, W) { for (let j = -22; j < 22; j++) for (let i = -24; i < 24; i++) { const a = i / 19, b = -j / 19, q = (a * a + b * b - 1) ** 3 - a * a * b * b * b; if (q < 0) { const c = a < -.3 && b > .1 ? C('#ff9aa8') : a > .5 ? C('#b8323c') : C('#e0505c'); s.p(x + i, y - 26 + j, c); if (q > -.12) s.lit(x + i, y - 26 + j, C('#ff9aa8')); } } s.r(x - 8, y - 5, 16, 6, W ? SN[1] : C('#a8adb8')); s.glow.push([x, y - 26, 30, 'r']); },
  kantele(s, x, y) { for (let j = 0; j < 46; j++) { const w = 7 + j * .42; for (let i = -w; i < w; i++) s.p(x + i + (j - 23) * .15, y - 6 - j, i < -w + 2 || i > w - 2 ? C('#7c4a2c') : mul(C('#c98f58'), 1 - Math.abs(i) / 60)); } for (let k = 0; k < 8; k++) s.line(x - 5 + k * 1.3, y - 12, x - 12 + k * 3.8, y - 48, C('#f4f0d8')); s.ell(x, y - 26, 4, 3, C('#5a3820')); s.r(x - 11, y - 4, 22, 5, C('#8a5a3a')); for (const [i, j] of [[24, 46], [31, 34], [-27, 40]]) { s.ell(x + i, y - j, 3, 2.4, INK); s.r(x + i + 2, y - j - 11, 1, 11, INK); s.r(x + i + 2, y - j - 11, 5, 2, INK); } s.glow.push([x, y - 26, 24]); },
  book(s, x, y) { pages(s, x - 28, y - 6, 56, 34, 'АБВ'); s.r(x - 20, y - 6, 4, 7, C('#8a5a3a')); s.r(x + 16, y - 6, 4, 7, C('#8a5a3a')); s.line(x + 20, y - 34, x + 34, y - 56, P.white); s.line(x + 21, y - 34, x + 36, y - 54, C('#9fb0c4')); s.glow.push([x, y - 20, 24]); },
  twigs(s, x, y) { s.cyl(x, y, 9, 16, (q, v) => mul(v % 5 === 0 ? C('#3f6ca8') : C('#5f8fd0'), q < 0 ? 1.1 : .8), C('#2b4a78')); for (let k = 0; k < 9; k++) { const a = -2.3 + k * .19, X = x + Math.cos(a) * 46, Y = y - 16 + Math.sin(a) * 46; s.line(x + (k - 4), y - 16, X, Y, C('#8a5a3a')); for (let i = 1; i < 6; i++) { const t = .4 + i * .11, c = [P.white, C('#ffcf5a'), C('#e3659a'), C('#7fd0a0'), C('#7fb0ff')][(i + k) % 5]; s.r(x + (X - x) * t - 1, y - 16 + (Y - y + 16) * t - 1, 3, 3, c); } } },
  eggs(s, x, y) { const egg = (X, Y, r, c1, c2, c3) => { for (let j = -r * 1.35; j < r * 1.15; j++) for (let i = -r; i < r; i++) { const yy = j < 0 ? j / 1.35 : j / 1.15; if (i * i + yy * yy > r * r) continue; const z = Math.floor((j + r * 1.4 + Math.sin(i / 2.5) * 1.5) / (r / 2.3)) % 3; s.p(X + i, Y - r * 1.1 + j, mul([c1, c2, c3][z], i < -r * .3 ? 1.12 : i > r * .45 ? .78 : 1)); } }; egg(x, y, 20, C('#e3659a'), C('#ffcf5a'), C('#7fd0e0')); egg(x - 27, y + 2, 9, C('#7fb86a'), P.white, C('#ffcf5a')); egg(x + 26, y + 1, 10, C('#5f8fd0'), C('#fff0c0'), C('#e8734a')); for (const [i, j] of [[-15, 3], [13, 4], [37, 2]]) { s.ell(x + i, y + j - 4, 4, 3.5, C('#ffdf5a')); s.ell(x + i + 2, y + j - 8, 2.6, 2.4, C('#ffe98a')); s.p(x + i + 3, y + j - 9, INK); s.r(x + i + 5, y + j - 8, 2, 1, C('#e8734a')); } },
  balloons(s, x, y) { for (let k = 0; k < 26; k++) { const a = Math.PI + k / 25 * Math.PI, X = x + Math.cos(a) * 34, Y = y - 24 + Math.sin(a) * 46; s.ell(X, Y, 5.5, 6.5, (q, r) => mul(LT[k % 5], q < -.2 && r < -.2 ? 1.25 : q > .4 ? .78 : 1)); } for (const d of [-34, 34]) for (let j = 0; j < 4; j++) s.ell(x + d, y - 20 + j * 7, 5.5, 5.5, (q, r) => mul(LT[(j + (d > 0 ? 2 : 0)) % 5], q > .4 ? .78 : 1)); for (let i = 0; i < 26; i++) s.r(x - 26 + H2(i, 1) * 52, y - 4 + H2(i, 2) * 6, 2, 1, LT[i % 5]); },
  bell(s, x, y) { for (const d of [-22, 22]) s.r(x + d - 1, y - 52, 3, 53, C('#8a5a3a')); s.r(x - 26, y - 55, 52, 4, C('#a8693f')); for (let j = 0; j < 26; j++) { const w = j < 5 ? 3 + j * 1.3 : j < 18 ? 9.5 + (j - 5) * .2 : 12 + (j - 18) * .75; for (let i = -w; i < w; i++) s.p(x + i, y - 48 + j, mul(C('#f0b83c'), i < -w * .3 ? 1.15 : i > w * .4 ? .75 : 1)); } s.ell(x, y - 20, 3, 3, C('#8a5a1c')); for (let k = 0; k < 12; k++) s.r(x - 24 + k * 4, y - 51 + Math.sin(k / 1.8) * 3, 2, 4, LT[k % 5]); },
  fire(s, x, y, W, f) { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; s.ell(x + Math.cos(a) * 20, y - 2 + Math.sin(a) * 8, 4, 3, mul(P.grey, .8 + H2(i, 2) * .4)); } for (const [a, b] of [[-15, 12], [-9, 15], [14, -11], [8, -15], [0, 2]]) { s.line(x + a, y - 2, x + b * .3, y - 34, C('#6b4428')); s.line(x + a + 1, y - 2, x + b * .3 + 1, y - 34, C('#8a5a38')); } for (let j = 0; j < 62; j++) { const k = j / 62, w = 15 * Math.sin(Math.min(1, k * 2.4 + .3) * 1.57) * (1 - k) ** .7; for (let i = -w; i < w; i++) { const sh = Math.sin(j / 6 + f * 2.1) * 3 * k * 2, q = Math.abs(i) / Math.max(w, 1); if (H2(i | 0, j >> 1, f) < k * .55) continue; const c = q < .35 - k * .2 ? C('#fff2b0') : q < .7 - k * .25 ? C('#ffb83c') : C('#f06a2a'); s.p(x + i + sh, y - 6 - j, c); s.lit(x + i + sh, y - 6 - j, c); } } s.glow.push([x, y - 20, 60, 'o'], [x, y - 24, 36]); },
  bed(s, x, y) { s.box(x + 8, y, 44, 26, 9, () => C('#a8693f'), () => C('#7c4a2c'), (p, q) => q > 34 ? P.white : (Math.floor(p / 5) + Math.floor(q / 5)) % 2 ? C('#7fb0e0') : C('#5f86c8')); s.r(x - 37, y - 42, 4, 24, C('#8a5a3a')); s.ell(x - 20, y - 29, 8, 5, P.white); s.ell(x - 19, y - 32, 4, 4, SKIN[0]); s.r(x - 24, y - 38, 8, 3, C('#d9443d')); s.r(x - 27, y - 37, 3, 6, C('#d9443d')); for (const [i, j, k] of [[-8, 44, 1], [0, 54, 1.4], [10, 66, 1.9]]) { const w = Math.round(5 * k); s.r(x + i, y - j, w, 2, P.white); s.r(x + i, y - j + w, w, 2, P.white); s.line(x + i + w - 1, y - j + 1, x + i, y - j + w, P.white); } },
  lanterns(s, x, y) { for (const d of [-36, 36]) s.r(x + d, y - 56, 2, 57, C('#6b4a3a')); for (let k = 0; k <= 60; k++) { const t = k / 60, X = x - 35 + t * 71, Y = y - 55 + Math.sin(t * 3.14) * 16; s.p(X, Y, INK); if (k % 12 === 6) { const c = [C('#ff8a4a'), C('#ffcf5a'), C('#e3659a'), C('#7fd0a0'), C('#ffb347')][k / 12 | 0]; for (let j = -6; j < 7; j++) for (let i = -5; i < 6; i++) if (i * i / 27 + j * j / 42 < 1) { s.p(X + i, Y + 9 + j, j % 4 === 0 ? mul(c, .82) : c); s.lit(X + i, Y + 9 + j, c); } s.glow.push([X, Y + 9, 20]); } } },
  goat(s, x, y) { const c = C('#e0bf6a'), d = C('#c49a44'), r = C('#d9443d'); for (const i of [-15, -9, 9, 15]) s.r(x + i, y - 20, 4, 21, i % 2 ? c : d); for (let j = 0; j < 18; j++) for (let i = -18; i < 20; i++) s.p(x + i, y - 20 - j, (i + j) % 5 === 0 ? d : j < 3 ? d : c); s.r(x - 8, y - 38, 3, 18, r); s.r(x + 8, y - 38, 3, 18, r); for (let j = 0; j < 16; j++) s.r(x - 20 - j * .3, y - 36 - j, 9, 1, j % 5 ? c : d); s.r(x - 33, y - 54, 15, 8, c); s.r(x - 35, y - 51, 4, 5, d); s.p(x - 27, y - 51, INK); s.r(x - 30, y - 46, 3, 7, d); for (const o of [0, 5]) for (let k = 0; k < 26; k++) { const a = -2.6 + k / 25 * 3.1; s.r(x - 14 + o + Math.cos(a) * 11, y - 56 + Math.sin(a) * 13, 3, 3, k % 5 === 0 ? r : o ? c : d); } s.r(x - 24, y - 42, 9, 3, r); s.r(x + 20, y - 40, 5, 4, c); s.glow.push([x, y - 20, 22, 'o']); },
  wreath(s, x, y) { s.r(x - 2, y - 30, 4, 31, C('#a8693f')); s.r(x - 12, y - 2, 24, 3, C('#8a5a3a')); const G = [C('#2f7a4a'), C('#3f9a5a'), C('#25623c')], ring = f => { for (let k = 0; k < 150; k++) { const a = k / 150 * 6.283; if (Math.sin(a) > 0 !== f) continue; const X = x + Math.cos(a) * 25, Y = y - 34 + Math.sin(a) * 9; for (let j = -4; j < 4; j++) s.p(X, Y + j, G[(k * 7 + j * 3 & 7) % 3]); if (k % 15 === 7) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s.p(X + i, Y + j, C('#d9443d')); } }, fire = (X, Y) => { s.r(X - 2, Y - 18, 4, 16, C('#fbf6e6')); s.r(X + 1, Y - 18, 1, 16, C('#d8cfb8')); for (let j = 0; j < 8; j++) { const w = 2.6 * Math.sin((j + 2) / 10 * 3.14); for (let i = -w; i < w; i++) { const q = Math.abs(i) < 1 ? C('#fff6c8') : C('#ffb83c'); s.p(X + i, Y - 20 - j, q); s.lit(X + i, Y - 20 - j, q); } } s.glow.push([X, Y - 23, 18]); }; ring(false); for (const a of [4.1, 5.3]) fire(Math.round(x + Math.cos(a) * 24), Math.round(y - 35 + Math.sin(a) * 9)); ring(true); for (const a of [.1, 1.05, 2.1, 3.04]) fire(Math.round(x + Math.cos(a) * 24), Math.round(y - 35 + Math.sin(a) * 9)); for (const d of [-20, 20]) s.line(x + d, y - 30, x + d + Math.sign(d) * 3, y - 14, C('#d9443d')); },
  candles(s, x, y) { s.r(x - 24, y - 6, 48, 7, C('#a8693f')); s.r(x - 24, y - 6, 48, 2, C('#c98f58')); for (const [d, c] of [[-12, C('#f4f8ff')], [12, C('#2f62b8')]]) { s.cyl(x + d, y - 6, 6, 40, (q, v) => mul(c, q < -.2 ? 1.05 : q < .4 ? .92 : .76), mul(c, .9)); s.r(x + d, y - 52, 1, 4, INK); for (let j = 0; j < 14; j++) { const w = 4 * Math.sin((j + 2) / 16 * 3.14) * (1 - j / 20); for (let i = -w; i < w; i++) { const q = Math.abs(i) < w * .5 ? C('#fff6c8') : C('#ffb83c'); s.p(x + d + i, y - 50 - j, q); s.lit(x + d + i, y - 50 - j, q); } } s.glow.push([x + d, y - 54, 34]); } },
};
export function decor(k, sea, f = 0) { const key = 'D' + k + sea + f; if (cache[key]) return cache[key]; const s = big(); s.ell(45, 102, 30, 7, C('#1b2f5e30')); DEC[k](s, 45, 101, sea === 'winter', f); return cache[key] = s.outline(.55).done(); }
// Праздничная лавка с угощением
export function stall(sea) { const key = 'stall' + sea; if (cache[key]) return cache[key]; const s = new Spr(70, 64, 34, 58), W = sea === 'winter', wd = M.plank(C('#b9824f'), 3); s.box(34, 56, 24, 18, 13, wd, shade(wd), (p, q) => C('#d9a66c')); for (const [x, y] of [[11, 45], [33, 56], [51, 47]]) s.r(x, y - 32, 2, 32, C('#7c4a2c')); for (let i = 0; i < 7; i++) s.ell(18 + i * 2.6, 35 + i * 1.3, 2.4, 2, [C('#e0a45a'), C('#d9443d'), C('#ffe3a0')][i % 3]); s.top(34, 28, 28, 22, (p, q) => Math.floor(q / 4) % 2 ? (W ? SN[1] : P.white) : C('#d9443d')); for (let u = 0; u < 28; u++) for (let v = 0; v < 5; v++) s.p(33 - u, 28 - (u >> 1) + v, Math.floor(u / 4) % 2 ? (v === 4 && u % 4 === 1 ? 0 : P.white) : C('#d9443d')); for (let u = 0; u < 22; u++) for (let v = 0; v < 5; v++) s.p(34 + u, 28 - (u >> 1) + v, mul(Math.floor(u / 4) % 2 ? P.white : C('#d9443d'), .8)); for (let i = 0; i < 9; i++) bulb(s, 8 + i * 3, 20 + i * 1.5, i, 1); s.glow.push([28, 38, 26]); return cache[key] = s.outline().done(); }
// Афишная тумба: по ней видно, какой праздник следующий
export function poster(sea) { const key = 'post' + sea; if (cache[key]) return cache[key]; const s = new Spr(36, 54, 18, 48), W = sea === 'winter'; s.cyl(18, 46, 9, 28, (q, v) => { const u = Math.floor((q + 1) * 9); if (v < 3 || v > 26) return mul(C('#2b4f9e'), q < 0 ? 1 : .75); const p = u < 9 ? [C('#ffe3a0'), C('#d9443d')] : [C('#f4efe2'), C('#4f8f6a')]; return mul(v > 8 && v < 15 && u % 9 > 2 && u % 9 < 7 ? p[1] : v % 4 === 1 && v > 16 && u % 9 > 1 ? C('#7a6a5a') : p[0], q < .3 ? 1 : .8); }, C('#2b4f9e')); for (let j = 0; j < 9; j++) { const w = 11 * Math.sqrt(1 - (j / 9) ** 2); for (let i = -w; i < w; i++) s.p(18 + i, 20 - j, W && j > 2 ? SN[i < 2 ? 0 : 2] : mul(C('#2b4f9e'), i < 0 ? 1.1 : .8)); } s.r(17, 8, 2, 4, C('#ffcf5a')); s.glow.push([18, 30, 16]); return cache[key] = s.outline().done(); }
export function flagpole(up, f) { const key = 'flag' + up + f; if (cache[key]) return cache[key]; const s = new Spr(50, 92, 10, 86); s.ell(10, 86, 5, 2.5, P.grey); s.r(9, 6, 2, 80, P.white); s.r(10, 6, 1, 80, C('#b9c4d4')); s.r(8, 3, 4, 4, C('#ffcf5a')); if (up) for (let i = 0; i < 34; i++) for (let j = 0; j < 21; j++) { const y = 9 + j + Math.sin(i / 5 + f * 1.05) * 1.6 * (i / 34 + .2); s.p(12 + i, y, mul((i > 9 && i < 15) || (j > 7 && j < 13) ? C('#1f4f9e') : P.white, 1 - .12 * Math.max(0, Math.sin(i / 5 + f * 1.05)))); } return cache[key] = s.outline(.6).done(); }

/* ---------- земля ---------- */
export const X0 = -14, X1 = 25, Y0 = -12, Y1 = 25;            // границы мира в клетках
export const ORX = (Y1 - X0) * TW / 2, ORY = -(X0 + Y0) * TH / 2;     // где на большой картинке точка (0,0)
export const GW = (X1 - X0 + Y1 - Y0) * TW / 2, GH = (X1 - X0 + Y1 - Y0) * TH / 2;
const lakeD = (x, y) => { const a = (x + 5) / 3.9, b = (y - 5.6) / 5.2; return Math.sqrt(a * a + b * b) + (noise(x * .9, y * .9, 5) - .5) * .42; };
export const inLake = (x, y) => lakeD(x, y) < 1;
export const RAIL = -2.5;
export function ground(blocks, sea) {
  const c = document.createElement('canvas'); c.width = GW; c.height = GH; const g = c.getContext('2d'), im = g.createImageData(GW, GH), d = new Uint32Array(im.data.buffer), W = sea === 'winter', has = (a, b) => blocks.has(a + ',' + b);
  const G = sea === 'autumn' ? ['#c9a85a', '#bb9a4e', '#a98a48', '#94793f'].map(C) : ['#a5cf6e', '#92c162', '#7fb056', '#6b9c4c'].map(C), S = W ? [SN[0], SN[1], SN[2], SN[3]] : G, dirt = W ? [C('#dfe6ee'), C('#cfd6e2'), C('#bcc5d6')] : [C('#d6bd92'), C('#c8ad80'), C('#b4986c')], forest = W ? [SN[1], SN[2], SN[3], SN[4]] : G.map(v => mul(v, .84));
  const street = (x, y) => { const fx = ((x % 3) + 3) % 3, fy = ((y % 3) + 3) % 3, a = Math.floor(x / 3), b = Math.floor(y / 3); if (x < 0 || y < 0 || x > 19 || y > 19) return 0; if (fx < 1 && fy < 1) return has(a, b) || has(a - 1, b) || has(a, b - 1) || has(a - 1, b - 1) ? 1 : 0; if (fx < 1) return has(a, b) || has(a - 1, b) ? 2 : 0; if (fy < 1) return has(a, b) || has(a, b - 1) ? 3 : 0; return 0; };
  for (let py = 0; py < GH; py++) for (let px = 0; px < GW; px++) {
    const sx = (px + .5 - ORX) / (TW / 2), sy = (py + .5 - ORY) / (TH / 2), x = (sx + sy) / 2, y = (sy - sx) / 2; if (x < X0 || y < Y0 || x >= X1 || y >= Y1) continue;
    const bt = bayer(px, py), n = noise(x * 1.1, y * 1.1, 1) * .65 + noise(x * 4, y * 4, 2) * .35, pick = (p, v) => p[Math.max(0, Math.min(p.length - 1, Math.floor(v * p.length + (bt - .5) * .9)))]; let col, L = lakeD(x, y);
    if (L < 1.14) {
      if (L > 1) col = W ? SN[L > 1.07 ? 2 : 3] : C('#dcc690'); else if (W) { const k = noise(x * 2.2, y * .8, 7), crack = Math.abs(noise(x * 1.4, y * 1.4, 9) - .5) < .012; col = crack ? C('#8fb9d8') : k > .62 ? C('#eaf5fb') : k > .4 ? C('#bfdcee') : C('#a9cde4'); if (L > .9) col = mix(col, SN[1], .6); } else { const k = noise(x * 2, y * 5, 7); col = k > .68 ? C('#7cc4d8') : k > .35 ? C('#4f9fbe') : C('#438fb0'); if (L > .9) col = C('#6fbccc'); }
    } else if (Math.abs(y - RAIL) < .62) { const e = y - RAIL, tie = ((x * 4) % 1 + 1) % 1 < .42; col = Math.abs(Math.abs(e) - .2) < .035 ? C('#77809a') : Math.abs(e) < .36 && tie ? C('#7a5a48') : Math.abs(e) < .45 ? (W ? pick([SN[2], SN[3], C('#a8b2c4')], n) : pick([C('#b0a898'), C('#9c9486')], n)) : pick(S, n); }
    else if (x >= -2.2 && x < 0 && y >= -1.1 && y < 2.7) { const u = Math.floor(x * 5 + (Math.floor(y * 5) & 1) * .5), v = Math.floor(y * 5), e = (x * 5 + (v & 1) * .5) % 1, j2 = Math.abs(e) < .1 || (y * 5 - v) < .14; col = W && n > .5 ? pick([SN[1], SN[2]], n) : j2 ? (W ? SN[3] : C('#98a0b2')) : mul(C('#b9c0cd'), .93 + H2(u, v, 8) * .12); }
    else if (y >= -2 && y < -1.72 && x >= .2 && x < 5.6) col = ((x * 3) % 1) < .08 ? C('#98a0b2') : y > -1.78 ? C('#8a93a8') : C('#ffcf5a');
    else if (y >= -1.72 && y < 0 && x >= .2 && x < 5.6) { const t = (Math.floor(x * 4) + Math.floor(y * 4)) % 2; col = W && n > .55 ? SN[2] : t ? C('#b9c0cd') : C('#aab2c2'); }
    else {
      const j = (noise(x * 3, y * 3, 11) - .5) * .12, st = street(x + j, y + j);
      if (st) { const f = st === 2 ? ((x % 3) + 3) % 3 : ((y % 3) + 3) % 3, tr = st > 1 && (Math.abs(f - .3) < .07 || Math.abs(f - .7) < .07); col = tr ? dirt[2] : f < .06 || f > .94 ? (W ? SN[3] : mul(dirt[2], .92)) : pick(dirt, n * 1.1); if (H2(px >> 1, py, 4) > .985) col = mul(col, .88); }
      else if (x >= 0 && y >= 0 && x < 18 && y < 18 && has(Math.floor(x / 3), Math.floor(y / 3))) { col = pick(S, n * .9); const fx = x % 3, fy = y % 3; if (Math.min(fx - 1, fy - 1, 3 - fx, 3 - fy) < .05) col = W ? SN[3] : G[3]; if (!W && H2(px, py, 6) > .994) col = [C('#fff6d0'), C('#f2a0b8'), C('#ffcf5a')][px % 3]; if (W && H2(px, py, 6) > .9965) col = C('#ffffff'); }
      else { col = pick(forest, n * 1.05); if (W && H2(px >> 1, py, 8) > .992) col = SN[4]; }
    }
    const ex = Math.min(x - X0, y - Y0, X1 - x, Y1 - y); if (ex < 2.5) col = mix(col, C('#1b2a4e'), Math.min(1, 1 - ex / 2.5 + (bt - .5) * .5) * .9);
    d[py * GW + px] = col;
  }
  g.putImageData(im, 0, 0); return c;
}
