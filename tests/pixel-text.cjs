const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
const srv = require('http').createServer((q, r) => { let f = path.join(HRAZ, decodeURIComponent(q.url.split('?')[0]).replace(/^\/hraz(?=\/)/, '')); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(8769);
const ext = HRAZ + '/dist/chrome';
const chk = () => [...document.querySelectorAll('canvas.pxt')].map(c => { const a = c.getBoundingClientRect(); if (!a.width) return null; let b = c.parentElement; while (b && getComputedStyle(b).display.startsWith('inline')) b = b.parentElement; b = b.parentElement && getComputedStyle(b).display === 'block' && b.clientWidth >= a.width ? b : b; const r = b.getBoundingClientRect(); return a.right > r.right + 3 || a.left < r.left - 3 ? `${c.parentElement.dataset.text} c${Math.round(a.left)}-${Math.round(a.right)} box${Math.round(r.left)}-${Math.round(r.right)}` : (a.right > innerWidth ? 'VIEW ' + c.parentElement.dataset.text : null); }).filter(Boolean);
(async () => {
  const W = [320, 375, 414, 768, 1024, 1440];
  const b = await chromium.launch();
  for (const w of W) for (const L of ['en', 'cs']) for (const u of ['hraz/', 'hraz/privacy.html', 'hraz/demo/']) {
    const p = await b.newPage({ viewport: { width: w, height: 800 } });
    await p.addInitScript((L) => { localStorage.setItem('hraz-lang', L); localStorage.setItem('lang', L); }, L);
    await p.goto('http://localhost:8769/' + u); await p.waitForTimeout(2200);
    const r = await p.evaluate(chk); if (r.length) console.log(w, L, u, JSON.stringify(r));
    await p.close();
  }
  await b.close();
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 320, height: 760 } });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2]; await new Promise(r => setTimeout(r, 1500));
  for (const L of ['en', 'cs']) {
    await sw.evaluate(async (L) => { const st = await loadAll(); st.config.onboarded = true; st.config.settings.lang = L; st.config.groups = [newGroup('Social', 'social', ['instagram.com'], 'block'), newGroup('Video', 'video', ['youtube.com'], 'limit')]; const k = dayKey(new Date()); st.stats.days[k] = { distract: 618, focus: 1295, resisted: 66, opened: 1, blocked: 0, sessions: 2, usage: {}, opens: {} }; st.stats.stars = 26000; await chrome.storage.local.set({ config: st.config, stats: st.stats }); }, L);
    const p = await ctx.newPage();
    for (const w of W) {
      await p.setViewportSize({ width: w, height: 800 });
      for (const u of ['dashboard.html#prehled', 'dashboard.html#weby', 'dashboard.html#stavba', 'dashboard.html#nastaveni', 'welcome.html', 'gate.html?u=https%3A%2F%2Fwww.youtube.com%2F&d=youtube.com', 'popup.html']) {
        if (u === 'popup.html' && w > 414) continue;
        await p.goto(`chrome-extension://${id}/${u}`); await p.waitForTimeout(1300);
        const r = await p.evaluate(chk); if (r.length) console.log(w, L, u, JSON.stringify(r));
      }
    }
    await p.close();
  }
  await ctx.close(); srv.close(); console.log('done');
})();
