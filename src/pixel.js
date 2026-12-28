/* Hraz – pixel art pro stránky: pixelové nadpisy, bobří hráz a průřezy dřev. Všechno se kreslí do canvasu. */
/* eslint-disable no-unused-vars */

/* ---------- pomocné ---------- */
function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hash2(x, y) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function mixRgb(a, b, k) { return a.map((v, i) => Math.round(v + (b[i] - v) * k)); }
function shadeRgb(c, amt) { return c.map((v) => Math.max(0, Math.min(255, v + amt))); }
function u32([r, g, b], a = 255) { return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0; }
function hexU32(h) { return u32(hexRgb(h)); }

/* =====================================================================
   Pixelové nadpisy. Text se vykreslí písmem Titan One v malém rozlišení,
   bez vyhlazení, se světlou horní hranou, tmavší spodní třetinou a stínem.
   Pak se zvětší celými násobky, takže je to čistý pixel art i s háčky.
   ===================================================================== */
var PX_SEL = 'h1, h2, .ph';
const PX_FONT = 'Titan';
let pxReady = false;
const pxObserver = 'ResizeObserver' in globalThis ? new ResizeObserver((es) => es.forEach((e) => pxRender(e.target))) : null;
// nové nadpisy vložené skriptem se vykreslí samy
let pxQueued = false;
new MutationObserver(() => {
  if (pxQueued || !pxReady) return;
  pxQueued = true;
  queueMicrotask(() => { pxQueued = false; pxAll(); });
}).observe(document.documentElement, { childList: true, subtree: true });
(document.fonts ? Promise.all([
  document.fonts.load(`32px ${PX_FONT}`, 'Hraz 0123456789'),
  document.fonts.load(`32px ${PX_FONT}`, 'ěščřžýáíéůúťďňĚŠČŘŽÝÁÍÉŮÚŤĎŇ'),
]).catch(() => {}) : Promise.resolve()).then(() => { pxReady = true; pxAll(); });

function pxAll(root = document) {
  root.querySelectorAll(PX_SEL).forEach((el) => {
    if (pxObserver && !el._pxObs) { pxObserver.observe(el); el._pxObs = true; }
    pxRender(el);
  });
}
function pxSet(el, text) {
  if (!el) return;
  el.dataset.text = text;
  if (!pxReady) { el.textContent = text; return; }
  pxRender(el);
}

function innerW(e) { if (!e) return 0; const c = getComputedStyle(e); return e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); }
// Šířka prvku se řídí jeho obsahem (ne místem v rodiči)?
function shrinkWrap(el, cs) {
  if (/absolute|fixed/.test(cs.position) || /^inline/.test(cs.display) || cs.float !== 'none') return true;
  const pd = el.parentElement && getComputedStyle(el.parentElement).display;
  return /flex|grid/.test(pd || '');
}
function pxRender(el) {
  if (!pxReady || !el.isConnected) return;
  const text = el.dataset.text ?? (el.dataset.text = el.textContent.trim());
  const cs = getComputedStyle(el);
  const nowrap = cs.whiteSpace === 'nowrap' || el.hasAttribute('data-nowrap');
  if (!nowrap && el.clientWidth === 0) return; // skryté – vykreslí se, až bude vidět
  const size = parseFloat(cs.fontSize);
  const p = +el.dataset.p || (size >= 150 ? 4 : size >= 90 ? 3 : size >= 48 ? 2 : 1); // do 48 px jemné pixely, ať se písmena nelepí
  let fs = Math.max(8, Math.round(size / p));
  const maxW = nowrap ? 1e9 : Math.max(24, Math.floor(el.clientWidth / p));
  // nezalamovaný blok s data-fit (čísla v kartách) se smí zmenšit, ale nesmí přetéct ze své šířky
  // zalamovaný text: když se prvek šířkou přizpůsobuje textu, měří se šířka rodiče (jinak by se zmenšoval pořád dál)
  const fitW = nowrap ? (el.hasAttribute('data-fit') && el.clientWidth ? Math.max(24, Math.floor(el.clientWidth / p)) : 0)
    : shrinkWrap(el, cs) ? Math.max(maxW, Math.floor(innerW(el.parentElement) / p)) : maxW;
  const key = [text, fs, p, maxW, fitW, cs.color, cs.textAlign, el.dataset.shadow].join('|');
  if (el._pxKey === key) return;
  el._pxKey = key;

  // Kreslí se ve čtyřnásobném rozlišení po písmenech (s mezerou mezi nimi), tahy se o kousek ztenčí
  // a pak se to zmenší na cílovou mřížku. Písmena tak nesplývají a nejsou tak tlustá.
  const PC = globalThis.PXC || {};
  const S = PC.S || 4;
  const hc = document.createElement('canvas');
  const x = hc.getContext('2d', { willReadFrequently: true });
  let sp = Math.max(1, Math.round(fs * S * (PC.sp ?? 0.07)));
  x.font = `${fs * S}px ${PX_FONT}`;
  const cw = (ch) => x.measureText(ch === 'í' ? 'ı' : ch).width;
  const lineW = (l) => [...l].reduce((a, ch) => a + cw(ch), 0) + sp * Math.max(0, [...l].length - 1);
  // slovo širší než řádek (úzký mobil) nebo nezalamovaný text širší než blok: písmo se zmenší, ať se vejde
  if (fitW) {
    const ww = nowrap ? lineW(text) : Math.max(...text.split(/\s+/).map(lineW)), room = (fitW - 3) * S;
    if (ww > room) {
      fs = Math.max(8, Math.floor(fs * room / ww));
      sp = Math.max(1, Math.round(fs * S * (PC.sp ?? 0.07)));
      x.font = `${fs * S}px ${PX_FONT}`;
    }
  }
  const font = x.font;
  const lines = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    const tryS = cur ? `${cur} ${w}` : w;
    if (cur && lineW(tryS) > (maxW - 3) * S) { lines.push(cur); cur = w; } else cur = tryS;
  }
  if (cur || !lines.length) lines.push(cur);
  const ms = lines.map((l) => x.measureText(l || ' '));
  const lh = Math.round(fs * (+el.dataset.lh || 1.08)) * S;
  const asc = Math.ceil(Math.max(...ms.map((m) => m.actualBoundingBoxAscent)) / S) * S;
  const desc = Math.ceil(Math.max(0, ...ms.map((m) => m.actualBoundingBoxDescent)) / S) * S;
  const widths = lines.map((l) => Math.ceil(lineW(l)));
  const W = Math.ceil((Math.max(...widths) + 8) / S), H = Math.ceil((asc + (lines.length - 1) * lh + desc + 8) / S);
  hc.width = W * S; hc.height = H * S;
  x.font = font; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
  const align = cs.textAlign;
  const xh = x.measureText('x').actualBoundingBoxAscent;
  // číslice kreslíme ještě zvlášť, ať jim zůstanou díry (8, 0, 6, 9); písmena mají plná bříška
  const hasDig = /\d/.test(text);
  const dc = hasDig ? document.createElement('canvas') : null, dx2 = dc?.getContext('2d', { willReadFrequently: true });
  if (dc) { dc.width = W * S; dc.height = H * S; dx2.font = font; dx2.fillStyle = '#fff'; dx2.textBaseline = 'alphabetic'; }
  lines.forEach((l, i) => {
    let xx = align === 'center' ? Math.round((W * S - widths[i]) / 2) : align === 'right' || align === 'end' ? W * S - 4 - widths[i] : 2;
    const by = 2 + asc + i * lh;
    for (const ch of l) {
      const w = cw(ch);
      if (ch === 'í') {
        // Titan One má „í“ jen s tečkou; čárku dokreslíme, ať je čeština čitelná
        x.fillText('ı', xx, by);
        const cx = xx + w / 2, top = by - xh - fs * S * 0.07, f = fs * S;
        x.beginPath();
        x.moveTo(cx - f * 0.11, top); x.lineTo(cx + f * 0.03, top);
        x.lineTo(cx + f * 0.19, top - f * 0.21); x.lineTo(cx + f * 0.03, top - f * 0.21);
        x.fill();
      } else {
        x.fillText(ch, xx, by);
        if (dc && ch >= '0' && ch <= '9') dx2.fillText(ch, xx, by);
      }
      xx += w + sp;
    }
  });
  const HW = W * S, src = x.getImageData(0, 0, HW, H * S).data;
  const hi1 = new Uint8Array(HW * H * S);
  for (let i = 0; i < hi1.length; i++) hi1[i] = src[i * 4 + 3] > 110 ? 1 : 0;
  // díry číslic: prázdná místa uvnitř číslice, kam se nedá dojít zvenku
  let hole = null;
  if (dc) {
    const dd = dx2.getImageData(0, 0, HW, H * S).data, N = HW * H * S;
    const out = new Uint8Array(N), st = [];
    for (let i = 0; i < N; i++) if (dd[i * 4 + 3] > 110) out[i] = 2; // inkoust číslice
    for (let X = 0; X < HW; X++) st.push(X, (H * S - 1) * HW + X);
    for (let Y = 0; Y < H * S; Y++) st.push(Y * HW, Y * HW + HW - 1);
    while (st.length) {
      const i = st.pop();
      if (out[i]) continue;
      out[i] = 1;
      const X = i % HW;
      if (X > 0) st.push(i - 1); if (X < HW - 1) st.push(i + 1);
      if (i >= HW) st.push(i - HW); if (i < N - HW) st.push(i + HW);
    }
    hole = out; // 0 = díra
  }
  const ink = new Uint8Array(W * H);
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    let n = 0;
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
      const X = xx * S + dx, Y = yy * S + dy, i = Y * HW + X;
      // lehké ztenčení: pixel se počítá, jen když je plný i vlevo
      if (hi1[i] && X >= (PC.er || 2) && [...Array(PC.er || 2)].every((_, k) => hi1[i - k - 1])) n++;
    }
    let hl = false;
    if (hole) for (let dy = 0; dy < S && !hl; dy++) for (let dx = 0; dx < S; dx++) if (hole[(yy * S + dy) * HW + xx * S + dx] === 0) { hl = true; break; }
    ink[yy * W + xx] = n >= (PC.th || 9) && !hl ? 1 : 0;
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const cx2 = c.getContext('2d');
  const ascL = asc / S, lhL = lh / S;

  const m = cs.color.match(/[\d.]+/g) || [232, 240, 248];
  const base = m.slice(0, 3).map(Number);
  const hi = mixRgb(base, [255, 255, 255], 0.6);
  const lo = mixRgb(base, hexRgb(el.dataset.low || '#2c6aa8'), 0.3);
  const sh = hexRgb(el.dataset.shadow || '#010409');
  const out = cx2.createImageData(W, H);
  const d = out.data;
  const put = (i, c) => { d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; };
  const lowFrom = Math.round(fs * 0.24); // spodní pruh písmen
  for (let yy = 0; yy < H; yy++) {
    const li = Math.max(0, Math.min(lines.length - 1, Math.floor((yy - 1 - ascL + lhL * 0.75) / lhL)));
    const baseY = 1 + ascL + li * lhL;
    for (let xx = 0; xx < W; xx++) {
      const i = yy * W + xx;
      if (ink[i]) {
        const above = yy > 0 && ink[i - W];
        put(i, !above ? hi : yy > baseY - lowFrom ? lo : base);
      } else if ((yy > 0 && ink[i - W]) || (yy > 0 && xx > 0 && ink[i - W - 1])) {
        put(i, sh);
      }
    }
  }
  cx2.putImageData(out, 0, 0);
  c.className = 'pxt';
  c.setAttribute('aria-hidden', 'true');
  c.style.width = `${W * p}px`;
  c.style.height = `${H * p}px`;
  c.style.transform = `translate(${-p}px, ${-p}px)`;
  const sr = document.createElement('span');
  sr.className = 'sr';
  sr.textContent = text;
  el.replaceChildren(c, sr);
}

/* =====================================================================
   Hráz z klád. Klády leží napříč řekou, takže z boku jsou vidět jejich
   čela, naskládaná do vazby jako hranice dřeva. Každá je z některého
   odemčeného dřeva. S dalšími stupni přibudou kůly, lávka, zábradlí,
   dekorace podle výběru. Nad hrází vysoká voda, pod ní klidná a průsak.
   ===================================================================== */
const DC_BASE = {
  sky: ['#010206', '#01040a', '#020610', '#030916', '#050d1e', '#071327'],
  star: ['#5f86b3', '#9fc3e8', '#dceaf7'],
  moon: ['#e3ecf5', '#b9cadb', '#8ea5bd'],
  far: '#050e1a', far2: '#071525', bank: '#030a13',
  water: ['#9ad6ff', '#56a6e6', '#3685cc', '#2a70b6', '#215d9f', '#1a4c88', '#143e72', '#10325f', '#0c274d', '#081d3c', '#06162f'],
  mud: ['#120c08', '#18100a', '#1f150e', '#271a11'],
  plaster: ['#3b2a1c', '#4a3524', '#5a422c', '#6b5036'],
  rock: ['#151a22', '#232a35', '#323b48', '#46515f', '#5c6879'],
  bed: ['#04070b', '#080d13', '#0d141d', '#141d28'],
  foam: '#cfe9ff',
  cloud: '#8aa0bb', stars: 1,
};
// Prostředí (odemykají se jako dekorace): jiná obloha, voda a krajina. Noc je výchozí.
const SCENE_PAL = {
  night: {},
  dawn: {
    sky: ['#1d1b3f', '#2e2454', '#4a2d63', '#73386b', '#a64d6e', '#d9776a'], stars: 0.3,
    moon: ['#fff3e6', '#f5c6a8', '#d99c86'], far: '#1a1530', far2: '#231a3b', bank: '#140f24', cloud: '#f2b8b0',
    water: ['#ffd8c8', '#eaa6aa', '#bd83a0', '#8e6c9c', '#6c5c94', '#524e88', '#3e417a', '#2f3569', '#242a58', '#1b2048', '#131838'], foam: '#ffe9de',
  },
  winter: {
    sky: ['#020611', '#040b1b', '#071228', '#0b1a36', '#112446', '#183058'], stars: 1.3, snow: true,
    moon: ['#f4f9ff', '#cddff0', '#a3bbd4'], far: '#5f7893', far2: '#8aa2bb', bank: '#3f5672', cloud: '#c9d8e8',
    water: ['#eaf8ff', '#ace0f4', '#80c4e2', '#62a9d0', '#4c91be', '#3c7aa8', '#306592', '#26527b', '#1d4165', '#163250', '#10263e'], foam: '#ffffff',
  },
  sunset: {
    sky: ['#2a1240', '#4a1a4f', '#7a2550', '#b23c4a', '#e0623f', '#f59a45'], stars: 0.15,
    moon: ['#ffe9a0', '#ffc155', '#f39a3c'], far: '#2a0f22', far2: '#3a1428', bank: '#1f0a18', cloud: '#ffb58a',
    water: ['#ffd590', '#f6a06c', '#cb6a6f', '#9c5276', '#7c4473', '#5f396b', '#4b305f', '#3b2751', '#2d1f43', '#221735', '#170f28'], foam: '#ffe6bd',
  },
  lagoon: {
    sky: ['#05021a', '#0a0530', '#140a45', '#1e1060', '#2a1878', '#3a2290'],
    moon: ['#f4efff', '#cfc0f2', '#a290d4'], far: '#120a3a', far2: '#1a0f48', bank: '#0b0726', cloud: '#a99ee0',
    water: ['#c2fff6', '#62ebdb', '#2fcac2', '#1ca9ac', '#148c98', '#0f7384', '#0b5d70', '#084a5c', '#063a4a', '#052c3a', '#031f2b'], foam: '#e8fffb',
  },
  blood: {
    sky: ['#080104', '#120206', '#1c030a', '#2a050f', '#3a0814', '#4d0c1a'], stars: 0.8, star: ['#7a3a4a', '#c47080', '#ffd0d8'],
    moon: ['#ff6a55', '#d83c30', '#9e2420'], far: '#14030a', far2: '#1e050e', bank: '#0c0206', cloud: '#a04050',
    water: ['#ffa596', '#d6645f', '#ad454e', '#8d3443', '#722a3b', '#5c2133', '#481a2b', '#381423', '#2a0f1b', '#1d0a14', '#13050c'], foam: '#ffd6cf',
  },
  // Polární noc (nejvzácnější): přes celé nebe vlní velká polární záře, voda ji zrcadlí do zelena.
  aurora: {
    sky: ['#01040a', '#020911', '#03101b', '#051825', '#072130', '#0a2a3a'], stars: 1.5, aurora: true, star: ['#5f8fa3', '#a8e0d8', '#eafff8'],
    moon: ['#eafff6', '#bfe8da', '#8fc4b4'], far: '#0a1d27', far2: '#1f3f4c', bank: '#071722', cloud: '#7fd8bc',
    water: ['#9ff0d4', '#5cc9aa', '#3aa494', '#2a8784', '#1f6e72', '#185a63', '#134a55', '#0e3c48', '#0a303b', '#07242e', '#041a22'], foam: '#d8fff0',
  },
};
const PALS = {};
let DC, DCU, SKY_SET, TREE_SET;
// Přepne kreslení na paletu prostředí (jen na dobu kreslení jedné hráze, všechno je synchronní).
function usePal(id) {
  if (!SCENE_PAL[id]) id = 'night';
  let P = PALS[id];
  if (!P) {
    const dc = { ...DC_BASE, ...SCENE_PAL[id] }, dcu = {};
    for (const [k, v] of Object.entries(dc)) if (typeof v === 'string' || Array.isArray(v)) dcu[k] = Array.isArray(v) ? v.map(hexU32) : hexU32(v);
    P = PALS[id] = { id, dc, dcu, sky: new Set(dcu.sky), trees: new Set([dcu.far, dcu.far2]) };
  }
  DC = P.dc; DCU = P.dcu; SKY_SET = P.sky; TREE_SET = P.trees;
  return P;
}
usePal('night');
// Roční období podle data (severní polokoule). Mění jen výchozí noc; odemčená prostředí zůstávají, jak jsou.
function seasonNow(d = new Date()) { const m = d.getMonth(); return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn'; }
const SEASON_TREES = { autumn: ['#3b1a0c', '#4c2410', '#2d1709', '#55300f'], spring: ['#0b2219', '#0d281c'], summer: ['#06201a', '#082619'] };
const sceneOf = (deco) => (deco?.scene ? deco.scene.replace(/^scene-/, '') : 'night');

// Rozptýlení, která hráz zadržuje: ikonky notifikací plovoucí ve vodě nad hrází.
const DISTRACT = [
  { rows: ['.rr.rr.', 'rWrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], pal: { r: '#ff4d6d', W: '#ffc2cd' } },       // srdíčko
  { rows: ['.gggggg.', 'gbbwbbbg', 'gbbwwbbg', 'gbbwwwbg', 'gbbwwbbg', 'gbbwbbbg', '.gggggg.', '..g..g..'], pal: { g: '#8aa3bd', b: '#3a5f9e', w: '#ffffff' } }, // obrazovka s videem (obecná, bez značky)
  { rows: ['...y...', '..yYy..', '.yyyyy.', '.yyyyy.', 'yyyyyyy', '...d...'], pal: { y: '#ffc14d', Y: '#ffe9a8', d: '#c98a1f' } }, // zvoneček
  { rows: ['wwwwwww', 'wbwbwbw', 'wwwwwww', '.ww....', 'w......'], pal: { w: '#e8f0f8', b: '#2a78d6' } },                       // zpráva
  { rows: ['.rrr.', 'rrwrr', 'rrwrr', 'rrrrr', 'rrwrr', '.rrr.'], pal: { r: '#ff3b3b', w: '#ffffff' } },                                 // červený odznak
  { rows: ['....o..', 'ppppppp', 'ppwwwpp', 'pwwkwwp', 'ppwwwpp', 'ppppppp'], pal: { p: '#e4407a', o: '#ffb347', w: '#ffffff', k: '#3a1030' } }, // foťák
  { rows: ['..cccc', '..c..c', '..c..c', 'ccc.cc', 'ccc.cc'], pal: { c: '#5ee0e0' } },                                          // hudba
  { rows: ['oo.....', '.oooooo', '.oooooo', '..ooooo', '..o....', '..ooooo', '..w..w.'], pal: { o: '#ff9f43', w: '#ffe0b8' } },                                   // košík
  { rows: ['.vvvvvv.', 'vvwvvvrv', 'vwwwvrvv', 'vvwvvvvv', 'vv....vv'], pal: { v: '#8e6cff', w: '#ffffff', r: '#ff6b9a' } },   // ovladač
  { rows: ['...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '.yy.yy.', 'y.....y'], pal: { y: '#ffd84d' } },                         // hvězda
  { rows: ['...r...', '..rr...', '.rrr.r.', '.rryrr.', 'rryyyrr', '.ryyyr.'], pal: { r: '#ff6a2b', y: '#ffd34d' } },           // trend, oheň
  { rows: ['ggggggg', 'gwgggwg', 'ggwgwgg', 'gggwggg', 'ggggggg'], pal: { g: '#e8f0f8', w: '#8aa3bd' } },                       // e-mail
  { rows: ['ggggg', 'gbbbg', 'gbwbg', 'gbbbg', 'gbbbg', 'ggwgg'], pal: { g: '#cfd8e3', b: '#2a78d6', w: '#ffffff' } },           // mobil
  { rows: ['.ggg.', 'gGgGg', 'ggggg', 'g.g.g'], pal: { g: '#9be15d', G: '#1b3a10' } },                                         // hra
];
for (const sp of DISTRACT) sp.rgb = Object.fromEntries(Object.entries(sp.pal).map(([k, v]) => [k, hexRgb(v)]));

function damGeometry(W, H, opts) {
  const y0 = H - Math.max(3, Math.round(H * 0.07));
  // hotová hráz má mantinely: nejvýš asi dvě třetiny výšky a ani na široké obrazovce se neroztáhne přes celou šířku
  const hd = Math.round(y0 * 0.68);
  const cx = Math.round(W * (opts.cx || 0.6));
  const bl = Math.max(6, Math.min(cx - 3, hd * 1.6, W * 0.4));
  const br = Math.max(5, Math.min(W - cx - 8, hd * 1.05, W * 0.26));
  return { W, H, y0, hd, cx, bl, br, e: 2.9, horizon: Math.round(H * 0.46) };
}
// „vzdálenost“ od středu paty hráze; 1 = povrch hotové hráze
function damD(g, dx, dy) {
  const B = dx < 0 ? g.bl : g.br;
  return (Math.abs(dx / B) ** g.e + Math.abs(dy / g.hd) ** g.e) ** (1 / g.e);
}

// Klády ležící napříč řekou: z boku je vidět jen jejich čelo (kolečko s kůrou a letokruhy).
// Skládají se úhledně do vazby jako hranice dřeva: každá kláda leží na dvou pod sebou.
function damLogs(g) {
  const baseL = g.cx - g.bl * 0.9, baseR = g.cx + g.br * 0.9;
  // v úzkém okně menší klády, ať jich je v patě aspoň osm a hráz nevypadá jako domeček z karet
  const D = Math.max(5, Math.min(11, Math.round(g.H * 0.08), Math.floor((baseR - baseL) / 8))) | 1, r = (D - 1) / 2;
  const vy = Math.max(D - 1, Math.round(D * 0.87));
  const K = Math.max(1, Math.floor((g.hd - D) / vy) + 1);
  // úhledná hranice: každý řádek je o jednu kládu kratší a z obou stran ustoupí o půl klády,
  // takže okraje jsou pravidelné schody a nikde nechybí kus
  const N = Math.max(1, Math.floor((baseR - baseL) / D));
  // nízký široký lichoběžník: hřbet asi 60 % paty
  const topN = Math.min(N, Math.max(2, Math.round(N * 0.6)));
  const rows = Math.max(1, Math.min(K, N - topN + 1));
  const mid = (baseL + baseR) / 2, left = mid - (N * D) / 2;
  const rr = rng(4242 + g.W * 7 + g.H);
  const all = [];
  for (let k = 0; k < rows; k++) {
    const y = Math.round(g.y0 - r - k * vy);
    for (let j = 0; j < N - k; j++) {
      const xf = left + r + k * (D / 2) + j * D;
      const sup = k === 0 ? [] : [`${k - 1}:${j}`, `${k - 1}:${j + 1}`];
      // pořadí stavby: hráz roste jako zmenšenina té hotové, řádek po řádku, bez osamělých klád navrchu
      const sx = (Math.abs(xf - mid) + r + k * (D / 2)) / ((N * D) / 2), sy = (k + 1) / rows;
      all.push({ k, j, id: `${k}:${j}`, x: Math.round(xf), y, r, sup, w: rr(), key: Math.max(sx, sy) + rr() * 0.02 });
    }
  }
  // stavět od středu paty ven a nahoru, ale žádná kláda nesmí viset ve vzduchu
  all.sort((a, b) => a.key - b.key);
  const out = [], placed = new Set();
  while (all.length) {
    const ix = all.findIndex((L) => L.sup.every((q) => placed.has(q)));
    const [L] = all.splice(ix < 0 ? 0 : ix, 1);
    placed.add(L.id); out.push(L);
  }
  return { logs: out, D, r, vy, K: rows };
}
// Obyčejné klády, dokud žádné dřevo nemáš (nebo žádné nevybereš).
const PLAIN_WOODS = [
  { id: 'p0', bark: '#4a3221', core: '#b88a56', rings: 3 },
  { id: 'p1', bark: '#5a3c26', core: '#c69a66', rings: 3 },
  { id: 'p2', bark: '#3e2a1c', core: '#a87b4b', rings: 3 },
];
// Když si někdo v Stavbě odškrtne úplně všechna odemčená dřeva: klády s chybějící texturou
// (fialovo-černá šachovnice, jak ji znají hráči starých 3D her).
const MISSING_WOOD = [{ id: 'missing', missing: true, bark: '#000000', core: '#ff00dc', rings: 0 }];
const POST = ['#4a3423', '#6b4c32', '#2a1c12'].map(hexU32); // střed, světlo, stín
const PLANK = ['#8a6440', '#b48858', '#4e3522'].map(hexU32);
var DAM_CFG = null; // stránka sem dá config, ať hráz ví, ze kterých dřev stavět
function applyWoods(logs, total, only) {
  const got = only || (typeof WOODS === 'undefined' ? [] : buildWoods(DAM_CFG, total));
  // nic vybrané, přestože něco odemčené je = chybějící textura; bez odemčeného dřeva obyčejné klády
  const anyUnlocked = only ? true : typeof WOODS !== 'undefined' && WOODS.some((w) => total >= w.cost);
  const pool = got.length ? got : anyUnlocked ? MISSING_WOOD : PLAIN_WOODS;
  for (const L of logs) {
    const w = pool[Math.floor(L.w * pool.length)];
    if (L.wood !== w) { L.wood = w; L.px = null; }
  }
}
const FX_SPARK = { gem: '#ffffff', stars: '#ffffff', lava: '#ffd34d', void: '#b77dff', glass: '#8a6bd1' };
function damLogCount(set, logs) {
  const o = levelInfo(logs).overall, N = set.logs.length;
  return Math.max(1, Math.min(N, 1 + Math.round((N - 1) * Math.pow(o, 1.15))));
}
// Čelo klády: kůra, dřevo s letokruhem a dření, světlo zleva nahoře. Vrací [dx, dy, barva].
function logPixels(L) {
  if (L.px) return L.px;
  const w = L.wood, core = hexRgb(w.core), bark = hexRgb(w.bark), R = L.r + 0.45, out = [];
  if (w.missing) {
    // plochá šachovnice bez stínování, ať je hned poznat, že tu „něco chybí“
    const k = Math.max(1, Math.round(L.r * 0.75)), mag = u32([255, 0, 220]), blk = u32([0, 0, 0]);
    for (let dy = -L.r; dy <= L.r; dy++) for (let dx = -L.r; dx <= L.r; dx++) {
      if (Math.hypot(dx, dy) > R) continue;
      out.push([dx, dy, (Math.floor((dx + L.r) / k) + Math.floor((dy + L.r) / k)) % 2 ? blk : mag]);
    }
    return (L.px = out);
  }
  for (let dy = -L.r; dy <= L.r; dy++) for (let dx = -L.r; dx <= L.r; dx++) {
    const dist = Math.hypot(dx, dy);
    if (dist > R) continue;
    const f = dist / R, edge = dist > R - 1.05;
    let c;
    if (edge) c = shadeRgb(bark, dx + dy < 0 ? 16 : dx + dy > 1 ? -40 : -12);
    else {
      if (FX_PAL[w.id]) {
        // v hrázi stejný jednoduchý průřez jako běžné klády, jen z jiného materiálu
        const P = FX_PAL[w.id];
        c = hexRgb(P.b);
        if (L.r >= 3 && Math.abs(f - 0.52) < 0.11) c = hexRgb(P.line);
        if (dist < 0.6) c = hexRgb(P.pith);
        if (P.spark && hash2(L.x + dx, L.y + dy) < P.sparkP) c = hexRgb(P.spark);
      }
      else {
        c = core;
        if (L.r >= 3 && Math.abs(f - 0.52) < 0.11) c = shadeRgb(core, -36); // letokruh
        if (dist < 0.6) c = shadeRgb(core, -72);                           // dřeň
      }
      c = shadeRgb(c, Math.round(-(dx + dy) * (14 / Math.max(1, L.r))));
    }
    out.push([dx, dy, u32(c)]);
  }
  return (L.px = out);
}

function damBackground(g) {
  const { W, H } = g;
  const buf = new Uint32Array(W * H);
  const r = rng(77 + W);
  // nebe: pásy s rozpadem (dithering) na hranách
  const bandH = g.horizon / DC.sky.length;
  for (let y = 0; y < g.horizon; y++) {
    const f = y / bandH, b = Math.floor(f), frac = f - b;
    for (let x = 0; x < W; x++) {
      const up = frac > 0.75 && ((x + y) & 1) && b + 1 < DC.sky.length;
      buf[y * W + x] = DCU.sky[up ? b + 1 : b];
    }
  }
  // hvězdy
  for (let i = 0; i < W * g.horizon / 160 * DC.stars; i++) {
    const x = Math.floor(r() * W), y = Math.floor(r() * g.horizon * 0.8);
    buf[y * W + x] = DCU.star[r() < 0.8 ? 0 : r() < 0.7 ? 1 : 2];
  }
  // měsíc
  // v úzkém okně je vlevo nahoře popisek, měsíc proto vpravo
  const mx = g.narrow ? W - Math.round(H * 0.14) : Math.max(Math.round(H * 0.12), Math.round(Math.min(W * 0.42, g.cx - g.hd * 0.95))), my = Math.round(H * 0.15), mr = Math.max(3, Math.round(H * 0.055));
  for (let y = -mr; y <= mr; y++) for (let x = -mr; x <= mr; x++) {
    if (x * x + y * y > mr * mr + mr * 0.6) continue;
    const shade = (x + mr * 0.45) ** 2 + (y - mr * 0.3) ** 2 < (mr * 0.95) ** 2 ? 0 : x + y > mr * 0.6 ? 2 : 1;
    const X = mx + x, Y = my + y;
    if (X >= 0 && X < W && Y >= 0) buf[Y * W + X] = DCU.moon[shade];
  }
  g.moon = { x: mx, r: mr };
  // dvě řady jehličnanů na protějším břehu
  const trees = (base, col, hMin, hMax, step) => {
    let x = -Math.floor(r() * step);
    while (x < W + 6) {
      const h = hMin + Math.floor(r() * (hMax - hMin));
      for (let k = 0; k < h; k++) {
        const half = Math.floor(((k + 1) / h) * h * 0.32 + (k % 3 === 2 ? 1 : 0));
        const y = base - h + k;
        for (let xx = x - half; xx <= x + half; xx++) if (xx >= 0 && xx < W && y >= 0) buf[y * W + xx] = col;
      }
      x += step + Math.floor(r() * step);
    }
  };
  trees(g.horizon, DCU.far, 4, Math.max(6, H * 0.16), 4);
  trees(g.horizon + 2, DCU.far2, 6, Math.max(8, H * 0.22), 6);
  for (let y = g.horizon; y < g.y0; y++) for (let x = 0; x < W; x++) buf[y * W + x] = y < g.horizon + 2 ? DCU.far2 : DCU.bank;
  if (g.season) seasonBackground(buf, g, r);
  // dno s oblázky
  for (let y = g.y0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = hash2(x, y);
    buf[y * W + x] = DCU.bed[y === g.y0 ? 2 : n > 0.93 ? 3 : n > 0.6 ? 1 : 0];
  }
  return buf;
}

function damLayer(g, set, n, stage) {
  const { W } = g;
  const buf = new Uint32Array(W * g.H);
  const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y <= g.y0) buf[y * W + x] = c; };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, typeof c === 'function' ? c(x, y) : c); };
  const logs = set.logs.slice(0, n), r = set.r, D = set.D;
  if (!logs.length) return { buf, logsTop: g.y0, curD: 0, seep: null, logs, empty: true };
  const at = new Map(logs.map((L) => [L.id, L]));
  const gap = (x, y) => DCU.mud[hash2(x, y) > 0.75 ? 2 : 0];
  // tmavé mezery mezi kládami (jen uvnitř stavby)
  for (const L of logs) {
    if (at.has(`${L.k}:${L.j + 1}`)) rect(L.x, L.y - r + 1, L.x + D - 1, L.y + r - 1, gap);
    if (L.k > 0) rect(L.x - r, L.y, L.x + r, L.y + set.vy, gap);
  }
  // kameny u paty
  const row0 = logs.filter((L) => L.k === 0);
  const x0 = Math.min(...row0.map((L) => L.x)) - r, x1 = Math.max(...row0.map((L) => L.x)) + r;
  if (n > 3) {
    const rr = rng(5 + W);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const rw = 1 + Math.floor(rr() * Math.max(2, g.H / 26)), rh = Math.max(1, Math.round(rw * 0.7));
      const cx = Math.round(side < 0 ? x0 - 1 - rr() * 4 - rw : x1 + 1 + rr() * 4 + rw), cy = g.y0 - rh + 1;
      for (let y = -rh; y <= 0; y++) for (let x = -rw; x <= rw; x++) {
        if ((x / rw) ** 2 + (y / rh) ** 2 > 1) continue;
        const lit = x + y < -rw * 0.6 ? 4 : x + y < 0 ? 3 : x + y < rw * 0.5 ? 2 : 1;
        put(cx + x, cy + y, DCU.rock[(x / rw) ** 2 + (y / rh) ** 2 > 0.75 ? 0 : lit]);
      }
    }
  }
  for (const L of logs) for (const [dx, dy, c] of logPixels(L)) put(L.x + dx, L.y + dy, c);
  const logsTop = Math.min(...logs.map((L) => L.y - r));
  const topK = Math.max(...logs.map((L) => L.k));
  const topRow = logs.filter((L) => L.k === topK);
  const tl = Math.min(...topRow.map((L) => L.x)) - r, tr = Math.max(...topRow.map((L) => L.x)) + r;
  const post = (x, yb, h, pointed = true) => {
    for (let k = 0; k < h; k++) { put(x, yb - k, k === h - 1 ? POST[1] : POST[0]); if (!pointed || k < h - 1) put(x + 1, yb - k, POST[2]); }
  };
  const out = { buf, logsTop, curD: (g.y0 - logsTop) / g.hd, seep: null, tl, tr, x0, x1, stake: null, rail: null, logs };
  // kůly u paty drží spodní řadu
  if (stage >= 2) { const h = Math.min(D * 2 + 1, g.y0 - logsTop); post(x0 - 3, g.y0, h); post(x1 + 2, g.y0, h); out.stake = { x: x0 - 3, y: g.y0 - h + 1 }; }
  // lávka po hřebeni
  // lávka a zábradlí až na hřbetu aspoň ze čtyř klád, na úzké špičce by vypadaly přerostle
  const deckOk = topRow.length >= 4;
  let deckY = logsTop - 2;
  if (stage >= 3 && deckOk) {
    rect(tl - 3, deckY, tr + 3, deckY, PLANK[1]); rect(tl - 3, deckY + 1, tr + 3, deckY + 1, PLANK[0]);
    for (let x = tl - 3; x <= tr + 3; x += 4) put(x, deckY + 1, PLANK[2]);
  } else deckY = logsTop;
  // zábradlí
  if (stage >= 4 && deckOk) {
    for (let x = tl - 2; x <= tr + 2; x += 5) post(x, deckY - 1, 4, false);
    rect(tl - 2, deckY - 4, tr + 3, deckY - 4, POST[1]);
  }
  out.deckY = deckY; out.rail = stage >= 4 && deckOk ? deckY - 4 : null;
  // průsak po vzdušné straně
  if (stage >= 2 && topK >= 2) {
    const kk = Math.floor(topK * 0.4), row = logs.filter((L) => L.k === kk);
    out.seep = { x: Math.max(...row.map((L) => L.x)) + r + 1, y: row[0].y };
  }
  return out;
}

/**
 * Připojí scénu s hrází do elementu. Vrací { set(logs) }.
 * opts: p (velikost pixelu), h (výška v CSS px), intro (postavit od nuly), static (bez animace), key (paměť „už viděno“),
 * woods (pevný seznam dřev) a deco (pevné dekorace) – jen pro pískoviště v ukázce
 */
function mountDam(host, logs, opts = {}) {
  if (typeof document !== 'undefined' && document.documentElement.hasAttribute('data-calm')) opts = { ...opts, static: true };
  const p = opts.p || 3;
  const canvas = document.createElement('canvas');
  canvas.className = 'dam-c';
  canvas.setAttribute('role', 'img');
  host.replaceChildren(canvas);
  host.style.overflow = 'hidden'; // plátno se zaokrouhluje nahoru na celé pixely, ať nepřeteče
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const memKey = opts.key || 'hraz-dam-seen';
  let g, dset, bg, layer, layerN = -1, img, frame;
  let target = logs, shownN = 0, queue = [], dust = [], lastW = 0, raf = 0, last = 0;
  let fl = null, flT = 0; // plovoucí rozptýlení: dokud hráz nečouhá nad vodu, přeplavou ji

  function build() {
    const W = Math.max(48, Math.ceil(host.clientWidth / p)), H = Math.round((opts.h || 240) / p);
    lastW = host.clientWidth;
    canvas.width = W; canvas.height = H;
    canvas.style.width = `${W * p}px`; canvas.style.height = `${H * p}px`;
    g = damGeometry(W, H, opts);
    g.narrow = host.clientWidth < 480;
    dset = damLogs(g);
    bg = null;
    img = ctx.createImageData(W, H);
    frame = new Uint32Array(img.data.buffer);
    layerN = -1; queue = []; fl = null;
  }
  function label() { canvas.setAttribute('aria-label', `${levelInfo(target).name}: ${fmtLogs(target)}`); }

  function schedule(fromLogs) {
    const tN = damLogCount(dset, target);
    if (fromLogs != null) shownN = Math.min(tN, fromLogs < 0 ? 0 : damLogCount(dset, fromLogs));
    if (reduce || opts.static) { shownN = tN; queue = []; return; }
    if (tN < shownN) { shownN = tN; queue = []; return; }
    const queued = queue.length ? queue[queue.length - 1].i + 1 : shownN;
    if (tN <= queued) return;
    const maxAnim = opts.intro ? 900 : 70;
    if (!queue.length && tN - shownN > maxAnim) shownN = tN - maxAnim;
    const from = queue.length ? queued : shownN, k = tN - from;
    const stagger = opts.intro ? Math.max(6, Math.min(60, 5200 / k)) : Math.max(25, Math.min(170, 2600 / k));
    const t0 = Math.max(performance.now() + 250, queue.length ? queue[queue.length - 1].start + stagger : 0);
    for (let j = 0; j < k; j++) queue.push({ i: from + j, start: t0 + j * stagger });
  }

  function draw(now) {
    const { W, H } = g;
    const deco = opts.deco || (typeof chosenDecos === 'function' ? chosenDecos(DAM_CFG, target) : null);
    const scene = usePal(sceneOf(deco)).id;
    const season = scene === 'night' && DAM_CFG?.settings?.season !== false ? opts.season || seasonNow() : '';
    if (!bg || g.scene !== scene || g.season !== season) { g.season = season; bg = damBackground(g); g.scene = scene; }
    // klacky, které už dopadly
    while (queue.length && now >= queue[0].start + 380) {
      const q = queue.shift();
      shownN = q.i + 1;
      const s = dset.logs[q.i];
      if (dust.length < 40) for (let k = 0; k < 3; k++) dust.push({ x: s.x + (k - 1) * 2, y: s.y + s.r, t: now, vx: (k - 1) * 0.6 });
    }
    if (layerN !== shownN) {
      applyWoods(dset.logs, target, opts.woods);
      layer = damLayer(g, dset, shownN, levelInfo(target).index); layerN = shownN;
      layer.top = new Int16Array(W).fill(H); // nejvyšší pixel hráze v každém sloupci
      for (let i = 0; i < layer.buf.length; i++) if (layer.buf[i] && layer.top[i % W] === H) layer.top[i % W] = Math.floor(i / W);
    }
    frame.set(bg);
    if (DC.aurora) drawAurora(frame, g, now, 1);
    if (deco) drawSky(frame, g, deco.sky, now);
    const tick = Math.floor(now / 110); // voda se hýbe trhaně, jako ve staré hře
    // voda nad hrází
    const damTop = layer.logsTop;
    const yd = g.y0 - Math.max(3, Math.round(g.H * 0.09)); // klidná hladina pod hrází
    const yw = Math.min(yd, Math.round(damTop + Math.max(2, g.hd * layer.curD * 0.14)));
    const depth = g.y0 - yw, nb = DCU.water.length;
    for (let y = yw; y < g.y0; y++) {
      const dd = y - yw;
      const f = 1 + (dd / Math.max(1, depth)) * (nb - 2), b = Math.floor(f), frac = f - b;
      for (let x = 0; x <= g.cx; x++) {
        let c;
        if (dd === 0) c = ((x * 5 + tick) % 17) < 6 ? DCU.water[0] : DCU.water[1];
        else if (dd === 1 && ((x * 7 + tick * 3) % 19) < 2) c = DCU.foam;
        else if (dd === 1) c = ((x * 3 - tick) % 23) < 3 ? DCU.water[1] : DCU.water[2];
        else c = DCU.water[Math.min(nb - 1, b + (frac > 0.6 && ((x + y) & 1) ? 1 : 0))];
        frame[y * W + x] = c;
      }
    }
    // odraz měsíce
    if (g.moon && g.moon.x < g.cx) {
      for (let k = 0; k < Math.min(depth - 1, 7); k++) {
        const y = yw + 1 + k * 2; const w = Math.max(1, g.moon.r - k) + ((tick + k) % 3) - 1;
        for (let x = g.moon.x - w; x <= g.moon.x + w; x++) if (y < g.y0 && x >= 0 && ((x + k + tick) % 4)) frame[y * W + x] = DCU.water[k < 2 ? 0 : 1];
      }
    }
    // neklidná hladina: hřebínky vln nad čarou vody
    for (let x = 0; x <= g.cx; x++) if (yw > 0 && ((x * 7 + tick * 2) % 13) < 3) frame[(yw - 1) * W + x] = DCU.water[((x + tick) % 5) ? 1 : 0];
    // plovoucí rozptýlení (zadržená hrází)
    let leftEdge = g.cx; // kde návodní strana hráze protíná hladinu
    for (let x = 0, ry = Math.min(g.y0 - 1, yw + 1); x < g.cx; x++) if (layer.buf[ry * W + x]) { leftEdge = x; break; }
    const room = leftEdge - 6;
    if (room > 14 && !opts.calm && yw < yd) {
      const fr = rng(21);
      const drawSprite = (sp, sx, top, fade) => sp.rows.forEach((row, ry) => {
        const Y = top + ry;
        if (Y < 0 || Y >= g.y0) return;
        for (let rx = 0; rx < row.length; rx++) {
          const ch = row[rx], X = sx + rx;
          if (ch === '.' || X < 0 || X >= leftEdge) continue;
          let col = sp.rgb[ch];
          if (Y > yw) col = mixRgb(col, hexRgb(DC.water[Math.min(nb - 1, 3 + Math.floor((Y - yw) / 6))]), Math.min(0.8, fade + 0.35)); // pod hladinou
          frame[Y * W + X] = u32(col);
        }
      });
      // ponořené, pomalu je to táhne k hrázi
      const n2 = Math.min(4, Math.floor(room * Math.max(0, depth - 8) / 260));
      for (let k = 0; k < n2; k++) {
        const sp = DISTRACT[(k + 2) % DISTRACT.length], ph = fr() * 6.28, sp0 = fr();
        const sx = Math.round(((sp0 * room + now / 400 * (0.4 + fr() * 0.4)) % (room + 10)) - 8);
        const sy = Math.round(yw + 5 + fr() * (depth - 12) + Math.sin(now / 900 + ph));
        drawSprite(sp, sx, sy, 0.25 + 0.3 * ((sy - yw) / depth));
      }
    }
    // třpyt pod hladinou
    const sr = rng(3);
    for (let i = 0; i < g.cx / 9; i++) {
      const x = Math.floor(sr() * g.cx), y = yw + 3 + Math.floor(sr() * Math.max(1, depth - 4)), ph = Math.floor(sr() * 9);
      if (y < g.y0 && (tick + ph) % 9 < 2) frame[y * W + x] = DCU.water[2];
    }
    // potok pod hrází
    // klidná voda pod hrází: hladká hladina, pomalé odlesky, lekníny
    const slow = Math.floor(now / 700);
    for (let y = yd; y < g.y0; y++) for (let x = g.cx; x < W; x++) {
      const dd = y - yd;
      frame[y * W + x] = dd === 0 ? (((x + slow) % 31) < 4 ? DCU.water[0] : DCU.water[1]) : DCU.water[Math.min(nb - 1, 2 + dd)];
    }
    // hráz
    const lb = layer.buf;
    for (let i = 0; i < lb.length; i++) if (lb[i]) frame[i] = lb[i];
    // průsak mezi kládami na vzdušné straně
    if (layer.seep) {
      const xT = layer.seep.x, yT = layer.seep.y, fall = Math.max(2, yd - yT);
      for (let k = 0; k < 4; k++) {
        const y = yT + ((tick * 2 + k * Math.ceil(fall / 4)) % fall), x = xT + Math.floor((y - yT) / 6);
        if (x < W && y < yd && !layer.buf[y * W + x]) frame[y * W + x] = DCU.water[k % 2 ? 1 : 2];
      }
      for (let k = 0; k < 4; k++) { const x = xT + Math.floor(fall / 6) + k - 1; if (x < W && (tick + k) % 3) frame[yd * W + x] = DCU.foam; }
    }
    // vzácná dřeva se třpytí (láva žhne, vesmír bliká)
    for (let i = 0; i < shownN; i++) {
      const s = dset.logs[i];
      if (!s.wood?.fx || ((i * 13 + tick) % 17) > 1) continue;
      const x = s.x + ((i * 7) % 3) - 1, y = s.y + ((i * 5) % 3) - 1;
      if (x >= 0 && x < W && y >= 0 && y < H) frame[y * W + x] = hexU32(FX_SPARK[s.wood.fx]);
    }
    if (!layer.empty) drawDecos(frame, g, layer, deco, now, yw, yd, leftEdge);
    if (!opts.calm) drawFloaters(now, yw, yd, damTop, leftEdge);
    if (DC.snow) drawSnow(frame, g, now);
    else if (g.season) drawSeason(frame, g, now);
    // padající klacky
    for (const q of queue) {
      if (now < q.start) break;
      const k = Math.min(1, (now - q.start) / 380);
      const s = dset.logs[q.i];
      const oy = Math.round(-(1 - k * k) * (s.y + 12));
      for (const [dx, dy, c] of logPixels(s)) { const x = s.x + dx, y = s.y + dy + oy; if (x >= 0 && x < W && y >= 0 && y < H) frame[y * W + x] = c; }
    }
    // prach a cákance po dopadu
    dust = dust.filter((d) => now - d.t < 420);
    for (const d of dust) {
      const a = (now - d.t) / 420;
      const x = Math.round(d.x + d.vx * a * 6), y = Math.round(d.y - Math.sin(a * Math.PI) * 3);
      if (x >= 0 && x < W && y >= 0 && y < H) frame[y * W + x] = DCU.plaster[3];
    }
    ctx.putImageData(img, 0, 0);
    usePal('night');
  }

  // Ikonky rozptýlení plují zleva doprava. Hráz, která čouhá nad hladinu, je zastaví a hromadí se před ní;
  // nízkou hráz přeplavou po jejím hřbetu.
  function drawFloaters(now, yw, yd, damTop, leftEdge) {
    const { W } = g, nb = DCU.water.length;
    const blocked = yd - damTop >= 5;
    const bar = leftEdge - 2;
    const dt = flT ? Math.min(120, now - flT) : 0; flT = now;
    const pick = (r) => DISTRACT[Math.floor(r * DISTRACT.length)];
    // Kolik ikonek hráz zadrží, záleží na stupni: první nezastaví nic, další občas, velká skoro všechno.
    // I zadržená ikonka po chvíli přeteče přes hřbet (kromě té úplně největší hráze).
    const stage = levelInfo(target).index;
    const holdP = [0, 0.25, 0.45, 0.65, 0.8, 0.9, 1][stage] ?? 1;
    // hráz povyrostla: ikonky, které ji ještě nepřelezly, se rozhodují znovu podle nové velikosti
    if (fl && stage > (fl.stage ?? stage)) for (const f of fl) if (f.x + f.sp.rows[0].length < g.cx) { f.dec = false; f.over = false; f.sink = null; }
    if (fl) fl.stage = stage;
    if (!fl) {
      const fr = rng(21 + W), n = Math.max(3, Math.min(9, Math.round(W / 26)));
      // začínají jen před hrází: za hrází je čistá voda, ikonky se tam dostanou jen přes nízkou hráz
      fl = Array.from({ length: n }, (_, k) => ({ x: (k + fr() * 0.6) * (bar / n) - 10, sp: pick(fr()), ph: fr() * 6.28, v: 0.011 + fr() * 0.007, y: null, over: false, dec: false }));
    }
    const order = fl.slice().sort((a, b) => b.x - a.x);
    let lim = bar;
    for (const f of order) {
      const w = f.sp.rows[0].length;
      if (!f.dec && f.x + w > bar - 8) {
        f.dec = true;
        f.over = !blocked || f.x > bar - 3 || Math.random() >= holdP;
        f.until = now + (5000 + Math.random() * 14000) * (1 + holdP * 2);
      }
      // po chvíli zadržená ikonka buď přeteče přes hřbet, nebo (u velké hráze) nenápadně klesne ke dnu
      if (f.dec && !f.over && f.sink == null && now > f.until) { if (Math.random() < holdP) f.sink = 0; else f.over = true; }
      if (f.sink != null) f.sink += dt * 0.004;
      if (blocked && f.dec && !f.over) {
        f.x = Math.min(f.x + f.v * dt, lim - w);
        lim = f.x - 2 - (f.k = (f.k ?? Math.round(Math.random() * 2)));
      } else f.x += f.v * dt;
      if (f.x > W + 2 || f.sink > f.sp.rows.length + 4) { f.x = -w - 4 - Math.random() * 40; f.sp = pick(Math.random()); f.over = false; f.dec = false; f.sink = null; f.y = null; }
    }
    const lb = layer.buf, top = layer.top;
    for (const f of fl) {
      const sp = f.sp, w = sp.rows[0].length, h = sp.rows.length, sx = Math.round(f.x);
      const mid = sx + (w >> 1);
      const surf = mid <= g.cx ? yw : yd;
      // nízkou hráz přejede po jejím hřbetu
      let dSum = 0, dN = 0; // průměrná výška hráze pod ikonkou (jednotlivé trčící klacky nevadí)
      for (let X = Math.max(0, sx); X < Math.min(W, sx + w); X++) { dSum += Math.min(top[X], g.y0); dN++; }
      const dTop = dN ? Math.round(dSum / dN) : g.H;
      const want = f.sink != null ? surf - Math.ceil(h / 2) + f.sink : Math.min(surf - Math.ceil(h / 2) + Math.sin(now / 650 + f.ph), dTop - h);
      f.y = f.y == null ? want : f.y + (want - f.y) * Math.min(1, dt / 160);
      const ty = Math.round(f.y);
      // tmavý obrys nad hladinou, ať se ikonka neztratí ve vodě ani na pozadí
      const solid = (rx, ry) => rx >= 0 && ry >= 0 && rx < w && ry < h && sp.rows[ry][rx] !== '.';
      for (let ry = -1; ry <= h; ry++) for (let rx = -1; rx <= w; rx++) {
        if (solid(rx, ry) || !(solid(rx - 1, ry) || solid(rx + 1, ry) || solid(rx, ry - 1) || solid(rx, ry + 1))) continue;
        const X = sx + rx, Y = ty + ry;
        if (X < 0 || X >= W || Y < 0 || Y >= g.y0 || Y > (X <= g.cx ? yw : yd) || lb[Y * W + X]) continue;
        const i = Y * W + X, c = frame[i];
        frame[i] = u32(mixRgb([c & 255, (c >> 8) & 255, (c >> 16) & 255], [6, 12, 22], 0.62));
      }
      sp.rows.forEach((row, ry) => {
        const Y = ty + ry;
        if (Y < 0 || Y >= g.y0) return;
        for (let rx = 0; rx < w; rx++) {
          const ch = row[rx], X = sx + rx;
          if (ch === '.' || X < 0 || X >= W) continue;
          const sl = X <= g.cx ? yw : yd;
          if (Y > sl && lb[Y * W + X]) continue; // pod vodou je hráz vpředu
          let col = sp.rgb[ch];
          if (Y > sl) col = mixRgb(col, hexRgb(DC.water[Math.min(nb - 1, 3 + Math.floor((Y - sl) / 3))]), Math.min(0.9, 0.4 + (Y - sl) * 0.08));
          frame[Y * W + X] = u32(col);
        }
      });
    }
  }

  function loop(now) {
    raf = 0;
    if (!canvas.isConnected) return;
    if (Math.abs(host.clientWidth - lastW) >= p) { build(); schedule(target); }
    if (!document.hidden && now - last > 33) { last = now; draw(now); }
    if (!opts.static && onScreen) raf = requestAnimationFrame(loop);
  }
  // mimo obrazovku se nekreslí (šetří baterii), po návratu se pokračuje
  let onScreen = true;
  if (!opts.static && typeof IntersectionObserver === 'function') {
    new IntersectionObserver((es) => {
      onScreen = es[es.length - 1].isIntersecting;
      if (onScreen && !raf && canvas.isConnected) raf = requestAnimationFrame(loop);
    }).observe(host);
  }

  build();
  label();
  let seen = null;
  try { seen = localStorage.getItem(memKey); } catch { /* nic */ }
  const from = opts.intro ? -1 : opts.static || seen === null ? logs : Math.min(+seen, logs);
  schedule(from);
  if (!opts.intro && !opts.static) try { localStorage.setItem(memKey, String(logs)); } catch { /* nic */ }
  if (opts.static) draw(performance.now()); else raf = requestAnimationFrame(loop);

  return {
    refresh() { layerN = -1; if (opts.static) draw(performance.now()); },
    configure(o) { Object.assign(opts, o); layerN = -1; if (opts.static) draw(performance.now()); },
    set(v) {
      if (v === target) return;
      target = v; label();
      if (!opts.intro) try { localStorage.setItem(memKey, String(v)); } catch { /* nic */ }
      schedule();
      if (opts.static) draw(performance.now());
    },
  };
}

/* =====================================================================
   Dekorace hráze: vlajky, světla, zvířata, rostliny a obloha.
   Sprity jsou řádky znaků; '.' je průhledná, ostatní znaky jsou z palety.
   ===================================================================== */
const DSP = {
  'flag-blue': { rows: ['BBBBBB', 'bbbbbb', 'bbbbbb', 'BBBBBB'], pal: { B: '#2a70b6', b: '#7cc4ff' } },
  'flag-red': { rows: ['rrrrrr', 'wwwwww', 'rrrrrr', 'wwwwww'], pal: { r: '#e04848', w: '#f2f2f2' } },
  'flag-leaf': { rows: ['gggGggg', 'gGgGgGg', 'ggGGGgg', 'gggGggg'], pal: { g: '#2f8a4c', G: '#9be15d' } },
  'flag-check': { rows: ['wkwkwk', 'kwkwkw', 'wkwkwk', 'kwkwkw'], pal: { w: '#f2f2f2', k: '#1a1a1a' } },
  'flag-pirate': { rows: ['kkkkkk', 'kwwwwk', 'kwkkwk', 'kkwwkk', 'kwkkwk'], pal: { k: '#141414', w: '#f2f2f2' } },
  'flag-rainbow': { rows: ['rrrrrr', 'oooooo', 'yyyyyy', 'gggggg', 'bbbbbb'], pal: { r: '#ff5a6a', o: '#ff9f43', y: '#ffd166', g: '#6fd6a0', b: '#5aa8ff' } },
  'flag-star': { rows: ['nnnynnn', 'nnyyynn', 'yyyyyyy', 'nyyyyyn', 'nyynyyn'], pal: { n: '#1a2a5a', y: '#ffd34d' } },
  'flag-sun': { rows: ['bbbbbb', 'bbyybb', 'byyyyb', 'bbyybb'], pal: { b: '#4a90d9', y: '#ffd166' } },
  'flag-wave': { rows: ['BBBBBB', 'wbwbwb', 'bwbwbw', 'BBBBBB'], pal: { B: '#163f6e', b: '#2a70b6', w: '#bfe6ff' } },
  'flag-moon': { rows: ['nnnyynn', 'nnyynnn', 'nnyynwn', 'nnnyynn'], pal: { n: '#14244a', y: '#f2efc8', w: '#ffffff' } },
  'flag-fire': { rows: ['rrrrrr', 'rorrro', 'oyoroy', 'yyoyoy', 'yyyyyy'], pal: { r: '#c0302a', o: '#ff8c2a', y: '#ffd166' } },
  'flag-galaxy': { rows: ['vvvvvv', 'vwvvpv', 'vvpvvw', 'vpvvvv'], pal: { v: '#2a1a5e', p: '#b77dff', w: '#ffffff' } },
  'lamp-warm': { rows: ['..k..', '.kkk.', 'kyYyk', 'kYyYk', 'kyYyk', '.kkk.'], pal: { k: '#2a1c12', y: '#ffe28a', Y: '#e0a030' }, glow: '#ffd34d' },
  'lamp-blue': { rows: ['..k..', '.kkk.', 'kcCck', 'kCcCk', 'kcCck', '.kkk.'], pal: { k: '#1c2430', c: '#bfe6ff', C: '#3a8ad6' }, glow: '#7cc4ff' },
  torch: { rows: ['.f.', 'fFf', 'fFf', '.F.', 'kkk', '.k.'], pal: { f: '#ff9f43', F: '#ffe28a', k: '#4a3423' }, glow: '#ff9f43' },
  string: { rows: ['kkkkkkk', '.k.k.k.', '.r.y.g.'], pal: { k: '#2a1c12', r: '#ff5a6a', y: '#ffd166', g: '#6fd6a0' } },
  jar: { rows: ['.kkk.', 'waaaw', 'wgaaw', 'waagw', '.www.'], pal: { k: '#4a3423', w: '#9fc3e8', a: '#2c4560', g: '#d8ff5d' }, glow: '#d8ff5d' },
  orb: { rows: ['.ppp.', 'pWPpp', 'pPppd', 'pppdd', '.ddd.'], pal: { p: '#b77dff', P: '#dcc2ff', W: '#ffffff', d: '#6a3fb0' }, glow: '#b77dff' },
  duck: { rows: ['...gg.', '...gko', 'bbbbb.', '.bbbb.'], pal: { g: '#2f8a4c', k: '#111111', o: '#ffb347', b: '#8a6440' } },
  frog: { rows: ['.gg.gg.', 'gwkgkwg', 'ggggggg', 'gGGGGGg', 'gyyyyyg', 'GGg.gGG'], pal: { g: '#5fbf4a', G: '#2f7a28', w: '#ffffff', k: '#111111', y: '#c8e68a' } },
  owl: { rows: ['.B...B.', 'BbbbbbB', 'bykbkyb', 'bbbobbb', 'bwdwdwb', '.bwwwb.', '..o.o..'], pal: { b: '#7a5532', B: '#4a3220', y: '#ffd34d', k: '#111111', o: '#e0a030', w: '#d9c3a0', d: '#9a7a52' } },
  heron: { rows: ['...gg..', '..kgkyy', '...g...', '...g...', '..gg...', '.gggg..', 'GGggg..', '..GG...', '...l...', '...l...'], pal: { g: '#b8c4d2', G: '#6e7c8c', k: '#111111', y: '#ffd34d', l: '#c9a060' } },
  otter: { rows: ['.....bb.', '....bbkb', 'tbbbbbwk', '.bbbbbb.'], pal: { b: '#6b4a30', t: '#4a3221', w: '#c8a682', k: '#111111' } },
  fox: { rows: ['.d.d....', '.ooo....', 'kwko....', '.wooo...', '.woooooo', '.d.d.oow'], pal: { o: '#e07a2f', d: '#5a2a10', w: '#f2f2f2', k: '#111111' } },
  dragonfly: { rows: ['w.w..', '.bbbb', 'w.w..'], pal: { w: '#cfeaff', b: '#2ea8e0' } },
  turtle: { rows: ['...GGG....', '..GgLgG.hk', '.GgLgLgGhh', '.d.....d..'], pal: { G: '#2f5a24', g: '#5f9a44', L: '#86c060', h: '#9cc27a', k: '#111111', d: '#3f6a2e' } },
  fish: { rows: ['.sss..t', 'swssstt', '.SSS..t'], pal: { s: '#a9cfe8', S: '#5f86b3', w: '#111111', t: '#7cc4ff' } },
  kingfisher: { rows: ['......', 'tbBbbk', '.oooo.', '...w..'], pal: { t: '#1f5fa0', b: '#2ea8e0', B: '#8ae6ff', k: '#2a2a2a', o: '#ff8c2a', w: '#2ea8e0' } },
  beaver: { rows: ['....bbb..', '...bbbkb.', 'TTbbbbbbn', 'TTbbbbbw.', '...d..d..'], pal: { b: '#7a5232', T: '#3b2a1c', k: '#111111', n: '#2a1a10', w: '#f2e6c8', d: '#4a3221' } },
  swan: { rows: ['.ww....', 'oww....', '..w....', '..w..ww', '.wwwwwW', '.WWWWW.'], pal: { w: '#f4f4f4', W: '#c9d3de', o: '#ff8c2a' } },
  reeds: { rows: ['.b...', '.b.b.', '.g.b.', 'gg.g.', '.g.gg', '.g.g.'], pal: { b: '#6b4426', g: '#4b8a4c' } },
  lilies: { rows: ['..pp..', 'gGggGg'], pal: { p: '#f3a6c8', g: '#2f8a4c', G: '#4fb060' } },
  mushrooms: { rows: ['.rwr..', 'rrrrr.', '..s.rw', '..s..s'], pal: { r: '#e04848', w: '#ffffff', s: '#e8dcc0' } },
  flowers: { rows: ['.y..p.', 'yoypPp', '.y..p.', '.g..g.'], pal: { y: '#ffd166', o: '#e07a2f', p: '#f3a6c8', P: '#fff2a8', g: '#4b8a4c' } },
  glowshrooms: { rows: ['.cCc..', 'ccccc.', '..s.cC', '..s..s'], pal: { c: '#5ee0e0', C: '#d8fffb', s: '#bff6f0' }, glow: '#5ee0e0' },
  crystals: { rows: ['..C..', 'c.Cc.', 'cCCcc', 'dCccd'], pal: { c: '#9b6bff', C: '#e2d2ff', d: '#5a3aa0' }, glow: '#b77dff' },
  shooting: { rows: ['.......w', '......wW', '....bww.', '..bb....', 'bb......'], pal: { w: '#ffffff', W: '#ffe28a', b: '#5f86b3' } },
  fireflies: { rows: ['.g.....', 'gyg..g.', '.g..gyg', '..g..g.', '.gyg...', '..g....'], pal: { y: '#d8ff5d', g: '#4a6a1e' } },
  bigmoon: { rows: ['.mmmm.', 'mmmMmm', 'mMmmmS', 'mmmmMS', 'mmmmSS', '.mSSS.'], pal: { m: '#e3ecf5', M: '#b9cadb', S: '#8ea5bd' } },
  comet: { rows: ['......Ww', '...tttWW', 'tt......'], pal: { w: '#ffffff', W: '#bfe6ff', t: '#5f86b3' } },
  clouds: { rows: ['...cc...', '..cCCc.c', '.cCCCCcC', 'cCCCCCCc', '.cccccc.'], pal: { c: '#8aa0bb', C: '#c9d6e3' } },
  lanterns: { rows: ['.oo.....', 'oyyo..o.', 'oyyo.oyo', '.rr..oyo', '......r.'], pal: { o: '#ff9f43', y: '#ffe28a', r: '#c96a24' } },
};
// Ikonka prostředí: kousek oblohy s měsícem nebo sluncem, stromy a voda v barvách scény.
for (const id of Object.keys(SCENE_PAL)) {
  const P = { ...DC_BASE, ...SCENE_PAL[id] };
  DSP[`scene-${id}`] = {
    rows: ['aaaaaaaaaa', 'aaaaaSsaaa', 'aaaaSsssaa', 'bbbbsssSbb', 'bbbbbSsbbb', 'tbbtbbbtbb', 'ttbtttbttt', 'tttttttttt', 'wwWwwwwwWw', 'vvvvvWvvvv'],
    pal: { a: P.sky[1], b: P.sky[4], s: P.moon[0], S: P.moon[1], t: P.far2, w: P.water[3], W: P.water[1], v: P.water[5] },
  };
}
DSP['scene-aurora'] = {
  rows: ['aaaaaaaapa', 'aappaaappg', 'apggppggtg', 'pgtgggtgtb', 'gtbtgtbbbb', 'tbbbbbbbsb', 'TbbTbbbTbb', 'TTbTTTbTTT', 'wwWwwwwwWw', 'vvvvvWvvvv'],
  pal: { a: SCENE_PAL.aurora.sky[0], b: SCENE_PAL.aurora.sky[3], p: '#c77dff', g: '#6ff0a8', t: '#5ee0e0', s: '#eafff8', T: SCENE_PAL.aurora.far2, w: SCENE_PAL.aurora.water[3], W: SCENE_PAL.aurora.water[1], v: SCENE_PAL.aurora.water[5] },
};
for (const sp of Object.values(DSP)) sp.u = Object.fromEntries(Object.entries(sp.pal).map(([k, v]) => [k, hexU32(v)]));
const TURTLE_IN = { rows: ['...GGG....', '..GgLgG...', '.GgLgLgG..', '.d.....d..'], u: DSP.turtle.u }; // želva se schovanou hlavou
const DF_UP = { rows: ['.w.w.', '.bbbb', '.w.w.'], u: DSP.dragonfly.u }; // vážka s křídly jinde
const KF_UP = { rows: ['.w....', 'tbBbbk', '.oooo.'], u: DSP.kingfisher.u }; // ledňáček s křídlem nahoře
function spPut(frame, g, sp, x, y, opts = {}) {
  const { W, H } = g;
  sp.rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const ch = opts.flip ? row[row.length - 1 - rx] : row[rx];
      if (ch === '.') continue;
      const X = x + rx, Y = y + ry;
      if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
      if (opts.under != null && Y > opts.under) { frame[Y * W + X] = u32(mixRgb(hexRgb(sp.pal[ch]), hexRgb(DC.water[3]), 0.55)); continue; }
      frame[Y * W + X] = (opts.map && opts.map(ch, rx, ry)) || sp.u[ch];
    }
  });
}
function blendPx(frame, W, X, Y, rgb, k) {
  const i = Y * W + X, v = frame[i];
  frame[i] = u32(mixRgb([v & 255, (v >> 8) & 255, (v >> 16) & 255], rgb, k));
}
function glowAt(frame, g, x, y, col, r, k) {
  const c = hexRgb(col);
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const d = Math.hypot(dx, dy); if (d > r) continue;
    const X = x + dx, Y = y + dy; if (X < 0 || X >= g.W || Y < 0 || Y >= g.H) continue;
    blendPx(frame, g.W, X, Y, c, k * (1 - d / (r + 1)));
  }
}
// Polární záře: závěsy ze svislých pruhů různé síly, pomalu se vlní; jen přes oblohu, ne přes stromy.
// big = celé prostředí Polární noc (vyšší, jasnější, dva pásy a paprsky), jinak malá dekorace na obloze.
function drawAurora(frame, g, now, big) {
  const { W } = g, top = Math.max(1, Math.round(g.horizon * (big ? 0.03 : 0.06)));
  const cols = [hexRgb('#6ff0a8'), hexRgb('#5ee0e0'), hexRgb('#c77dff'), hexRgb('#ff7ad9')];
  const bands = big ? [[0, 1, 0], [1, 0.7, 2.3]] : [[0, 1, 0]];
  for (const [b, gain, ph] of bands) {
    for (let x = 0; x < W; x++) {
      let a = Math.sin(x / (23 + b * 9) + now / (4000 + b * 1500) + ph) * 0.55 + Math.sin(x / 8.5 - now / 2600 + ph) * 0.3 + 0.1;
      if (big) a = a * (0.72 + 0.28 * Math.sin(x * 1.7 + now / 900)) + 0.12; // paprsky
      a = Math.max(0, a) * gain;
      if (a <= 0.05) continue;
      const yc = top + Math.round(Math.sin(x / 31 + now / 5000 + ph) * 3 + 3) + (big ? Math.round(b * g.horizon * 0.14) : 0);
      const len = Math.round(big ? 6 + a * g.horizon * 0.42 : 5 + a * 12);
      for (let k = 0; k < len; k++) {
        const Y = yc + k; if (Y < 0 || Y >= g.horizon || !SKY_SET.has(frame[Y * W + x])) continue;
        const c = k < 2 ? cols[b ? 3 : 2] : k < len * 0.6 ? cols[0] : cols[1];
        blendPx(frame, W, x, Y, c, (big ? 0.78 : 0.3) * Math.min(1, a) * (1 - k / (len + 1)));
      }
    }
  }
}
// Obloha: polární záře, velký měsíc, kometa, padající hvězdy, meteory (kreslí se hned za pozadím).
function drawSky(frame, g, sky, now) {
  if (!sky?.length) return;
  const { W } = g, has = (id) => sky.includes(id);
  if (has('bigmoon') && g.moon) {
    const mr = Math.round(g.moon.r * 1.8), mx = g.moon.x, my = Math.round(g.H * 0.15);
    for (let y = -mr - 2; y <= mr + 2; y++) for (let x = -mr - 2; x <= mr + 2; x++) {
      const d = Math.hypot(x, y), X = mx + x, Y = my + y;
      if (X < 0 || X >= W || Y < 0) continue;
      if (d > mr && d <= mr + 2) { blendPx(frame, W, X, Y, [220, 235, 250], 0.12); continue; }
      if (d > mr) continue;
      const crater = hash2(Math.floor((x + mr) / 3), Math.floor((y + mr) / 3)) > 0.8;
      frame[Y * W + X] = DCU.moon[crater || x + y > mr * 0.7 ? 1 : 0];
    }
  }
  if (has('comet')) {
    const cx = Math.round(W * 0.2 + ((now / 90000) % 1) * W * 0.12), cy = Math.round(g.H * 0.1);
    for (let k = 0; k < 16; k++) { const X = cx - k, Y = cy - Math.round(k * 0.45); if (X >= 0 && Y >= 0) blendPx(frame, W, X, Y, [191, 230, 255], 0.85 * (1 - k / 16)); }
    for (let k = 1; k < 10; k++) { const X = cx - k, Y = cy - Math.round(k * 0.45) + 1; if (X >= 0 && Y >= 0) blendPx(frame, W, X, Y, [120, 160, 255], 0.4 * (1 - k / 10)); }
    if (cx < W) frame[cy * W + cx] = hexU32('#ffffff');
  }
  const streak = (period, seed, cols) => {
    const n = Math.floor(now / period), t0 = now - n * period;
    if (t0 > 650) return;
    const r = hash2(n, seed), sx = Math.round(r * W * 0.8), sy = Math.round(hash2(seed, n) * g.horizon * 0.4);
    const p = t0 / 650, hx = sx + Math.round(p * 30), hy = sy + Math.round(p * 12), col = hexRgb(cols[n % cols.length]);
    for (let k = 0; k < 9; k++) { const X = hx - k, Y = hy - Math.round(k * 0.4); if (X >= 0 && X < W && Y >= 0 && Y < g.horizon) blendPx(frame, W, X, Y, col, (1 - k / 9) * (1 - p * 0.5)); }
  };
  if (has('clouds')) {
    // pár pomalu plujících mraků, poloprůhledných; přes nebe a měsíc, ne přes stromy
    const col = hexRgb(DC.cloud), n = Math.max(2, Math.round(W / 70));
    for (let i = 0; i < n; i++) {
      const w = 12 + Math.round(hash2(i, 3) * 14), span = W + w * 2;
      const cx = Math.round(((hash2(i, 5) * span + now / (260 + i * 70)) % span) - w);
      const cy = Math.round(g.horizon * (0.12 + hash2(i, 9) * 0.42));
      const parts = [[0, 0, w * 0.5, 2.2], [-w * 0.3, 1, w * 0.34, 1.6], [w * 0.32, 1, w * 0.3, 1.6], [w * 0.05, -1.4, w * 0.26, 1.6]];
      for (let y = -4; y <= 3; y++) for (let x = -w; x <= w; x++) {
        let inside = 0;
        for (const [px, py, rx, ry] of parts) { const d = ((x - px) / rx) ** 2 + ((y - py) / ry) ** 2; if (d <= 1) inside = Math.max(inside, d < 0.55 ? 2 : 1); }
        if (!inside) continue;
        const X = cx + x, Y = cy + y;
        if (X < 0 || X >= W || Y < 0 || Y >= g.horizon || TREE_SET.has(frame[Y * W + X])) continue;
        if (inside === 1 && (X + Y) & 1) continue; // rozpadlý okraj
        blendPx(frame, W, X, Y, col, inside === 2 ? (y < 0 ? 0.42 : 0.3) : 0.22);
      }
    }
  }
  if (has('lanterns')) {
    // lampiony přání: pomalu stoupají a jemně se kývají, kolem nich teplá záře
    const n = Math.max(4, Math.round(W / 40));
    for (let i = 0; i < n; i++) {
      const per = 26000 + hash2(i, 13) * 18000, t0 = ((now + hash2(i, 17) * per) % per) / per;
      const x = Math.round(W * (0.08 + hash2(i, 19) * 0.84) + Math.sin(now / 1700 + i) * 2);
      const y = Math.round(g.horizon + 4 - t0 * (g.horizon + 10));
      if (y < 1 || y >= g.horizon - 1) continue;
      const k = t0 > 0.75 ? (1 - t0) * 4 : 1; // nahoře pomalu hasnou
      glowAt(frame, g, x, y, '#ffb347', 3, 0.28 * k);
      for (const [dx, dy, c] of [[0, -1, '#ff9f43'], [1, -1, '#ff9f43'], [0, 0, '#ffe28a'], [1, 0, '#ffd166'], [0, 1, '#c96a24'], [1, 1, '#c96a24']]) {
        const X = x + dx, Y = y + dy; if (X >= 0 && X < W && Y >= 0 && Y < g.horizon) blendPx(frame, W, X, Y, hexRgb(c), 0.95 * k);
      }
    }
  }
  if (has('shooting')) streak(4300, 7, ['#ffffff']);
}
// Roční období na pozadí: v zimě sníh na špičkách stromů a na břehu, na podzim rezavé modříny,
// na jaře a v létě zelenější les a na jaře tu a tam rozkvetlý strom.
function seasonBackground(buf, g, r) {
  const { W, H } = g, isTree = (c) => c === DCU.far || c === DCU.far2, top = Math.max(0, g.horizon - Math.ceil(H * 0.24));
  if (g.season === 'winter') {
    const snow = hexU32('#9db1c7'), snow2 = hexU32('#64788f'), body = hexU32('#0d1a2b'), body2 = hexU32('#15263b');
    for (let x = 0; x < W; x++) {
      let first = true;
      for (let y = top; y < g.horizon + 2; y++) {
        const c = buf[y * W + x]; if (!isTree(c)) { first = true; continue; }
        if (first && hash2(x, 1) < 0.7) buf[y * W + x] = snow; else if (hash2(x, y) < 0.12) buf[y * W + x] = snow2; else buf[y * W + x] = c === DCU.far2 ? body2 : body; first = false;
      }
    }
    for (let y = g.horizon; y < Math.min(g.y0, g.horizon + 3); y++) for (let x = 0; x < W; x++) if (hash2(x, y + 5) < (y === g.horizon ? 0.9 : 0.45)) buf[y * W + x] = y === g.horizon ? snow2 : snow;
    return;
  }
  const pal = SEASON_TREES[g.season].map(hexU32), bloom = g.season === 'spring' ? [hexU32('#d79bbd'), hexU32('#f1c6da')] : null;
  for (let x = 0; x < W; x++) {
    const tint = pal[Math.floor(hash2(Math.floor(x / 5), 9) * pal.length)], bl = bloom && hash2(Math.floor(x / 6), 13) < 0.1;
    for (let y = top; y < g.horizon + 2; y++) {
      const i = y * W + x; if (buf[i] !== DCU.far2 && !(g.season === 'autumn' && buf[i] === DCU.far && hash2(x, 3) < 0.35)) continue;
      buf[i] = bl && hash2(x, y) < 0.3 ? bloom[hash2(y, x) < 0.5 ? 0 : 1] : tint;
    }
  }
  void r;
}
// Částice podle ročního období: v zimě sníh, na podzim padající listí, na jaře okvětní lístky, v létě světlušky.
function drawSeason(frame, g, now) {
  const { W, H } = g;
  if (g.season === 'winter') return drawSnow(frame, g, now);
  if (g.season === 'summer') {
    const n = Math.max(4, Math.round(W / 14)), c = [255, 236, 120];
    for (let i = 0; i < n; i++) {
      const on = Math.sin(now / (500 + hash2(i, 3) * 700) + i * 2.1); if (on < 0.2) continue;
      const X = Math.floor((hash2(i, 5) * W + Math.sin(now / 2300 + i) * 6 + W) % W), Y = Math.floor(g.horizon - 4 + hash2(i, 7) * (g.y0 - g.horizon) * 0.8 + Math.cos(now / 1900 + i) * 3);
      if (Y < 0 || Y >= H) continue;
      blendPx(frame, W, X, Y, c, Math.min(1, on));
      if (on > 0.7) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blendPx(frame, W, X + dx, Y + dy, c, 0.25);
    }
    return;
  }
  const cols = g.season === 'autumn' ? [[214, 106, 40], [232, 160, 52], [170, 60, 34]] : [[241, 190, 214], [255, 226, 238]];
  const n = Math.round(W * H / (g.season === 'autumn' ? 700 : 1100));
  for (let i = 0; i < n; i++) {
    const sp = 0.004 + hash2(i, 51) * 0.005;
    const Y = Math.floor((hash2(i, 53) * H + now * sp) % H);
    const X = Math.floor((hash2(i, 57) * W + now * sp * 0.6 + Math.sin(now / 700 + i * 1.7) * 3 + W) % W);
    const c = cols[i % cols.length];
    blendPx(frame, W, X, Y, c, 0.9);
    if (hash2(i, 59) > 0.5 && X + 1 < W) blendPx(frame, W, X + (Math.sin(now / 300 + i) > 0 ? 1 : -1), Y, c, 0.6);
  }
}
// Zimní noc: drobné vločky padají pomalu a šikmo přes celý obraz.
function drawSnow(frame, g, now) {
  const { W, H } = g, n = Math.round(W * H / 260), c = [235, 244, 255];
  for (let i = 0; i < n; i++) {
    const sp = 0.006 + hash2(i, 31) * 0.008;
    const Y = Math.floor((hash2(i, 37) * H + now * sp) % H);
    const X = Math.floor((hash2(i, 41) * W + now * sp * 0.35 + Math.sin(now / 900 + i) * 1.2 + W) % W);
    blendPx(frame, W, X, Y, c, hash2(i, 43) > 0.7 ? 0.9 : 0.55);
  }
}
// Vlajka, světlo, zvířata a rostliny na hrázi a kolem ní.
function drawDecos(frame, g, L, deco, now, yw, yd, leftEdge) {
  if (!deco) return;
  const { W, H } = g, top = L.top, tick = Math.floor(now / 110);
  const topAt = (x) => (x >= 0 && x < W ? Math.min(top[x], g.y0) : g.y0);
  const right = L.x1 + 3;
  // Vlevo je rozbouřená voda s rozptýlením, vpravo za hrází klidná čistá voda jen pro hezké věci.
  const turtleOn = (deco.critter || []).includes('turtle'), TW = DSP.turtle.rows[0].length;
  const R0 = right + 4 + (turtleOn ? TW + 1 : 0), R1 = W - 2, calm = R1 - R0 >= 34; // je za hrází dost místa? (želva sedí hned za kůlem)
  const heronOn = (deco.critter || []).includes('heron');
  const calmEnd = R1 - (heronOn ? (DSP.heron.rows[0].length + 3) : 0);
  const pole = (x, yb, h) => { for (let k = 0; k < h; k++) { const Y = yb - k; if (x >= 0 && x < W && Y >= 0) frame[Y * W + x] = k === h - 1 ? DCU.rock[4] : hexU32('#6b4c32'); } };
  // rostliny
  for (const id of deco.plant || []) {
    const sp = DSP[id];
    if (id === 'reeds') {
      // rákosí jen u kalné vody před hrází
      for (const x of [3, 9, 17]) if (x + 4 < leftEdge - 4) spPut(frame, g, sp, x, yw - 4, { under: yw });
    } else if (id === 'lilies') {
      // lekníny jen na čisté vodě za hrází
      const sw = sp.rows[0].length, room = calmEnd - R0 - sw;
      const n = Math.max(1, Math.min(4, Math.floor(room / 12)));
      if (room >= 0) for (let k = 0; k < n; k++) { const x = Math.round(R0 + (n > 1 ? (k / (n - 1)) * room : room / 2)); spPut(frame, g, sp, x, yd - 1, { map: (ch) => (ch === 'p' && k % 2 ? DCU.water[0] : null) }); }
    } else {
      // na hrázi: na kládách (houby, kytky) nebo přímo na čelech klád (svítící houby, krystaly)
      const n = id === 'flowers' ? 6 : 4, salt = id.length * 13;
      for (let k = 0; k < n; k++) {
        if (id === 'glowshrooms' || id === 'crystals') {
          const lg = L.logs[Math.floor(hash2(k, salt) * L.logs.length)]; if (!lg) continue;
          const x = lg.x - 1, y = lg.y - lg.r - sp.rows.length + 1;
          const on = ((tick + k * 3) % 10) < 6;
          if (on) glowAt(frame, g, lg.x, lg.y - lg.r, sp.glow, 3, 0.35);
          spPut(frame, g, sp, x, y);
          if (id === 'crystals' && ((tick + k * 5) % 13) === 0) frame[(y + 1) * W + x + 1] = hexU32('#ffffff');
        } else {
          const x = Math.round(L.x0 + 2 + hash2(k, salt) * (L.x1 - L.x0 - 6));
          spPut(frame, g, sp, x, topAt(x + 1) - sp.rows.length, { map: (ch) => (id === 'flowers' && ch === 'p' && k % 3 === 1 ? hexU32('#ffffff') : null) });
        }
      }
    }
  }
  // vlajka vlevo na hřebeni
  if (deco.flag) {
    const sp = DSP[deco.flag], x = L.tl - 2, yb = topAt(x) - 1, h = 12;
    pole(x, yb, h);
    const wave = Math.floor(now / 420) % 2;
    sp.rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        const X = x + 1 + rx, Y = yb - h + 2 + ry + (rx > 2 && wave ? 1 : 0);
        if (X >= W || Y < 0) continue;
        let c = sp.u[row[rx]];
        if (deco.flag === 'flag-galaxy' && row[rx] === 'w' && ((tick + rx) % 4) > 1) c = sp.u.v;
        if (deco.flag === 'flag-fire' && row[rx] === 'y' && ((tick + rx + ry) % 3) === 0) c = sp.u.o; // plameny se mihotají
        frame[Y * W + X] = c;
      }
    });
  }
  // světlo vpravo na hřebeni
  if (deco.light) {
    const sp = DSP[deco.light];
    if (deco.light === 'string') {
      const y = (L.rail ?? topAt(Math.round((L.tl + L.tr) / 2)) - 2);
      const cols = ['#ff5a6a', '#ffd166', '#6fd6a0', '#7cc4ff'];
      for (let x = L.tl - 3, k = 0; x <= L.tr + 3; x += 3, k++) {
        if (x < 0 || x >= W) continue;
        frame[y * W + x] = DCU.mud[0];
        const on = ((tick >> 2) + k) % 3 !== 0;
        if (on) glowAt(frame, g, x, y + 1, cols[k % 4], 1, 0.4);
        if (y + 1 < H) frame[(y + 1) * W + x] = hexU32(on ? cols[k % 4] : '#3a3a3a');
      }
    } else {
      const x = L.tr + 2, yb = topAt(x) - 1, h = 8;
      pole(x, yb, h);
      const fl = (Math.sin(now / 260) + Math.sin(now / 97)) > -0.6;
      const pulse = deco.light === 'orb' ? 0.25 + 0.2 * Math.sin(now / 500) : fl ? 0.32 : 0.2;
      glowAt(frame, g, x, yb - h - 1, sp.glow, deco.light === 'orb' ? 5 : 4, pulse);
      spPut(frame, g, sp, x - (sp.rows[0].length >> 1), yb - h - sp.rows.length + 1, {
        map: (ch) => (deco.light === 'torch' && ch === 'f' && fl ? sp.u.F : deco.light === 'jar' && ch === 'g' && ((tick) % 4) === 0 ? sp.u.a : null),
      });
    }
  }
  // zvířata
  for (const id of deco.critter || []) {
    const sp = DSP[id], w = sp.rows[0].length, h = sp.rows.length;
    if (id === 'duck' && calm) {
      // kachna pluje po klidné vodě za hrází (blíž k hrázi, dál je labuť)
      const hasSwan = (deco.critter || []).includes('swan');
      const end = hasSwan ? Math.round((R0 + calmEnd) / 2) : calmEnd, span = end - R0 - w; if (span < 2) continue;
      const ph = now / 9000, x = Math.round(R0 + (Math.sin(ph) * 0.5 + 0.5) * span);
      spPut(frame, g, sp, x, yd - h + 2 + ((tick >> 2) % 2), { flip: Math.cos(ph) < 0, under: yd });
    } else if (id === 'duck' || id === 'otter') {
      const span = leftEdge - w - 10; if (span < 8) continue;
      const ph = now / (id === 'duck' ? 9000 : 6500) + (id === 'otter' ? 2 : 0);
      const x = Math.round(4 + (Math.sin(ph) * 0.5 + 0.5) * span), flip = Math.cos(ph) < 0;
      const y = yw - h + (id === 'otter' ? 1 : 2) + ((tick >> 2) % 2);
      spPut(frame, g, sp, x, y, { flip, under: yw });
      if (id === 'otter') for (const dx of [-2, w + 1]) { const X = x + dx; if (X >= 0 && X < W) frame[yw * W + X] = DCU.foam; }
    } else if (id === 'swan') {
      const hasDuck = calm && (deco.critter || []).includes('duck');
      const st = hasDuck ? Math.round((R0 + calmEnd) / 2) + 2 : R0, span = calmEnd - st - w; if (span < 2) continue;
      const ph = now / 12000, x = Math.round(st + (Math.sin(ph) * 0.5 + 0.5) * span);
      spPut(frame, g, sp, x, yd - h + 2, { flip: Math.cos(ph) > 0, under: yd });
    } else if (id === 'heron') {
      const x = R1 - w; if (x < right) continue; // stojí u vzdáleného břehu
      spPut(frame, g, sp, x, yd - h + 2, { under: yd + 1 });
    } else if (id === 'owl') {
      const x = L.stake ? L.stake.x - (w >> 1) : L.tl, y = L.stake ? L.stake.y - h : topAt(x + 1) - h;
      spPut(frame, g, sp, x, y, { map: (ch) => (ch === 'y' && (tick % 37) === 0 ? sp.u.b : null) });
    } else if (id === 'frog') {
      const x = L.tl + 2; spPut(frame, g, sp, x, topAt(x + 3) - h);
    } else if (id === 'fox') {
      const x = Math.round((L.tl + L.tr) / 2); spPut(frame, g, sp, x, topAt(x + 3) - h);
    } else if (id === 'beaver') {
      // bobr sedí vpravo na hřebeni a hryže klacík (zuby cvakají)
      const x = L.tr - w - 1; if (x < L.tl) continue;
      const y = topAt(x + 4) - h;
      spPut(frame, g, sp, x, y, { map: (ch) => (ch === 'w' && (tick % 6) < 2 ? sp.u.b : null) });
      for (let k = 0; k < 4; k++) { const X = x + w + k - 1, Y = y + 3; if (X < W && Y >= 0) frame[Y * W + X] = hexU32(k === 3 ? '#c9a06a' : '#8a6440'); }
    } else if (id === 'fish') {
      // ryba občas vyskočí z vody: na klidné vodě za hrází, jinak před ní
      const per = 6500, n = Math.floor(now / per), t0 = (now - n * per) / 1100;
      const x0 = calm ? R0 + 2 : 6, x1 = calm ? calmEnd - w - 8 : leftEdge - w - 14, yb = calm ? yd : yw;
      if (x1 <= x0) continue;
      const bx = Math.round(x0 + hash2(n, 61) * (x1 - x0));
      if (t0 <= 1) {
        const X = bx + Math.round(t0 * 8), Y = yb - 1 - Math.round(Math.sin(t0 * Math.PI) * 9);
        spPut(frame, g, sp, X, Y, { under: yb, flip: true });
        if (t0 < 0.15 || t0 > 0.85) for (const dx of [-1, 3, 7]) { const xx = (t0 < 0.5 ? bx : bx + 8) + dx; if (xx >= 0 && xx < W) frame[yb * W + xx] = DCU.foam; }
      } else if (t0 < 1.5) {
        const r = Math.round((t0 - 1) * 8), cx = bx + 11; // kruhy na hladině po dopadu
        for (const dx of [-r, r]) { const xx = cx + dx; if (xx >= 0 && xx < W) frame[yb * W + xx] = DCU.water[1]; }
      }
    } else if (id === 'dragonfly') {
      // vážka poletuje nad kalnou vodou před hrází: chvíli visí, pak popoletí
      const span = Math.max(8, leftEdge - w - 12), ph = now / 2600;
      const x = Math.round(6 + (Math.sin(ph) * 0.5 + 0.5) * span + Math.sin(now / 410) * 1.5);
      const y = Math.round(yw - 11 + Math.sin(now / 700) * 2);
      spPut(frame, g, (tick % 2) ? DF_UP : sp, x, y, { flip: Math.cos(ph) < 0 });
    } else if (id === 'turtle') {
      // želva se vyhřívá na patě hráze u klidné vody vpravo (vlevo se u hráze hromadí rozptýlení); občas schová hlavu
      const x = right + 2, y = yd - h + 1;
      if (x + w >= W) continue;
      const hide = (Math.floor(now / 5200) % 3) === 1;
      spPut(frame, g, hide ? TURTLE_IN : sp, x, y, { under: yd });
    } else if (id === 'kingfisher') {
      // ledňáček občas přeletí nízko nad vodou zleva doprava
      const per = 15000, t0 = ((now + 4000) % per) / 3200;
      if (t0 > 1) continue;
      const x = Math.round(-w + t0 * (W + w * 2)), y = Math.round(Math.min(yw, yd) - 9 + Math.sin(t0 * 9) * 2);
      spPut(frame, g, (tick % 2) ? KF_UP : sp, x, y);
    }
  }
  // světlušky kolem hráze
  if (deco.sky?.includes('fireflies')) {
    for (let k = 0; k < 12; k++) {
      const bx = L.x0 - 20 + hash2(k, 3) * (L.x1 - L.x0 + 40), by = L.logsTop - 4 + hash2(3, k) * (yd - L.logsTop);
      const x = Math.round(bx + Math.sin(now / 1300 + k) * 4), y = Math.round(by + Math.cos(now / 1700 + k * 2) * 3);
      if (x < 0 || x >= W || y < 0 || y >= H || ((tick + k * 7) % 11) > 6) continue;
      glowAt(frame, g, x, y, '#d8ff5d', 1, 0.3); frame[y * W + x] = hexU32('#d8ff5d');
    }
  }
}
// Náhled dekorace do sbírky.
const decoCache = {};
// Otazník pro nejvzácnější (mýtické) dekorace, dokud nejsou odemčené: není vidět ani tvar.
const DECO_SECRET = { rows: ['....###.....', '...#####....', '..##...##...', '.......##...', '......##....', '.....##.....', '.....##.....', '............', '.....##.....', '.....##.....'], u: null };
function decoSecret(id) { return typeof DECOS !== 'undefined' && DECOS.find((d) => d.id === id)?.rar === 'mythic'; }
// peek: zamčené prostředí jen ztmavené místo siluety (na webu a v ukázce, kde má lákat)
function decoImg(id, unlocked, size = 72, peek = false) {
  const k = `${id}|${unlocked}|${peek}`;
  if (!decoCache[k]) {
    const secret = !unlocked && decoSecret(id);
    const sp = secret ? { ...DECO_SECRET, u: { '#': hexU32('#2c4a6e') } } : DSP[id], N = 12, cv = document.createElement('canvas'); cv.width = N; cv.height = N;
    const x = cv.getContext('2d'), im = x.createImageData(N, N), d = new Uint32Array(im.data.buffer);
    const w = sp.rows[0].length, h = sp.rows.length, ox = Math.floor((N - w) / 2), oy = Math.floor((N - h) / 2);
    sp.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      if (ch === '.') return;
      // zamčené dekorace (i prostředí) jsou jen silueta, nejvzácnější jen otazník
      d[(oy + ry) * N + ox + rx] = unlocked || secret ? sp.u[ch] : peek && id.startsWith('scene-') ? u32(mixRgb(hexRgb(sp.pal[ch]), [10, 20, 34], 0.68)) : hexU32('#1d3550');
    }));
    x.putImageData(im, 0, 0);
    decoCache[k] = cv.toDataURL();
  }
  return `<img class="wood-img" src="${decoCache[k]}" width="${size}" height="${size}" alt="">`;
}

/* =====================================================================
   Průřez kmenem (sbírka dřev), 24×24 pixelů: kůra, běl, letokruhy,
   dřeň, prasklina a světlo zleva nahoře.
   ===================================================================== */
const woodCache = {};
// Výplň fantasy dřev: drahokam s fasetami, sopečné sklo, láva, prázdnota, vesmír.
/* Vzácná dřeva: pořád průřez kmene (kůra, letokruhy, běl, dřeň, prasklina), jen z neobvyklého materiálu.
   Každé má vlastní paletu: tmavý a světlý letokruh, čára mezi letokruhy, běl, dřeň, prasklina, třpyt a záře kolem. */
const FX_PAL = {
  emerald: { a: '#0f7a45', b: '#1fb866', line: '#07442a', sap: '#6dffb0', pith: '#d9ffe9', crack: '#04301c', spark: '#ffffff', sparkP: 0.035, glow: '#2fd67a' },
  obsidian: { a: '#100c18', b: '#1d1628', line: '#5b3fa8', sap: '#2e2442', pith: '#8a6bd1', crack: '#000000', sheen: '#9a82e6', glow: null },
  lava: { a: '#2a0e06', b: '#4a1608', line: '#ff8a1e', sap: '#7a2a0c', pith: '#fff2a8', crack: '#ffd34d', spark: '#ffd34d', sparkP: 0.02, glow: '#ff6a1a' },
  diamond: { a: '#8fdcf0', b: '#c4f4ff', line: '#5fb8d0', sap: '#e8fdff', pith: '#ffffff', crack: '#ffffff', spark: '#ffffff', sparkP: 0.05, glow: '#bff6ff' },
  void: { a: '#07040e', b: '#120824', line: '#9a5cff', sap: '#2b0b4a', pith: '#000000', crack: null, glow: '#7a3cff' },
  galaxy: { a: '#1a0f3d', b: '#2c1660', line: '#c78bff', sap: '#3d1f80', pith: '#ffe9ff', crack: '#ff9bf0', spark: '#ffffff', sparkP: 0.05, spark2: '#9fd8ff', glow: '#8a5cff', spiral: true },
};
function woodFx(w, f, a, xx, y, dx, dy, core, ringPx = 3, onCrack = false) {
  const P = FX_PAL[w.id];
  if (!P) return core;
  // letokruhy v pixelech (ne v poměru), aby čára byla vždy celý pixel a nerozpadala se
  const dist = Math.hypot(dx, dy) + (P.spiral ? 1.2 * (a / Math.PI) : 0.4 * Math.sin(a * 3));
  const rf = dist / ringPx, ring = Math.floor(rf), fr = rf - ring;
  let c;
  if (f < 0.08) c = hexRgb(P.pith);
  else if (onCrack && P.crack) c = hexRgb(P.crack);
  else if (f > 0.76) c = hexRgb(P.sap);
  else c = hexRgb(fr < 1 / ringPx ? P.line : ring % 2 ? P.a : P.b);
  // svítící materiály: čára letokruhu je jasnější blíž ke středu (láva, prázdnota)
  if ((w.id === 'lava' || w.id === 'void') && fr < 1 / ringPx && f >= 0.08 && f <= 0.76) c = shadeRgb(c, Math.round((0.5 - f) * 60));
  if (P.sheen && Math.abs(dx - dy + 3) < 1.1 && f < 0.8) c = hexRgb(P.sheen); // lesk vulkanického skla
  if (P.spark && f >= 0.08 && hash2(xx * 5 + 1, y * 3 + 7) < P.sparkP) c = hexRgb(P.spark2 && hash2(y, xx) > 0.5 ? P.spark2 : P.spark);
  return c;
}

function woodImg(w, unlocked, size = 96) {
  const k = `${w.id}|${unlocked}`;
  if (!woodCache[k]) {
    const N = 24, c = 11.5;
    const cv = document.createElement('canvas'); cv.width = N; cv.height = N;
    const x = cv.getContext('2d');
    const im = x.createImageData(N, N), d = new Uint32Array(im.data.buffer);
    const r = rng([...w.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
    const harm = Array.from({ length: 4 }, (_, i) => [(r() - 0.5) * 0.9 / (i + 1), r() * 6.28]);
    const crackA = r() * 6.28;
    const core = hexRgb(w.core), bark = hexRgb(w.bark);
    const ringW = 0.72 / w.rings;
    const rad = (a) => 10.4 + harm.reduce((s, [amp, ph], i) => s + amp * Math.sin(a * (i + 2) + ph), 0);
    for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
      const dx = xx - c, dy = y - c, a = Math.atan2(dy, dx), dist = Math.hypot(dx, dy), R = rad(a), f = dist / R;
      let col = null;
      if (f > 1) {
        // obrys
        const fi = Math.hypot(dx * 0.9, dy * 0.9) / R;
        if (fi <= 1) col = unlocked ? shadeRgb(bark, -80) : hexRgb('#1d3550');
        else if (unlocked && FX_PAL[w.id]?.glow && f < 1.17 && hash2(xx, y) < 0.85) { d[y * N + xx] = u32(hexRgb(FX_PAL[w.id].glow), f < 1.1 ? 150 : 70); continue; } // záře
      } else if (!unlocked) {
        col = hexRgb(f > 0.86 ? '#102338' : (Math.floor(f / 0.16) % 2 ? '#0b1a2c' : '#0d1f33'));
      } else if (f > 0.86) {
        col = shadeRgb(bark, (hash2(xx, y) > 0.6 ? 18 : 0) - (dx + dy > 4 ? 30 : 0));
      } else if (w.fx) {
        const da = Math.abs(((a - crackA + 9.42) % 6.28) - 3.14);
        col = shadeRgb(woodFx(w, f, a, xx, y, dx, dy, core, 3, f > 0.12 && f < 0.7 && da * dist < 0.7), Math.round(-(dx + dy) * 0.8));
      } else {
        const wob = 0.03 * Math.sin(a * 3 + harm[0][1]);
        const rf = (f + wob) / ringW;
        const ring = Math.floor(rf), fr = rf - ring;
        if (f < 0.07) col = shadeRgb(core, -90);
        else if (f > 0.76) col = shadeRgb(core, 22); // běl
        else col = fr < 0.24 ? shadeRgb(core, -55) : ring % 2 ? shadeRgb(core, -16) : core;
        const da = Math.abs(((a - crackA + 9.42) % 6.28) - 3.14);
        if (f > 0.12 && f < 0.7 && da * dist < 0.7) col = shadeRgb(core, -100);
        col = shadeRgb(col, Math.round(-(dx + dy) * 1.2));
      }
      if (col) d[y * N + xx] = u32(col);
    }
    // neznámé dřevo: otazník místo průřezu
    if (!unlocked && w.secret) {
      const Q = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'];
      Q.forEach((row, qy) => [...row].forEach((ch, qx) => { if (ch === '#') d[(8 + qy) * N + 10 + qx] = u32(hexRgb('#5f86b3')); }));
    }
    x.putImageData(im, 0, 0);
    woodCache[k] = cv.toDataURL();
  }
  return `<img class="wood-img" src="${woodCache[k]}" width="${size}" height="${size}" alt="">`;
}
