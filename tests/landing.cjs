const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
(async()=>{const b=await chromium.launch();const errs=[];
const srv=require('http').createServer((q,r)=>{const f=require('path').join(HRAZ,decodeURIComponent(q.url.split('?')[0]).replace(/^\/hraz(?=\/)/,'').replace(/\/$/,'/index.html'));require('fs').readFile(f,(e,d)=>{if(e){errs.push('404 '+q.url);r.statusCode=404;r.end();return;}r.setHeader('content-type',f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':f.endsWith('.js')?'text/javascript':f.endsWith('.png')?'image/png':f.endsWith('.svg')?'image/svg+xml':'font/woff2');r.end(d);});}).listen(8797);
for(const [L,w,h] of [['en',1280,900],['cs',1280,900],['cs',390,800]]){const p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.addInitScript(l=>localStorage.setItem('hraz-site-lang',l),L);
await p.goto('http://localhost:8797/hraz/');await p.waitForTimeout(2500);await p.screenshot({path:`land-${L}-${w}.png`,fullPage:true});
const ov=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);console.log(L,w,'overflow',ov);await p.close();}
console.log('ERR',errs);await b.close();srv.close();})();
