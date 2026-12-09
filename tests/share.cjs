const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
const ext = HRAZ + '/dist/chrome';
const out = OUT + '/shareshots/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 1200, height: 900 } });
  const errors = [];
  ctx.on('page', p => { p.on('pageerror', e => errors.push(p.url().split('/').pop() + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); }); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2]; const X = (p) => `chrome-extension://${id}/${p}`;
  await sleep(1500);
  await sw.evaluate(async () => {
    const st = (await chrome.storage.local.get('stats')).stats || { days: {}, stars: 0 };
    st.stars = 3000; st.achTier = { focus: 2, streak: 1 };
    const c = Object.assign(structuredClone(DEFAULT_CONFIG), (await chrome.storage.local.get('config')).config || {}); c.onboarded = true; await chrome.storage.local.set({ config: c });
    await chrome.storage.local.set({ stats: st });
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push('dash: ' + e.message));
  await p.goto(X('dashboard.html')); await sleep(1500);
  console.log('url', p.url(), await p.evaluate(() => typeof shareImage + typeof state + typeof setLang));
  // generate images directly
  for (const [n, item] of [['dam', { kind: 'dam' }], ['wood', { kind: 'wood', id: 'oak' }], ['deco', { kind: 'deco', id: 'duck' }], ['ach', { kind: 'ach', id: 'focus', tier: 4 }]]) {
    for (const lang of ['en', 'cs']) {
      const url = await p.evaluate(async ([item, lang]) => { if (typeof setLang === 'function') setLang(lang); else LANG = lang; const r = await shareImage(item, state.stats, state.config); return r.url + '|' + r.text; }, [item, lang]);
      const [d, txt] = url.split('|'); console.log(n, lang, txt);
      require('fs').writeFileSync(out + `${n}-${lang}.png`, Buffer.from(d.split(',')[1], 'base64'));
    }
  }
  await p.evaluate(() => { typeof setLang === 'function' ? setLang('en') : (LANG = 'en'); });
  await p.reload(); await sleep(1500);
  console.log('shareDam visible:', await p.isVisible('#shareDam'));
  await p.click('#shareDam'); await sleep(2500);
  console.log('buttons:', await p.$$eval('#shareBtns button', bs => bs.map(b => b.textContent)));
  await p.screenshot({ path: out + 'modal-desk.png' });
  await p.click('[data-sh="txt"]'); await sleep(300); console.log('msg:', await p.textContent('#shareMsg'));
  await p.keyboard.press('Escape'); console.log('closed:', !(await p.$('#shareBg')));
  const tabs = await p.$$eval('nav [data-tab], [data-tab]', a => a.map(x => x.dataset.tab));
  console.log('tabs', [...new Set(tabs)].join());
  await p.evaluate(() => { location.hash = 'stavba'; }); await sleep(1200);
  const shr = await p.$$eval('[data-share]', a => a.map(x => x.dataset.share));
  console.log('card share buttons:', shr.length, shr.slice(0, 6).join(' '), '...', shr.filter(s => s.startsWith('ach')).join(' '));
  await p.click('[data-share^="wood"] >> visible=true'); await sleep(2000);
  await p.screenshot({ path: out + 'modal-wood.png' }); await p.click('#shareX');
  await p.evaluate(() => document.querySelector('[data-share^="ach"]').scrollIntoView()); await sleep(300); await p.screenshot({ path: out + 'stavba-ach.png' });
  await p.click('[data-share^="ach"]'); await sleep(2000);
  await p.screenshot({ path: out + 'modal-wood.png' });
  await p.click('#shareX'); console.log('closed X:', !(await p.$('#shareBg')));
  // mobile
  for (const w of [320, 375, 414]) {
    await p.setViewportSize({ width: w, height: 760 }); await sleep(500);
    await p.evaluate(() => { location.hash = 'prehled'; }); await sleep(800);
    await p.click('#shareDam'); await sleep(2000);
    const ov = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.querySelector('.share').getBoundingClientRect().right]);
    console.log('mobile', w, ov);
    await p.screenshot({ path: out + `modal-${w}.png` });
    await p.keyboard.press('Escape');
    const ov2 = await p.evaluate(() => { const bad = []; document.querySelectorAll('.shr, .hero-share, #shareDam').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.right > innerWidth + 0.5) bad.push(e.id || e.className); }); return [document.documentElement.scrollWidth, bad]; });
    console.log('  page', ov2);
  }
  await p.screenshot({ path: out + 'over-375.png', fullPage: true });
  await p.evaluate(() => { location.hash = 'stavba'; }); await sleep(1200); await p.screenshot({ path: out + 'stavba-375.png', fullPage: true });
  console.log('stavba375 sw', await p.evaluate(() => document.documentElement.scrollWidth));
  console.log('ERRORS', errors);
  await ctx.close();
})();
