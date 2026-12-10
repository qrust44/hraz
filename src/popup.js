const $ = (id) => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle('hidden', !on);
let picked = { minutes: null, groupIds: null };
let state, tabHost = '', dam = null, lang = null;

async function render() {
  state = await loadAll();
  const { config, stats } = state;
  const f = config.features;
  const focus = computeFocus(state);
  if (lang !== LANG) { lang = LANG; applyI18n(); }

  $('logs').textContent = f.rewards ? fmtLogs(stats.stars) : '';
  show('damWrap', f.rewards && config.onboarded);
  if (f.rewards && config.onboarded) {
    const dl = damLogsShown(stats), lvl = levelInfo(dl);
    $('damCap').innerHTML = `<b>${lvl.name}</b><span>${lvl.next ? t('toNext', lvl.next.at - dl, lvl.next.name) : t('complete')}</span>`;
    const wk = JSON.stringify([config.settings.buildWoods ?? null, config.settings.deco ?? null]);
    DAM_CFG = config;
    if (dam && dam.wk !== wk) { dam.wk = wk; dam.refresh(); }
    if (!dam) (dam = mountDam($('dam'), dl, { p: 2, h: 112, cx: 0.62, key: 'hraz-dam-seen-popup' })).wk = wk;
    else dam.set(dl);
  }

  show('setup', !config.onboarded);
  const running = focus.active;
  show('focusIdle', config.onboarded && f.focus && !running);
  show('focusRun', running);
  if (running) renderRunning(focus); else if (f.focus) renderIdle();

  renderSite();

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

function renderIdle() {
  const groups = state.config.groups;
  if (!picked.groupIds) picked.groupIds = (state.config.lastGroups || groups.map((g) => g.id)).filter((id) => groups.some((g) => g.id === id));
  renderDuration();
  $('groups').innerHTML = groups.map((g) => `<span class="chip ${picked.groupIds.includes(g.id) ? 'on' : ''}" data-id="${g.id}">${escapeHtml(g.name)}</span>`).join('') || `<span class="small faint">${t('p.addSitesFirst')}</span>`;
  $('groups').querySelectorAll('.chip').forEach((c) => c.onclick = () => {
    const id = c.dataset.id;
    picked.groupIds = picked.groupIds.includes(id) ? picked.groupIds.filter((x) => x !== id) : [...picked.groupIds, id];
    renderIdle();
  });
  $('startBtn').disabled = !picked.groupIds.length;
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
  const est = state.config.features.rewards ? (picked.minutes + Math.round(picked.minutes / 5)) * ($('deep').checked ? 2 : 1) : 0;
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

function renderSite() {
  const card = $('siteCard');
  if (!state.config.onboarded || !tabHost) { show('siteCard', false); return; }
  show('siteCard', true);
  const st = siteStatus(state, tabHost);
  const groups = state.config.groups;
  const deep = computeFocus(state).deep;
  const ownGroup = groups.find((g) => g.domains.some((d) => hostMatches(tabHost, d)));
  let html, key;
  if (ownGroup) {
    const passLeft = st?.passed ? st.passUntil - Date.now() : 0;
    key = ['own', ownGroup.id, ownGroup.level, deep, passLeft > 0 ? fmtClock(passLeft) : '', LANG].join('|');
    html = `<div class="label"><span>${t('p.thisSite')}</span><span>${escapeHtml(ownGroup.name)}</span></div>
      <div class="host">${escapeHtml(tabHost)}</div>
      ${passLeft > 0 ? `<div class="row spread" style="margin-bottom:12px"><span class="small muted">${t('p.passLeft', fmtClock(passLeft))}</span><button class="sm" id="endPass">${t('p.leaveNow')}</button></div>` : ''}
      ${levelPickerHtml(ownGroup.id, ownGroup.level, state.config.features)}
      <p class="tiny faint" style="margin-top:8px">${deep ? t('p.deepLocked') : escapeHtml(levelDesc(ownGroup.level)) + t('p.wholeList')}</p>`;
  } else {
    key = ['add', groups.map((g) => g.id + g.name).join(), LANG].join('|');
    html = `<div class="label"><span>${t('p.thisSite')}</span></div>
      <div class="host">${escapeHtml(tabHost)}</div>
      <p class="small muted" style="margin-bottom:10px">${t('p.addPrompt')}</p>
      <div class="chips">${groups.map((g) => `<span class="chip" data-add="${g.id}">${escapeHtml(g.name)}</span>`).join('')}
      <span class="chip" data-add="__new">${t('p.newList')}</span></div>`;
  }
  if (card.dataset.k === key) return;
  card.dataset.k = key;
  card.innerHTML = html;
  card.querySelectorAll('.lvl').forEach((x) => x.onclick = async () => {
    if (deep) return;
    ownGroup.level = x.dataset.level;
    await saveConfig(state.config);
  });
  const ep = $('endPass');
  if (ep) ep.onclick = async () => { await api.runtime.sendMessage({ type: 'pass-end', host: tabHost }); window.close(); };
  card.querySelectorAll('[data-add]').forEach((c) => c.onclick = async () => {
    const domain = cleanDomain(tabHost);
    if (!domain) return;
    let g = groups.find((x) => x.id === c.dataset.add);
    if (!g) { g = newGroup(domain, '', [], defaultLevel(state.config.features)); groups.push(g); }
    g.domains.push(domain);
    await saveConfig(state.config);
  });
}

$('startBtn').onclick = async () => {
  const now = Date.now();
  state.config.lastGroups = picked.groupIds;
  state.config.lastMinutes = picked.minutes;
  await saveConfig(state.config);
  await api.storage.local.set({
    breakUntil: 0,
    session: { start: now, end: now + picked.minutes * 60000, groupIds: picked.groupIds, deep: $('deep').checked, breaksLeft: state.config.settings.breaksPerSession },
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
  try {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    const url = tab?.url || '';
    tabHost = hostOf(url);
    // Když je karta na bráně Hrazu, ukaž web, na který vede.
    if (!tabHost && url.startsWith(api.runtime.getURL('gate.html'))) tabHost = hostOf((url.split('#')[1] || '').replace(/^!/, ''));
  } catch { /* nic */ }
  await render();
  checkPerm();
  setInterval(render, 1000);
  api.storage.onChanged.addListener(() => render());
})();
