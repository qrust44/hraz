const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
(async()=>{const ext=HRAZ + '/dist/chrome';
const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`],viewport:{width:1280,height:850}});
let [sw]=ctx.serviceWorkers(); if(!sw) sw=await ctx.waitForEvent('serviceworker');
const id=sw.url().split('/')[2];await new Promise(r=>setTimeout(r,1500));
const errs=[];
for (const L of ['cs','en']) {
await sw.evaluate(async(L)=>{const st=await loadAll(); st.config.onboarded=true; st.config.settings.lang=L; st.config.features.rewards=true; st.config.groups=[newGroup('Social','social',['instagram.com'],'block'),newGroup('Video','video',['youtube.com'],'limit')]; st.stats.stars=1500; await chrome.storage.local.set({config:st.config,stats:st.stats});},L);
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(L+' '+e.message));p.on('console',m=>m.type()==='error'&&errs.push(L+' '+m.text()));
for (const h of ['prehled','weby','stavba','nastaveni']) { await p.goto(`chrome-extension://${id}/dashboard.html#${h}`);await p.waitForTimeout(1500); await p.screenshot({path:`${OUT}/sweep/${L}-${h}.png`,fullPage:true}); }
await p.setViewportSize({width:380,height:700});await p.goto(`chrome-extension://${id}/popup.html`);await p.waitForTimeout(1200);await p.screenshot({path:`${OUT}/sweep/${L}-popup.png`,fullPage:true});
await p.setViewportSize({width:1280,height:800});await p.goto(`chrome-extension://${id}/welcome.html`);await p.waitForTimeout(1200);await p.screenshot({path:`${OUT}/sweep/${L}-welcome.png`});
await p.close();}
console.log('ERR',errs);await ctx.close();})();
