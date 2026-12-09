const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const srv=require('http').createServer((q,r)=>{const f=require('path').join(HRAZ,decodeURIComponent(q.url.split('?')[0]).replace(/^\/hraz(?=\/)/,'').replace(/\/$/,'/index.html'));require('fs').readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();return;}r.setHeader('content-type',f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':f.endsWith('.js')?'text/javascript':f.endsWith('.png')?'image/png':'font/woff2');r.end(d);});}).listen(8798);
await p.goto('http://localhost:8798/hraz/demo/');await p.waitForTimeout(2500);
const el=await p.$('#play');await el.scrollIntoViewIfNeeded();await p.waitForTimeout(800);
await el.screenshot({path:'play1.png'});
await p.click('#playSteps [data-s="6"]');await p.click('[data-w=spruce]');await p.click('[data-d=lamp-warm]');await p.click('[data-d=frog]');await p.waitForTimeout(6000);
await el.screenshot({path:'play2.png'});
await p.click('#playSteps [data-s="1"]');await p.waitForTimeout(3000);await el.screenshot({path:'play3.png'});
await p.setViewportSize({width:390,height:800});await p.waitForTimeout(800);await el.screenshot({path:'play-m.png'});
console.log('ERR',errs);await b.close();srv.close();})();
