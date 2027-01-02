// Заходинск: звуки собираются прямо в браузере, музыка в music.js, голоса жителей будут лежать в папке voice.
import { jukebox } from './music.js';
const MV = .42;
let ac = null, out, mus, wind, rev, on = { s: 1, v: 1, m: 1 }, started = 0, cur = null;
export const VOICE = new Set([]);                          // реплики, для которых есть запись
export const set = o => { on = { ...on, ...o }; if (!ac) return; mus.gain.setTargetAtTime(on.m ? MV : 0, ac.currentTime, .3); if (box) box.play(!!on.m); wind.gain.setTargetAtTime(on.s ? .05 : 0, ac.currentTime, .3); if (!on.v && cur) { try { cur.pause && cur.pause(); } catch (e) { } } };
export const opts = () => on;
export function start() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); out = ac.createDynamicsCompressor(); out.connect(ac.destination);
  rev = ac.createConvolver(); const n = ac.sampleRate * 2.2 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .22; rev.connect(rg); rg.connect(out);
  mus = ac.createGain(); mus.gain.value = on.m ? MV : 0; mus.connect(out); const mr = ac.createGain(); mr.gain.value = .3; mus.connect(mr); mr.connect(rev); wind = ac.createGain(); wind.gain.value = on.s ? .05 : 0; wind.connect(out);
  const wn = ac.createBufferSource(); wn.buffer = noiseBuf(4); wn.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .8; const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .09; lg.gain.value = 190; lfo.connect(lg); lg.connect(f.frequency); lfo.start(); wn.connect(f); f.connect(wind); wn.start(); started = 1; tune();
}
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume(); });
const nb = {}; function noiseBuf(s) { if (nb[s]) return nb[s]; const b = ac.createBuffer(1, ac.sampleRate * s | 0, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb[s] = b; }
function tone(f, t, d, v = .2, type = 'sine', f2, to = out) { const o = ac.createOscillator(), g = ac.createGain(), T = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, T); if (f2) o.frequency.exponentialRampToValueAtTime(f2, T + d); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + .008); g.gain.exponentialRampToValueAtTime(.0008, T + d); o.connect(g); g.connect(to); if (to === out) g.connect(rev); o.start(T); o.stop(T + d + .05); }
function hiss(t, d, v, f, q = 1, type = 'bandpass', f2) { const s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter(), T = ac.currentTime + t; s.buffer = noiseBuf(2); b.type = type; b.frequency.setValueAtTime(f, T); if (f2) b.frequency.exponentialRampToValueAtTime(f2, T + d); b.Q.value = q; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + .01); g.gain.exponentialRampToValueAtTime(.0008, T + d); s.connect(b); b.connect(g); g.connect(out); s.start(T, Math.random()); s.stop(T + d + .05); }
const FX = {
  tap() { tone(520, 0, .05, .08, 'triangle', 700); }, no() { tone(210, 0, .12, .13, 'square', 160); tone(160, .11, .16, .12, 'square', 120); },
  coin() { [988, 1319, 1568].forEach((f, i) => tone(f, i * .06, .28, .1, 'triangle')); }, coins() { for (let i = 0; i < 9; i++) tone(1100 + Math.random() * 900, i * .055, .2, .07, 'triangle'); hiss(0, .4, .02, 6000); },
  knock() { for (const t of [0, .17, .36, .52]) { hiss(t, .06, .28, 1500, 2); tone(180, t, .07, .2, 'triangle', 110); } }, place() { tone(150, 0, .18, .3, 'sine', 60); hiss(0, .18, .12, 500, .7); },
  done() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .5, .1, 'triangle')); }, up() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .11, .8, .11, 'triangle')); hiss(.5, 1.1, .05, 4000, .6); },
  chop() { hiss(0, .05, .3, 1300, 2); tone(165, 0, .09, .24, 'triangle', 90); hiss(.06, .13, .06, 3600, 1); }, munch() { for (let i = 0; i < 7; i++) hiss(i * .11, .05, .07, 2600 + Math.random() * 900, 3); },
  tree() { hiss(0, .7, .16, 900, .7, 'bandpass', 200); tone(90, .45, .35, .35, 'sine', 45); }, bell() { for (const t of [0, .14, .3, .42]) { tone(2300 + Math.random() * 300, t, .35, .05); tone(3460, t, .2, .025); } },
  horn() { for (const [t, d] of [[0, .45], [.6, .95]]) for (const f of [311, 370, 466]) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(), T = ac.currentTime + t; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .97, T); o.frequency.linearRampToValueAtTime(f, T + .08); l.type = 'lowpass'; l.frequency.value = 1100; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(.045, T + .07); g.gain.setValueAtTime(.045, T + d - .1); g.gain.linearRampToValueAtTime(0, T + d); o.connect(l); l.connect(g); g.connect(out); g.connect(rev); o.start(T); o.stop(T + d + .1); } },
  boom() { const d = Math.random() * .1; hiss(d, .5, .09, 260, .6, 'lowpass', 90); tone(75, d, .35, .16, 'sine', 38); hiss(d + .12, .7, .025, 5200, .7, 'highpass'); }, cheer() { for (let i = 0; i < 7; i++) tone(300 + Math.random() * 380, i * .05 + Math.random() * .1, .5, .03, 'sawtooth', 520 + Math.random() * 300, vox()); hiss(0, 1.3, .05, 2400, .5); },
  chug() { for (let i = 0; i < 12; i++) hiss(i * .24 + i * i * .004, .13, .07 * (1 - i / 20), 700, .9); }, steam() { hiss(0, 1.1, .08, 3200, .5, 'highpass'); }, moo() { tone(190, 0, .5, .12, 'sawtooth', 130); },
};
export const fx = k => { if (ac && on.s && FX[k]) try { FX[k](); } catch (e) { } };
// Музыку играет оркестр из music.js
let box = null, hear = null; export const onTrack = f => { hear = f; }; export const nextTrack = () => { if (box) box.next(); }; export const track = () => box && on.m ? box.name() : '';
function tune() { box = jukebox(ac, mus, n => hear && hear(n)); box.play(!!on.m); }
// Голос: запись, а если её нет, забавное бормотание в ритме текста
const PIT = { t: 105, m: 260, l: 150, n: 400, g: 220 };
export function say(id, text, who = 'g') {
  if (!on.v || !ac) return; try { cur && cur.pause && cur.pause(); } catch (e) { } cur = null;
  if (VOICE.has(id)) { const a = new Audio('voice/' + id + '.mp3'); a.volume = .95; cur = a; mus.gain.setTargetAtTime(on.m ? MV * .35 : 0, ac.currentTime, .15); a.onended = a.onpause = () => mus.gain.setTargetAtTime(on.m ? MV : 0, ac.currentTime, .6); a.play().catch(() => { }); return; }
  const p = PIT[who] || 220, w = (text || '').slice(0, 64); let t = 0, stop = 0; for (const c of w) { if (/[аеёиоуыэюя]/i.test(c)) { if (!stop) tone(p * (1 + (c.charCodeAt(0) % 9) / 22), t, .085, .07, who === 'n' ? 'triangle' : 'sawtooth', p * (1 + (c.charCodeAt(0) % 7) / 20), vox()); t += .085; } else t += /[.,!?]/.test(c) ? .16 : .016; }
}
let vx = null; const vox = () => { if (vx) return vx; vx = ac.createBiquadFilter(); vx.type = 'bandpass'; vx.frequency.value = 850; vx.Q.value = .9; vx.connect(out); vx.connect(rev); return vx; };
