// Stavba (1.0.13): plné řádky po šesti, zamčené kusy napůl schované za „Zobrazit více“,
// náhled hráze, který jede s obrazovkou a hned ukáže vybraná dřeva a dekorace, a nové kusy ve hře.
const { chromium } = require('playwright');
const ext = require('path').resolve(__dirname, '../dist/chrome');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = [];
const check = (ok, what) => { if (!ok) errs.push(what); console.log(ok ? 'ok  ' : 'BAD ', what); };
(async () => {
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 1440, height: 860 } });
  ctx.on('page', (p) => p.on('pageerror', (e) => errs.push(e.message)));
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2];
  await sleep(1500);
  const setStars = (n, deco) => sw.evaluate(async ([n, deco]) => { const st = await loadAll(); st.config.onboarded = true; st.config.settings.lang = 'cs'; st.config.features.rewards = true; st.stats.stars = n; if (deco !== undefined) st.config.settings.deco = deco; await chrome.storage.local.set({ config: st.config, stats: st.stats }); }, [n, deco]);
  for (const p of ctx.pages()) if (p.url().includes('welcome')) await p.close();

  // obsah: každá skupina vyplní celé řádky po šesti
  const sizes = await sw.evaluate(() => ({ woods: WOODS.length, slots: Object.keys(DECO_SLOTS).map((s) => DECOS.filter((d) => d.slot === s).length) }));
  check(sizes.woods % 6 === 0 && sizes.slots.every((n) => n % 6 === 0), `full rows: woods ${sizes.woods}, decos ${sizes.slots.join('/')}`);

  // stará záloha s odstraněnými dekoracemi nic nerozbije
  await setStars(300, { sky: ['aurora', 'meteors', 'clouds'], flag: 'aurora' });
  const p = await ctx.newPage();
  await p.goto(`chrome-extension://${id}/dashboard.html#prehled`); await sleep(1000);
  await p.evaluate(() => { location.hash = 'stavba'; }); await sleep(1200);
  const unnamed = await p.evaluate(() => { const out = []; for (const l of ['cs', 'en']) { for (const d of DECOS) if (!I18N[l].deco[d.id]) out.push(l + ':' + d.id); for (const w of WOODS) if (!I18N[l].woods[w.id]) out.push(l + ':' + w.id); } return out; });
  check(!unnamed.length, 'every wood and decoration has a name in both languages ' + unnamed.join(','));
  const n0 = await p.$$eval('#woods .woodc', (x) => x.length);
  check(n0 === 18, 'few logs: 18 of 24 woods shown (' + n0 + ')');
  check(await p.$eval('#woods', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 6, '6 columns on a wide screen');
  check(await p.$eval('[data-more="woods"]', (b) => /6/.test(b.textContent)), 'show more button names the hidden count');
  await p.click('[data-more="woods"]'); await sleep(300);
  check(await p.$$eval('#woods .woodc', (x) => x.length) === 24, 'show more reveals all woods');
  const dn = await p.$$eval('#decos .woodc', (x) => x.length);
  await p.click('[data-more="decos"]'); await sleep(300);
  check(dn < 48 && await p.$$eval('#decos .woodc', (x) => x.length) === 48, `decos collapsed (${dn}) and expandable to 48`);

  // náhled: vidět i po odrolování, po kliknutí na dekoraci se překreslí
  check(await p.$eval('#buildDam canvas', (c) => c.clientWidth > 250 && c.width > 100), 'preview dam drawn');
  await p.evaluate(() => document.getElementById('sec-decos').scrollIntoView()); await sleep(400);
  const r = await p.$eval('#buildPrev', (e) => { const b = e.getBoundingClientRect(); return [b.top, b.bottom]; });
  check(r[0] >= 0 && r[0] < 60 && r[1] < 860, 'preview stays on screen while scrolling ' + r.map(Math.round));
  const before = await p.$eval('#buildDam canvas', (c) => c.toDataURL());
  await p.click('[data-deco="duck"]'); await sleep(500);
  check(await p.$eval('#buildDam canvas', (c) => c.toDataURL()) !== before, 'preview changes right after picking a decoration');

  // hodně klád: odemčené vidět vždy, tlačítko zmizí, když není co schovat
  await setStars(60000); await p.reload(); await sleep(1500);
  check(await p.$$eval('#woods .woodc', (x) => x.length) === 24 && !(await p.$('[data-more="woods"]')), 'all unlocked: no show more');
  // úzké okno: náhled nad sbírkou, 2 sloupce
  await p.setViewportSize({ width: 390, height: 800 }); await sleep(600);
  check(await p.$eval('#woods', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length) === 2, '2 columns on a phone-width window');
  check(await p.evaluate(() => document.getElementById('buildPrev').getBoundingClientRect().bottom <= document.getElementById('sec-woods').getBoundingClientRect().top + 1), 'preview above the collection on narrow screens');
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');

  console.log(errs.length ? `\nFAIL ${errs.length}: ${errs.join(' | ')}` : '\nALL OK');
  await ctx.close(); process.exit(errs.length ? 1 : 0);
})();
