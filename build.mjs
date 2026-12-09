// Sestaví rozšíření pro Chrome (a Edge, Operu, Brave) i Firefox do složky dist/ a zabalí je do .zip.
import { readFileSync, writeFileSync, rmSync, mkdirSync, cpSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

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
  writeFileSync(p, readFileSync(p, 'utf8').replace('<script src="i18n.js"></script>', '<script src="../shim.js"></script>\n  <script src="i18n.js"></script>'));
}
writeFileSync('demo/version.js', `var HRAZ_VERSION = '${base.version}';\n`);
console.log('✓ demo/');
