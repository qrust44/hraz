/* Hraz – pozadí: přesměrování na bránu, propustky, limity, soustředění a klády. */
if (typeof importScripts === 'function' && typeof loadAll === 'undefined') importScripts('i18n.js', 'shared.js');

const RULE_ID = 1;
let lastKey = null;
let queue = Promise.resolve();
let lock = Promise.resolve();
// Zápisy statistik a propustek jdou jeden po druhém (minutový tik vs. kliknutí na bráně).
function serial(fn) { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p; }

// Pravidla se přepočítávají postupně, aby se dvě změny nepřetahovaly.
function applyRules() { queue = queue.then(doApplyRules, doApplyRules); return queue; }

async function doApplyRules() {
  const state = await loadAll();
  const domains = interceptDomains(state);
  const gate = api.runtime.getURL('gate.html');
  const rules = domains.length ? [{
    id: RULE_ID, priority: 1,
    action: { type: 'redirect', redirect: { regexSubstitution: gate + '#\\1' } },
    condition: { regexFilter: '^(https?://.*)$', requestDomains: domains, resourceTypes: ['main_frame'] },
  }] : [];
  const key = JSON.stringify(rules);
  if (key !== lastKey) {
    const existing = await api.declarativeNetRequest.getDynamicRules();
    await api.declarativeNetRequest.updateDynamicRules({ removeRuleIds: existing.map((r) => r.id), addRules: rules });
    const firstRun = lastKey === null;
    lastKey = key;
    if (!firstRun || domains.length) await sweepOpenTabs(state, gate);
  }
  await updateBadge(state);
  await schedulePassAlarm(state);
}

// Karty, které jsou na webu, kam se teď nesmí (vypršela propustka, limit, začalo soustředění…):
// přes stránku se položí brána (překryv), ať se stránka nenačítá znovu a video po prodloužení pokračuje.
// Když to nejde (stránka překryv nepustí, ukázka na webu), karta se přesměruje na bránu jako dřív.
async function sweepOpenTabs(state, gate) {
  const tabs = await api.tabs.query({});
  const now = Date.now();
  await Promise.all(tabs.map(async (t) => {
    const st = siteStatus(state, hostOf(t.url || ''), now);
    if (!st || st.passed) return;
    if (await overlayTab(t)) return;
    try { await api.tabs.update(t.id, { url: gate + '#!' + t.url }); } catch { /* karta mezitím zmizela */ }
  }));
}

/* ---------- překryv stránky (overlay.js) ---------- */
const OV_WAIT = 3000;
const ovReady = new Map(); // karta → funkce, která ohlásí, že se brána v překryvu načetla
async function ovTabs() { return (await api.storage.local.get('ovTabs')).ovTabs || {}; }
async function setOvTab(id, host) {
  const o = await ovTabs();
  if (host) o[id] = host; else delete o[id];
  await api.storage.local.set({ ovTabs: o });
}
async function overlayTab(t) {
  if (!api.scripting?.executeScript || t.discarded || !/^https?:/i.test(t.url || '')) return false;
  if ((await ovTabs())[t.id] === hostOf(t.url)) return true; // už je překrytá
  const ready = new Promise((res) => { ovReady.set(t.id, res); setTimeout(() => res(false), OV_WAIT); });
  try { await api.scripting.executeScript({ target: { tabId: t.id }, files: ['overlay.js'] }); } catch { ovReady.delete(t.id); return false; }
  const ok = await ready;
  ovReady.delete(t.id);
  if (ok) { await setOvTab(t.id, hostOf(t.url)); return true; }
  // brána se v překryvu nenačetla (třeba ji stránka zakázala): překryv pryč, karta půjde na bránu
  try { await api.tabs.sendMessage(t.id, { type: 'hraz-overlay-off' }); } catch { /* nic */ }
  return false;
}
api.tabs.onRemoved?.addListener((id) => { setOvTab(id, null); });
// karta odešla jinam (jiný web, znovu načtená stránka jde přes bránu): překryv už v ní není
api.tabs.onUpdated?.addListener(async (id, info) => {
  if (!info.url && info.status !== 'loading') return;
  const o = await ovTabs();
  if (o[id] && (info.status === 'loading' || o[id] !== hostOf(info.url))) await setOvTab(id, null);
});

async function updateBadge(state) {
  const action = api.action || api.browserAction;
  const focus = computeFocus(state);
  let text = '';
  if (focus.active && focus.paused) text = '||';
  else if (state.session && Date.now() < state.session.end) text = String(Math.ceil((state.session.end - Date.now()) / 60000));
  else if (focus.active) text = '•';
  await action.setBadgeText({ text });
  await action.setBadgeBackgroundColor({ color: focus.paused ? '#3d5470' : '#1f6fd1' });
}

async function schedulePassAlarm(state) {
  const now = Date.now();
  const next = Object.values(state.passes).filter((t) => t > now).sort((a, b) => a - b)[0];
  if (next) api.alarms.create('pass-expiry', { when: next + 500 });
  else api.alarms.clear('pass-expiry');
}

/* ---------- každou minutu: čas soustředění a čas na rozptylujících webech ---------- */
async function tick() {
  const state = await loadAll();
  const now = Date.now();
  keptDays(state, (await api.storage.local.get('weak')).weak || {});
  const t = today(state.stats);
  const focus = computeFocus(state, now);
  // limit vyčerpaný dnes: ten den se za udržený limit nic nedává
  for (const g of state.config.groups) if (g.level === 'limit' && limitUsed(state, g) >= limitTotal(state, g)) (t.limitHit ??= {})[g.id] = 1;

  if (focus.active && !focus.paused) {
    t.focus += 1;
    if (state.config.features.rewards) state.stats.stars += (focus.deep ? 2 : 1) * focusBoost(state.config);
  }

  // Kde uživatel právě je (aktivní karta, okno v popředí, není nečinný)?
  let here = '';
  try {
    const idle = api.idle ? await api.idle.queryState(60) : 'active';
    const win = await api.windows.getLastFocused({ populate: true });
    if (idle === 'active' && win?.focused) {
      const tab = win.tabs.find((x) => x.active);
      // karta s překryvem: na webu nejsi, díváš se na bránu
      const host = (await ovTabs())[tab?.id] ? '' : hostOf(tab?.url || '');
      here = host;
      const counted = new Set();
      for (const g of state.config.groups) {
        if (host && g.domains.some((d) => hostMatches(host, d))) { t.usage[g.id] = (t.usage[g.id] || 0) + 1; addHour(state.stats, 'usage', g.id, 1); counted.add(g.id); }
      }
      if (counted.size) t.distract += 1;
      // Klidný čas: odměna pro všechny stupně ochrany, nejen pro soustředění. Počítá se jen aktivní čas
      // v prohlížeči mimo rozptylující weby, mimo soustředění (to má vlastní odměnu) a jen když Hraz něco hlídá.
      // Čím přísnější stupeň, tím víc klád za minutu.
      const lv = state.config.groups.filter((g) => activeLevel(g) !== 'off' && g.domains.length).map((g) => g.level)
        .sort((a, b) => LEVEL_RANK[b] - LEVEL_RANK[a])[0];
      if (!counted.size && lv && !(focus.active && !focus.paused) && t.calm < APP.CALM_DAILY_CAP) {
        t.calm += 1;
        const before = Math.floor(t.calmPts);
        t.calmPts = Math.round((t.calmPts + APP.CALM_RATE[lv]) * 100) / 100;
        if (state.config.features.rewards) state.stats.stars += Math.floor(t.calmPts) - before;
      }
    }
  } catch { /* okno nemusí existovat */ }

  // Propustka běží jen, když máš web opravdu před sebou. Odskočíš do jiné karty, okna nebo programu,
  // nebo jsi od počítače pryč: čas propustky stojí, ať se web po návratu hned nezavře a nedýchá se znovu.
  // Nejvýš ale PASS_AWAY_MAX minut, pak propustka normálně doběhne.
  const away = (await api.storage.local.get('passAway')).passAway || {};
  for (const [d, until] of Object.entries(state.passes)) {
    if (until <= now) continue;
    if (here && hostMatches(here, d)) continue;
    if ((away[d] || 0) >= APP.PASS_AWAY_MAX) continue;
    state.passes[d] = until + 60000;
    away[d] = (away[d] || 0) + 1;
  }
  // propustky, které už vypršely, smazat
  const passes = Object.fromEntries(Object.entries(state.passes).filter(([, until]) => until > now));
  const passAway = Object.fromEntries(Object.entries(away).filter(([d]) => d in passes));

  if (state.session && now >= state.session.end) await finishSession(state);
  awardAchievements(state);
  await api.storage.local.set({ stats: state.stats, passes, passAway });
  await applyRules();
}

/* Celý den udržený blok nebo limit. Při prvním ticku nového dne se vyhodnotí den předchozí:
   seznam musel mít ten stupeň už na začátku dne, nesměl se během dne zmírnit a limit se nesměl vyčerpat. */
function keptDays(state, weak) {
  const s = state.stats, key = dayKey();
  if (s.keptEval === key) return;
  const prev = s.keptEval && s.days[s.keptEval];
  if (prev && state.config.features.rewards && (prev.focus || 0) + (prev.calm || 0) >= 30) {
    const ok = Object.entries(prev.keepStart || {}).filter(([id, lvl]) => !weak[s.keptEval]?.[id] && !(lvl === 'limit' && prev.limitHit?.[id])
      && state.config.groups.some((g) => g.id === id));
    ok.sort((a, b) => APP.KEPT_DAY[b[1]] - APP.KEPT_DAY[a[1]]);
    let add = 0;
    for (const [, lvl] of ok.slice(0, APP.KEPT_MAX_GROUPS)) add += APP.KEPT_DAY[lvl];
    prev.kept = add; s.stars += add;
  }
  const t = today(s, key);
  t.keepStart = Object.fromEntries(state.config.groups.filter((g) => !g.paused && (g.level === 'block' || g.level === 'limit') && g.domains.length).map((g) => [g.id, g.level]));
  s.keptEval = key;
}

async function finishSession(state) {
  const s = state.session;
  const minutes = Math.round((s.end - s.start) / 60000);
  const bonus = state.config.features.rewards ? focusBonus(minutes, s.deep) * focusBoost(state.config) : 0;
  state.stats.stars += bonus;
  state.stats.sessionsDone += 1;
  state.stats.longest = Math.max(state.stats.longest || 0, minutes);
  today(state.stats).sessions += 1;
  state.session = null;
  await api.storage.local.set({ stats: state.stats, session: null, breakUntil: 0 });
  if (state.config.settings.notify) try {
    await api.notifications.create('hraz-done-' + Date.now(), {
      type: 'basic', iconUrl: api.runtime.getURL('icons/icon128.png'),
      title: t('n.title'), message: t('n.body', fmtMin(minutes), bonus),
    });
  } catch { /* notifikace nejsou povinné */ }
}

async function scheduleSessionAlarms() {
  const { session, breakUntil } = await loadAll();
  await api.alarms.clear('session-end');
  await api.alarms.clear('break-end');
  if (session && session.end > Date.now()) api.alarms.create('session-end', { when: session.end });
  if (breakUntil > Date.now()) api.alarms.create('break-end', { when: breakUntil });
}

function ensureTick() {
  api.alarms.get('tick').then((a) => { if (!a) api.alarms.create('tick', { periodInMinutes: 1 }); });
}

api.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'tick') return serial(tick);
  if (alarm.name === 'session-end') {
    const state = await loadAll();
    if (state.session && Date.now() >= state.session.end - 1000) await finishSession(state);
  }
  return applyRules();
});

api.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local') return;
  if (changes.config?.oldValue && changes.config.newValue) await markWeakened(changes.config.oldValue, changes.config.newValue);
  if (changes.session || changes.breakUntil) await scheduleSessionAlarms();
  if (changes.session || changes.breakUntil || changes.config || changes.passes) await applyRules();
});

/* Seznam, který se dnes zmírnil (nižší stupeň, ubraný web, vyšší limit nebo smazání), dnes nedostane odměnu za udržený den. */
async function markWeakened(oldC, newC) {
  const weak = [];
  for (const o of oldC.groups || []) {
    if (o.paused || (o.level !== 'block' && o.level !== 'limit')) continue;
    const n = (newC.groups || []).find((g) => g.id === o.id);
    if (!n || n.paused || LEVEL_RANK[n.level] < LEVEL_RANK[o.level] || o.domains.some((d) => !n.domains.includes(d))
      || (o.level === 'limit' && n.level === 'limit' && (n.limitMin > o.limitMin || n.limitPeriod !== o.limitPeriod || limitN(n) !== limitN(o) || limitUnit(n) !== limitUnit(o)))) weak.push(o.id);
  }
  if (!weak.length) return;
  // vlastní klíč, aby se nepřepisoval se statistikami, které zrovna ukládá tick
  const key = dayKey(), { weak: w = {} } = await api.storage.local.get('weak');
  const keep = { [key]: { ...(w[key] || {}) } };
  for (const k of Object.keys(w)) if (k !== key && Object.keys(keep).length < 3) keep[k] = w[k];
  for (const id of weak) keep[key][id] = 1;
  await api.storage.local.set({ weak: keep });
}

/* ---------- zprávy z brány ---------- */
async function handle(msg) {
  const state = await loadAll();
  const t = today(state.stats);
  switch (msg.type) {
    case 'gate-view':
      t.blocked += 1;
      await saveStats(state.stats);
      return { ok: true };
    case 'gate-close': {
      t.resisted += 1;
      let stars = 0;
      if (state.config.features.rewards && t.rewarded < APP.RESIST_DAILY_CAP) { stars = APP.RESIST_STARS; t.rewarded += 1; state.stats.stars += stars; }
      await saveStats(state.stats);
      return { ok: true, stars };
    }
    case 'gate-continue': {
      const st = siteStatus(state, msg.host);
      if (!st || st.level === 'block') return { ok: false };
      t.opened += 1;
      t.opens[st.group.id] = (t.opens[st.group.id] || 0) + 1;
      if (msg.intent) {
        t.intents ??= {}; t.intents[msg.intent] = (t.intents[msg.intent] || 0) + 1;
        t.intentsG ??= {}; const ig = t.intentsG[st.group.id] ??= {}; ig[msg.intent] = (ig[msg.intent] || 0) + 1;
      }
      state.passes[st.domain] = Date.now() + Math.min(15, Math.max(1, Math.round(+msg.minutes) || 1)) * 60000;
      // nová propustka = nové počítání času mimo web
      const pa = (await api.storage.local.get('passAway')).passAway || {};
      delete pa[st.domain];
      await api.storage.local.set({ stats: state.stats, passes: state.passes, passAway: pa });
      await applyRules();
      return { ok: true };
    }
    case 'dam-reset': {
      state.stats.damBase = state.stats.stars;
      await saveStats(state.stats);
      return { ok: true };
    }
    case 'progress-reset': {
      // klády, medaile, dřeva, dekorace a statistiky soustředění od nuly; seznamy, nastavení a dnešní čas na webech zůstávají
      const s = state.stats;
      for (const d of Object.values(s.days)) for (const k of ['focus', 'sessions', 'resisted', 'rewarded', 'calm', 'calmPts', 'kept', 'blocked', 'opened', 'intents', 'intentsG']) delete d[k];
      Object.assign(s, { stars: 0, damBase: 0, sessionsDone: 0, longest: 0, achTier: {} });
      today(s);
      await saveStats(s);
      return { ok: true };
    }
    case 'limit-extend': {
      const g = state.config.groups.find((x) => x.id === msg.groupId);
      const st = state.config.settings;
      const m = Math.round(+msg.minutes);
      if (!g || g.level !== 'limit' || !(m >= 1 && m <= extendMax(st))) return { ok: false };
      t.extN[g.id] = (t.extN[g.id] || 0) + 1;
      t.ext[g.id] = (t.ext[g.id] || 0) + m;
      addHour(state.stats, 'ext', g.id, m);
      await saveStats(state.stats);
      await applyRules();
      return { ok: true };
    }
    case 'overlay-off': {
      // brána v překryvu pustila dál: překryv pryč, jen pokud web teď opravdu smí být otevřený
      const id = msg.tabId, tab = id != null ? await api.tabs.get(id).catch(() => null) : null;
      const s = tab && siteStatus(state, hostOf(tab.url || ''));
      if (!tab || (s && !s.passed)) return { ok: false };
      await setOvTab(id, null);
      await api.tabs.sendMessage(id, { type: 'hraz-overlay-off' }).catch(() => {});
      return { ok: true };
    }
    case 'overlay-close': {
      // „zpátky k práci“ v překryvu: karta se zavře (nebo vyprázdní, je-li v okně sama)
      const id = msg.tabId, tab = id != null ? await api.tabs.get(id).catch(() => null) : null;
      if (!tab) return { ok: false };
      await setOvTab(id, null);
      const others = await api.tabs.query({ windowId: tab.windowId });
      if (others.length > 1) await api.tabs.remove(id).catch(() => {});
      else await api.tabs.update(id, { url: 'about:blank' }).catch(() => {});
      return { ok: true };
    }
    case 'pass-end': {
      for (const g of state.config.groups) for (const d of g.domains) if (hostMatches(msg.host, d)) delete state.passes[d];
      await api.storage.local.set({ passes: state.passes });
      await applyRules();
      return { ok: true };
    }
  }
  return { ok: false };
}
api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg?.type) return false;
  // ohlášení překryvu jde mimo frontu: na něj čeká přepočet pravidel, který může frontu zrovna držet
  if (msg.type === 'overlay-ready') { ovReady.get(sender.tab?.id)?.(true); sendResponse({ ok: true }); return false; }
  if (msg.type === 'overlay-off' || msg.type === 'overlay-close') msg.tabId = sender.tab?.id;
  serial(() => handle(msg)).then(sendResponse, (e) => sendResponse({ ok: false, error: String(e) }));
  return true;
});

api.runtime.onInstalled.addListener(async (details) => {
  ensureTick();
  await applyRules();
  if (details.reason === 'install') api.tabs.create({ url: api.runtime.getURL('welcome.html') });
});
api.runtime.onStartup.addListener(() => { ensureTick(); applyRules(); });
ensureTick();
applyRules();
