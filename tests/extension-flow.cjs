const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
const ext = HRAZ + '/dist/chrome';
const out = OUT + '/shots5/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 1000, height: 860 } });
  const errors = [];
  ctx.on('page', p => p.on('pageerror', e => errors.push(p.url().split('/').pop() + ': ' + e.message)));
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2]; const X = (p) => `chrome-extension://${id}/${p}`;
  await sleep(1200);
  const w = ctx.pages().find(p => p.url().includes('welcome'));
  w.on('pageerror', e => errors.push('welcome: ' + e.message));
  console.log('welcome opened:', !!w);
  await sleep(1500); await w.screenshot({ path: out + 'w1-mid.png' });
  await sleep(5000); await w.screenshot({ path: out + 'w1.png', fullPage: true });
  await w.click('[data-lang="cs"]'); await sleep(800); await w.screenshot({ path: out + 'w1-cs.png' });
  await w.click('[data-lang="en"]'); await sleep(500);
  await w.click('#next');
  await w.click('[data-f="limits"]');
  await sleep(700); await w.screenshot({ path: out + 'w2.png', fullPage: true });
  await w.click('#next');
  for (const s of ['instagram.com', 'tiktok.com', 'youtube.com', 'bbc.com']) await w.click(`[data-s="${s}"]`);
  await w.fill('#customIn', '9gag.com'); await w.press('#customIn', 'Enter');
  await sleep(700); await w.screenshot({ path: out + 'w3.png', fullPage: true });
  await w.click('#next');
  const pickLvl = async (cat, lvl) => w.click(`[data-picker="${cat}"] [data-level="${lvl}"]`);
  await pickLvl('social', 'pause'); await pickLvl('video', 'limit'); await pickLvl('news', 'nudge'); await pickLvl('custom', 'block');
  await sleep(700); await w.screenshot({ path: out + 'w4.png', fullPage: true });
  await w.click('#next'); await sleep(900);
  await w.screenshot({ path: out + 'w5.png' });
  const cfg = (await sw.evaluate(() => chrome.storage.local.get('config'))).config;
  console.log('groups:', cfg.groups.map(g => `${g.name}:${g.level}:${g.domains.join(',')}`).join(' | '));
  console.log('rules:', JSON.stringify((await sw.evaluate(() => chrome.declarativeNetRequest.getDynamicRules()))[0]?.condition.requestDomains));

  // seed stats for nice screenshots
  await sw.evaluate(async () => {
    const st = (await chrome.storage.local.get('stats')).stats || { days: {}, stars: 0, sessionsDone: 0, longest: 0 };
    const vals = [[62, 40], [45, 95], [80, 30], [38, 130], [25, 120], [50, 60]];
    for (let i = 6; i >= 1; i--) { const x = new Date(); x.setDate(x.getDate() - i); st.days[dayKey(x)] = { distract: vals[6 - i][0], focus: vals[6 - i][1], resisted: 5, opened: 3, blocked: 6, sessions: 2, usage: {}, opens: {} }; }
    st.stars = 650; st.sessionsDone = 12;
    await chrome.storage.local.set({ stats: st });
  });

  const nav = async (p, url) => { await p.goto(url, { timeout: 5000 }).catch(() => {}); await sleep(500); return p.url(); };
  // pause level
  const ig = await ctx.newPage();
  console.log('instagram ->', (await nav(ig, 'https://www.instagram.com/')).replace(X(''), 'EXT/'));
  await sleep(1200); await ig.screenshot({ path: out + 'g-breath.png' });
  await sleep(5000); await ig.click('[data-i="message"]'); await sleep(700); await ig.screenshot({ path: out + 'g-pause-decide.png' });
  await ig.click('#go'); await sleep(800);
  console.log('after continue ->', ig.url().slice(0, 60));
  console.log('rules now:', JSON.stringify((await sw.evaluate(() => chrome.declarativeNetRequest.getDynamicRules()))[0]?.condition.requestDomains));
  // nudge
  const nv = await ctx.newPage();
  console.log('bbc ->', (await nav(nv, 'https://www.bbc.com/')).replace(X(''), 'EXT/'));
  await sleep(700); await nv.screenshot({ path: out + 'g-nudge.png' });
  const starsBefore = (await sw.evaluate(() => chrome.storage.local.get('stats'))).stats.stars;
  await nv.click('#close'); await sleep(1500);
  const starsAfter = (await sw.evaluate(() => chrome.storage.local.get('stats'))).stats.stars;
  console.log('stars', starsBefore, '->', starsAfter, 'nudge tab url', nv.isClosed() ? 'closed' : nv.url());
  // block
  const gg = await ctx.newPage();
  console.log('9gag ->', (await nav(gg, 'https://9gag.com/hot')).replace(X(''), 'EXT/'));
  await sleep(700); await gg.screenshot({ path: out + 'g-block.png' });
  // limit
  const yt = await ctx.newPage();
  await sw.evaluate(async () => { const s = (await chrome.storage.local.get('stats')).stats; const c = (await chrome.storage.local.get('config')).config; const g = c.groups.find(x => x.level === 'limit'); const t = today(s); t.usage[g.id] = 22; t.opens[g.id] = 2; await chrome.storage.local.set({ stats: s }); });
  console.log('youtube ->', (await nav(yt, 'https://www.youtube.com/')).replace(X(''), 'EXT/'));
  await sleep(5500); await yt.screenshot({ path: out + 'g-limit.png' });
  await sw.evaluate(async () => { const s = (await chrome.storage.local.get('stats')).stats; const c = (await chrome.storage.local.get('config')).config; const g = c.groups.find(x => x.level === 'limit'); today(s).usage[g.id] = 30; await chrome.storage.local.set({ stats: s }); });
  await sleep(1500); await yt.screenshot({ path: out + 'g-limit-done.png' });
  console.log('limit reached view title:', await yt.textContent('h1'));
  // minihra za prodloužení
  await yt.click('#playBtn'); await sleep(700); await yt.screenshot({ path: out + 'g-game.png' });
  for (const id of ['math', 'avg', 'dots', 'seq', 'memory', 'odd', 'sort', 'reverse', 'color', 'pairs', 'count', 'bigger']) {
    await yt.evaluate((id) => { const el = document.getElementById('game'); el.innerHTML = ''; GAME_IMPL[id](el, () => { document.title = 'won-' + id; }); pxSet(document.getElementById('gTitle'), t('gm.' + id)); document.getElementById('gLead').textContent = t('gm.' + id + '.d'); }, id);
    await sleep(400); await yt.screenshot({ path: out + `game-${id}.png` });
  }
  // těžší úroveň (5. hra dne)
  for (const id of ['math', 'dots', 'sort', 'color', 'pairs', 'count']) {
    await yt.evaluate((id) => { const el = document.getElementById('game'); el.innerHTML = ''; GAME_IMPL[id](el, () => {}, 5); }, id);
    await sleep(300); await yt.screenshot({ path: out + `game-${id}-lv5.png` });
  }
  // vyřešit počty automaticky
  await yt.evaluate(() => { const el = document.getElementById('game'); el.innerHTML = ''; GAME_IMPL.math(el, () => { document.title = 'won-math'; renderPick(true); }, 0); });
  for (let i = 0; i < 3; i++) { const q = await yt.$eval('.gq', (e) => e.dataset.text); const v = eval(q.replace('=', '').replace('×', '*').replace('−', '-')); await yt.fill('#gAns', String(v)); await yt.press('#gAns', 'Enter'); await sleep(150); }
  console.log('math solved:', await yt.title());
  await sleep(300);
  await yt.$eval('#pickR', (r) => { r.value = 12; r.dispatchEvent(new Event('input')); });
  await sleep(200); await yt.screenshot({ path: out + 'g-pick.png' });
  console.log('pick btn:', (await yt.textContent('#pickGo')).trim(), 'max', await yt.$eval('#pickR', (r) => r.max));
  await yt.click('#pickGo'); await sleep(2500);
  const extS = await sw.evaluate(async () => { const s = (await chrome.storage.local.get('stats')).stats; return [today(s).ext, today(s).extN, Object.keys(s.hours || {}).length]; });
  console.log('ext after pick:', JSON.stringify(extS), 'gate now:', (await yt.textContent('h1')).trim());
  await yt.screenshot({ path: out + 'g-after-extend.png' });
  // časomíra: bez hraní se po 30 s stejně ukáže výběr
  await sw.evaluate(async () => { const s = (await chrome.storage.local.get('stats')).stats; const c = (await chrome.storage.local.get('config')).config; const g = c.groups.find(x => x.level === 'limit'); today(s).usage[g.id] = 60; await chrome.storage.local.set({ stats: s }); await applyRules(); });
  // po prodloužení web pokračuje; po novém vyčerpání ho brána zase zavře
  await yt.waitForSelector('#playBtn', { timeout: 10000 });
  await yt.click('#playBtn'); await sleep(500);
  console.log('level kicker:', (await yt.textContent('.kicker')).trim());
  await sleep(31000);
  console.log('after 30s:', (await yt.textContent('h1')).trim());
  await yt.screenshot({ path: out + 'g-timeup.png' });
  // vlastní období po hodinách
  const hr = await sw.evaluate(async () => {
    const c = (await chrome.storage.local.get('config')).config, s = (await chrome.storage.local.get('stats')).stats;
    const g = c.groups.find(x => x.level === 'limit'); g.limitPeriod = 'custom'; g.limitUnit = 'hour'; g.limitN = 3;
    addHour(s, 'usage', g.id, 7);
    await chrome.storage.local.set({ config: c, stats: s });
    const st = { config: c, stats: s };
    return [limitUsed(st, g), limitTotal(st, g), periodLabel(g)];
  });
  console.log('hour window used/total/label:', JSON.stringify(hr));

  // focus via popup
  const pop = await ctx.newPage(); await pop.setViewportSize({ width: 396, height: 640 });
  await pop.goto(X('popup.html')); await sleep(500); await pop.$eval('#durRange', (r) => { r.value = 50; r.dispatchEvent(new Event('input')); }); await sleep(300); await pop.screenshot({ path: out + 'p-idle.png' }); console.log('slider max', await pop.$eval('#durRange', (r) => r.max), 'shown', await pop.$eval('#durVal', (e) => e.dataset.text));
  await pop.click('#startBtn'); await sleep(1500);
  await pop.screenshot({ path: out + 'p-run.png' });
  console.log('instagram tab during focus ->', ig.url().replace(X(''), 'EXT/').slice(0, 50));
  await ig.screenshot({ path: out + 'g-focus.png' });
  // dashboard
  const d = await ctx.newPage(); await d.goto(X('dashboard.html')); await sleep(600);
  await d.screenshot({ path: out + 'd-home.png', fullPage: true });
  for (const t of ['weby', 'plany', 'stavba', 'nastaveni']) { await d.goto(X('dashboard.html#' + t)); await sleep(400); await d.screenshot({ path: out + `d-${t}.png`, fullPage: true }); }
  await sleep(1500); await d.goto(X('dashboard.html#stavba')); await sleep(800); await d.screenshot({ path: out + 'd-stavba.png', fullPage: true });
  // čeština
  await sw.evaluate(async () => { const c = (await chrome.storage.local.get('config')).config; c.settings.lang = 'cs'; await chrome.storage.local.set({ config: c }); });
  await d.goto(X('dashboard.html')); await sleep(1200); await d.screenshot({ path: out + 'd-home-cs.png', fullPage: true });
  await pop.goto(X('popup.html')); await sleep(800); await pop.screenshot({ path: out + 'p-run-cs.png' });
  await ig.reload().catch(() => {}); await sleep(1000); await ig.screenshot({ path: out + 'g-focus-cs.png' });
  // přírůstek klád: animace padajících klacků v popupu
  await pop.goto(X('popup.html')); await sleep(600);
  await sw.evaluate(async () => { const s = (await chrome.storage.local.get('stats')).stats; s.stars += 120; await chrome.storage.local.set({ stats: s }); });
  await sleep(900); await pop.screenshot({ path: out + 'p-falling.png' });
  // bohatý bobr: fantasy dřeva, přepínač stavby
  await sw.evaluate(async () => { const s = (await chrome.storage.local.get('stats')).stats; s.stars = 60000; await chrome.storage.local.set({ stats: s }); });
  await d.goto(X('dashboard.html#stavba')); await sleep(2500); await d.screenshot({ path: out + 'd-rich.png', fullPage: true });
  await d.click('[data-use="willow"]'); await sleep(800);
  console.log('buildWoods after toggle:', JSON.stringify((await sw.evaluate(() => chrome.storage.local.get('config'))).config.settings.buildWoods).slice(0, 80));
  await d.screenshot({ path: out + 'd-rich-toggle.png' });
  await d.click('[data-deco="flag-red"]'); await sleep(800);
  console.log('deco after pick:', JSON.stringify((await sw.evaluate(() => chrome.storage.local.get('config'))).config.settings.deco));
  await d.goto(X('dashboard.html#podpora')); await sleep(800); await d.screenshot({ path: out + 'd-support.png' });
  await d.goto(X('dashboard.html')); await sleep(1500); await d.screenshot({ path: out + 'd-home-rich.png', fullPage: true });
  console.log('ERRORS:', errors);
  await ctx.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
