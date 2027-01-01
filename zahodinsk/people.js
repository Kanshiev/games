// Заходинск: жизнь на улицах. Жители гуляют, подходят к постройкам, заходят внутрь, болтают друг с другом и гладят оленя.
import * as K from './core.js';
import * as A from './art.js';
import * as T from './talk.js';
import { holidayAt, hel } from './holidays.js';
const { B } = K, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), any = l => l[Math.random() * l.length | 0];
const WAVE = { snowman: 1, lamp: 1, wind: 1, monument: 1, palace: 1, rocket: 1, tower: 1 }, LOVE = { deer: 1, snowman: .5 };
// Что несёт в руке тот, кто вышел: цвет, ширина, высота, второй цвет
export const PROP = { bakery: ['#c98b3f', 4, 3, '#f0d27a'], fish: ['#8fb0c9', 5, 2, '#dfe9ee'], shop: ['#d9574a', 4, 5, '#f4efe2'], cinema: ['#f4efe2', 3, 5, '#d9574a'], school: ['#4d78b8', 4, 4, '#f4efe2'], factory: ['#ffcf5a', 3, 4, '#f4efe2'], geo: ['#f4efe2', 5, 3, '#7fc4d8'], sauna: ['#f4efe2', 5, 3, '#d9574a'], rink: ['#9fb0c4', 4, 3, '#4d78b8'] };

export function makePeople(E) {
  let men = [], clock = 0, party = 0; const named = new Set(), last = [], deer = { a: 0, i: 1, j: 1, ti: 1, tj: 1, x: 3.5, y: 3.5, w: 3, f: 0, left: true, m: false, tag: 40, o: .12 }, toivo = { a: -1, x: -3.6, y: 5, b: null, bt: 6 };
  // Одну и ту же фразу не повторяем, пока не прозвучат сто других
  const fit = l => { if (E.sea() === 'winter') return l; const f = l.filter(x => !T.COLD.test(Array.isArray(x) ? x.join() : x)); return f.length ? f : T.GOOD.filter(x => !T.COLD.test(x)); };
  const pick = (l, a = 1) => { const list = fit(l), f = list.filter(x => !last.includes(x)), s = any(f.length ? f : list); last.push(s); if (last.length > 100) last.shift(); return T.gender(s, a); };
  const seen = m => E.onScreen(m.x, m.y), loud = () => men.reduce((n, m) => n + (m.b && !m.in && seen(m) ? 1 : 0), 0);
  const say = (m, s, t) => { m.b = { s, t: t || 2.4 + s.length * .065 }; };
  const nodes = () => { const bl = E.blocks(), o = []; for (let i = 0; i <= K.GRID; i++) for (let j = 0; j <= K.GRID; j++) if (E.openAt(i * 3, j * 3, bl)) o.push([i, j]); return o; };
  const edge = (i, j, a, b, bl) => { const h = (x, y) => bl.has(x + ',' + y); return a === 1 ? h(i, j) || h(i, j - 1) : a === -1 ? h(i - 1, j) || h(i - 1, j - 1) : b === 1 ? h(i, j) || h(i - 1, j) : h(i, j - 1) || h(i - 1, j - 1); };
  function add(r, at) { const ns = nodes(), [i, j] = at || any(ns), m = { r, a: r.a, kid: !!A.look(r.a).kid, i, j, x: i * 3 + .5, y: j * 3 + .5, ti: i, tj: j, o: rnd(-.21, .21), v: (A.look(r.a).kid ? .75 : .55) * rnd(.85, 1.15), w: rnd(3), f: 0, m: false, b: null, bt: rnd(3, 20), dt: rnd(8), mt: rnd(6, 20) }; men.push(m); return m; }
  const key = r => r.a + '/' + r.t;
  // Кто где работает, пересчитываем изредка
  function jobs() { const c = E.cur(), w = K.places(c, E.now()).work, gap = c.pop - c.res.length, at = new Map(c.res.map((r, i) => [r, i < 4 ? i : i + gap])); for (const m of men) { const i = at.get(m.r), e = Object.entries(w).find(([, v]) => i >= v.from && i < v.to), b = e && c.b.find(b => b.i === +e[0]); m.job = b ? b.k : ''; } }
  function crowd() {
    const c = E.cur(), want = c.res.slice(0, 3).filter(r => r.a !== -1).concat(c.res.slice(3).filter(r => r.a === -4)).concat(c.res.slice(3).filter(r => r.a !== -4).slice(-24)), have = new Map(men.map(m => [key(m.r), m])), ks = new Set(want.map(key));
    men = men.filter(m => ks.has(key(m.r))); for (const r of want) { const h = have.get(key(r)); if (h) h.r = r; else if (!named.has(key(r))) add(r); } jobs();
  }
  // Что сказать просто так: смотрим на город, погоду, время суток и характер
  const spring = () => { const m = hel(E.now()).m; return m > 2 && m < 6; };
  // Фразы с живыми именами и цифрами города
  function live(a) {
    const c = E.cur(), st = E.stats(), r = c.res.filter(x => x.a !== a), p = () => any(r) || { n: 'Дед Тойво' }, bs = c.b.filter(b => b.d <= E.now()), b = bs.length ? B[any(bs).k].n : 'Вокзал';
    return pick(T.LIVE, a).replace('{имя}', p().n).replace('{имя2}', p().n).replace('{дом}', b).replace('{жит}', c.pop).replace('{казна}', c.money).replace('{доход}', st.income).replace('{город}', c.name).replace('{гости}', c.gt).replace('{домов}', bs.length);
  }
  function phrase(a, kid, m) {
    const st = E.stats(), c = E.cur(), h = new Date(E.now()).getHours(), need = []; if (st.warm < .85) need.push('cold'); if (st.cap < c.pop) need.push('home'); if (st.places < st.housed) need.push('work'); if (st.cozy < st.want * .8) need.push('bored'); if (st.places > st.housed + 2) need.push('hands');
    const H = holidayAt(E.now()), hs = H && T.HOL[H.id]; if (hs && Math.random() < .42) return pick(hs, a);
    const own = T.OWN[a]; if (own && Math.random() < .62) return pick(own, a); if (need.length && Math.random() < .3) return pick(T.NEED[any(need)], a); if (kid && Math.random() < .45) return pick(T.KID, a); const r = Math.random();
    if (r < .1) return pick(T.DOW[hel(E.now()).w], a); if (r < .17) return pick(T.MONTH[hel(E.now()).m - 1], a); if (r < .22) return live(a); if (r < .34) return pick(T.TIME[h < 5 || h > 22 ? 'night' : h < 11 ? 'morning' : h < 17 ? 'day' : 'evening'], a); if (r < .39 && E.snowing()) return pick(T.SNOWING, a); if (r < .43 && c.pop > 60) return pick(T.BIG, a);
    const j = m && m.job; if (r < .52 && j && T.WORK[j]) return pick(T.WORK[j], a); if (r < .58 && a >= 0) return pick(T.HOBBY[K.hobbyOf(a)], a); return pick(r < .76 ? T.ANY[E.sea()].concat(spring() ? T.ANY.spring : []) : r < .9 ? T.GOOD : T.MUSE, a);
  }
  // Постройки, мимо которых идёт дорога от перекрёстка i,j в сторону a,b
  function stops(i, j, a, b) {
    const t = E.now(), o = [], X = i * 3 + .5, Y = j * 3 + .5, lo = (p, q) => Math.min(p, q) + .2, hi = (p, q) => Math.max(p, q) - .2, test = (q, x, y) => { if (a ? Math.abs(y - Y) < .01 && x > lo(X, X + a * 3) && x < hi(X, X + a * 3) : Math.abs(x - X) < .01 && y > lo(Y, Y + b * 3) && y < hi(Y, Y + b * 3)) o.push({ b: q, x, y }); };
    for (const q of E.cur().b) { if (q.d > t && !q.u) continue; const z = B[q.k].s, cx = q.x + z / 2, cy = q.y + z / 2; test(q, q.x + z + .5, cy); test(q, cx, q.y + z + .5); test(q, q.x - .5, cy); test(q, cx, q.y - .5); }
    test({ k: 'station', i: 'st', x: 2, y: -1.2 }, 2.5, .5); if (holidayAt(t)) for (const y of [1.3, 1.75, 2.2]) test({ k: 'fair', i: 'fair' + y, x: -1.5, y: .9 }, .5, y); else test({ k: 'poster', i: 'poster', x: -.8, y: -.1 }, .5, .9); return o;
  }
  const face = (m, x, y) => { const s = (x - y) - (m.x - m.y); if (Math.abs(s) > .05) m.left = s < 0; };
  function turn(m, bl, calm) {                               // на перекрёстке: выбрать улицу и, может быть, дело по пути
    m.i = m.ti; m.j = m.tj; const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => edge(m.i, m.j, a, b, bl) && !(m.li === m.i + a && m.lj === m.j + b && Math.random() < .85)); if (!o.length) { m.li = -1; m.w = 1; return; }
    const t = E.now(); let way = any(o), st = null; if (!calm && Math.random() < .68) { const all = o.flatMap(d => stops(m.i, m.j, d[0], d[1]).filter(s => s.b.i !== m.lb).map(s => ({ ...s, d }))), fresh = all.filter(s => s.b.d && !s.b.u && t - s.b.d < 6e5); const s = fresh.length && Math.random() < .7 ? any(fresh) : all.length ? any(all) : null; if (s) { way = s.d; const [a] = s.d; st = { b: s.b, x: s.x + (a ? rnd(-.3, .3) : 0), y: s.y + (a ? 0 : rnd(-.3, .3)), fresh: fresh.includes(s) }; m.lb = s.b.i; } }
    m.li = m.i; m.lj = m.j; m.ti = m.i + way[0]; m.tj = m.j + way[1]; m.stop = st; if (Math.random() < .12) m.w = rnd(1, 3);
  }
  function move(m, dt, gx, gy) { const dx = gx - m.x, dy = gy - m.y, d = Math.hypot(dx, dy); if (d < .04) return true; const s = Math.min(d, m.v * dt); m.x += dx / d * s; m.y += dy / d * s; m.m = true; m.f += dt * 6 * m.v; if (Math.abs(dx - dy) > .05) m.left = dx - dy < 0; return false; }
  function come(m) {                                         // дошёл до постройки
    const { b, fresh } = m.stop, z = (B[b.k] || { s: 1 }).s, H = b.k === 'fair' && holidayAt(E.now()); m.stop = null; face(m, b.x + z / 2, b.y + z / 2); m.w = rnd(3.2, 5.5); m.act = b; m.pose = WAVE[b.k] || H ? 3 : 0; if (loud() < 3 && Math.random() < .85) say(m, pick(H ? T.HOL[H.id] : fresh && Math.random() < .5 ? T.NEW : (E.sea() !== 'winter' && T.WARM[b.k]) || T.AT[b.k] || T.GOOD, m.a)); if (Math.random() < (LOVE[b.k] || 0) && seen(m)) E.heart(m.x, m.y);
  }
  function step(dt) {
    const bl = E.blocks(); clock += dt; if (party > 0) party -= dt;
    for (const m of men) {
      if (m.b && (m.b.t -= dt) < 0) m.b = null; if (m.prop && (m.prop.t -= dt) < 0) m.prop = null; if (m.q && (m.q.t -= dt) < 0) { say(m, m.q.s, 3); m.q = null; } m.dt -= dt; m.mt -= dt;
      if (m.in > 0) { if ((m.in -= dt) <= 0) { m.in = 0; m.w = .9; m.pose = 0; const k = m.ink; if (PROP[k]) m.prop = { k, t: 18 }; if (k === 'sauna' || k === 'geo') m.steam = 9; if (loud() < 3 && T.OUT[k]) say(m, pick(T.OUT[k], m.a)); } continue; }
      if (m.steam > 0) { m.steam -= dt; if (Math.random() < dt * 5) E.puff(m.x, m.y); }
      if ((m.bt -= dt) < 0) { m.bt = rnd(9, 26); if (!m.b && !m.q && !m.act && loud() < 2) say(m, phrase(m.a, m.kid, m)); }
      if (party > 0 && !m.stop && m.px === undefined) { m.m = false; m.pose = 3; if (party < .1) m.pose = 0; continue; }
      if (m.w > 0) { m.w -= dt; m.m = false; if (m.w <= 0) { m.pose = 0; if (m.act) { const q = m.act; m.act = null; if (q.k === 'fair') m.treat = 40; if (T.OUT[q.k] && !(q.k === 'rink' && E.sea() !== 'winter') && Math.random() < .66) { m.in = rnd(6, 14); m.ink = q.k; m.inb = q.i; m.b = null; } } } continue; }
      if (m.px !== undefined) { if (move(m, dt, m.px, m.py)) { m.px = m.py = undefined; m.i = m.ti; m.j = m.tj; turn(m, bl); } continue; }
      if (m.stop) { if (move(m, dt, m.stop.x, m.stop.y)) come(m); continue; }
      if (move(m, dt, m.ti * 3 + .5 + (m.ti === m.i ? m.o : 0), m.tj * 3 + .5 + (m.tj === m.j ? m.o : 0))) turn(m, bl);
      else if (m.dt < 0 && Math.hypot(m.x - deer.x, m.y - deer.y) < .95) { m.dt = rnd(40, 90); m.w = rnd(3, 4.5); m.m = false; face(m, deer.x, deer.y); deer.w = Math.max(deer.w, m.w + .6); deer.m = false; deer.joy = 3; if (loud() < 3) say(m, pick(T.DEER, m.a)); if (seen(m)) E.heart(deer.x - .5, deer.y - .5); }
    }
    if (clock > .5) { clock = 0; meet(); }
    if (toivo.b && (toivo.b.t -= dt) < 0) toivo.b = null; if ((toivo.bt -= dt) < 0) { toivo.bt = rnd(14, 30); if (seen(toivo) && loud() < 3) say(toivo, pick(T.OWN[-1], -1)); }
    // Олень Кузьма никуда не спешит
    if (deer.tag > 0) deer.tag -= dt; if (deer.joy > 0) deer.joy -= dt; if (deer.w > 0) { deer.w -= dt; deer.m = false; } else { deer.v = .42; if (move(deer, dt, deer.ti * 3 + .5 + (deer.ti === deer.i ? .14 : 0), deer.tj * 3 + .5 + (deer.tj === deer.j ? .14 : 0))) { turn(deer, bl, true); if (Math.random() < .5) deer.w = rnd(2, 6); } }
  }
  function meet() {
    const f = men.filter(m => m.m && !m.b && !m.q && !m.stop && m.px === undefined && m.mt < 0 && seen(m)); if (loud() > 1) return;
    for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) { const p = f[i], q = f[j]; if (Math.hypot(p.x - q.x, p.y - q.y) > .75) continue; const H = holidayAt(E.now()), hd = H && T.HDUO[H.id], all = hd && Math.random() < .4 ? hd : fit(T.DUO), d = all.filter(x => !last.includes(x[0])), [a, b] = any(d.length ? d : all); last.push(a); p.mt = rnd(30, 60); q.mt = rnd(30, 60); p.w = q.w = 6.4; p.m = q.m = false; face(p, q.x, q.y); face(q, p.x, p.y); say(p, a, 2.9); q.q = { t: 2.7, s: b }; p.bt = q.bt = rnd(15, 30); return; }
  }
  function arrive(r) { if (men.length > 60) return null; const m = add(r, [2, 0]); Object.assign(m, { x: rnd(5.3, 5.7), y: -1.2, px: 6.5, py: .5, ti: 2, tj: 0, w: 0, tag: 14 }); say(m, pick(E.sea() === 'winter' ? T.HELLO : T.HELLO_S, m.a), 5); named.delete(key(r)); return m; }
  function cheer(x, y) { men.filter(m => !m.in && !m.b && Math.hypot(m.x - x, m.y - y) < 6).slice(0, 2).forEach((m, i) => { face(m, x, y); m.w = Math.max(m.w, 3); m.m = false; m.pose = 3; m.q = { t: .2 + i * 1.6, s: pick(T.NEW, m.a) }; }); }
  return { men: () => men, deer, toivo, step, crowd, arrive, cheer, nodes, named, key, phrase, pick, find: r => men.find(m => m.r.a === r.a && m.r.t === r.t), party(t) { party = t; const H = holidayAt(E.now()); men.filter(m => !(m.in > 0) && seen(m)).slice(0, 4).forEach((m, i) => { m.b = null; m.q = { t: .3 + i * 1.5, s: pick(H ? T.HOL[H.id] : T.GOOD, m.a) }; }); }, dancing: () => party > 0, inside: i => men.filter(m => m.in > 0 && m.inb === i).map(m => m.r.n), reset() { men = []; } };
}
