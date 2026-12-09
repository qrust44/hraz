const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs');
const srv = require('http').createServer((q, r) => { let f = path.join(HRAZ, decodeURIComponent(q.url.split('?')[0]).replace(/^\/hraz(?=\/)/, '')); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(8767);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8767/hraz/demo/'); await p.waitForTimeout(2500);
  await p.screenshot({ path: 'dm1.png' });
  await p.click('[data-q="youtube.com"]'); await p.waitForTimeout(2000); await p.screenshot({ path: 'dm2.png' });
  await p.click('#extBtn'); await p.waitForTimeout(1500); await p.screenshot({ path: 'dm3.png' });
  console.log('ERR', errs, await p.evaluate(()=>document.documentElement.scrollWidth)); await b.close(); srv.close();
})();
