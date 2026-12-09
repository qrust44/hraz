const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
const path = require('path'), fs = require('fs');
const srv = require('http').createServer((q, r) => { let f = path.join(HRAZ, decodeURIComponent(q.url.split('?')[0]).replace(/^\/hraz(?=\/)/, '')); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); return; } r.setHeader('content-type', { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(8771);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs=[];p.on('pageerror',e=>errs.push(e.message));
  for (const [u,n] of [['/hraz/privacy.html','fp'],['/hraz/demo/','fd'],['/hraz/','fl']]) { await p.goto('http://localhost:8771'+u); await p.waitForTimeout(2500); await p.evaluate(()=>scrollTo(0,1e6)); await p.waitForTimeout(500); await p.screenshot({path:n+'.png'}); }
  console.log('ERR',errs); await b.close(); srv.close();
})();
