// Překryv stránky (1.0.9): když vyprší čas na otevřené stránce, brána se položí přes ni (stránka se nenačítá znovu)
// a po pokračování zmizí. Limit pouští volně, po vyčerpání překryje, po prodloužení pustí. Dýchání má celé vlny.
const { chromium } = require('playwright');
const ext = require('path').resolve(__dirname, '../dist/chrome');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const http = require('http');
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html', ...(q.url.includes('csp') ? { 'content-security-policy': "frame-src 'none'; default-src 'self' 'unsafe-inline'" } : {}) }); r.end('<!doctype html><body style="height:3000px"><h1>Test</h1><script>window.mark = Math.random();</script>'); }).listen(8781);
const URL = 'http://hraztest.com:8781';
const errs = [];
const check = (ok, what) => { if (!ok) errs.push(what); console.log(ok ? 'ok  ' : 'BAD ', what); };
(async () => {
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--host-resolver-rules=MAP hraztest.com 127.0.0.1', '--no-proxy-server'], viewport: { width: 1000, height: 700 } });
  ctx.on('page', (p) => p.on('pageerror', (e) => errs.push(e.message)));
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  await sleep(1500);
  const setGroups = (groups, extra = {}) => sw.evaluate(async ([groups, extra]) => { const st = await loadAll(); st.config.onboarded = true; Object.assign(st.config.features, { friction: true, limits: true }); st.config.groups = groups; await chrome.storage.local.set({ config: cleanConfig(st.config), passes: {}, ...extra }); }, [groups, extra]);
  await setGroups([{ id: 'g1', name: 'Loc', level: 'pause', domains: ['hraztest.com'] }]);
  await sleep(800);
  for (const p of ctx.pages()) if (p.url().includes('welcome')) await p.close();
  const iframes = (p) => p.evaluate(() => document.querySelectorAll('iframe').length);
  const p = await ctx.newPage();
  await p.goto(URL + '/a').catch(() => {});
  check(p.url().includes('gate.html'), 'pause: gate before the site');
  await p.waitForSelector('#go', { timeout: 15000 });
  await p.evaluate(() => { const r = document.getElementById('mins'); r.value = 1; r.oninput(); document.getElementById('go').click(); });
  await sleep(1500);
  const mark = await p.evaluate(() => window.mark);
  check(p.url().startsWith(URL), 'pause: site open after continue');
  await sw.evaluate(async () => { await chrome.storage.local.set({ passes: {} }); });
  await sleep(2500);
  check(p.url().startsWith(URL) && (await p.evaluate(() => window.mark)) === mark && (await iframes(p)) === 1, 'pass expired: overlay, page not reloaded');
  const fr = p.frames().find((f) => f.url().includes('gate.html?ov=1'));
  check(!!fr, 'overlay frame is the gate');
  await fr.waitForSelector('#go', { timeout: 20000 });
  await fr.evaluate(() => { const r = document.getElementById('mins'); r.value = 1; r.oninput(); document.getElementById('go').click(); });
  await sleep(1500);
  check((await p.evaluate(() => window.mark)) === mark && (await iframes(p)) === 0, 'continue in overlay: overlay gone, same page');
  // dýchání v celých vlnách s počítadlem
  await sw.evaluate(async () => { const s = await loadAll(); today(s.stats).opens.g1 = 4; await chrome.storage.local.set({ stats: s.stats, passes: {} }); });
  const pb = await ctx.newPage(); await pb.goto(URL + '/w').catch(() => {});
  await sleep(1000);
  check((await pb.$$eval('#wdots i', (x) => x.length).catch(() => 0)) === 3, 'breathe: 3 waves shown on the 5th visit');
  await pb.close();
  // limit: volně, po vyčerpání překryv s minihrou, po prodloužení pryč
  await setGroups([{ id: 'g2', name: 'Lim', level: 'limit', limitMin: 5, domains: ['hraztest.com'] }]);
  await sleep(1500);
  const p2 = await ctx.newPage(); await p2.goto(URL + '/b').catch(() => {});
  check(p2.url().startsWith(URL), 'limit not used up: site opens freely');
  const mark2 = await p2.evaluate(() => window.mark);
  await sw.evaluate(async () => { const s = await loadAll(); today(s.stats).usage.g2 = 6; addHour(s.stats, 'usage', 'g2', 6); await chrome.storage.local.set({ stats: s.stats }); await applyRules(); });
  await sleep(2500);
  check((await iframes(p2)) === 1 && (await p2.evaluate(() => window.mark)) === mark2, 'limit used up: overlay over the same page');
  const fr2 = p2.frames().find((f) => f.url().includes('gate.html?ov=1'));
  await fr2.waitForSelector('#playBtn', { timeout: 5000 });
  const bad16 = await fr2.evaluate(() => chrome.runtime.sendMessage({ type: 'limit-extend', groupId: 'g2', minutes: 16 }));
  check(!bad16.ok, 'more than 15 min refused by default');
  await fr2.evaluate(async () => { await chrome.runtime.sendMessage({ type: 'limit-extend', groupId: 'g2', minutes: 15 }); start(); });
  await sleep(2000);
  check((await iframes(p2)) === 0 && (await p2.evaluate(() => window.mark)) === mark2, 'extended: overlay gone, page carries on');
  // stránka, která rámečky zakazuje
  await setGroups([{ id: 'g3', name: 'Csp', level: 'pause', domains: ['hraztest.com'] }], { passes: { 'hraztest.com': Date.now() + 600000 } });
  await sleep(1000);
  const p3 = await ctx.newPage(); await p3.goto(URL + '/csp').catch(() => {});
  await sw.evaluate(async () => { await chrome.storage.local.set({ passes: {} }); });
  await sleep(5000);
  check(p3.frames().some((f) => f.url().includes('gate.html')), 'CSP page: gate shown (overlay or redirect)');
  console.log('ERRORS', JSON.stringify(errs));
  await ctx.close(); srv.close(); process.exit(errs.length ? 1 : 0);
})();
