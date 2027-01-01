// Заходинск: экран, управление и связь мэра и гостей с городом. Правила игры в core.js, рисунки в art.js.
import * as K from './core.js';
import * as A from './art.js';
import * as N from './net.js';
import * as S from './sound.js';
const $ = id => document.getElementById(id), now = N.now, { B } = K;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = n => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, '\u202f');
const short = n => n < 100000 ? num(n) : n < 1e6 ? Math.floor(n / 1000) + 'к' : (n / 1e6).toFixed(n < 1e7 ? 2 : 1).replace('.', ',') + 'М';
const pl = (n, a, b, c) => { const d = n % 10, e = n % 100; return d === 1 && e !== 11 ? a : d > 1 && d < 5 && (e < 12 || e > 14) ? b : c; };
const LS = { get(k, d) { try { const v = localStorage.getItem('zah.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('zah.' + k, JSON.stringify(v)); } catch (e) { } } };
const ic = k => `<i class="ic" style="background-image:url(${A.icon(k)})"></i>`;
document.querySelectorAll('[data-i]').forEach(e => e.style.backgroundImage = `url(${A.icon(e.dataset.i)})`);
const params = new URLSearchParams(location.search);
const WHO = { t: [-1, 'Дед Тойво'], m: [-2, 'Марта с почты'], l: [-3, 'Электрик Лёва'], n: [-4, 'Ника'] };

/* ================= город: база, гости, ход мэра ================= */
const city = { id: null, key: null, rev: 0, base: null, cur: null, raw: {}, abs: new Set(), seen: new Set(), pend: [], online: false, mode: 'intro' };
const clone = o => JSON.parse(JSON.stringify(o));
const absOf = s => new Set(String(s || '').split('|').filter(Boolean));
const fresh = () => Object.entries(city.raw).filter(([id, g]) => g && g.t && !city.abs.has(id) && !city.seen.has(id)).map(([id, g]) => ({ id, n: K.cleanName(g.n) || K.nameFor(g.a | 0), a: g.a | 0, t: g.t })).sort((a, b) => a.t - b.t).slice(0, 2000);
const saveLocal = () => { if (city.key && city.base) LS.set('c.' + city.id, { rev: city.rev, s: city.base, pend: city.pend, abs: [...city.abs] }); };
function rebuild(upTo) {                                     // заново прожить время от последней записи до сейчас
  city.cur = clone(city.base); city.seen = new Set(); let rep = null; const T = now();
  if (upTo && upTo > city.cur.t) { const f = fresh().filter(g => g.t <= upTo); f.forEach(g => city.seen.add(g.id)); K.live(city.cur, f, Math.min(upTo, T)); }
  const f = fresh(); f.forEach(g => city.seen.add(g.id)); rep = K.live(city.cur, f, T);
  const n = city.pend.length; city.pend = city.pend.filter(a => !K.act(city.cur, a, Math.max(a.now, city.cur.t))); city.lostAct = n - city.pend.length; return rep;
}
function adopt(tree) {                                       // пришло состояние из базы
  if (!tree || !tree.s) return false; const s = tree.s; city.raw = tree.g || {};
  if (s.rev !== city.rev || !city.base) { try { city.base = JSON.parse(s.j); } catch (e) { return false; } city.rev = s.rev; city.abs = absOf(s.abs); const had = city.cur; rebuild(); if (had) syncWorld(); saveLocal(); }
  return true;
}
let busy = false, timer = 0;
const commitSoon = (ms = 700) => { clearTimeout(timer); timer = setTimeout(commit, ms); };
async function commit() {
  if (!city.key || busy || !city.cur) return; busy = true;
  const snap = clone(city.cur), n = city.pend.length, rev = city.rev + 1, abs = Object.keys(city.raw).filter(id => city.abs.has(id) || city.seen.has(id));
  const up = { [`c/${city.id}/s`]: { rev, t: Math.floor(snap.t), j: JSON.stringify(snap), abs: abs.length ? '|' + abs.join('|') + '|' : '' }, [`p/${city.id}/${city.key}`]: { rev } };
  if (!city.rev) up[`k/${city.id}`] = city.key;
  try {
    await N.patch(up); city.base = snap; city.rev = rev; city.abs = new Set(abs); city.pend.splice(0, n); city.online = true; mine(city.id, { on: 1, name: snap.name }); saveLocal(); netNote();
    if (abs.length) { const d = {}; abs.slice(0, 400).forEach(id => d[`c/${city.id}/g/${id}`] = null); N.patch(d).then(() => abs.slice(0, 400).forEach(id => delete city.raw[id])).catch(() => { }); }
    if (!stop) live();
  } catch (e) {
    if (e.code === 'denied' && city.rev) { try { const t = await N.get(`/c/${city.id}`); if (t && t.s && t.s.rev !== city.rev) { adopt(t); toast(city.lostAct ? 'Второй мэр успел раньше и занял это место. Деньги вернулись в казну.' : 'Второй мэр тоже строит. Я всё совместил.'); commitSoon(300); } } catch (x) { } }
    else if (!city.rev) { city.base = snap; city.pend.splice(0, n); city.online = false; saveLocal(); netNote(); setTimeout(() => commitSoon(0), 90000); }
    else { saveLocal(); netNote(1); setTimeout(() => commitSoon(0), 15000); }
  }
  busy = false; if (city.pend.length && city.online) commitSoon(400);
}
let stop = null;
function live() { stop = N.listen(`/c/${city.id}`, t => { if (!t || !t.s) return; if (t.s.rev > city.rev) adopt(t); else city.raw = t.g || {}; netNote(); }); }
function act(a) { a.now = now(); const r = K.act(city.cur, a, a.now); if (!r) { city.pend.push(a); saveLocal(); commitSoon(a.t === 'parcel' ? 4000 : 700); hud(); } return r; }
function mine(id, o) { const m = LS.get('my', []), c = m.find(x => x.id === id); c ? Object.assign(c, o) : m.push({ id, ...o }); LS.set('my', m); }
const link = (id = city.id) => location.origin + location.pathname + '?c=' + id + (params.get('db') ? '&db=' + params.get('db') : '');
function netNote(off) {
  const e = $('net'); if (city.mode !== 'mayor') return void (e.hidden = true); const t = !city.rev ? 'Город пока живёт только на этом устройстве. Гости смогут зайти, когда он попадёт в сеть.' : off ? 'Нет связи. Строить можно, всё отправлю, когда появится интернет.' : '';
  e.hidden = !t; e.textContent = t;
}

/* ================= мир на экране ================= */
const cv = $('v'), vx = cv.getContext('2d'), lo = document.createElement('canvas'), lx = lo.getContext('2d'), li = document.createElement('canvas'), ix = li.getContext('2d');
let DPR = 1, Z = Math.max(2, Math.round((devicePixelRatio || 1) * 1.4)), cam = { x: 0, y: 0 }, aim = null, gnd = null, gkey = '', sea = 'winter', trees = [], dark = 0, frame = 0;
const wx = (x, y) => (x - y) * A.TW / 2, wy = (x, y) => (x + y) * A.TH / 2;
const season = () => { if (params.get('sea')) return params.get('sea'); const m = new Date(now()).getMonth(); return m > 9 || m < 4 ? 'winter' : m > 7 ? 'autumn' : 'summer'; };
function darkness() {
  if (params.get('dark')) return +params.get('dark'); const d = new Date(now()), h = d.getHours() + d.getMinutes() / 60, [up, dn] = { winter: [8.3, 16.2], summer: [3, 23.2], autumn: [6.5, 19] }[sea], s = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  return h < 12 ? 1 - s(up - 1.2, up + .8, h) : s(dn - .8, dn + 1.2, h);
}
function size() { DPR = Math.min(4, devicePixelRatio || 1); cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; setZoom(Z); }
function setZoom(z) { Z = Math.max(Math.max(1, Math.round(DPR * .7)), Math.min(Math.round(DPR * 3.4), Math.round(z))); lo.width = li.width = Math.ceil(cv.width / Z) + 2; lo.height = li.height = Math.ceil(cv.height / Z) + 2; clampCam(); }
function clampCam() { const a = (cam.x / 32 + cam.y / 16) / 2, b = (cam.y / 16 - cam.x / 32) / 2, x = Math.max(-5, Math.min(20, a)), y = Math.max(-3.5, Math.min(20, b)); cam.x = wx(x, y); cam.y = wy(x, y); }
const blocks = () => new Set(city.cur.bl);
const openAt = (x, y, bl) => { const a = Math.floor(x / 3), b = Math.floor(y / 3), h = (i, j) => bl.has(i + ',' + j); if (x < 0 || y < 0 || x > 18 || y > 18) return false; const sx = x % 3 === 0, sy = y % 3 === 0; return h(a, b) || (sx && h(a - 1, b)) || (sy && h(a, b - 1)) || (sx && sy && h(a - 1, b - 1)); };
function syncWorld() {                                       // земля и лес меняются только при расчистке и смене сезона
  sea = season(); const k = city.cur.bl.join(' ') + sea; if (k !== gkey) {
    gkey = k; const bl = blocks(); gnd = A.ground(bl, sea); trees = [];
    for (let x = A.X0 + 1; x < A.X1 - 1; x++) for (let y = A.Y0 + 1; y < A.Y1 - 1; y++) {
      if (openAt(x, y, bl) || (y > -4 && y < 0 && (x < 7 || y < -1)) || (x > -2 && x < 7 && y === 0) || y === -4 && A.hash(x, y, 3) > .5) continue; const n = A.hash(x, y, 1) < .55 ? 2 : 1;
      for (let i = 0; i < n; i++) { const X = x + .15 + A.hash(x, y, 10 + i) * .7, Y = y + .15 + A.hash(x, y, 20 + i) * .7; if (A.inLake(X - .3, Y - .3) || A.inLake(X + .4, Y + .2) || A.hash(x, y, 30 + i) < .1) continue; const r = A.hash(x, y, 40 + i); trees.push({ k: X + Y, x: wx(X, Y), y: wy(X, Y), s: A.tree(r < .9 ? r * 5.5 | 0 : 5, sea) }); }
    }
  } crowd();
}
/* ---- жители на улицах ---- */
let men = []; const named = new Set();
const nodes = () => { const bl = blocks(), o = []; for (let i = 0; i <= K.GRID; i++) for (let j = 0; j <= K.GRID; j++) if (openAt(i * 3, j * 3, bl)) o.push([i, j]); return o; };
const edge = (i, j, di, dj, bl) => { const h = (a, b) => bl.has(a + ',' + b); return di === 1 ? h(i, j) || h(i, j - 1) : di === -1 ? h(i - 1, j) || h(i - 1, j - 1) : dj === 1 ? h(i, j) || h(i - 1, j) : h(i, j - 1) || h(i - 1, j - 1); };
function mkMan(r, at) { const ns = nodes(), [i, j] = at || ns[Math.random() * ns.length | 0]; const m = { r, a: r.a, i, j, x: i * 3 + .5, y: j * 3 + .5, ti: i, tj: j, o: (Math.random() - .5) * .42, v: (A.look(r.a).kid ? .75 : .55) * (.85 + Math.random() * .3), w: Math.random() * 3, f: 0, m: false, b: null, bt: 4 + Math.random() * 25 }; men.push(m); return m; }
function crowd() { const c = city.cur, want = c.res.slice(0, 3).filter(r => r.a !== -1).concat(c.res.slice(3).filter(r => r.a === -4)).concat(c.res.slice(3).filter(r => r.a !== -4).slice(-24)); const key = r => r.a + '/' + r.t; const have = new Map(men.map(m => [key(m.r), m])); const ks = new Set(want.map(key)); men = men.filter(m => ks.has(key(m.r)) || m.wait); for (const r of want) { const h = have.get(key(r)); if (h) h.r = r; else if (!named.has(key(r))) mkMan(r); } }
const SAY = ['Хорошо тут у вас', 'Снег скрипит, жить можно', 'Кто-нибудь видел мою варежку?', 'Сегодня обещали сияние', 'Я сюда на минутку, третий день', 'Олень мне кивнул!', 'А пирог ещё остался?', 'Мэр, вы сегодня нарядный', 'Сосед храпит, но душевно', 'Лыжи сами приехали', 'Кто слепил этого снеговика?', 'Чай, потом дела'];
const SAYS = ['Комары размером с оленя', 'Ночь светлая, сплю в шапке', 'Черника пошла!', 'Вода тёплая. Ну, почти', 'Кто включил солнце?', 'Хорошо тут у вас', 'Олень мне кивнул!'];
function phrase(m) { const st = cst, p = []; if (st.warm < .8) p.push('Холодно! Где отопление?', 'Грею руки об чай'); if (st.cap < city.cur.pop) p.push('Ночую на вокзале', 'Мне бы домик...'); if (st.places < st.housed) p.push('Работу бы мне'); if (st.cozy < st.want) p.push('Скучновато тут', 'Вот бы что-нибудь красивое'); if (p.length && Math.random() < .6) return p[Math.random() * p.length | 0]; const l = sea === 'winter' ? SAY : SAYS; return l[Math.random() * l.length | 0]; }
function stepMen(dt) {
  const bl = blocks();
  for (const m of men) {
    if (m.b && (m.b.t -= dt) < 0) m.b = null; if ((m.bt -= dt) < 0) { m.bt = 18 + Math.random() * 40; if (!m.b && men.filter(x => x.b).length < 2) m.b = { s: phrase(m), t: 4.5 }; }
    if (m.w > 0) { m.w -= dt; m.m = false; continue; } const gx = m.px ?? m.ti * 3 + .5 + (m.ti === m.i ? m.o : 0), gy = m.py ?? m.tj * 3 + .5 + (m.tj === m.j ? m.o : 0), dx = gx - m.x, dy = gy - m.y, d = Math.hypot(dx, dy);
    if (d < .04) { if (m.px !== undefined) { m.px = m.py = undefined; m.i = m.ti; m.j = m.tj; continue; } m.i = m.ti; m.j = m.tj; if (Math.random() < .2) { m.w = 1 + Math.random() * 4; } const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => edge(m.i, m.j, a, b, bl) && !(m.li === m.i + a && m.lj === m.j + b && Math.random() < .85)); if (!o.length) { m.li = -1; m.w = 1; continue; } const [a, b] = o[Math.random() * o.length | 0]; m.li = m.i; m.lj = m.j; m.ti = m.i + a; m.tj = m.j + b; continue; }
    const s = Math.min(d, m.v * dt); m.x += dx / d * s; m.y += dy / d * s; m.m = true; m.f += dt * 6 * m.v; const sx = dx - dy; if (Math.abs(sx) > .05) m.left = sx < 0;
  }
}
/* ---- поезд ---- */
const train = { x: -99, on: false, v: 0, st: 0, t: 0, q: [], next: 40 };
function callTrain(r) { if (r) train.q.push(r); if (!train.on) { train.on = true; train.x = -12; train.st = 0; if (Math.random() < 2) S.fx('horn'); } }
function stepTrain(dt) {
  if (!train.on) { if ((train.next -= dt) < 0) { train.next = 150 + Math.random() * 120; callTrain(); } return; }
  const stopX = 8.6; if (train.st === 0) { const d = stopX - train.x; train.x += Math.max(.25, Math.min(7, d * 1.1)) * dt; if (d < .05) { train.st = 1; train.t = train.q.length ? 1.2 : 3.5; S.fx('steam'); } }
  else if (train.st === 1) { if ((train.t -= dt) < 0) { const r = train.q.shift(); if (r) { land(r); train.t = train.q.length > 8 ? .25 : .9; } else { train.st = 2; train.v = .4; S.fx('chug'); } } }
  else { train.v = Math.min(8, train.v + dt * 2); train.x += train.v * dt; if (train.x > 34) train.on = false; }
}
function land(r) { if (men.length > 60) return; const m = mkMan(r.r, [2, 0]); m.x = 5.3 + Math.random() * .4; m.y = -1.2; m.px = 6.5; m.py = .5; m.ti = 2; m.tj = 0; m.w = 0; m.tag = 14; m.b = { s: ['Ух ты, снега-то!', 'Всем привет!', 'Я насовсем!', 'А где тут чай?', 'Приехали!'][Math.random() * 5 | 0], t: 5 }; fly(wx(5.5, -1), wy(5.5, -1) - 30, '+1 житель', '#ffffff'); if (r.gift) { setTimeout(() => fly(wx(5.5, -1), wy(5.5, -1) - 18, '+' + num(r.gift), '#ffcf5a'), 350); S.fx('coins'); } crowdKey(r.r); }
const crowdKey = r => named.delete(r.a + '/' + r.t);
/* ---- мелочи: подарки, дым, снег, надписи ---- */
let parcel = null, pnext = 25, puffs = [], flies = [], flakes = [], coins = [];
const fly = (x, y, s, c = '#ffcf5a') => flies.push({ x, y, s, c, t: 0 });
function stepBits(dt) {
  if (city.mode === 'mayor' && !parcel && (pnext -= dt) < 0) { const c = city.cur; if (c.pd === K.dayOf(now()) && c.pc >= K.PARCELS_A_DAY) pnext = 600; else { const ns = nodes(), [i, j] = ns[Math.random() * ns.length | 0]; parcel = { x: i * 3 + .5 + Math.random() * .1, y: j * 3 + .5, t: 90 }; S.fx('bell'); } }
  if (parcel && (parcel.t -= dt) < 0) { parcel = null; pnext = 60; }
  for (const p of puffs) { p.t += dt; p.x += (4 + p.w * 5) * dt; p.y -= 9 * dt; } puffs = puffs.filter(p => p.t < p.l); for (const f of flies) f.t += dt; flies = flies.filter(f => f.t < 2.2);
  const W = lo.width, H = lo.height, want = sea === 'winter' ? (A.hash(Math.floor(now() / 5400e3), 7, 1) < .55 ? 90 : 14) : sea === 'autumn' ? 8 : 0; while (flakes.length < want) flakes.push({ x: Math.random() * W, y: Math.random() * H, v: 12 + Math.random() * 20, p: Math.random() * 9, s: Math.random() < .25 ? 2 : 1 }); if (flakes.length > want) flakes.length = want;
  for (const f of flakes) { f.y += f.v * dt; f.p += dt; f.x += Math.sin(f.p) * 7 * dt + 5 * dt; if (f.y > H) { f.y = -3; f.x = Math.random() * W; } if (f.x > W) f.x = 0; }
}
const glowC = {}; function glow(r, c) { const k = r + c; if (glowC[k]) return glowC[k]; const s = document.createElement('canvas'); s.width = s.height = r * 2; const g = s.getContext('2d'), col = { r: [255, 60, 60], g: [60, 230, 150], c: [70, 170, 255], o: [255, 120, 30] }[c] || [255, 165, 40], im = g.createImageData(r * 2, r * 2); for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const q = Math.hypot((x + .5 - r) / r, (y + .5 - r) / r / .8); if (q >= 1) continue; const v = (1 - q) * (1 - q) * 9, a2 = Math.floor(v + ((x & 1) * 2 + (y & 1) ^ (x & 1)) / 4) / 9, i = (y * r * 2 + x) * 4; im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = a2 * 120; } g.putImageData(im, 0, 0); return glowC[k] = s; }
const aur = document.createElement('canvas'); aur.width = 160; aur.height = 90; const ax = aur.getContext('2d');
function aurora(t) { ax.clearRect(0, 0, 160, 90); for (let x = 0; x < 160; x += 2) { for (let b = 0; b < 2; b++) { const w = Math.sin(x / 23 + t * .25 + b * 2) + Math.sin(x / 11 - t * .17 + b) * .6, y = 16 + b * 15 + w * 9, h = 20 + Math.sin(x / 7 + t * .7 + b) * 8 + 10, a = Math.max(0, .2 + .16 * Math.sin(x / 17 - t * .3 + b * 3)) * (b ? .75 : 1); const col = b ? '150,110,240' : '70,240,160'; for (let i = 0; i < 6; i++) { ax.fillStyle = `rgba(${col},${a * (i === 0 ? .5 : 1 - i / 6)})`; ax.fillRect(x, y + h - i * h / 4, 2, h / 4 + 1); } } } }

/* ---- кадр ---- */
let mode = null;                                             // {k:'build'|'move'|'land', ...}
let cst = null, hits = [];
function draw(t) {
  const W = lo.width, H = lo.height, ox = Math.floor(cam.x - W / 2), oy = Math.floor(cam.y - H / 2), fx = cam.x - W / 2 - ox, fy = cam.y - H / 2 - oy, c = city.cur, T = now(), vis = (x, y, s) => x - s.bx < W && y - s.by < H && x - s.bx + s.w > 0 && y - s.by + s.h > 0;
  lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 1; lx.imageSmoothingEnabled = false; lx.fillStyle = '#1b2a4e'; lx.fillRect(0, 0, W, H); lx.drawImage(gnd, -ox - A.ORX, -oy - A.ORY); const night = dark > .04; if (night) ix.clearRect(0, 0, W, H);
  if (mode) lots(ox, oy);
  const L = []; for (const q of trees) { const X = q.x - ox, Y = q.y - oy; if (X > -22 && X < W + 22 && Y > -4 && Y < H + 56) L.push([q.k, 0, q.s, X, Y]); }
  const nowB = b => b.d > T && !b.u;
  for (const b of c.b) { if (mode && mode.k === 'move' && mode.i === b.i) continue; const z = B[b.k].s, s = nowB(b) ? A.scaffold(z, sea) : A.building(b.k, b.d > T ? b.l - 1 : b.l, sea, b.i); L.push([b.x + b.y + z, 1, s, wx(b.x + z, b.y + z) - ox, wy(b.x + z, b.y + z) - oy, b]); }
  { const s = A.building('station', c.st, sea); L.push([2, 1, s, wx(4.6, -.3) - ox, wy(4.6, -.3) - oy, { k: 'station' }]); } L.push([1, 1, A.fisher(), wx(-3.6, 5) - ox, wy(-3.6, 5) - oy, { k: 'fisher' }]);
  if (mode && mode.x !== undefined) { const k = mode.b, z = B[k].s; L.push([mode.x + mode.y + z + .01, 3, A.building(k, mode.l || 1, sea, mode.i || c.n), wx(mode.x + z, mode.y + z) - ox, wy(mode.x + z, mode.y + z) - oy]); }
  if (train.on) for (let i = 0; i < 3; i++) { const x = train.x - i * 2.42; if (x > -11 && x < 26) L.push([x - 3.6, 1, A.wagon(i ? 1 : 0, sea), Math.round(wx(x, -2.18)) - ox, Math.round(wy(x, -2.18)) - oy]); }
  for (const m of men) L.push([m.x + m.y, 2, m, Math.round(wx(m.x, m.y)) - ox, Math.round(wy(m.x, m.y)) - oy]);
  if (parcel) L.push([parcel.x + parcel.y, 1, A.sledge(), wx(parcel.x, parcel.y) - ox, wy(parcel.x, parcel.y) - oy + Math.round(Math.sin(t * 4) * .8), { k: 'parcel' }]);
  L.sort((a, b) => a[0] - b[0]); hits = []; const glows = [];
  for (const [, k, s, X, Y, b] of L) {
    if (k === 2) { const p = A.person(s.a, sea), f = s.b && !s.m ? (t * 3 & 1 ? 3 : 2) : s.m ? (s.f | 0) & 1 : 2, hop = s.m && f ? 1 : 0; for (const [g, comp] of night ? [[lx, 'source-over'], [ix, 'destination-out']] : [[lx, 'source-over']]) { g.globalCompositeOperation = comp; g.save(); g.translate(X, Y - hop); if (s.left) g.scale(-1, 1); g.drawImage(p.c, f * p.fw, 0, p.fw, p.fh, -7, -p.fh + 2, p.fw, p.fh); g.restore(); } hits.push({ man: s, X, Y: Y - 11 }); continue; }
    if (!vis(X, Y, s)) continue; if (k === 3) lx.globalAlpha = mode.ok ? .92 : .5; lx.drawImage(s.c, X - s.bx, Y - s.by); lx.globalAlpha = 1;
    if (s.pen) for (let i = 0; i < s.pen + 1; i++) { const q = t * .12 + i * 1.7, ux = b.x + .5 + (Math.sin(q) * .5 + .5) * 1.1, uy = b.y + .75 + (Math.cos(q * .8 + i) * .5 + .5) * .9, d = A.deer(Math.cos(q) > .5 ? 1 + 0 * (t * 4 & 1) : 0); lx.drawImage(d.c, wx(ux, uy) - ox - d.bx, wy(ux, uy) - oy - d.by); }
    if (s.skate && sea === 'winter') for (let i = 0; i < 2 + b.l; i++) { const q = t * (.5 + i * .07) + i * 1.3, r = .55 + (i % 2) * .18, ux = b.x + 1 + Math.cos(q) * r, uy = b.y + 1 + Math.sin(q) * r, p = A.person((c.res[c.res.length - 1 - i] || c.res[0]).a, sea); lx.save(); lx.translate(Math.round(wx(ux, uy)) - ox, Math.round(wy(ux, uy)) - oy); if (-Math.sin(q) - Math.cos(q) < 0) lx.scale(-1, 1); lx.drawImage(p.c, (t * 2 + i & 1) * p.fw, 0, p.fw, p.fh, -7, -p.fh + 2, p.fw, p.fh); lx.restore(); }
    if (s.spin) { const [px, py, r] = s.spin, x = X - s.bx + px, y = Y - s.by + py; lx.strokeStyle = '#1d2440'; for (let pass = 0; pass < 2; pass++) { lx.fillStyle = pass ? '#f2f0ea' : '#1d2440'; for (let i = 0; i < 3; i++) { const q = t * 1.3 + i * 2.094 + (b ? b.i : 0), cx = Math.cos(q), sy = Math.sin(q); for (let j = 2; j < r; j++) { const w = pass ? (j < r * .6 ? 2 : 1) : (j < r * .6 ? 4 : 3); lx.fillRect(Math.round(x + cx * j - w / 2), Math.round(y + sy * j - w / 2), w, w); } } } lx.fillStyle = '#9fb0c4'; lx.fillRect(x - 2, y - 2, 4, 4); }
    if (night) { ix.globalCompositeOperation = 'destination-out'; ix.drawImage(s.c, X - s.bx, Y - s.by); if (s.l) { ix.globalCompositeOperation = 'source-over'; ix.drawImage(s.l, X - s.bx, Y - s.by); } for (const [gx, gy, r, col] of s.glow) glows.push([X - s.bx + gx, Y - s.by + gy, r, col]); }
    if (b && k === 1) { if (b.k !== 'fisher' || 1) hits.push({ b, s, X: X - s.bx, Y: Y - s.by }); if (s.smoke.length && !(b.d > T && !b.u) && puffs.length < 140 && Math.random() < .05 * Math.min(3, s.smoke.length)) { const q = s.smoke[Math.random() * s.smoke.length | 0]; puffs.push({ x: X - s.bx + q[0] + ox, y: Y - s.by + q[1] + oy, t: 0, l: 2.6 + Math.random() * 1.6, w: Math.random(), s: q[2] || 0 }); } }
  }
  if (train.on && train.st !== 1 && Math.random() < .25 && puffs.length < 150) puffs.push({ x: wx(train.x, -2.18) - 44, y: wy(train.x, -2.18) - 48, t: 0, l: 2.2, w: -1, s: 0 });
  lx.globalCompositeOperation = 'source-over'; for (const p of puffs) { const q = p.t / p.l, r = 1.5 + q * 4.5; lx.globalAlpha = (1 - q) * (p.s ? .55 : .75); lx.fillStyle = p.s ? '#f4fbff' : q < .25 ? '#c9d0dc' : '#e6ebf3'; lx.beginPath(); lx.arc(Math.round(p.x - ox), Math.round(p.y - oy), r, 0, 7); lx.fill(); } lx.globalAlpha = 1;
  if (night) {
    const d = dark, warm = 1 - Math.abs(d - .45) / .45, m = (a, b) => Math.round(255 + (a - 255) * d + b * Math.max(0, warm)); lx.globalCompositeOperation = 'multiply'; lx.fillStyle = `rgb(${m(84, 22)},${m(104, -14)},${m(178, -6)})`; lx.fillRect(0, 0, W, H);
    lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = Math.min(1, d * 1.5); lx.drawImage(li, 0, 0); lx.globalCompositeOperation = 'lighter'; for (const [x, y, r, col] of glows) { const g = glow(r, col); lx.drawImage(g, Math.round(x - r), Math.round(y - r)); } lx.globalAlpha = 1;
    if (sea !== 'summer' && d > .5) { if (frame % 4 === 0) aurora(t); lx.globalCompositeOperation = 'screen'; lx.globalAlpha = Math.min(1, (d - .5) * 2.2); lx.drawImage(aur, 0, -10, W, Math.min(H * .5, W * 1.1)); lx.globalAlpha = 1; }
  }
  lx.globalCompositeOperation = 'source-over'; lx.fillStyle = sea === 'autumn' ? '#d9a23c' : '#ffffff'; lx.globalAlpha = .85; for (const f of flakes) lx.fillRect(f.x | 0, f.y | 0, f.s, f.s); lx.globalAlpha = 1;
  vx.imageSmoothingEnabled = false; vx.drawImage(lo, -fx * Z, -fy * Z, W * Z, H * Z);
  const sx = x => (x - ox - fx) * Z, sy = y => (y - oy - fy) * Z, u = DPR;
  for (const b of c.b) if (b.d > T) { const z = B[b.k].s, X = sx(wx(b.x + z / 2, b.y + z / 2)), Y = sy(wy(b.x + z / 2, b.y + z / 2)) - 44 * z * Z / 2; label(X, Y, left(b.d - T), '#14213f', '#ffcf5a'); }
  for (const m of men) { const X = sx(wx(m.x, m.y)), Y = sy(wy(m.x, m.y)) - 25 * Z; if (X < -80 * u || X > cv.width + 80 * u || Y < -40 * u || Y > cv.height + 60 * u) continue; if (m.b) bubble(X, Y, m.b.s); else if (m.tag > 0) { m.tag -= 1 / 30; label(X, Y, m.r.n, '#1f4aa8', '#fff'); } }
  if (parcel) { const X = sx(wx(parcel.x, parcel.y)), Y = sy(wy(parcel.x, parcel.y)) - 30 * Z + Math.sin(t * 5) * 3 * u; label(X, Y, 'Посылка!', '#ffcf5a', '#14213f'); }
  for (const f of flies) { vx.globalAlpha = Math.min(1, (2.2 - f.t) * 1.6); txt(f.s, sx(f.x), sy(f.y) - f.t * 34 * u, 20, f.c); vx.globalAlpha = 1; }
  if (mode && mode.k === 'land') for (const [bx, by] of claims()) label(sx(wx(bx * 3 + 2, by * 3 + 2)), sy(wy(bx * 3 + 2, by * 3 + 2)) - 20 * u, num(K.landCost(c)), '#ffcf5a', '#14213f');
  for (const q of coins) { q.t += 1 / 30; const e = Math.min(1, q.t / q.d), k = e * e; if (q.t > 0) { vx.fillStyle = '#14213f'; const X = q.x + (q.X - q.x) * k, Y = q.y + (q.Y - q.y) * k - Math.sin(e * 3.14) * 40 * u; vx.beginPath(); vx.arc(X, Y, 7 * u, 0, 7); vx.fill(); vx.fillStyle = '#ffcf5a'; vx.beginPath(); vx.arc(X, Y, 5.4 * u, 0, 7); vx.fill(); } } coins = coins.filter(q => q.t < q.d);
}
function txt(s, x, y, px, c) { vx.font = `700 ${px * 1.2 * DPR}px Pix, sans-serif`; vx.textAlign = 'center'; vx.textBaseline = 'middle'; vx.lineJoin = 'round'; vx.lineWidth = 5 * DPR; vx.strokeStyle = '#14213f'; vx.strokeText(s, x, y); vx.fillStyle = c; vx.fillText(s, x, y); }
function label(x, y, s, bg, fg) { const u = DPR; vx.font = `700 ${17 * u}px Pix, sans-serif`; const w = vx.measureText(s).width + 14 * u; vx.fillStyle = '#14213f'; vx.fillRect(x - w / 2 - 2 * u, y - 13 * u, w + 4 * u, 24 * u); vx.fillStyle = bg; vx.fillRect(x - w / 2, y - 11 * u, w, 20 * u); vx.fillStyle = fg; vx.textAlign = 'center'; vx.textBaseline = 'middle'; vx.fillText(s, x, y); }
function bubble(x, y, s) { const u = DPR; vx.font = `600 ${13 * u}px Golos, sans-serif`; const w = vx.measureText(s).width + 18 * u; x = Math.max(w / 2 + 6 * u, Math.min(cv.width - w / 2 - 6 * u, x)); vx.fillStyle = '#14213f'; vx.beginPath(); vx.roundRect(x - w / 2 - 1.5 * u, y - 31.5 * u, w + 3 * u, 27 * u, 9 * u); vx.fill(); vx.fillStyle = '#fbfcfe'; vx.beginPath(); vx.roundRect(x - w / 2, y - 30 * u, w, 24 * u, 8 * u); vx.fill(); vx.beginPath(); vx.moveTo(x - 5 * u, y - 7 * u); vx.lineTo(x + 5 * u, y - 7 * u); vx.lineTo(x, y); vx.fill(); vx.fillStyle = '#14213f'; vx.textAlign = 'center'; vx.textBaseline = 'middle'; vx.fillText(s, x, y - 17.5 * u); }
const left = ms => { const s = Math.ceil(ms / 1000); return s < 60 ? s + ' с' : s < 3600 ? Math.ceil(s / 60) + ' мин' : Math.floor(s / 3600) + ' ч ' + Math.ceil(s % 3600 / 60) + ' мин'; };
const claims = () => { const o = []; for (let x = 0; x < K.GRID; x++) for (let y = 0; y < K.GRID; y++) if (K.canClear(city.cur, x, y)) o.push([x, y]); return o; };
function lots(ox, oy) {
  const c = city.cur, dia = (x, y, z, col) => { const X = wx(x, y) - ox, Y = wy(x, y) - oy; lx.fillStyle = col; lx.beginPath(); lx.moveTo(X, Y + 1); lx.lineTo(X + 32 * z - 2, Y + 16 * z); lx.lineTo(X, Y + 32 * z - 1); lx.lineTo(X - 32 * z + 2, Y + 16 * z); lx.fill(); };
  if (mode.k === 'land') { for (const [x, y] of claims()) dia(x * 3 + 1, y * 3 + 1, 2, '#ffcf5a99'); return; }
  const z = B[mode.b].s, me = mode.i && c.b.find(b => b.i === mode.i); for (const k of c.bl) { const [bx, by] = k.split(',').map(Number); for (let i = 0; i < 2; i += z) for (let j = 0; j < 2; j += z) { const x = bx * 3 + 1 + i, y = by * 3 + 1 + j; if (K.canPlace(c, mode.b, x, y, me)) dia(x, y, z, x === mode.x && y === mode.y ? '#ffcf5acc' : '#5fae7a88'); } }
}
let last = 0, acc = 0;
function loop(ms) { requestAnimationFrame(loop); if (!city.cur || !gnd || document.hidden) return; const dt = Math.min(.1, (ms - last) / 1000); if (dt < .028) return; last = ms; frame++; if (aim) { const dx = aim.x - cam.x, dy = aim.y - cam.y; cam.x += dx * Math.min(1, dt * 4); cam.y += dy * Math.min(1, dt * 4); if (Math.hypot(dx, dy) < 2) aim = null; clampCam(); } stepMen(dt); stepTrain(dt); stepBits(dt); draw(ms / 1000); if ((acc += dt) > 1) { acc = 0; second(); } }

/* ================= раз в секунду ================= */
let hourWas = 0;
function second() {
  const c = city.cur; if (!c) return; if (city.mode !== 'intro') { const f = fresh(); f.forEach(g => city.seen.add(g.id)); const done = c.b.filter(b => b.d <= now() && b.d > now() - 1600 && b.d); const rep = K.live(c, f, now()); news(rep); if (done.length) { S.fx('done'); done.forEach(b => fly(wx(b.x + B[b.k].s / 2, b.y + B[b.k].s / 2), wy(b.x + 1, b.y + 1) - 40, 'Готово!', '#9ff0b8')); } if (city.key) LS.set('seen.' + city.id, now()); }
  if (frame % 1800 < 30) { dark = darkness(); if (season() !== sea) syncWorld(); } dark += (darkness() - dark) * .2; hud();
}
function news(rep) {
  for (const g of rep.guests) { const r = city.cur.res.find(r => r.g && r.t === g.t && r.a === g.a); if (!r) continue; named.add(r.a + '/' + r.t); const me = city.visit && city.visit.gid === g.id; callTrain({ r, gift: g.gift, me }); if (!me) { toast(`${g.n} теперь живёт у вас. Подарок городу: ${num(g.gift)}`, 'good'); if (city.mode === 'mayor') S.say('m_guest', 'У нас новый житель! Ставлю чайник.', 'm'); } }
  if (rep.settlers) { const r = city.cur.res.filter(r => !r.g && r.a >= 0).slice(-rep.settlers); r.slice(-3).forEach(x => { named.add(x.a + '/' + x.t); callTrain({ r: x }); }); }
  if (rep.hours && rep.coins) { rain(Math.min(14, 5 + rep.hours)); S.fx('coins'); toast(`Казна пополнилась: +${num(rep.coins)}`, 'good'); if (city.mode === 'mayor') setTimeout(() => S.say('m_tax', 'Казна пополнилась! Я пересчитала. Два раза.', 'm'), 500); }
  if (rep.up) levelUp(rep.up); if (rep.guests.length || rep.settlers) crowd();
}
function rain(n, from) { const e = $('sM').getBoundingClientRect(), X = (e.left + 10) * DPR, Y = (e.top + 8) * DPR; for (let i = 0; i < n; i++) coins.push({ x: from ? from.x : cv.width * (.2 + Math.random() * .6), y: from ? from.y : cv.height * (.45 + Math.random() * .25), X, Y, t: -i * .06, d: .75 }); }
function levelUp(l) { S.fx('up'); rain(10); const L = K.LEVELS[l], un = Object.values(B).filter(b => b.lv === l).map(b => b.n); setTimeout(() => S.say('t_level', 'Растём, мэр! Этак скоро и автобус пустят.', 't'), 900); if (city.mode !== 'mayor') return toast('Город вырос: ' + L.n, 'good'); sheet(L.n, `<div class="stack"><div style="display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:center"><div data-face="-1"></div><p style="margin:0"><b>Растём, мэр!</b><br>Этак скоро и автобус пустят.</p></div>${un.length ? `<p class="note" style="margin:0">Теперь можно строить: ${un.join(', ')}.</p>` : ''}<button class="btn w" data-do="close">Строим дальше</button></div>`); }

/* ================= таблички ================= */
function hud() {
  const c = city.cur; if (!c) return; const T = now(); cst = K.stats(c, T); const st = cst, lv = K.levelOf(c.top), nx = K.LEVELS[lv + 1];
  $('name').children[0].textContent = c.name; $('name').children[1].textContent = K.LEVELS[lv].n + (nx ? `, ${num(c.pop)} из ${nx.pop} жителей` : `, ${num(c.pop)} ${pl(c.pop, 'житель', 'жителя', 'жителей')}`); $('sM').textContent = short(c.money); $('sI').textContent = `+${num(st.income)} в час`; $('sP').textContent = num(c.pop); $('sPc').textContent = `из ${num(st.cap)} мест`; $('sH').textContent = Math.round(st.warm * 100) + '%'; $('sHc').textContent = 'тепло'; $('sC').textContent = Math.round(Math.min(1, st.cozy / st.want) * 100) + '%';
  const bad = (k, v) => document.querySelector(`[data-s=${k}]`).classList.toggle('bad', v); bad('people', st.cap < c.pop); bad('heat', st.warm < .85); bad('cozy', st.cozy < st.want * .6); const p = T % K.HOUR / K.HOUR; $('pay').firstElementChild.style.width = p * 100 + '%'; $('pay').title = 'Следующее поступление через ' + left(K.HOUR - T % K.HOUR); foot(); quest();
}
let footKey = '';
function foot() {
  const daily = city.mode === 'mayor' && city.cur.daily < K.dayOf(now()), k = [city.mode, mode && mode.k, mode && mode.b, mode && mode.ok, mode && mode.x, daily && K.dailyGift(city.cur, now()), mode && mode.b && !mode.i ? city.cur.money >= K.costOf(city.cur, mode.b) : 1, city.visit && city.visit.st].join(); if (k === footKey) return; footKey = k; const f = $('foot'), dl = $('daily'); dl.hidden = !daily || !!mode; if (daily) dl.innerHTML = `Обход города<small>раз в день +${num(K.dailyGift(city.cur, now()))}</small>`;
  if (city.mode === 'mayor') {
    if (mode && mode.k === 'land') f.innerHTML = `<div id="place"><div><b>Расчистить лес</b><small>Нажмите на участок с ценой</small></div><button class="btn g sm" data-do="unmode">Отмена</button></div>`;
    else if (mode) { const d = B[mode.b], mv = mode.k === 'move', co = mv ? 0 : K.costOf(city.cur, mode.b); f.innerHTML = `<div id="place"><div><b>${d.n}</b><small>${mode.x === undefined ? (d.s === 2 ? 'Нужен пустой квартал целиком' : 'Нажмите на зелёный участок') : mv ? 'Сюда?' : num(co) + ' из казны'}</small></div><button class="btn g sm" data-do="unmode">Отмена</button><button class="btn sm" data-do="put" ${mode.ok && city.cur.money >= co ? '' : 'disabled'}>${mv ? 'Сюда' : 'Строить'}</button></div>`; }
    else f.innerHTML = `<nav id="bar"><button class="sign" data-do="build">${ic('hammer')}Строить</button><button class="sign" data-do="people">${ic('people')}Жители</button><button class="sign inv" data-do="share">${ic('mail')}Позвать гостей</button></nav>`;
  } else if (city.mode === 'guest') ticket(f); else if (city.mode === 'intro') intro(f);
}
let qKey = '', qMin = false, qSaid = '';
function quest() {
  const e = $('quest'), c = city.cur, q = K.QUESTS[c.q]; if (city.mode !== 'mayor' || mode || !q || (q.pick && B[q.pick] && B[q.pick].lv > K.levelOf(c.top) && !q.ok(c))) { const lk = city.mode === 'mayor' && !mode && q; e.hidden = true; qKey = lk ? 'lock' : ''; return; }
  const ok = q.ok(c), k = q.id + ok + qMin; if (k === qKey) return; const neu = !qKey.startsWith(q.id); qKey = k; if (neu) qMin = false; const [a, n] = WHO[q.who]; e.hidden = false; e.className = qMin && !ok ? 'min' : '';
  e.innerHTML = `<div data-face="${a}" data-do="qtalk"></div><div><h3>${n}<small>+${num(q.r)}</small></h3><p>${ok ? 'Готово! Спасибо, мэр. Это в казну.' : esc(q.t)}</p></div><div class="goal"><span>${esc(q.goal)}</span>${ok ? `<button class="btn sm" data-do="qtake">Забрать ${num(q.r)}</button>` : `<button class="btn b sm" data-do="qgo">${q.pick === '@share' ? 'Позвать' : q.pick === '@land' ? 'Выбрать' : 'Показать'}</button>`}</div>`; faces(e);
  if (neu && qSaid !== q.id && !ok) { qSaid = q.id; S.say(q.id, q.t, q.who); } if (neu && !ok) { clearTimeout(quest.t); quest.t = setTimeout(() => { qMin = true; qKey = q.id; quest(); }, 16000); }
}
const faces = r => r.querySelectorAll('[data-face]').forEach(d => { const c = document.createElement('canvas'); c.width = c.height = 32; c.className = 'face'; c.getContext('2d').drawImage(A.portrait(+d.dataset.face).c, 0, 0); d.replaceWith(c); if (d.dataset.do) c.dataset.do = d.dataset.do; });
const pics = r => r.querySelectorAll('[data-pic]').forEach(d => { const [k, l, i] = d.dataset.pic.split(','), s = A.building(k, +l || 1, sea, +i || 0), y = Math.max(0, s.top - 2), c = document.createElement('canvas'); let x0 = s.w, x1 = 0; for (let j = 0; j < s.d.length; j++) if (s.d[j] >>> 24 === 255) { const x = j % s.w; if (x < x0) x0 = x; if (x > x1) x1 = x; } x0 = Math.max(0, x0 - 1); c.width = x1 - x0 + 2; c.height = s.h - y; c.getContext('2d').drawImage(s.c, -x0, -y); d.append(c); });
function toast(s, k = '') { const d = document.createElement('div'); d.className = k; d.textContent = s; const t = $('toast'); while (t.children.length > 2) t.firstChild.remove(); t.append(d); setTimeout(() => d.remove(), 4200); }
let onSheet = null;
function sheet(title, html, extra = '') { $('modal').innerHTML = `<div id="veil"><section id="sheet" role="dialog" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="x" data-do="close" aria-label="Закрыть">✕</button></header>${extra}<div class="in">${html}</div></section></div>`; faces($('modal')); pics($('modal')); }
const close = () => { $('modal').innerHTML = ''; onSheet = null; };

/* ---- стройка ---- */
let tab = 'home';
const fxOf = (b, l) => { const d = B[b], m = K.UP_MUL[l - 1], r = v => Math.round(v * m), o = []; if (d.cap) o.push(`${r(d.cap)} ${pl(r(d.cap), 'место', 'места', 'мест')}`); if (d.j) o.push(`${r(d.j)} раб. мест по ${d.p}`); if (d.w) o.push(`тепло +${r(d.w)}`); if (d.c) o.push(`уют +${r(d.c)}`); if (d.g) o.push(`подарки +${d.g * (1 + (l - 1) * .5)}%`); if (d.h) o.push(`просит тепла ${r(d.h)}`); return o; };
function buildSheet() {
  const c = city.cur, lv = K.levelOf(c.top), list = Object.entries(B).filter(([, d]) => d.cat === tab), cats = [['home', 'home'], ['work', 'work'], ['heat', 'heat'], ['cozy', 'cozy'], ['land', 'land']];
  const tabs = `<div class="tabs">${cats.map(([k, i]) => `<button data-tab="${k}" aria-pressed="${tab === k}">${ic(i)}${K.CATS[k] || 'Земля'}</button>`).join('')}</div>`, st = cst;
  const tip = tab === 'home' ? `Жителей ${c.pop}, мест ${st.cap}. Без дома человек не работает.` : tab === 'work' ? `Без работы ${Math.max(0, st.housed - st.busy)}, свободных мест ${Math.max(0, st.places - st.busy)}. Работа приносит главный доход.` : tab === 'heat' ? `Домам нужно ${st.need}, есть ${st.heat}. В холоде доход падает.` : tab === 'cozy' ? `Уюта ${st.cozy}, хочется ${st.want}. Чем уютнее, тем щедрее налоги.` : '';
  const full = k => { const d = B[k]; for (const q of c.bl) { const [x, y] = q.split(',').map(Number); for (let i = 0; i < 3 - d.s; i++) for (let j = 0; j < 3 - d.s; j++) if (K.canPlace(c, k, x * 3 + 1 + i, y * 3 + 1 + j)) return false; } return true; };
  const body = tab === 'land' ? `<p class="note">Вокруг города лес. Расчистите квартал, и на нём поместятся четыре маленьких дома или один большой.</p><button class="btn w" data-do="landmode">Расчистить квартал за ${num(K.landCost(c))}</button>` :
    `<p class="note" style="margin-top:0">${tip}</p><div class="cards">${list.map(([k, d]) => { const lock = lv < d.lv, mx = d.max && K.count(c, k) >= d.max, co = K.costOf(c, k), no = !lock && !mx && full(k); return `<button class="card ${lock || mx || co > c.money ? 'off' : ''}" data-build="${k}" ${lock || mx ? 'disabled' : ''}><span class="pic" data-pic="${k},1"></span><span><b>${d.n}</b><em>${lock ? `Откроется, когда будет «${K.LEVELS[d.lv].n}»: ${K.LEVELS[d.lv].pop} ${pl(K.LEVELS[d.lv].pop, 'житель', 'жителя', 'жителей')}` : mx ? 'Уже стоит, второй не нужен' : no ? (d.s === 2 ? 'Нет пустого квартала, расчистите лес' : 'Нет места, расчистите лес') : d.d}</em><span class="ef">${fxOf(k, 1).map(s => `<span>${s}</span>`).join('')}</span></span>${lock || mx ? '<span></span>' : `<span class="pr">${ic('coin')}${short(co)}</span>`}</button>`; }).join('')}</div>`;
  const sc = document.querySelector('#sheet .in'); const top = onSheet === 'build' && sc && buildSheet.t === tab ? sc.scrollTop : 0; sheet('Строить', body, tabs); onSheet = 'build'; buildSheet.t = tab; if (top) document.querySelector('#sheet .in').scrollTop = top;
}
function startBuild(k) {
  const c = city.cur, d = B[k]; if (c.money < K.costOf(c, k)) { noMoney(K.costOf(c, k)); return; } close(); mode = { k: 'build', b: k }; let best = null, bd = 1e9; const a = (cam.x / 32 + cam.y / 16) / 2, b2 = (cam.y / 16 - cam.x / 32) / 2;
  for (const q of c.bl) { const [x, y] = q.split(',').map(Number); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const X = x * 3 + 1 + i, Y = y * 3 + 1 + j; if (K.canPlace(c, k, X, Y)) { const dd = Math.hypot(X + d.s / 2 - a, Y + d.s / 2 - b2); if (dd < bd) { bd = dd; best = [X, Y]; } } } }
  if (!best) { mode = { k: 'land' }; toast(d.s === 2 ? 'Нужен пустой квартал. Расчистите лес!' : 'Свободных участков нет. Расчистите лес!', 'no'); aimLand(); } else { mode.x = best[0]; mode.y = best[1]; mode.ok = true; aim = { x: wx(best[0] + d.s / 2, best[1] + d.s / 2), y: wy(best[0] + d.s / 2, best[1] + d.s / 2) + 20 }; } $('quest').hidden = true; hud();
}
const aimLand = () => { const a = (cam.x / 32 + cam.y / 16) / 2, b = (cam.y / 16 - cam.x / 32) / 2, q = claims().sort((p, r) => Math.hypot(p[0] * 3 + 2 - a, p[1] * 3 + 2 - b) - Math.hypot(r[0] * 3 + 2 - a, r[1] * 3 + 2 - b))[0]; if (q) aim = { x: wx(q[0] * 3 + 2, q[1] * 3 + 2), y: wy(q[0] * 3 + 2, q[1] * 3 + 2) }; };
function noMoney(c) { S.fx('no'); toast(`Не хватает ${num(c - city.cur.money)}. Каждый час в казну приходит ${num(cst.income)}`, 'no'); S.say('l_nomoney', 'Мэр, на это денег нет. Я проверил. Дважды.', 'l'); }
const WHY = { money: 'Не хватает монет', level: 'Город ещё не дорос', place: 'Сюда не встанет', max: 'Больше нельзя' };
function put() {
  if (!mode) return; const c = city.cur, m = mode; if (m.k === 'move') { const r = act({ t: 'move', i: m.i, x: m.x, y: m.y }); if (r) return toast(WHY[r], 'no'); S.fx('place'); mode = null; return hud(); }
  const co = K.costOf(c, m.b), r = act({ t: 'build', k: m.b, x: m.x, y: m.y }); if (r === 'money') return noMoney(co); if (r) return toast(WHY[r], 'no'); S.fx('place'); setTimeout(() => S.fx('knock'), 200); const z = B[m.b].s; fly(wx(m.x + z / 2, m.y + z / 2), wy(m.x + z / 2, m.y + z / 2) - 20, '-' + num(co), '#ffb0a6'); mode = null; hud();
}
function houseSheet(b) {
  const c = city.cur, d = B[b.k], me = city.mode === 'mayor', T = now(), lv = K.levelOf(c.top), up = K.upCost(b), ul = K.upLevel(b), w = b.d > T;
  sheet(d.n + (b.l > 1 ? ` ${b.l} ур.` : ''), `<div class="stack"><div class="card" style="grid-template-columns:110px 1fr"><span class="pic" style="width:110px;height:110px" data-pic="${b.k},${b.l},${b.i}"></span><span><em style="font-size:14.5px">${d.d}</em><span class="ef">${fxOf(b.k, b.l).map(s => `<span>${s}</span>`).join('')}</span>${w ? `<em style="margin-top:6px">${b.u ? 'Улучшается' : 'Строится'}: ещё ${left(b.d - T)}</em>` : ''}</span></div>${me ? `${b.l < 3 ? `<button class="btn w" data-up="${b.i}" ${w || lv < ul ? 'disabled' : ''}>${lv < ul ? `Улучшить можно, когда будет «${K.LEVELS[ul].n}»` : `Улучшить за ${num(up)}`}</button><p class="note" style="margin:-2px 0 0">Станет: ${fxOf(b.k, b.l + 1).join(', ')}</p>` : '<p class="note" style="margin:0">Лучше уже некуда.</p>'}<div class="two"><button class="btn g" data-move="${b.i}">Перенести</button><button class="btn r" data-sell="${b.i}">Снести</button></div>` : ''}</div>`);
}
function stationSheet() {
  const c = city.cur, me = city.mode === 'mayor', lv = K.levelOf(c.top), co = K.ST_COST[c.st], h = K.ST_HOURS[c.st - 1]; sheet('Вокзал', `<div class="stack"><div class="card" style="grid-template-columns:130px 1fr"><span class="pic" style="width:130px;height:100px" data-pic="station,${c.st}"></span><span><em style="font-size:14.5px">Сюда приезжают гости по ссылке. А раз в ${h} ${pl(h, 'час', 'часа', 'часов')} поезд привозит и случайного переселенца, если есть свободное жильё и уют.</em></span></div>${me ? c.st < 5 ? `<button class="btn w" data-do="station" ${lv < c.st ? 'disabled' : ''}>${lv < c.st ? `Улучшить можно, когда будет «${K.LEVELS[c.st].n}»` : `Улучшить за ${num(co)}`}</button><p class="note" style="margin:-2px 0 0">Поезд будет ходить каждые ${K.ST_HOURS[c.st]} ${pl(K.ST_HOURS[c.st], 'час', 'часа', 'часов')}.</p>` : '<p class="note" style="margin:0">Чаще поезда уже не бегают.</p>' : ''}<p class="note" style="margin:0">Гостей за всё время: ${num(c.gt)}</p></div>`);
}
function statSheet() {
  const c = city.cur, st = cst, T = now(), row = (i, t, v, n, bad) => `<div class="${bad ? 'bad' : ''}">${ic(i)}<span>${t}<small>${n}</small></span><b>${v}</b></div>`;
  sheet('Как дела в городе', `<div class="tbl">${row('coin', 'Доход в час', '+' + num(st.income), `Следующее поступление через ${left(K.HOUR - T % K.HOUR)}, даже если игра закрыта`)}${row('home', 'Жильё', `${num(st.housed)}/${num(c.pop)}`, st.cap < c.pop ? `${c.pop - st.cap} ${pl(c.pop - st.cap, 'человек ночует', 'человека ночуют', 'человек ночуют')} на вокзале. Нужны дома` : `Свободно мест: ${num(st.cap - c.pop)}`, st.cap < c.pop)}${row('work', 'Работа', `${num(st.busy)}/${num(st.places)}`, st.housed > st.busy ? `Без работы: ${num(st.housed - st.busy)}. Стройте лавки и фабрики` : st.places > st.busy ? `Не хватает людей: ${num(st.places - st.busy)}. Зовите гостей` : 'Все при деле', st.housed > st.busy)}${row('heat', 'Тепло', `${num(st.heat)}/${num(st.need)}`, st.warm < 1 ? 'Не хватает. Из-за холода доход ниже' : 'Всем тепло', st.warm < 1)}${row('cozy', 'Уют', `${num(st.cozy)}/${num(st.want)}`, `Настроение ${st.mood}%. Оно умножает доход`, st.cozy < st.want)}${row('gift', 'Подарок гостя', '+' + num(st.gift), 'Столько привезёт следующий, кто зайдёт по ссылке')}</div><p class="note">Всего заработано: ${num(c.earned)}. Гостей по ссылке: ${num(c.gt)}.</p>`);
}
function peopleSheet() {
  const c = city.cur, me = city.mode === 'mayor', r = c.res.slice().reverse().slice(0, 120), day = t => { const d = K.dayOf(now()) - K.dayOf(t); return d <= 0 ? 'сегодня' : d === 1 ? 'вчера' : d + ' ' + pl(d, 'день', 'дня', 'дней') + ' назад'; };
  sheet(`Жители: ${num(c.pop)}`, `<div class="lst">${r.map(p => `<div class="man"><span data-face="${p.a}"></span><span><b>${esc(p.n)}</b><small>${K.jobFor(p.a)}, ${p.g ? 'гость по ссылке, ' : ''}${day(p.t)}</small></span>${me && p.a >= 0 ? `<button data-ren="${p.t}|${p.a}">Имя</button>` : '<span></span>'}</div>`).join('')}</div>${c.pop > r.length ? `<p class="note">И ещё ${num(c.pop - r.length)}, всех не упомнишь.</p>` : ''}`);
}
function shareSheet() {
  const c = city.cur, st = cst; sheet('Позвать гостей', `<div class="stack"><p style="margin:0">Отправьте ссылку кому угодно. Человек просто откроет её, и в городе станет на одного жителя больше.</p><div class="tbl" style="margin:0"><div>${ic('man')}<span>Новый житель<small>С именем, работой и шапкой</small></span><b>+1</b></div><div>${ic('coin')}<span>Подарок в казну<small>Растёт вместе с доходом города</small></span><b>+${num(st.gift)}</b></div><div>${ic('clock')}<span>Раз в сутки<small>С одного телефона засчитывается один раз в день</small></span><b></b></div></div>${city.rev ? `<input class="f" readonly value="${esc(link())}" aria-label="Ссылка на город"><div class="two"><button class="btn g" data-do="copy">Копировать</button><button class="btn" data-do="send">Отправить</button></div>` : '<p class="note" style="margin:0">Город ещё не в сети, поэтому ссылки пока нет. Она появится здесь сама, как только заработает общая база.</p>'}</div>`);
}
const invite = () => `Я строю город «${city.cur.name}». Открой ссылку, станешь жителем и привезёшь подарок в казну. Заходить можно каждый день!`;
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Ссылка скопирована', 'good'); return 1; } catch (e) { toast('Скопируйте ссылку из поля вручную'); } }
function setSheet() {
  const o = S.opts(), sw = (k, t) => `<button class="sw" data-sw="${k}" aria-pressed="${!!o[k]}">${t}<u></u></button>`, me = city.mode === 'mayor', my = LS.get('my', []);
  sheet('Настройки', `${me ? `<label class="note" style="display:block;margin:0 0 6px">Название города</label><div style="display:grid;grid-template-columns:1fr auto;gap:8px;margin-bottom:12px"><input class="f" id="cn" maxlength="18" value="${esc(city.cur.name)}"><button class="btn b" data-do="rename">Сохранить</button></div>` : ''}${sw('s', 'Звуки')}${sw('v', 'Голоса жителей')}${sw('m', 'Музыка')}${me && city.rev ? `<h3 style="font-size:18px;margin:18px 0 4px">Ключ мэра</h3><p class="note" style="margin-top:0">По этой ссылке можно строить и тратить казну: для второго мэра или другого телефона. Сохраните её и себе: если стереть данные браузера, город вернётся только по ней. Гостям её не давайте.</p><button class="btn g w" data-do="keylink">Копировать ключ мэра</button>` : ''}${my.length > 1 || !me ? `<h3 style="font-size:18px;margin:18px 0 8px">Мои города</h3><div class="stack">${my.map(c => `<a class="btn g" style="text-decoration:none;text-align:center" href="${esc(link(c.id))}">${esc(c.name || c.id)}</a>`).join('')}</div>` : ''}<h3 style="font-size:18px;margin:18px 0 8px">Ещё один город</h3><button class="btn g w" data-do="newcity">Основать новый</button><p class="note" style="margin-top:18px">Город, жители и музыка сделаны кодом, без готовых картинок.${S.VOICE.size ? ' Голоса озвучены в ElevenLabs (elevenlabs.io).' : ''}</p>`);
}
function manSheet(r) { const w = { [-1]: [['t_tap1', 'Тихо. Клюёт.'], ['t_tap2', 'Рыба сегодня умная пошла. Вчерашняя глупее была.']], [-2]: [['m_tap1', 'Письма есть, а почтового ящика нет. Ничего, я громко кричу.']], [-3]: [['l_tap1', 'Если что-то гудит, это не я. Это напряжение.']], [-4]: [['n_tap1', 'А вы знали, что наш олень умеет улыбаться? Только он стесняется.']] }[r.a], who = { [-1]: 't', [-2]: 'm', [-3]: 'l', [-4]: 'n' }[r.a] || 'g', p = w ? w[Math.random() * w.length | 0] : ['', phrase({})]; S.say(p[0], p[1], who); const m = men.find(m => m.r === r); if (m) { m.b = { s: p[1].length > 38 ? r.n : p[1], t: 5 }; m.w = 4; } sheet(r.n, `<div style="display:grid;grid-template-columns:96px 1fr;gap:14px;align-items:center"><div data-face="${r.a}"></div><div><p style="margin:0 0 6px;font-size:17px">${esc(p[1])}</p><p class="note" style="margin:0">${K.jobFor(r.a)}${r.g ? ', приехал по ссылке' : ''}</p></div></div>`); const f = document.querySelector('#sheet .face'); if (f) f.style.cssText = 'width:96px;height:96px'; }

/* ---- гость ---- */
const dev = () => { let d = LS.get('dev', ''); if (!/^[a-z0-9]{20}$/.test(d)) { d = N.rid(20); LS.set('dev', d); } return d; };
function ticket(f) {
  const v = city.visit; if (!v) return void (f.innerHTML = ''); const nn = city.cur.pop + 1;
  if (v.st === 'ticket') { f.innerHTML = `<div id="ticket"><div class="hd"><div><h2>Билет в один конец</h2><small>${esc(city.cur.name)}, северное направление</small></div><div class="no">№${nn}</div></div><div class="me"><canvas width="32" height="32"></canvas><div><input class="f" maxlength="18" value="${esc(v.n)}" aria-label="Имя жителя"><button class="dice" data-do="dice">Другое лицо и имя</button></div></div><button class="btn w" data-do="arrive">Приехать (<span id="cd">${v.cd}</span>)</button></div>`; const c = f.querySelector('canvas'); c.getContext('2d').drawImage(A.portrait(v.a).c, 0, 0); const i = f.querySelector('input'); i.addEventListener('focus', () => v.hold = 1); i.addEventListener('blur', () => v.hold = 0); i.addEventListener('input', () => { v.n = i.value; }); i.addEventListener('keydown', e => e.key === 'Enter' && arrive()); }
  else { const t = { go: ['Поезд подходит...', 'Встречайте на вокзале.'], done: [`Вы теперь житель №${v.no || ''}`, `${esc(v.n)}, ${K.jobFor(v.a)}. Подарок городу: ${num(v.gift || 0)}. Приходите завтра, привезёте друга.`], again: ['Сегодня вы уже были', 'Приходите завтра: приедет ещё один житель и новый подарок.'], err: ['Поезд задержался', 'Нет связи с городом. Попробуйте ещё раз.'] }[v.st]; f.innerHTML = `<div id="ticket"><div class="hd"><div><h2>${t[0]}</h2><small>${t[1]}</small></div></div><div class="stack">${v.st === 'err' ? '<button class="btn w" data-do="arrive">Ещё раз</button>' : v.st === 'go' ? '' : `<button class="btn w" data-do="sendon">Позвать ещё кого-нибудь</button><button class="btn g w" data-do="newcity">${LS.get('my', []).length ? 'В мой город' : 'Построить свой город'}</button>`}</div></div>`; }
}
const dice = () => { const a = Math.random() * 99990 | 0; Object.assign(city.visit, { a, n: K.nameFor(a) }); footKey = ''; foot(); S.fx('tap'); };
async function arrive(quiet) {
  const v = city.visit; if (!v || v.busy || !['ticket', 'err'].includes(v.st)) return; v.busy = 1; v.st = 'go'; clearInterval(v.tm); v.n = K.cleanName(v.n) || K.nameFor(v.a); v.gid = N.rid(16); if (!quiet) { document.activeElement && document.activeElement.blur(); foot(); } const d = K.dayOf(now());
  LS.set('vis.' + city.id, { d, n: v.n, a: v.a, try: 1 });
  try { await N.patch({ [`c/${city.id}/g/${v.gid}`]: { n: v.n, a: v.a, t: N.TS, v: dev() }, [`v/${city.id}/${dev()}`]: { d, t: N.TS, g: v.gid } }, quiet); LS.set('vis.' + city.id, { d, n: v.n, a: v.a }); const st = cst || K.stats(city.cur, now()); v.gift = st.gift; v.no = city.cur.pop + 1; city.raw[v.gid] = { n: v.n, a: v.a, t: Math.floor(now()) }; aim = { x: wx(6, 0), y: wy(6, 0) + 60 }; second(); setTimeout(() => S.say('m_welcome', 'Добро пожаловать! Чай горячий, сугробы свежие. Оставайтесь!', 'm'), 3200); setTimeout(() => { v.st = 'done'; footKey = ''; foot(); }, 4200); }
  catch (e) { if (e.code === 'denied') { LS.set('vis.' + city.id, { d, n: v.n, a: v.a }); v.st = 'again'; S.say('m_again', 'Сегодня вы у нас уже были. Приходите завтра, как раз пирог остынет.', 'm'); } else { v.st = 'err'; LS.set('vis.' + city.id, null); } footKey = ''; foot(); } v.busy = 0;
}
addEventListener('pagehide', () => { if (city.visit && city.visit.st === 'ticket') arrive(true); });
function startGuest() {
  city.mode = 'guest'; const L = LS.get('vis.' + city.id, null), a = Math.random() * 99990 | 0; city.visit = { a, n: K.nameFor(a), cd: 25, st: 'ticket' };
  if (L && L.d >= K.dayOf(now()) && !L.try) { Object.assign(city.visit, { st: 'again', n: L.n, a: L.a }); setTimeout(() => S.say('m_again', '', 'm'), 600); }
  else { city.visit.tm = setInterval(() => { const v = city.visit; if (v.st !== 'ticket') return clearInterval(v.tm); if (v.hold || document.hidden) return; if (--v.cd <= 0) return arrive(); const e = $('cd'); if (e) e.textContent = v.cd; }, 1000); }
  aim = null; cam = { x: wx(4.6, 2.6), y: wy(4.6, 2.6) + 40 }; clampCam(); setInterval(async () => { if (document.hidden) return; try { const t = await N.get(`/c/${city.id}`); if (t && t.s) { if (t.s.rev !== city.rev) adopt(t); else { const own = city.visit.gid && city.raw[city.visit.gid]; city.raw = t.g || {}; if (own && !city.raw[city.visit.gid]) city.raw[city.visit.gid] = own; } } } catch (e) { } }, 45000);
}
/* ---- начало ---- */
function intro(f) { f.innerHTML = `<div id="hello"><h1>Заходинск</h1><div class="box"><p>${city.lost ? 'Такого города не нашлось. Зато можно основать свой!' : 'Город, который растёт, когда в него заходят. Казна пополняется каждый час, а каждый гость по ссылке остаётся жить.'}</p><label class="note" style="margin:0" for="nn">Как назовём город?</label><input class="f" id="nn" maxlength="18" value="Заходинск"><button class="btn w" data-do="found">Основать город</button></div></div>`; }
function found() {
  const n = K.cleanName($('nn').value); if (!n) { toast('Придумайте другое название, буквами', 'no'); return S.fx('no'); } S.start(); S.fx('up'); city.id = N.rid(7); city.key = N.rid(24); city.rev = 0; city.base = K.newCity(n, now()); city.cur = clone(city.base); city.raw = {}; city.pend = []; city.seen = new Set(); city.abs = new Set(); men = []; mine(city.id, { key: city.key, name: n }); history.replaceState(null, '', link()); startMayor(); commit(); setTimeout(() => callTrain(), 2500);
}
function startMayor() { city.mode = 'mayor'; footKey = ''; $('ui').classList.remove('intro'); show(true); syncWorld(); cam = { x: wx(3.4, 3.4), y: wy(3.4, 3.4) + 18 }; clampCam(); netNote(); hud(); }
const show = v => ['top', 'stat', 'pay'].forEach(i => $(i).hidden = !v);
function away(rep, ms) {                                     // что случилось, пока мэра не было
  if (!rep || (!rep.hours && !rep.guests.length)) return; const g = rep.guests, c = city.cur, r = (i, t, v, n) => `<div>${ic(i)}<span>${t}<small>${n}</small></span><b>${v}</b></div>`;
  sheet('Пока вас не было', `<div class="stack"><div style="display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:center"><div data-face="-2"></div><p style="margin:0">Мэр, докладываю. Прошло ${left(ms)}, все живы, чайник горячий.</p></div><div class="tbl" style="margin:0">${rep.coins ? r('coin', 'Доход города', '+' + num(rep.coins), `За ${rep.hours} ${pl(rep.hours, 'час', 'часа', 'часов')}`) : ''}${g.length ? r('man', 'Гости по ссылке', '+' + g.length, esc(g.slice(-4).map(x => x.n).join(', ')) + (g.length > 4 ? ' и другие' : '')) : ''}${g.length ? r('gift', 'Подарки от гостей', '+' + num(rep.gifts), 'Уже в казне') : ''}${rep.settlers ? r('people', 'Переселенцы', '+' + rep.settlers, 'Приехали поездом сами') : ''}</div><button class="btn w" data-do="take">Принято</button></div>`);
}
async function boot() {
  const c = LS.get('opt', null); if (c) S.set(c); size(); N.sync(); let id = (params.get('c') || '').replace(/[^a-z0-9]/g, '').slice(0, 12); const h = new URLSearchParams(location.hash.slice(1)), key = h.get('m'), my = LS.get('my', []);
  if (!id && my.length) id = my[my.length - 1].id; if (id && key && /^[a-z0-9]{24}$/.test(key)) { try { if (await N.get(`/p/${id}/${key}`)) { mine(id, { key }); toast('Вы теперь тоже мэр этого города', 'good'); } } catch (e) { toast('Ключ мэра не подошёл', 'no'); } history.replaceState(null, '', link(id)); }
  const me = id && LS.get('my', []).find(x => x.id === id && x.key), demo = () => { city.cur = K.newCity('Заходинск', now()); city.cur.b.push({ i: 2, k: 'sauna', x: 5, y: 1, l: 1, d: 0 }, { i: 3, k: 'bakery', x: 1, y: 4, l: 1, d: 0 }, { i: 4, k: 'duplex', x: 4, y: 4, l: 1, d: 0 }, { i: 5, k: 'lamp', x: 5, y: 2, l: 1, d: 0 }, { i: 6, k: 'snowman', x: 2, y: 5, l: 1, d: 0 }); };
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); dark = darkness();
  if (id) {
    city.id = id; let t = null, err = null; try { t = await N.get(`/c/${id}`); } catch (e) { err = e; } if (me) {
      city.key = me.key; const L = LS.get('c.' + id, null); if (t && t.s) { city.raw = t.g || {}; city.base = JSON.parse(t.s.j); city.rev = t.s.rev; city.abs = absOf(t.s.abs); city.online = true; if (L && L.pend) city.pend = L.pend; } else if (L) { city.base = L.s; city.rev = L.rev; city.pend = L.pend || []; city.abs = new Set(L.abs || []); }
      if (city.base) { const seen = LS.get('seen.' + id, 0), rep = rebuild(seen); startMayor(); if (city.online) live(); if (!city.rev || city.pend.length) commitSoon(300); if (err) netNote(1); if (rep.up) setTimeout(() => toast('Город вырос: ' + K.LEVELS[rep.up].n, 'good'), 1500); away(rep, now() - (seen || city.base.t)); requestAnimationFrame(loop); return; }
    } else if (t && t.s) { adopt(t); show(true); syncWorld(); startGuest(); hud(); requestAnimationFrame(loop); return; } city.lost = !err; city.id = null;
  }
  demo(); city.mode = 'intro'; show(false); syncWorld(); cam = { x: wx(3.2, 3.2), y: wy(3.2, 3.2) + 60 }; clampCam(); hud(); requestAnimationFrame(loop);
}

/* ================= нажатия ================= */
const DO = {
  close, build: () => buildSheet(), people: () => peopleSheet(), share: () => { shareSheet(); }, unmode: () => { mode = null; qKey = ''; hud(); }, put, found, dice, arrive: () => arrive(), landmode: () => { close(); mode = { k: 'land' }; aimLand(); hud(); },
  daily: () => { const g = K.dailyGift(city.cur, now()); if (!act({ t: 'daily' })) { S.fx('coins'); rain(10, { x: cv.width * .8, y: cv.height * .25 }); toast(`Обошли город. В казну +${num(g)}`, 'good'); } },
  qgo: () => { const q = K.QUESTS[city.cur.q]; if (q.pick === '@share') shareSheet(); else if (q.pick === '@land') { if (city.cur.money < K.landCost(city.cur)) noMoney(K.landCost(city.cur)); else DO.landmode(); } else { tab = B[q.pick].cat; startBuild(q.pick); } },
  qtake: () => { const q = K.QUESTS[city.cur.q]; if (!act({ t: 'quest', id: q.id })) { S.fx('coins'); rain(8, { x: cv.width * .7, y: cv.height * .8 }); toast(`Награда: +${num(q.r)}`, 'good'); if (city.cur.res.some(r => r.a === -4) && !men.some(m => m.a === -4)) { const r = city.cur.res.find(r => r.a === -4); named.add(r.a + '/' + r.t); callTrain({ r }); } hud(); } },
  qtalk: () => { const q = K.QUESTS[city.cur.q]; if (!q) return; S.say(q.id, q.t, q.who); if (qMin) { qMin = false; qKey = q.id; quest(); } },
  station: () => { const c = K.ST_COST[city.cur.st], r = act({ t: 'station' }); if (r === 'money') return noMoney(c); if (r) return toast(WHY[r], 'no'); S.fx('done'); close(); toast('Вокзал подрос, поезда ходят чаще', 'good'); },
  copy: () => { copy(link()); act({ t: 'shared' }); }, send: async () => { act({ t: 'shared' }); if (navigator.share) { try { await navigator.share({ title: city.cur.name, text: invite(), url: link() }); } catch (e) { } } else copy(invite() + ' ' + link()); },
  sendon: async () => { const t = `Я теперь живу в городе «${city.cur.name}». Открой ссылку и приезжай тоже!`; if (navigator.share) { try { await navigator.share({ title: city.cur.name, text: t, url: link() }); } catch (e) { } } else copy(t + ' ' + link()); },
  keylink: () => copy(link() + '#m=' + city.key), rename: () => { const r = act({ t: 'name', n: $('cn').value }); if (r) return toast('Такое название не подойдёт', 'no'); mine(city.id, { name: city.cur.name }); close(); toast('Город переименован', 'good'); },
  newcity: () => { const m = LS.get('my', []); if (city.mode === 'guest' && m.length) return location.assign(link(m[m.length - 1].id)); close(); city.mode = 'intro'; city.lost = false; city.visit = null; if (stop) { stop(); stop = null; } city.key = null; show(false); $('quest').hidden = true; $('net').hidden = true; footKey = ''; hud(); },
  take: () => { close(); S.start(); S.fx('coins'); rain(12); setTimeout(() => S.say('m_tax', 'Казна пополнилась! Я пересчитала. Два раза.', 'm'), 500); },
};
addEventListener('click', e => {
  S.start(); if (e.target.id === 'veil') return close(); const t = e.target.closest('button,[data-do]'); if (!t || t.disabled) return; const d = t.dataset;
  if (t.id === 'gear') { S.fx('tap'); return setSheet(); } if (t.id === 'name' || d.s) { S.fx('tap'); return statSheet(); }
  if (d.do && DO[d.do]) { S.fx('tap'); return DO[d.do](); } if (d.tab) { tab = d.tab; S.fx('tap'); return buildSheet(); } if (d.build) return startBuild(d.build);
  if (d.up) { const b = city.cur.b.find(b => b.i === +d.up), co = b && K.upCost(b), r = act({ t: 'up', i: +d.up }); if (r === 'money') return noMoney(co); if (r) return toast(WHY[r], 'no'); S.fx('knock'); close(); return; }
  if (d.move) { const b = city.cur.b.find(b => b.i === +d.move); close(); mode = { k: 'move', i: b.i, b: b.k, l: b.l, x: b.x, y: b.y, ok: true }; $('quest').hidden = true; return hud(); }
  if (d.sell) { const b = city.cur.b.find(b => b.i === +d.sell); if (!d.sure) { d.sure = 1; t.textContent = `Точно? Вернётся ${num(K.costOf({ b: city.cur.b.filter(x => x !== b) }, b.k) / 2)}`; return; } act({ t: 'sell', i: b.i }); S.fx('tree'); return close(); }
  if (d.ren) { const [at, a] = d.ren.split('|').map(Number), r = city.cur.res.find(r => r.t === at && r.a === a); sheet('Как зовут жителя?', `<div class="stack"><input class="f" id="rn" maxlength="18" value="${esc(r.n)}"><button class="btn w" data-rensave="${d.ren}">Сохранить</button></div>`); return; }
  if (d.rensave) { const [at, a] = d.rensave.split('|').map(Number), r = act({ t: 'rename', at, a, n: $('rn').value }); if (r) return toast('Такое имя не подойдёт', 'no'); crowd(); return peopleSheet(); }
  if (d.sw) { const o = S.opts(), v = o[d.sw] ? 0 : 1; S.set({ [d.sw]: v }); LS.set('opt', S.opts()); t.setAttribute('aria-pressed', !!v); S.fx('tap'); }
});
const pts = new Map(); let down = null, pin = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); aim = null; if (pts.size === 1) down = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, mv: false }; else { const [a, b] = [...pts.values()]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: Z }; if (down) down.mv = true; } });
cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && pin) { const [a, b] = [...pts.values()], z = pin.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pin.d; if (Math.round(z) !== Z) setZoom(z); return; } if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 7) down.mv = true; if (down.mv) { cam.x = down.cx - dx * DPR / Z; cam.y = down.cy - dy * DPR / Z; clampCam(); } });
const upP = e => { const d = down; pts.delete(e.pointerId); if (pts.size === 0) { down = null; pin = 0; if (d && !d.mv && e.type === 'pointerup') tap(e.clientX, e.clientY); } else if (pts.size === 1) { const [a] = [...pts.values()]; down = { x: a[0], y: a[1], cx: cam.x, cy: cam.y, mv: true }; } };
cv.addEventListener('pointerup', upP); cv.addEventListener('pointercancel', upP); cv.addEventListener('wheel', e => { e.preventDefault(); setZoom(Z + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
function tap(px, py) {
  S.start(); if (city.mode === 'intro') return; const X = px * DPR / Z, Y = py * DPR / Z, W = lo.width, H = lo.height, fx = cam.x - W / 2 - Math.floor(cam.x - W / 2), fy = cam.y - H / 2 - Math.floor(cam.y - H / 2), x = X + fx, y = Y + fy, gx = (x + Math.floor(cam.x - W / 2)) / 32, gy = (y + Math.floor(cam.y - H / 2)) / 16, tx = (gx + gy) / 2, ty = (gy - gx) / 2, c = city.cur;
  if (mode) { const ix2 = Math.floor(tx), iy = Math.floor(ty), bx = Math.floor(tx / 3), by = Math.floor(ty / 3); if (mode.k === 'land') { if (K.canClear(c, bx, by)) clear(bx, by); return; } const z = B[mode.b].s, me = mode.i && c.b.find(b => b.i === mode.i); let p = z === 2 ? [bx * 3 + 1, by * 3 + 1] : [ix2, iy]; if (K.canPlace(c, mode.b, p[0], p[1], me)) { mode.x = p[0]; mode.y = p[1]; mode.ok = true; S.fx('tap'); hud(); } else S.fx('no'); return; }
  if (parcel) { const q = hits.find(h => h.b && h.b.k === 'parcel'); if (q && x > q.X - 12 && x < q.X + q.s.w + 12 && y > q.Y - 22 && y < q.Y + q.s.h + 10) { const g = K.parcelGift(c, now()); if (!act({ t: 'parcel' })) { S.fx('coins'); fly(wx(parcel.x, parcel.y), wy(parcel.x, parcel.y) - 24, '+' + num(g)); rain(5, { x: px * DPR, y: py * DPR }); } parcel = null; pnext = 80 + Math.random() * 100; return; } }
  for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (h.man) { if (Math.abs(h.X - x) < 9 && Math.abs(h.Y - y) < 14) { S.fx('tap'); return manSheet(h.man.r); } continue; } const a = Math.floor(x - h.X), b = Math.floor(y - h.Y); if (a < 0 || b < 0 || a >= h.s.w || b >= h.s.h || (h.s.d[b * h.s.w + a] >>> 24) < 200) continue; S.fx('tap'); if (h.b.k === 'station') return stationSheet(); if (h.b.k === 'fisher') return manSheet(c.res[0]); if (h.b.k === 'parcel') return; return houseSheet(h.b); }
  if (city.mode === 'mayor') { const bx = Math.floor(tx / 3), by = Math.floor(ty / 3); if (K.canClear(c, bx, by) && !openAt(Math.floor(tx), Math.floor(ty), blocks())) { mode = { k: 'land' }; S.fx('tap'); return hud(); } if (K.isLot(c, Math.floor(tx), Math.floor(ty))) { S.fx('tap'); buildSheet(); } }
}
function clear(x, y) { const co = K.landCost(city.cur), r = act({ t: 'land', x, y }); if (r === 'money') return noMoney(co); if (r) return toast(WHY[r], 'no'); S.fx('tree'); mode = null; for (let i = 0; i < 14; i++) puffs.push({ x: wx(x * 3 + 2, y * 3 + 2) + (Math.random() - .5) * 90, y: wy(x * 3 + 2, y * 3 + 2) + (Math.random() - .5) * 40, t: 0, l: 1.4, w: 0, s: 0 }); syncWorld(); qKey = ''; hud(); }
addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('modal').innerHTML) close(); else if (mode) DO.unmode(); } }); addEventListener('resize', size);
document.addEventListener('visibilitychange', () => { if (!document.hidden && city.mode === 'mayor' && city.cur) { const seen = LS.get('seen.' + city.id, now()); N.sync(); if (now() - seen > 15 * 60e3) { const was = clone(city.cur), f = fresh(); f.forEach(g => city.seen.add(g.id)); const rep = K.live(city.cur, f, now()); crowd(); away(rep, now() - seen); hud(); } } });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || params.get('sw'))) navigator.serviceWorker.register('sw.js').catch(() => { });
if (location.hostname === 'localhost') window.Z = { city, K, N, train, men: () => men, second, cam, setZoom, callTrain, set: (k, v) => { if (k === 'parcel') pnext = v; if (k === 'dark') dark = v; }, commit, syncWorld, hud };
boot();
