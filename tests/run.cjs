// Spustí všechny testy rozšíření Hraz po sobě: node tests/run.cjs [jméno …]
// Před testy sestaví rozšíření (node build.mjs). Snímky obrazovky jdou do tests/out/.
// Test neprojde, když skončí chybou nebo vypíše neprázdný seznam chyb (ERR / ERRORS / errs / missing in).
const { spawnSync } = require('child_process');
const path = require('path'), fs = require('fs');
const HRAZ = path.resolve(__dirname, '..');
const ALL = ['keys', 'extension-flow', 'calm', 'kept', 'reset', 'share', 'sweep', 'overflow', 'narrow-320', 'kpi-fit',
  'overlay', 'settings', 'build-page', 'landing', 'landing-lang', 'footer', 'demo', 'demo-mobile', 'playground', 'pixel-text'];
const pick = process.argv.slice(2);
const list = pick.length ? pick : ALL;
const bad = /(ERR(?:ORS)?:?|errs":|missing in (?:cs|en):)\s*\[\s*[^\]\s]/;
console.log('build…');
const b = spawnSync('node', ['build.mjs'], { cwd: HRAZ, encoding: 'utf8' });
if (b.status) { console.log(b.stdout + b.stderr); process.exit(1); }
let failed = 0;
for (const name of list) {
  const f = path.join(__dirname, `${name}.cjs`);
  if (!fs.existsSync(f)) { console.log(`?? ${name}: soubor neexistuje`); failed++; continue; }
  const t0 = Date.now();
  const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
  const r = spawnSync('node', [f], { cwd: OUT, encoding: 'utf8', timeout: 600000 }); // snímky s relativní cestou skončí v out/
  const out = (r.stdout || '') + (r.stderr || '');
  const ok = r.status === 0 && !bad.test(out) && !/\bFAIL\b|Error:/.test(out);
  const extra = name === 'pixel-text' || name === 'overflow' ? out.split('\n').filter((l) => l && !/^(done|ERR \[\])/.test(l) && !/popup/.test(l)) : [];
  const ok2 = ok && !extra.length;
  if (!ok2) failed++;
  console.log(`${ok2 ? 'OK  ' : 'FAIL'} ${name} (${Math.round((Date.now() - t0) / 1000)} s)`);
  if (!ok2) console.log(out.split('\n').slice(-25).join('\n'));
}
console.log(failed ? `\n${failed} z ${list.length} neprošlo` : `\nvšech ${list.length} prošlo`);
process.exit(failed ? 1 : 0);
