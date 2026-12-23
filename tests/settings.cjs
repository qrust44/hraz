// Nastavení (1.0.11): sekce s rozcestníkem, volby v Pokročilém (vlastní připomínka na bráně, citáty, oznámení,
// klidnější animace, hráz a dnešek v okně v liště) a bonus za soustředění, který roste s délkou.
const { chromium } = require('playwright');
const ext = require('path').resolve(__dirname, '../dist/chrome');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = [];
const check = (ok, what) => { if (!ok) errs.push(what); console.log(ok ? 'ok  ' : 'BAD ', what); };
(async () => {
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 1200, height: 800 } });
  ctx.on('page', (p) => p.on('pageerror', (e) => errs.push(e.message)));
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2];
  await sleep(1500);
  await sw.evaluate(async () => { const st = await loadAll(); st.config.onboarded = true; st.config.settings.lang = 'cs'; st.config.features.rewards = true; st.config.groups = [newGroup('Sítě', 'social', ['instagram.com'], 'pause')]; await chrome.storage.local.set({ config: st.config }); });
  for (const p of ctx.pages()) if (p.url().includes('welcome')) await p.close();
  const settings = () => sw.evaluate(async () => (await loadAll()).config.settings);

  // výchozí hodnoty a čištění
  const d = await settings();
  check(d.notify && d.quotes && d.popDam && d.popStats && !d.calmAnim && d.gateMsg === '', 'defaults');
  const cl = await sw.evaluate(() => cleanConfig({ settings: { gateMsg: '  a\n\n b ' + 'x'.repeat(300), notify: 'no', calmAnim: 1 } }).settings);
  check(cl.gateMsg.startsWith('a b x') && cl.gateMsg.length === 160 && cl.notify === true && cl.calmAnim === false, 'cleanConfig sanitizes new settings');

  // stránka Nastavení: rozcestník, Pokročilé zavřené, změny se uloží
  const p = await ctx.newPage();
  await p.goto(`chrome-extension://${id}/dashboard.html#nastaveni`); await sleep(1200);
  const nav = await p.$$eval('#setNav a', (a) => a.map((x) => x.textContent));
  check(nav.length >= 7 && nav.includes('Vzhled') && nav.includes('Funkce'), 'section nav: ' + nav.join(' | '));
  check(await p.$$eval('section.sbox .adv', (x) => x.every((d) => !d.open)), 'advanced closed by default');
  await p.click('#setNav a[data-to="s-look"]'); await sleep(600);
  check(await p.evaluate(() => { const r = document.getElementById('s-look').getBoundingClientRect(); return r.top >= 0 && r.top < 200; }), 'nav scrolls to the section');
  await p.evaluate(() => document.querySelectorAll('.adv').forEach((d) => d.open = true));
  await p.fill('#setGateMsg', 'Diplomka   v pátek'); await p.press('#setGateMsg', 'Tab');
  for (const s of ['#setPopDam', '#setPopStats', '#setCalm', '#setNotify']) await p.click(s);
  await sleep(600);
  const s1 = await settings();
  check(s1.gateMsg === 'Diplomka v pátek' && !s1.popDam && !s1.popStats && s1.calmAnim && !s1.notify, 'settings saved from the page');
  await p.reload(); await sleep(1200);
  check(await p.evaluate(() => document.documentElement.hasAttribute('data-calm')), 'calm animations flag on pages');
  check(await p.$eval('#setPopDam', (x) => !x.checked && x.closest('.adv').open), 'changed advanced option stays visible');

  // okno v liště bez hráze a bez dneška
  const pp = await ctx.newPage(); await pp.setViewportSize({ width: 560, height: 700 });
  await pp.goto(`chrome-extension://${id}/popup.html`); await sleep(1000);
  check(await pp.evaluate(() => document.getElementById('damWrap').classList.contains('hidden') && document.getElementById('stats').classList.contains('hidden')), 'popup hides dam and stats');

  // brána: vlastní připomínka místo citátu, bez citátů nic
  const g = await ctx.newPage();
  await g.goto(`chrome-extension://${id}/gate.html#https://www.instagram.com/`);
  await g.waitForSelector('#go', { timeout: 20000 }); await sleep(300);
  check((await g.$eval('.quote', (q) => q.textContent).catch(() => '')) === 'Diplomka v pátek', 'gate shows own reminder');
  await sw.evaluate(async () => { const st = await loadAll(); st.config.settings.gateMsg = ''; st.config.settings.quotes = false; await chrome.storage.local.set({ config: st.config }); });
  await g.goto('about:blank'); await g.goto(`chrome-extension://${id}/gate.html#https://www.instagram.com/`);
  await g.waitForSelector('#go', { timeout: 20000 }); await sleep(300);
  check(!(await g.$('.quote')), 'no quote when quotes are off');

  // záloha z cizího zdroje: id seznamů a plánů jen z bezpečných znaků, názvy se nevloží jako HTML
  await sw.evaluate(async () => { const st = await loadAll(); await chrome.storage.local.set({ config: cleanConfig({ ...st.config,
    groups: [{ id: '"><img id=pwn>', name: '<b id=pwn2>x</b>', level: 'block', domains: ['instagram.com', 'javascript:alert(1)'] }],
    schedules: [{ id: 'x" onclick="y', name: '<i id=pwn3>', start: '08:00', end: '09:00', days: [1] }] }) }); });
  const bad = await sw.evaluate(async () => { const c = (await loadAll()).config; return [c.groups[0].id, c.schedules[0].id, c.groups[0].domains.join()]; });
  check(/^[\w-]+$/.test(bad[0]) && /^[\w-]+$/.test(bad[1]) && bad[2] === 'instagram.com', 'unsafe ids and domains cleaned ' + JSON.stringify(bad));
  for (const h of ['weby', 'prehled']) { await p.goto(`chrome-extension://${id}/dashboard.html#${h}`); await sleep(1000); check(!(await p.$('#pwn, #pwn2, #pwn3')), `no injected html on #${h}`); }

  // bonus roste s délkou; oznámení vypnuté nic nerozbije
  const r = await sw.evaluate(async () => {
    const out = [];
    for (const [m, deep] of [[30, false], [180, false], [1440, true]]) {
      const st = await loadAll(); st.stats.stars = 0; await chrome.storage.local.set({ stats: st.stats });
      const s2 = await loadAll(); s2.session = { start: Date.now() - m * 60000, end: Date.now() - 10, groupIds: [], deep, breaksLeft: 0 };
      await finishSession(s2); out.push((await chrome.storage.local.get('stats')).stats.stars);
    }
    return out;
  });
  check(JSON.stringify(r) === '[6,152,6206]', 'growing focus bonus ' + JSON.stringify(r));
  await ctx.close();
  console.log('errs:', JSON.stringify(errs));
  process.exit(errs.length ? 1 : 0);
})();
