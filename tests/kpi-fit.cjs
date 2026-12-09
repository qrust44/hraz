const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
const ext = HRAZ + '/dist/chrome';
(async () => {
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 1200, height: 800 } });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2]; await new Promise(r => setTimeout(r, 1500));
  await sw.evaluate(async () => { const st = await loadAll(); st.config.onboarded = true; const k = dayKey(new Date()); st.stats.days[k] = { distract: 18, focus: 95, resisted: 6, opened: 1, blocked: 0, sessions: 2, usage: {}, opens: {} }; st.stats.stars = 500; await chrome.storage.local.set({ config: st.config, stats: st.stats }); });
  const p = await ctx.newPage(); const errs = [];
  for (const w of [1440, 1200, 1024, 900, 760, 500, 375, 320]) {
    await p.setViewportSize({ width: w, height: 800 }); await p.goto(`chrome-extension://${id}/dashboard.html`); await p.waitForTimeout(1300);
    const r = await p.evaluate(() => [...document.querySelectorAll('.ph')].map(e => { const c = e.querySelector('canvas'); if (!c) return null; const a = c.getBoundingClientRect(), b = e.getBoundingClientRect(), k = (e.closest('.kpi,.pxbox,section') || e.parentElement).getBoundingClientRect(); return a.right > k.right - 2 ? `${e.dataset.text}: c${Math.round(a.right)} el${Math.round(b.right)} box${Math.round(k.right)}` : null; }).filter(Boolean));
    const real = r.filter((x) => !/ c0 /.test(x)); if (real.length) errs.push(w + ' ' + real.join(' | '));
  }
  console.log('ERR', errs);
  await ctx.close();
})();
