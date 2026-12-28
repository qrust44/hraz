/* Hraz – webová ukázka: náhrada rozhraní rozšíření (chrome.*) pro běžnou webovou stránku.
   Data jsou v localStorage, „pozadí“ běží v hlavní stránce ukázky (index.html). */
(() => {
  const P = 'hraz-demo:';
  // Nejvyšší okno z hraz.hrot.org. Ukázka může být vložená i na jiné stránce (hrot.org/web-development.html),
  // a tam je window.top cizí web, na který se sahat nesmí.
  const ROOT = (() => { let w = window; try { while (w.parent !== w && w.parent.location.origin === location.origin) w = w.parent; } catch (e) {} return w; })();
  const isTop = window === ROOT;
  const APPDIR = isTop ? new URL('app/', location.href).href : new URL('.', location.href).href;
  const hub = () => ROOT.__hrazHub;
  const listeners = [];
  const read = (k) => { const v = localStorage.getItem(P + k); return v == null ? undefined : JSON.parse(v); };
  // První návštěva ukázky: čeština podle jazyka prohlížeče (stejně jako všude jinde), jinak angličtina.
  try { if (isTop && localStorage.getItem(P + 'config') == null) localStorage.setItem(P + 'config', JSON.stringify({ settings: { lang: /^(cs|sk)\b/i.test(navigator.language || '') ? 'cs' : 'en' } })); } catch (e) {}
  const fire = (changes) => setTimeout(() => listeners.forEach((fn) => { try { fn(changes, 'local'); } catch (e) { console.error(e); } }), 0);
  // změny z ostatních rámů (popup, brána, přehled)
  addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith(P)) fire({ [e.key.slice(P.length)]: { newValue: e.newValue == null ? undefined : JSON.parse(e.newValue) } });
  });
  const keysOf = (keys) => keys == null ? Object.keys(localStorage).filter((k) => k.startsWith(P)).map((k) => k.slice(P.length))
    : typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
  const storage = {
    local: {
      async get(keys) { const o = {}; for (const k of keysOf(keys)) { const v = read(k); if (v !== undefined) o[k] = v; } return o; },
      async set(obj) {
        const ch = {};
        for (const [k, v] of Object.entries(obj)) {
          if (v === undefined) localStorage.removeItem(P + k); else localStorage.setItem(P + k, JSON.stringify(v));
          ch[k] = { newValue: v };
        }
        fire(ch);
      },
      async remove(keys) { const ch = {}; for (const k of keysOf(keys)) { localStorage.removeItem(P + k); ch[k] = {}; } fire(ch); },
    },
    onChanged: { addListener: (fn) => listeners.push(fn) },
  };
  const ev = (name) => ({ addListener: (fn) => hub()[name].push(fn) });
  globalThis.browser = {
    storage,
    runtime: {
      getURL: (p) => APPDIR + p,
      getManifest: () => ({ version: globalThis.HRAZ_VERSION || '' }),
      sendMessage: (msg) => hub().message(msg),
      onMessage: ev('msgListeners'),
      onInstalled: ev('installed'),
      onStartup: { addListener() {} },
      openOptionsPage: async () => hub().open(APPDIR + 'dashboard.html'),
    },
    tabs: {
      query: async () => [hub().tab()],
      getCurrent: async () => hub().tab(),
      update: async (id, o) => hub().open(o.url),
      create: async (o) => hub().open(o.url),
      remove: async () => hub().close(),
    },
    windows: { getLastFocused: async () => ({ focused: true, tabs: [hub().tab()] }) },
    idle: { queryState: async () => (document.hidden ? 'idle' : 'active') },
    alarms: {
      create: (name, o) => hub().alarmCreate(name, o),
      get: async (name) => hub().alarms[name],
      clear: async (name) => hub().alarmClear(name),
      onAlarm: ev('alarmListeners'),
    },
    declarativeNetRequest: {
      getDynamicRules: async () => hub().rules,
      updateDynamicRules: async (o) => { hub().rules = o.addRules || []; },
    },
    action: { setBadgeText: async (o) => hub().badge(o.text), setBadgeBackgroundColor: async () => {} },
    notifications: { create: async (id, o) => hub().toast(o.title, o.message) },
    permissions: { contains: async () => true, request: async () => true },
    i18n: { getUILanguage: () => navigator.language },
  };
  if (!isTop) {
    globalThis.hrazDemo = { open: (u) => hub().open(u), close: () => hub().close() };
    window.close = () => hub().closePopup(); // popup
  }
})();
