// Nafotí obrazovky rozšíření s ukázkovými daty (pro obchody). Použití: node store-cap.cjs en|cs
const HRAZ = require('path').resolve(__dirname, '..', '..');
const WORK = require('path').join(__dirname, 'work');
const { chromium } = require('playwright');
const ext = HRAZ + '/dist/chrome';
const LANG = process.argv[2] || 'en';
const out = WORK + `/raw-${LANG}/`;
require('fs').mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', headless: true,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`], viewport: { width: 1200, height: 620 } });
  const errors = [];
  ctx.on('page', p => p.on('pageerror', e => errors.push(p.url().split('/').pop() + ': ' + e.message)));
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const id = sw.url().split('/')[2]; const X = (p) => `chrome-extension://${id}/${p}`;
  await sleep(1200);
  for (const p of ctx.pages()) if (p.url().includes('welcome')) await p.close();
  await sw.evaluate(async (LANG) => {
    const st = await loadAll();
    const c = st.config;
    c.onboarded = true; c.settings.lang = LANG; c.settings.dailyGoal = 60;
    const cs = LANG === 'cs';
    c.groups = [
      newGroup(cs ? 'Sociální sítě' : 'Social media', 'social', ['instagram.com', 'tiktok.com', 'facebook.com'], 'pause'),
      newGroup(cs ? 'Video' : 'Video', 'video', ['youtube.com', 'twitch.tv'], 'limit'),
      newGroup(cs ? 'Zprávy' : 'News', 'news', ['bbc.com', 'reddit.com'], 'nudge'),
      newGroup(cs ? 'Hry' : 'Games', 'custom', ['9gag.com'], 'block'),
    ];
    c.groups[1].limitMin = 45;
    const s = st.stats;
    const ids = c.groups.map((g) => g.id);
    const vals = [[18, 95], [45, 95], [30, 70], [38, 130], [25, 120], [40, 65], [22, 75]];
    for (let i = 29; i >= 0; i--) {
      const x = new Date(); x.setDate(x.getDate() - i);
      const v = vals[i % 7];
      s.days[dayKey(x)] = { distract: v[0], focus: v[1], resisted: 6, opened: 4, blocked: 7, sessions: 2, rewarded: 6,
        usage: { [ids[0]]: Math.round(v[0] * 0.5), [ids[1]]: Math.round(v[0] * 0.4), [ids[2]]: 5 }, opens: { [ids[0]]: 3, [ids[1]]: 2 }, ext: {}, extN: {},
        intents: { message: 2, find: 1, rest: i % 3 ? 1 : 0, bored: 3, skip: 1 }, intentsG: { [ids[0]]: { message: 2, bored: 3, skip: 1 }, [ids[1]]: { rest: 1, find: 1 } } };
    }
    s.stars = 26000; s.sessionsDone = 48; s.longest = 95;
    s.achTier = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, achievementState(a, s, 60).tier]));
    await chrome.storage.local.set({ config: c, stats: s });
  }, LANG);
  await sleep(800);
  const nav = async (p, url) => { await p.goto(url, { timeout: 5000 }).catch(() => {}); await sleep(500); };
  // 1) brána: dýchání a rozhodnutí
  const ig = await ctx.newPage();
  await ig.setViewportSize({ width: 1280, height: 800 });
  await nav(ig, 'https://www.instagram.com/');
  await sleep(1600); await ig.screenshot({ path: out + 'gate-breath.png' });
  await ig.evaluate(() => { phase = 'decide'; clearInterval(breathTimer); renderDecide(); });
  await sleep(900);
  await ig.click('[data-i="bored"]').catch(() => {}); await sleep(500);
  await ig.$eval('#mins', (r) => { r.value = 7; r.dispatchEvent(new Event('input')); });
  await sleep(400); await ig.screenshot({ path: out + 'gate-decide.png' });
  // 2) přehled
  const d = await ctx.newPage();
  await d.goto(X('dashboard.html')); await sleep(2500);
  await d.screenshot({ path: out + 'dash-home.png' });
  await d.evaluate(() => document.getElementById('kpis').scrollIntoView({ block: 'start' })); await sleep(600);
  await d.screenshot({ path: out + 'dash-stats.png' });
  await d.evaluate(() => document.getElementById('whySec').scrollIntoView({ block: 'center' })); await sleep(600);
  await d.screenshot({ path: out + 'dash-why.png' });
  // 3) stavba: dřeva a dekorace
  await d.goto(X('dashboard.html#stavba')); await sleep(2500);
  await d.screenshot({ path: out + 'build-top.png' });
  await d.evaluate(() => { const el = document.querySelectorAll('#woods .woodc')[16]; el.scrollIntoView({ block: 'start' }); scrollBy(0, -20); }); await sleep(700);
  await d.screenshot({ path: out + 'build-woods.png' });
  await d.evaluate(() => { const el = document.getElementById('decos'); el.scrollIntoView({ block: 'start' }); scrollBy(0, -60); }); await sleep(700);
  await d.screenshot({ path: out + 'build-decos.png' });
  // 4) popup
  const pop = await ctx.newPage();
  await pop.setViewportSize({ width: 560, height: 760 });
  await pop.goto(X('popup.html')); await sleep(1800);
  const box = await pop.evaluate(() => { const b = document.body.getBoundingClientRect(); return { w: Math.ceil(b.width), h: Math.ceil(document.body.scrollHeight) }; });
  await pop.screenshot({ path: out + 'popup.png', clip: { x: 0, y: 0, width: box.w, height: Math.min(760, box.h) } });
  // 5) limit + minihra
  await sw.evaluate(async () => { const s = (await chrome.storage.local.get('stats')).stats; const c = (await chrome.storage.local.get('config')).config; s.days[dayKey()].usage[c.groups[1].id] = 45; await chrome.storage.local.set({ stats: s }); });
  const yt = await ctx.newPage();
  await yt.setViewportSize({ width: 1280, height: 800 });
  await nav(yt, X('gate.html#https://www.youtube.com/')); await sleep(1500);   // the page Hraz redirects to, so no network is needed
  await yt.screenshot({ path: out + 'gate-limit.png' });
  await yt.click('#playBtn'); await sleep(300);
  await yt.evaluate(() => { const el = document.getElementById('game'); el.innerHTML = ''; GAME_IMPL.dots(el, () => {}, 2); pxSet(document.getElementById('gTitle'), t('gm.dots')); document.getElementById('gLead').textContent = t('gm.dots.d'); });
  await sleep(500);
  for (const n of ['0', '1', '2']) await yt.click(`.gdot[data-n="${n}"]`).catch(() => {});
  await sleep(4000); await yt.screenshot({ path: out + 'game.png' });
  console.log(LANG, 'errors', errors);
  await ctx.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
