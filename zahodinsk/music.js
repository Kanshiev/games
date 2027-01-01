// Заходинск: оркестр. Мелодии записаны ступенями лада, играет их сам браузер, готовых записей нет.
// В каждой пьесе три темы, сопровождение, вариации и соло, вместе 5–7 минут. Соло каждый раз новое.
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 11];
// Запись: цифра ступень, ' октавой выше, запятая ниже, # и b полутон, точка тянем, минус пауза, | такт
export const TRACKS = [
  { id: 'polka', n: 'Снежная полька', bpm: 128, st: 8, root: 67, style: 'polka', leads: ['acc', 'clar', 'acc', 'glock'], soft: 'glock', solo: ['clar', 'acc'],
    A: ['1 1 5 5 5 5 1 1', "5 . 3 5 1' . 5 . | 6 5 4 3 5 . 3 . | 4 . 2 4 7 . 4 . | 5 4 3 2 4 . 2 . | 5, 7, 2 4 7 . 6 . | 5 4 2 4 5 . . - | 3 5 1' 3' 2' 1' 7 6 | 5 . 3 . 1 . - ."],
    B: ['4 4 1 1 2M 2M 5 5', "4 6 1' . 6 . 4 . | 1' 7 6 5 6 . . - | 3 5 1' . 5 . 3 . | 1' 7 6 7 1' . . - | 6 . #4 6 1' . 6 . | 2' 1' 7 6 #4 . 6 . | 5 . 7 . 2' . 1' 7 | 5 . - 5 5 . - ."],
    C: ['6 6 3 3 4 1 2M 5', "6 . . 7 1' . . . | 1' 7 6 7 1' . 6 . | 5 . . 6 7 . . . | 7 6 5 6 7 . 5 . | 4 . . 5 6 . 1' . | 5 . . 6 5 . 3 . | 6 . #4 . 2' . 1' . | 7 . 6 . 5 . - ."] },
  { id: 'station', n: 'Утро на вокзале', bpm: 118, st: 8, sw: .62, root: 60, style: 'swing', leads: ['piano', 'clar', 'piano', 'fl'], soft: 'glock', solo: ['piano', 'clar'],
    A: ['1 6 2 5 1 6 2/5 1', "- 5 6 1' . 6 5 . | 3 . 1 . - 6, 1 . | 2 . 4 6 . 5 4 . | 2 . 7, . - . 5 . | - 5 6 1' . 3' 1' . | 6 . 5 3 . 1 6, . | 2 4 6 . 5 . 7, . | 1 . . . - . - ."],
    B: ['4 4 1 1 2M 2M 5 5', "1' . 1' 6 . 4 6 . | 1' . 6 . - 4 6 . | 5 . 5 3 . 1 3 . | 5 . . . - 3 5 . | 6 . 6 #4 . 2 #4 . | 6 . 1' . 6 . #4 . | 5 . 6 . 7 . 1' . | 2' . 7 . 5 . - ."],
    C: ['1 1 4 1 5 4 1 5', "1 b3 3 5 . 6 5 . | 1 b3 3 5 . 1' . - | 4 b6 6 1' . 6 4 . | 5 . 3 . 1 . - . | 5 #5 6 7 . 2' 7 . | 4 b6 6 1' . 6 4 . | 3 . 5 . b3 3 1 . | 2 . 4 . 5 . - ."] },
  { id: 'deer', n: 'Олень идёт в гости', bpm: 112, st: 8, root: 65, style: 'funk', leads: ['mar', 'fl', 'mar', 'clar'], soft: 'kan', solo: ['mar', 'fl'],
    A: ['1 1 4 4 1 1 5 1', "1 . 1 3 . 5 . - | 6 . 5 3 . 1 . - | 4 . 4 6 . 1' . - | 1' . 6 5 . 4 . - | 1 . 1 3 . 5 . - | 6 5 6 1' . 5 . - | 2' . 1' 7 . 5 . 2 | 4 . 3 2 1 . - -"],
    B: ['6 6 3 3 4 4 5 5', "6 - 6 - 1' . 7 6 | 3' . . . 1' . - . | 5 - 5 - 7 . 6 5 | 2' . . . 7 . - . | 4 - 4 - 6 . 5 4 | 1' . . . 6 . - . | 2 4 5 7 2' . 7 . | 5 . 5 5 5 . - ."],
    C: ['1 b7 4 1 1 b7 4 5', "3 . 5 . 5 3 5 . | b7 . 2' . b7 . 4 . | 6 . 4 . 6 1' 6 . | 5 . 3 . 1 . - . | 1' . 5 . 3 5 1' . | 2' . b7 . 4 b7 2' . | 1' . 6 . 4 6 1' . | 7 . 2' . 5 . - ."] },
  { id: 'express', n: 'Сани-экспресс', bpm: 142, st: 8, root: 64, style: 'chip', leads: ['sq', 'sq', 'glock', 'acc'], soft: 'kan', solo: ['sq', 'glock'],
    A: ['1 5 6 4 1 5 4 5', "1' . 5 1' . 3' 2' 1' | 7 . 5 7 . 2' . - | 1' . 6 1' . 3' 2' 1' | 6 . 4 6 1' . . - | 1' . 5 1' . 3' 4' 3' | 2' . 7 2' . 5' . - | 4' 3' 1' 6 . 1' 4' . | 2' . 2' . 7 . 5 ."],
    B: ['4 5 3 6 4 5 1 1', "6 1' 4' . 3' 1' 6 . | 7 2' 5' . 4' 2' 7 . | 5 7 3' . 2' 7 5 . | 6 1' 3' . 1' . 6 . | 6 1' 4' . 3' 4' 1' . | 7 2' 4' . 3' 2' 7 . | 1' . 5 . 3 5 1' 3' | 1' . 1' . 1' . - ."],
    C: ['6 4 1 5 6 4 2M 5', "6 . 6 1' 3' . 1' . | 6 . 4 6 1' . 6 . | 5 . 5 1' 3' . 5' . | 2' . 7 . 5 . - . | 3' . 3' 1' 6 . 1' . | 4' . 3' 1' 6 . 4 . | #4 6 1' 2' . 1' 6 . | 7 . 2' . 5' . - ."] },
  { id: 'rink', n: 'Вальс на коньках', bpm: 172, st: 6, root: 62, style: 'waltz', leads: ['acc', 'glock', 'fl', 'acc'], soft: 'glock', solo: ['fl', 'acc'],
    A: ['1 1 5 5 5 5 1 1 1 1 4 4 5 5 1 1', "3 . 4 . 5 . | 1' . . . 5 . | 4 . 5 . 6 . | 2' . . . . . | 7 . 6 . 5 . | 4 . 5 . 2 . | 3 . 5 . 1' . | 5 . . . - . | 3 . 4 . 5 . | 3' . . . 1' . | 6 . 7 . 1' . | 4' . . . . . | 2' . 2' . 7 . | 5 . 6 . 7 . | 1' . 5 . 3 . | 1 . . . - ."],
    B: ['4 4 1 1 2M 2M 5 5 4 4 1 1 2 5 1 1', "6 . 1' 6 4 . | 6 . . . 1' . | 5 . 1' 5 3 . | 5 . . . - . | #4 . 6 . 1' . | 2' . 1' . 6 . | 7 . 5 . 6 . | 7 . . . - . | 1' . 4' 1' 6 . | 4' . . . 3' . | 3' . 1' . 5 . | 3 . 5 . 1' . | 2' . 1' . 6 . | 7 . 6 . 4 . | 1' . 5 . 6 . | 1' . . . - ."],
    C: ['6 6 3 3 4 4 1 1 2 2 6 6 2M 2M 5 5', "6 . . . 3' . | 1' . . . 6 . | 5 . . . 2' . | 7 . . . 5 . | 4 . . . 1' . | 6 . . . 4 . | 3 . 5 . 1' . | 5 . . . - . | 2' . . . 4' . | 4' . 2' . 1' . | 6 . 7 . 1' . | 3' . . . - . | #4 . 6 . 2' . | 1' . 6 . #4 . | 5 . 7 . 2' . | 5' . . . - ."] },
  { id: 'berry', n: 'Черничное лето', bpm: 106, st: 8, root: 63, style: 'calypso', leads: ['fl', 'mar', 'fl', 'acc'], soft: 'mar', solo: ['mar', 'fl'],
    A: ['1 4 5 1 1 4 5 1', "5 . 5 3 . 5 1' . | 6 . 6 4 . 6 1' . | 7 . 5 2 . 4 5 . | 3 . . 5 . . 1 - | 5 . 5 3 . 5 1' . | 4' . 3' 1' . 6 4 . | 5 . 7 2' . 7 5 . | 1' . . 1' . - - ."],
    B: ['1 5 5 1 1 4 5 1', "3' . . 2' . . 1' . | 2' . . 7 . . 5 . | 4' . . 3' . . 2' . | 3' . . 1' . . 5 . | 3' 3' . 1' . 5 1' . | 4' 4' . 1' . 6 1' . | 2' . 2' 7 . 5 6 7 | 1' . . 5 1' . - ."],
    C: ['4 1 5 1 4 1 2M 5', "6 . 1' . 6 1' . 4' | 3' . 1' . 5 . - . | 2' . 7 . 5 7 . 2' | 1' . 5 . 3 . - . | 6 . 1' . 6 1' . 4' | 3' . 1' . 5 . 3 . | #4 . 6 . 1' . 2' . | 7 . . 6 . . 5 ."] },
  { id: 'kantele', n: 'Кантеле и чай', bpm: 108, st: 12, root: 62, style: 'jig', leads: ['kan', 'fl', 'kan', 'acc'], soft: 'kan', solo: ['fl', 'kan'],
    A: ['1 1 b7 b7 1 1 5 1', "1' . 5 3 . 5 1' . 3' 2' . 1' | 5 . 3 1 . 3 5 . . 3 . 5 | b7 . 4 2 . 4 b7 . 2' 1' . b7 | 4 . 2 b7, . 2 4 . . 5 . 4 | 3 . 5 1' . 5 3' . 1' 5 . 3 | 6 . 5 3 . 5 1' . . 1' . 2' | 2' . 2' 7 . 6 5 . 4 2 . 4 | 3 . 1 1 . 2 1 . . - . ."],
    B: ['4 1 4 1 4 1 b7 5', "4' . 3' 1' . 6 4' . 3' 1' . 6 | 3' . 1' 5 . 1' 3' . . 5' . 3' | 4' . 3' 1' . 6 4 . 6 1' . 4' | 3' . 2' 1' . 5 1' . . - . . | 6 . 1' 4' . 1' 6 . 4 6 . 1' | 5 . 1' 3' . 1' 5 . 3 5 . 1' | b7 . 2' 4' . 2' b7 . 4 b7 . 2' | 5 . 7 2' . 7 5 . . 5 . ."],
    C: ['6 6 4 1 6 6 5 5', "6 . . 3' . . 2' . 1' 7 . 6 | 1' . . 6 . . 3 . . 5 . 6 | 4 . . 1' . . 6 . 5 4 . 6 | 5 . . 3 . . 1 . . 3 . 5 | 6 . . 3' . . 2' . 3' 4' . 3' | 1' . . 6 . . 1' . . 2' . 1' | 7 . 5 2 . 5 7 . 2' 4' . 2' | 5' . . 2' . . 7 . . 5 . ."] },
  { id: 'dance', n: 'Снеговик пустился в пляс', bpm: 124, st: 8, root: 64, min: 1, style: 'polka', leads: ['clar', 'acc', 'clar', 'kan'], soft: 'kan', solo: ['clar', 'acc'],
    A: ['1 1 4 1 5 5 1 1', "1 . 3 . 5 4 3 4 | 5 . 5 . 5 6 5 . | 6 . 4 . 1' 7 6 . | 5 4 3 4 5 . . - | 7, . 2 . 4 3 2 3 | 4 . 4 . 4 6 5 4 | 3 . 5 4 3 2 1 7, | 1 . 1 1 1 . - ."],
    B: ['4 4 1 1 5 5 1 5', "1' . . 6 4 6 1' . | 2' 1' 7 6 1' . 1' . | 5 . . 3 1 3 5 . | 6 5 4 3 5 . . - | 7 . . 4 2 4 7 . | 2' . 1' . 7 . 6 . | 5 . 1' . 3' . 1' . | 7 . 6 . 5 . - ."],
    C: ['3 3 b7 3 4 1 5 5', "3 . 5 . b7 . 5 . | 3' . 2' b7 5 . . - | 4 . b7 . 2' . b7 . | 5 . b7 . 3 . - . | 6 . 1' . 4' . 1' . | 3' . 1' . 5 . 3 . | 2 4 7 2' 4' 2' 7 4 | 5 . 5 5 5 . - ."] },
];

/* ---------- чтение записи ---------- */
const deg = (tr, d, acc = 0, oct = 0) => (tr.min ? MIN : MAJ)[((d - 1) % 7 + 7) % 7] + 12 * (Math.floor((d - 1) / 7) + oct) + acc;
function chord(tr, s) { const m = /^([b#]?)(\d)([Mm]?)$/.exec(s), d = +m[2], acc = m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0, r = deg(tr, d, acc), minor = m[3] ? m[3] === 'm' : tr.min ? d === 1 || d === 4 || d === 2 : !acc && (d === 2 || d === 3 || d === 6); return { r, t: [r, r + (minor ? 3 : 4), r + 7].map(x => (x % 12 + 12) % 12), v: d === 5 || (d === 2 && m[3] === 'M') }; }
function theme(tr, k) {                                      // → такты: {ch:[аккорд на долю], n:[{s,l,m,d}]}
  const [cs, ms] = tr[k], C = cs.split(' ').map(c => c.split('/').map(x => chord(tr, x))); return ms.split('|').map((b, i) => { const tk = b.trim().split(/\s+/), n = []; tk.forEach((x, s) => { if (x === '-') { n.cur = null; return; } if (x === '.') { if (n.cur) n.cur.l++; return; } const m = /^([b#]?)(\d)('*)(,*)$/.exec(x); n.push(n.cur = { s, l: 1, d: +m[2] + 7 * (m[3].length - m[4].length), m: deg(tr, +m[2], m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0, m[3].length - m[4].length) }); }); return { ch: C[i], n: n.map(({ s, l, d, m }) => ({ s, l, d, m })), len: tk.length }; });
}
const rnd = seed => { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
// Вариация: длинные ноты украшаются соседними, иногда сдвоенными
function vary(tr, bars, R, k) { return bars.map(b => ({ ...b, n: b.n.flatMap(n => { if (n.l < 2 || R() > k) return [n]; const q = R(), h = n.l >> 1; if (q < .45 && n.l >= 2) return [{ ...n, l: h }, { ...n, s: n.s + h, l: n.l - h, d: n.d + 1, m: deg(tr, n.d + 1) }]; if (q < .75) return [{ ...n, l: h }, { ...n, s: n.s + h, l: n.l - h }]; return n.l > 2 ? [{ ...n, l: 1 }, { ...n, s: n.s + 1, l: 1, d: n.d + 1, m: deg(tr, n.d + 1) }, { ...n, s: n.s + 2, l: n.l - 2 }] : [n]; }) })); }
// Соло: мотив в два такта, повтор на новых аккордах, развитие и спокойный конец фразы
function solo(tr, bars, R) {
  const st = tr.st, cells = { 8: [[0, 2, 3, 4, 6], [0, 1, 2, 4, 5, 6], [0, 3, 4, 6], [0, 2, 4, 5, 6, 7], [1, 2, 4, 6]], 6: [[0, 2, 4], [0, 2, 3, 4], [0, 4], [0, 1, 2, 4]], 12: [[0, 2, 3, 5, 6, 8, 9, 11], [0, 3, 5, 6, 9, 11], [0, 2, 3, 6, 8, 9], [0, 3, 6, 8, 9, 11]] }[st], mot = [0, 1].map(() => cells[R() * cells.length | 0].map(s => [s, [-2, -1, -1, 1, 1, 2][R() * 6 | 0]])); let p = 5 + (R() * 4 | 0);
  return bars.map((b, i) => { const q = i % 4, M = q < 2 || R() < .6 ? mot[i & 1] : cells[R() * cells.length | 0].map(s => [s, [-2, -1, 1, 2, 3, -3][R() * 6 | 0]]), last = i === bars.length - 1, src = last ? M.filter(x => x[0] < st / 2) : M, n = []; for (let j = 0; j < src.length; j++) { const s = src[j][0]; p += src[j][1]; if (p > 13) p -= 4; if (p < 1) p += 4; const c = b.ch[Math.min(b.ch.length - 1, Math.floor(s / st * b.ch.length))]; let d = p; if (s % (st === 12 ? 3 : 2) === 0) { for (const z of [0, 1, -1, 2, -2]) if (c.t.includes((deg(tr, p + z) % 12 + 12) % 12)) { d = p + z; break; } } p = d; const e = j + 1 < src.length ? src[j + 1][0] : last ? st * .75 : st; n.push({ s, l: Math.max(1, Math.min(4, e - s)), d, m: deg(tr, d) }); } return { ...b, n }; });
}

/* ---------- план пьесы ---------- */
export function plan(tr, seed) {
  const R = rnd(seed), T = { A: theme(tr, 'A'), B: theme(tr, 'B'), C: theme(tr, 'C') }, L = tr.leads, S = [], beats = tr.st === 12 ? 4 : tr.st / 2, bar = beats * 60 / tr.bpm, add = (k, lead, o = {}) => { let b = T[k]; if (o.vary) b = vary(tr, b, R, o.vary); if (o.solo) b = solo(tr, b, R); S.push({ k, lead, bars: b, key: 0, dr: 2, comp: 1, bass: 1, ...o }); };
  add('A', null, { intro: 1, dr: 1 }); add('A', L[0]); add('A', L[0], { vary: .25 }); add('B', L[1]); add('A', L[0], { harm: 1 }); add('C', L[2], { dr: 1 }); add('C', L[2], { vary: .3, cnt: tr.soft }); add('A', L[1], { vary: .2, dr: 3 }); add('B', L[0], { harm: 1, dr: 3 });
  add('A', tr.soft, { dr: 0, bass: 0, oct: L[0] === tr.soft ? 0 : 0 }); add('A', tr.solo[0], { solo: 1 }); add('B', tr.solo[0], { solo: 1, dr: 3 }); add('A', tr.solo[1], { solo: 1, cnt: null }); add('C', L[3], { cnt: tr.soft }); add('B', L[3], { vary: .25 });
  const k2 = tr.min ? 3 : 2; add('A', L[0], { key: k2, dr: 3 }); add('A', L[1], { key: k2, dr: 3, vary: .35 }); add('B', L[2], { key: k2, harm: 1, dr: 3 }); add('C', tr.soft, { key: k2, dr: 0 }); add('A', tr.solo[1], { key: k2, solo: 1, dr: 2 }); add('B', L[0], { key: k2, dr: 3, vary: .2 }); add('A', L[0], { key: k2, dr: 3, harm: 1, cnt: tr.soft });
  const len = () => S.reduce((a, s) => a + s.bars.length * bar, 0); let i = 0; const ex = [['B', tr.solo[1], { solo: 1 }], ['A', L[2], { vary: .4 }], ['C', L[1], { harm: 1 }], ['A', tr.solo[0], { solo: 1, dr: 3 }], ['B', L[3], { vary: .3, cnt: tr.soft }]];
  while (len() < 318 && i < 40) { const [k, l, o] = ex[i % ex.length]; add(k, l, o); S.splice(13 + i, 0, S.pop()); i++; } while (len() > 412 && S.length > 12) S.splice(10 + (S.length > 18 ? 4 : 1), 1);
  S[S.length - 1].end = 1; return { S, bar, len: len() + 2.5, tr, R };
}

/* ---------- инструменты ---------- */
const hz = m => 440 * 2 ** ((m - 69) / 12);
export function orchestra(ctx, out) {
  const SR = 32000, buf = {}, mk = (d, f) => { const b = ctx.createBuffer(1, SR * d | 0, SR), a = b.getChannelData(0); f(a); for (let i = 0; i < 24; i++) a[i] *= i / 24; let p = 0; for (const v of a) p = Math.max(p, Math.abs(v)); if (p) for (let i = 0; i < a.length; i++) a[i] *= .9 / p; const e = Math.min(600, a.length); for (let i = 0; i < e; i++) a[a.length - 1 - i] *= i / e; return b; }, N = () => Math.random() * 2 - 1;
  const ks = (f, d, damp, soft) => mk(d, a => { const n = SR / f + .5, k = Math.floor(n), fr = n - k, r = new Float32Array(k + 2); for (let i = 0; i < r.length; i++) r[i] = N(); for (let j = 0; j < soft; j++) for (let i = r.length - 1; i > 0; i--) r[i] = (r[i] + r[i - 1]) / 2; for (let i = 0; i < a.length; i++) { const x = i < k + 1 ? r[i] : damp * (.5 * (a[i - k] * (1 - fr) + a[i - k - 1] * fr) + .5 * ((a[i - k + 1] || 0) * (1 - fr) + a[i - k] * fr)); a[i] = x; } });
  const add = (f, d, ps) => mk(d, a => { for (const [r, g, t] of ps) { if (f * r > SR * .45) continue; const w = 2 * Math.PI * f * r / SR, q = Math.exp(-1 / SR / t), c = 2 * q * Math.cos(w), q2 = q * q; let y1 = 0, y2 = -Math.sin(w) / q; for (let i = 0; i < a.length; i++) { const y = c * y1 - q2 * y2; y2 = y1; y1 = y; a[i] += g * y; } } });
  const gen = {
    kan: f => ks(f, 1.8, .996, 1), piz: f => ks(f, .5, .972, 4), gtr: f => ks(f, .6, .985, 2),
    piano: f => { const P = []; for (const dt of [1, 1.0032]) for (let n = 1; n < 9; n++) P.push([n * dt * Math.sqrt(1 + .0004 * n * n), 1 / n ** 1.25, Math.max(.08, 1.1 * (220 / f) ** .35 / n ** .6)]); return add(f, 1.5, P); },
    mar: f => add(f, .8, [[1, 1, .26], [3.93, .3, .07], [9.2, .12, .025]]), glock: f => add(f, 1.6, [[1, 1, .6], [2.76, .35, .25], [5.4, .18, .1]]),
  };
  const note = (k, m) => { const q = Math.round(m / 2) * 2, id = k + q; return [buf[id] || (buf[id] = gen[k](hz(q))), 2 ** ((m - q) / 12)]; };
  const nz = (d, f) => mk(d, a => { for (let i = 0; i < a.length; i++) a[i] = f(i / SR, N()); }), hp = (b, c) => { const a = b.getChannelData(0); let p = 0, y = 0; for (let i = 0; i < a.length; i++) { const x = a[i]; y = c * (y + x - p); p = x; a[i] = y; } return b; };
  const D = { kick: mk(.22, a => { let ph = 0; for (let i = 0; i < a.length; i++) { const t = i / SR; ph += 2 * Math.PI * (48 + 110 * Math.exp(-t * 38)) / SR; a[i] = Math.sin(ph) * Math.exp(-t * 15); } }), snare: nz(.16, (t, n) => n * Math.exp(-t * 28) * .8 + Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 32) * .6), brush: hp(nz(.13, (t, n) => n * Math.min(1, t * 60) * Math.exp(-t * 26)), .7), hat: hp(nz(.05, (t, n) => n * Math.exp(-t * 90)), .25), shake: hp(nz(.09, (t, n) => n * Math.min(1, t * 70) * Math.exp(-t * 45)), .35), bells: mk(.3, a => { for (const f of [5200, 6350, 7420, 8900, 10300]) for (let i = 0; i < a.length; i++) a[i] += Math.sin(2 * Math.PI * f * i / SR) * Math.exp(-i / SR * 17) * (.6 + .4 * Math.sin(i / SR * 210)); }), block: add(880, .1, [[1, 1, .018], [1.52, .5, .012]]), clap: hp(nz(.14, (t, n) => n * (t < .024 ? (t % .008 < .004 ? 1 : .2) : Math.exp(-(t - .024) * 32))), .55) };
  const wave = h => { const r = new Float32Array(h.length + 1), i = new Float32Array(h.length + 1); h.forEach((v, k) => i[k + 1] = v); return ctx.createPeriodicWave(r, i); };
  const W = { acc: wave([1, .72, .6, .42, .36, .22, .2, .12, .1, .06]), clar: wave([1, .06, .62, .05, .34, .06, .16, .04, .08]), fl: wave([1, .28, .1, .05]), sq: wave([1, 0, .33, 0, .2, 0, .14, 0, .1]), bass: wave([1, .5, .22, .1]) };
  const bus = {}, BV = { acc: .1, clar: .17, fl: .22, sq: .11, bass: .34, kan: .42, piano: .3, mar: .46, glock: .2, piz: .34, gtr: .26 }, CUT = { acc: 3000, clar: 2600, fl: 4200, sq: 3400, bass: 900 }, PAN = { acc: -.12, clar: .2, fl: .14, kan: -.2, piano: -.1, mar: .18, glock: .3, gtr: .34, piz: -.34 };
  for (const k in BV) { const g = ctx.createGain(); g.gain.value = BV[k]; let e = g; if (CUT[k]) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = CUT[k]; f.Q.value = .4; g.connect(f); e = f; } if (PAN[k] && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = PAN[k]; e.connect(p); e = p; } e.connect(out); bus[k] = g; }
  const dg = ctx.createGain(); dg.gain.value = .5; dg.connect(out); const DV = { kick: .75, snare: .34, brush: .3, hat: .16, shake: .2, bells: .09, block: .3, clap: .26 };
  const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5.4; vg.gain.value = 9; vib.connect(vg); vib.start();
  return {
    play(k, m, t, d, v = 1) {
      if (gen[k]) { const [b, r] = note(k, m), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = r; g.gain.setValueAtTime(v, t); if (k === 'gtr' || k === 'piano') { g.gain.setValueAtTime(v, t + d); g.gain.linearRampToValueAtTime(.0001, t + d + .12); } s.connect(g); g.connect(bus[k]); s.start(t); if (k === 'gtr' || k === 'piano') s.stop(t + d + .14); return; }
      const g = ctx.createGain(), at = k === 'acc' ? .025 : k === 'fl' ? .035 : .012, rel = k === 'bass' ? .05 : .07, e = Math.max(at + .02, d * (k === 'bass' ? .85 : .93)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.linearRampToValueAtTime(v * (k === 'bass' || k === 'sq' ? .55 : .8), t + e); g.gain.linearRampToValueAtTime(0, t + e + rel); g.connect(bus[k]);
      for (const c of k === 'acc' ? [-7, 7] : [0]) { const o = ctx.createOscillator(); o.setPeriodicWave(W[k]); o.frequency.value = hz(m); o.detune.value = c; if (d > .28 && (k === 'fl' || k === 'clar')) vg.connect(o.detune); o.connect(g); o.start(t); o.stop(t + e + rel + .02); if (d > .28 && (k === 'fl' || k === 'clar')) o.onended = () => { try { vg.disconnect(o.detune); } catch (x) { } }; }
    },
    drum(k, t, v = 1) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = D[k]; g.gain.value = v * DV[k]; s.connect(g); g.connect(dg); s.start(t); },
    stop() { try { vib.stop(); } catch (e) { } for (const k in bus) bus[k].disconnect(); dg.disconnect(); },
  };
}

/* ---------- сопровождение ---------- */
const near = (pc, lo) => { let m = lo + ((pc - lo) % 12 + 12) % 12; return m; };
function band(o, tr, sec, b, bi, time, stepD, R, root) {
  const { st, style } = tr, c = s => b.ch[Math.min(b.ch.length - 1, Math.floor(s / st * b.ch.length))], pc = x => (x + root) % 12, low = s => near(pc(c(s).r % 12 + 12), 36), V = s => c(s).t.map(x => near(pc(x + 12), 55)).sort((x, y) => x - y), B = (s, m, l, v = 1) => sec.bass && o.play('bass', m, time(s), stepD * l, v), X = (k, s, l, v) => sec.comp && V(s).forEach((m, i) => o.play(k, m, time(s) + i * .006, stepD * l, v)), dr = (k, s, v = 1) => o.drum(k, time(s), v * (.9 + R() * .2)), q = sec.dr, last = bi === sec.bars.length - 1;
  if (style === 'polka') { B(0, low(0), 1.6); B(4, low(4) + (low(4) > 42 ? -5 : 7), 1.6); X('gtr', 2, 1, .5); X('gtr', 6, 1, .5); if (q > 1) { X('piz', 3, .6, .16); X('piz', 7, .6, .16); } if (q) { dr('kick', 0, .7); dr('kick', 4, .6); dr('brush', 2); dr('brush', 6); if (q > 1) for (const s of [1, 3, 5, 7]) dr('bells', s, .8); if (q > 2) { dr('snare', 2, .6); dr('snare', 6, .6); for (let s = 0; s < 8; s++) dr('hat', s, s & 1 ? .6 : .9); } if (last) { dr('snare', 5, .5); dr('snare', 6, .7); dr('snare', 7, .8); } } }
  else if (style === 'swing') { const r = low(0), t = c(0).t.map(x => near(pc(x + 12), r)); [r, t[1], t[2], R() < .5 ? r + 9 : near(pc((sec.bars[(bi + 1) % sec.bars.length].ch[0].r + 12)), 36) + (R() < .5 ? 1 : -1)].forEach((m, i) => B(i * 2, b.ch.length > 1 && i > 1 ? (i === 2 ? low(4) : low(4) + 7) : m, 1.7, .9)); X('piano', R() < .5 ? 1 : 3, 1, .3); X('piano', R() < .5 ? 5 : 6, 1, .28); if (q) { for (const s of [0, 2, 3, 4, 6, 7]) dr('hat', s, s % 4 === 2 ? 1.3 : .8); dr('brush', 2); dr('brush', 6); if (q > 1) { dr('kick', 0, .5); if (R() < .4) dr('kick', 5, .4); } if (q > 2) { dr('snare', 2, .5); dr('snare', 6, .5); if (R() < .3) dr('snare', 7, .35); } if (last) { dr('snare', 5, .4); dr('snare', 7, .6); } } }
  else if (style === 'funk') { const r = low(0); B(0, r, 1.4); B(3, r, .8, .8); B(4, r + 12, .8, .75); B(6, r + 7, 1.2, .9); X('piz', 2, 1, .32); X('piz', 5, 1, .28); if (q > 1) X('gtr', 7, .6, .2); if (q) { dr('kick', 0); dr('kick', 3, .5); dr('block', 1, .6); dr('block', 5, .7); dr('block', 6, .45); dr('snare', 4, .5); if (q > 1) for (let s = 0; s < 8; s++) dr('shake', s, s & 1 ? .6 : 1); if (q > 2) { dr('clap', 4); dr('kick', 6, .6); } if (last) { dr('block', 3); dr('block', 7); dr('snare', 7, .5); } } }
  else if (style === 'chip') { const r = low(0), t = V(0); for (let s = 0; s < 8; s++) B(s, s & 1 ? r + 12 : r, .8, .78); if (sec.comp) for (let s = 0; s < 8; s++) o.play('piz', t[[0, 1, 2, 1, 0, 2, 1, 2][s]] + 12, time(s), stepD, .36); if (q > 1) { X('gtr', 2, 1, .3); X('gtr', 6, 1, .3); } if (q) { dr('kick', 0); dr('kick', 4); dr('snare', 2, .8); dr('snare', 6, .8); for (let s = 1; s < 8; s += 2) dr('hat', s, 1.2); if (q > 1) for (let s = 0; s < 8; s += 2) dr('bells', s, .7); if (q > 2) { dr('kick', 3, .6); dr('clap', 2, .7); dr('clap', 6, .7); } if (last) for (let s = 4; s < 8; s++) dr('snare', s, .4 + s * .06); } }
  else if (style === 'waltz') { B(0, bi & 1 ? low(0) + (low(0) > 42 ? -5 : 7) : low(0), 1.8); X('gtr', 2, 1.3, .42); X('gtr', 4, 1.3, .38); if (q > 1) { X('piz', 2, 1, .15); X('piz', 4, 1, .15); } if (q) { dr('kick', 0, .55); dr('brush', 2, .8); dr('brush', 4, .7); if (q > 1) { dr('bells', 0, .8); dr('bells', 4, .5); } if (q > 2) for (const s of [1, 3, 5]) dr('hat', s, .9); if (last) { dr('snare', 4, .5); dr('snare', 5, .5); } } }
  else if (style === 'calypso') { const r = low(0); B(0, r, 1.8); B(3, r + 7, 1, .85); B(6, r + (c(0).t.length ? 12 : 0), 1.2, .8); for (const s of [1, 3, 5, 7]) X('gtr', s, .7, .3); if (q > 1) { X('mar', 0, 1, .12); X('mar', 3, 1, .12); X('mar', 6, 1, .12); } if (q) { dr('kick', 0, .9); dr('kick', 4, .8); dr('block', 0, .6); dr('block', 3, .7); dr('block', 6, .7); for (let s = 0; s < 8; s++) dr('shake', s, s & 1 ? 1 : .6); if (q > 1) dr('snare', 4, .35); if (q > 2) { dr('clap', 2, .6); dr('clap', 6, .7); dr('snare', 7, .3); } if (last) { dr('block', 5); dr('block', 7); } } }
  else { B(0, low(0), 2.6); B(6, low(6) + (low(6) > 42 ? -5 : 7), 2.4, .85); for (const s of [3, 9]) X('gtr', s, 1.6, .34); if (q > 1) for (const s of [2, 5, 8, 11]) X('gtr', s, .8, .14); if (q) { dr('kick', 0, .8); dr('kick', 6, .6); dr('block', 3, .5); dr('block', 9, .5); for (let s = 0; s < 12; s++) if (s % 3 !== 1) dr('shake', s, s % 3 ? .6 : 1); if (q > 1) { dr('bells', 3, .6); dr('bells', 9, .6); } if (q > 2) { dr('clap', 3, .6); dr('clap', 9, .6); } if (last) for (const s of [8, 9, 11]) dr('snare', s, .5); } }
}
// Сыграть такт: sec часть пьесы, bi номер такта, t0 начало. Возвращает длину такта
export function playBar(o, P, si, bi, t0) {
  const { tr, bar, R } = P, sec = P.S[si], b = sec.bars[bi], st = tr.st, sd = bar / st, sw = tr.sw || .5, root = tr.root + sec.key, time = s => t0 + (tr.sw ? (Math.floor(s / 2) * 2 + (s % 2) * 2 * sw) * sd : s * sd) + R() * .006, hiK = { glock: 12, kan: 0, mar: 0 }, high = (k, m) => m + (k === 'glock' ? 12 : k === 'fl' && root < 64 ? 12 : 0);
  band(o, tr, sec, b, bi, time, sd, R, tr.root % 12 + sec.key); const last = sec.end && bi === sec.bars.length - 1;
  if (sec.lead) for (const n of b.n) { const v = (n.s % (st === 12 ? 3 : 2) === 0 ? 1 : .84) * (.94 + R() * .1), d = n.l * sd; o.play(sec.lead, high(sec.lead, root + n.m), time(n.s), d, v); if (sec.harm) o.play(sec.lead, high(sec.lead, root + deg(tr, n.d - 2)), time(n.s), d, v * .55); }
  else if (sec.intro && bi >= sec.bars.length / 2) b.n.forEach(n => n.s < st && o.play(tr.soft, high(tr.soft, root + n.m), time(n.s), n.l * sd, .5));
  if (sec.cnt && sec.cnt !== sec.lead) { const t = b.ch[0].t; [0, st / 2].forEach((s, i) => o.play(sec.cnt, near((t[(bi + i) % 3] + root) % 12, 72), time(s), sd * 2, .42)); }
  if (last) { const c = chord(tr, '1'), T = t0 + bar; o.play('bass', near(root % 12, 36), T, 1.4, 1); c.t.forEach((x, i) => { o.play('gtr', near((x + root) % 12, 55), T + i * .03, 1.4, .6); o.play(tr.soft, near((x + root) % 12, 72), T + .1 + i * .05, 1.4, .6); }); o.drum('kick', T, .9); o.drum('bells', T, 1.4); o.drum('clap', T, .6); }
  return bar;
}

/* ---------- проигрыватель ---------- */
export function jukebox(ctx, out, onTrack) {
  let P = null, o = null, si = 0, bi = 0, at = 0, tm = 0, old = [], on = false;
  const bag = { get() { try { return JSON.parse(localStorage.getItem('zah.mus')) || []; } catch (e) { return []; } }, set(v) { try { localStorage.setItem('zah.mus', JSON.stringify(v)); } catch (e) { } } };
  // Мешочек с мелодиями: пока не прозвучат все, ни одна не повторится, даже между заходами в игру
  const pick = () => { let b = bag.get(), q = (b.left || []).filter(i => TRACKS.some(t => t.id === i)); if (!q.length) { q = TRACKS.map(t => t.id); for (let i = q.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [q[i], q[j]] = [q[j], q[i]]; } if (q[0] === b.last) q.push(q.shift()); } const id = q.shift(); bag.set({ left: q, last: id }); return TRACKS.find(t => t.id === id); };
  const begin = (gap = .25) => { if (o) { const x = o; o = null; setTimeout(() => x.stop(), 4000); } const g = ctx.createGain(); g.connect(out); old.forEach(q => { q.gain.cancelScheduledValues(ctx.currentTime); q.gain.setTargetAtTime(0, ctx.currentTime, .25); setTimeout(() => q.disconnect(), 3500); }); old = [g]; o = orchestra(ctx, g); P = plan(pick(), Math.random() * 1e9 | 0); si = bi = 0; at = ctx.currentTime + gap; onTrack && onTrack(P.tr.n); };
  const step = () => { if (!on || ctx.state !== 'running') return; if (!P) begin(); if (at < ctx.currentTime - .3) at = ctx.currentTime + .1; while (at < ctx.currentTime + .7) { if (si >= P.S.length) { old = []; begin(3.2); break; } at += playBar(o, P, si, bi, at); if (++bi >= P.S[si].bars.length) { bi = 0; si++; } } };
  tm = setInterval(step, 200);
  return { play(v) { on = v; if (v) step(); }, next() { if (on) { begin(.15); step(); } else pick(); }, name: () => P ? P.tr.n : '', left: () => P ? P.len : 0 };
}
