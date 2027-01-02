// Заходинск: экран, управление и связь мэра и гостей с городом. Правила игры в core.js, рисунки в art.js.
import * as K from './core.js';
import * as A from './art.js';
import * as N from './net.js';
import * as S from './sound.js';
import * as T from './talk.js';
import { makePeople, PROP } from './people.js';
import * as Cal from './holidays.js';
import * as Pl from './places.js';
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
const city = { id: null, key: null, rev: 0, base: null, cur: null, raw: {}, abs: new Set(), seen: new Set(), pend: [], sent: [], online: false, mode: 'intro' };
const clone = o => JSON.parse(JSON.stringify(o));
const absOf = s => new Set(String(s || '').split('|').filter(Boolean));
const fresh = () => Object.entries(city.raw).filter(([id, g]) => g && g.t && !city.abs.has(id) && !city.seen.has(id)).map(([id, g]) => ({ id, n: K.cleanName(g.n) || K.nameFor(g.a | 0), a: g.a | 0, t: g.t })).sort((a, b) => a.t - b.t).slice(0, 2000);
const saveLocal = () => { if (city.key && city.base) LS.set('c.' + city.id, { rev: city.rev, s: city.base, pend: city.pend, sent: city.sent, abs: [...city.abs] }); };
// Каждый ход и каждая запись пронумерованы, последние номера записей лежат в самом городе (ws). По ним видно, какие ходы уже в базе:
// ответ мог потеряться или прийти позже эха, и без номеров вокзал или дрова оплатились бы дважды.
const done = ids => { city.pend = city.pend.filter(a => !ids.includes(a.id)); };
function settle() { const ws = city.base.ws || [], k = city.sent.filter(x => ws.includes(x.w)).pop(); if (k) done(k.ids); city.own = !!k && ws[ws.length - 1] === k.w; city.sent = []; }
const wrote = (t, sent) => { const ws = t && t.s ? JSON.parse(t.s.j).ws || [] : []; return (sent || []).some(x => ws.includes(x.w)); };   // это моя запись лежит в базе?
function rebuild(upTo) {                                     // заново прожить время от последней записи до сейчас
  city.cur = clone(city.base); city.seen = new Set(); let rep = null; const T = now();
  if (upTo && upTo > city.cur.t) { const f = fresh().filter(g => g.t <= upTo); f.forEach(g => city.seen.add(g.id)); K.live(city.cur, f, Math.min(upTo, T)); }
  const f = fresh(); f.forEach(g => city.seen.add(g.id)); rep = K.live(city.cur, f, T);
  const n = city.pend.length; city.pend = city.pend.filter(a => !K.act(city.cur, a, Math.max(a.now, city.cur.t))); city.lostAct = n - city.pend.length; return rep;
}
function adopt(tree) {                                       // пришло состояние из базы
  if (!tree || !tree.s) return false; const s = tree.s; city.raw = tree.g || {};
  if (s.rev !== city.rev || !city.base) { try { city.base = JSON.parse(s.j); } catch (e) { return false; } city.rev = s.rev; city.abs = absOf(s.abs); settle(); const had = city.cur; rebuild(); if (had) syncWorld(); saveLocal(); }
  return true;
}
let busy = false, timer = 0, late = null;
const commitSoon = (ms = 700) => { clearTimeout(timer); timer = setTimeout(commit, ms); };
async function commit() {
  if (!city.key || busy || !city.cur) return; busy = true;
  const snap = clone(city.cur), w = N.rid(8), ids = city.pend.map(a => a.id), rev = city.rev + 1, abs = Object.keys(city.raw).filter(id => city.abs.has(id) || city.seen.has(id));
  snap.ws = [...(snap.ws || []), w].slice(-8);
  const up = { [`c/${city.id}/s`]: { rev, t: Math.floor(snap.t), j: JSON.stringify(snap), abs: abs.length ? '|' + abs.join('|') + '|' : '' }, [`p/${city.id}/${city.key}`]: { rev } };
  if (!city.rev) up[`k/${city.id}`] = city.key;
  city.sent.push({ w, ids }); saveLocal();
  try {
    await N.patch(up); city.base = snap; city.cur.ws = snap.ws; city.rev = rev; city.abs = new Set(abs); done(ids); city.sent = []; city.online = true; mine(city.id, { on: 1, name: snap.name }); saveLocal(); netNote();
    if (abs.length) { const d = {}; abs.slice(0, 400).forEach(id => d[`c/${city.id}/g/${id}`] = null); N.patch(d).then(() => abs.slice(0, 400).forEach(id => delete city.raw[id])).catch(() => { }); }
    if (!stop) live();
  } catch (e) {
    if (e.code === 'denied' && city.rev) { try { const t = await N.get(`/c/${city.id}`); if (t && t.s && t.s.rev !== city.rev) { adopt(t); if (!city.own) toast(city.lostAct ? 'Второй мэр успел раньше и занял это место. Деньги вернулись в казну.' : 'Второй мэр тоже строит. Я всё совместил.'); commitSoon(300); } } catch (x) { } }
    else if (!city.rev) {
      let t = null; if (e.code === 'denied') try { t = await N.get(`/c/${city.id}`); } catch (x) { }
      const ours = wrote(t, city.sent); delete snap.ws; city.base = snap; done(ids); if (ours) { city.rev = t.s.rev; city.raw = t.g || {}; city.sent = []; }
      city.online = ours; saveLocal(); netNote(); setTimeout(() => commitSoon(0), ours ? 300 : e.code === 'denied' ? 90000 : 15000);
    }
    else { saveLocal(); netNote(1); setTimeout(() => commitSoon(0), 15000); }
  }
  busy = false; if (late) { const t = late; late = null; heard(t); }
  if (city.pend.length && city.online) commitSoon(400);
}
let stop = null;
function heard(t) { if (!t || !t.s) return; if (busy) { late = t; return; } if (t.s.rev > city.rev) adopt(t); else city.raw = t.g || {}; netNote(); }   // пока летит своя запись, эхо ждёт
function live() { stop = N.listen(`/c/${city.id}`, heard); }
function act(a) { a.now = now(); a.id = N.rid(8); const r = K.act(city.cur, a, a.now); if (!r) { city.pend.push(a); saveLocal(); commitSoon(a.t === 'parcel' ? 4000 : 700); hud(); } return r; }
function mine(id, o) { const m = LS.get('my', []), c = m.find(x => x.id === id); c ? Object.assign(c, o) : m.push({ id, ...o }); LS.set('my', m); }
const link = (id = city.id) => location.origin + location.pathname + '?c=' + id + (params.get('db') ? '&db=' + params.get('db') : '');
function netNote(off) {
  const e = $('net'); if (city.mode !== 'mayor') return void (e.hidden = true); const t = !city.rev ? 'Город пока живёт только на этом устройстве. Гости смогут зайти, когда он попадёт в сеть.' : off ? 'Нет связи. Строить можно, всё отправлю, когда появится интернет.' : '';
  e.hidden = !t; e.textContent = t;
}

/* ================= мир на экране ================= */
const cv = $('v'), vx = cv.getContext('2d'), lo = document.createElement('canvas'), lx = lo.getContext('2d'), li = document.createElement('canvas'), ix = li.getContext('2d');
let DPR = 1, Z = Math.max(2, Math.round((devicePixelRatio || 1) * 1.4)), cam = { x: 0, y: 0 }, aim = null, gnd = null, gkey = '', sea = 'winter', trees = [], trail = null, dark = 0, frame = 0;
const wx = (x, y) => (x - y) * A.TW / 2, wy = (x, y) => (x + y) * A.TH / 2;
const season = () => { if (params.get('sea')) return params.get('sea'); const m = new Date(now()).getMonth(); return m > 9 || m < 4 ? 'winter' : m > 7 ? 'autumn' : 'summer'; };
function darkness() {
  if (params.get('dark')) return +params.get('dark'); const d = new Date(now()), h = d.getHours() + d.getMinutes() / 60, m = d.getMonth(), up = [8.8, 8, 6.7, 5.8, 4, 2.6, 3.3, 5.2, 6.8, 8, 8.6, 8.9][m], dn = [15.8, 17, 18.4, 20.6, 22.4, 24.2, 23.4, 21.4, 19.6, 17.8, 15.8, 15.4][m], top = [1, 1, 1, 1, .6, .25, .45, 1, 1, 1, 1, 1][m], s = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  return Math.min(top, h < 12 ? 1 - s(up - 1.2, up + .8, h) : s(dn - .8, dn + 1.2, h));   // солнце как в Оулу, в июне ночи белые
}
function size() { DPR = Math.min(4, devicePixelRatio || 1); cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; setZoom(Z); }
function setZoom(z) { Z = Math.max(Math.max(1, Math.round(DPR * .7)), Math.min(Math.round(DPR * 3.4), Math.round(z))); lo.width = li.width = Math.ceil(cv.width / Z) + 2; lo.height = li.height = Math.ceil(cv.height / Z) + 2; clampCam(); }
function clampCam() { const a = (cam.x / 32 + cam.y / 16) / 2, b = (cam.y / 16 - cam.x / 32) / 2, x = Math.max(-6, Math.min(20, a)), y = Math.max(-5, Math.min(20, b)); cam.x = wx(x, y); cam.y = wy(x, y); }
const blocks = () => new Set(city.cur.bl);
const openAt = (x, y, bl) => { const a = Math.floor(x / 3), b = Math.floor(y / 3), h = (i, j) => bl.has(i + ',' + j); if (x < 0 || y < 0 || x > 18 || y > 18) return false; const sx = x % 3 === 0, sy = y % 3 === 0; return h(a, b) || (sx && h(a - 1, b)) || (sy && h(a, b - 1)) || (sx && sy && h(a - 1, b - 1)); };
function syncWorld() {                                       // земля и лес меняются только при расчистке и смене сезона
  sea = season(); const k = city.cur.bl.join(' ') + sea; if (k !== gkey) {
    gkey = k; const bl = blocks(); gnd = A.ground(bl, sea); trail = Pl.trail(city.cur.bl); A.track(gnd, trail.pts, sea); trees = [];
    // у лыжни лес реже, иначе за ёлками никого не видно
    const way = trail.pts.concat([[.5, 3.5]], Pl.SHORE), shy = (x, y, h) => way.some(([a, b]) => { const u = Math.abs((x - y) - (a - b)) * 32, v = ((x + y) - (a + b)) * 16; return Math.hypot(x - a, y - b) < .55 || h < .78 && u < 16 && v > -2 && v < 44; });
    const bare = (x, y) => openAt(x, y, bl) || (y > -4 && y < 0 && (x < 7 || y < -1)) || (x > -2 && x < 7 && y === 0) || (x > -4 && x < 0 && y > -2 && y < 3) || (x > -10 && x < -2 && y > -3 && y < 2) || y === -4 && A.hash(x, y, 3) > .5;
    for (let x = A.X0 + 1; x < A.X1 - 1; x++) for (let y = A.Y0 + 1; y < A.Y1 - 1; y++) {
      if (bare(x, y)) continue; const n = A.hash(x, y, 1) < .55 ? 2 : 1;
      for (let i = 0; i < n; i++) { const X = x + .15 + A.hash(x, y, 10 + i) * .7, Y = y + .15 + A.hash(x, y, 20 + i) * .7; if (A.inLake(X - .3, Y - .3) || A.inLake(X + .4, Y + .2) || A.hash(x, y, 30 + i) < .1 || shy(X, Y, A.hash(x, y, 50 + i))) continue; const r = A.hash(x, y, 40 + i); trees.push({ k: X + Y, x: wx(X, Y), y: wy(X, Y), s: A.tree(r < .9 ? r * 5.5 | 0 : 5, sea) }); }
    } folk.retrail();
  } crowd();
}
/* ---- жители на улицах ---- */
const snowy = () => A.hash(Math.floor(now() / 5400e3), 7, 1) < .55;
// Видно ли человека вместе с облачком над ним: таблички сверху и снизу закрывают карту, говорить из-под них незачем
let view = null;
const onScreen = (x, y) => { const X = (wx(x, y) - cam.x) * Z + cv.width / 2, Y = (wy(x, y) - cam.y) * Z + cv.height / 2 - 25 * Z; if (X < 20 || X > cv.width - 20) return false; if (!view) { const r = $('mid').getBoundingClientRect(); view = [r.top * DPR, r.bottom * DPR, innerWidth >= 900 ? 460 * DPR : 1e9]; } return X > view[2] ? Y > 60 * DPR && Y < cv.height - 20 * DPR : Y > view[0] + 52 * DPR && Y < view[1] - 8 * DPR; };
let talkRate = LS.get('talk', 6), chips = [];                 // сколько реплик в минуту на весь экран
const folk = makePeople({ cur: () => city.cur, blocks: () => blocks(), openAt: (...a) => openAt(...a), stats: () => cst || K.stats(city.cur, now()), sea: () => sea, now, onScreen, snowing: () => sea === 'winter' && snowy(), heart: (x, y) => fly(wx(x, y) + (Math.random() - .5) * 8, wy(x, y) - 22, '\u2665', '#ff8fa0'), puff: (x, y) => puffs.push({ x: wx(x, y), y: wy(x, y) - 20, t: 0, l: 1.2, w: 0, s: 1 }), rate: () => talkRate, mode: () => city.mode, trail: () => trail, chip: loud => { const [x, y] = Pl.BLOCK; if (loud) S.fx('chop'); for (let i = 0; i < 7; i++) chips.push({ x: wx(x, y), y: wy(x, y) - 9, u: (Math.random() - .5) * 46, v: -18 - Math.random() * 34, t: 0, c: i % 2 ? '#e6bd84' : '#b9834f' }); } });
const nodes = folk.nodes, named = folk.named, crowd = () => folk.crowd();
/* ---- поезд ---- */
const train = { x: -99, on: false, v: 0, st: 0, t: 0, q: [], next: 40 };
function callTrain(r) { if (r) train.q.push(r); if (!train.on) { train.on = true; train.x = -12; train.st = 0; if (Math.random() < 2) S.fx('horn'); } }
function stepTrain(dt) {
  if (!train.on) { if ((train.next -= dt) < 0) { train.next = 150 + Math.random() * 120; callTrain(); } return; }
  const stopX = 8.6; if (train.st === 0) { const d = stopX - train.x; train.x += Math.max(.25, Math.min(7, d * 1.1)) * dt; if (d < .05) { train.st = 1; train.t = train.q.length ? 1.2 : 3.5; S.fx('steam'); } }
  else if (train.st === 1) { if ((train.t -= dt) < 0) { const r = train.q.shift(); if (r) { land(r); train.t = train.q.length > 8 ? .25 : .9; } else { train.st = 2; train.v = .4; S.fx('chug'); } } }
  else { train.v = Math.min(8, train.v + dt * 2); train.x += train.v * dt; if (train.x > 34) train.on = false; }
}
function land(r) { if (!folk.arrive(r.r, r.me)) return; fly(wx(5.5, -1), wy(5.5, -1) - 30, '+1 житель', '#ffffff'); if (r.gift) { setTimeout(() => fly(wx(5.5, -1), wy(5.5, -1) - 18, '+' + num(r.gift), '#ffcf5a'), 350); S.fx('coins'); } }
/* ---- мелочи: подарки, дым, снег, надписи ---- */
let parcel = null, pnext = 25, puffs = [], flies = [], flakes = [], coins = [];
const fly = (x, y, s, c = '#ffcf5a') => flies.push({ x, y, s, c, t: 0 });
function stepBits(dt) {
  if (city.mode === 'mayor' && !parcel && (pnext -= dt) < 0) { const c = city.cur; if (c.pd === K.dayOf(now()) && c.pc >= K.PARCELS_A_DAY) pnext = 600; else { const ns = nodes(), [i, j] = ns[Math.random() * ns.length | 0]; parcel = { x: i * 3 + .5 + Math.random() * .1, y: j * 3 + .5, t: 90 }; S.fx('bell'); } }
  if (parcel && (parcel.t -= dt) < 0) { parcel = null; pnext = 60; }
  for (const p of puffs) { p.t += dt; p.x += (4 + p.w * 5) * dt; p.y -= 9 * dt; } puffs = puffs.filter(p => p.t < p.l); for (const f of flies) f.t += dt; flies = flies.filter(f => f.t < 2.2); for (const q of chips) { q.t += dt; q.x += q.u * dt; q.y += q.v * dt; q.v += 130 * dt; } chips = chips.filter(q => q.t < .6);
  const W = lo.width, H = lo.height, want = sea === 'winter' ? (snowy() ? 90 : 14) : sea === 'autumn' ? 8 : 0; while (flakes.length < want) flakes.push({ x: Math.random() * W, y: Math.random() * H, v: 12 + Math.random() * 20, p: Math.random() * 9, s: Math.random() < .25 ? 2 : 1 }); if (flakes.length > want) flakes.length = want;
  for (const f of flakes) { f.y += f.v * dt; f.p += dt; f.x += Math.sin(f.p) * 7 * dt + 5 * dt; if (f.y > H) { f.y = -3; f.x = Math.random() * W; } if (f.x > W) f.x = 0; }
}
const glowC = {}; function glow(r, c) { const k = r + c; if (glowC[k]) return glowC[k]; const s = document.createElement('canvas'); s.width = s.height = r * 2; const g = s.getContext('2d'), col = { r: [255, 60, 60], g: [60, 230, 150], c: [70, 170, 255], o: [255, 120, 30], v: [170, 110, 255] }[c] || [255, 165, 40], im = g.createImageData(r * 2, r * 2); for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const q = Math.hypot((x + .5 - r) / r, (y + .5 - r) / r / .8); if (q >= 1) continue; const v = (1 - q) * (1 - q) * 9, a2 = Math.floor(v + ((x & 1) * 2 + (y & 1) ^ (x & 1)) / 4) / 9, i = (y * r * 2 + x) * 4; im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = a2 * 120; } g.putImageData(im, 0, 0); return glowC[k] = s; }
const aur = document.createElement('canvas'); aur.width = 160; aur.height = 90; const ax = aur.getContext('2d');
function aurora(t) { ax.clearRect(0, 0, 160, 90); for (let x = 0; x < 160; x += 2) { for (let b = 0; b < 2; b++) { const w = Math.sin(x / 23 + t * .25 + b * 2) + Math.sin(x / 11 - t * .17 + b) * .6, y = 16 + b * 15 + w * 9, h = 20 + Math.sin(x / 7 + t * .7 + b) * 8 + 10, a = Math.max(0, .2 + .16 * Math.sin(x / 17 - t * .3 + b * 3)) * (b ? .75 : 1); const col = b ? '150,110,240' : '70,240,160'; for (let i = 0; i < 6; i++) { ax.fillStyle = `rgba(${col},${a * (i === 0 ? .5 : 1 - i / 6)})`; ax.fillRect(x, y + h - i * h / 4, 2, h / 4 + 1); } } } }

/* ---- праздник: что в руках, салют, конфетти ---- */
const px = (c, x, y, w, h) => { lx.fillStyle = c; lx.fillRect(Math.round(x), Math.round(y), w, h); };
function holdProp(k, x, y, t, id) {
  const o = '#1d2440', f = Math.sin(t * 9) > 0 ? 1 : 0; switch (k) {
    case 'spark': px('#8d96a8', x, y - 5, 1, 7); px('#fff6c8', x - 1, y - 7, 3, 3); for (let i = 0; i < 5; i++) { const a = t * 11 + i * 1.3, r = 2 + (t * 23 + i * 7) % 4; px(i % 2 ? '#ffd75e' : '#ffffff', x + Math.cos(a) * r, y - 6 + Math.sin(a) * r, 1, 1); } return [x, y - 6, 14];
    case 'candle': px(o, x - 2, y - 5, 5, 8); px('#f4efe2', x - 1, y - 4, 3, 6); px('#ffb83c', x, y - 7 - f, 1, 3); px('#fff6c8', x, y - 6, 1, 1); return [x, y - 6, 15];
    case 'lantern': px(o, x - 3, y - 4, 7, 9); px('#ffb347', x - 2, y - 3, 5, 7); px('#fff0b0', x - 1, y - 1, 3, 3); px(o, x, y - 6, 1, 2); return [x, y, 17, 'o'];
    case 'balloon': { const q = ['#d9443d', '#ffcf5a', '#5f8fd0', '#4fae6a', '#e3659a'][Math.abs(id) % 5], s = Math.round(Math.sin(t * 1.4) * 1.4); px('#f4efe2', x, y - 14, 1, 14); px(o, x - 4 + s, y - 25, 9, 11); px(q, x - 3 + s, y - 24, 7, 9); px('#ffffffaa', x - 2 + s, y - 23, 2, 3); return null; }
    case 'egg': px(o, x - 3, y - 4, 7, 8); px('#e3659a', x - 2, y - 3, 5, 6); px('#ffcf5a', x - 2, y - 1, 5, 1); px('#7fd0e0', x - 2, y + 1, 5, 1); return null;
    case 'torttu': px(o, x - 3, y - 5, 7, 8); px('#b97a48', x - 2, y - 2, 5, 4); px('#f4efe2', x - 2, y - 4, 5, 2); px('#d9304a', x - 1, y - 4, 3, 1); return null;
    case 'pulla': px(o, x - 4, y - 4, 9, 7); px('#c98b3f', x - 3, y - 3, 7, 2); px('#fffaf0', x - 3, y - 1, 7, 1); px('#e0a860', x - 3, y, 7, 2); return null;
    case 'book': px(o, x - 4, y - 4, 9, 7); px('#8c3340', x - 3, y - 3, 7, 5); px('#f6eed6', x - 2, y - 3, 5, 4); px('#b9a37a', x, y - 3, 1, 4); return null;
    case 'card': px(o, x - 4, y - 4, 9, 7); px('#fff6f0', x - 3, y - 3, 7, 5); px('#e0505c', x - 1, y - 2, 1, 2); px('#e0505c', x + 1, y - 2, 1, 2); px('#e0505c', x, y - 1, 1, 2); return null;
    case 'gift': px(o, x - 4, y - 5, 9, 9); px('#d9443d', x - 3, y - 4, 7, 7); px('#ffcf5a', x, y - 4, 1, 7); px('#ffcf5a', x - 3, y - 1, 7, 1); return null;
    case 'flower': px('#4e8f4e', x, y - 5, 1, 8); px('#fff6d0', x - 1, y - 8, 3, 3); px('#ffcf5a', x, y - 7, 1, 1); px('#7fb0ff', x + 2, y - 5, 2, 2); return null;
    case 'twig': px('#8a5a3a', x, y - 9, 1, 12); ['#ffcf5a', '#e3659a', '#7fd0a0', '#f4efe2'].forEach((c, i) => px(c, x + (i % 2 ? 1 : -2), y - 9 + i * 2, 2, 2)); return null;
    case 'star': px('#8a5a3a', x, y - 9, 1, 12); px(o, x - 3, y - 15, 7, 7); px('#ffd75e', x - 2, y - 13, 5, 2); px('#ffd75e', x, y - 15, 1, 6); px('#ffd75e', x - 1, y - 14, 3, 4); return [x, y - 12, 12];
    case 'ribbon': ['#d9443d', '#2f62b8', '#3f9a5a', '#ffcf5a'].forEach((c, i) => px(c, x + i, y - 7 + Math.sin(t * 5 + i) * 1.5, 1, 8)); return null;
    case 'pillow': px(o, x - 5, y - 4, 10, 8); px('#f4f8ff', x - 4, y - 3, 8, 6); px('#c9d9ec', x - 4, y + 1, 8, 2); return null;
    case 'note': px(o, x - 2, y - 11 + f, 1, 8); px(o, x - 4, y - 5 + f, 3, 3); px(o, x - 2, y - 11 + f, 5, 2); px(o, x + 2, y - 11 + f, 1, 6); px(o, x, y - 6 + f, 3, 2); return null;
  } return null;
}
let rockets = [], sparks = [], conf = [], fwT = 1, show = 0;
const FC = ['#ffd75e', '#ff7a6a', '#7fd0ff', '#9ff0a8', '#ffb0e0', '#ffffff'];
function stepSky(dt) {
  if (show > 0) show -= dt; const h = Cal.hel(now()).h, on = dark > .45 && (show > 0 || (hol && hol.fw && (h >= 16 || h < 2)));
  if (on && (fwT -= dt) < 0) { fwT = show > 0 ? .25 + Math.random() * .3 : .8 + Math.random() * 2.2; rockets.push({ x: cam.x + (Math.random() - .5) * lo.width * .85, y: cam.y + lo.height * .2, ty: cam.y - lo.height * (.12 + Math.random() * .22), c: FC[Math.random() * 6 | 0], k: Math.random() * 3 | 0 }); }
  for (const r of rockets) { r.y -= 150 * dt; if (r.y < r.ty) { r.dead = 1; if (Math.random() < .55) S.fx('boom'); const n = 34, c2 = FC[Math.random() * 6 | 0]; for (let i = 0; i < n; i++) { const a = i / n * 6.283, v = r.k === 0 ? 46 : r.k === 1 ? (i % 2 ? 50 : 27) : 18 + Math.random() * 38; sparks.push({ x: r.x, y: r.y, u: Math.cos(a) * v, v: Math.sin(a) * v, c: i % 3 ? r.c : c2, t: 0, l: 1.1 + Math.random() * .6 }); } } } rockets = rockets.filter(r => !r.dead);
  for (const p of sparks) { p.t += dt; p.x += p.u * dt; p.y += p.v * dt; p.u *= 1 - 1.5 * dt; p.v = p.v * (1 - 1.5 * dt) + 22 * dt; } sparks = sparks.filter(p => p.t < p.l); if (sparks.length > 420) sparks.splice(0, sparks.length - 420);
  if (show > 0 && conf.length < 120) for (let i = 0; i < 4; i++) conf.push({ x: Math.random() * lo.width, y: -4, v: 30 + Math.random() * 40, p: Math.random() * 9, c: FC[Math.random() * 5 | 0] }); for (const c of conf) { c.y += c.v * dt; c.p += dt * 5; c.x += Math.sin(c.p) * 14 * dt; } conf = conf.filter(c => c.y < lo.height);
}
function drawSky(ox, oy) {
  lx.globalCompositeOperation = 'lighter'; for (const r of rockets) { lx.fillStyle = '#ffe9a8'; lx.fillRect(r.x - ox | 0, r.y - oy | 0, 1, 4); } for (const p of sparks) { const q = 1 - p.t / p.l; lx.globalAlpha = q; lx.fillStyle = p.c; const s = q > .5 ? 2 : 1; lx.fillRect(p.x - ox | 0, p.y - oy | 0, s, s); } lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over'; for (const c of conf) { lx.fillStyle = c.c; lx.fillRect(c.x | 0, c.y | 0, 2, Math.sin(c.p) > 0 ? 2 : 1); }
}

/* ---- кадр ---- */
const costume = a => hol && hol.hat ? (A.hash(a, 5, 1) < .78 ? hol.hat : '') : Cal.treeTime(now()) && Cal.hel(now()).m === 12 && A.hash(a, 5, 1) < .25 ? 'santa' : '';
let hol = null, mode = null;                                             // {k:'build'|'move'|'land', ...}
let cst = null, hits = [];
// Спрайт в двух слоях: сам рисунок и, в темноте, вырез в слое ночных огней
function stamp(p, x, y, night, o = {}) {
  const { f = 0, w = p.fw || p.w, h = p.fh || p.h, ax = p.bx, ay = p.by, flip } = o; for (const [g, op] of night ? [[lx, 'source-over'], [ix, 'destination-out']] : [[lx, 'source-over']]) { g.globalCompositeOperation = op; g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); g.drawImage(p.c, f * w, 0, w, h, -ax, -ay, w, h); g.restore(); }
  lx.globalCompositeOperation = 'source-over'; if (night && p.l) { ix.globalCompositeOperation = 'source-over'; ix.drawImage(p.l, x - p.bx, y - p.by); }
}
const SKI = ['#d9443d', '#3f6ca8', '#e0a33c', '#4f9a6a'];
function drawMan(s, X, Y, t, night, glows) {
  const id = Math.abs(s.a), d = s.left ? -1 : 1, lantern = () => { if (dark < .4) return; px('#1d2440', X - 14, Y - 8, 5, 8); px('#ffdf94', X - 13, Y - 7, 3, 5); px('#1d2440', X - 12, Y - 10, 1, 2); glows.push([X - 12, Y - 5, 20]); };
  if (s.boat || s.sit > 0) { const bob = s.boat && sea !== 'winter' ? Math.round(Math.sin(t * 1.6 + id)) : 0; if (s.boat) stamp(A.boat(0), X, Y + bob, night); stamp(A.fisher(s.a, sea, s.pull > 0 ? 1 : 0), X - (s.boat ? 4 : 0), Y + bob + (s.boat ? 1 : 0), night); if (s.boat) stamp(A.boat(1), X, Y + bob, night); else lantern(); hits.push({ man: s, X, Y: Y - 14 }); return; }
  const skiing = s.ski && s.trip && s.trip.on, p = A.person(s.a, sea, costume(s.a)), chop = s.busy === 'block' || s.busy === 'wood' ? (s.chop / .7 + .45) % 1 : -1, dance = folk.dancing() && !s.m && !s.off && !s.trip, f = chop >= 0 ? (chop > .3 && chop < .9 ? 3 : 2) : (s.b || s.pose) && !s.m ? (t * 3 & 1 ? 3 : 2) : s.m ? (s.f | 0) & 1 : 2, hop = skiing ? 0 : s.m && f ? 1 : dance ? Math.abs(Math.sin(t * 7 + s.a)) * 4 | 0 : 0;
  if (s.ski && !skiing) for (const q of [0, 2]) px(SKI[id % 4], X - d * 5 + q, Y - 27, 1, 22);                            // лыжи на плече
  if (skiing) { const k = s.sl && Math.abs(s.sl[0]) > .05 ? Math.max(-.6, Math.min(.6, s.sl[1] / s.sl[0])) : 0, sw = Math.sin(s.f * 3.1) * 3; for (const q of [0, 1]) for (let i = -9; i <= 10; i++) { const u = i + (q ? sw : -sw); px(i > 8 ? '#ffffff' : SKI[id % 4], X + d * u, Y - 1 + q * 2 + d * u * k - (i > 8 ? 1 : 0), 1, 1); } }
  stamp(p, X, Y - hop, night, { f, ax: 7, ay: p.fh - 2, flip: s.left }); if (skiing) for (const q of [-1, 1]) { const a = Math.sin(s.f * 3.1) * 3 * q - 2; for (let i = 0; i < 11; i++) px(i > 9 ? '#1d2440' : '#6b7690', X + q * 5 + d * a * i / 10, Y - 9 + i, 1, 1); }
  if (chop >= 0) { const up = chop > .3 && chop < .9, x = X + d * 5, y = Y - (up ? 16 : 10); for (let i = 0; i < 10; i++) px('#b9834f', x + d * (up ? i * .35 : i), y + (up ? -i : i * .35), 1, 1); const ax = x + d * (up ? 4 : 9), ay = y + (up ? -11 : 2); px('#1d2440', ax - 2, ay - 2, 5, 5); px('#dfe6ee', ax - 1, ay - 1, 3, 3); px('#9fb0c4', ax - 1, ay + 1, 3, 1); }
  else if (s.prop && PROP[s.prop.k]) { const [c1, w, h, c2] = PROP[s.prop.k], X2 = s.left ? X - 6 - w : X + 5, Y2 = Y - 9 - hop; px('#1d2440', X2 - 1, Y2 - 1, w + 2, h + 2); px(c1, X2, Y2, w, h); px(c2, X2, Y2, w, 1); }
  else if (hol && hol.prop && !s.trip && s.a !== -5 && (s.treat > 0 || A.hash(s.a, 8, 2) < .4)) { s.treat -= 1 / 30; const q = holdProp(hol.prop, s.left ? X - 8 : X + 7, Y - 8 - hop, t + id % 97, s.a); if (q) glows.push(q); }
  if (skiing && dark > .4) glows.push([X + d * 4, Y - 20, 16]); if (s.a !== -5) hits.push({ man: s, X, Y: Y - 11 });
}
// Загон: домик, кролики, передняя изгородь
function drawPen(X, Y, ox, oy, night) {
  stamp(A.hutch(sea), X, Y, night); for (const b of folk.bunnies().slice().sort((a, c) => a.x + a.y - c.x - c.y)) stamp(A.rabbit(b.c, b.h > 0 ? 1 : b.joy > 0 ? 2 : 0), Math.round(wx(b.x, b.y)) - ox, Math.round(wy(b.x, b.y)) - oy - (b.h > 0 ? Math.round(Math.sin(b.h / .32 * 3.14) * 5) : 0), night, { flip: !b.left }); stamp(A.hutchFront(sea), X, Y, night);
}
// Двор деда Тойво: всё, что стоит на месте
function yard(L, ox, oy, T) {
  const o = folk.toivo, c = city.cur, at = (x, y) => [Math.round(wx(x, y)) - ox, Math.round(wy(x, y)) - oy], put = (k, s, p, id = 'yard') => L.push([k, 1, s, ...at(...p), id && { k: id }]), R = Pl.YARD, E = Pl.PEN, hot = K.bathLeft(c, T) > 0 || o.at === 'sauna' || (folk.boss() && folk.boss().hid);
  for (let x = R.x0; x < R.x1 - .1; x++) put(x + .5 + R.y0, A.rail(1, sea), [x, R.y0], 0); for (let y = R.y0; y < R.y1 - .1; y++) put(R.x0 + y + .5, A.rail(-1, sea), [R.x0, y], 0); put(R.x1 + R.y0 + .5, A.rail(-1, sea), [R.x1, R.y0], 0);
  put(Pl.HUT[0] + Pl.HUT[1] - 1, A.hut(sea, o.at !== 'sleep'), Pl.HUT); put(Pl.BATH[0] + Pl.BATH[1] - .6, A.bath(sea, hot ? 1 : 0), Pl.BATH); put(Pl.SHED[0] + Pl.SHED[1] - .6, A.shed(K.woodRows(c, T), sea), Pl.SHED);
  const ch = [folk.boss(), o].find(m => m && (m.busy === 'block' || m.busy === 'wood')), q = ch ? (ch.chop / .7 + .45) % 1 : -1; put(Pl.BLOCK[0] + Pl.BLOCK[1], A.block(q < 0 ? 0 : q < .3 ? 2 : 1, sea), Pl.BLOCK);
  L.push([(E.x0 + E.x1 + E.y0 + E.y1) / 2, 5, A.hutch(sea), ...at(E.x1, E.y1)]); if (sea === 'winter') put(-4.6, A.boatUp(), [-5.9, 1.4]); else if (!folk.men().some(m => m.boat)) { const [x, y] = Pl.BOAT.dock; put(x + y - .02, A.boat(0), Pl.BOAT.dock, 0); put(x + y, A.boat(1), Pl.BOAT.dock, 0); }
  const s0 = trail.pts[0]; put(s0[0] + s0[1] + 1.3, A.signpost(sea), [s0[0] + .55, s0[1] + .85], 'wood');
}
function draw(t) {
  const W = lo.width, H = lo.height, ox = Math.floor(cam.x - W / 2), oy = Math.floor(cam.y - H / 2), fx = cam.x - W / 2 - ox, fy = cam.y - H / 2 - oy, c = city.cur, T = now(), vis = (x, y, s) => x - s.bx < W && y - s.by < H && x - s.bx + s.w > 0 && y - s.by + s.h > 0;
  lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 1; lx.imageSmoothingEnabled = false; lx.fillStyle = '#1b2a4e'; lx.fillRect(0, 0, W, H); lx.drawImage(gnd, -ox - A.ORX, -oy - A.ORY); const night = dark > .04; if (night) ix.clearRect(0, 0, W, H);
  for (const p of Pl.PIERS) { const q = A.pier(p.a, p.b, sea); lx.drawImage(q.c, Math.round(wx(p.x, p.y)) - ox - q.bx, Math.round(wy(p.x, p.y)) - oy - q.by); } if (sea === 'winter') for (const [x, y] of Pl.HOLES) { const q = A.icehole(); lx.drawImage(q.c, Math.round(wx(x, y)) - ox + 18 - q.bx, Math.round(wy(x, y)) - oy - 1 - q.by); }
  if (mode) lots(ox, oy);
  const L = []; for (const q of trees) { const X = q.x - ox, Y = q.y - oy; if (X > -22 && X < W + 22 && Y > -4 && Y < H + 56) L.push([q.k, 0, q.s, X, Y]); }
  const nowB = b => b.d > T && !b.u;
  for (const b of c.b) { if (mode && mode.k === 'move' && mode.i === b.i) continue; const z = B[b.k].s, s = nowB(b) ? A.scaffold(z, sea) : A.building(b.k, b.d > T ? b.l - 1 : b.l, sea, K.lookOf(b)); L.push([b.x + b.y + z, 1, s, wx(b.x + z, b.y + z) - ox, wy(b.x + z, b.y + z) - oy, b]); }
  { const s = A.building('station', c.st, sea); L.push([2, 1, s, wx(4.6, -.3) - ox, wy(4.6, -.3) - oy, { k: 'station' }]); } yard(L, ox, oy, T);
  { const h = hol, tree = Cal.treeTime(T), fr = Math.floor(t * 7) % 3, put = (q, x, y, id) => L.push([x + y, 1, q, Math.round(wx(x, y)) - ox, Math.round(wy(x, y)) - oy, { k: id }]); put(A.flagpole(h && h.flag ? 1 : 0, h && h.flag ? Math.floor(t * 5) % 6 : 0), -.5, -.72, 'poster'); put(A.poster(sea), -.28, .5, 'poster'); if (tree) put(A.decor('tree', sea), -1.5, -.25, 'square'); if (h) { if (h.dec !== 'tree') put(A.decor(h.dec, sea, h.dec === 'fire' ? fr : 0), -1.2, .95, 'square'); put(A.stall(sea), -.45, 2.15, 'square'); } }
  if (mode && mode.x !== undefined) { const k = mode.b, z = B[k].s; L.push([mode.x + mode.y + z + .01, 3, A.building(k, mode.l || 1, sea, mode.v || 0), wx(mode.x + z, mode.y + z) - ox, wy(mode.x + z, mode.y + z) - oy]); }
  if (train.on) for (let i = 0; i < 3; i++) { const x = train.x - i * 2.42; if (x > -11 && x < 26) L.push([x - 3.6, 1, A.wagon(i ? 1 : 0, sea), Math.round(wx(x, -2.18)) - ox, Math.round(wy(x, -2.18)) - oy]); }
  for (const m of [...folk.men(), folk.toivo, folk.boss()]) if (m && !(m.in > 0) && !m.hid) L.push([m.x + m.y, 2, m, Math.round(wx(m.x, m.y)) - ox, Math.round(wy(m.x, m.y)) - oy]); { const d = folk.deer; L.push([d.x + d.y, 4, d, Math.round(wx(d.x, d.y)) - ox, Math.round(wy(d.x, d.y)) - oy]); }
  if (parcel) L.push([parcel.x + parcel.y, 1, A.sledge(), wx(parcel.x, parcel.y) - ox, wy(parcel.x, parcel.y) - oy + Math.round(Math.sin(t * 4) * .8), { k: 'parcel' }]);
  L.sort((a, b) => a[0] - b[0]); hits = []; const glows = [];
  for (const [, k, s, X, Y, b] of L) {
    if (k === 2) { drawMan(s, X, Y, t, night, glows); continue; }
    if (k === 5) { if (vis(X, Y, s)) { drawPen(X, Y, ox, oy, night); hits.push({ b: { k: 'rabbits' }, s, X: X - s.bx, Y: Y - s.by }); } continue; }
    if (k === 4) { const p = A.kuzma(s.m ? 1 + ((s.f * 1.3 | 0) & 1) : s.joy > 0 ? 3 : 0); for (const [g, comp] of night ? [[lx, 'source-over'], [ix, 'destination-out']] : [[lx, 'source-over']]) { g.globalCompositeOperation = comp; g.save(); g.translate(X, Y); if (!s.left) g.scale(-1, 1); if (g === lx) { g.fillStyle = '#1b2f5e40'; g.beginPath(); g.ellipse(2, 0, 13, 4, 0, 0, 7); g.fill(); } g.drawImage(p.c, -p.bx, -p.by); g.restore(); } hits.push({ deer: 1, X, Y: Y - 15 }); continue; }
    if (!vis(X, Y, s)) continue; if (k === 3) lx.globalAlpha = mode.ok ? .92 : .5; lx.drawImage(s.c, X - s.bx, Y - s.by); lx.globalAlpha = 1;
    if (s.pen) for (let i = 0; i < s.pen + 1; i++) { const q = t * .12 + i * 1.7, ux = b.x + .5 + (Math.sin(q) * .5 + .5) * 1.1, uy = b.y + .75 + (Math.cos(q * .8 + i) * .5 + .5) * .9, d = A.deer(Math.cos(q) > .5 ? 1 + 0 * (t * 4 & 1) : 0); lx.drawImage(d.c, wx(ux, uy) - ox - d.bx, wy(ux, uy) - oy - d.by); }
    if (s.skate && sea === 'winter') for (let i = 0; i < 2 + b.l; i++) { const q = t * (.5 + i * .07) + i * 1.3, r = .55 + (i % 2) * .18, ux = b.x + 1 + Math.cos(q) * r, uy = b.y + 1 + Math.sin(q) * r, q0 = (c.res[c.res.length - 1 - i] || c.res[0]).a, p = A.person(q0, sea, costume(q0)); lx.save(); lx.translate(Math.round(wx(ux, uy)) - ox, Math.round(wy(ux, uy)) - oy); if (-Math.sin(q) - Math.cos(q) < 0) lx.scale(-1, 1); lx.drawImage(p.c, (t * 2 + i & 1) * p.fw, 0, p.fw, p.fh, -7, -p.fh + 2, p.fw, p.fh); lx.restore(); }
    if (s.spin) { const [px, py, r, vane, nv] = s.spin, x = X - s.bx + px, y = Y - s.by + py; lx.strokeStyle = '#1d2440'; for (let pass = 0; pass < 2; pass++) { lx.fillStyle = pass ? vane : '#1d2440'; for (let i = 0; i < nv; i++) { const q = t * (nv > 3 ? .8 : 1.3) + i * 6.283 / nv + (b ? b.i : 0), cx = Math.cos(q), sy = Math.sin(q); for (let j = 2; j < r; j++) { const w = nv > 3 ? (j < 7 ? 1 : 4) + (pass ? 0 : 2) : pass ? (j < r * .6 ? 2 : 1) : (j < r * .6 ? 4 : 3); lx.fillRect(Math.round(x + cx * j - w / 2), Math.round(y + sy * j - w / 2), w, w); } } } lx.fillStyle = '#9fb0c4'; lx.fillRect(x - 2, y - 2, 4, 4); }
    if (night) { ix.globalCompositeOperation = 'destination-out'; ix.drawImage(s.c, X - s.bx, Y - s.by); if (s.l) { ix.globalCompositeOperation = 'source-over'; ix.drawImage(s.l, X - s.bx, Y - s.by); } for (const [gx, gy, r, col] of s.glow) glows.push([X - s.bx + gx, Y - s.by + gy, r, col]); }
    if (b && k === 1) { hits.push({ b, s, X: X - s.bx, Y: Y - s.by }); if (s.smoke.length && !(b.d > T && !b.u) && puffs.length < 140 && Math.random() < .05 * Math.min(3, s.smoke.length)) { const q = s.smoke[Math.random() * s.smoke.length | 0]; puffs.push({ x: X - s.bx + q[0] + ox, y: Y - s.by + q[1] + oy, t: 0, l: 2.6 + Math.random() * 1.6, w: Math.random(), s: q[2] || 0 }); } }
  }
  if (train.on && train.st !== 1 && Math.random() < .25 && puffs.length < 150) puffs.push({ x: wx(train.x, -2.18) - 44, y: wy(train.x, -2.18) - 48, t: 0, l: 2.2, w: -1, s: 0 });
  lx.globalCompositeOperation = 'source-over'; for (const q of chips) px(q.c, q.x - ox, q.y - oy, 2, 1); for (const p of puffs) { const q = p.t / p.l, r = 1.5 + q * 4.5; lx.globalAlpha = (1 - q) * (p.s ? .55 : .75); lx.fillStyle = p.s ? '#f4fbff' : q < .25 ? '#c9d0dc' : '#e6ebf3'; lx.beginPath(); lx.arc(Math.round(p.x - ox), Math.round(p.y - oy), r, 0, 7); lx.fill(); } lx.globalAlpha = 1;
  if (night) {
    const d = dark, warm = 1 - Math.abs(d - .45) / .45, m = (a, b) => Math.round(255 + (a - 255) * d + b * Math.max(0, warm)); lx.globalCompositeOperation = 'multiply'; lx.fillStyle = `rgb(${m(84, 22)},${m(104, -14)},${m(178, -6)})`; lx.fillRect(0, 0, W, H);
    lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = Math.min(1, d * 1.5); lx.drawImage(li, 0, 0); lx.globalCompositeOperation = 'lighter'; for (const [x, y, r, col] of glows) { const g = glow(r, col); lx.drawImage(g, Math.round(x - r), Math.round(y - r)); } lx.globalAlpha = 1;
    if (sea !== 'summer' && d > .5) { if (frame % 4 === 0) aurora(t); lx.globalCompositeOperation = 'screen'; lx.globalAlpha = Math.min(1, (d - .5) * 2.2); lx.drawImage(aur, 0, -10, W, Math.min(H * .5, W * 1.1)); lx.globalAlpha = 1; }
  }
  drawSky(ox, oy);
  lx.globalCompositeOperation = 'source-over'; lx.fillStyle = sea === 'autumn' ? '#d9a23c' : '#ffffff'; lx.globalAlpha = .85; for (const f of flakes) lx.fillRect(f.x | 0, f.y | 0, f.s, f.s); lx.globalAlpha = 1;
  vx.imageSmoothingEnabled = false; vx.drawImage(lo, -fx * Z, -fy * Z, W * Z, H * Z);
  const sx = x => (x - ox - fx) * Z, sy = y => (y - oy - fy) * Z, u = DPR;
  for (const b of c.b) if (b.d > T) { const z = B[b.k].s, X = sx(wx(b.x + z / 2, b.y + z / 2)), Y = sy(wy(b.x + z / 2, b.y + z / 2)) - 44 * z * Z / 2; label(X, Y, left(b.d - T), '#14213f', '#ffcf5a'); }
  bubs = []; { const d = folk.deer; if (d.tag > 0) label(sx(wx(d.x, d.y)), sy(wy(d.x, d.y)) - 43 * Z, 'Олень Кузьма', '#a8693f', '#fff'); }
  { const m = folk.toivo; if (m.b && !m.hid) bubble(sx(wx(m.x, m.y)), sy(wy(m.x, m.y)) - (m.sit > 0 ? 32 : 26) * Z, m.b.s); if (m.at === 'sleep') for (let i = 0; i < 3; i++) { const q = (t * .28 + i / 3) % 1; vx.globalAlpha = Math.sin(q * 3.14); txt('z', sx(wx(...Pl.HUT) + 4 + q * 16 + Math.sin(q * 9) * 3), sy(wy(...Pl.HUT) - 40 - q * 30), 13 + q * 13, '#dff0ff'); } vx.globalAlpha = 1; }
  for (const m of folk.men()) { if (m.in > 0) continue; const X = sx(wx(m.x, m.y)), Y = sy(wy(m.x, m.y)) - (m.sit > 0 || m.boat ? 32 : 25) * Z; if (X < -80 * u || X > cv.width + 80 * u || Y < -40 * u || Y > cv.height + 60 * u) continue; if (m.b) bubble(X, Y, m.b.s); else if (m.tag > 0) { m.tag -= 1 / 30; label(X, Y, m.r.n, '#1f4aa8', '#fff'); } }
  if (parcel) { const X = sx(wx(parcel.x, parcel.y)), Y = sy(wy(parcel.x, parcel.y)) - 30 * Z + Math.sin(t * 5) * 3 * u; label(X, Y, 'Посылка!', '#ffcf5a', '#14213f'); }
  for (const f of flies) { vx.globalAlpha = Math.min(1, (2.2 - f.t) * 1.6); txt(f.s, sx(f.x), sy(f.y) - f.t * 34 * u, 20, f.c); vx.globalAlpha = 1; }
  if (mode && mode.k === 'land') for (const [bx, by] of claims()) label(sx(wx(bx * 3 + 2, by * 3 + 2)), sy(wy(bx * 3 + 2, by * 3 + 2)) - 20 * u, num(K.landCost(c)), '#ffcf5a', '#14213f');
  for (const q of coins) { q.t += 1 / 30; const e = Math.min(1, q.t / q.d), k = e * e; if (q.t > 0) { vx.fillStyle = '#14213f'; const X = q.x + (q.X - q.x) * k, Y = q.y + (q.Y - q.y) * k - Math.sin(e * 3.14) * 40 * u; vx.beginPath(); vx.arc(X, Y, 7 * u, 0, 7); vx.fill(); vx.fillStyle = '#ffcf5a'; vx.beginPath(); vx.arc(X, Y, 5.4 * u, 0, 7); vx.fill(); } } coins = coins.filter(q => q.t < q.d);
}
function txt(s, x, y, px, c) { vx.font = `700 ${px * 1.2 * DPR}px Pix, sans-serif`; vx.textAlign = 'center'; vx.textBaseline = 'middle'; vx.lineJoin = 'round'; vx.lineWidth = 5 * DPR; vx.strokeStyle = '#14213f'; vx.strokeText(s, x, y); vx.fillStyle = c; vx.fillText(s, x, y); }
function label(x, y, s, bg, fg) { const u = DPR; vx.font = `700 ${17 * u}px Pix, sans-serif`; const w = vx.measureText(s).width + 14 * u; vx.fillStyle = '#14213f'; vx.fillRect(x - w / 2 - 2 * u, y - 13 * u, w + 4 * u, 24 * u); vx.fillStyle = bg; vx.fillRect(x - w / 2, y - 11 * u, w, 20 * u); vx.fillStyle = fg; vx.textAlign = 'center'; vx.textBaseline = 'middle'; vx.fillText(s, x, y); }
let bubs = [];
function bubble(x, y, s) {
  const u = DPR; vx.font = `600 ${13 * u}px Golos, sans-serif`; let ls = [s]; if (s.length > 24) { const w = s.split(' '); let best = 1e9; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), m = Math.max(vx.measureText(a).width, vx.measureText(b).width); if (m < best) { best = m; ls = [a, b]; } } }
  const w = Math.max(...ls.map(l => vx.measureText(l).width)) + 20 * u, h = (8 + 16 * ls.length) * u, tx = x; let y0 = y - 7 * u - h; x = Math.max(w / 2 + 6 * u, Math.min(cv.width - w / 2 - 6 * u, x)); for (let n = 0; n < 4; n++) { const o = bubs.find(q => Math.abs(q.x - x) < (q.w + w) / 2 + 3 * u && y0 < q.y + q.h + 4 * u && y0 + h > q.y - 4 * u); if (!o) break; y0 = o.y - h - 6 * u; } bubs.push({ x, y: y0, w, h });
  vx.fillStyle = '#14213f'; vx.beginPath(); vx.roundRect(x - w / 2 - 1.5 * u, y0 - 1.5 * u, w + 3 * u, h + 3 * u, 9 * u); vx.fill(); vx.fillStyle = '#fbfcfe'; vx.beginPath(); vx.roundRect(x - w / 2, y0, w, h, 8 * u); vx.fill(); { const b = Math.max(x - w / 2 + 10 * u, Math.min(x + w / 2 - 10 * u, tx)), e = y0 + h; vx.beginPath(); vx.moveTo(b - 5 * u, e - u); vx.lineTo(b + 5 * u, e - u); vx.lineTo(b, e + 7 * u); vx.fill(); }
  vx.fillStyle = '#14213f'; vx.textAlign = 'center'; vx.textBaseline = 'middle'; ls.forEach((l, i) => vx.fillText(l, x, y0 + (12.5 + i * 16) * u));
}
const left = ms => { const s = Math.ceil(ms / 1000), m = Math.ceil(s / 60); return s < 60 ? s + ' с' : m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч' + (m % 60 ? ' ' + m % 60 + ' мин' : ''); };
const claims = () => { const o = []; for (let x = 0; x < K.GRID; x++) for (let y = 0; y < K.GRID; y++) if (K.canClear(city.cur, x, y)) o.push([x, y]); return o; };
function lots(ox, oy) {
  const c = city.cur, dia = (x, y, z, col) => { const X = wx(x, y) - ox, Y = wy(x, y) - oy; lx.fillStyle = col; lx.beginPath(); lx.moveTo(X, Y + 1); lx.lineTo(X + 32 * z - 2, Y + 16 * z); lx.lineTo(X, Y + 32 * z - 1); lx.lineTo(X - 32 * z + 2, Y + 16 * z); lx.fill(); };
  if (mode.k === 'land') { for (const [x, y] of claims()) dia(x * 3 + 1, y * 3 + 1, 2, '#ffcf5a99'); return; }
  const z = B[mode.b].s, me = mode.i && c.b.find(b => b.i === mode.i); for (const k of c.bl) { const [bx, by] = k.split(',').map(Number); for (let i = 0; i < 2; i += z) for (let j = 0; j < 2; j += z) { const x = bx * 3 + 1 + i, y = by * 3 + 1 + j; if (K.canPlace(c, mode.b, x, y, me)) dia(x, y, z, x === mode.x && y === mode.y ? '#ffcf5acc' : '#5fae7a88'); } }
}
let last = 0, acc = 0;
function loop(ms) { requestAnimationFrame(loop); if (!city.cur || !gnd || document.hidden) return; const dt = Math.min(.1, (ms - last) / 1000); if (dt < .028) return; last = ms; frame++; if (aim) { const dx = aim.x - cam.x, dy = aim.y - cam.y; cam.x += dx * Math.min(1, dt * 4); cam.y += dy * Math.min(1, dt * 4); if (Math.hypot(dx, dy) < 2) aim = null; clampCam(); } folk.step(dt); stepSky(dt); stepTrain(dt); stepBits(dt); draw(ms / 1000); if ((acc += dt) > 1) { acc = 0; second(); } }

/* ================= раз в секунду ================= */
let hourWas = 0;
function second() {
  const c = city.cur; if (!c) return; if (city.mode !== 'intro') { const f = fresh(); f.forEach(g => city.seen.add(g.id)); const done = c.b.filter(b => b.d <= now() && b.d > now() - 1600 && b.d); const rep = K.live(c, f, now()); news(rep); if (done.length) { S.fx('done'); done.forEach(b => { folk.cheer(b.x + B[b.k].s / 2, b.y + B[b.k].s / 2); fly(wx(b.x + B[b.k].s / 2, b.y + B[b.k].s / 2), wy(b.x + 1, b.y + 1) - 40, 'Готово!', '#9ff0b8'); }); } if (city.key) LS.set('seen.' + city.id, now()); }
  if (frame % 1800 < 30) { dark = darkness(); if (season() !== sea) syncWorld(); } dark += (darkness() - dark) * .2; hud(); liveSheet();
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
  view = null; const c = city.cur; if (!c) return; const T = now(); cst = K.stats(c, T); const st = cst, lv = K.levelOf(c.top), nx = K.LEVELS[lv + 1];
  $('name').children[0].textContent = c.name; $('name').children[1].textContent = K.LEVELS[lv].n + (nx ? `, ${num(c.pop)} из ${nx.pop} жителей` : `, ${num(c.pop)} ${pl(c.pop, 'житель', 'жителя', 'жителей')}`); $('sM').textContent = short(c.money); $('sI').textContent = `+${num(st.income)} в час`; $('sP').textContent = num(c.pop); $('sPc').textContent = `из ${num(st.cap)} мест`; $('sH').textContent = Math.round(st.warm * 100) + '%'; $('sHc').textContent = 'тепло'; $('sC').textContent = Math.round(Math.min(1, st.cozy / st.want) * 100) + '%';
  const bad = (k, v) => document.querySelector(`[data-s=${k}]`).classList.toggle('bad', v); bad('people', st.cap < c.pop); bad('heat', st.warm < .85); bad('cozy', st.cozy < st.want * .6); const p = T % K.HOUR / K.HOUR; $('pay').firstElementChild.style.width = p * 100 + '%'; $('pay').title = 'Следующее поступление через ' + left(K.HOUR - T % K.HOUR); foot(); quest(); holPill();
}
let holKey = '';
const low = s => s[0].toLowerCase() + s.slice(1), mult = v => '×' + String(v).replace('.', ',');
function holPill() {
  hol = Cal.holidayAt(now()); const e = $('hol'), nx = hol ? null : Cal.nextHolidays(now(), 1)[0], soon = nx && nx.in <= 4 ? nx : null, nw = hol && city.mode === 'mayor' && !K.feastDone(city.cur, now()), k = city.mode + (hol ? hol.id + nw : soon ? soon.h.id + soon.in : ''); if (k === holKey) return; holKey = k; e.hidden = city.mode === 'intro' || !(hol || soon); if (!hol && !soon) return;
  e.className = 'sign' + (hol ? nw ? ' new' : '' : ' soon'); e.innerHTML = hol ? `${hol.n}<small>доход ${mult(Cal.INC(hol))}, подарки ${mult(Cal.GIFT(hol))}</small>` : `${soon.h.n}<small>${soon.in === 1 ? 'уже завтра' : `через ${soon.in} ${pl(soon.in, 'день', 'дня', 'дней')}`}</small>`;
}
const decs = r => r.querySelectorAll('canvas[data-dec]').forEach(c => { const q = A.decor(c.dataset.dec, sea); c.width = q.w; c.height = q.h; const g = c.getContext('2d'); g.drawImage(q.c, 0, 0); if (q.l) { g.globalAlpha = .6; g.drawImage(q.l, 0, 0); } });
function holidaySheet() {
  const h = hol; if (!h) return calendarSheet(); const c = city.cur, me = city.mode === 'mayor', done = K.feastDone(c, now()); LS.set('holseen', h.id + Cal.holYear(h.id, now()));
  sheet(h.n, `<div class="stack"><div style="display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:start"><div data-face="-1"></div><div><p class="note" style="margin:0 0 4px">${h.f}. Рассказывает дед Тойво</p><p style="margin:0">${h.t}</p></div></div><div class="tbl" style="margin:0">${row('coin', 'Доход города', mult(Cal.INC(h)), 'Каждый час, пока идёт праздник')}${row('man', 'Подарки гостей', mult(Cal.GIFT(h)), `Сейчас гость привозит ${num(cst.gift)}`)}${row('gift', 'На праздничной лавке', '', h.eat)}</div>${me ? done ? `<p class="note" style="margin:0">Праздник удался! В альбоме теперь есть сувенир: ${low(h.sou)}.</p>` : `<button class="btn w" data-do="feast">Начать праздник: +${num(K.feastGift(c, now()))} и сувенир</button>` : ''}<button class="btn g w" data-do="calendar">Календарь и альбом</button></div>`); S.say('', h.t, 't');
}
function calendarSheet() {
  const c = city.cur, t = now(), al = c.al || {}, s0 = Cal.hel(t).s, nx = d => { for (let y = Cal.hel(t).y; ; y++) { const a = d.at(y); if (a[1] >= s0) return a; } }, L = Cal.DAYS.map(d => ({ d, a: nx(d) })).sort((p, q) => p.a[0] - q.a[0]), n = K.album(c);
  sheet('Праздники', `<p style="margin:0 0 4px">Сувениров в альбоме: <b>${n} из ${Cal.DAYS.length}</b>.${n ? ` Подарки гостей больше на ${n * 2}%.` : ''}</p><p class="note" style="margin-top:0">Зайдите в игру в день праздника и нажмите «Начать праздник». Каждый сувенир навсегда прибавляет 2% к подаркам гостей.</p><div class="lst">${L.map(({ d, a }) => { const now0 = a[0] <= s0, k = a[0] - s0; return `<div class="alb ${al[d.id] ? 'ok' : 'no'}"><canvas data-dec="${d.dec}"></canvas><span><b>${d.n}</b><small>${Cal.span(a[0], a[1])}${d.big ? ', большой праздник' : ''}<br>${al[d.id] ? d.sou : 'Сувенир: ' + low(d.sou)}</small></span><u>${al[d.id] ? 'Есть' : ''}${al[d.id] ? '<br>' : ''}${now0 ? 'сегодня' : k === 1 ? 'завтра' : `через ${k} ${pl(k, 'день', 'дня', 'дней')}`}</u></div>`; }).join('')}</div>`); decs($('modal'));
}
function feast() {
  const g = K.feastGift(city.cur, now()), h = hol, r = act({ t: 'feast' }); if (r) return toast('Этот праздник уже отметили', 'no'); close(); show = 14; folk.party(13); S.fx('up'); setTimeout(() => S.fx('cheer'), 400); rain(14, { x: cv.width / 2, y: cv.height * .6 }); toast(`${h.n}! В казну +${num(g)}`, 'good'); toast(`Сувенир в альбоме: ${low(h.sou)}`, 'good'); aim = { x: wx(-.6, 1), y: wy(-.6, 1) - 14 }; holKey = ''; hud();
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
  e.innerHTML = `<div data-face="${a}" data-do="qtalk"></div><div><h3>${n}<small>+${num(q.r)}</small></h3><p>${ok ? 'Готово! Спасибо, мэр. Это в казну.' : esc(q.t)}</p></div><div class="goal"><span>${esc(q.goal)}</span>${ok ? `<button class="btn sm" data-do="qtake">Забрать ${num(q.r)}</button>` : `<button class="btn b sm" data-do="qgo">${q.pick === '@share' ? 'Позвать' : q.pick === '@land' ? 'Выбрать' : q.pick === '@yard' ? 'Зайти' : 'Показать'}</button>`}</div>`; faces(e);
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
const fxOf = (b, l) => { const d = B[b], m = K.UP_MUL[l - 1], r = v => Math.round(v * m), o = []; if (d.cap) o.push(`${r(d.cap)} ${pl(r(d.cap), 'место', 'места', 'мест')}`); if (d.j) { o.push(`${r(d.j)} ${pl(r(d.j), 'работник', 'работника', 'работников')}`); o.push(`до +${num(r(d.j) * d.p)} в час`); } if (d.w) o.push(`тепло +${r(d.w)}`); if (d.c) o.push(`уют +${r(d.c)}`); if (d.g) o.push(`подарки +${d.g * (1 + (l - 1) * .5)}%`); if (d.h) o.push(`просит тепла ${r(d.h)}`); return o; };
function buildSheet() {
  const c = city.cur, lv = K.levelOf(c.top), list = Object.entries(B).filter(([, d]) => d.cat === tab), cats = [['home', 'home'], ['work', 'work'], ['heat', 'heat'], ['cozy', 'cozy'], ['land', 'land']];
  const tabs = `<div class="tabs">${cats.map(([k, i]) => `<button data-tab="${k}" aria-pressed="${tab === k}">${ic(i)}${K.CATS[k] || 'Земля'}</button>`).join('')}</div>`, st = cst;
  const tip = tab === 'home' ? `Жителей ${c.pop}, мест ${st.cap}. Без дома человек не работает.` : tab === 'work' ? `Просто житель платит в казну 3 монеты в час, а работник ещё 12 и больше. Поэтому работа приносит главный доход. Сейчас без работы ${Math.max(0, st.housed - st.busy)}, свободных мест ${Math.max(0, st.places - st.busy)}.` : tab === 'heat' ? `Домам нужно ${st.need}, есть ${st.heat}. В холоде доход падает.` : tab === 'cozy' ? `Уюта ${st.cozy}, хочется ${st.want}. Чем уютнее, тем щедрее налоги.` : '';
  const full = k => { const d = B[k]; for (const q of c.bl) { const [x, y] = q.split(',').map(Number); for (let i = 0; i < 3 - d.s; i++) for (let j = 0; j < 3 - d.s; j++) if (K.canPlace(c, k, x * 3 + 1 + i, y * 3 + 1 + j)) return false; } return true; };
  const body = tab === 'land' ? `<p class="note">Вокруг города лес. Расчистите квартал, и на нём поместятся четыре маленьких дома или один большой.</p><button class="btn w" data-do="landmode">Расчистить квартал за ${num(K.landCost(c))}</button>` :
    `<p class="note" style="margin-top:0">${tip}</p><div class="cards">${list.map(([k, d]) => { const lock = lv < d.lv, mx = d.max && K.count(c, k) >= d.max, co = K.costOf(c, k), no = !lock && !mx && full(k); return `<button class="card ${lock || mx || co > c.money ? 'off' : ''}" data-build="${k}" ${lock || mx ? 'disabled' : ''}><span class="pic" data-pic="${k},1,${K.nextLook(c, k)}"></span><span><b>${d.n}</b><em>${lock ? `Откроется, когда будет «${K.LEVELS[d.lv].n}»: ${K.LEVELS[d.lv].pop} ${pl(K.LEVELS[d.lv].pop, 'житель', 'жителя', 'жителей')}` : mx ? 'Уже стоит, второй не нужен' : no ? (d.s === 2 ? 'Нет пустого квартала, расчистите лес' : 'Нет места, расчистите лес') : d.d}</em><span class="ef">${fxOf(k, 1).map(s => `<span>${s}</span>`).join('')}</span></span>${lock || mx ? '<span></span>' : `<span class="pr">${ic('coin')}${short(co)}</span>`}</button>`; }).join('')}</div>`;
  const sc = document.querySelector('#sheet .in'); const top = onSheet === 'build' && sc && buildSheet.t === tab ? sc.scrollTop : 0; sheet('Строить', body, tabs); onSheet = 'build'; buildSheet.t = tab; if (top) document.querySelector('#sheet .in').scrollTop = top;
}
function startBuild(k) {
  const c = city.cur, d = B[k]; if (c.money < K.costOf(c, k)) { noMoney(K.costOf(c, k)); return; } close(); mode = { k: 'build', b: k, v: K.nextLook(c, k) }; let best = null, bd = 1e9; const a = (cam.x / 32 + cam.y / 16) / 2, b2 = (cam.y / 16 - cam.x / 32) / 2;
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
const row = (i, t, v, n = '', bad) => `<div class="${bad ? 'bad' : ''}">${ic(i)}<span>${t}${n ? `<small>${n}</small>` : ''}</span><b>${v}</b></div>`;
const resAt = i => { const r = city.cur.res, gap = city.cur.pop - r.length; return i < 4 ? r[i] : r[i - gap]; };                    // житель номер i, если его ещё помнят по имени
const idxOf = r => { const l = city.cur.res, i = l.indexOf(r); return i < 4 ? i : i + city.cur.pop - l.length; };
const names = ({ from, to }, max = 6) => { const o = []; for (let i = from; i < to && o.length < max; i++) { const r = resAt(i); if (r) o.push(r.n.split(' ')[0] === 'Дед' ? r.n : r.n); } const more = to - from - o.length; return esc(o.join(', ')) + (more > 0 ? (o.length ? ` и ещё ${num(more)}` : `${num(more)} ${pl(more, 'человек', 'человека', 'человек')}`) : ''); };
function status(b) {                                         // что происходит в здании прямо сейчас
  const c = city.cur, d = B[b.k], T0 = now(), st = cst, mul = K.moodMul(st), pw = K.places(c, T0), o = [], w = b.d > T0, m = K.UP_MUL[(w ? b.l - 1 : b.l) - 1] || 1;
  if (w) o.push(row('clock', b.u ? 'Улучшается' : 'Строится', left(b.d - T0), b.u ? 'Пока работает как раньше' : 'Скоро откроется')); if (w && !b.u) return o.join('');
  const h = pw.home[b.i], j = pw.work[b.i]; if (h) { const n = h.to - h.from; o.push(row('people', 'Живут', `${num(n)}/${num(h.n)}`, n ? names(h) : 'Пока пусто. Ждёт гостей и переселенцев')); o.push(row('coin', 'Платят налог', '+' + num(3 * n * mul), 'Монет в час с этого дома')); }
  if (j) { const n = j.to - j.from, one = d.p * mul; o.push(row('work', 'Работают', `${num(n)}/${num(j.n)}`, n ? names(j) : 'Никого. Нужны жители с жильём', n < j.n)); o.push(row('coin', 'Приносит сейчас', '+' + num(one * n), `В час. Каждый работник даёт ${num(one)}${n < j.n ? `, с полной сменой будет ${num(one * j.n)}` : ''}`)); }
  if (d.w) o.push(row('heat', 'Даёт тепла', num(d.w * m), `Городу нужно ${num(st.need)}, всего есть ${num(st.heat)}`, st.warm < 1)); if (d.c) o.push(row('cozy', 'Уют', '+' + num(d.c * m), `В городе ${num(st.cozy)}, жителям хочется ${num(st.want)}`)); if (d.g) o.push(row('gift', 'Подарки гостей', `+${d.g * (1 + (b.l - 1) * .5)}%`, `Сейчас гость привозит ${num(st.gift)}`));
  const inn = folk.inside(b.i); if (inn.length) o.push(row('home', 'Сейчас внутри', num(inn.length), esc(inn.slice(0, 4).join(', ')))); return o.join('');
}
function houseSheet(b) {
  const c = city.cur, d = B[b.k], me = city.mode === 'mayor', w = b.d > now(), lv = K.levelOf(c.top), up = K.upCost(b), ul = K.upLevel(b);
  sheet(d.n + (b.l > 1 ? `, ${b.l} уровень` : ''), `<div class="stack"><div class="card" style="grid-template-columns:96px 1fr"><span class="pic" style="width:96px;height:88px" data-pic="${b.k},${b.l},${K.lookOf(b)}"></span><span><em style="font-size:15px;color:var(--ink)">${d.d}</em>${d.h ? `<em style="margin-top:4px">На отопление: ${num(d.h * K.UP_MUL[b.l - 1])} тепла</em>` : ''}</span></div><div class="tbl" id="live" data-b="${b.i}" style="margin:0">${status(b)}</div>${me ? `${b.l < 3 ? `<button class="btn w" data-up="${b.i}" ${w || lv < ul ? 'disabled' : ''}>${lv < ul ? `Улучшить можно, когда будет «${K.LEVELS[ul].n}»` : `Улучшить за ${num(up)}`}</button><p class="note" style="margin:-2px 0 0">Станет: ${fxOf(b.k, b.l + 1).join(', ')}</p>` : '<p class="note" style="margin:0">Лучше уже некуда.</p>'}<p class="note" style="margin:4px 0 -4px">Вид можно сменить, на доход он не влияет</p><div class="looks" aria-label="Вид постройки">${[0, 1, 2].map(v => `<button data-look="${b.i}|${v}" data-pic="${b.k},${b.l},${v}" aria-pressed="${v === K.lookOf(b)}" aria-label="Вид ${v + 1}"></button>`).join('')}</div><div class="two"><button class="btn g" data-move="${b.i}">Перенести</button><button class="btn r" data-sell="${b.i}">Снести</button></div>` : ''}</div>`);
}
function liveSheet() { const e = $('live'); if (!e) return; const b = city.cur.b.find(b => b.i === +e.dataset.b); if (!b) return close(); const h = status(b); if (e.h !== h) { e.h = h; e.innerHTML = h; } }
function stationSheet() {
  const c = city.cur, me = city.mode === 'mayor', lv = K.levelOf(c.top), co = K.ST_COST[c.st], h = K.ST_HOURS[c.st - 1]; sheet('Вокзал', `<div class="stack"><div class="card" style="grid-template-columns:130px 1fr"><span class="pic" style="width:130px;height:100px" data-pic="station,${c.st}"></span><span><em style="font-size:14.5px">Сюда приезжают гости по ссылке. А раз в ${h} ${pl(h, 'час', 'часа', 'часов')} поезд привозит и случайного переселенца, если есть свободное жильё и уют.</em></span></div>${me ? c.st < 5 ? `<button class="btn w" data-do="station" ${lv < c.st ? 'disabled' : ''}>${lv < c.st ? `Улучшить можно, когда будет «${K.LEVELS[c.st].n}»` : `Улучшить за ${num(co)}`}</button><p class="note" style="margin:-2px 0 0">Поезд будет ходить каждые ${K.ST_HOURS[c.st]} ${pl(K.ST_HOURS[c.st], 'час', 'часа', 'часов')}.</p>` : '<p class="note" style="margin:0">Чаще поезда уже не бегают.</p>' : ''}<p class="note" style="margin:0">Гостей за всё время: ${num(c.gt)}</p></div>`);
}
function statSheet() {
  const c = city.cur, st = cst, T = now();
  sheet('Как дела в городе', `<div class="tbl">${row('coin', 'Доход в час', '+' + num(st.income), `Следующее поступление через ${left(K.HOUR - T % K.HOUR)}, даже если игра закрыта`)}${row('home', 'Жильё', `${num(st.housed)}/${num(c.pop)}`, st.cap < c.pop ? `${c.pop - st.cap} ${pl(c.pop - st.cap, 'человек ночует', 'человека ночуют', 'человек ночуют')} на вокзале. Нужны дома` : `Свободно мест: ${num(st.cap - c.pop)}`, st.cap < c.pop)}${row('work', 'Работа', `${num(st.busy)}/${num(st.places)}`, st.housed > st.busy ? `Без работы: ${num(st.housed - st.busy)}. Работник приносит от 12 монет в час, безработный только 3` : st.places > st.busy ? `Не хватает людей: ${num(st.places - st.busy)}. Зовите гостей` : 'Все при деле', st.housed > st.busy)}${row('heat', 'Тепло', `${num(st.heat)}/${num(st.need)}`, (st.warm < 1 ? 'Не хватает. Из-за холода доход ниже' : 'Всем тепло') + (st.wood ? `. Дрова деда Тойво дают ${num(st.wood)}` : ''), st.warm < 1)}${row('cozy', 'Уют', `${num(st.cozy)}/${num(st.want)}`, `Настроение ${st.mood}%. Оно умножает доход${st.rab ? `. Сытые кролики дают ${num(st.rab)}` : ''}`, st.cozy < st.want)}${row('gift', 'Подарок гостя', '+' + num(st.gift), 'Столько привезёт следующий, кто зайдёт по ссылке')}${st.bath ? row('heat', 'После баньки', mult(K.BATH_UP), `Доход выше ещё ${left(K.bathLeft(c, T))}, уже посчитан`) : ''}${st.hol ? row('clock', st.hol.n, mult(Cal.INC(st.hol)), 'Праздничный доход, уже посчитан') : ''}</div><p class="note">Всего заработано: ${num(c.earned)}. Гостей по ссылке: ${num(c.gt)}.</p>`);
}
function peopleSheet() {
  const c = city.cur, r = [c.res[0], ...c.res.slice(1).reverse().slice(0, 120)], day = t => { const d = K.dayOf(now()) - K.dayOf(t); return d <= 0 ? 'сегодня' : d === 1 ? 'вчера' : d + ' ' + pl(d, 'день', 'дня', 'дней') + ' назад'; };
  const pw = K.places(c, now()), wk = p => { const i = idxOf(p), e = Object.entries(pw.work).find(([, v]) => i >= v.from && i < v.to), b = e && c.b.find(b => b.i === +e[0]); return b ? B[b.k].n : i < cst.housed ? 'ищет работу' : 'ищет дом'; };
  const busy = p => { const m = folk.find(p); return p.a === -1 ? whereIs()[0] : m && m.trip ? tripOf(m) : wk(p); };
  sheet(`Жители: ${num(c.pop)}`, `<div class="lst"><button class="man" data-do="finddeer"><canvas id="dz" width="40" height="40"></canvas><span><b>Олень Кузьма</b><small>гуляет сам по себе, любит, когда гладят</small></span><u>Найти</u></button>${r.map(p => `<button class="man" data-man="${p.t}|${p.a}"><span data-face="${p.a}"></span><span><b>${esc(p.n)}</b><small>${busy(p)}, ${K.jobFor(p.a)}${p.g ? '. Гость по ссылке' : ''}, ${day(p.t)}</small></span><u>Открыть</u></button>`).join('')}</div>${c.pop > r.length ? `<p class="note">И ещё ${num(c.pop - r.length)}, всех не упомнишь.</p>` : ''}`); const z = $('dz').getContext('2d'), q = A.kuzma(0); z.fillStyle = '#b9d8b0'; z.fillRect(0, 0, 40, 40); z.drawImage(q.c, 3, 2);
}
function shareSheet() {
  const c = city.cur, st = cst; sheet('Позвать гостей', `<div class="stack"><p style="margin:0">Отправьте ссылку кому угодно. Человек просто откроет её, и в городе станет на одного жителя больше.</p><div class="tbl" style="margin:0"><div>${ic('man')}<span>Новый житель<small>С именем, работой и шапкой</small></span><b>+1</b></div><div>${ic('coin')}<span>Подарок в казну<small>Растёт вместе с доходом города</small></span><b>+${num(st.gift)}</b></div><div>${ic('clock')}<span>Раз в сутки<small>С одного телефона засчитывается один раз в день</small></span><b></b></div></div>${city.rev ? `<input class="f" readonly value="${esc(link())}" aria-label="Ссылка на город"><div class="two"><button class="btn g" data-do="copy">Копировать</button><button class="btn" data-do="send">Отправить</button></div>` : '<p class="note" style="margin:0">Город ещё не в сети, поэтому ссылки пока нет. Она появится здесь сама, как только заработает общая база.</p>'}</div>`);
}
const invite = () => `Я строю город «${city.cur.name}». Открой ссылку, станешь жителем и привезёшь подарок в казну. Заходить можно каждый день!`;
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Ссылка скопирована', 'good'); return 1; } catch (e) { toast('Скопируйте ссылку из поля вручную'); } }
function setSheet() {
  const o = S.opts(), sw = (k, t) => `<button class="sw" data-sw="${k}" aria-pressed="${!!o[k]}">${t}<u></u></button>`, me = city.mode === 'mayor', my = LS.get('my', []);
  sheet('Настройки', `${me ? `<label class="note" style="display:block;margin:0 0 6px">Название города</label><div style="display:grid;grid-template-columns:1fr auto;gap:8px;margin-bottom:12px"><input class="f" id="cn" maxlength="18" value="${esc(city.cur.name)}"><button class="btn b" data-do="rename">Сохранить</button></div>` : ''}${sw('s', 'Звуки')}${sw('v', 'Голоса жителей')}${sw('m', 'Музыка')}<div style="padding:11px 0;border-bottom:1px solid #d9e2ef"><b style="font-weight:600">Реплик на улицах в минуту</b><div class="seg">${[[0, 'Молчат'], [3, '3'], [6, '6'], [12, '12']].map(([n, t]) => `<button data-rate="${n}" aria-pressed="${talkRate === n}">${t}</button>`).join('')}</div></div><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0"><span class="note" style="margin:0">Сейчас играет: <b id="tune" style="color:var(--ink)">${esc(S.track() || 'тишина')}</b></span><button class="btn g sm" data-do="nexttune">Другая</button></div>${me && city.rev ? `<h3 style="font-size:18px;margin:18px 0 4px">Ключ мэра</h3><p class="note" style="margin-top:0">По этой ссылке можно строить и тратить казну: для второго мэра или другого телефона. Сохраните её и себе: если стереть данные браузера, город вернётся только по ней. Гостям её не давайте.</p><button class="btn g w" data-do="keylink">Копировать ключ мэра</button>` : ''}${my.length > 1 || !me ? `<h3 style="font-size:18px;margin:18px 0 8px">Мои города</h3><div class="stack">${my.map(c => `<a class="btn g" style="text-decoration:none;text-align:center" href="${esc(link(c.id))}">${esc(c.name || c.id)}</a>`).join('')}</div>` : ''}<h3 style="font-size:18px;margin:18px 0 8px">Ещё один город</h3><button class="btn g w" data-do="newcity">Основать новый</button><p class="note" style="margin-top:18px">Город, жители и музыка сделаны кодом, без готовых картинок.${S.VOICE.size ? ' Голоса озвучены в ElevenLabs (elevenlabs.io).' : ''}</p>`);
}
const SAID = { [-1]: [['t_tap1', 'Тихо. Клюёт.'], ['t_tap2', 'Рыба сегодня умная пошла. Вчерашняя глупее была.']], [-2]: [['m_tap1', 'Письма есть, а почтового ящика нет. Ничего, я громко кричу.']], [-3]: [['l_tap1', 'Если что-то гудит, это не я. Это напряжение.']], [-4]: [['n_tap1', 'А вы знали, что наш олень умеет улыбаться? Только он стесняется.']] };
function manSheet(r) {
  if (r.a === -1) return toivoSheet(); const c = city.cur, who = { [-1]: 't', [-2]: 'm', [-3]: 'l', [-4]: 'n' }[r.a] || 'g', v = SAID[r.a], p = v && Math.random() < .3 ? v[Math.random() * v.length | 0] : ['', folk.phrase(r.a, !!A.look(r.a).kid, folk.find(r))]; S.say(p[0], p[1], who); const m = folk.find(r), i = idxOf(r), pw = K.places(c, now()), at = o => { const e = Object.entries(o).find(([, q]) => i >= q.from && i < q.to); return e && c.b.find(b => b.i === +e[0]); }, h = at(pw.home), w = at(pw.work);
  if (m && !(m.in > 0)) { m.b = { s: p[1], t: 5 }; m.w = Math.max(m.w, 4); m.m = false; }
  sheet(r.n, `<div class="stack"><div style="display:grid;grid-template-columns:96px 1fr;gap:14px;align-items:center"><div data-face="${r.a}"></div><div><p style="margin:0 0 6px;font-size:17px">${esc(p[1])}</p><p class="note" style="margin:0">${K.jobFor(r.a)}${r.g ? '. В городе по ссылке' : ''}</p></div></div><div class="tbl" style="margin:0">${row('home', 'Живёт', h ? B[h.k].n : 'на вокзале', h ? '' : 'Постройте ещё жильё', !h)}${row('work', 'Работает', w ? B[w.k].n : 'нигде', w ? `${T.JOB[w.k]}, приносит ${num(B[w.k].p * K.moodMul(cst))} в час` : h ? 'Постройте лавку или фабрику' : 'Без дома на работу не берут', !w)}${m && m.trip ? row('land', 'Сейчас', tripOf(m)) : ''}</div>${m ? `<button class="btn b w" data-show="${r.t}|${r.a}">${m.in > 0 ? 'Сейчас внутри, показать где' : m.trip ? 'Показать, где это' : 'Показать на улице'}</button>` : ''}${city.mode === 'mayor' && r.a >= 0 ? `<button class="btn g w" data-ren="${r.t}|${r.a}">Переименовать</button>` : ''}</div>`); const f = document.querySelector('#sheet .face'); if (f) f.style.cssText = 'width:96px;height:96px';
}
const tripOf = m => m.trip.k === 'fish' ? 'на рыбалке' : m.ski ? 'на лыжах' : 'в лесу';
/* ---- дед Тойво и его двор ---- */
function whereIs() {                                         // коротко для списка и подробнее для таблички
  const o = folk.toivo, w = sea === 'winter'; if (o.goal) return [{ sleep: 'идёт домой спать', yard: 'идёт домой', lake: 'идёт на рыбалку', town: 'собрался в город', sauna: 'идёт в баню', square: 'идёт на праздник' }[o.goal], 'Дед в пути и никуда не торопится.'];
  return { sleep: ['спит дома', 'Тсс, Тойво спит до половины седьмого. Хозяйничайте потихоньку.'], yard: ['дома, во дворе', 'Тойво дома, возится по хозяйству.'], lake: [w ? 'на льду с удочкой' : 'на мостках с удочкой', w ? 'Тойво на льду с удочкой. К вечеру вернётся, и хорошо бы не с пустыми руками.' : 'Тойво сидит на мостках и следит за поплавком.'], town: ['гуляет где-то в городе', 'Тойво ушёл гулять по городу. Найдёте его там, угостит.'], sauna: ['парится в бане', 'Тойво парится. Слышите? Поёт.'], square: ['на празднике, на площади', 'Тойво на площади, рассказывает всем про праздник.'] }[o.at] || ['где-то рядом', ''];
}
function toivoSheet(found, met) {
  const c = city.cur, o = folk.toivo, p = folk.phrase(-1), at = o.goal ? '' : o.at, more = whereIs()[1]; S.say('', p, 't'); if (!o.hid) { o.b = { s: p, t: 5 }; if (!o.goal && o.at === 'town' && !(o.in > 0)) { o.w = Math.max(o.w, 4); o.m = false; } }
  sheet('Дед Тойво', `<div class="stack"><div style="display:grid;grid-template-columns:96px 1fr;gap:14px;align-items:center"><div data-face="-1"></div><div><p style="margin:0 0 6px;font-size:17px">${esc(at === 'sleep' ? 'Хр-р-р... пс-с-с...' : p)}</p><p class="note" style="margin:0">рыбак и старожил</p></div></div>${found ? `<p style="margin:0"><b>Глазастый! Нашли деда в городе.</b> Он угостил рыбкой, в казну +${num(found)}.</p>` : ''}<div class="tbl" style="margin:0">${row('clock', 'Сейчас', '', found ? 'Гуляет по городу' : met || more)}${row('home', 'Живёт', '', 'Своя изба у озера, за площадью')}${row('work', 'Рыбачит', '+' + num(K.FISH_PAY * K.moodMul(cst)), 'В час, улов сдаёт в казну')}</div><button class="btn w" data-do="yard">Зайти к нему во двор</button>${at && at !== 'town' && at !== 'sleep' && at !== 'sauna' ? '<button class="btn b w" data-do="findtoivo">Показать деда</button>' : ''}</div>`); const f = document.querySelector('#sheet .face'); if (f) f.style.cssText = 'width:96px;height:96px';
}
// Дед гуляет по городу: кто первым за день его заметил, тому рыбка
function spotted() { const g = K.petGift(city.cur, now()), ok = city.mode === 'mayor' && folk.toivo.at === 'town' && !folk.toivo.goal && !act({ t: 'spot' }); if (ok) { S.fx('coins'); rain(5, { x: cv.width / 2, y: cv.height / 2 }); } toivoSheet(ok ? g : 0, folk.toivo.at === 'town' && !folk.toivo.goal ? city.mode === 'mayor' ? 'Гуляет по городу. Рыбкой сегодня уже угостил.' : 'Гуляет по городу и рад, что его узнали.' : ''); }
const aimYard = () => { aim = { x: wx(-4.8, 0), y: wy(-4.8, 0) + 26 }; };
function yardSheet() {
  const c = city.cur, me = city.mode === 'mayor', T = now(), st = cst, [w, more] = whereIs(), wl = K.woodLeft(c, T), co = K.woodCost(c, T), fd = K.dayOf(c.rab || 0) >= K.dayOf(T), nr = K.rabbits(c), bl = K.bathLeft(c, T), rabs = `${nr} ${pl(nr, 'кролик', 'кролика', 'кроликов')}`;
  const line = (i, t, n, b) => `<div>${ic(i)}<span>${t}<small>${n}</small></span>${me ? b : '<b></b>'}</div>`, btn = (d, t, off) => `<button class="btn sm" data-do="${d}" ${off ? 'disabled' : ''}>${t}</button>`;
  sheet('Двор деда Тойво', `<div class="stack"><div style="display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:center"><div data-face="-1"></div><p style="margin:0">${more}</p></div><div class="tbl" style="margin:0">${line('heat', 'Поколоть дров', `Городу +${num(K.woodHeat(st.need))} тепла на сутки. ${wl ? `В поленнице запас на ${left(wl)}` : 'Сейчас поленница пустая'}`, wl > K.WOOD_MAX - K.DAY ? btn('wood', 'Полно', 1) : btn('wood', `За ${num(co)}`))}${line('cozy', 'Покормить кроликов', `Уют +${num(K.rabbitCozy(st.want))} на сутки. В загоне ${rabs}${nr < 9 ? ', сытые быстро размножаются' : ''}`, btn('rabbit', fd ? 'Сыты' : 'Покормить', fd))}${line('coin', 'Сходить в баню', bl ? `Город бодрый: доход ${mult(K.BATH_UP)} ещё ${left(bl)}` : `Доход ${mult(K.BATH_UP)} на ${K.BATH_H} часов. Уйдёт дров на ${K.BATH_H} часов`, bl ? btn('bath', 'Остывает', 1) : wl < K.BATH_H * K.HOUR ? btn('bath', 'Нет дров', 1) : btn('bath', 'В баню'))}</div>${me ? '' : '<p class="note" style="margin:0">Дрова и баня на совести мэра, а кроликов может погладить каждый.</p>'}</div>`);
}
const chore = (k, end) => { close(); aimYard(); folk.errand(k, end); };
function rabbitTap() {                                       // нажали на загон: покормить, а если сыты, просто погладить
  const P = Pl.PEN, X = wx((P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2), Y = wy((P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2); if (city.mode === 'mayor' && K.dayOf(city.cur.rab || 0) < K.dayOf(now())) return DO.rabbit(); S.fx('munch'); folk.treat(4); for (let i = 0; i < 3; i++) setTimeout(() => fly(X + (i - 1) * 12, Y - 18 - i * 3, '\u2665', '#ff8fa0'), i * 160); toast(folk.pick(T.RABBIT));
}
function petDeer() {                                         // погладить оленя; раз в день он находит в сугробе монеты
  const d = folk.deer, X = wx(d.x, d.y), Y = wy(d.x, d.y); d.joy = 4; d.w = Math.max(d.w, 4); d.m = false; d.tag = Math.max(d.tag, 4); S.fx('bell'); for (let i = 0; i < 3; i++) setTimeout(() => fly(X + (i - 1) * 9, Y - 36 - i * 3, '\u2665', '#ff8fa0'), i * 160); const g = K.petGift(city.cur, now());
  if (city.mode === 'mayor' && !act({ t: 'pet' })) { S.fx('coins'); fly(X, Y - 50, '+' + num(g)); rain(5, { x: cv.width / 2, y: cv.height / 2 }); toast(`Кузьма нашёл ${sea === 'winter' ? 'в сугробе' : 'в траве'} монеты: +${num(g)}`, 'good'); } else toast(folk.pick(T.DEER_TAP));
}

/* ---- гость ---- */
const dev = () => { let d = LS.get('dev', ''); if (!/^[a-z0-9]{20}$/.test(d)) { d = N.rid(20); LS.set('dev', d); } return d; };
function ticket(f) {
  const v = city.visit; if (!v) return void (f.innerHTML = ''); const nn = city.cur.pop + 1;
  if (v.st === 'ticket') { f.innerHTML = `<div id="ticket"><div class="hd"><div><h2>Билет в один конец</h2><small>${hol ? `${hol.n} в городе «${esc(city.cur.name)}»! Ваш подарок сегодня ${mult(Cal.GIFT(hol))}` : `${esc(city.cur.name)}, северное направление`}</small></div><div class="no">№${nn}</div></div><div class="me"><canvas width="32" height="32"></canvas><div><input class="f" maxlength="18" value="${esc(v.n)}" aria-label="Имя жителя"><button class="dice" data-do="dice">Другое лицо и имя</button></div></div><button class="btn w" data-do="arrive">Приехать (<span id="cd">${v.cd}</span>)</button></div>`; const c = f.querySelector('canvas'); c.getContext('2d').drawImage(A.portrait(v.a).c, 0, 0); const i = f.querySelector('input'); i.addEventListener('focus', () => v.hold = 1); i.addEventListener('blur', () => v.hold = 0); i.addEventListener('input', () => { v.n = i.value; }); i.addEventListener('keydown', e => e.key === 'Enter' && arrive()); }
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
  const n = K.cleanName($('nn').value); if (!n) { toast('Придумайте другое название, буквами', 'no'); return S.fx('no'); } S.start(); S.fx('up'); city.id = N.rid(7); city.key = N.rid(24); city.rev = 0; city.base = K.newCity(n, now()); city.cur = clone(city.base); city.raw = {}; city.pend = []; city.sent = []; city.seen = new Set(); city.abs = new Set(); folk.reset(); LS.set('news', NEWS); mine(city.id, { key: city.key, name: n }); history.replaceState(null, '', link()); startMayor(); commit(); setTimeout(() => callTrain(), 2500);
}
function startMayor() { city.mode = 'mayor'; footKey = ''; $('ui').classList.remove('intro'); showUI(true); syncWorld(); cam = { x: wx(3.4, 3.4), y: wy(3.4, 3.4) + 18 }; clampCam(); netNote(); hud(); }
// Первый заход в день праздника: дед Тойво рассказывает, что отмечаем
const greet = () => { if (!hol || city.mode !== 'mayor' || K.feastDone(city.cur, now()) || LS.get('holseen', '') === hol.id + Cal.holYear(hol.id, now())) return false; holidaySheet(); return true; };
// Один раз рассказать хозяину старого города, что появилось нового
const NEWS = 5;
function news5() {
  if (city.mode !== 'mayor' || LS.get('news', 0) >= NEWS) return false; LS.set('news', NEWS); const p = 'Мэр, у меня новоселье! Своя изба у озера, за площадью. Ночью сплю, днём рыбачу или гуляю по городу.'; S.say('', p, 't');
  sheet('Новоселье у деда Тойво', `<div class="stack"><div style="display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:center"><div data-face="-1"></div><p style="margin:0">${p}</p></div><div class="tbl" style="margin:0">${row('heat', 'Поколоть дров', '', 'За монеты, зато в городе теплее')}${row('cozy', 'Покормить кроликов', '', 'Раз в день, городу уютнее')}${row('coin', 'Сходить в баню', '', 'После неё доход выше')}</div><button class="btn w" data-do="news">Зайти в гости</button></div>`); return true;
}
const hello = () => greet() || news5();
const showUI = v => ['top', 'stat', 'pay'].forEach(i => $(i).hidden = !v);
function away(rep, ms) {                                     // что случилось, пока мэра не было
  if (!rep || (!rep.hours && !rep.guests.length)) return; const g = rep.guests, c = city.cur, r = (i, t, v, n) => `<div>${ic(i)}<span>${t}<small>${n}</small></span><b>${v}</b></div>`;
  sheet('Пока вас не было', `<div class="stack"><div style="display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:center"><div data-face="-2"></div><p style="margin:0">Мэр, докладываю. Прошло ${left(ms)}, все живы, чайник горячий.</p></div><div class="tbl" style="margin:0">${rep.coins ? r('coin', 'Доход города', '+' + num(rep.coins), `За ${rep.hours} ${pl(rep.hours, 'час', 'часа', 'часов')}`) : ''}${g.length ? r('man', 'Гости по ссылке', '+' + g.length, esc(g.slice(-4).map(x => x.n).join(', ')) + (g.length > 4 ? ' и другие' : '')) : ''}${g.length ? r('gift', 'Подарки от гостей', '+' + num(rep.gifts), 'Уже в казне') : ''}${rep.settlers ? r('people', 'Переселенцы', '+' + rep.settlers, 'Приехали поездом сами') : ''}</div><button class="btn w" data-do="take">Принято</button></div>`);
}
async function boot() {
  const c = LS.get('opt', null); if (c) S.set(c); S.onTrack(n => setTimeout(() => toast('Играет: ' + n), 900)); size(); N.sync(); let id = (params.get('c') || '').replace(/[^a-z0-9]/g, '').slice(0, 12); const h = new URLSearchParams(location.hash.slice(1)), key = h.get('m'), my = LS.get('my', []);
  if (!id && my.length) id = my[my.length - 1].id; if (id && key && /^[a-z0-9]{24}$/.test(key)) { try { if (await N.get(`/p/${id}/${key}`)) { mine(id, { key }); toast('Вы теперь тоже мэр этого города', 'good'); } } catch (e) { toast('Ключ мэра не подошёл', 'no'); } history.replaceState(null, '', link(id)); }
  const me = id && LS.get('my', []).find(x => x.id === id && x.key), demo = () => { city.cur = K.newCity('Заходинск', now()); city.cur.b.push({ i: 2, k: 'sauna', x: 5, y: 1, l: 1, d: 0 }, { i: 3, k: 'bakery', x: 1, y: 4, l: 1, d: 0 }, { i: 4, k: 'duplex', x: 4, y: 4, l: 1, d: 0 }, { i: 5, k: 'lamp', x: 5, y: 2, l: 1, d: 0 }, { i: 6, k: 'snowman', x: 2, y: 5, l: 1, d: 0 }); };
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]); dark = darkness();
  if (id) {
    city.id = id; let t = null, err = null; try { t = await N.get(`/c/${id}`); } catch (e) { err = e; } if (me) {
      city.key = me.key; const L = LS.get('c.' + id, null); if (t && t.s) { const first = L && !L.rev && wrote(t, L.sent); city.raw = t.g || {}; city.base = first ? L.s : JSON.parse(t.s.j); city.rev = t.s.rev; city.abs = absOf(t.s.abs); city.online = true; if (first) commitSoon(300); if (L && L.pend) { city.pend = L.pend; city.sent = first ? [] : L.sent || []; settle(); } } else if (L) { city.base = L.s; city.rev = L.rev; city.pend = L.pend || []; city.sent = L.sent || []; city.abs = new Set(L.abs || []); }
      if (city.base) { const seen = LS.get('seen.' + id, 0), rep = rebuild(seen); startMayor(); if (city.online) live(); if (!city.rev || city.pend.length) commitSoon(300); if (err) netNote(1); if (rep.up) setTimeout(() => toast('Город вырос: ' + K.LEVELS[rep.up].n, 'good'), 1500); away(rep, now() - (seen || city.base.t)); if (!$('modal').innerHTML) setTimeout(() => { if (!$('modal').innerHTML && !mode) hello(); }, 1800); requestAnimationFrame(loop); return; }
    } else if (t && t.s) { adopt(t); showUI(true); syncWorld(); startGuest(); hud(); requestAnimationFrame(loop); return; } city.lost = !err; city.id = null;
  }
  demo(); city.mode = 'intro'; showUI(false); syncWorld(); cam = { x: wx(3.2, 3.2), y: wy(3.2, 3.2) + 60 }; clampCam(); hud(); requestAnimationFrame(loop);
}

/* ================= нажатия ================= */
const DO = {
  close, build: () => buildSheet(), people: () => peopleSheet(), share: () => { shareSheet(); }, unmode: () => { mode = null; qKey = ''; hud(); }, put, found, dice, arrive: () => arrive(), landmode: () => { close(); mode = { k: 'land' }; aimLand(); hud(); },
  daily: () => { const g = K.dailyGift(city.cur, now()); if (!act({ t: 'daily' })) { S.fx('coins'); rain(10, { x: cv.width * .8, y: cv.height * .25 }); toast(`Обошли город. В казну +${num(g)}`, 'good'); } },
  qgo: () => { const q = K.QUESTS[city.cur.q]; if (q.pick === '@share') shareSheet(); else if (q.pick === '@yard') DO.yard(); else if (q.pick === '@land') { if (city.cur.money < K.landCost(city.cur)) noMoney(K.landCost(city.cur)); else DO.landmode(); } else { tab = B[q.pick].cat; startBuild(q.pick); } },
  qtake: () => { const q = K.QUESTS[city.cur.q]; if (!act({ t: 'quest', id: q.id })) { S.fx('coins'); rain(8, { x: cv.width * .7, y: cv.height * .8 }); toast(`Награда: +${num(q.r)}`, 'good'); if (city.cur.res.some(r => r.a === -4) && !folk.men().some(m => m.a === -4)) { const r = city.cur.res.find(r => r.a === -4); named.add(r.a + '/' + r.t); callTrain({ r }); } hud(); } },
  qtalk: () => { const q = K.QUESTS[city.cur.q]; if (!q) return; S.say(q.id, q.t, q.who); if (qMin) { qMin = false; qKey = q.id; quest(); } },
  station: () => { const c = K.ST_COST[city.cur.st], r = act({ t: 'station' }); if (r === 'money') return noMoney(c); if (r) return toast(WHY[r], 'no'); S.fx('done'); close(); toast('Вокзал подрос, поезда ходят чаще', 'good'); },
  copy: () => { copy(link()); act({ t: 'shared' }); }, send: async () => { act({ t: 'shared' }); if (navigator.share) { try { await navigator.share({ title: city.cur.name, text: invite(), url: link() }); } catch (e) { } } else copy(invite() + ' ' + link()); },
  sendon: async () => { const t = `Я теперь живу в городе «${city.cur.name}». Открой ссылку и приезжай тоже!`; if (navigator.share) { try { await navigator.share({ title: city.cur.name, text: t, url: link() }); } catch (e) { } } else copy(t + ' ' + link()); },
  keylink: () => copy(link() + '#m=' + city.key), rename: () => { const r = act({ t: 'name', n: $('cn').value }); if (r) return toast('Такое название не подойдёт', 'no'); mine(city.id, { name: city.cur.name }); close(); toast('Город переименован', 'good'); },
  newcity: () => { const m = LS.get('my', []); if (city.mode === 'guest' && m.length) return location.assign(link(m[m.length - 1].id)); close(); city.mode = 'intro'; city.lost = false; city.visit = null; if (stop) { stop(); stop = null; } city.key = null; showUI(false); $('quest').hidden = true; $('net').hidden = true; $('hol').hidden = true; holKey = footKey = ''; hud(); },
  yard: () => { aimYard(); yardSheet(); }, findtoivo: () => { const o = folk.toivo; close(); aim = { x: wx(o.x, o.y), y: wy(o.x, o.y) }; },
  wood: () => { const c = city.cur, co = K.woodCost(c, now()), r = act({ t: 'wood' }); if (r === 'money') return noMoney(co); if (r) return toast('Поленница полная, больше трёх суток не влезет', 'no'); const g = cst.wood; chore('wood', () => { S.fx('done'); fly(wx(...Pl.SHED), wy(...Pl.SHED) - 26, `+${num(g)} тепла`, '#ffb36b'); toast(`Дрова наколоты: тепло +${num(g)} на сутки`, 'good'); }); },
  rabbit: () => { const n = K.rabbits(city.cur), r = act({ t: 'rabbit' }); if (r) return toast('Сегодня кролики уже сыты'); const g = cst.rab, k = K.rabbits(city.cur); chore('rabbit', () => { S.fx('munch'); fly(wx(Pl.PEN.x1, Pl.PEN.y0), wy(Pl.PEN.x1, Pl.PEN.y0) - 20, `+${num(g)} уюта`, '#ff8fa0'); crowd(); toast(k > n ? `Пополнение! В загоне теперь ${k} ${pl(k, 'кролик', 'кролика', 'кроликов')}` : `Кролики сыты: уют +${num(g)} на сутки`, 'good'); }); },
  bath: () => { const r = act({ t: 'bath' }); if (r === 'wood') return toast('Баня холодная. Сначала поколите дров', 'no'); if (r) return toast('Баня ещё не остыла после прошлого раза', 'no'); S.fx('steam'); chore('bath', () => { S.fx('steam'); const [x, y] = Pl.BATH; for (let i = 0; i < 12; i++) puffs.push({ x: wx(x, y) + 6 + Math.random() * 16, y: wy(x, y) - 8 - Math.random() * 12, t: 0, l: 1.6, w: .5, s: 1 }); fly(wx(x, y), wy(x, y) - 34, `доход ${mult(K.BATH_UP)}`, '#ffcf5a'); toast(`С лёгким паром, мэр! Доход ${mult(K.BATH_UP)} на ${K.BATH_H} часов`, 'good'); }); },
  news: () => { close(); aimYard(); setTimeout(() => toast('Нажмите на избу, поленницу, баню или кроликов'), 900); },
  finddeer: () => { const d = folk.deer; close(); d.tag = 15; d.w = Math.max(d.w, 5); d.m = false; aim = { x: wx(d.x, d.y), y: wy(d.x, d.y) }; },
  nexttune: () => { S.nextTrack(); setTimeout(() => { const e = $('tune'); if (e) e.textContent = S.track() || 'тишина'; }, 60); },
  holiday: () => holidaySheet(), calendar: () => calendarSheet(), feast: () => feast(),
  take: () => { close(); S.start(); S.fx('coins'); rain(12); if (!hello()) setTimeout(() => S.say('m_tax', 'Казна пополнилась! Я пересчитала. Два раза.', 'm'), 500); },
};
addEventListener('click', e => {
  S.start(); if (performance.now() - tapT < 400 && e.target !== cv) return;          // это хвост того же касания, которым открыли табличку
  if (e.target.id === 'veil') return close(); const t = e.target.closest('button,[data-do]'); if (!t || t.disabled) return; const d = t.dataset;
  if (t.id === 'gear') { S.fx('tap'); return setSheet(); } if (t.id === 'name' || d.s) { S.fx('tap'); return statSheet(); }
  if (d.do && DO[d.do]) { S.fx('tap'); return DO[d.do](); } if (d.tab) { tab = d.tab; S.fx('tap'); return buildSheet(); } if (d.build) return startBuild(d.build);
  if (d.up) { const b = city.cur.b.find(b => b.i === +d.up), co = b && K.upCost(b), r = act({ t: 'up', i: +d.up }); if (r === 'money') return noMoney(co); if (r) return toast(WHY[r], 'no'); S.fx('knock'); close(); return; }
  if (d.move) { const b = city.cur.b.find(b => b.i === +d.move); close(); mode = { k: 'move', i: b.i, b: b.k, l: b.l, v: K.lookOf(b), x: b.x, y: b.y, ok: true }; $('quest').hidden = true; return hud(); }
  if (d.look) { const [i, v] = d.look.split('|').map(Number); if (!act({ t: 'look', i, v })) { S.fx('place'); houseSheet(city.cur.b.find(b => b.i === i)); } return; }
  if (d.rate) { talkRate = +d.rate; LS.set('talk', talkRate); S.fx('tap'); t.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === t)); return; }
  if (d.sell) { const b = city.cur.b.find(b => b.i === +d.sell); if (!d.sure) { d.sure = 1; t.textContent = `Точно? Вернётся ${num(K.costOf({ b: city.cur.b.filter(x => x !== b) }, b.k) / 2)}`; return; } act({ t: 'sell', i: b.i }); S.fx('tree'); return close(); }
  if (d.man) { const [at, a] = d.man.split('|').map(Number), r = city.cur.res.find(r => r.t === at && r.a === a); S.fx('tap'); return r && manSheet(r); }
  if (d.show) { const [at, a] = d.show.split('|').map(Number), m = folk.men().find(m => m.r.t === at && m.r.a === a); close(); if (m) { aim = { x: wx(m.x, m.y), y: wy(m.x, m.y) }; m.tag = 8; m.b = null; if (!(m.in > 0)) m.w = Math.max(m.w, 3); } return; }
  if (d.ren) { const [at, a] = d.ren.split('|').map(Number), r = city.cur.res.find(r => r.t === at && r.a === a); sheet('Как зовут жителя?', `<div class="stack"><input class="f" id="rn" maxlength="18" value="${esc(r.n)}"><button class="btn w" data-rensave="${d.ren}">Сохранить</button></div>`); return; }
  if (d.rensave) { const [at, a] = d.rensave.split('|').map(Number), r = act({ t: 'rename', at, a, n: $('rn').value }); if (r) return toast('Такое имя не подойдёт', 'no'); crowd(); const q = city.cur.res.find(r => r.t === at && r.a === a); return manSheet(q); }
  if (d.sw) { const o = S.opts(), v = o[d.sw] ? 0 : 1; S.set({ [d.sw]: v }); LS.set('opt', S.opts()); t.setAttribute('aria-pressed', !!v); S.fx('tap'); }
});
const pts = new Map(); let down = null, pin = 0, tapT = -1e4;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); aim = null; if (pts.size === 1) down = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, mv: false }; else { const [a, b] = [...pts.values()]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: Z }; if (down) down.mv = true; } });
cv.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && pin) { const [a, b] = [...pts.values()], z = pin.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pin.d; if (Math.round(z) !== Z) setZoom(z); return; } if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 7) down.mv = true; if (down.mv) { cam.x = down.cx - dx * DPR / Z; cam.y = down.cy - dy * DPR / Z; clampCam(); } });
const upP = e => { const d = down; pts.delete(e.pointerId); if (pts.size === 0) { down = null; pin = 0; if (d && !d.mv && e.type === 'pointerup') { tapT = performance.now(); tap(e.clientX, e.clientY); } } else if (pts.size === 1) { const [a] = [...pts.values()]; down = { x: a[0], y: a[1], cx: cam.x, cy: cam.y, mv: true }; } };
cv.addEventListener('pointerup', upP); cv.addEventListener('pointercancel', upP); cv.addEventListener('wheel', e => { e.preventDefault(); setZoom(Z + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
function tap(px, py) {
  S.start(); if (city.mode === 'intro') return; const X = px * DPR / Z, Y = py * DPR / Z, W = lo.width, H = lo.height, fx = cam.x - W / 2 - Math.floor(cam.x - W / 2), fy = cam.y - H / 2 - Math.floor(cam.y - H / 2), x = X + fx, y = Y + fy, gx = (x + Math.floor(cam.x - W / 2)) / 32, gy = (y + Math.floor(cam.y - H / 2)) / 16, tx = (gx + gy) / 2, ty = (gy - gx) / 2, c = city.cur;
  if (mode) { const ix2 = Math.floor(tx), iy = Math.floor(ty), bx = Math.floor(tx / 3), by = Math.floor(ty / 3); if (mode.k === 'land') { if (K.canClear(c, bx, by)) clear(bx, by); return; } const z = B[mode.b].s, me = mode.i && c.b.find(b => b.i === mode.i); let p = z === 2 ? [bx * 3 + 1, by * 3 + 1] : [ix2, iy]; if (K.canPlace(c, mode.b, p[0], p[1], me)) { mode.x = p[0]; mode.y = p[1]; mode.ok = true; S.fx('tap'); hud(); } else S.fx('no'); return; }
  if (parcel) { const q = hits.find(h => h.b && h.b.k === 'parcel'); if (q && x > q.X - 12 && x < q.X + q.s.w + 12 && y > q.Y - 22 && y < q.Y + q.s.h + 10) { const g = K.parcelGift(c, now()); if (!act({ t: 'parcel' })) { S.fx('coins'); fly(wx(parcel.x, parcel.y), wy(parcel.x, parcel.y) - 24, '+' + num(g)); rain(5, { x: px * DPR, y: py * DPR }); } parcel = null; pnext = 80 + Math.random() * 100; return; } }
  for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (h.deer) { if (Math.abs(h.X - x) < 20 && Math.abs(h.Y - y) < 22) return petDeer(); continue; } if (h.man) { if (Math.abs(h.X - x) < 9 && Math.abs(h.Y - y) < 14) { S.fx('tap'); return h.man === folk.toivo ? spotted() : manSheet(h.man.r); } continue; } const a = Math.floor(x - h.X), b = Math.floor(y - h.Y); if (a < 0 || b < 0 || a >= h.s.w || b >= h.s.h || (h.s.d[b * h.s.w + a] >>> 24) < 200) continue; S.fx('tap'); if (h.b.k === 'station') return stationSheet(); if (h.b.k === 'yard') return yardSheet(); if (h.b.k === 'rabbits') return rabbitTap(); if (h.b.k === 'wood') return toast(sea === 'winter' ? 'Лыжня: круг по лесу вокруг города' : 'Лесная тропа: за грибами и ягодами'); if (h.b.k === 'parcel') return; if (h.b.k === 'square') return holidaySheet(); if (h.b.k === 'poster') return calendarSheet(); return houseSheet(h.b); }
  if (city.mode === 'mayor') { const bx = Math.floor(tx / 3), by = Math.floor(ty / 3); if (K.canClear(c, bx, by) && !openAt(Math.floor(tx), Math.floor(ty), blocks())) { mode = { k: 'land' }; S.fx('tap'); return hud(); } if (K.isLot(c, Math.floor(tx), Math.floor(ty))) { S.fx('tap'); buildSheet(); } }
}
function clear(x, y) { const co = K.landCost(city.cur), r = act({ t: 'land', x, y }); if (r === 'money') return noMoney(co); if (r) return toast(WHY[r], 'no'); S.fx('tree'); mode = null; for (let i = 0; i < 14; i++) puffs.push({ x: wx(x * 3 + 2, y * 3 + 2) + (Math.random() - .5) * 90, y: wy(x * 3 + 2, y * 3 + 2) + (Math.random() - .5) * 40, t: 0, l: 1.4, w: 0, s: 0 }); syncWorld(); qKey = ''; hud(); }
addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('modal').innerHTML) close(); else if (mode) DO.unmode(); } }); addEventListener('resize', size);
document.addEventListener('visibilitychange', () => { if (!document.hidden && city.mode === 'mayor' && city.cur) { const seen = LS.get('seen.' + city.id, now()); N.sync(); if (now() - seen > 15 * 60e3) { const was = clone(city.cur), f = fresh(); f.forEach(g => city.seen.add(g.id)); const rep = K.live(city.cur, f, now()); crowd(); away(rep, now() - seen); hud(); } } });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || params.get('sw'))) navigator.serviceWorker.register('sw.js').catch(() => { });
if (location.hostname === 'localhost') window.Z = { city, K, N, train, folk, S, T, act, tap, second, get cam() { return cam; }, setZoom, callTrain, set: (k, v) => { if (k === 'parcel') pnext = v; if (k === 'dark') dark = v; }, commit, syncWorld, hud };
boot();
