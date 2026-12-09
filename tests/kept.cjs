const { chromium } = require('playwright');
const HRAZ = require('path').resolve(__dirname, '..'); // kořen repozitáře Hraz
const OUT = require('path').join(__dirname, 'out'); for (const d of ['sweep', 'shots5', 'shots6', 'shareshots']) require('fs').mkdirSync(OUT + '/' + d, { recursive: true });
(async()=>{const ext=HRAZ + '/dist/chrome';
const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`]});
let [sw]=ctx.serviceWorkers(); if(!sw) sw=await ctx.waitForEvent('serviceworker');
await new Promise(r=>setTimeout(r,1500));
const out=await sw.evaluate(async()=>{
  const st=await loadAll(); const c=st.config; c.onboarded=true; c.features.rewards=true;
  const A=newGroup('A','custom',['a.com'],'block'), B=newGroup('B','custom',['b.com'],'block'), L=newGroup('L','custom',['l.com'],'limit'), N=newGroup('N','custom',['n.com'],'nudge');
  c.groups=[A,B,L,N]; await chrome.storage.local.set({config:c});
  const res={};
  // calm rate with block strongest
  const p=[]; for(let i=0;i<4;i++){await tick(); const s=(await chrome.storage.local.get('stats')).stats; p.push([s.days[dayKey()].calm,s.days[dayKey()].calmPts,s.stars]);} res.calmBlock=p;
  // weaken B
  const c2=structuredClone(c); c2.groups[1].level='pause'; await chrome.storage.local.set({config:c2}); await new Promise(r=>setTimeout(r,300));
  res.weak=(await chrome.storage.local.get('weak')).weak;
  // pretend today is "yesterday": move keptEval to a fake past day that has today's data
  const s=(await chrome.storage.local.get('stats')).stats; const k=dayKey(); const fake='2000-01-01';
  s.days[fake]=structuredClone(s.days[k]); s.days[fake].calm=40; s.keptEval=fake;
  const w=(await chrome.storage.local.get('weak')).weak; w[fake]=w[k]; await chrome.storage.local.set({stats:s,weak:w});
  const before=s.stars; await tick(); const s2=(await chrome.storage.local.get('stats')).stats;
  res.kept=[s2.days[fake].kept, s2.stars-before, s2.keptEval===k, Object.keys(s2.days[k].keepStart||{}).length];
  return res;});
console.log(JSON.stringify(out));await ctx.close();})();
