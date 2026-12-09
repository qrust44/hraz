const fs=require('fs'); const SRC=require('path').resolve(__dirname,'..','src');
globalThis.document=undefined;
const code=fs.readFileSync(SRC+'/i18n.js','utf8');
const I18N=new Function(code+';return I18N;')();
const files=fs.readdirSync(SRC).filter(f=>/\.(js|html)$/.test(f)&&f!=='i18n.js');
const all=files.map(f=>fs.readFileSync(SRC+'/'+f,'utf8')).join('\n');
// dynamic prefixes: t(`xxx.${
const dyn=[...all.matchAll(/`([\w.]*?)\$\{/g)].map(m=>m[1]).filter(Boolean);
const en=Object.keys(I18N.en), cs=Object.keys(I18N.cs);
for(const k of en){ if(all.includes(`'${k}'`)||all.includes(`"${k}"`)) continue; if(dyn.some(p=>k.startsWith(p)&&p.length>1)) continue; console.log('UNUSED?',k);}
console.log('missing in cs:',en.filter(k=>!cs.includes(k)));
console.log('missing in en:',cs.filter(k=>!en.includes(k)));
