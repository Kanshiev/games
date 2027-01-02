// Заходинск: правила игры. Здесь нет ни картинок, ни сети, только счёт:
// сколько стоит, сколько приносит и что случилось, пока в игру не заходили.
import { holidayAt, holYear, INC, GIFT } from './holidays.js';
export const HOUR = 3600e3, DAY = 864e5, TZ = 2 * HOUR;
export const dayOf = t => Math.floor((t + TZ) / DAY);

export const LEVELS = [
  { pop: 0, n: 'Полустанок' }, { pop: 8, n: 'Хутор' }, { pop: 20, n: 'Деревня' }, { pop: 45, n: 'Посёлок' },
  { pop: 90, n: 'Городок' }, { pop: 170, n: 'Город' }, { pop: 300, n: 'Большой город' }, { pop: 500, n: 'Столица Севера' },
];

// s размер в клетках, lv с какого уровня города, cap места, j рабочие места, p плата за место в час,
// w тепло даёт, h тепла берёт, c уют, g прибавка к подарку гостя, sec сколько секунд строится
export const B = {
  izba:    { n: 'Изба', cat: 'home', s: 1, cost: 120, lv: 0, cap: 4, h: 1, sec: 8, d: 'Тёплая, скрипучая, своя' },
  duplex:  { n: 'Дом с мезонином', cat: 'home', s: 1, cost: 500, lv: 2, cap: 10, h: 2, sec: 40, d: 'Два этажа и чердак с видом' },
  panel:   { n: 'Многоэтажка', cat: 'home', s: 2, cost: 4200, lv: 3, cap: 34, h: 6, sec: 240, d: 'Соседей много, стены тёплые' },
  tower:   { n: 'Дом «Сияние»', cat: 'home', s: 2, cost: 32000, lv: 5, cap: 95, h: 14, sec: 900, d: 'С верхнего этажа видно всё' },
  bakery:  { n: 'Пекарня', cat: 'work', s: 1, cost: 200, lv: 0, j: 3, p: 12, c: 1, h: 1, sec: 12, d: 'Пироги с утра, очередь с шести' },
  fish:    { n: 'Рыбная лавка', cat: 'work', s: 1, cost: 420, lv: 1, j: 4, p: 13, h: 1, sec: 30, d: 'Дед Тойво поставляет лично' },
  shop:    { n: 'Универмаг', cat: 'work', s: 1, cost: 1400, lv: 2, j: 9, p: 13, c: 3, h: 2, sec: 90, d: 'От валенок до телевизора' },
  sled:    { n: 'Мастерская саней', cat: 'work', s: 1, cost: 3200, lv: 3, j: 13, p: 15, h: 3, sec: 180, d: 'Сани зимой, телеги летом' },
  hotel:   { n: 'Гостиница', cat: 'work', s: 2, cost: 6500, lv: 3, j: 12, p: 16, c: 6, h: 5, g: 50, sec: 300, d: 'Подарки гостей больше на 50%' },
  factory: { n: 'Фабрика варежек', cat: 'work', s: 2, cost: 14000, lv: 4, j: 32, p: 17, h: 8, sec: 420, d: 'Левые и правые, строго поровну' },
  lab:     { n: 'Институт сияния', cat: 'work', s: 2, cost: 70000, lv: 6, j: 75, p: 24, h: 16, sec: 1200, d: 'Изучают, почему оно зелёное' },
  kotel:   { n: 'Котельная', cat: 'heat', s: 1, cost: 250, lv: 0, w: 12, sec: 15, d: 'Пыхтит, зато греет' },
  wind:    { n: 'Ветряк', cat: 'heat', s: 1, cost: 1300, lv: 2, w: 28, sec: 90, d: 'Ветер у нас бесплатный' },
  geo:     { n: 'Тёплый источник', cat: 'heat', s: 2, cost: 14000, lv: 4, w: 120, c: 20, sec: 420, d: 'Греет город и пятки' },
  plant:   { n: 'Теплостанция', cat: 'heat', s: 2, cost: 60000, lv: 6, w: 360, sec: 1200, d: 'Хватит даже на соседей' },
  lamp:    { n: 'Фонарь', cat: 'cozy', s: 1, cost: 40, lv: 0, c: 2, sec: 4, d: 'Чтобы не здороваться со снеговиком' },
  snowman: { n: 'Снеговик', cat: 'cozy', s: 1, cost: 60, lv: 0, c: 3, sec: 5, d: 'Летом уходит в отпуск' },
  sauna:   { n: 'Баня', cat: 'cozy', s: 1, cost: 300, lv: 0, c: 12, h: 2, sec: 20, d: 'Без бани город не город' },
  rink:    { n: 'Каток', cat: 'cozy', s: 2, cost: 1000, lv: 1, c: 34, h: 1, sec: 60, d: 'Летом тут пруд с утками' },
  deer:    { n: 'Оленья ферма', cat: 'cozy', s: 2, cost: 2600, lv: 2, c: 50, h: 1, sec: 120, d: 'Гладить можно, кормить нужно' },
  school:  { n: 'Школа', cat: 'cozy', s: 2, cost: 4200, lv: 3, c: 70, h: 4, sec: 240, d: 'Второй урок всегда лыжи' },
  monument:{ n: 'Памятник Гостю', cat: 'cozy', s: 1, cost: 8000, lv: 3, c: 25, g: 50, sec: 240, d: 'Подарки гостей больше на 50%', max: 1 },
  cinema:  { n: 'Кинотеатр', cat: 'cozy', s: 2, cost: 12000, lv: 4, c: 130, h: 5, sec: 360, d: 'Первый ряд занят Никой' },
  palace:  { n: 'Ледяной дворец', cat: 'cozy', s: 2, cost: 250000, lv: 6, c: 300, g: 100, sec: 3600, d: 'Не тает даже летом. Почему, неясно', max: 1 },
  rocket:  { n: 'Космодром «Сани-1»', cat: 'work', s: 2, cost: 900000, lv: 7, j: 60, p: 40, c: 100, h: 10, g: 100, sec: 7200, d: 'Первый олень уже записался', max: 1 },
};
export const CATS = { home: 'Жильё', work: 'Работа', heat: 'Тепло', cozy: 'Уют' };
export const UP_MUL = [1, 2, 3.2], UP_COST = [0, 1.5, 3.5];
export const ST_COST = [0, 1500, 9000, 40000, 150000], ST_HOURS = [8, 6, 4, 3, 2];
export const GRID = 6;                       // кварталов по стороне; в квартале 2×2 участка, между ними улицы
export const PARCELS_A_DAY = 30;

export const QUESTS = [
  { id: 't_hello', who: 't', r: 150, t: 'О, новый мэр! Ну, здравствуй. Моя изба у озера, а Марта с Лёвой в одной ютятся. Поставь-ка ещё избу, людям место нужно.', goal: 'Построить избу', ok: s => count(s, 'izba') >= 2, pick: 'izba' },
  { id: 'l_work', who: 'l', r: 150, t: 'Мэр, работы нет. Сижу, лёд ковыряю. Давайте откроем пекарню, я хоть погреюсь.', goal: 'Открыть пекарню', ok: s => count(s, 'bakery') >= 1, pick: 'bakery' },
  { id: 'm_cold', who: 'm', r: 200, t: 'Мэр, я уже третьи варежки надела, а почта всё равно звенит от холода. Нам нужна котельная!', goal: 'Построить котельную', ok: s => count(s, 'kotel') >= 1, pick: 'kotel' },
  { id: 'm_invite', who: 'm', r: 200, t: 'Позовите гостей! Кто к нам зайдёт, тот у нас и останется. Пирог я уже поставила.', goal: 'Отправить кому-нибудь ссылку на город', ok: s => s.shared || s.gt > 0, pick: '@share' },
  { id: 'l_light', who: 'l', r: 120, t: 'Вечером такая темень, что я вчера поздоровался со снеговиком. Поставьте фонарь.', goal: 'Поставить 2 фонаря', ok: s => count(s, 'lamp') >= 2, pick: 'lamp' },
  { id: 't_yard', who: 't', r: 150, t: 'Заходи ко мне во двор, мэр, это у озера. Поколем дров, и в городе станет теплее. Заодно кроликов покажу.', goal: 'Поколоть дров у деда Тойво', ok: s => s.wn > 0, pick: '@yard' },
  { id: 't_sauna', who: 't', r: 250, t: 'Моя банька на двоих, а нас уже вон сколько. Городу своя баня нужна, мэр. Без бани это не город, а так... остановка.', goal: 'Построить баню', ok: s => count(s, 'sauna') >= 1, pick: 'sauna' },
  { id: 'n_snowman', who: 'n', r: 150, t: 'Мэр, смотрите, у снеговика нет друга! Давайте построим второго?', goal: 'Слепить 2 снеговиков', ok: s => count(s, 'snowman') >= 2, pick: 'snowman' },
  { id: 'l_forest', who: 'l', r: 400, t: 'Места мало, леса много. Расчистим участок? Только белок предупредите.', goal: 'Расчистить новый квартал', ok: s => s.bl.length > 4, pick: '@land' },
  { id: 'n_rink', who: 'n', r: 500, t: 'Здравствуйте! Я Ника, я главная по снеговикам. А можно нам каток? Ну пожа-а-алуйста!', goal: 'Построить каток', ok: s => count(s, 'rink') >= 1, pick: 'rink' },
  { id: 'l_wind', who: 'l', r: 700, t: 'Котельная пыхтит, бедная. Ставьте ветряк: ветер у нас бесплатный.', goal: 'Поставить ветряк', ok: s => count(s, 'wind') >= 1, pick: 'wind' },
  { id: 't_hotel', who: 't', r: 1500, t: 'Люди приезжают, а ночуют в сугробе. Непорядок. Гостиницу надо.', goal: 'Построить гостиницу', ok: s => count(s, 'hotel') >= 1, pick: 'hotel' },
  { id: 'm_school', who: 'm', r: 1500, t: 'Нас теперь так много, что я перестала запоминать имена. Пора строить школу!', goal: 'Построить школу', ok: s => count(s, 'school') >= 1, pick: 'school' },
  { id: 'l_factory', who: 'l', r: 3000, t: 'Есть идея. Фабрика варежек! Во-первых, доход. Во-вторых, варежки.', goal: 'Построить фабрику варежек', ok: s => count(s, 'factory') >= 1, pick: 'factory' },
  { id: 'n_cinema', who: 'n', r: 3000, t: 'Хочу в кино! На самый первый ряд! И чтобы попкорн был размером с меня!', goal: 'Построить кинотеатр', ok: s => count(s, 'cinema') >= 1, pick: 'cinema' },
  { id: 'm_hundred', who: 'm', r: 4000, t: 'Сто жителей! Мэр, с вас речь, с меня пирог.', goal: 'Собрать 100 жителей', ok: s => s.pop >= 100, pick: '@share' },
  { id: 't_tower', who: 't', r: 8000, t: 'Говорят, с верхнего этажа до сияния рукой подать. Построй дом повыше, я проверю.', goal: 'Построить дом «Сияние»', ok: s => count(s, 'tower') >= 1, pick: 'tower' },
  { id: 'n_capital', who: 'n', r: 30000, t: 'Ура! Мы теперь столица Севера! Я всем снеговикам расскажу!', goal: 'Собрать 500 жителей', ok: s => s.pop >= 500, pick: '@share' },
  { id: 't_rocket', who: 't', r: 100000, t: 'Ну что, мэр. До сияния достроились, осталось слетать. Я удочку взял.', goal: 'Построить космодром «Сани-1»', ok: s => count(s, 'rocket') >= 1, pick: 'rocket' },
];

export const count = (s, k) => s.b.reduce((a, b) => a + (b.k === k ? 1 : 0), 0);
export const costOf = (s, k) => { const n = count(s, k), c = B[k].cost * Math.pow(1.14, Math.min(n, 24)); return Math.round(c / (c < 1000 ? 5 : 50)) * (c < 1000 ? 5 : 50); };
export const upCost = b => b.l >= 3 ? 0 : Math.round(B[b.k].cost * UP_COST[b.l] / 5) * 5;
export const upLevel = b => Math.min(7, B[b.k].lv + b.l);          // с какого уровня города можно улучшить
export const landCost = s => { const c = 400 * Math.pow(1.27, Math.max(0, s.bl.length - 4)); return Math.round(c / 50) * 50; };
export const eff = (b, f) => Math.round((B[b.k][f] || 0) * UP_MUL[b.l - 1]);
export const levelOf = pop => { let l = 0; for (let i = 0; i < LEVELS.length; i++) if (pop >= LEVELS[i].pop) l = i; return l; };

export function newCity(name, now) {
  return {
    v: 2, name, t: now, born: now, money: 500, pop: 3, top: 3, gt: 0, earned: 0, st: 1, q: 0, daily: 0, pd: 0, pc: 0, shared: 0, n: 2,
    bl: ['0,0', '1,0', '0,1', '1,1'],
    b: [{ i: 1, k: 'izba', x: 2, y: 1, l: 1, d: 0, v: 0 }],
    res: [{ n: 'Дед Тойво', a: -1, t: now }, { n: 'Марта', a: -2, t: now }, { n: 'Лёва', a: -3, t: now }],
  };
}

// Три вида у каждой постройки. С какого начинать, у всех по-разному, чтобы и маленький город был пёстрым, дальше по кругу
const FIRST = { duplex: 1, panel: 2, tower: 1, bakery: 2, fish: 1, shop: 2, sled: 1, hotel: 1, lab: 1, kotel: 1, wind: 1, plant: 2, snowman: 1, sauna: 2, rink: 1, school: 2, cinema: 1 };
export const lookOf = b => (b.v === undefined ? b.i : b.v) % 3;
export const nextLook = (s, k) => { const n = [0, 0, 0], f = FIRST[k] || 0; for (const b of s.b) if (b.k === k && b.v !== undefined) n[lookOf(b)]++; return [f, (f + 1) % 3, (f + 2) % 3].sort((a, b) => n[a] - n[b])[0]; };
// Город из прошлой версии: раздаём постройкам виды и не сбиваем очередь просьб, в неё вставилась новая
function renew(s) { if (s.v >= 2) return; const at = QUESTS.findIndex(q => q.id === 't_yard'); for (const b of s.b) if (b.v === undefined) b.v = nextLook(s, b.k); if (s.q > at) s.q++; s.v = 2; }

/* ---------- двор деда Тойво: дрова греют город, сытые кролики добавляют уюта, баня бодрит ---------- */
export const WOOD_MAX = 3 * DAY, BATH_H = 6, BATH_UP = 1.1;
export const woodLeft = (s, t) => Math.max(0, (s.wood || 0) - t), woodHeat = need => Math.max(6, Math.round(need * .2)), woodRows = (s, t) => Math.ceil(woodLeft(s, t) / DAY);
export const fed = (s, t) => t < (s.rab || 0) + DAY, rabbitCozy = want => Math.max(5, Math.round(want * .08)), rabbits = s => Math.min(9, 2 + Math.floor((s.rn || 0) / 2));
export const bathLeft = (s, t) => Math.max(0, (s.bath || 0) - t);
export const woodCost = (s, now) => { const st = stats(s, now); return Math.max(40, Math.round(st.income / INC(st.hol) / (st.bath ? BATH_UP : 1) / 10) * 5); };   // полчаса обычного дохода
export const album = s => Object.keys(s.al || {}).length;             // сколько праздничных сувениров собрано
export const FISH_PAY = 12;                                            // столько в час сдаёт в казну дед Тойво
// Сводка города на момент t
export function stats(s, t) {
  // Дед Тойво живёт в своей избе и рыбачит сам по себе: место и работа у него всегда есть
  let cap = 1, heat = 4, need = 0, cozy = 4, gift = 0; const jobs = [];
  for (const b of s.b) {
    if (b.d > t && !b.u) continue;                                  // ещё строится; при улучшении дом работает как раньше
    const d = B[b.k], m = UP_MUL[(b.d > t ? b.l - 1 : b.l) - 1];
    cap += (d.cap || 0) * m; heat += (d.w || 0) * m; need += (d.h || 0) * m; cozy += (d.c || 0) * m; gift += (d.g || 0) * (1 + (b.l - 1) * .5);
    if (d.j) jobs.push([d.p, Math.round(d.j * m)]);
  }
  cap = Math.round(cap); need = Math.round(need); const want = Math.max(6, s.pop), wood = woodLeft(s, t) ? woodHeat(need) : 0, rab = fed(s, t) ? rabbitCozy(want) : 0, bath = bathLeft(s, t) > 0;
  heat = Math.round(heat) + wood; cozy = Math.round(cozy) + rab;
  const housed = Math.min(s.pop, cap), warm = need ? Math.min(1, heat / need) : 1;
  const mood = Math.round((35 + 65 * Math.min(1, cozy / want)) * (.5 + .5 * warm));
  jobs.sort((a, b) => b[0] - a[0]);
  let hands = housed - 1, places = 1, sum = FISH_PAY;
  for (const [p, n] of jobs) { const w = Math.min(hands, n); hands -= w; places += n; sum += w * p; }
  const hol = holidayAt(t), income = Math.round((3 * housed + sum) * (.4 + .8 * mood / 100) * INC(hol) * (bath ? BATH_UP : 1));
  return { cap, housed, heat, need, cozy, want, warm, mood, places, busy: housed - hands, income, hol, wood, rab, bath, gift: Math.round(Math.max(100, income) * (1 + gift / 100 + .02 * album(s)) * GIFT(hol)) };
}

// Прожить время от s.t до now: каждый час доход, по расписанию поезд с переселенцем, гости в момент приезда.
// Меняет s, возвращает отчёт. Гости g: [{id,n,a,t}] только те, кого ещё не посчитали.
export function live(s, guests, now) {
  renew(s);
  const rep = { hours: 0, coins: 0, gifts: 0, guests: [], settlers: 0, from: s.t, lv: levelOf(s.top) };
  const list = guests.slice().sort((a, b) => a.t - b.t);
  let gi = 0, h = Math.floor(s.t / HOUR) + 1; const last = Math.floor(now / HOUR);
  let st = null, key = '';
  const S = t => { let p = 0; for (const b of s.b) if (b.d > t) p++; const q = holidayAt(t), k = s.pop + '/' + p + (q ? q.id : '') + (s.wood > t ? 'w' : '') + (fed(s, t) ? 'r' : '') + (s.bath > t ? 'b' : ''); if (k !== key) { st = stats(s, t); key = k; } return st; };
  const arrive = (g, t) => {
    const gift = S(t).gift; s.money += gift; s.earned += gift; s.pop++; s.gt++; rep.gifts += gift; rep.guests.push({ ...g, gift });
    s.res.push({ n: g.n, a: g.a, t: g.t, g: 1 }); trim(s);
  };
  for (; h <= last; h++) {
    const T = h * HOUR;
    while (gi < list.length && list[gi].t <= T) arrive(list[gi++], Math.max(s.t, list[gi - 1].t));
    const c = S(T).income; s.money += c; s.earned += c; rep.coins += c; rep.hours++;
    if (h % ST_HOURS[s.st - 1] === 0 && S(T).cap > s.pop && S(T).mood >= 50) {
      s.pop++; rep.settlers++; const seed = (h * 7919 + s.pop * 104729) % 99991;
      s.res.push({ n: nameFor(seed), a: seed, t: T }); trim(s);
    }
    s.t = T;
  }
  while (gi < list.length && list[gi].t <= now + 5000) arrive(list[gi++], now);
  s.t = Math.max(s.t, now); s.top = Math.max(s.top, s.pop);
  rep.up = levelOf(s.top) > rep.lv ? levelOf(s.top) : 0;
  return rep;
}
// В списке помним первых трёх и последних 240 человек, остальные просто входят в общее число
const trim = s => { if (s.res.length > 260) s.res.splice(4, s.res.length - 244); };

const NM = ['Фома', 'Тихон', 'Яша', 'Прохор', 'Ерофей', 'Макар', 'Захар', 'Гриша', 'Микко', 'Юкка', 'Пекка', 'Олави', 'Сеня', 'Федя', 'Мирон', 'Илмари', 'Суло', 'Боря'];
const NF = ['Фрося', 'Глаша', 'Варя', 'Зина', 'Дуня', 'Уля', 'Стеша', 'Айно', 'Лемпи', 'Хельми', 'Тююне', 'Тося', 'Луша', 'Клава', 'Боня', 'Мирья', 'Тася', 'Райя'];
const N2 = ['Сугроб', 'Валенок', 'Пряник', 'Самовар', 'Крендель', 'Баранка', 'Сосулька', 'Морошка', 'Черника', 'Тулуп', 'Варежка', 'Калитка', 'Ватрушка', 'Ёжик', 'Бублик', 'Снегирь', 'Лосось', 'Ряпушка', 'Брусника', 'Кисель', 'Шарфик', 'Пончик', 'Коврижка', 'Окунь'];
// Чётный номер внешности женский, нечётный мужской: имя и лицо подходят друг другу
export const nameFor = a => { const l = a % 2 ? NM : NF; return l[Math.floor(a / 2) % l.length] + ' ' + N2[Math.floor(a / 74) % N2.length]; };
export const cleanName = v => {
  const n = String(v || '').replace(/[^A-Za-zА-Яа-яЁёÄÖÅäöå \-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
  const low = n.toLowerCase().replace(/ё/g, 'е').replace(/[ \-]/g, '');
  return !n || /(ху[йеиюяё]|пизд|[её]б[аеёиоуы]|бля[дт]|муда|муди|пид[ао]р|гандон|говн|жоп|сук[аи]$|залуп|дроч|шлюх|гитлер|fuck|shit|cunt|dick|nigg|porn|perkele|vittu|paska|huora|saatana)/.test(low) ? '' : n;
};
const HOB = ['печёт пироги', 'обожает лыжи', 'ловит сияние', 'рисует метели', 'играет на гармошке', 'собирает морошку', 'лепит снеговиков', 'вяжет шарфы', 'считает звёзды', 'катается на санках', 'сочиняет стихи про оленей', 'чинит всё подряд', 'знает все тропинки', 'пьёт чай вёдрами', 'коллекционирует пуговицы', 'бегает по утрам', 'спорит с радио', 'кормит снегирей', 'фотографирует сугробы', 'поёт в бане'];
export const jobFor = a => a === -1 ? 'рыбак и старожил' : a === -2 ? 'почта и новости' : a === -3 ? 'электрик' : a === -4 ? 'главная по снеговикам' : HOB[hobbyOf(a)];
export const hobbyOf = a => Math.abs(Math.floor(a / 11)) % HOB.length;

// Кто где живёт и работает. Дома заполняются по порядку, на работу идут туда, где платят больше, как и в счёте доходов
export function places(s, t) {
  const on = s.b.filter(b => b.d <= t || b.u), m = b => UP_MUL[(b.d > t ? b.l - 1 : b.l) - 1], home = {}, work = {}; let i = 1;                 // номер 0 это дед Тойво, у него всё своё
  for (const b of on) if (B[b.k].cap) { const n = Math.round(B[b.k].cap * m(b)); home[b.i] = { from: Math.min(i, s.pop), to: Math.min(i + n, s.pop), n }; i += n; }
  const hands = Math.min(s.pop, i); let w = 1;
  for (const b of on.filter(b => B[b.k].j).sort((a, c) => B[c.k].p - B[a.k].p)) { const n = Math.round(B[b.k].j * m(b)); work[b.i] = { from: Math.min(w, hands), to: Math.min(w + n, hands), n }; w += n; }
  return { home, work };
}
export const moodMul = st => (.4 + .8 * st.mood / 100) * INC(st.hol) * (st.bath ? BATH_UP : 1);

// Участки: квартал bx,by занимает клетки 3*bx+1..3*bx+2; улицы там, где координата делится на 3
export const isLot = (s, x, y) => x > 0 && y > 0 && x % 3 && y % 3 && s.bl.includes(Math.floor(x / 3) + ',' + Math.floor(y / 3));
export const at = (s, x, y) => s.b.find(b => { const z = B[b.k].s; return x >= b.x && x < b.x + z && y >= b.y && y < b.y + z; });
export function canPlace(s, k, x, y, skip) {
  const z = B[k].s; if (z === 2 && (x % 3 !== 1 || y % 3 !== 1)) return false;
  for (let i = 0; i < z; i++) for (let j = 0; j < z; j++) { if (!isLot(s, x + i, y + j)) return false; const o = at(s, x + i, y + j); if (o && o !== skip) return false; }
  return true;
}
export const canClear = (s, bx, by) => bx >= 0 && by >= 0 && bx < GRID && by < GRID && !s.bl.includes(bx + ',' + by) &&
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => s.bl.includes((bx + a) + ',' + (by + c)));

// Действия мэра. Возвращает '' если получилось, иначе понятную причину. Их же повторяем, если второй мэр успел раньше.
export function act(s, a, now) {
  const lv = levelOf(s.top), pay = c => { if (s.money < c) return 'money'; s.money -= c; return ''; };
  switch (a.t) {
    case 'build': {
      const d = B[a.k]; if (!d || lv < d.lv) return 'level'; if (d.max && count(s, a.k) >= d.max) return 'max';
      if (!canPlace(s, a.k, a.x, a.y)) return 'place'; const e = pay(costOf(s, a.k)); if (e) return e;
      s.b.push({ i: s.n++, k: a.k, x: a.x, y: a.y, l: 1, d: now + d.sec * 1000, v: nextLook(s, a.k) }); return '';
    }
    case 'up': {
      const b = s.b.find(b => b.i === a.i); if (!b || b.l >= 3 || b.d > now) return 'place'; if (lv < upLevel(b)) return 'level';
      const e = pay(upCost(b)); if (e) return e; b.l++; b.u = 1; b.d = now + B[b.k].sec * 1500; return '';
    }
    case 'move': { const b = s.b.find(b => b.i === a.i); if (!b || !canPlace(s, b.k, a.x, a.y, b)) return 'place'; b.x = a.x; b.y = a.y; return ''; }
    case 'look': { const b = s.b.find(b => b.i === a.i); if (!b) return 'place'; b.v = (a.v | 0) % 3; return ''; }
    case 'sell': { const k = s.b.findIndex(b => b.i === a.i); if (k < 0) return 'place'; const b = s.b[k]; s.b.splice(k, 1); s.money += Math.round(costOf(s, b.k) / 2); return ''; }
    case 'land': { if (!canClear(s, a.x, a.y)) return 'place'; const e = pay(landCost(s)); if (e) return e; s.bl.push(a.x + ',' + a.y); return ''; }
    case 'station': { if (s.st >= 5) return 'max'; if (lv < s.st) return 'level'; const e = pay(ST_COST[s.st]); if (e) return e; s.st++; return ''; }
    case 'quest': { const q = QUESTS[s.q]; if (!q || q.id !== a.id || !q.ok(s)) return 'place'; s.money += q.r; s.earned += q.r; s.q++;
      if (QUESTS[s.q] && QUESTS[s.q].who === 'n' && !s.res.some(r => r.a === -4)) { s.res.splice(3, 0, { n: 'Ника', a: -4, t: now }); s.pop++; s.top = Math.max(s.top, s.pop); } return ''; }
    case 'daily': { const d = dayOf(now); if (s.daily >= d) return 'max'; s.daily = d; const g = dailyGift(s, now); s.money += g; s.earned += g; return ''; }
    case 'parcel': { const d = dayOf(now); if (s.pd !== d) { s.pd = d; s.pc = 0; } if (s.pc >= PARCELS_A_DAY) return 'max'; s.pc++; const g = parcelGift(s, now); s.money += g; s.earned += g; return ''; }
    case 'pet': { const d = dayOf(now); if (s.pet === d) return 'max'; s.pet = d; const g = petGift(s, now); s.money += g; s.earned += g; return ''; }
    case 'wood': { if (woodLeft(s, now) > WOOD_MAX - DAY) return 'max'; const e = pay(woodCost(s, now)); if (e) return e; s.wood = now + woodLeft(s, now) + DAY; s.wn = (s.wn || 0) + 1; return ''; }
    case 'rabbit': { if (dayOf(s.rab || 0) >= dayOf(now)) return 'max'; s.rab = now; s.rn = (s.rn || 0) + 1; return ''; }
    case 'bath': { if (bathLeft(s, now)) return 'max'; if (woodLeft(s, now) < BATH_H * HOUR) return 'wood'; s.wood -= BATH_H * HOUR; s.bath = now + BATH_H * HOUR; return ''; }
    case 'spot': { const d = dayOf(now); if (s.sp === d) return 'max'; s.sp = d; const g = petGift(s, now); s.money += g; s.earned += g; return ''; }
    case 'feast': { const h = holidayAt(now); if (!h) return 'place'; const y = holYear(h.id, now); s.al = s.al || {}; if (s.al[h.id] === y) return 'max'; const g = feastGift(s, now); s.al[h.id] = y; s.money += g; s.earned += g; return ''; }
    case 'shared': s.shared = 1; return '';
    case 'name': { const n = cleanName(a.n); if (!n) return 'place'; s.name = n; return ''; }
    case 'rename': { const r = s.res.find(r => r.t === a.at && r.a === a.a); const n = cleanName(a.n); if (!r || !n) return 'place'; r.n = n; return ''; }
  }
  return 'place';
}
export const dailyGift = (s, now) => Math.max(100, 2 * stats(s, now).income);
export const feastGift = (s, now) => { const h = holidayAt(now), i = stats(s, now).income; return h && h.big ? Math.max(500, 5 * i) : Math.max(200, 2 * i); };
export const feastDone = (s, now) => { const h = holidayAt(now); return !h || (s.al || {})[h.id] === holYear(h.id, now); };
export const petGift = (s, now) => Math.max(20, Math.round(stats(s, now).income / 3));
export const parcelGift = (s, now) => Math.max(8, Math.round(stats(s, now).income / 12));
