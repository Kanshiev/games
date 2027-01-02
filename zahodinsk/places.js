// Заходинск: места за городом и распорядок деда Тойво. Координаты в клетках, как у улиц; здесь ни картинок, ни сети.
import { hel, holidayAt } from './holidays.js';
const H = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 974634777) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* ---------- двор деда Тойво: между железной дорогой и озером ---------- */
export const YARD = { x0: -7.7, y0: -1.7, x1: -2.7, y1: 1.3 };
// Ближний к зрителю угол каждой постройки
export const HUT = [-4.3, -.6], BATH = [-6.85, .7], SHED = [-6, -.85], BLOCK = [-5.45, .4], PEN = { x0: -4.25, y0: .2, x1: -2.85, y1: 1.45 };
// Двое мостков: у двора и у площади. Ближний угол и длина сторон в точках
export const PIERS = [{ x: -5, y: 3.2, a: 14, b: 50 }, { x: -1.5, y: 3.5, a: 58, b: 14 }];
export const HOLES = [[-3.8, 4.7], [-5.6, 4.2], [-6.8, 6], [-4.6, 6.8], [-2.9, 6.1]];       // лунки на льду
export const SEATS = [[-3.1, 3.3], [-2.4, 3.3]], BOAT = { dock: [-3.5, 3.8], spot: [-6.2, 5] };   // где сидят с удочкой летом
export const SHORE = [[-.7, 3.4], [-1.4, 3.3]];                                                // от улицы к берегу
const HUB = [-4.75, .1], GATE = [[-3.5, -.15], [-2.6, -.2], [-2.15, .3], [-.9, .36], [-.1, .14], [.5, .5]];
// Путь от середины двора до каждого места
export const way = (at, spot, winter) => [HUB, ...(at === 'sleep' ? [[-4, -.72]] : at === 'sauna' ? [[-6.6, .45]] : at === 'lake' ? winter ? [[-4.9, 1.5], HOLES[spot % 4]] : [[-5.2, 1.6], [-5.2, 2.95]] : at === 'town' ? GATE : at === 'square' ? [...GATE.slice(0, 3), [-1.95, 1.9]] : [])];
export const DOOR = [-4, -.72], YARD_SPOTS = { block: [-5.2, .22], pen: [-4.5, .7], shed: [-6, -.5], shore: [-5.5, 1.35], porch: [-3.75, -.5] };
// Дорожки, которые рисуются на земле
export const PATHS = [[[-4, -.72], HUB], [HUB, ...GATE.slice(0, 3)], [HUB, [-5.1, 1.1], [-5.2, 1.9]], [HUB, [-5.4, .3], [-6.6, .45]], [[-5.4, .3], [-6, -.5]]];
export const pathD = (x, y) => { let m = 9; for (const p of PATHS) for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i], k = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))), q = Math.hypot(x - a - (c - a) * k, y - b - (d - b) * k); if (q < m) m = q; } return m; };

/* ---------- распорядок: считается от финского времени, поэтому у всех, кто смотрит на город, дед в одном и том же месте ---------- */
const DAY = ['LLTLY', 'LTLYL', 'TLLTL', 'LYLTL', 'LLTYT', 'TLYLL', 'LTLLT'], AT = { L: 'lake', T: 'town', Y: 'yard' }, EDGE = [0, 6.5, 8, 10.5, 13, 15, 17.5, 20, 22, 24];
export function toivoPlan(t) {
  const { h, s, w } = hel(t), i = EDGE.findIndex((e, k) => h >= e && h < EDGE[k + 1]), p = DAY[H(s, 11, 4) * DAY.length | 0], k = i - 2;
  const at = i === 0 || i === 8 ? 'sleep' : i === 1 || i === 7 ? 'yard' : holidayAt(t) && (k === 1 || k === 2) ? 'square' : w === 6 && k === 4 ? 'sauna' : AT[p[k]];
  return { at, spot: H(s, i, 9) * 4 | 0, till: EDGE[i + 1] };
}

/* ---------- лыжня зимой, тропа летом: петля по лесу вокруг города, растёт вместе с ним ---------- */
export function trail(bl) {
  const has = new Set(bl), open = (i, j) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => has.has((i + a) + ',' + (j + b))); let a = null, b = null, mx = 0, my = 0, n = 0;
  for (const k of bl) { const [x, y] = k.split(',').map(Number); mx = Math.max(mx, x); my = Math.max(my, y); }
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) if (open(i, j)) { if (!a || j - i > a[1] - a[0]) a = [i, j]; if (!b || i - j > b[0] - b[1]) b = [i, j]; }
  const ax = a[0] * 3 + .5, ay = a[1] * 3 + .5, bx = b[0] * 3 + .5, by = b[1] * 3 + .5, X = mx * 3 + 6.3, Y = my * 3 + 6.3, wob = k => (H(n++, 7, mx * 7 + my) - .5) * k, c = [[ax, ay], [ax, ay + 1.1]];
  for (let y = ay + 3.2; y < Y - 1.8; y += 2.4) c.push([ax + wob(.9), y]); c.push([ax + .9, Y - .4]); for (let x = ax + 3.3; x < X - 1.9; x += 2.5) c.push([x, Y + wob(1.3)]); c.push([X - .4, Y - .5]);
  for (let y = Y - 3; y > by + 1.9; y -= 2.5) c.push([X + wob(1.3), y]); c.push([X - .7, by + .35]); for (let x = X - 3; x > bx + 1.8; x -= 2.4) c.push([x, by + wob(.7)]); c.push([bx + 1.1, by], [bx, by]);
  const at = i => c[Math.max(0, Math.min(c.length - 1, i))], o = [];
  for (let i = 0; i < c.length - 1; i++) for (let k = 0; k < 8; k++) { const t = k / 8, [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; o.push([0, 1].map(d => .5 * (2 * q[d] + (r[d] - p[d]) * t + (2 * p[d] - 5 * q[d] + 4 * r[d] - s[d]) * t * t + (3 * q[d] - p[d] - 3 * r[d] + s[d]) * t ** 3))); }
  o.push([bx, by]); return { a, b, pts: o };
}
