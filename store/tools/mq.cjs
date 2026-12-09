const { chromium } = require('playwright');const D=__dirname, HRAZ=require('path').resolve(__dirname,'..','..');
const T={en:'Build a dam against distraction. Every minute of focus adds a log.',cs:'Postav si hráz proti rozptýlení. Každá minuta soustředění přidá kládu.'};
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});
for(const L of ['en','cs']){const p=await b.newPage({viewport:{width:1400,height:560}});
await p.goto(`file://${D}/frame.html?`+new URLSearchParams({k:'mq',sub:T[L]}));await p.waitForTimeout(1500);
await p.screenshot({path:`${HRAZ}/store/${L}/marquee-1400x560.png`,clip:{x:0,y:0,width:1400,height:560}});await p.close();}
await b.close();})();
