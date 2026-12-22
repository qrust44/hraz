const $ = (id) => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle('hidden', !on);
let picked = { minutes: null };
let state, dam = null, lang = null;

async function render() {
  state = await loadAll();
  const { config, stats } = state;
  const f = config.features;
  const focus = computeFocus(state);
  if (lang !== LANG) { lang = LANG; applyI18n(); }

  $('logs').textContent = f.rewards ? fmtLogs(stats.stars) : '';
  const showDam = f.rewards && config.onboarded && config.settings.popDam;
  show('damWrap', showDam);
  if (showDam) {
    const dl = damLogsShown(stats), lvl = levelInfo(dl);
    $('damCap').innerHTML = `<span class="stg">${lvl.index + 1}/${LEVELS.length} · <b>${escapeHtml(lvl.name)}</b></span><span>${lvl.next ? t('toNext', lvl.next.at - dl, lvl.next.name) : t('complete')}</span>`;
    const wk = JSON.stringify([config.settings.buildWoods ?? null, config.settings.deco ?? null]);
    DAM_CFG = config;
    if (dam && dam.wk !== wk) { dam.wk = wk; dam.refresh(); }
    if (!dam) (dam = mountDam($('dam'), dl, { p: 2, h: 201, cx: 0.62, key: 'hraz-dam-seen-popup' })).wk = wk;
    else dam.set(dl);
  }

  show('setup', !config.onboarded);
  const running = focus.active;
  show('focusIdle', config.onboarded && f.focus && !running);
  show('focusRun', running);
  // bez funkce soustředění zůstanou v okně aspoň vypínače seznamů
  show('listsOnly', config.onboarded && !f.focus && !running && config.groups.length > 0);
  if (config.onboarded && !f.focus && !running) renderLists($('groups2'));
  if (running) renderRunning(focus); else if (f.focus) renderIdle();


  show('stats', config.settings.popStats);
  const td = today(stats);
  const cells = [[fmtMin(td.distract), t('st.distract'), 'dist'], [`${td.resisted}×`, t('st.resisted'), 'res']];
  cells.push(f.focus ? [fmtMin(td.focus), t('st.focus'), 'foc'] : [`${td.opened}×`, t('st.continued'), 'dist']);
  const key = JSON.stringify(cells);
  if ($('stats').dataset.k !== key) {
    $('stats').dataset.k = key;
    $('stats').innerHTML = cells.map(([v, l, c]) => `<div class="k-${c}"><div class="ph" data-nowrap>${v}</div><div class="label">${l}</div></div>`).join('');
  }
  pxAll();
}

// Seznamy jako vypínače: vypnutý seznam se nezavře při soustředění a neplatí pro něj ani jeho stupeň
// (nádech, limit, blok). Volba se pamatuje, dokud seznam znovu nezapneš.
function renderLists(el) {
  const groups = state.config.groups;
  el.innerHTML = groups.map((g) => `<span class="chip ${g.paused ? 'paused' : 'on'}" data-id="${g.id}" title="${escapeHtml(g.paused ? t('p.listOff') : levelName(g.level))}">${escapeHtml(g.name)}</span>`).join('') || `<span class="small faint">${t('p.addSitesFirst')}</span>`;
  el.querySelectorAll('.chip').forEach((c) => c.onclick = async () => {
    if (computeFocus(state).active) return; // během soustředění se seznamy nevypínají
    const g = groups.find((x) => x.id === c.dataset.id);
    if (!g) return;
    g.paused = !g.paused;
    await saveConfig(state.config);
  });
}
function renderIdle() {
  renderDuration();
  renderLists($('groups'));
  $('startBtn').disabled = !state.config.groups.some((g) => !g.paused && g.domains.length);
}

// Délka soustředění: posuvník do 2 h (v nastavení 3 h); s pokročilou volbou i přesný čas do 24 h.
const DUR_RAMP = [[5, '#7cc4ff'], [25, '#5ee0c0'], [50, '#9be15d'], [75, '#ffd166'], [120, '#f08a5d'], [180, '#ff5a6a'], [600, '#c77dff'], [1440, '#ff7ad9']];
function durColor(m) {
  let i = DUR_RAMP.findIndex(([x]) => x >= m);
  if (i <= 0) return DUR_RAMP[i < 0 ? DUR_RAMP.length - 1 : 0][1];
  const [a, ca] = DUR_RAMP[i - 1], [b, cb] = DUR_RAMP[i], k = (m - a) / (b - a);
  const c = mixRgb(hexRgb(ca), hexRgb(cb), k);
  return `rgb(${c.join(',')})`;
}
function renderDuration() {
  const st = state.config.settings, max = focusMax(st), any = st.focusRange === 'any';
  picked.minutes = Math.min(max, Math.max(5, picked.minutes ?? state.config.lastMinutes ?? 25));
  const r = $('durRange');
  r.max = max; r.step = max > 180 ? 15 : 5;
  if (document.activeElement !== r) r.value = picked.minutes;
  r.style.setProperty('--pct', `${((picked.minutes - 5) / (max - 5)) * 100}%`);
  // barva roste s délkou: krátké chladně modré, dlouhé teplé až červené (a celodenní fialové)
  const c = durColor(picked.minutes);
  r.style.setProperty('--fc', c); $('durVal').style.color = c;
  pxSet($('durVal'), fmtMin(picked.minutes));
  $('durExact').classList.toggle('hidden', !any);
  // kolik klád za celé soustředění: minuta = kláda (v hlubokém dvě) + bonus za dokončení, stejně jako v background.js
  const est = state.config.features.rewards ? (picked.minutes * ($('deep').checked ? 2 : 1) + focusBonus(picked.minutes, $('deep').checked)) * focusBoost(state.config) : 0;
  $('durLogs').classList.toggle('hidden', !est);
  if (est) $('durLogs').innerHTML = t('p.estLogs', est);
  if (any && document.activeElement !== $('durH') && document.activeElement !== $('durM')) {
    $('durH').value = Math.floor(picked.minutes / 60); $('durM').value = picked.minutes % 60;
  }
}
$('durRange').oninput = () => { picked.minutes = +$('durRange').value; renderDuration(); };
$('deep').addEventListener('change', () => renderDuration());
$('durH').onchange = $('durM').onchange = () => {
  picked.minutes = Math.min(1440, Math.max(5, (+$('durH').value || 0) * 60 + (+$('durM').value || 0)));
  renderDuration();
};

function renderRunning(focus) {
  const s = state.session && state.session.end > Date.now() ? state.session : null;
  const tags = [];
  if (focus.paused) tags.push(`<span class="tag">${t('tag.paused')}</span>`);
  else tags.push(`<span class="tag live"><span class="dot"></span>${t('tag.running')}</span>`);
  if (focus.deep) tags.push(`<span class="tag deep">${t('tag.deep')}</span>`);
  $('runTags').innerHTML = tags.join(' ');
  const sched = focus.sources.find((x) => x.kind === 'schedule');
  if (s) {
    const left = s.end - Date.now();
    pxSet($('timeLeft'), fmtClock(focus.paused ? state.breakUntil - Date.now() : left));
    $('runLabel').textContent = focus.paused ? t('p.breakEnds') : t('p.focusLeft');
    $('runBar').style.width = `${(100 * (1 - left / (s.end - s.start))).toFixed(1)}%`;
  } else {
    pxSet($('timeLeft'), focus.paused ? fmtClock(state.breakUntil - Date.now()) : t('p.schedule'));
    $('runLabel').textContent = focus.paused ? t('p.breakEnds') : `${t('p.schedule')}: ${sched ? sched.name : ''}`;
    $('runBar').style.width = '100%';
  }
  const st = state.config.settings;
  const breaksLeft = s ? s.breaksLeft : st.breaksPerSession;
  $('breakBtn').disabled = focus.deep || focus.paused || breaksLeft <= 0;
  $('breakBtn').textContent = focus.deep ? t('p.noBreaks') : focus.paused ? t('p.breakRunning') : t('p.break', st.breakMinutes, breaksLeft);
  show('stopBtn', !!s && !focus.deep);
}

$('startBtn').onclick = async () => {
  const now = Date.now();
  state.config.lastMinutes = picked.minutes;
  await saveConfig(state.config);
  await api.storage.local.set({
    breakUntil: 0,
    session: { start: now, end: now + picked.minutes * 60000, groupIds: state.config.groups.filter((g) => !g.paused).map((g) => g.id), deep: $('deep').checked, breaksLeft: state.config.settings.breaksPerSession },
  });
};
$('breakBtn').onclick = async () => {
  const upd = { breakUntil: Date.now() + state.config.settings.breakMinutes * 60000 };
  if (state.session) upd.session = { ...state.session, breaksLeft: state.session.breaksLeft - 1 };
  await api.storage.local.set(upd);
};
$('stopBtn').onclick = async () => {
  if (!confirm(t('p.stopConfirm'))) return;
  await api.storage.local.set({ session: null, breakUntil: 0 });
};
$('openDash').onclick = () => { api.runtime.openOptionsPage(); window.close(); };
$('openSet').onclick = () => { api.tabs.create({ url: api.runtime.getURL('dashboard.html#nastaveni') }); window.close(); };
$('setupBtn').onclick = () => { api.tabs.create({ url: api.runtime.getURL('welcome.html') }); window.close(); };

async function checkPerm() {
  try { show('permWarn', !(await api.permissions.contains({ origins: ['<all_urls>'] }))); } catch { /* nevadí */ }
}
$('grantBtn').onclick = async () => { await api.permissions.request({ origins: ['<all_urls>'] }); checkPerm(); };

(async () => {
  await render();
  checkPerm();
  setInterval(render, 1000);
  api.storage.onChanged.addListener(() => render());
})();
