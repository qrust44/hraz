import vm from 'node:vm';
// Sestaví rozšíření pro Chrome (a Edge, Operu, Brave) i Firefox do složky dist/ a zabalí je do .zip.
import { readFileSync, writeFileSync, rmSync, mkdirSync, cpSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';

const base = JSON.parse(readFileSync('manifest.base.json', 'utf8'));
const targets = {
  chrome: { ...base, background: { service_worker: 'background.js' } },
  firefox: {
    ...base,
    author: 'Hrot & Claude',
    background: { scripts: ['i18n.js', 'shared.js', 'background.js'] },
    browser_specific_settings: {
      gecko: {
        id: 'hraz@qrust44.github.io',
        strict_min_version: '140.0',
        data_collection_permissions: { required: ['none'] },
      },
    },
  },
};

rmSync('dist', { recursive: true, force: true });
for (const [name, manifest] of Object.entries(targets)) {
  const dir = `dist/${name}`;
  mkdirSync(dir, { recursive: true });
  cpSync('src', dir, { recursive: true });
  writeFileSync(`${dir}/manifest.json`, JSON.stringify(manifest, null, 2));
  execFileSync('zip', ['-qr', `../hraz-${name}-${base.version}.zip`, '.'], { cwd: dir });
  console.log(`✓ dist/hraz-${name}-${base.version}.zip`);
}

// Webová ukázka (demo/): kopie stránek rozšíření, do kterých se vloží náhrada rozhraní chrome.* (demo/shim.js).
rmSync('demo/app', { recursive: true, force: true });
cpSync('src', 'demo/app', { recursive: true });
rmSync('demo/app/_locales', { recursive: true, force: true });
for (const f of readdirSync('demo/app').filter((x) => x.endsWith('.html'))) {
  const p = `demo/app/${f}`;
  writeFileSync(p, readFileSync(p, 'utf8').replace('<script src="i18n.js"></script>', '<script src="../version.js"></script>\n  <script src="../shim.js"></script>\n  <script src="i18n.js"></script>'));
}
writeFileSync('demo/version.js', `var HRAZ_VERSION = '${base.version}';\n`);
// version.json: hrot.org/projects.html reads it. A new version is dated today and marked as on its way to the stores;
// once the stores have it, set "state" to "in-store" by hand and take the state out of the footer in index.html.
{
  let vj = {}; try { vj = JSON.parse(readFileSync('version.json', 'utf8')); } catch {}
  if (vj.version !== base.version) Object.assign(vj, { version: base.version, state: 'store-pending', updated: new Date().toISOString().slice(0, 10) });
  // facts: the numbers hrot.org writes about Hraz, counted from the code so they never go stale
  { const ctx = { window: {}, self: {}, console, navigator: {} }; vm.createContext(ctx);
    vm.runInContext(readFileSync('src/shared.js', 'utf8') + ';this.__f = { woods: WOODS.length, decorations: DECOS.length, stages: LEVELS.length };', ctx);
    vj.facts = ctx.__f; }
  writeFileSync('version.json', JSON.stringify({ name: 'Hraz', url: 'https://hraz.hrot.org/', code: 'https://github.com/qrust44/hraz', ...vj }, null, 2) + '\n');
}
// Web: ke skriptům a stylům otisk obsahu (?v=…), aby prohlížeč po nasazení nevzal starou verzi z mezipaměti
// (nová stránka se starým shared.js = stránka spadne a nic se nevykreslí).
const stamp = (page) => {
  const html = readFileSync(page, 'utf8').replace(/(src|href)="([^"?#:]+\.(?:js|css))(?:\?v=[0-9a-f]+)?"/g, (m, attr, rel) => {
    let body; try { body = readFileSync(join(dirname(page), rel)); } catch { return m; }
    return `${attr}="${rel}?v=${createHash('sha1').update(body).digest('hex').slice(0, 8)}"`;
  });
  writeFileSync(page, html);
};
for (const page of ['index.html', 'privacy.html', 'demo/index.html', ...readdirSync('demo/app').filter((x) => x.endsWith('.html')).map((f) => `demo/app/${f}`)]) stamp(page);
console.log('✓ demo/');
