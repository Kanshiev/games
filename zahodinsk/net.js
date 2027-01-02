// Заходинск: связь с общей базой. Обычные запросы, без сторонних библиотек.
const Q = new URLSearchParams(location.search);
const LIVE = 'https://krokodil-fdb47-default-rtdb.europe-west1.firebasedatabase.app/zah';
export const BASE = location.hostname === 'localhost' ? 'http://localhost:' + (Q.get('db') || 9000) + '/zah' : LIVE;
const DAY = location.hostname === 'localhost' && Q.get('day');          // для проверки праздников: ?day=2027-06-25T20:00
let off = DAY ? Date.parse(DAY + (DAY.length > 10 ? '' : 'T12:00')) - Date.now() : 0; export const now = () => Date.now() + off;
// Часы сверяем по сайту, чтобы перевод времени на телефоне не дарил монет
export async function sync() { if (DAY) return; try { const t0 = Date.now(), r = await fetch('manifest.webmanifest?t=' + t0, { method: 'HEAD', cache: 'no-store' }), d = Date.parse(r.headers.get('date')); if (d) { const o = d + 500 - (t0 + Date.now()) / 2; off = Math.abs(o) > 3000 ? o : 0; } } catch (e) { } }
const fail = c => Object.assign(new Error(c), { code: c });
async function req(path, o) { let r; const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { r = await fetch(BASE + path + '.json', { ...o, signal: c.signal }); } catch (e) { throw fail('net'); } finally { clearTimeout(t); } if (r.status === 401 || r.status === 403) throw fail('denied'); if (!r.ok) throw fail('net'); return r.json(); }
export const get = p => req(p, { cache: 'no-store' });
export const patch = (o, keep) => req('', { method: 'PATCH', body: JSON.stringify(o), keepalive: !!keep });
export const TS = { '.sv': 'timestamp' };
export const rid = n => { const a = 'abcdefghijkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map(v => a[v % a.length]).join(''); };
// Живая подписка на город: присылает целое дерево при каждом изменении
export function listen(path, cb) {
  let tree = null, es = null, dead = 0, t = 0;
  const open = () => { if (dead) return; es = new EventSource(BASE + path + '.json');
    const ap = (p, d, merge) => { const k = p.split('/').filter(Boolean); if (!k.length) { tree = merge ? { ...(tree || {}), ...d } : d; return; } tree = tree || {}; let o = tree; for (let i = 0; i < k.length - 1; i++) o = o[k[i]] = { ...(o[k[i]] || {}) }; const l = k[k.length - 1]; if (d === null) delete o[l]; else o[l] = merge ? { ...(o[l] || {}), ...d } : d; };
    es.addEventListener('put', e => { const m = JSON.parse(e.data); ap(m.path, m.data); cb(tree); });
    es.addEventListener('patch', e => { const m = JSON.parse(e.data); for (const [k, v] of Object.entries(m.data)) ap(m.path + '/' + k, v); cb(tree); });
    es.onerror = () => { if (es.readyState === 2) { clearTimeout(t); t = setTimeout(open, 8000); } }; };
  open(); return () => { dead = 1; clearTimeout(t); es && es.close(); };
}
