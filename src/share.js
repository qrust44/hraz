/* Hraz – sdílení: obrázek s hrází nebo s novým dřevem, dekorací či medailí a krátký text s odkazem.
   Všechno se kreslí tady v prohlížeči. Ven nic neodchází, dokud to uživatel sám nesdílí, nezkopíruje nebo nestáhne. */
const SHARE_URL = 'https://hraz.hrot.org/';
const SHARE_W = 1200, SHARE_H = 630;

function shareLoadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}
function shareSrc(html) { return (html.match(/src="([^"]+)"/) || [])[1]; }
async function shareFontsReady() {
  try { await Promise.all([document.fonts.load('40px Titan'), document.fonts.load('600 30px Pixel'), document.fonts.load('400 30px Pixel')]); } catch { /* nic */ }
  for (let i = 0; i < 40 && !pxReady; i++) await new Promise((r) => setTimeout(r, 50));
}
// Pixelový nadpis stejným písmem jako na stránkách; vrací výšku.
function sharePx(ctx, text, x, y, size, color, maxW, low) {
  const el = document.createElement('div');
  el.className = 'share-px';
  el.style.cssText = `position:fixed;left:-20000px;top:0;width:${maxW}px;font: 400 ${size}px var(--head);color:${color};line-height:1.05`;
  if (low) el.dataset.low = low;
  el.dataset.p = size >= 60 ? 3 : 2;
  el.dataset.text = text;
  document.body.appendChild(el);
  pxRender(el);
  const c = el.querySelector('canvas');
  let h = 0;
  if (c) { const w = parseFloat(c.style.width), hh = parseFloat(c.style.height); ctx.drawImage(c, x, y, w, hh); h = hh; }
  el.remove();
  return h;
}
function shareTextLines(ctx, text, x, y, maxW, lh) {
  const words = text.split(/\s+/); let line = '', yy = y;
  for (const w of words) {
    const tr = line ? `${line} ${w}` : w;
    if (line && ctx.measureText(tr).width > maxW) { ctx.fillText(line, x, yy); line = w; yy += lh; } else line = tr;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lh;
}

// Co se sdílí: { kind: 'dam' } | { kind: 'wood', id } | { kind: 'deco', id } | { kind: 'ach', id, tier }
function shareInfo(item, stats) {
  const logs = stats.stars || 0, dl = damLogsShown(stats), lvl = levelInfo(dl);
  if (item.kind === 'wood') {
    const w = WOODS.find((x) => x.id === item.id);
    return { kicker: t('sh.kWood'), title: woodName(w), sub: t('rarity')[w.rar], subC: RARITY[w.rar], text: t('sh.tWood', woodName(w)), file: `hraz-${w.id}` };
  }
  if (item.kind === 'deco') {
    const d = DECOS.find((x) => x.id === item.id);
    return { kicker: t('sh.kDeco'), title: t('deco')[d.id], sub: t('rarity')[d.rar], subC: RARITY[d.rar], text: t('sh.tDeco', t('deco')[d.id]), file: `hraz-${d.id}` };
  }
  if (item.kind === 'ach') {
    const a = ACHIEVEMENTS.find((x) => x.id === item.id), tn = t('sh.tiers')[item.tier - 1];
    return { kicker: t('sh.kAch'), title: t(`ach.${a.id}`), sub: `${tn} · ${t(`ach.${a.id}.d`, a.tiers[item.tier - 1])}`, subC: ['#d08a4e', '#c9d6e3', '#ffd166', '#9ff3ff'][item.tier - 1], text: t('sh.tAch', t(`ach.${a.id}`), tn), file: `hraz-${a.id}-${item.tier}` };
  }
  const idx = item.kind === 'stage' ? item.index : lvl.index;
  const name = LEVELS[idx].name;
  return { kicker: item.kind === 'stage' ? t('sh.kStage') : t('sh.kDam'), title: name, sub: t('sh.damSub', fmtLogs(logs), idx + 1, LEVELS.length), subC: '#e0a85a', text: t('sh.tDam', name, fmtLogs(logs)), file: 'hraz-dam', dam: dl };
}

async function shareImage(item, stats, cfg) {
  await shareFontsReady();
  const info = shareInfo(item, stats);
  const C = document.createElement('canvas'); C.width = SHARE_W; C.height = SHARE_H;
  const x = C.getContext('2d');
  x.imageSmoothingEnabled = false;
  const gr = x.createLinearGradient(0, 0, 0, SHARE_H); gr.addColorStop(0, '#0d1d33'); gr.addColorStop(1, '#03070d');
  x.fillStyle = gr; x.fillRect(0, 0, SHARE_W, SHARE_H);
  x.fillStyle = '#1d3350';
  x.fillRect(0, 0, SHARE_W, 6); x.fillRect(0, SHARE_H - 6, SHARE_W, 6); x.fillRect(0, 0, 6, SHARE_H); x.fillRect(SHARE_W - 6, 0, 6, SHARE_H);
  // logo a název
  try { x.drawImage(await shareLoadImg('icons/icon128.png'), 40, 34, 64, 64); } catch { /* nic */ }
  sharePx(x, 'HRAZ', 118, 44, 44, '#e8f0f8', 400);
  x.textBaseline = 'top';
  if (item.kind === 'dam' || item.kind === 'stage') {
    // hráz přes celou šířku, pod ní název stupně
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:1120px;height:330px';
    document.body.appendChild(host);
    const prev = DAM_CFG; DAM_CFG = cfg;
    mountDam(host, info.dam, { p: 4, h: 328, static: true, key: 'hraz-share-tmp' });
    DAM_CFG = prev;
    try { localStorage.removeItem('hraz-share-tmp'); } catch { /* nic */ }
    const dc = host.querySelector('canvas');
    if (dc) { x.drawImage(dc, 40, 118, dc.width * 4, dc.height * 4); x.fillStyle = '#1d3350'; x.fillRect(40, 446, 1120, 3); }
    host.remove();
    x.font = '400 24px Pixel'; x.fillStyle = '#8aa3bd';
    x.fillText(info.kicker, 40, 470);
    sharePx(x, info.title, 40, 500, 52, '#e8f0f8', 640);
    x.font = '600 26px Pixel'; x.fillStyle = info.subC; x.textAlign = 'right';
    x.fillText(info.sub, 1160, 512);
    x.textAlign = 'left';
  } else {
    // velký obrázek vlevo, text vpravo
    let src = null;
    if (item.kind === 'wood') src = shareSrc(woodImg(WOODS.find((w) => w.id === item.id), true));
    else if (item.kind === 'deco') src = shareSrc(decoImg(item.id, true));
    else src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(medalSvg(item.tier).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" '));
    x.fillStyle = '#0a1422'; x.fillRect(60, 130, 340, 340);
    x.fillStyle = info.subC; x.fillRect(60, 130, 340, 4); x.fillRect(60, 466, 340, 4); x.fillRect(60, 130, 4, 340); x.fillRect(396, 130, 4, 340);
    try { const im = await shareLoadImg(src); x.drawImage(im, 90, 160, 280, 280); } catch { /* nic */ }
    x.font = '400 28px Pixel'; x.fillStyle = '#8aa3bd';
    x.fillText(info.kicker, 450, 150);
    const h = sharePx(x, info.title, 450, 192, 72, '#e8f0f8', 700);
    x.font = '600 28px Pixel'; x.fillStyle = info.subC;
    shareTextLines(x, info.sub, 450, 192 + h + 18, 690, 36);
  }
  // pozvánka a odkaz
  x.font = '400 26px Pixel'; x.fillStyle = '#b9cadb';
  x.fillText(t('sh.foot'), 40, 574);
  x.font = '600 30px Pixel'; x.fillStyle = '#e0a85a'; x.textAlign = 'right';
  x.fillText('hraz.hrot.org', 1160, 570);
  x.textAlign = 'left';
  const blob = await new Promise((r) => C.toBlob(r, 'image/png'));
  return { blob, url: C.toDataURL('image/png'), text: `${info.text} ${SHARE_URL}`, file: `${info.file}.png`, title: info.title };
}

function shareClose() {
  const bg = document.getElementById('shareBg');
  if (!bg) return;
  bg.remove();
  document.removeEventListener('keydown', shareKey);
  shareClose.back?.focus?.();
}
function shareKey(e) { if (e.key === 'Escape') shareClose(); }

async function copyTextSafe(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* starší cesta */ }
  const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* nic */ }
  ta.remove(); return ok;
}

// Otevře okno sdílení. Jen na klik uživatele, nikdy samo.
async function openShare(item, stats, cfg) {
  shareClose();
  shareClose.back = document.activeElement;
  const bg = document.createElement('div');
  bg.id = 'shareBg'; bg.className = 'share-bg';
  bg.innerHTML = `<div class="share pxbox" role="dialog" aria-modal="true" aria-labelledby="shareT">
    <div class="row spread"><b id="shareT">${t('sh.title')}</b><button class="sm" id="shareX" aria-label="${t('sh.close')}">✕</button></div>
    <div class="share-img"><span class="faint small">${t('sh.making')}</span></div>
    <p class="small muted share-txt" id="shareTxt"></p>
    <div class="row wrap-row share-btns" id="shareBtns"></div>
    <div class="small faint" id="shareMsg" aria-live="polite"></div></div>`;
  document.body.appendChild(bg);
  bg.addEventListener('click', (e) => { if (e.target === bg) { shareClose(); } });
  document.getElementById('shareX').onclick = () => { shareClose(); };
  document.addEventListener('keydown', shareKey);
  let res;
  try { res = await shareImage(item, stats, cfg); } catch (e) { document.getElementById('shareMsg').textContent = String(e); return; }
  if (!document.getElementById('shareBg')) return;
  bg.querySelector('.share-img').innerHTML = `<img src="${res.url}" alt="${escapeHtml(res.title)}" width="${SHARE_W}" height="${SHARE_H}">`;
  document.getElementById('shareTxt').textContent = res.text;
  const msg = (k) => { document.getElementById('shareMsg').textContent = t(k); };
  const file = typeof File === 'function' ? new File([res.blob], res.file, { type: 'image/png' }) : null;
  const canFiles = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
  const canImg = !!(typeof ClipboardItem === 'function' && navigator.clipboard?.write);
  const btns = [];
  if (canFiles || navigator.share) btns.push(`<button class="solid" data-sh="share">${t('sh.share')}</button>`);
  if (canImg) btns.push(`<button data-sh="img">${t('sh.copyImg')}</button>`);
  btns.push(`<button data-sh="dl">${t('sh.download')}</button>`, `<button data-sh="txt">${t('sh.copyTxt')}</button>`);
  const box = document.getElementById('shareBtns');
  box.innerHTML = btns.join('');
  const act = {
    share: async () => {
      try {
        await navigator.share(canFiles ? { files: [file], text: res.text, title: 'Hraz' } : { text: res.text, url: SHARE_URL, title: 'Hraz' });
      } catch (e) { if (e?.name !== 'AbortError') msg('sh.fail'); }
    },
    img: async () => {
      try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': res.blob })]); msg('sh.imgCopied'); } catch { msg('sh.fail'); }
    },
    dl: () => {
      const a = document.createElement('a'); a.href = res.url; a.download = res.file; document.body.appendChild(a); a.click(); a.remove();
      msg('sh.saved');
    },
    txt: async () => { if (await copyTextSafe(res.text)) { msg('sh.txtCopied'); } else msg('sh.fail'); },
  };
  box.querySelectorAll('[data-sh]').forEach((b) => b.onclick = () => act[b.dataset.sh]());
  box.querySelector('button')?.focus();
}
