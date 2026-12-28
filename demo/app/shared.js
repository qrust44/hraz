/* Hraz – sdílená logika (stav, stupně ochrany, odměny). Načítá ji pozadí i všechny stránky; texty jsou v i18n.js. */
/* eslint-disable no-unused-vars */
var api = globalThis.browser ?? globalThis.chrome;

var APP = {
  // Hraz v obchodech (web, ukázka).
  STORE: {
    chrome: 'https://chromewebstore.google.com/detail/hraz-%E2%80%93-stop-distractions/ecfenpapkglicbopdddokilmnchmidjc',
    firefox: 'https://addons.mozilla.org/firefox/addon/hraz-stop-distractions/',
  },
  // Dobrovolná podpora: Buy Me a Coffee (vždy první), Liberapay a kryptoměny (stejné jako na hrot.org/contact.html).
  SUPPORT: {
    liberapay: 'https://liberapay.com/qRust44/',
    bmc: 'https://buymeacoffee.com/hrot',
    btc: 'bc1q2ad3wgwvg7n7gvlhqsx9dcuwp743g20n052qwy',
    ln: 'lno1zrxq8pjw7qjlm68mtp7e3yvxee4y5xrgjhhyf2fxhlphpckrvevh50u0qf8wf4dr6hkqmts2jhgcpwdnfqpcraqlqqwqqjk7s42kkpkn8n5jyqsrgzxysd2hzugpf3n3v3vj4zccx5nl9xp54lshmfzvna29kjn2gx5sqvchwf4kwq4lnlh5cn5zmdhherp30zje34wzvhm3252aty7mv6ly3sslpwxmreafwe9sgcw8uq2wy66mereeqtlxwj92lucxztn8hpph78mg3mka9cevx8ghneelfws8vq7c20qlkqqstprv3gz5ewcy5sage5cc05n9yq',
    xmr: '88o72i7Kh4nXmn4V6BA5sFc8zXgGzRp5CGmpEByrwvv6Dcmt3yEtfYXfVssFcgQpZRZvhoqNBDXdkYFj7MGzhfnjHdg49Rv',
  },
  PASS_AWAY_MAX: 60,    // propustka stojí, když nejsi na webu (jiná karta, okno, program), nejvýš tolik minut
  RESIST_STARS: 3,      // klády za to, že stránku zavřeš
  RESIST_DAILY_CAP: 10, // za kolik odolání denně se klády dávají
  // Odměny rostou s tím, jak těžké je pravidlo dodržet: připomenutí < nádech < limit < blok < soustředění < hluboké soustředění.
  // Klidný čas = aktivní minuta v prohlížeči mimo rozptylující weby a mimo soustředění. Kolik klád za minutu dá,
  // určuje nejpřísnější stupeň, který Hraz zrovna hlídá.
  CALM_RATE: { nudge: 0.2, pause: 0.25, limit: 0.34, block: 0.5 },
  CALM_DAILY_CAP: 240,  // klidných minut denně, za které se klády dávají
  // Celý den udržený seznam (nezmírněný, limit nepřekročený), jen když byl uživatel ten den aspoň 30 min u počítače.
  KEPT_DAY: { limit: 20, block: 40 },
  KEPT_MAX_GROUPS: 2,   // za kolik seznamů denně se tahle odměna dává
};

/* ---------- stupně ochrany (od nejmírnějšího) ---------- */
var LEVELS_PROTECT = [
  { id: 'nudge', rank: 1, feature: 'friction' },
  { id: 'pause', rank: 2, feature: 'friction' },
  { id: 'limit', rank: 3, feature: 'limits' },
  { id: 'block', rank: 4, feature: 'block' },
];
function levelName(id) { return t(`lvl.${id}`); }
function levelDesc(id) { return t(`lvl.${id}.d`); }
var LEVEL_RANK = { off: 0, nudge: 1, pause: 2, limit: 3, block: 4 };

/* ---------- funkce, které si uživatel vybere v průvodci ---------- */
var FEATURES = ['friction', 'limits', 'block', 'focus', 'schedules', 'rewards'].map((id) => ({ id }));

// Nabídka webů v průvodci; zprávy a obchody podle jazyka.
var SITE_CATALOG = {
  social: { all: ['instagram.com', 'tiktok.com', 'facebook.com', 'x.com', 'reddit.com', 'snapchat.com', 'threads.net', 'pinterest.com', 'linkedin.com', 'bsky.app'] },
  video: { all: ['youtube.com', 'netflix.com', 'twitch.tv', 'kick.com', 'disneyplus.com', 'max.com'], cs: ['voyo.cz', 'iprima.cz', 'ivysilani.cz'], en: ['primevideo.com', 'hulu.com'] },
  games: { all: ['roblox.com', 'store.steampowered.com', 'epicgames.com', 'chess.com', 'poki.com', 'crazygames.com', 'lichess.org'] },
  news: { en: ['bbc.com', 'cnn.com', 'nytimes.com', 'theguardian.com', 'news.google.com', 'reuters.com', 'foxnews.com', 'msn.com'], cs: ['novinky.cz', 'idnes.cz', 'seznamzpravy.cz', 'aktualne.cz', 'blesk.cz', 'denik.cz', 'irozhlas.cz', 'ct24.ceskatelevize.cz'] },
  shop: { en: ['amazon.com', 'ebay.com', 'temu.com', 'aliexpress.com', 'shein.com', 'etsy.com', 'walmart.com'], cs: ['alza.cz', 'temu.com', 'aliexpress.com', 'vinted.cz', 'shein.com', 'notino.cz', 'allegro.cz', 'kaufland.cz'] },
};
// Po změně jazyka přejmenuje seznamy, které mají pořád výchozí název kategorie.
function renameDefaultGroups(cfg, from, to) {
  for (const g of cfg.groups) if (g.cat && g.name === I18N[from]?.[`cat.${g.cat}`]) g.name = I18N[to][`cat.${g.cat}`];
}
function siteCatalog() {
  return Object.entries(SITE_CATALOG).map(([id, c]) => ({ id, name: t(`cat.${id}`), sites: [...(c.all || []), ...(c[LANG] || c.en || [])] }));
}

// Jazyk při prvním spuštění: čeština, když je prohlížeč česky, jinak angličtina. Pak platí, co si člověk vybere.
function browserLang() {
  let l = '';
  try { l = globalThis.chrome?.i18n?.getUILanguage?.() || globalThis.browser?.i18n?.getUILanguage?.() || ''; } catch { /* nic */ }
  l = String(l || globalThis.navigator?.language || 'en').toLowerCase();
  return l.startsWith('cs') ? 'cs' : 'en';
}
var DEFAULT_CONFIG = {
  onboarded: false,
  features: { friction: true, limits: true, block: true, focus: true, schedules: false, rewards: true },
  groups: [],
  schedules: [],
  settings: { lang: browserLang(), season: true, focusRange: 'normal', extendMaxMin: 15, breakMinutes: 5, breaksPerSession: 2, dailyGoal: 60, breathBase: 5, breathStep: 3, breathMax: 30, notify: true, quotes: true, gateMsg: '', calmAnim: false, popDam: true, popStats: true },
};
var DEFAULT_STATS = { days: {}, stars: 0, sessionsDone: 0, longest: 0 };

function newGroup(name, cat, domains, level = 'pause') {
  return { id: uid(), name, cat, domains, level, limitMin: 30, limitPeriod: 'day', limitN: 7, limitUnit: 'day', limitOpens: 0 };
}

/* ---------- úložiště ---------- */
async function loadAll() {
  const s = await api.storage.local.get(['config', 'session', 'stats', 'breakUntil', 'passes']);
  const config = cleanConfig(s.config);
  if (typeof setLang === 'function') setLang(config.settings.lang);
  if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-calm', config.settings.calmAnim); // klidnější animace: hráz jako obrázek
  return { config, session: cleanSession(s.session), stats: cleanStats(s.stats), breakUntil: num(s.breakUntil, 0, 1e15, 0), passes: cleanPasses(s.passes) };
}

/* ---------- kontrola uložených dat ---------- */
// Cokoli je v úložišti (stará verze, rozbitá záloha, ruční zásah), čte se přes tyhle funkce,
// takže špatná hodnota nikdy nevypne blokování ani nerozbije stránky.
function num(v, min, max, d) { v = typeof v === 'string' ? parseFloat(v) : +v; return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d; }
function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
function cleanHM(v, d) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? '')); return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : d; }
// id seznamů a plánů jde do atributů v HTML: z cizí zálohy jen bezpečné znaky
function okId(v) { return typeof v === 'string' && /^[\w-]{1,64}$/.test(v); }
function cleanConfig(raw) {
  const c = isObj(raw) ? raw : {}, D = DEFAULT_CONFIG, st = isObj(c.settings) ? c.settings : {}, f = isObj(c.features) ? c.features : {};
  const settings = { ...st,
    lang: ['en', 'cs'].includes(st.lang) ? st.lang : D.settings.lang,
    focusRange: ['normal', 'long', 'any'].includes(st.focusRange) ? st.focusRange : 'normal',
    // delší prodloužení než 15 min jen se skrytou volbou (extendLong); kdo si dřív nastavil víc, má ji zapnutou
    extendLong: typeof st.extendLong === 'boolean' ? st.extendLong : num(st.extendMaxMin, 0, 240, 15) > 15,
    extendMaxMin: Math.round(num(st.extendMaxMin, 0, 240, D.settings.extendMaxMin)), breakMinutes: Math.round(num(st.breakMinutes, 1, 60, D.settings.breakMinutes)),
    breaksPerSession: Math.round(num(st.breaksPerSession, 0, 20, D.settings.breaksPerSession)), dailyGoal: Math.round(num(st.dailyGoal, 10, 900, D.settings.dailyGoal)),
    breathBase: num(st.breathBase, 0, 60, D.settings.breathBase), breathStep: num(st.breathStep, 0, 30, D.settings.breathStep), breathMax: num(st.breathMax, 1, 120, D.settings.breathMax),
    notify: st.notify !== false, quotes: st.quotes !== false, popDam: st.popDam !== false, popStats: st.popStats !== false, calmAnim: st.calmAnim === true, season: st.season !== false,
    gateMsg: typeof st.gateMsg === 'string' ? st.gateMsg.replace(/\s+/g, ' ').trim().slice(0, 160) : '',
  };
  if (settings.boost !== 4) delete settings.boost;
  if (!isObj(settings.deco)) delete settings.deco;
  if (!Array.isArray(settings.buildWoods)) delete settings.buildWoods;
  const features = {}; for (const k of Object.keys(D.features)) features[k] = typeof f[k] === 'boolean' ? f[k] : D.features[k];
  const ids = new Set();
  const groups = (Array.isArray(c.groups) ? c.groups : []).filter(isObj).map((g) => {
    let id = okId(g.id) ? g.id : uid(); if (ids.has(id)) id = uid(); ids.add(id);
    return { ...g, id, name: (typeof g.name === 'string' ? g.name.slice(0, 80) : '') || (globalThis.I18N?.[settings.lang]?.['d.listDefault'] ?? 'List'),
      domains: [...new Set((Array.isArray(g.domains) ? g.domains : []).map(cleanDomain).filter(Boolean))],
      level: ['off', 'nudge', 'pause', 'limit', 'block'].includes(g.level) ? g.level : 'pause',
      paused: g.paused === true, // vypnutý seznam (z okna v liště): nehlídá nic, stupeň zůstává uložený na později
      limitMin: Math.round(num(g.limitMin, 1, 10000, 30)), limitPeriod: LIMIT_PERIODS.includes(g.limitPeriod) ? g.limitPeriod : 'day',
      limitN: Math.round(num(g.limitN ?? g.limitDays, 1, 365, 7)), limitUnit: LIMIT_UNITS[g.limitUnit] ? g.limitUnit : 'day', limitOpens: Math.round(num(g.limitOpens, 0, 1000, 0)) };
  });
  const schedules = (Array.isArray(c.schedules) ? c.schedules : []).filter(isObj).map((x) => ({ ...x,
    id: okId(x.id) ? x.id : uid(), name: (typeof x.name === 'string' ? x.name.slice(0, 80) : '') || (globalThis.I18N?.[settings.lang]?.['d.schDefault'] ?? 'Schedule'), enabled: x.enabled !== false,
    start: cleanHM(x.start, '08:00'), end: cleanHM(x.end, '16:00'), deep: !!x.deep,
    days: [...new Set((Array.isArray(x.days) ? x.days : []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))],
    groupIds: (Array.isArray(x.groupIds) ? x.groupIds : []).filter((id) => typeof id === 'string') }));
  return { ...c, onboarded: c.onboarded === true, features, groups, schedules, settings };
}
function cleanSession(s) {
  if (!isObj(s)) return null;
  const start = num(s.start, 0, 1e15, NaN), end = num(s.end, 0, 1e15, NaN);
  // nejdelší soustředění je 24 h; delší nebo nesmyslné sezení by zamklo nastavení napořád
  if (!(end > start) || end - start > 1440 * 60000 + 60000) return null;
  return { ...s, start, end, deep: !!s.deep, groupIds: (Array.isArray(s.groupIds) ? s.groupIds : []).filter((id) => typeof id === 'string'), breaksLeft: Math.round(num(s.breaksLeft, 0, 20, 0)) };
}
function cleanStats(raw) {
  const s = isObj(raw) ? raw : {};
  const days = {};
  if (isObj(s.days)) for (const [k, d] of Object.entries(s.days)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isObj(d)) {
    const o = { ...d };
    for (const f of ['focus', 'distract', 'blocked', 'sessions', 'resisted', 'opened', 'rewarded', 'calm', 'calmPts', 'kept']) if (f in o) o[f] = num(o[f], 0, 1e7, 0);
    for (const f of ['usage', 'opens', 'ext', 'extN']) if (f in o && !isObj(o[f])) delete o[f];
    days[k] = o;
  }
  return { ...s, days, stars: num(s.stars, 0, 1e9, 0), damBase: num(s.damBase, 0, 1e9, 0), sessionsDone: num(s.sessionsDone, 0, 1e7, 0), longest: num(s.longest, 0, 1e5, 0),
    hours: isObj(s.hours) ? s.hours : {}, achTier: isObj(s.achTier) ? s.achTier : {} };
}
function cleanPasses(p) { const o = {}; if (isObj(p)) for (const [d, v] of Object.entries(p)) { const n = num(v, 0, 1e15, 0); if (n) o[d] = n; } return o; }
function saveConfig(config) { return api.storage.local.set({ config }); }
function saveStats(stats) { return api.storage.local.set({ stats }); }

function uid() { return Math.random().toString(36).slice(2, 10); }
function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function today(stats, key = dayKey()) {
  const d = stats.days[key] || (stats.days[key] = {});
  for (const k of ['focus', 'distract', 'blocked', 'sessions', 'resisted', 'opened', 'rewarded', 'calm', 'calmPts', 'kept']) d[k] ??= 0;
  d.usage ??= {};  // minuty podle seznamu
  d.opens ??= {};  // otevření podle seznamu
  d.ext ??= {};    // minuty navíc za minihru podle seznamu
  d.extN ??= {};   // kolikrát dnes prodlouženo
  return d;
}

/* ---------- domény ---------- */
function cleanDomain(input) {
  let d = String(input || '').trim().toLowerCase();
  if (!d || d.length > 300) return '';
  // adresa, „*.web.cz“, „web.cz.“, s háčky (převede se na punycode jako v prohlížeči)
  d = d.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').split(/[/?#\\]/)[0];
  d = d.slice(d.lastIndexOf('@') + 1).split(':')[0].replace(/^(\*\.)+/, '').replace(/\.+$/, '');
  if (/[^\x00-\x7f]/.test(d)) { try { d = new URL('http://' + d).hostname; } catch { return ''; } }
  d = d.replace(/^www\./, '');
  return /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)*\.(xn--[a-z0-9-]+|[a-z]{2,})$/.test(d) && !/\.\./.test(d) ? d : '';
}
// Host stránky tak, jak ho porovnáváme s weby v seznamech (bez www a bez tečky na konci, „youtube.com.“ = „youtube.com“).
function hostOf(url) {
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.replace(/\.+$/, '').replace(/^www\./, '') : ''; } catch { return ''; }
}
function hostMatches(host, domain) { host = String(host || ''); return !!domain && (host === domain || host.endsWith('.' + domain)); }

/* ---------- časové plány ---------- */
function parseHM(s) { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); }
function scheduleActive(sch, now = new Date()) {
  if (!sch.enabled) return false;
  const start = parseHM(sch.start), end = parseHM(sch.end), cur = now.getHours() * 60 + now.getMinutes();
  const day = now.getDay(), yesterday = (day + 6) % 7;
  if (start === end) return sch.days.includes(day);
  if (start < end) return sch.days.includes(day) && cur >= start && cur < end;
  return (sch.days.includes(day) && cur >= start) || (sch.days.includes(yesterday) && cur < end);
}

/** Co je teď „zesílené“ na blok (soustředění, plány). */
function computeFocus(state, now = Date.now()) {
  const { config, session } = state;
  const sources = [];
  if (session && now < session.end) sources.push({ kind: 'session', name: t('focus'), groupIds: session.groupIds, deep: session.deep, end: session.end });
  if (config.features.schedules) {
    for (const sch of config.schedules) if (scheduleActive(sch, new Date(now))) sources.push({ kind: 'schedule', name: sch.name, groupIds: sch.groupIds, deep: sch.deep });
  }
  const groupIds = new Set();
  let deep = false;
  for (const s of sources) { s.groupIds.forEach((g) => groupIds.add(g)); if (s.deep) deep = true; }
  const paused = !deep && state.breakUntil > now;
  return { active: sources.length > 0, paused, deep, sources, groupIds };
}

/* ---------- limity: na den, týden, měsíc, rok nebo vlastní počet dní ---------- */
var LIMIT_PERIODS = ['day', 'week', 'month', 'year', 'custom'];
// Vlastní období: posledních N hodin / dní / týdnů / měsíců (klouzavé okno, nejvýš rok).
var LIMIT_UNITS = { hour: 168, day: 365, week: 52, month: 12 };
function limitUnit(g) { return LIMIT_UNITS[g.limitUnit] ? g.limitUnit : 'day'; }
function limitN(g) { return Math.min(LIMIT_UNITS[limitUnit(g)], Math.max(1, Math.round(g.limitN ?? g.limitDays ?? 7))); }
function hourKey(d = new Date()) { return `${dayKey(d)}T${String(d.getHours()).padStart(2, '0')}`; }
// Začátek období: den = dnes, týden od pondělí, měsíc od 1., rok od 1. ledna, vlastní = posledních N jednotek.
function limitStart(g, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const p = g.limitPeriod || 'day';
  if (p === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  else if (p === 'month') d.setDate(1);
  else if (p === 'year') d.setMonth(0, 1);
  else if (p === 'custom') {
    const u = limitUnit(g), n = limitN(g);
    if (u === 'hour') return new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - (n - 1));
    if (u === 'day') d.setDate(d.getDate() - (n - 1));
    else if (u === 'week') d.setDate(d.getDate() - (7 * n - 1));
    else { d.setMonth(d.getMonth() - n); d.setDate(d.getDate() + 1); }
  }
  return d;
}
// Kdy se limit zase otevře (u vlastního období se jen posouvá okno, tak null).
function limitReset(g, now = new Date()) {
  const d = limitStart(g, now), p = g.limitPeriod || 'day';
  if (p === 'day') d.setDate(d.getDate() + 1);
  else if (p === 'week') d.setDate(d.getDate() + 7);
  else if (p === 'month') d.setMonth(d.getMonth() + 1);
  else if (p === 'year') d.setFullYear(d.getFullYear() + 1);
  else return null;
  return d;
}
function sumPeriod(stats, g, field) {
  let n = 0;
  if (g.limitPeriod === 'custom' && limitUnit(g) === 'hour') {
    // po hodinách: stats.hours[„den T hodina“] = { usage: {...}, ext: {...} }
    const d = limitStart(g), end = hourKey();
    for (let i = 0; i < 200; i++) {
      const k = hourKey(d);
      n += stats.hours?.[k]?.[field]?.[g.id] || 0;
      if (k === end) break;
      d.setHours(d.getHours() + 1);
    }
    return n;
  }
  const d = limitStart(g), end = dayKey();
  for (let i = 0; i < 400; i++) {
    const k = dayKey(d);
    n += stats.days[k]?.[field]?.[g.id] || 0;
    if (k === end) break;
    d.setDate(d.getDate() + 1);
  }
  return n;
}
// Zápis do hodinového koše (minuty i prodloužení); drží se jen posledních 8 dní.
function addHour(stats, field, gid, v) {
  stats.hours ??= {};
  const k = hourKey(), h = stats.hours[k] ??= {};
  (h[field] ??= {})[gid] = (h[field][gid] || 0) + v;
  const old = hourKey(new Date(Date.now() - 8 * 86400000));
  for (const x of Object.keys(stats.hours)) if (x < old) delete stats.hours[x];
}
// Kolik minut jde přidat po minihře: běžně nejvýš 15, se skrytou volbou „delší prodloužení“ až 240.
function extendMax(st) { return Math.max(0, Math.min(st.extendLong ? 240 : 15, Math.round(st.extendMaxMin ?? 15))); }
// Limit, který ještě není vyčerpaný, pouští na web volně, bez brány (jen s počtem otevření se brána ukáže, aby je spočítala).
function limitFree(g, eff) { return eff.level === 'limit' && !(g.limitOpens > 0); }
/* Bonus za dokončené soustředění roste s délkou: do 30 min je to pětina minut, s každým zdvojnásobením
   délky přibude čtvrtina klády na minutu (v hlubokém 0,35 a celé dvakrát). Půlhodinovka dá totéž co dřív,
   tříhodinovka celkem asi o polovinu víc a celý den v hlubokém asi dvaapůlkrát víc klád za minutu než krátké sezení. */
function focusBonus(minutes, deep) {
  const m = Math.max(0, Math.min(minutes, 1440));
  const rate = 0.2 + (m > 30 ? (deep ? 0.35 : 0.25) * Math.log2(m / 30) : 0);
  return Math.round(m * rate) * (deep ? 2 : 1);
}
function focusBoost(cfg) { return cfg?.settings?.boost === 4 ? 4 : 1; }
function limitUsed(state, g) { return sumPeriod(state.stats, g, 'usage'); }
function limitTotal(state, g) { return g.limitMin + sumPeriod(state.stats, g, 'ext'); }
function periodLabel(g) { return g.limitPeriod === 'custom' ? t('per.customN', limitN(g), limitUnit(g)) : t(`per.${g.limitPeriod || 'day'}`); }
function periodPickerHtml(key, g, dis = '') {
  const p = g.limitPeriod || 'day', u = limitUnit(g);
  return `<span class="seg sm" data-per="${key}">${LIMIT_PERIODS.map((x) => `<button data-p="${x}" class="${x === p ? 'on' : ''}" ${dis}>${t(`perN.${x}`)}</button>`).join('')}</span>
    ${p === 'custom' ? `<span class="row small gap8">${t('per.every')} <input type="number" min="1" max="${LIMIT_UNITS[u]}" value="${limitN(g)}" data-perd="${key}" ${dis}>
      <span class="seg sm" data-peru="${key}">${Object.keys(LIMIT_UNITS).map((x) => `<button data-u="${x}" class="${x === u ? 'on' : ''}" ${dis}>${t('unitN')[x]}</button>`).join('')}</span></span>` : ''}`;
}
// Obsluha výběru období (seznam podle klíče → objekt se skupinou).
function bindPeriodPicker(root, get, after) {
  root.querySelectorAll('[data-per] button').forEach((b) => b.onclick = () => { get(b.parentElement.dataset.per).limitPeriod = b.dataset.p; after(); });
  root.querySelectorAll('[data-peru] button').forEach((b) => b.onclick = () => {
    const g = get(b.parentElement.dataset.peru);
    g.limitUnit = b.dataset.u; g.limitN = limitN(g); after();
  });
  root.querySelectorAll('[data-perd]').forEach((i) => i.onchange = () => { const g = get(i.dataset.perd); g.limitN = Math.max(1, +i.value || 1); g.limitN = limitN(g); after(); });
}

/** Efektivní stupeň seznamu právě teď. */
// Stupeň seznamu se započtením vypnutí (vypnutý seznam = jako by byl „off“).
function activeLevel(g) { return g.paused ? 'off' : g.level; }
function groupLevel(state, g, focus) {
  if (g.paused) return { level: 'off', reason: 'paused' };
  if (focus.active && !focus.paused && focus.groupIds.has(g.id)) return { level: 'block', reason: 'focus' };
  if (g.level === 'limit') {
    const td = state.stats.days[dayKey()] || {};
    const opens = td.opens?.[g.id] || 0;
    if (limitUsed(state, g) >= limitTotal(state, g)) return { level: 'block', reason: 'limit' };
    if (g.limitOpens > 0 && opens >= g.limitOpens) return { level: 'block', reason: 'limit', opensCap: true };
  }
  return { level: g.level, reason: g.level === 'block' ? 'rule' : 'friction' };
}

/** Jak se má zachovat konkrétní web. null = volně. */
function siteStatus(state, host, now = Date.now()) {
  if (!host) return null;
  const focus = computeFocus(state, now);
  let best = null;
  for (const g of state.config.groups) {
    const domain = g.domains.find((d) => hostMatches(host, d));
    if (!domain) continue;
    const eff = groupLevel(state, g, focus);
    if (limitFree(g, eff)) continue;
    if (!best || LEVEL_RANK[eff.level] > LEVEL_RANK[best.level]) best = { ...eff, group: g, domain };
  }
  if (!best || best.level === 'off') return null;
  best.passUntil = state.passes[best.domain] || 0;
  best.passed = best.level !== 'block' && best.passUntil > now;
  best.focus = focus;
  return best;
}

/** Domény, které se teď mají přesměrovat na bránu Hrazu. */
function interceptDomains(state, now = Date.now()) {
  const focus = computeFocus(state, now);
  const out = new Set();
  for (const g of state.config.groups) {
    const eff = groupLevel(state, g, focus);
    if (eff.level === 'off' || limitFree(g, eff)) continue;
    for (const d of g.domains) {
      if (eff.level !== 'block' && (state.passes[d] || 0) > now) continue;
      out.add(d);
    }
  }
  return [...out];
}

/** Stupně, které uživatel používá (podle zvolených funkcí). */
function availableLevels(features, current) {
  return LEVELS_PROTECT.filter((l) => features[l.feature] || l.id === current);
}
function levelPickerHtml(key, current, features) {
  const lv = availableLevels(features, current);
  if (!lv.length) return `<p class="small faint">${t('onlyFocus')}</p>`;
  return `<div class="levels n${lv.length}" data-picker="${key}">${lv.map((l) =>
    `<div class="lvl b${l.rank} ${l.id === current ? 'on' : ''}" data-level="${l.id}" title="${escapeHtml(levelDesc(l.id))}">${meterHtml(l.rank)}<div class="nm">${levelName(l.id)}</div></div>`).join('')}</div>`;
}
function meterHtml(rank) {
  return `<div class="meter">${[1, 2, 3, 4].map((i) => `<i class="${i <= rank ? 'f' : ''}"></i>`).join('')}</div>`;
}
function defaultLevel(features) {
  return features.friction ? 'pause' : features.limits ? 'limit' : features.block ? 'block' : 'off';
}

function breathSeconds(state, group) {
  const st = state.config.settings;
  const opens = today(state.stats).opens[group.id] || 0;
  return Math.min(st.breathMax, st.breathBase + st.breathStep * opens);
}

/* ---------- odměny: klády, stavba hráze, sbírka dřev ---------- */
var LEVELS = [0, 60, 240, 600, 1200, 2400, 5000].map((at, i) => ({ at, get name() { return t('stages')[i]; } }));
function levelInfo(logs) {
  let i = 0;
  while (i + 1 < LEVELS.length && logs >= LEVELS[i + 1].at) i++;
  const next = LEVELS[i + 1];
  const progress = next ? (logs - LEVELS[i].at) / (next.at - LEVELS[i].at) : 1;
  // 0 až 1 přes všechny stupně; z toho se počítá velikost hráze
  return { index: i, name: LEVELS[i].name, next, progress, overall: (i + progress) / (LEVELS.length - 1) };
}
// Dřeva, která postupně získáš. Nejdřív běžná a levná (měkká dřeva, smrk), pak ušlechtilejší a vzácnější,
// na konci fantasy dřeva, schválně hodně drahá. Barva jádra, kůry, letokruhy, případně efekt.
var RARITY = { common: '#8aa3bd', uncommon: '#6fd6a0', rare: '#5aa8ff', epic: '#c77dff', legendary: '#ffd166', mythic: '#ff7ad9' };
var WOODS = [
  { id: 'willow', cost: 50, rar: 'common', core: '#e9c896', bark: '#6b5a44', rings: 5 },
  { id: 'aspen', cost: 150, rar: 'common', core: '#efd9b0', bark: '#7d7a6e', rings: 6 },
  { id: 'poplar', cost: 300, rar: 'common', core: '#e5cfa5', bark: '#5f5a50', rings: 7 },
  { id: 'spruce', cost: 500, rar: 'common', core: '#ead2a0', bark: '#5a3d2b', rings: 10 },
  { id: 'pine', cost: 800, rar: 'uncommon', core: '#e3b66f', bark: '#7a4a2e', rings: 9 },
  { id: 'birch', cost: 1150, rar: 'uncommon', core: '#f1dfbd', bark: '#e8e4da', rings: 8 },
  { id: 'hornbeam', cost: 1350, rar: 'uncommon', core: '#eadcbc', bark: '#8f8d84', rings: 9 },
  { id: 'alder', cost: 1600, rar: 'uncommon', core: '#e09a63', bark: '#4f3a2c', rings: 7 },
  { id: 'larch', cost: 2100, rar: 'uncommon', core: '#cf8a55', bark: '#5c3626', rings: 11 },
  { id: 'beech', cost: 2700, rar: 'rare', core: '#deb184', bark: '#8b8b86', rings: 12 },
  { id: 'ash', cost: 3400, rar: 'rare', core: '#e8d3ad', bark: '#6e6658', rings: 12 },
  { id: 'maple', cost: 4200, rar: 'rare', core: '#efd8b8', bark: '#7b6a58', rings: 13 },
  { id: 'cedar', cost: 4700, rar: 'rare', core: '#d08a5c', bark: '#5a3424', rings: 14 },
  { id: 'oak', cost: 5100, rar: 'rare', core: '#b9824f', bark: '#3e2c20', rings: 16 },
  { id: 'cherry', cost: 6200, rar: 'epic', core: '#c9764f', bark: '#4a2a26', rings: 12 },
  { id: 'walnut', cost: 7500, rar: 'epic', core: '#7a5236', bark: '#33241a', rings: 14 },
  { id: 'mahogany', cost: 9000, rar: 'epic', core: '#a4482c', bark: '#3d1f17', rings: 15 },
  { id: 'ebony', cost: 11000, rar: 'epic', core: '#2b2420', bark: '#14100e', rings: 18 },
  { id: 'obsidian', cost: 14000, rar: 'legendary', core: '#1a1424', bark: '#08060c', fx: 'glass' },
  { id: 'lava', cost: 18000, rar: 'legendary', core: '#ff6a1a', bark: '#2a1410', fx: 'lava' },
  { id: 'emerald', cost: 23000, rar: 'legendary', core: '#2fd67a', bark: '#0d6b3c', fx: 'gem' },
  { id: 'diamond', cost: 30000, rar: 'mythic', core: '#bff6ff', bark: '#5fb8d0', fx: 'gem' },
  { id: 'void', cost: 40000, rar: 'mythic', secret: true, core: '#05030a', bark: '#2b0b4a', fx: 'void' },
  { id: 'galaxy', cost: 55000, rar: 'mythic', secret: true, core: '#2a1450', bark: '#120a2a', fx: 'stars' },
];
// Dekorace hráze: prostředí, vlajka a světlo (vždy jedno), zvířata, rostliny a obloha (kolik chceš).
// Prostředí přebarví oblohu, vodu a krajinu; bez něj je noc.
// Odemykají se kládami jako dřeva; nic není skryté. Kreslí je pixel.js.
var DECO_SLOTS = { scene: 'one', flag: 'one', light: 'one', critter: 'many', plant: 'many', sky: 'many' };
var DECOS = [
  { id: 'reeds', slot: 'plant', cost: 150, rar: 'common' },
  { id: 'duck', slot: 'critter', cost: 300, rar: 'common' },
  { id: 'clouds', slot: 'sky', cost: 450, rar: 'common' },
  { id: 'flag-blue', slot: 'flag', cost: 600, rar: 'common' },
  { id: 'lilies', slot: 'plant', cost: 700, rar: 'common' },
  { id: 'frog', slot: 'critter', cost: 900, rar: 'common' },
  { id: 'shooting', slot: 'sky', cost: 1000, rar: 'uncommon' },
  { id: 'flag-sun', slot: 'flag', cost: 900, rar: 'common' },
  { id: 'lamp-warm', slot: 'light', cost: 1200, rar: 'common' },
  { id: 'flag-red', slot: 'flag', cost: 1500, rar: 'uncommon' },
  { id: 'scene-dawn', slot: 'scene', cost: 1800, rar: 'uncommon' },
  { id: 'dragonfly', slot: 'critter', cost: 1900, rar: 'uncommon' },
  { id: 'flag-wave', slot: 'flag', cost: 2200, rar: 'uncommon' },
  { id: 'mushrooms', slot: 'plant', cost: 2000, rar: 'uncommon' },
  { id: 'fish', slot: 'critter', cost: 2300, rar: 'uncommon' },
  { id: 'owl', slot: 'critter', cost: 2500, rar: 'uncommon' },
  { id: 'flag-leaf', slot: 'flag', cost: 3000, rar: 'uncommon' },
  { id: 'fireflies', slot: 'sky', cost: 3500, rar: 'uncommon' },
  { id: 'lamp-blue', slot: 'light', cost: 4000, rar: 'uncommon' },
  { id: 'flowers', slot: 'plant', cost: 4500, rar: 'rare' },
  { id: 'turtle', slot: 'critter', cost: 4800, rar: 'rare' },
  { id: 'heron', slot: 'critter', cost: 5500, rar: 'rare' },
  { id: 'flag-check', slot: 'flag', cost: 6000, rar: 'rare' },
  { id: 'scene-winter', slot: 'scene', cost: 6500, rar: 'rare' },
  { id: 'kingfisher', slot: 'critter', cost: 7200, rar: 'rare' },
  { id: 'torch', slot: 'light', cost: 8000, rar: 'rare' },
  { id: 'flag-moon', slot: 'flag', cost: 7800, rar: 'rare' },
  { id: 'otter', slot: 'critter', cost: 9000, rar: 'rare' },
  { id: 'flag-pirate', slot: 'flag', cost: 10000, rar: 'epic' },
  { id: 'scene-sunset', slot: 'scene', cost: 11500, rar: 'epic' },
  { id: 'glowshrooms', slot: 'plant', cost: 12000, rar: 'epic' },
  { id: 'beaver', slot: 'critter', cost: 12500, rar: 'epic' },
  { id: 'fox', slot: 'critter', cost: 13000, rar: 'epic' },
  { id: 'string', slot: 'light', cost: 14000, rar: 'epic' },
  { id: 'bigmoon', slot: 'sky', cost: 15000, rar: 'epic' },
  { id: 'flag-rainbow', slot: 'flag', cost: 16000, rar: 'epic' },
  { id: 'scene-lagoon', slot: 'scene', cost: 17500, rar: 'epic' },
  { id: 'flag-fire', slot: 'flag', cost: 19000, rar: 'legendary' },
  { id: 'jar', slot: 'light', cost: 20000, rar: 'legendary' },
  { id: 'lanterns', slot: 'sky', cost: 22000, rar: 'legendary' },
  { id: 'flag-star', slot: 'flag', cost: 25000, rar: 'legendary' },
  { id: 'swan', slot: 'critter', cost: 28000, rar: 'legendary' },
  { id: 'scene-blood', slot: 'scene', cost: 32000, rar: 'legendary' },
  { id: 'orb', slot: 'light', cost: 35000, rar: 'mythic' },
  { id: 'crystals', slot: 'plant', cost: 40000, rar: 'mythic' },
  { id: 'flag-galaxy', slot: 'flag', cost: 45000, rar: 'mythic' },
  { id: 'comet', slot: 'sky', cost: 50000, rar: 'mythic' },
  { id: 'scene-aurora', slot: 'scene', cost: 60000, rar: 'mythic' },
];
// Co se má na hrázi ukázat. Nevybráno = to nejlepší odemčené (jedno) nebo všechno odemčené (víc).
function chosenDecos(cfg, logs) {
  const pick = cfg?.settings?.deco || {}, out = {};
  for (const [slot, kind] of Object.entries(DECO_SLOTS)) {
    const got = DECOS.filter((d) => d.slot === slot && logs >= d.cost), p = pick[slot];
    // prostředí se samo nepřepíná: bez volby je noc (nová prostředí se jen označí jako nová)
    if (kind === 'one') out[slot] = p === 'none' ? null : got.find((d) => d.id === p)?.id ?? (slot === 'scene' ? null : got[got.length - 1]?.id ?? null);
    else out[slot] = Array.isArray(p) ? got.filter((d) => p.includes(d.id)).map((d) => d.id) : got.map((d) => d.id);
  }
  return out;
}
// Ze kterých odemčených dřev se staví (null = ze všech).
function buildWoods(cfg, logs) {
  const got = WOODS.filter((w) => logs >= w.cost), pick = cfg?.settings?.buildWoods;
  return pick ? got.filter((w) => pick.includes(w.id)) : got;
}

function streak(stats, goal) {
  let n = 0;
  const d = new Date();
  if ((stats.days[dayKey(d)]?.focus || 0) < goal) d.setDate(d.getDate() - 1);
  while ((stats.days[dayKey(d)]?.focus || 0) >= goal) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// Úspěchy po čtyřech stupních (bronz, stříbro, zlato, diamant); hodnota se počítá ze statistik.
// Diamant je schválně těžký. Nic není skryté.
var ACH_REWARD = [10, 30, 80, 200]; // klády za bronz, stříbro, zlato, diamant
var ACHIEVEMENTS = [
  { id: 'sessions', tiers: [1, 10, 50, 250], val: (s) => s.sessionsDone || 0 },
  { id: 'focus', tiers: [1, 10, 100, 500], val: (s) => Math.floor(sumDays(s, 'focus') / 60) },
  { id: 'resist', tiers: [5, 50, 250, 1000], val: (s) => sumDays(s, 'resisted') },
  { id: 'quiet', tiers: [1, 20, 100, 400], val: (s) => Math.floor(sumDays(s, 'calm') / 60) },
  { id: 'long', tiers: [30, 60, 120, 240], val: (s) => Math.round(s.longest || 0) },
  { id: 'streak', tiers: [3, 7, 30, 100], val: (s, goal) => streak(s, goal) },
  { id: 'calm', tiers: [1, 7, 30, 100], val: (s) => Object.values(s.days).filter((d) => (d.focus || 0) + (d.calm || 0) >= 60 && (d.distract || 0) < 15).length },
  { id: 'woods', tiers: [1, 6, 12, 22], val: (s) => WOODS.filter((w) => s.stars >= w.cost).length },
  { id: 'deco', tiers: [1, 8, 20, 40], val: (s) => DECOS.filter((d) => s.stars >= d.cost).length },
];
function sumDays(s, k) { return Object.values(s.days).reduce((a, d) => a + (d[k] || 0), 0); }
function achievementState(a, stats, goal) {
  const v = a.val(stats, goal), tier = a.tiers.filter((x) => v >= x).length;
  const n = a.tiers.length, from = tier ? a.tiers[tier - 1] : 0, to = a.tiers[Math.min(tier, n - 1)];
  return { v, tier, to, done: tier === n, prog: tier === n ? 1 : Math.min(1, (v - from) / (to - from)) };
}
// Nově dosažené stupně: připíše odměnu v kládách. Vrací počet přidaných klád.
function awardAchievements(state) {
  const s = state.stats, goal = state.config.settings.dailyGoal;
  s.achTier ??= {};
  let add = 0;
  for (const a of ACHIEVEMENTS) {
    const tier = achievementState(a, s, goal).tier, prev = s.achTier[a.id] || 0;
    if (tier > prev) { for (let i = prev; i < tier; i++) add += ACH_REWARD[i]; s.achTier[a.id] = tier; }
  }
  if (add && state.config.features.rewards) s.stars += add;
  return add;
}

// Klády, ze kterých je hráz vidět. Po „Postavit znovu“ se hráz staví od první klády, klády samotné zůstávají.
function damLogsShown(stats) { return Math.max(0, (stats.stars || 0) - (stats.damBase || 0)); }
function fmtLogs(n) { return t('logs', n); }
function woodName(w) { return t('woods')[w.id]; }
// Nejvzácnější dřeva (secret) jsou neznámá, dokud je uživatel neodemkne: jen cena a „???“.
function woodLabel(w, logs) { return w.secret && logs < w.cost ? t('d.secretWood') : woodName(w); }

function fmtMin(min) {
  min = Math.round(min);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
// Nejdelší soustředění v popupu: běžně 2 h, v nastavení 3 h, pokročile cokoli do 24 h.
function focusMax(st) { return st.focusRange === 'any' ? 1440 : st.focusRange === 'long' ? 180 : 120; }
function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
