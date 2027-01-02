// Заходинск: жизнь на улицах и за околицей. Жители гуляют, заходят в постройки, изредка выбираются на рыбалку и в лес,
// дед Тойво живёт по своему распорядку. Говорят все по очереди: на весь экран заданное число реплик в минуту, сколько бы людей ни было.
import * as K from './core.js';
import * as A from './art.js';
import * as T from './talk.js';
import * as G from './places.js';
import { holidayAt, hel } from './holidays.js';
const { B } = K, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), any = l => l[Math.random() * l.length | 0], DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const WAVE = { snowman: 1, lamp: 1, wind: 1, monument: 1, palace: 1, rocket: 1, tower: 1 }, LOVE = { deer: 1, snowman: .5 };
// Что несёт в руке тот, кто вышел: цвет, ширина, высота, второй цвет
export const PROP = { bakery: ['#c98b3f', 4, 3, '#f0d27a'], fish: ['#8fb0c9', 5, 2, '#dfe9ee'], shop: ['#d9574a', 4, 5, '#f4efe2'], cinema: ['#f4efe2', 3, 5, '#d9574a'], school: ['#4d78b8', 4, 4, '#f4efe2'], factory: ['#ffcf5a', 3, 4, '#f4efe2'], geo: ['#f4efe2', 5, 3, '#7fc4d8'], sauna: ['#f4efe2', 5, 3, '#d9574a'], rink: ['#9fb0c4', 4, 3, '#4d78b8'], catch: ['#9fb8cc', 6, 2, '#e3edf4'], basket: ['#a8693f', 5, 4, '#c9434a'] };

export function makePeople(E) {
  let men = [], clock = 0, party = 0, quiet = 3, outT = rnd(12, 30), warmed = false, boss = null, bunnies = []; const named = new Set(), last = [];
  const deer = { a: 0, i: 1, j: 1, ti: 1, tj: 1, x: 3.5, y: 3.5, w: 3, f: 0, left: true, m: false, tag: 40, o: .12 };
  const toivo = { a: -1, kid: false, v: .44, f: 0, m: false, w: 0, dt: 9, mt: 9, o: .1, left: false, x: -4, y: 0, at: '', off: true, get r() { return E.cur().res[0]; } };
  const win = () => E.sea() === 'winter';

  /* ---------- слова ---------- */
  // Одну и ту же фразу не повторяем, пока не прозвучат сто других
  const fit = l => { if (win()) return l; const f = l.filter(x => !T.COLD.test(Array.isArray(x) ? x.join() : x)); return f.length ? f : T.GOOD.filter(x => !T.COLD.test(x)); };
  const pick = (l, a = 1) => { const list = fit(l), f = list.filter(x => !last.includes(x)), s = any(f.length ? f : list); last.push(s); if (last.length > 100) last.shift(); return T.gender(s, a); };
  let T0 = 0; const said = [], seen = m => E.onScreen(m.x, m.y), say = (m, s, t) => { m.b = { s, t: t || 2.6 + s.length * .065 }; said.push(T0); };
  const spring = () => { const m = hel(E.now()).m; return m > 2 && m < 6; };
  // Фразы с живыми именами и цифрами города
  function live(a) {
    const c = E.cur(), st = E.stats(), r = c.res.filter(x => x.a !== a), p = () => any(r) || { n: 'Дед Тойво' }, bs = c.b.filter(b => b.d <= E.now()), b = bs.length ? B[any(bs).k].n : 'Вокзал';
    return pick(T.LIVE, a).replace('{имя}', p().n).replace('{имя2}', p().n).replace('{дом}', b).replace('{жит}', c.pop).replace('{казна}', c.money).replace('{доход}', st.income).replace('{город}', c.name).replace('{гости}', c.gt).replace('{домов}', bs.length);
  }
  // Что сказать просто так: смотрим на город, погоду, время суток и характер
  function phrase(a, kid, m) {
    if (a === -1) return pick(Math.random() < .3 && holidayAt(E.now()) ? T.HOL[holidayAt(E.now()).id] : toivo.at === 'lake' || !T.TOIVO[toivo.at] ? T.OWN[-1] : T.TOIVO[toivo.at], -1);
    const st = E.stats(), c = E.cur(), h = new Date(E.now()).getHours(), need = []; if (st.warm < .85) need.push('cold'); if (st.cap < c.pop) need.push('home'); if (st.places < st.housed) need.push('work'); if (st.cozy < st.want * .8) need.push('bored'); if (st.places > st.housed + 2) need.push('hands');
    const H = holidayAt(E.now()), hs = H && T.HOL[H.id]; if (hs && Math.random() < .42) return pick(hs, a);
    const own = T.OWN[a]; if (own && Math.random() < .62) return pick(own, a); if (need.length && Math.random() < .3) return pick(T.NEED[any(need)], a); if (kid && Math.random() < .45) return pick(T.KID, a); const r = Math.random();
    if (r < .1) return pick(T.DOW[hel(E.now()).w], a); if (r < .17) return pick(T.MONTH[hel(E.now()).m - 1], a); if (r < .22) return live(a); if (r < .34) return pick(T.TIME[h < 5 || h > 22 ? 'night' : h < 11 ? 'morning' : h < 17 ? 'day' : 'evening'], a); if (r < .39 && E.snowing()) return pick(T.SNOWING, a); if (r < .43 && c.pop > 60) return pick(T.BIG, a);
    const j = m && m.job; if (r < .52 && j && T.WORK[j]) return pick(T.WORK[j], a); if (r < .58 && a >= 0) return pick(T.HOBBY[K.hobbyOf(a)], a); return pick(r < .76 ? T.ANY[E.sea()].concat(spring() ? T.ANY.spring : []) : r < .9 ? T.GOOD : T.MUSE, a);
  }
  const atBuilding = m => { const k = m.act.k, H = k === 'fair' && holidayAt(E.now()); return H ? T.HOL[H.id] : m.fresh && Math.random() < .5 ? T.NEW : (!win() && T.WARM[k]) || T.AT[k] || T.GOOD; };
  const onTrip = m => T.TRIP[m.trip.k === 'fish' ? 'fish' : win() ? 'ski' : 'wood'];

  /* ---------- очередь на разговор ---------- */
  const talking = () => men.some(m => (m.b || m.q) && !m.hid && !(m.in > 0) && seen(m)) || !!(toivo.b && !toivo.hid && seen(toivo));
  const gap = n => 60 / E.rate() * n * rnd(1, 1.15), room = n => { while (said.length && said[0] < T0 - 60) said.shift(); return said.length + n <= E.rate(); };      // за любые 60 секунд не больше положенного
  // Слово берёт один житель или одна пара из тех, кого видно. Возвращает, сколько реплик потрачено
  function chat() {
    const v = men.filter(m => !(m.in > 0) && !m.hid && seen(m)), bag = [], put = (w, f) => bag.push([w, f]), one = (l, w, f) => { if (l.length) put(w, () => { const m = any(l); say(m, f(m)); return 1; }); };
    const f = v.filter(m => m.m && !m.trip && !m.stop && !m.path && !m.route && m.mt < 0); let pair = null; for (let i = 0; i < f.length && !pair; i++) for (let j = i + 1; j < f.length; j++) if (Math.hypot(f[i].x - f[j].x, f[i].y - f[j].y) < 1) { pair = [f[i], f[j]]; break; }
    if (pair && room(2)) put(6, () => { duo(...pair); return 2; });
    one(v.filter(m => m.act && m.w > 1.4), 4, m => { m.w = Math.max(m.w, 3.4); return pick(atBuilding(m), m.a); }); one(v.filter(m => m.out > 0 && T.OUT[m.ink]), 3, m => pick(T.OUT[m.ink], m.a)); one(v.filter(m => m.pet > 0), 5, m => pick(T.DEER, m.a));
    one(v.filter(m => m.trip && m.trip.on), 5, m => pick(onTrip(m), m.a)); one(v.filter(m => !m.act && !m.trip && !(m.out > 0) && !(m.pet > 0)), 3, m => phrase(m.a, m.kid, m)); if (!toivo.hid && seen(toivo)) put(3, () => { say(toivo, phrase(-1)); return 1; });
    let r = Math.random() * bag.reduce((n, b) => n + b[0], 0); for (const [w, go] of bag) if ((r -= w) <= 0) return go(); return 0;
  }
  function duo(p, q) {                                       // двое встретились: первый говорит, второй отвечает
    const H = holidayAt(E.now()), hd = H && T.HDUO[H.id], all = hd && Math.random() < .4 ? hd : fit(T.DUO), d = all.filter(x => !last.includes(x[0])), [a, b] = any(d.length ? d : all); last.push(a); p.mt = rnd(30, 60); q.mt = rnd(30, 60); p.w = q.w = 7; p.m = q.m = false; face(p, q.x, q.y); face(q, p.x, p.y); say(p, a, 3.2); q.q = { t: 3.3, s: b };
  }

  /* ---------- дороги ---------- */
  const nodes = () => { const bl = E.blocks(), o = []; for (let i = 0; i <= K.GRID; i++) for (let j = 0; j <= K.GRID; j++) if (E.openAt(i * 3, j * 3, bl)) o.push([i, j]); return o; };
  const edge = (i, j, a, b, bl) => { const h = (x, y) => bl.has(x + ',' + y); return a === 1 ? h(i, j) || h(i, j - 1) : a === -1 ? h(i - 1, j) || h(i - 1, j - 1) : b === 1 ? h(i, j) || h(i - 1, j) : h(i, j - 1) || h(i - 1, j - 1); };
  function route(i, j, I, J) {                               // кратчайший путь по перекрёсткам
    const bl = E.blocks(), from = new Map([[i + ',' + j, null]]), q = [[i, j]]; while (q.length) { const [a, b] = q.shift(); if (a === I && b === J) { const o = []; for (let k = a + ',' + b; from.get(k); k = from.get(k)) o.unshift(k.split(',').map(Number)); return o; } for (const [x, y] of DIRS) { const k = (a + x) + ',' + (b + y); if (edge(a, b, x, y, bl) && !from.has(k)) { from.set(k, a + ',' + b); q.push([a + x, b + y]); } } } return [];
  }
  const goNode = (m, I, J, then) => { m.stop = null; m.act = null; m.route = route(m.ti, m.tj, I, J); m.then = then; };
  const walk = (m, pts, then) => { m.path = pts.map(p => [p[0], p[1]]); m.then = then || null; };
  const done = m => { const f = m.then; m.then = null; if (f) f(m); };
  const street = (m, i, j) => { m.off = false; m.i = m.ti = i; m.j = m.tj = j; m.li = -1; turn(m, E.blocks()); };
  // Постройки, мимо которых идёт дорога от перекрёстка i,j в сторону a,b
  function stops(i, j, a, b) {
    const t = E.now(), o = [], X = i * 3 + .5, Y = j * 3 + .5, lo = (p, q) => Math.min(p, q) + .2, hi = (p, q) => Math.max(p, q) - .2, test = (q, x, y) => { if (a ? Math.abs(y - Y) < .01 && x > lo(X, X + a * 3) && x < hi(X, X + a * 3) : Math.abs(x - X) < .01 && y > lo(Y, Y + b * 3) && y < hi(Y, Y + b * 3)) o.push({ b: q, x, y }); };
    for (const q of E.cur().b) { if (q.d > t && !q.u) continue; const z = B[q.k].s, cx = q.x + z / 2, cy = q.y + z / 2; test(q, q.x + z + .5, cy); test(q, cx, q.y + z + .5); test(q, q.x - .5, cy); test(q, cx, q.y - .5); }
    test({ k: 'station', i: 'st', x: 2, y: -1.2 }, 2.5, .5); if (holidayAt(t)) for (const y of [1.3, 1.75, 2.2]) test({ k: 'fair', i: 'fair' + y, x: -1.5, y: .9 }, .5, y); else test({ k: 'poster', i: 'poster', x: -.8, y: -.1 }, .5, .9); return o;
  }
  const face = (m, x, y) => { const s = (x - y) - (m.x - m.y); if (Math.abs(s) > .05) m.left = s < 0; };
  function turn(m, bl, calm) {                               // на перекрёстке: выбрать улицу и, может быть, дело по пути
    m.i = m.ti; m.j = m.tj; if (m.route) { const n = m.route.shift(); if (n) { m.li = m.i; m.lj = m.j; m.ti = n[0]; m.tj = n[1]; m.stop = null; return; } m.route = null; return done(m); }
    const o = DIRS.filter(([a, b]) => edge(m.i, m.j, a, b, bl) && !(m.li === m.i + a && m.lj === m.j + b && Math.random() < .85)); if (!o.length) { m.li = -1; m.w = 1; return; }
    const t = E.now(); let way = any(o), st = null; if (!calm && Math.random() < .68) { const all = o.flatMap(d => stops(m.i, m.j, d[0], d[1]).filter(s => s.b.i !== m.lb).map(s => ({ ...s, d }))), fresh = all.filter(s => s.b.d && !s.b.u && t - s.b.d < 6e5); const s = fresh.length && Math.random() < .7 ? any(fresh) : all.length ? any(all) : null; if (s) { way = s.d; const [a] = s.d; st = { b: s.b, x: s.x + (a ? rnd(-.3, .3) : 0), y: s.y + (a ? 0 : rnd(-.3, .3)), fresh: fresh.includes(s) }; m.lb = s.b.i; } }
    m.li = m.i; m.lj = m.j; m.ti = m.i + way[0]; m.tj = m.j + way[1]; m.stop = st; if (Math.random() < .12) m.w = rnd(1, 3);
  }
  function move(m, dt, gx, gy) { const dx = gx - m.x, dy = gy - m.y, d = Math.hypot(dx, dy); if (d < .04) return true; const v = m.run || m.v, s = Math.min(d, v * dt); m.x += dx / d * s; m.y += dy / d * s; m.m = true; m.f += dt * 6 * (m.run > 1 ? .5 : v); m.sl = [dx - dy, (dx + dy) / 2]; if (Math.abs(dx - dy) > .05) m.left = dx - dy < 0; return false; }
  function come(m) {                                         // дошёл до постройки
    const { b, fresh } = m.stop, z = (B[b.k] || { s: 1 }).s, H = b.k === 'fair' && holidayAt(E.now()); m.stop = null; face(m, b.x + z / 2, b.y + z / 2); m.w = rnd(3.2, 5.5); m.act = b; m.fresh = fresh; m.pose = WAVE[b.k] || H ? 3 : 0; if (Math.random() < (LOVE[b.k] || 0) && seen(m)) E.heart(m.x, m.y);
  }

  /* ---------- кто на улице ---------- */
  function add(r, at) { const ns = nodes(), [i, j] = at || any(ns), m = { r, a: r.a, kid: !!A.look(r.a).kid, i, j, x: i * 3 + .5, y: j * 3 + .5, ti: i, tj: j, o: rnd(-.21, .21), v: (A.look(r.a).kid ? .75 : .55) * rnd(.85, 1.15), w: rnd(3), f: 0, m: false, b: null, dt: rnd(8), mt: rnd(6, 20) }; men.push(m); return m; }
  const key = r => r.a + '/' + r.t;
  // Кто где работает, пересчитываем изредка
  function jobs() { const c = E.cur(), w = K.places(c, E.now()).work, gap = c.pop - c.res.length, at = new Map(c.res.map((r, i) => [r, i < 4 ? i : i + gap])); for (const m of men) { const i = at.get(m.r), e = Object.entries(w).find(([, v]) => i >= v.from && i < v.to), b = e && c.b.find(b => b.i === +e[0]); m.job = b ? b.k : ''; } }
  function crowd() {
    const c = E.cur(), want = c.res.slice(0, 3).filter(r => r.a !== -1).concat(c.res.slice(3).filter(r => r.a === -4)).concat(c.res.slice(3).filter(r => r.a !== -4).slice(-24)), have = new Map(men.map(m => [key(m.r), m])), ks = new Set(want.map(key));
    men = men.filter(m => ks.has(key(m.r))); for (const r of want) { const h = have.get(key(r)); if (h) h.r = r; else if (!named.has(key(r))) add(r); } jobs();
    const n = K.rabbits(c); while (bunnies.length < n) { const i = bunnies.length, [x, y] = free(() => [rnd(P0.x0, P0.x1), rnd(P0.y0, P0.y1)]) || [P0.x1 - .3, P0.y1 - .35]; bunnies.push({ c: i % 3, x, y, w: rnd(4), left: Math.random() < .5, h: 0 }); } bunnies.length = n;
    if (!warmed && men.length > 1 && E.mode() !== 'intro') { warmed = true; const h = hel(E.now()).h; if (h > 8 && h < 21) { if (Math.random() < .6) outing('trail', .1 + Math.random() * .7); if (Math.random() < .4) outing('fish', 1); } }
  }

  /* ---------- рыбалка, лыжня, прогулка в лес: изредка и понемногу ---------- */
  const trackOf = m => { const p = E.trail().pts; return m.trip.back ? p.slice().reverse() : p; };
  // Город вырос, лыжня сдвинулась: кто в лесу, выходит на новую
  function retrail() { for (const m of men) if (m.trip && m.trip.k === 'trail' && m.trip.on && m.path) { const p = trackOf(m); let best = 0, bd = 1e9; p.forEach(([x, y], i) => { const q = Math.hypot(x - m.x, y - m.y); if (q < bd) { bd = q; best = i; } }); m.path = p.slice(Math.min(best + 1, p.length - 1)).map(q => [q[0], q[1]]); } }
  function outing(kind, from) {
    const h = hel(E.now()).h, away = men.filter(m => m.trip), go = men.filter(m => !m.trip && !(m.in > 0) && !m.path && !m.route && !m.act && !m.q && m.a !== -2 && !(m.pet > 0)); if (!from && (h < 7 || h > 21) || !go.length || away.length >= Math.min(4, Math.max(1, men.length / 4))) return;
    const fish = away.filter(m => m.trip.k === 'fish'); let k = kind || (Math.random() < .3 ? 'fish' : 'trail'); const big = go.filter(m => !m.kid); if (k === 'fish' && (fish.length > 1 || !big.length)) k = 'trail'; const m = any(k === 'fish' ? big : go); m.stop = null;
    if (k === 'trail') {
      m.trip = { k, on: false, back: Math.random() < .5 }; m.ski = win(); const ends = q => { const tr = E.trail(); return q.trip.back ? [tr.b, tr.a] : [tr.a, tr.b]; };
      const off = q => { const [s] = ends(q); if (!from && (q.i !== s[0] || q.j !== s[1])) return goNode(q, s[0], s[1], off); q.trip.on = true; q.run = q.ski ? rnd(1.25, 1.6) : rnd(.5, .65); if (!q.ski) q.prop = { k: 'basket', t: 999 }; walk(q, trackOf(q).slice(from ? 0 : 1), e => { const [, z] = ends(e); e.trip = null; e.ski = false; e.run = 0; if (e.prop) e.prop.t = 12; street(e, z[0], z[1]); }); if (from) q.path.splice(0, Math.floor(q.path.length * from)); };
      if (from) { off(m); [m.x, m.y] = m.path[0]; } else { const [s] = ends(m); goNode(m, s[0], s[1], off); }
    } else {
      const ice = win(), spots = ice ? G.HOLES : [...G.SEATS, G.BOAT.spot], free = spots.map((_, i) => i).filter(i => !fish.some(q => q.trip.s === i) && !(ice && G.toivoPlan(E.now()).spot === i)), s = any(free), bo = !ice && s === 2; m.trip = { k, s, on: false };
      const P = [...G.SHORE, ...(bo ? [G.SEATS[0], G.BOAT.dock] : [spots[s]])], home = q => walk(q, [...P].reverse().slice(1).concat([[.5, 3.5]]), e => { e.trip = null; e.prop = { k: 'catch', t: 25 }; street(e, 0, 1); });
      const sit = q => { q.left = false; q.sit = rnd(50, 110); q.then = bo ? e => { e.boat = true; walk(e, [G.BOAT.dock], x => { x.boat = false; home(x); }); } : home; };
      const off = q => { q.trip.on = true; walk(q, P, bo ? e => { e.boat = true; e.run = .5; walk(e, [G.BOAT.spot], sit); } : sit); };
      if (from) { m.trip.on = true; [m.x, m.y] = spots[s]; m.boat = bo; if (bo) m.run = .5; sit(m); } else goNode(m, 0, 1, off);
    }
  }

  /* ---------- распорядок деда Тойво ---------- */
  function settle(at) {
    const t = toivo; t.goal = null; t.at = at; t.m = false; t.pose = 0; t.off = at !== 'town'; t.hid = at === 'sleep' || at === 'sauna'; t.sit = at === 'lake' ? Infinity : 0; t.left = false; t.busy = ''; t.w = at === 'yard' ? rnd(2, 5) : 0; if (at === 'town') street(t, 0, 0);
  }
  function daily() {                                         // куда деду пора
    const p = G.toivoPlan(E.now()), t = toivo; if (!t.at) { t.spot = p.spot; const w = G.way(p.at, p.spot, win()), e = w[w.length - 1]; [t.x, t.y] = e; settle(p.at); if (p.at === 'town') { const [i, j] = any(nodes()); t.x = i * 3 + .5; t.y = j * 3 + .5; street(t, i, j); } return; }
    if (t.goal || t.at === p.at && (p.at !== 'lake' || t.spot === p.spot)) return; const from = t.at, back = G.way(from, t.spot, win()).reverse(); t.goal = p.at; t.spot = p.spot; t.hid = false; t.sit = 0; t.busy = ''; t.pose = 0; t.w = 0; const on = G.way(p.at, p.spot, win());
    const leave = q => { q.off = true; walk(q, [...back.slice(from === 'town' ? 1 : 0), ...on.slice(1)], () => settle(p.at)); }; if (from === 'sauna') t.steam = 12; if (from === 'town') goNode(t, 0, 0, leave); else leave(t);
  }
  function chores() {                                        // дома дед не сидит сложа руки: колет дрова, возится с кроликами
    const t = toivo, k = any(['block', 'pen', 'shed', 'shore', 'porch'].filter(x => x !== t.busy && !(x === 'block' && boss))); t.busy = ''; walk(t, [G.YARD_SPOTS[k]], q => { q.busy = k; q.w = rnd(6, 12); if (k === 'block') { face(q, ...G.BLOCK); q.chop = 0; } else if (k === 'pen') { face(q, G.PEN.x1, G.PEN.y0); q.pose = 3; treat(3); } else q.left = Math.random() < .5; });
  }
  /* ---------- мэр берётся за дело сам ---------- */
  function errand(k, end) {
    const S = { wood: G.YARD_SPOTS.block, rabbit: G.YARD_SPOTS.pen, bath: [-6.6, .45] }[k]; if (!boss) boss = { a: -5, r: { n: 'Мэр', a: -5 }, x: G.DOOR[0], y: G.DOOR[1], v: 1.15, f: 0, m: true, w: 0 }; if (toivo.busy === 'block') { toivo.w = 0; toivo.busy = ''; } boss.hid = false; boss.busy = ''; boss.w = 0; boss.pose = 0;
    walk(boss, [S], m => { m.busy = k; m.m = false; if (k === 'wood') { face(m, ...G.BLOCK); m.w = 3.6; m.chop = 0; } else if (k === 'rabbit') { face(m, G.PEN.x1, G.PEN.y0); m.w = 2.6; m.pose = 3; treat(7); } else { m.hid = true; m.w = 7; } m.then = q => { q.busy = ''; q.pose = 0; if (k === 'bath') { q.hid = false; q.steam = 10; } end(); walk(q, [G.DOOR], () => { boss = null; }); }; });
  }
  const treat = t => { for (const b of bunnies) { b.joy = t + rnd(1); b.w = rnd(.4); } };
  const P0 = G.PEN, roomy = (x, y, me) => !(x < P0.x0 + .72 && y < P0.y0 + .72) && bunnies.every(q => q === me || Math.hypot((q.h > 0 ? q.gx : q.x) - x, (q.h > 0 ? q.gy : q.y) - y) > .29);
  // Место в загоне, где никто не сидит; f выбирает точку
  const free = (f, me) => { for (let i = 0; i < 14; i++) { const [a, c] = f(), x = Math.max(P0.x0 + .2, Math.min(P0.x1 - .2, a)), y = Math.max(P0.y0 + .2, Math.min(P0.y1 - .24, c)); if (roomy(x, y, me)) return [x, y]; } return null; };
  function hop(b, dt) {                                      // кролик: сидит, прыгает, а если принесли морковку, собирается у миски
    if (b.joy > 0) b.joy -= dt; if (b.h > 0) { b.h -= dt; const s = Math.min(1, dt / .32); b.x += (b.gx - b.sx) * s; b.y += (b.gy - b.sy) * s; if (b.h <= 0) { b.x = b.gx; b.y = b.gy; b.w = b.joy > 0 ? rnd(.2, .9) : rnd(1.5, 7); } return; } if ((b.w -= dt) > 0) return;
    if (b.joy > 1 && Math.random() < .25) E.heart(b.x, b.y); const g = free(() => b.joy > 0 ? [P0.x1 - .45 + rnd(-.45, .3), P0.y0 + .65 + rnd(-.4, .5)] : [b.x + rnd(-.5, .5), b.y + rnd(-.5, .5)], b); if (!g) { b.w = rnd(.5, 2); return; }
    b.sx = b.x; b.sy = b.y; [b.gx, b.gy] = g; b.h = .32; b.left = (g[0] - g[1]) - (b.x - b.y) < 0;
  }

  /* ---------- шаг ---------- */
  function one(m, dt, bl) {
    if (m.b && (m.b.t -= dt) < 0) m.b = null; if (m.prop && (m.prop.t -= dt) < 0) m.prop = null; if (m.q && (m.q.t -= dt) < 0) { say(m, m.q.s, 3.2); m.q = null; } m.dt -= dt; m.mt -= dt; if (m.out > 0) m.out -= dt; if (m.pet > 0) m.pet -= dt; if (m.steam > 0) { m.steam -= dt; if (!m.hid && Math.random() < dt * 5) E.puff(m.x, m.y); }
    if (m.in > 0) { if ((m.in -= dt) <= 0) { m.in = 0; m.w = .9; m.pose = 0; m.out = 6; const k = m.ink; if (PROP[k]) m.prop = { k, t: 18 }; if (k === 'sauna' || k === 'geo') m.steam = 9; } return; }
    if (party > 0 && !m.stop && !m.trip && !m.path && !m.off) { m.m = false; m.pose = 3; if (party < .1) m.pose = 0; return; }
    if (m.busy === 'block' || m.busy === 'wood') { const c = m.chop; m.chop += dt; if (Math.floor(c / .7 + .45) !== Math.floor(m.chop / .7 + .45)) E.chip(m === boss); }
    if (m.w > 0) { m.w -= dt; m.m = false; if (m.w <= 0) { m.pose = 0; if (m === boss) return done(m); if (m.off && m.at === 'yard') return chores(); if (m.act) { const q = m.act; m.act = null; if (q.k === 'fair') m.treat = 40; if (T.OUT[q.k] && !(q.k === 'rink' && !win()) && Math.random() < .66) { m.in = rnd(6, 14); m.ink = q.k; m.inb = q.i; m.b = null; } } } return; }
    if (m.sit > 0) { m.m = false; if (m.pull > 0) m.pull -= dt; else if (Math.random() < dt / 22) m.pull = 2.2; if ((m.sit -= dt) <= 0) { m.sit = m.pull = 0; done(m); } return; }
    if (m.path) { if (move(m, dt, ...m.path[0])) { m.path.shift(); if (!m.path.length) { m.path = null; m.m = false; done(m); } else if (m.trip && m.trip.k === 'trail' && !m.ski && Math.random() < .07) { m.w = rnd(2, 4); m.pose = 3; } } return; }
    if (m.off || m === boss) return;
    if (m.stop) { if (move(m, dt, m.stop.x, m.stop.y)) come(m); return; }
    if (move(m, dt, m.ti * 3 + .5 + (m.ti === m.i ? m.o : 0), m.tj * 3 + .5 + (m.tj === m.j ? m.o : 0))) turn(m, bl);
    else if (m.dt < 0 && !m.route && Math.hypot(m.x - deer.x, m.y - deer.y) < .95) { m.dt = rnd(40, 90); m.w = m.pet = rnd(3, 4.5); m.m = false; face(m, deer.x, deer.y); deer.w = Math.max(deer.w, m.w + .6); deer.m = false; deer.joy = 3; if (seen(m)) E.heart(deer.x - .5, deer.y - .5); }
  }
  function step(dt) {
    const bl = E.blocks(); if (party > 0) party -= dt; for (const m of men) one(m, dt, bl); one(toivo, dt, bl); if (boss) one(boss, dt, bl); for (const b of bunnies) hop(b, dt);
    if ((clock += dt) > .5) { clock = 0; daily(); } if (E.mode() !== 'intro' && (outT -= dt) < 0) { outT = rnd(45, 110); outing(); }
    T0 += dt; if (E.rate() && (quiet -= dt) < 0) { if (talking() || !room(1)) quiet = .3; else { const n = chat(); quiet = n ? gap(n) : .6; } }
    // Олень Кузьма никуда не спешит
    if (deer.tag > 0) deer.tag -= dt; if (deer.joy > 0) deer.joy -= dt; if (deer.w > 0) { deer.w -= dt; deer.m = false; } else { deer.v = .42; if (move(deer, dt, deer.ti * 3 + .5 + (deer.ti === deer.i ? .14 : 0), deer.tj * 3 + .5 + (deer.tj === deer.j ? .14 : 0))) { turn(deer, bl, true); if (Math.random() < .5) deer.w = rnd(2, 6); } }
  }
  // Событие важнее болтовни, но и оно ждёт, пока договорят, и тратит общую минуту
  const word = (m, s, t) => { if (!E.rate() || talking() || !room(1)) return false; say(m, s, t); quiet = Math.max(quiet, 0) + gap(1); return true; };
  function arrive(r, me) { if (men.length > 60) return null; const m = add(r, [2, 0]); Object.assign(m, { x: rnd(5.3, 5.7), y: -1.2, w: 0, tag: 14 }); walk(m, [[6.5, .5]], q => street(q, 2, 0)); const s = pick(win() ? T.HELLO : T.HELLO_S, m.a); if (me) say(m, s, 5); else word(m, s, 4); named.delete(key(r)); return m; }
  function cheer(x, y) { const m = men.find(m => !(m.in > 0) && !m.hid && !m.trip && Math.hypot(m.x - x, m.y - y) < 6); if (!m) return; face(m, x, y); if (!m.path) { m.w = Math.max(m.w, 3); m.m = false; m.pose = 3; } word(m, pick(T.NEW, m.a)); }
  return {
    men: () => men, deer, toivo, boss: () => boss, bunnies: () => bunnies, treat, errand, outing, retrail, step, crowd, arrive, cheer, nodes, named, key, phrase, pick, settle, find: r => r.a === -1 ? toivo : men.find(m => m.r.a === r.a && m.r.t === r.t), dancing: () => party > 0, inside: i => men.filter(m => m.in > 0 && m.inb === i).map(m => m.r.n), reset() { men = []; warmed = false; toivo.at = ''; },
    party(t) { party = t; if (!E.rate()) return; const H = holidayAt(E.now()); men.filter(m => !(m.in > 0) && !m.trip && seen(m)).slice(0, 3).forEach((m, i) => { m.b = null; m.q = { t: .3 + i * 3.6, s: pick(H ? T.HOL[H.id] : T.GOOD, m.a) }; }); quiet = 12; },
  };
}
