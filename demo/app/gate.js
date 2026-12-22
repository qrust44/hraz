/* Brána Hrazu: zpomalení (styl OneSec), denní limit nebo tvrdý blok – podle stupně ochrany. */
const app = document.getElementById('app');
const water = document.getElementById('water');
let raw = location.hash.slice(1);
// ?ov=1: brána leží v překryvu přes stránku (overlay.js), stránka pod ní zůstává načtená
const overlay = new URLSearchParams(location.search).has('ov');
if (overlay) api.runtime.sendMessage({ type: 'overlay-ready' }).catch(() => {});
const swept = raw.startsWith('!'); // karta byla přesměrována až během prohlížení (vypršel čas, začalo soustředění)
if (swept) raw = raw.slice(1);
let target = raw;
if (target && !/^https?:/i.test(target)) { try { target = decodeURIComponent(target); } catch { target = ''; } }
const host = hostOf(target);

let state, status, phase = 'init', breathLeft = 0, intent = null, minutes = 5, viewSent = false, breathTimer = null, quoteIx = Math.random();

document.getElementById('site').innerHTML = host ? `→ <b>${escapeHtml(host)}</b>` : '';

async function refresh() {
  state = await loadAll();
  status = siteStatus(state, host);
  if (!status || status.passed) { navTo(target); return false; }
  return true;
}

/* ---------- pixelová voda (canvas, pixel = 4 px) ---------- */
const WP = 4;
const wc = document.getElementById('waterC'), wx = wc.getContext('2d');
function sizeWater() {
  wc.width = Math.ceil(innerWidth / WP); wc.height = Math.ceil(innerHeight / WP);
  wc.style.width = `${wc.width * WP}px`; wc.style.height = `${wc.height * WP}px`;
}
function drawWater(now) {
  const W = wc.width, H = wc.height;
  const img = wx.createImageData(W, H), d = new Uint32Array(img.data.buffer);
  const cols = DCU.water, tick = Math.floor(now / 120);
  const surf = (x) => 3 + Math.round(1.6 * Math.sin((x + tick * 1.5) / 9) + Math.sin((x - tick) / 4.3) * 0.8);
  for (let x = 0; x < W; x++) {
    const s = surf(x);
    for (let y = s; y < H; y++) {
      const dd = y - s;
      let c;
      if (dd === 0) c = ((x * 3 + tick) % 19) < 7 ? cols[0] : cols[1];
      else if (dd < 3) c = cols[dd === 1 && ((x + tick) % 13) < 4 ? 1 : 2];
      else {
        const f = 3 + Math.min(1, dd / (H * 0.8)) * (cols.length - 4), b = Math.floor(f);
        c = cols[Math.min(cols.length - 1, b + ((f - b) > 0.55 && ((x + y) & 1) ? 1 : 0))];
      }
      d[y * W + x] = c;
    }
  }
  const r = rng(4);
  for (let i = 0; i < W / 3; i++) { const x = Math.floor(r() * W), y = 8 + Math.floor(r() * (H - 8)), ph = Math.floor(r() * 11); if ((tick + ph) % 11 < 2) d[y * W + x] = cols[2]; }
  wx.putImageData(img, 0, 0);
}
let waterOn = false;
function waterLoop(now) { if (waterOn) { drawWater(now); setTimeout(() => requestAnimationFrame(waterLoop), 90); } }
sizeWater(); addEventListener('resize', sizeWater);

function setWater(mode) { // 'in' | 'out' | 'rest' | 'hidden'
  water.style.display = mode === 'hidden' ? 'none' : '';
  water.classList.toggle('in', mode === 'in');
  water.classList.toggle('rest', mode === 'rest');
  const on = mode !== 'hidden';
  if (on && !waterOn) { waterOn = true; requestAnimationFrame(waterLoop); }
  waterOn = on;
}
// Animace nástupu jen poprvé, ne při každém překreslení.
let animated = false;
function show(html) {
  app.innerHTML = html;
  if (animated) app.querySelectorAll('.fade, .fade2, .fade3').forEach((el) => el.classList.remove('fade', 'fade2', 'fade3'));
  animated = true;
  pxAll(app);
}

async function start() {
  if (!host) { show(`<h1>${t('g.unknown')}</h1>`); return; }
  if (!(await refresh())) return;
  pxAll();
  if (!viewSent) { viewSent = true; api.runtime.sendMessage({ type: 'gate-view', host }).catch(() => {}); }
  clearInterval(breathTimer);
  if (status.level === 'block') { phase = 'block'; renderBlock(); return; }
  const g = status.group;
  breathLeft = status.level === 'nudge' ? 0 : status.level === 'pause' ? breathSeconds(state, g) : state.config.settings.breathBase;
  phase = breathLeft > 0 ? 'breath' : 'decide';
  phase === 'breath' ? renderBreath() : renderDecide();
}

/* ---------- 1) dýchání: hladina stoupá a klesá ---------- */
// Dýchá se v celých vlnách (nádech 3 s + výdech 3 s). S každým dalším otevřením ten den jich přibývá;
// kolik jich je a kolik zbývá, ukazují tečky, ať je jasné, proč vlna stoupá znovu.
const WAVE = 6;
function renderBreath() {
  const waves = Math.max(1, Math.round(breathLeft / WAVE)), opens = today(state.stats).opens[status.group.id] || 0;
  show(`
    <div class="kicker muted fade">${swept ? `${t('g.timeUp')}. ` : ''}${t('g.before')}</div>
    ${waves > 1 ? `<div class="wdots fade" id="wdots" aria-hidden="true">${'<i></i>'.repeat(waves)}</div><p class="small muted fade">${t('g.waves', waves, opens + 1)}</p>` : ''}
    <div class="ph breath-w fade2" id="ph" data-nowrap>${t('g.in')}</div>
    <div class="actions fade3"><button id="close">${t('g.dontWant')} <span class="kbd">Esc</span></button></div>`);
  document.getElementById('close').onclick = closeIt;
  const started = Date.now(), total = waves * WAVE;
  let inhale = null, doneW = -1;
  const step = () => {
    const el = (Date.now() - started) / 1000;
    breathLeft = Math.max(0, Math.ceil(total - el));
    const ph = document.getElementById('ph');
    if (!ph) return clearInterval(breathTimer);
    const nowIn = (el % WAVE) < WAVE / 2; // nádech 3 s, výdech 3 s (celá vlna 6 s)
    if (nowIn !== inhale) { inhale = nowIn; pxSet(ph, nowIn ? t('g.in') : t('g.out')); setWater(nowIn ? 'in' : 'out'); }
    const w = Math.min(waves, Math.floor(el / WAVE));
    if (w !== doneW) { doneW = w; document.querySelectorAll('#wdots i').forEach((d, i) => { d.className = i < w ? 'f' : i === w ? 'c' : ''; }); }
    if (breathLeft <= 0) { clearInterval(breathTimer); phase = 'decide'; renderDecide(); }
  };
  setWater('out');
  requestAnimationFrame(() => requestAnimationFrame(step));
  breathTimer = setInterval(step, 200);
}

/* ---------- 2) rozhodnutí ---------- */
function renderDecide() {
  setWater('rest');
  const g = status.group;
  const td = today(state.stats);
  const opens = td.opens[g.id] || 0;
  const rewards = state.config.features.rewards;
  const isLimit = status.level === 'limit';
  const used = td.usage[g.id] || 0;
  const pUsed = isLimit ? limitUsed(state, g) : 0, pTotal = isLimit ? limitTotal(state, g) : 0;
  const remaining = isLimit ? Math.max(1, pTotal - pUsed) : Infinity;
  const maxM = Math.max(1, Math.min(15, remaining));
  minutes = Math.max(1, Math.min(maxM, minutes));

  const title = swept ? t('g.tTimeUp') : opens === 0 ? t('g.tFirst') : t('g.tAgain');
  const lead = swept ? t('g.lTimeUp') : opens === 0 ? t('g.lFirst') : t('g.lAgain', opens + 1);
  const intents = I18N[LANG].intents || I18N.en.intents;

  show(`
    <h1 class="fade">${title}</h1>
    <p class="lead fade2">${lead}</p>
    <div class="meta fade2">
      <div><div class="ph" data-nowrap>${opens}×</div><div class="label">${t('g.opened')}</div></div>
      <div><div class="ph" data-nowrap>${used} min</div><div class="label">${t('g.spent')}</div></div>
      ${isLimit ? `<div><div class="ph" data-nowrap ${pUsed / pTotal > .8 ? 'style="color:var(--danger)"' : ''}>${Math.max(0, pTotal - pUsed)} min</div><div class="label">${t('g.remainingP', periodLabel(g))}</div></div>` : ''}
    </div>
    ${status.level === 'pause' ? `<div class="intents fade3"><div class="label" style="margin-bottom:10px">${t('g.why')} <span class="faint">(${t('g.optional')})</span></div>
      <div class="chips">${Object.entries(intents).map(([id, label]) => `<span class="chip ${intent === id ? 'on' : ''}" data-i="${id}">${label}</span>`).join('')}</div>
      ${intent === 'bored' ? `<p class="small muted" style="margin-top:10px">${t('g.bored')}</p>` : ''}</div>` : ''}
    <div class="actions fade3">
      <button class="solid big" id="close">${t('g.closeBack')} ${rewards ? `<span class="reward">+${fmtLogs(APP.RESIST_STARS)}</span>` : ''}</button>
      <div class="continue">
        <div class="mins"><span class="ph" id="minsV" data-nowrap>${minutes} min</span>
          <input type="range" class="slider" id="mins" min="1" max="${maxM}" step="1" value="${minutes}" ${maxM === 1 ? 'disabled' : ''}></div>
        <button class="go" id="go">${t('g.continue')}</button>
      </div>
    </div>`);
  document.getElementById('close').onclick = closeIt;
  document.getElementById('go').onclick = goOn;
  const mr = document.getElementById('mins');
  const updM = () => {
    minutes = +mr.value;
    pxSet(document.getElementById('minsV'), `${minutes} min`);
    mr.style.setProperty('--pct', `${maxM > 1 ? ((minutes - 1) / (maxM - 1)) * 100 : 100}%`);
    mr.style.setProperty('--fc', minutes <= 5 ? '#6fd6a0' : minutes <= 10 ? '#ffd166' : '#ff9f43');
  };
  mr.oninput = updM; updM();
  document.querySelectorAll('[data-i]').forEach((c) => c.onclick = () => { intent = intent === c.dataset.i ? null : c.dataset.i; renderDecide(); });
  addQuote();
}

/* ---------- 3) tvrdý blok ---------- */
function renderBlock() {
  setWater('hidden');
  const rewards = state.config.features.rewards;
  const { reason, focus } = status;
  const s = state.session && state.session.end > Date.now() ? state.session : null;
  let kicker = t('g.blocked'), title = t('g.tClosed'), lead = '', extra = '';
  if (reason === 'focus') {
    kicker = s ? t('g.focusRunning') : t('g.scheduleK', escapeHtml(focus.sources.find((x) => x.kind === 'schedule')?.name || ''));
    title = t('g.tNotNow');
    lead = t('g.lNotNow');
    if (s) extra = `<div class="ph bigtime" id="left" data-nowrap>${fmtClock(s.end - Date.now())}</div><div class="label">${t('g.untilEnd')}</div>`;
  } else if (reason === 'limit') {
    const g = status.group, reset = limitReset(g);
    kicker = t('g.limitKP', escapeHtml(g.name), periodLabel(g));
    title = (g.limitPeriod || 'day') === 'day' ? t('g.tEnough') : t('g.tEnoughP');
    lead = status.opensCap ? t('g.lOpens', g.limitOpens)
      : (g.limitPeriod || 'day') === 'day' ? t('g.lEnough', limitUsed(state, g), limitTotal(state, g))
      : t('g.lEnoughP', limitUsed(state, g), limitTotal(state, g), reset ? reset.toLocaleDateString(LANG === 'cs' ? 'cs-CZ' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : null);
    // prodloužení za minihru
    if (!status.opensCap && extendMax(state.config.settings) > 0) extra = `<button class="game-btn" id="playBtn" style="margin-top:28px">${t('g.play')}</button>`;
  } else {
    lead = t('g.lRule');
  }
  const st = state.config.settings;
  const breaksLeft = s ? s.breaksLeft : st.breaksPerSession;
  const canBreak = reason === 'focus' && !focus.deep;
  show(`
    <div class="kicker muted fade">${kicker}</div>
    <h1 class="fade">${title}</h1>
    <p class="lead fade2">${lead}</p>
    ${extra}
    <div class="actions fade3">
      <button class="solid big" id="close">${t('g.backToWork')} ${rewards ? `<span class="reward">+${fmtLogs(APP.RESIST_STARS)}</span>` : ''}</button>
      ${canBreak ? `<button id="brk" ${breaksLeft <= 0 ? 'disabled' : ''}>${breaksLeft > 0 ? t('g.break', st.breakMinutes, breaksLeft) : t('g.noBreaks')}</button>` : ''}
      ${reason === 'focus' && focus.deep ? `<p class="wood" style="margin-top:6px">${t('g.deepNote')}</p>` : ''}
    </div>`);
  document.getElementById('close').onclick = closeIt;
  const pb = document.getElementById('playBtn');
  if (pb) pb.onclick = renderGame;
  const brk = document.getElementById('brk');
  if (brk) brk.onclick = async () => {
    const upd = { breakUntil: Date.now() + st.breakMinutes * 60000 };
    if (s) upd.session = { ...s, breaksLeft: s.breaksLeft - 1 };
    await api.storage.local.set(upd);
  };
  addQuote();
}

/* ---------- 4) minihra za pár minut navíc ----------
   Hra trvá nejvýš 30 s. Kdo ji vyhraje, vybírá hned; kdo ne, po 30 s stejně.
   Čím víc her ten den (napříč seznamy), tím je další těžší. */
const GAME_SECONDS = 30;
function gamesToday() { return Object.values(today(state.stats).extN || {}).reduce((a, b) => a + b, 0); }
function renderGame() {
  phase = 'game';
  const lv = gamesToday();
  show(`<div class="kicker muted fade">${t('g.gameLv', Math.min(7, lv + 1))}</div>
    <h1 class="fade" style="font-size:56px" id="gTitle"></h1>
    <p class="lead fade2" id="gLead"></p>
    <div class="bar v gtimer fade2"><i id="gTimer" style="width:100%"></i></div>
    <div class="game fade2" id="game"></div>
    <div class="actions fade3"><p class="small muted">${t('g.lvNote')}</p><button class="text" id="gBack">${t('g.gameBack')}</button></div>`);
  let over = false;
  const finish = (won) => { if (over) return; over = true; clearTimeout(to); renderPick(won); };
  const to = setTimeout(() => finish(false), GAME_SECONDS * 1000);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const b = document.getElementById('gTimer');
    if (b) { b.style.transition = `width ${GAME_SECONDS}s steps(${GAME_SECONDS})`; b.style.width = '0%'; }
  }));
  const id = playRandomGame(document.getElementById('game'), () => finish(true), lv);
  pxSet(document.getElementById('gTitle'), t(`gm.${id}`));
  document.getElementById('gLead').textContent = t(`gm.${id}.d`);
  document.getElementById('gBack').onclick = () => { over = true; clearTimeout(to); phase = 'block'; renderBlock(); };
}
function renderPick(won) {
  phase = 'game';
  const g = status.group, max = Math.max(1, extendMax(state.config.settings));
  let m = Math.min(5, max);
  show(`<div class="kicker muted fade">${won ? t('g.gameWon') : t('g.gameTimeUp')}</div>
    <h1 class="fade">${t('g.pickT')}</h1>
    <div class="pick fade2">
      <div class="ph bigtime" id="pickVal" data-nowrap></div>
      <input type="range" class="slider" id="pickR" min="1" max="${max}" step="1" value="${m}" style="width:min(420px,80vw)">
    </div>
    <div class="actions fade3"><button class="solid big" id="pickGo"></button><button class="text" id="gBack">${t('g.gameBack')}</button></div>`);
  const r = document.getElementById('pickR');
  const upd = () => {
    m = +r.value;
    pxSet(document.getElementById('pickVal'), `+${m} min`);
    r.style.setProperty('--pct', `${max > 1 ? ((m - 1) / (max - 1)) * 100 : 100}%`);
    document.getElementById('pickGo').textContent = t('g.add', m);
  };
  r.oninput = upd; upd();
  document.getElementById('gBack').onclick = () => { phase = 'block'; renderBlock(); };
  document.getElementById('pickGo').onclick = async () => {
    await api.runtime.sendMessage({ type: 'limit-extend', groupId: g.id, minutes: m }).catch(() => ({}));
    show(`<div class="kicker muted fade">${t('g.gameWon')}</div><h1 class="fade">${t('g.added', m)}</h1>`);
    await new Promise((res) => setTimeout(res, 900));
    phase = 'init';
    start();
  };
}

function addQuote() {
  const st = state.config.settings;
  if (!document.querySelector('.quote') && (st.gateMsg || st.quotes)) {
    const qs = t('quotes');
    const q = document.createElement('div'); q.className = 'quote' + (st.gateMsg ? ' own' : ''); q.textContent = st.gateMsg || qs[Math.floor(quoteIx * qs.length)]; document.body.appendChild(q);
  }
}

/* ---------- akce ---------- */
// Ve webové ukázce se nenaviguje doopravdy, stránky obstará ukázkový „prohlížeč“.
// Jen na běžné webové adresy; cokoli jiného v odkazu brány (javascript:, data:…) se nepustí.
function navTo(url) {
  if (!/^https?:\/\//i.test(url)) return;
  if (overlay) { api.runtime.sendMessage({ type: 'overlay-off' }).catch(() => {}); return; } // stránka pod překryvem pokračuje
  if (globalThis.hrazDemo) hrazDemo.open(url); else location.replace(url);
}
async function closeIt() {
  const res = await api.runtime.sendMessage({ type: 'gate-close', host }).catch(() => ({}));
  if (res?.stars) {
    setWater('hidden');
    animated = false;
    show(`<div class="kicker muted fade">${t('g.good')}</div><h1 class="fade wood" data-low="#7a4a1c">+${fmtLogs(res.stars)}</h1>`);
    await new Promise((r) => setTimeout(r, 900));
  }
  if (globalThis.hrazDemo) { hrazDemo.close(); return; } // webová ukázka
  if (overlay) { await api.runtime.sendMessage({ type: 'overlay-close' }).catch(() => {}); return; }
  if (!swept && history.length > 1) { history.back(); return; }
  const tab = await api.tabs.getCurrent();
  const others = await api.tabs.query({ windowId: tab.windowId });
  if (others.length > 1) api.tabs.remove(tab.id);
  else location.replace('about:blank');
}

async function goOn() {
  document.getElementById('go').disabled = true;
  // u pauzy se ptáme proč; i „neřekl(a)“ se počítá, ať je v přehledu vidět celý obrázek
  const res = await api.runtime.sendMessage({ type: 'gate-continue', host, minutes, intent: intent || (status.level === 'pause' ? 'skip' : null) });
  if (res?.ok) navTo(target);
  else start();
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeIt(); });

// Hlídá změny (konec soustředění, pauza, propustka z jiné karty).
setInterval(async () => {
  if (phase === 'breath' || phase === 'game') return;
  const prevLevel = status?.level;
  if (!(await refresh())) return;
  if (status.level !== prevLevel) start();
  else if (phase === 'block') {
    const el = document.getElementById('left');
    if (el && state.session) pxSet(el, fmtClock(state.session.end - Date.now()));
  }
}, 1000);

start();
