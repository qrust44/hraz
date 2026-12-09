const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
(async()=>{const ext=HRAZ + '/dist/chrome';
const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`],viewport:{width:1280,height:850}});
let [sw]=ctx.serviceWorkers(); if(!sw) sw=await ctx.waitForEvent('serviceworker');
const id=sw.url().split('/')[2];await new Promise(r=>setTimeout(r,1500));
await sw.evaluate(async()=>{const st=await loadAll(); st.config.onboarded=true; st.config.settings.lang='cs'; st.config.groups=[newGroup('Sociální sítě','social',['instagram.com'],'pause'),newGroup('Video','video',['youtube.com'],'limit')]; st.stats.stars=3000; await chrome.storage.local.set({config:st.config,stats:st.stats});});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
const pages=['dashboard.html#prehled','dashboard.html#weby','dashboard.html#stavba','dashboard.html#nastaveni','welcome.html','gate.html#https://www.instagram.com/','gate.html#https://www.youtube.com/'];
for (const w of [1440, 1024, 700, 420]) for (const u of pages) { await p.setViewportSize({width:w,height:850});
await p.goto(`chrome-extension://${id}/${u}`);await p.waitForTimeout(900);
const r=await p.evaluate(()=>{const W=document.documentElement.clientWidth;return document.documentElement.scrollWidth>W?[document.documentElement.scrollWidth,[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>W+0.5 && ![...e.children].some(c=>c.getBoundingClientRect().right>W+0.5)).slice(0,4).map(e=>e.tagName+'.'+e.className+'#'+e.id)]:null;});
if(r) console.log(w,u,JSON.stringify(r)); }
for (const w of [320, 380]) { await p.setViewportSize({width:w,height:700}); await p.goto(`chrome-extension://${id}/popup.html`);await p.waitForTimeout(900);
console.log('popup',w,await p.evaluate(()=>document.documentElement.scrollWidth)); }
console.log('ERR',errs);await ctx.close();})();
