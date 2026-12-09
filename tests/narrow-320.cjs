const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
const ext = HRAZ + '/dist/chrome';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 320, height: 760 } });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2]; await sleep(1200);
  await sw.evaluate(async () => { const c = Object.assign(structuredClone(DEFAULT_CONFIG), (await chrome.storage.local.get('config')).config || {}); c.onboarded = true; await chrome.storage.local.set({ config: c }); });
  const p = await ctx.newPage(); const errs = [];
  for (const h of ['prehled','weby','plany','stavba','nastaveni']) {
    await p.goto(`chrome-extension://${id}/dashboard.html#${h}`); await sleep(1500);
    const r = await p.evaluate(() => { const W = innerWidth, bad = []; document.querySelectorAll('body *').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && b.right > W + 0.5 && e.offsetParent !== null) bad.push(`${e.parentElement.tagName}.${e.parentElement.className}:${(e.parentElement.dataset.text||e.parentElement.textContent).slice(0,40)} ${e.tagName}.${e.className}#${e.id} ${Math.round(b.right)} w${Math.round(b.width)}`); }); return [document.documentElement.scrollWidth, bad.slice(0, 6)]; });
    if (r[0] > 320 || r[1].length) errs.push(h + ' ' + JSON.stringify(r));
  }
  console.log('ERR', errs);
  await ctx.close();
})();
