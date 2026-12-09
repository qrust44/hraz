const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
(async()=>{const ext=HRAZ + '/dist/chrome';
const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`]});
let [sw]=ctx.serviceWorkers(); if(!sw) sw=await ctx.waitForEvent('serviceworker');
await new Promise(r=>setTimeout(r,1500));
await sw.evaluate(async()=>{const c=(await loadAll()).config; c.onboarded=true; c.features.rewards=true; c.groups=[newGroup('X','custom',['example.org'],'block')]; await chrome.storage.local.set({config:c});});
const p=await ctx.newPage(); await p.goto('data:text/html,<h1>work</h1>'); await p.bringToFront();
const r=[];
for(let i=0;i<4;i++){ r.push(await sw.evaluate(async()=>{await tick(); const s=(await chrome.storage.local.get('stats')).stats; const d=s.days[dayKey()]; return [d.calm,s.stars];})); }
// focus on: calm must not grow
await sw.evaluate(async()=>{const c=(await chrome.storage.local.get('config')).config; c.groups[0].level='off'; await chrome.storage.local.set({config:c});});
r.push(await sw.evaluate(async()=>{await tick(); const s=(await chrome.storage.local.get('stats')).stats; return ['off',s.days[dayKey()].calm,s.stars];}));
console.log(JSON.stringify(r));await ctx.close();})();
