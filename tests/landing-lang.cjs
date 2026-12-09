const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const srv=require('http').createServer((q,r)=>{const f=require('path').join(HRAZ,decodeURIComponent(q.url.split('?')[0]).replace(/^\/hraz(?=\/)/,'').replace(/\/$/,'/index.html'));require('fs').readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();return;}r.setHeader('content-type',f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':f.endsWith('.js')?'text/javascript':f.endsWith('.png')?'image/png':'font/woff2');r.end(d);});}).listen(8799);
await p.goto('http://localhost:8799/hraz/');await p.waitForTimeout(1500);
const st=()=>p.evaluate(()=>[...document.querySelectorAll('h1,h2')].map(h=>(h.querySelector('canvas,img')?'PX:':'TXT:')+h.dataset.text));
console.log('EN',await st());
await p.click('[data-l=cs]');await p.waitForTimeout(600);console.log('CS',await st());
await p.click('[data-l=en]');await p.waitForTimeout(600);console.log('EN',await st());
await p.screenshot({path:'lang.png'});
console.log('ERR',errs);await b.close();srv.close();})();
