const { chromium } = require('playwright');
const fs = require('fs');
const D = __dirname, HRAZ = require('path').resolve(__dirname, '..', '..'), W = D + '/work';
const T = {
  en: {
    dash: ['Build a dam out of focus', 'Every minute of focus is a log. Watch your dam grow from a single log into a whole waterworks.'],
    woods: ['Collect 22 woods and 40 decorations', 'From willow to lava and diamond, plus a few secret ones. Scenes, flags, animals and northern lights for your dam.'],
    pop: ['Focus in one click', 'Pick how long, press start, and the distracting sites stay closed until you are done.'],
    tile: 'Build a dam against distraction.',
  },
  cs: {
    dash: ['Postav si hráz ze soustředění', 'Každá minuta soustředění je jedna kláda. Hráz roste od jediné klády až po celé vodní dílo.'],
    woods: ['Sbírej 22 dřev a 40 dekorací', 'Od vrby po lávu a diamant, k tomu pár tajných. Prostředí, vlajky, zvířata a polární záře pro tvou hráz.'],
    pop: ['Soustředění na jedno kliknutí', 'Vyber, jak dlouho, zmáčkni start a rozptylující weby zůstanou zavřené, dokud nebudeš hotový(á).'],
    tile: 'Postav si hráz proti rozptýlení.',
  },
};
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  for (const L of ['en', 'cs']) {
    const raw = `file://${W}/raw-${L}/`, out = `${HRAZ}/store/${L}/`;
    fs.mkdirSync(out, { recursive: true });
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    const shot = async (name, params) => {
      await p.goto(`file://${D}/frame.html?` + new URLSearchParams(params)); await p.waitForTimeout(900);
      await p.screenshot({ path: out + name, clip: { x: 0, y: 0, width: 1280, height: 800 } });
    };
    const t = T[L];
    fs.copyFileSync(`${W}/raw-${L}/gate-breath.png`, out + '1-breathe.png');
    await shot('2-dam.png', { title: t.dash[0], sub: t.dash[1], img: raw + 'dash-home.png' });
    fs.copyFileSync(`${W}/raw-${L}/gate-decide.png`, out + '3-decide.png');
    await shot('4-collection.png', { title: t.woods[0], sub: t.woods[1], img: raw + 'build-woods.png' });
    await shot('5-focus.png', { k: 'side', title: t.pop[0], sub: t.pop[1], img: raw + 'popup.png' });
    fs.copyFileSync(`${W}/raw-${L}/game.png`, out + '6-mini-game.png');
    await p.setViewportSize({ width: 440, height: 280 });
    await p.goto(`file://${D}/frame.html?` + new URLSearchParams({ k: 'tile', sub: t.tile })); await p.waitForTimeout(1200);
    await p.screenshot({ path: out + 'promo-440x280.png', clip: { x: 0, y: 0, width: 440, height: 280 } });
    await p.close();
  }
  await b.close();
})();
