const $ = (id) => document.getElementById(id);
let state, locked = false, editingSch = null, lang = null, heroDam = null, stagesKey = '';

const PAGES = [
  { id: 'prehled' },
  { id: 'weby' },
  { id: 'plany', feature: 'schedules' },
  { id: 'stavba', feature: 'rewards' },
  { id: 'nastaveni' },
];

// Pixelové ikonky v levém menu: každá stránka má svůj tvar a barvu, ať se člověk zorientuje na první pohled.
const NAV_ICON = {
  prehled: ['#7cc4ff', ['........', '......##', '......##', '...##.##', '...##.##', '##.##.##', '##.##.##', '##.##.##']],
  weby: ['#6fd6a0', ['..####..', '.#.##.#.', '#..##..#', '########', '#..##..#', '.#.##.#.', '..####..', '........']],
  plany: ['#ffd166', ['.#....#.', '########', '########', '#......#', '#.##.#.#', '#......#', '#.#.##.#', '########']],
  stavba: ['#d99c55', ['..####..', '.#....#.', '#..##..#', '#.#..#.#', '#.#..#.#', '#..##..#', '.#....#.', '..####..']],
  nastaveni: ['#b9a6ff', ['..#..#..', '.######.', '.##..##.', '###..###', '###..###', '.##..##.', '.######.', '..#..#..']],
};
function navIcon(id) {
  const [c, rows] = NAV_ICON[id] || NAV_ICON.prehled;
  let d = '';
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') d += `M${x} ${y}h1v1h-1z`; });
  return `<svg class="ni" width="18" height="18" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="${c}" d="${d}"/></svg>`;
}
function route() {
  const f = state?.config.features || {};
  const visible = PAGES.filter((p) => !p.feature || f[p.feature]);
  let page = location.hash.slice(1) || 'prehled';
  const toSupport = page === 'podpora'; // odkaz „Podpořit“ vede na sekci v nastavení
  if (toSupport) page = 'nastaveni';
  if (!visible.some((p) => p.id === page)) page = 'prehled';
  $('nav').innerHTML = visible.map((p) => `<a href="#${p.id}" class="${p.id === page ? 'on' : ''}" style="--nc:${NAV_ICON[p.id]?.[0] || 'var(--blue2)'}">${navIcon(p.id)}<span>${t(`nav.${p.id}`)}</span></a>`).join('');
  document.querySelectorAll('[data-page]').forEach((el) => el.classList.toggle('hidden', el.dataset.page !== page));
  document.querySelector('main').classList.toggle('wide', page === 'stavba'); // Stavba je širší kvůli náhledu hráze
  pxAll();
  if (toSupport) requestAnimationFrame(() => $('podporaSec').scrollIntoView({ block: 'start' }));
}
window.addEventListener('hashchange', route);

let woodsKey = null;
// „Nové“: co přibylo od minulé návštěvy stránky Stavba (základ se bere jednou při načtení)
let seenBase = null;
const SEEN_KEY = 'hraz-seen-logs';
const isNew = (cost, logs) => seenBase != null && cost > seenBase && cost <= logs;
const newBadge = (cost, logs) => isNew(cost, logs) ? `<span class="new">${t('d.new')}</span>` : '';
async function render() {
  state = await loadAll();
  if (!state.config.onboarded) { location.href = 'welcome.html'; return; }
  if (lang !== LANG) { lang = LANG; applyI18n(); stagesKey = ''; }
  locked = computeFocus(state).deep;
  // hráz se staví z vybraných dřev; když se výběr změní, překreslit
  DAM_CFG = state.config;
  const wk = JSON.stringify([state.config.settings.buildWoods ?? null, state.config.settings.deco ?? null]);
  if (wk !== woodsKey) { woodsKey = wk; heroDam?.refresh(); stagesKey = ''; }
  $('lockNote').classList.toggle('hidden', !locked);
  route();
  renderOverview();
  if (!editingSch) renderSchedules();
  renderGroups();
  renderRewards();
  renderSettings();
  renderVersion();
  pxAll();
}
async function renderLight() {
  state = await loadAll();
  renderOverview();
  renderRewards();
  pxAll();
}

/* ---------- Přehled ---------- */
function renderOverview() {
  for (const b of ['shareDam', 'shareDam2']) $(b).classList.toggle('hidden', !(state.stats.stars > 0)); // s nulou klád není co ukazovat
  const { stats, config } = state;
  const f = config.features;
  const dl = damLogsShown(stats), lvl = levelInfo(dl);
  const focus = computeFocus(state);
  pxSet($('pageLogs'), String(stats.stars));

  const td = today(stats);
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yd = stats.days[dayKey(y)]?.distract || 0;
  const now = new Date();
  const h = now.getHours();
  $('date').textContent = now.toLocaleDateString(t('locale'), { weekday: 'long', day: 'numeric', month: 'long' });
  pxSet($('hello'), h < 10 ? t('d.morning') : h < 18 ? t('d.day') : t('d.evening'));
  $('liveTag').innerHTML = focus.active
    ? (focus.paused ? `<span class="tag">${t('tag.paused')}</span>` : `<span class="tag live"><span class="dot"></span>${t('d.focusRunning')}</span> ${focus.deep ? `<span class="tag deep">${t('tag.deep')}</span>` : ''}`)
    : '';

  $('heroWrap').classList.toggle('hidden', !f.rewards);
  if (f.rewards) {
    $('heroStage').textContent = t('d.yourDam', lvl.index + 1, LEVELS.length);
    pxSet($('heroName'), lvl.name);
    pxSet($('heroLogs'), fmtLogs(stats.stars));
    $('heroNext').textContent = lvl.next ? t('toNext', lvl.next.at - dl, lvl.next.name) : t('complete');
    $('heroBar').style.width = `${(lvl.progress * 100).toFixed(1)}%`;
    if (!heroDam && $('hero').clientWidth) heroDam = mountDam($('hero'), dl, { p: 3, h: 300, key: 'hraz-dam-seen-dash' });
    else heroDam?.set(dl);
  }

  const diff = td.distract - yd;
  const kpis = [
    { c: 'dist', l: t('d.distToday'), v: fmtMin(td.distract), s: yd || td.distract ? (diff <= 0 ? t('d.less', fmtMin(-diff)) : t('d.more', fmtMin(diff))) : t('d.none') },
    { c: 'res', l: t('d.resisted'), v: `${td.resisted}×`, s: t('d.continued', td.opened) },
  ];
  if (f.focus) {
    const goal = config.settings.dailyGoal;
    kpis.push({ c: 'foc', l: t('d.focusToday'), v: fmtMin(td.focus), s: td.focus >= goal ? t('d.goalMet') : t('d.goal', fmtMin(goal)), bar: Math.min(1, td.focus / goal) });
    kpis.push({ c: 'str', l: t('d.streak'), v: t('d.streakV', streak(stats, goal)), s: t('d.sessions', stats.sessionsDone) });
  }
  const kk = JSON.stringify(kpis);
  if ($('kpis').dataset.k !== kk) {
    $('kpis').dataset.k = kk;
    $('kpis').style.setProperty('--n', kpis.length);
    $('kpis').innerHTML = kpis.map((k) => `<div class="kpi pxbox k-${k.c}"><div class="label">${k.l}</div><div class="ph" data-nowrap data-fit>${k.v}</div>
      ${k.bar !== undefined ? `<div class="bar v" style="margin:8px 0"><i style="width:${k.bar * 100}%"></i></div>` : ''}<div class="small faint">${k.s}</div></div>`).join('');
  }

  // týdenní graf: sloupce poskládané z pixelových kostek
  const days = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const x = stats.days[dayKey(d)] || {}; days.push({ d, a: x.distract || 0, b: x.focus || 0 }); }
  const max = Math.max(30, ...days.map((x) => Math.max(x.a, f.focus ? x.b : 0)));
  const S = 8, G = 2, ROWS = 14, W = 900, H = ROWS * (S + G) + 30, slot = W / 7;
  const col = (cx, v, color) => {
    const n = v > 0 ? Math.max(1, Math.round((v / max) * ROWS)) : 0;
    let out = '';
    for (let r = 0; r < ROWS; r++) {
      const yy = (ROWS - 1 - r) * (S + G);
      for (let c = 0; c < 3; c++) out += `<rect x="${cx + c * (S + G)}" y="${yy}" width="${S}" height="${S}" fill="${r < n ? color : '#0c1b2e'}"/>`;
    }
    return out;
  };
  const DIST = '#e0784e', FOC = '#7cc4ff';
  const bars = days.map((x, i) => {
    const cx = i * slot + slot / 2;
    const isToday = i === 6;
    const bw = 3 * S + 2 * G;
    return `${f.focus ? col(cx - bw - 3, x.a, DIST) + col(cx + 3, x.b, FOC) : col(cx - bw / 2, x.a, FOC)}
      <text x="${cx}" y="${H - 6}" text-anchor="middle" fill="${isToday ? '#dde8f3' : '#6f86a3'}" font-family="Pixel" font-size="20">${isToday ? t('d.today') : t('days')[x.d.getDay()]}</text>`;
  }).join('');
  $('week').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" shape-rendering="crispEdges" role="img" aria-label="${t('d.week')}">${bars}</svg>`;
  $('legend').innerHTML = f.focus ? `<span><i style="background:${DIST}"></i>${t('d.legDist')}</span><span><i style="background:${FOC}"></i>${t('d.legFocus')}</span>` : `<span><i style="background:${FOC}"></i>${t('d.legDist')}</span>`;

  const rows = config.groups.map((g) => ({ g, used: g.level === 'limit' ? limitUsed(state, g) : td.usage[g.id] || 0, opens: td.opens[g.id] || 0 }));
  const maxU = Math.max(1, ...rows.map((r) => g_limit(r.g) || r.used));
  $('byGroup').innerHTML = rows.length ? rows.map(({ g, used, opens }) => {
    const lim = g_limit(g);
    const pct = lim ? used / lim : used / maxU;
    return `<div class="urow"><div><div>${escapeHtml(g.name)}</div><div class="small faint">${g.paused ? t('d.pausedShort') : levelName(g.level)}, ${t('d.opens', opens)}</div></div>
      <div class="bar ${lim && pct >= .8 ? 'warn' : 'v'}"><i style="width:${Math.min(100, pct * 100)}%"></i></div>
      <span class="small" style="text-align:right">${used}${lim ? ` / ${lim}` : ''} min${lim && (g.limitPeriod || 'day') !== 'day' ? `<br><span class="faint">${periodLabel(g)}</span>` : ''}</span></div>`;
  }).join('') : `<p class="muted small">${t('d.noSites')}</p>`;
  renderWhy();
}
// Proč člověk chodí na rozptylující weby: důvody z brány (u stupně Pauza) za posledních N dní.
let whyDays = 30;
const WHY_COL = { message: '#5aa8ff', find: '#6fd6a0', rest: '#ffd166', bored: '#ff7a5c', skip: '#6f86a3' };
function renderWhy() {
  const { stats, config } = state;
  const sum = {}, byG = {};
  const d = new Date();
  for (let i = 0; i < whyDays; i++) {
    const day = stats.days[dayKey(d)];
    for (const [k, v] of Object.entries(day?.intents || {})) sum[k] = (sum[k] || 0) + v;
    for (const [gid, m] of Object.entries(day?.intentsG || {})) for (const [k, v] of Object.entries(m)) { const x = byG[k] ??= {}; x[gid] = (x[gid] || 0) + v; }
    d.setDate(d.getDate() - 1);
  }
  const total = Object.values(sum).reduce((a, b) => a + b, 0);
  const hasPause = config.groups.some((g) => g.level === 'pause');
  $('whySec').classList.toggle('hidden', !config.features.friction || (!total && !hasPause));
  document.querySelectorAll('#whyRange button').forEach((b) => { b.classList.toggle('on', +b.dataset.r === whyDays); b.onclick = () => { whyDays = +b.dataset.r; renderWhy(); }; });
  if (!total) { $('why').innerHTML = `<p class="muted small">${t('d.whyEmpty')}</p>`; return; }
  const labels = { ...t('intents'), skip: t('d.whySkip') };
  const order = ['message', 'find', 'rest', 'bored', 'skip'].filter((k) => sum[k]);
  const max = Math.max(...order.map((k) => sum[k]));
  const topG = (k) => { const m = byG[k]; if (!m) return ''; const [gid] = Object.entries(m).sort((a, b) => b[1] - a[1])[0]; return config.groups.find((g) => g.id === gid)?.name || ''; };
  const rows = order.map((k) => `<div class="wrow" style="--wc:${WHY_COL[k]}"><div><div>${escapeHtml(labels[k])}</div>${topG(k) ? `<div class="small faint">${t('d.whyMost', escapeHtml(topG(k)))}</div>` : ''}</div>
    <div class="bar"><i style="width:${(sum[k] / max) * 100}%"></i></div><span class="small" style="text-align:right">${sum[k]}× <span class="faint">${Math.round((sum[k] / total) * 100)} %</span></span></div>`).join('');
  // krátká reflexe: co převažuje
  const named = order.filter((k) => k !== 'skip'), top = named.sort((a, b) => sum[b] - sum[a])[0];
  const note = top ? t(`d.whyNote.${top}`, Math.round((sum[top] / total) * 100)) : '';
  $('why').innerHTML = rows + (note ? `<p class="why-note small muted">${note}</p>` : '');
}
// Podpora: Buy Me a Coffee (vždy první), Liberapay, Bitcoin, Lightning, Monero.
function renderSupport() {
  const S = APP.SUPPORT;
  // všech pět možností jako stejné karty: karta a kafe vedou na stránku, krypto se kopíruje
  const pay = [['bmc', 'Buy Me a Coffee', '#ffdd00'], ['liberapay', 'Liberapay', '#f6c915']].filter(([k]) => S[k]);
  const coins = [['btc', 'Bitcoin', '#f7931a'], ['ln', 'Lightning (BOLT12)', '#ffd166'], ['xmr', 'Monero', '#f26822']].filter(([k]) => S[k]);
  $('donate').innerHTML = `<div class="coins">${pay.map(([k, name, c]) => `<div class="coin pxbox"><div class="row spread"><b style="color:${c}">${name}</b></div>
      <div class="small muted">${t(`d.sup.${k}`)}</div>
      <a class="btn solid" href="${escapeHtml(S[k])}" target="_blank" rel="noopener">${k === 'bmc' ? '☕ ' + t('d.supBmc') : '♥ ' + t('d.supLp')}</a></div>`).join('')}
    ${coins.map(([k, name, c]) => `<div class="coin pxbox"><div class="row spread"><b style="color:${c}">${name}</b><button class="sm" data-copy="${k}">${t('d.copy')}</button></div>
      <code>${escapeHtml(S[k])}</code><div class="small faint">${t(`d.sup.${k}`)}</div></div>`).join('')}</div>`;
  document.querySelectorAll('[data-copy]').forEach((b) => b.onclick = async () => {
    try { await navigator.clipboard.writeText(S[b.dataset.copy]); b.textContent = t('d.copied'); setTimeout(() => { b.textContent = t('d.copy'); }, 1500); } catch { /* nic */ }
  });
}
function g_limit(g) { return g.level === 'limit' ? limitTotal(state, g) : 0; }

/* ---------- Weby ---------- */
function renderGroups() {
  const cfg = state.config;
  const td = today(state.stats);
  const dis = locked ? 'disabled' : '';
  const focusedInput = document.activeElement?.dataset?.addTo;
  $('groupList').innerHTML = cfg.groups.map((g) => `
    <div class="group pxbox" data-g="${g.id}">
      <div class="row spread" style="margin-bottom:14px">
        <div class="grow"><input type="text" class="name" value="${escapeHtml(g.name)}" data-name="${g.id}" ${dis}></div>
        <span class="small faint">${t('d.todayUse', td.usage[g.id] || 0, td.opens[g.id] || 0)}</span>
        <button class="text sm" data-gdel="${g.id}" ${dis} style="margin-left:14px">${t('d.delete')}</button>
      </div>
      ${g.paused ? `<div class="row wrap-row small gap8 paused-note"><span class="wood">${t('d.paused')}</span><button class="sm" data-unpause="${g.id}" ${dis}>${t('d.unpause')}</button></div>` : ''}
      ${levelPickerHtml(g.id, g.level, cfg.features)}
      <p class="small faint" style="margin:10px 0 0">${escapeHtml(levelDesc(g.level))}${cfg.features.focus ? t('d.closesInFocus') : ''}</p>
      ${g.level === 'limit' ? `<div class="row wrap-row small gap16" style="margin-top:12px">
        <label class="row">${t('d.limitRow2', `<input type="number" min="1" max="10000" value="${g.limitMin}" data-lim="${g.id}" ${dis}>`)}</label>
        <span class="row wrap-row gap8">${periodPickerHtml(g.id, g, dis)}</span>
        <label class="row">${t('d.opensRow', `<input type="number" min="0" max="200" value="${g.limitOpens}" data-lop="${g.id}" ${dis}>`)}</label></div>` : ''}
      <div class="domains" style="margin-top:14px">${g.domains.map((d) => `<span class="domain">${escapeHtml(d)}<button data-rm="${g.id}|${d}" ${dis} title="${t('d.remove')}">×</button></span>`).join('') || `<span class="small faint">${t('d.empty')}</span>`}</div>
      <div class="row" style="margin-top:12px"><input type="text" class="grow" placeholder="${t('d.addPh')}" data-add-to="${g.id}" ${dis}><button data-addbtn="${g.id}" ${dis}>${t('add')}</button></div>
    </div>`).join('') || `<p class="muted">${t('d.noLists')}</p>`;
  if (focusedInput) document.querySelector(`[data-add-to="${focusedInput}"]`)?.focus();

  const groups = cfg.groups;
  const byId = (id) => groups.find((x) => x.id === id);
  const save = () => saveConfig(cfg);
  const addDomain = async (gid) => {
    const inp = document.querySelector(`[data-add-to="${gid}"]`);
    const entries = inp.value.split(/[\s,]+/).map(cleanDomain).filter(Boolean);
    if (!entries.length) { inp.style.setProperty('--bc', 'var(--danger)'); return; }
    const g = byId(gid); g.domains = [...new Set([...g.domains, ...entries])]; await save();
  };
  document.querySelectorAll('[data-unpause]').forEach((b) => b.onclick = () => { if (locked) return; const g = byId(b.dataset.unpause); if (g) { g.paused = false; save(); } });
  document.querySelectorAll('#groupList [data-picker] .lvl').forEach((x) => x.onclick = () => { if (locked) return; byId(x.parentElement.dataset.picker).level = x.dataset.level; save(); });
  document.querySelectorAll('[data-addbtn]').forEach((b) => b.onclick = () => addDomain(b.dataset.addbtn));
  document.querySelectorAll('[data-add-to]').forEach((i) => i.onkeydown = (e) => { if (e.key === 'Enter') addDomain(i.dataset.addTo); });
  document.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { const [gid, d] = b.dataset.rm.split('|'); const g = byId(gid); g.domains = g.domains.filter((x) => x !== d); save(); });
  document.querySelectorAll('[data-name]').forEach((i) => i.onchange = () => { byId(i.dataset.name).name = i.value.trim() || t('d.listDefault'); save(); });
  document.querySelectorAll('[data-lim]').forEach((i) => i.onchange = () => { byId(i.dataset.lim).limitMin = Math.min(10000, Math.max(1, +i.value || 30)); save(); });
  if (!locked) bindPeriodPicker($('groupList'), byId, save);
  document.querySelectorAll('[data-lop]').forEach((i) => i.onchange = () => { byId(i.dataset.lop).limitOpens = Math.max(0, +i.value || 0); save(); });
  document.querySelectorAll('[data-gdel]').forEach((b) => b.onclick = () => {
    if (!confirm(t('d.deleteList'))) return;
    cfg.groups = groups.filter((x) => x.id !== b.dataset.gdel); save();
  });
}
$('addGroup').onclick = async () => {
  if (locked) return;
  state.config.groups.push(newGroup(t('d.newListName'), '', [], defaultLevel(state.config.features)));
  await saveConfig(state.config);
};

/* ---------- Plány ---------- */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
function renderSchedules() {
  const sch = state.config.schedules;
  const dis = locked ? 'disabled' : '';
  $('schList').innerHTML = sch.length ? sch.map((s) => {
    const days = WEEK.filter((d) => s.days.includes(d)).map((d) => t('days')[d]).join(' ');
    const groups = s.groupIds.map((id) => state.config.groups.find((g) => g.id === id)?.name).filter(Boolean).join(', ');
    return `<div class="sch"><div><div class="row gap8"><h3>${escapeHtml(s.name)}</h3> ${scheduleActive(s) ? `<span class="tag live"><span class="dot"></span>${t('tag.running')}</span>` : ''} ${s.deep ? `<span class="tag deep">${t('tag.deep')}</span>` : ''}</div>
      <div class="small faint" style="margin-top:6px">${days}, ${s.start}–${s.end}, ${escapeHtml(groups)}</div></div>
      <div class="row"><label class="switch"><input type="checkbox" data-toggle="${s.id}" ${s.enabled ? 'checked' : ''} ${dis}></label>
      <button class="text sm" data-edit="${s.id}" ${dis}>${t('d.edit')}</button><button class="text sm" data-del="${s.id}" ${dis}>${t('d.delete')}</button></div></div>`;
  }).join('') : `<p class="muted">${t('d.noSch')}</p>`;
  document.querySelectorAll('[data-toggle]').forEach((el) => el.onchange = () => { sch.find((x) => x.id === el.dataset.toggle).enabled = el.checked; saveConfig(state.config); });
  document.querySelectorAll('[data-del]').forEach((el) => el.onclick = () => { if (!confirm(t('d.delSch'))) return; state.config.schedules = sch.filter((x) => x.id !== el.dataset.del); saveConfig(state.config); });
  document.querySelectorAll('[data-edit]').forEach((el) => el.onclick = () => openSchEditor(sch.find((x) => x.id === el.dataset.edit)));
}
function openSchEditor(s) {
  editingSch = s ? structuredClone(s) : { id: uid(), name: '', days: [1, 2, 3, 4, 5], start: '08:00', end: '14:00', groupIds: state.config.groups.map((g) => g.id), deep: false, enabled: true, isNew: true };
  $('schEditor').classList.remove('hidden');
  $('schEditTitle').textContent = s ? t('d.schEdit') : t('d.schNew');
  $('sName').value = editingSch.name; $('sStart').value = editingSch.start; $('sEnd').value = editingSch.end; $('sDeep').checked = !!editingSch.deep;
  $('sDays').innerHTML = WEEK.map((d) => `<span class="chip ${editingSch.days.includes(d) ? 'on' : ''}" data-d="${d}">${t('days')[d]}</span>`).join('');
  $('sGroups').innerHTML = state.config.groups.map((g) => `<span class="chip ${editingSch.groupIds.includes(g.id) ? 'on' : ''}" data-id="${g.id}">${escapeHtml(g.name)}</span>`).join('');
  document.querySelectorAll('#sDays .chip, #sGroups .chip').forEach((c) => c.onclick = () => c.classList.toggle('on'));
  $('schEditor').scrollIntoView({ behavior: 'smooth' });
}
$('addSch').onclick = () => { if (!locked) openSchEditor(null); };
$('sCancel').onclick = () => { editingSch = null; $('schEditor').classList.add('hidden'); };
$('sSave').onclick = async () => {
  const s = editingSch;
  s.name = $('sName').value.trim() || t('d.schDefault');
  s.start = cleanHM($('sStart').value, '08:00'); s.end = cleanHM($('sEnd').value, '16:00'); s.deep = $('sDeep').checked;
  s.days = [...document.querySelectorAll('#sDays .chip.on')].map((c) => +c.dataset.d);
  s.groupIds = [...document.querySelectorAll('#sGroups .chip.on')].map((c) => c.dataset.id);
  if (!s.days.length) return alert(t('d.pickDay'));
  if (!s.groupIds.length) return alert(t('d.pickList'));
  const isNew = s.isNew; delete s.isNew;
  state.config.schedules = isNew ? [...state.config.schedules, s] : state.config.schedules.map((x) => x.id === s.id ? s : x);
  editingSch = null;
  $('schEditor').classList.add('hidden');
  await saveConfig(state.config);
};

/* ---------- Stavba ---------- */
function renderRewards() {
  const logs = state.stats.stars, dl = damLogsShown(state.stats);
  const lvl = levelInfo(dl);
  const page = document.querySelector('[data-page="stavba"]');
  // malé hráze vykreslit, až je stránka vidět (potřebují šířku)
  const key = `${lvl.index}|${LANG}`;
  if (stagesKey !== key && !page.classList.contains('hidden')) {
    stagesKey = key;
    $('stages').innerHTML = LEVELS.map((l, i) => `<div class="stage pxbox ${i === lvl.index ? 'cur' : ''} ${i > lvl.index ? 'locked' : ''}">
      <div class="mini" data-mini="${i}"></div>
      <div class="txt"><div class="small"><b>${l.name}</b></div><div class="tiny faint">${fmtLogs(l.at)}</div></div></div>`).join('');
    document.querySelectorAll('[data-mini]').forEach((el) => {
      const i = +el.dataset.mini;
      mountDam(el, LEVELS[i].at + (LEVELS[i + 1] ? (LEVELS[i + 1].at - LEVELS[i].at) * 0.5 : 0), { p: 2, h: 96, static: true, cx: 0.62 });
    });
  }
  // postup stupňů pod malými hrázemi
  document.querySelectorAll('#stages .stage').forEach((el, i) => {
    const a = LEVELS[i].at, b = LEVELS[i + 1]?.at, k = dl >= (b ?? a) ? 1 : dl < a ? 0 : (dl - a) / (b - a);
    let bar = el.querySelector('.bar');
    if (!bar) { bar = document.createElement('div'); bar.className = 'bar w'; bar.innerHTML = '<i></i>'; el.querySelector('.txt').append(bar); }
    bar.firstChild.style.width = `${(i < lvl.index ? 1 : i > lvl.index ? 0 : b ? k : 1) * 100}%`;
  });

  const got = WOODS.filter((w) => logs >= w.cost).length;
  const nextWood = WOODS.find((w) => logs < w.cost);
  const gotD = DECOS.filter((d) => logs >= d.cost).length, nextDeco = DECOS.find((d) => logs < d.cost);
  const goal = state.config.settings.dailyGoal;
  const ach = ACHIEVEMENTS.map((a) => ({ a, s: achievementState(a, state.stats, goal) }));
  if (!page.classList.contains('hidden')) {
    if (seenBase == null) { const v = +localStorage.getItem(SEEN_KEY); seenBase = localStorage.getItem(SEEN_KEY) == null ? logs : v; }
    localStorage.setItem(SEEN_KEY, String(logs));
  }
  const wk = `${seenBase}|${got}|${LANG}|${logs}|${dl}|${ach.map((x) => x.s.v).join(',')}|${JSON.stringify(state.config.settings.buildWoods ?? null)}|${JSON.stringify(state.config.settings.deco ?? null)}|${moreOpen.woods}|${moreOpen.decos}`;
  renderBuildPreview(logs); // náhled i když se sbírka nepřekresluje (např. po přechodu na Stavbu)
  if ($('woods').dataset.k === wk) return;
  $('woods').dataset.k = wk;

  // dva nejbližší cíle: další stupeň hráze a další dřevo
  const nextLv = LEVELS[lvl.index + 1];
  const goalCard = (title, name, have, need, img, cls) => `<div class="goal pxbox"><div class="row">${img}<div class="grow">
      <div class="label">${title}</div><div class="ph ${cls}" data-nowrap data-fit>${name}</div>
      <div class="small muted">${need > have ? t('d.goalLeft', need - have) : t('d.goalDone')}</div></div></div>
      <div class="bar w"><i style="width:${Math.min(100, (have / need) * 100)}%"></i></div></div>`;
  $('goals').innerHTML = (nextLv ? goalCard(t('d.nextStage'), nextLv.name, dl, nextLv.at, '', 'wood') : goalCard(t('d.nextStage'), lvl.name, 1, 1, '', 'wood'))
    + (nextWood ? goalCard(t('d.nextWood'), woodLabel(nextWood, logs), logs, nextWood.cost, woodImg(nextWood, false, 56), '') : goalCard(t('d.nextWood'), t('d.allWoods'), 1, 1, '', ''))
    + (nextDeco ? goalCard(t('d.nextDeco'), t('deco')[nextDeco.id], logs, nextDeco.cost, decoImg(nextDeco.id, false, 56), '') : goalCard(t('d.nextDeco'), t('d.allDecos'), 1, 1, '', ''));

  // úspěchy
  const medals = ach.reduce((n, x) => n + x.s.tier, 0), allMedals = ACHIEVEMENTS.reduce((n, a) => n + a.tiers.length, 0);
  $('achCount').textContent = `${medals} / ${allMedals}`;
  const earned = ach.reduce((n, x) => n + ACH_REWARD.slice(0, x.s.tier).reduce((a, b) => a + b, 0), 0);
  $('achLead').innerHTML = t('d.achLead', ACH_REWARD.map(fmtLogs), fmtLogs(earned));
  // přehled sbírky: co je odemčené v každé kategorii a co přibylo od minula
  const fresh = WOODS.filter((w) => isNew(w.cost, logs)).length + DECOS.filter((d) => isNew(d.cost, logs)).length;
  const have = medals + got + gotD, all = allMedals + WOODS.length + DECOS.length;
  const cat = (lbl, a, b, href) => `<a class="cat" href="#${href}"><div class="row spread small"><b>${lbl}</b><span class="wood">${a} / ${b}</span></div><div class="bar w"><i style="width:${(a / b) * 100}%"></i></div></a>`;
  $('collect').innerHTML = `<div class="row spread"><span class="label">${t('d.collected')}</span><span class="ph wood" data-nowrap>${have} / ${all}</span></div>
    <div class="cats">${cat(t('d.woods'), got, WOODS.length, 'sec-woods')}${cat(t('d.decos'), gotD, DECOS.length, 'sec-decos')}${cat(t('d.ach'), medals, allMedals, 'sec-ach')}</div>
    <div class="small faint" style="margin-top:12px">${fresh ? `<span class="wood">${t('d.freshN', fresh)}</span> ` : ''}${t('d.collectHint')}</div>`;
  $('collect').querySelectorAll('a.cat').forEach((a) => a.onclick = (e) => { e.preventDefault(); $(a.getAttribute('href').slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('achs').innerHTML = ach.map(({ a, s }) => `<div class="ach pxbox t${s.tier}">${s.tier ? shareBtn(`ach:${a.id}:${s.tier}`) : ''}
      <div class="medal">${medalSvg(s.tier)}</div>
      <div><b>${t(`ach.${a.id}`)}</b><div class="small muted">${t(`ach.${a.id}.d`, s.done ? a.tiers[a.tiers.length - 1] : s.to)}</div>
      ${s.done ? `<div class="small" style="color:var(--tc);margin-top:6px">${t('d.achDone')}</div>` : `<div class="bar"><i style="width:${s.prog * 100}%"></i></div>
        <div class="row spread small" style="margin-top:4px"><span class="faint">${s.v} / ${s.to}</span><span class="wood">${t('d.achReward', fmtLogs(ACH_REWARD[s.tier]))}</span></div>`}
      <div class="tiers">${a.tiers.map((_, i) => `<i class="${i < s.tier ? `on m${i + 1}` : ''}"></i>`).join('')}</div></div></div>`).join('');

  $('woodCount').textContent = `${got} / ${WOODS.length}`;
  const using = new Set(buildWoods(state.config, logs).map((w) => w.id));
  // odemčená dřeva jsou vidět vždy, ze zamčených jen bližší polovina (na celé řádky), zbytek po „Zobrazit více“
  const woodsN = moreOpen.woods ? WOODS.length : collapsedCount(WOODS, logs);
  $('woods').innerHTML = WOODS.slice(0, woodsN).map((w) => {
    const on = logs >= w.cost, prev = WOODS[WOODS.indexOf(w) - 1]?.cost || 0, nw = isNew(w.cost, logs);
    return `<div class="woodc pxbox ${on ? '' : 'locked'} ${w === nextWood ? 'next' : ''} ${nw ? 'fresh' : ''}" style="--rc:${RARITY[w.rar]}">${newBadge(w.cost, logs)}${woodImg(w, on, 72)}
      <div class="rar">${t('rarity')[w.rar]}</div><div class="nm">${woodLabel(w, logs)}</div>
      ${on ? shareBtn(`wood:${w.id}`) : ''}
      ${on ? `<button class="use ${using.has(w.id) ? 'on' : ''}" data-use="${w.id}">${using.has(w.id) ? '▣ ' + t('d.buildWith') : '□ ' + t('d.buildNot')}</button>` : ''}
      <div class="small faint">${on ? t('d.woodFrom', w.cost) : t('d.woodLeft', w.cost - logs)}</div>
      ${on ? '' : `<div class="bar w"><i style="width:${Math.max(0, Math.min(1, (logs - prev) / (w.cost - prev))) * 100}%"></i></div>`}</div>`;
  }).join('');
  moreButton('woodMoreRow', 'woods', WOODS.length - collapsedCount(WOODS, logs));
  document.querySelectorAll('[data-use]').forEach((b) => b.onclick = () => {
    const st = state.config.settings, cur = new Set(buildWoods(state.config, logs).map((w) => w.id));
    cur.has(b.dataset.use) ? cur.delete(b.dataset.use) : cur.add(b.dataset.use);
    // nic nevybrané = klády s chybějící texturou (fialovo-černá šachovnice); všechna odemčená = null (nová dřeva se přidají sama)
    st.buildWoods = WOODS.filter((w) => logs >= w.cost).every((w) => cur.has(w.id)) ? null : [...cur];
    saveConfig(state.config);
  });
  renderDecos(logs);
  pxAll();
}

// Zamčené kusy: vidět je zhruba bližší polovina, doplněná na celé řádky po šesti (sedí i na 3 a 2 sloupce);
// odemčené jsou vidět vždy. Zbytek ukáže tlačítko „Zobrazit více“.
const moreOpen = { woods: false, decos: false };
function collapsedCount(items, logs) {
  const got = items.filter((x) => logs >= x.cost).length;
  return Math.min(items.length, Math.ceil((got + Math.ceil((items.length - got) / 2)) / 6) * 6);
}
function moreButton(rowId, key, hidden) {
  const row = $(rowId);
  if (hidden <= 0) { row.innerHTML = ''; return; }
  row.innerHTML = `<button class="sm" data-more="${key}">${moreOpen[key] ? t('d.showLess') : t('d.showMore', hidden)}</button>`;
  row.querySelector('button').onclick = () => { moreOpen[key] = !moreOpen[key]; renderRewards(); };
}
// Náhled hráze vedle sbírky: jede s obrazovkou a hned ukáže vybraná dřeva a dekorace.
let buildDam = null, buildKey = '';
function renderBuildPreview(logs) {
  const dl = damLogsShown(state.stats), lvl = levelInfo(dl);
  $('buildPrevStage').textContent = `${lvl.index + 1}/${LEVELS.length} · ${lvl.name}`;
  const key = JSON.stringify([state.config.settings.buildWoods ?? null, state.config.settings.deco ?? null]);
  if (!buildDam && $('buildDam').clientWidth) { buildDam = mountDam($('buildDam'), dl, { p: 2, h: 250, cx: 0.6, key: 'hraz-dam-seen-build' }); buildKey = key; return; }
  if (!buildDam) return;
  buildDam.set(dl);
  if (key !== buildKey) {
    buildKey = key; buildDam.refresh();
    const el = $('buildPrev'); el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); setTimeout(() => el.classList.remove('pulse'), 600);
  }
}
// Dekorace: po skupinách (vlajka, světlo, zvířata, rostliny, obloha), u každé vzácnost a přepínač.
function renderDecos(logs) {
  const ch = chosenDecos(state.config, logs);
  const gotD = DECOS.filter((d) => logs >= d.cost).length;
  $('decoCount').textContent = `${gotD} / ${DECOS.length}`;
  // všechny dekorace: zamčené jen jako silueta bez jména, nejvzácnější (mýtické) jen jako otazník
  $('decos').innerHTML = Object.keys(DECO_SLOTS).map((slot) => {
    const items = DECOS.filter((d) => d.slot === slot), one = DECO_SLOTS[slot] === 'one';
    const shown = moreOpen.decos ? items : items.slice(0, collapsedCount(items, logs)), gotS = items.filter((d) => logs >= d.cost).length;
    return `<div class="dslot"><div class="label">${t('decoSlot')[slot]} <span class="faint">${gotS} / ${items.length} ${one ? t('d.pickOne') : t('d.pickMany')}</span></div><div class="woods">${shown.map((d) => {
      const on = logs >= d.cost, used = one ? ch[slot] === d.id : ch[slot].includes(d.id), prev = DECOS[DECOS.indexOf(d) - 1]?.cost || 0, nw = isNew(d.cost, logs);
      return `<div class="woodc pxbox ${on ? '' : 'locked'} ${nw ? 'fresh' : ''}" style="--rc:${RARITY[d.rar]}">${newBadge(d.cost, logs)}${decoImg(d.id, on, 72)}
        <div class="rar">${t('rarity')[d.rar]}</div><div class="nm">${on ? t('deco')[d.id] : d.rar === 'mythic' ? t('d.secretDeco') : t('d.lockedDeco')}</div>
        ${on ? shareBtn(`deco:${d.id}`) : ''}
        ${on ? `<button class="use ${used ? 'on' : ''}" data-deco="${d.id}">${used ? '▣ ' + t('d.decoOn') : '□ ' + t('d.decoOff')}</button>` : ''}
        <div class="small faint">${on ? t('d.woodFrom', d.cost) : t('d.woodLeft', d.cost - logs)}</div>
        ${on ? '' : `<div class="bar w"><i style="width:${Math.max(0, Math.min(1, (logs - prev) / (d.cost - prev))) * 100}%"></i></div>`}</div>`;
    }).join('')}</div></div>`;
  }).join('');
  moreButton('decoMoreRow', 'decos', Object.keys(DECO_SLOTS).reduce((a, slot) => { const it = DECOS.filter((d) => d.slot === slot); return a + it.length - collapsedCount(it, logs); }, 0));
  document.querySelectorAll('[data-deco]').forEach((b) => b.onclick = () => {
    const d = DECOS.find((x) => x.id === b.dataset.deco), st = state.config.settings, pick = st.deco ??= {};
    if (DECO_SLOTS[d.slot] === 'one') pick[d.slot] = ch[d.slot] === d.id ? 'none' : d.id;
    else {
      const cur = new Set(ch[d.slot]);
      cur.has(d.id) ? cur.delete(d.id) : cur.add(d.id);
      const all = DECOS.filter((x) => x.slot === d.slot && logs >= x.cost);
      pick[d.slot] = all.every((x) => cur.has(x.id)) ? null : [...cur];
    }
    saveConfig(state.config);
  });
}
// Pixelová medaile: kolečko se stuhou, barva podle stupně (šedá = zatím nic)
function medalSvg(tier) {
  const c = ['#2a3a50', '#d08a4e', '#c9d6e3', '#ffd166', '#9ff3ff'][tier], d = ['#17222f', '#8a5426', '#7d8fa3', '#b8862a', '#2a9db0'][tier];
  return `<svg viewBox="0 0 11 11" shape-rendering="crispEdges"><path fill="${tier ? '#2a78d6' : '#1b2636'}" d="M2 0h3v3h-1v1h-2zM6 0h3v4h-2v-1h-1z"/>
    <path fill="${d}" d="M3 4h5v1h1v1h1v3h-1v1h-1v1h-5v-1h-1v-1h-1v-3h1v-1h1z"/><path fill="${c}" d="M4 5h3v1h1v3h-1v1h-3v-1h-1v-3h1z"/>
    ${tier ? `<path fill="#fff" d="M4 6h1v1h-1z"/>` : ''}</svg>`;
}
window.addEventListener('hashchange', () => state && renderLight());

/* ---------- Nastavení ---------- */
function renderVersion() { $('appVer').textContent = t('d.ver', api.runtime.getManifest().version); }
function renderSettings() {
  const cfg = state.config, f = cfg.features, st = cfg.settings;
  const dis = locked ? 'disabled' : '';
  $('langPick').innerHTML = `<div class="seg">${LANGS.map((l) => `<button data-lang="${l.id}" class="${l.id === LANG ? 'on' : ''}">${l.name}</button>`).join('')}</div>`;
  $('langPick').querySelectorAll('[data-lang]').forEach((b) => b.onclick = () => { renameDefaultGroups(cfg, st.lang, b.dataset.lang); st.lang = b.dataset.lang; saveConfig(cfg); });
  $('featureList').innerHTML = FEATURES.map((x) => `<label class="switch set"><span><b>${t(`f.${x.id}`)}</b><br><span class="small muted">${t(`f.${x.id}.d`)}</span></span>
    <input type="checkbox" data-feat="${x.id}" ${f[x.id] ? 'checked' : ''} ${dis}></label>`).join('');
  document.querySelectorAll('[data-feat]').forEach((i) => i.onchange = () => { f[i.dataset.feat] = i.checked; saveConfig(cfg); });
  $('setBreath').classList.toggle('hidden', !f.friction);
  $('setFocus').classList.toggle('hidden', !f.focus);
  $('setLimits').classList.toggle('hidden', !f.limits);
  const bind = (id, key, min, max) => {
    const el = $(id);
    if (document.activeElement !== el) el.value = st[key];
    el.disabled = locked;
    el.onchange = () => { st[key] = Math.min(max, Math.max(min, +el.value || min)); saveConfig(cfg); };
  };
  bind('bBase', 'breathBase', 0, 60); bind('bStep', 'breathStep', 0, 30); bind('bMax', 'breathMax', 1, 120);
  $('setLong').checked = st.focusRange !== 'normal'; $('setAny').checked = st.focusRange === 'any';
  $('setLong').disabled = $('setAny').disabled = locked;
  if (st.focusRange === 'any') $('setLong').closest('.sec').querySelector('.adv').open = true;
  $('setLong').onchange = () => { st.focusRange = $('setLong').checked ? (st.focusRange === 'any' ? 'any' : 'long') : 'normal'; saveConfig(cfg); };
  $('setAny').onchange = () => { st.focusRange = $('setAny').checked ? 'any' : $('setLong').checked ? 'long' : 'normal'; saveConfig(cfg); };
  const extTop = st.extendLong ? 240 : 15;
  $('setExt').max = extTop;
  bind('setExt', 'extendMaxMin', 0, extTop);
  $('setExtLong').checked = !!st.extendLong; $('setExtLong').disabled = locked;
  if (st.extendLong) $('setExtLong').closest('.adv').open = true;
  // vypnutím se prodloužení vrátí nejvýš na 15 minut
  $('setExtLong').onchange = () => { st.extendLong = $('setExtLong').checked; if (!st.extendLong) st.extendMaxMin = Math.min(15, st.extendMaxMin); saveConfig(cfg); };
  const flag = (id, key, after) => { const el = $(id); el.checked = !!st[key]; el.disabled = locked; el.onchange = () => { st[key] = el.checked; after?.(); saveConfig(cfg); }; };
  flag('setQuotes', 'quotes'); flag('setNotify', 'notify');
  flag('setCalm', 'calmAnim', () => { // hráz v Přehledu se hned znovu postaví podle volby
    document.documentElement.toggleAttribute('data-calm', st.calmAnim);
    if (heroDam) { heroDam = null; $('hero').replaceChildren(); }
  }); flag('setSeason', 'season', () => { if (heroDam) { heroDam = null; $('hero').replaceChildren(); } }); flag('setPopDam', 'popDam'); flag('setPopStats', 'popStats');
  const gm = $('setGateMsg');
  if (document.activeElement !== gm) gm.value = st.gateMsg || '';
  gm.disabled = locked;
  gm.onchange = () => { st.gateMsg = gm.value.replace(/\s+/g, ' ').trim().slice(0, 160); saveConfig(cfg); };
  // co se od výchozího liší, to zůstane v Pokročilém rozbalené, ať to člověk najde
  const advOpen = (id, on) => { if (on) $(id).closest('.sbox').querySelector('.adv').open = true; };
  advOpen('bStep', st.breathStep !== DEFAULT_CONFIG.settings.breathStep || st.breathMax !== DEFAULT_CONFIG.settings.breathMax || !!st.gateMsg || !st.quotes);
  advOpen('setBreak', st.breakMinutes !== DEFAULT_CONFIG.settings.breakMinutes || st.breaksPerSession !== DEFAULT_CONFIG.settings.breaksPerSession || !st.notify);
  advOpen('setPopDam', !st.popDam || !st.popStats);
  renderSetNav();
  bind('setGoal', 'dailyGoal', 10, 900); bind('setBreak', 'breakMinutes', 1, 60); bind('setBreaks', 'breaksPerSession', 0, 20);
  $('rerun').disabled = locked;
  renderSupport();
}
$('rerun').onclick = () => { location.href = 'welcome.html'; };
// rozcestník sekcí nahoře: jen ty, které jsou vidět
function renderSetNav() {
  const secs = [...document.querySelectorAll('[data-page="nastaveni"] section.sbox')].filter((s) => !s.classList.contains('hidden'));
  const key = secs.map((s) => s.id).join() + LANG;
  if ($('setNav').dataset.k === key) return;
  $('setNav').dataset.k = key;
  $('setNav').innerHTML = secs.map((s) => `<a href="#nastaveni" data-to="${s.id}" style="--sc:${s.style.getPropertyValue('--sc')}">${escapeHtml(s.querySelector('h2').dataset.text || s.querySelector('h2').textContent)}</a>`).join('');
  $('setNav').querySelectorAll('a').forEach((a) => a.onclick = (e) => { e.preventDefault(); $(a.dataset.to).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
}
// 7× rychle klepnout na nadpis nastavení: ukáže se políčko na kód
let codeTaps = [];
$('setTitle').onclick = () => {
  const now = Date.now();
  codeTaps = codeTaps.filter((x) => now - x < 3000).concat(now);
  if (codeTaps.length >= 7) { codeTaps = []; $('codeSec').classList.remove('hidden'); $('codeIn').focus(); }
};
const CODE_H = '3ce174e27cb544b7d9ed7d1f37d5e8c4382ee08caac2b2677259162041270e06';
async function tryCode() {
  const v = $('codeIn').value.trim().toUpperCase();
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (h !== CODE_H) { $('codeMsg').textContent = t('d.codeBad'); return; }
  const cfg = state.config;
  if (cfg.settings.boost === 4) delete cfg.settings.boost; else cfg.settings.boost = 4;
  await saveConfig(cfg);
  $('codeIn').value = '';
  $('codeMsg').textContent = cfg.settings.boost === 4 ? t('d.codeOn') : t('d.codeOff');
}
$('codeGo').onclick = tryCode;
$('codeIn').onkeydown = (e) => { if (e.key === 'Enter') tryCode(); };
// Sdílení: hráz, odemčená dřeva, dekorace a medaile (share.js)
function shareBtn(what) { return `<button class="shr" data-share="${what}" title="${t('sh.share')}" aria-label="${t('sh.share')}">↗</button>`; }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-share]');
  if (!b || !state) return;
  const [kind, id, tier] = b.dataset.share.split(':');
  openShare({ kind, id, tier: +tier || 0 }, state.stats, state.config);
});
$('shareDam').onclick = $('shareDam2').onclick = () => openShare({ kind: 'dam' }, state.stats, state.config);
$('damReset').onclick = async () => {
  if (!confirm(t('d.damResetQ'))) return;
  await api.runtime.sendMessage({ type: 'dam-reset' });
  localStorage.removeItem('hraz-dam-seen-dash'); localStorage.removeItem('hraz-dam-seen-popup');
  location.reload();
};
$('progressReset').onclick = async () => {
  if (locked) { alert(t('d.notInDeep')); return; }
  if (!confirm(t('d.progressResetQ')) || prompt(t('d.progressResetType')) !== t('d.progressResetWord')) return;
  await api.runtime.sendMessage({ type: 'progress-reset' });
  location.reload();
};
$('exportBtn').onclick = async () => {
  const data = await api.storage.local.get(['config', 'stats']);
  const blob = new Blob([JSON.stringify({ app: 'hraz', version: 3, data }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `hraz-backup-${dayKey()}.json`; a.click();
};
$('importFile').onchange = async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const j = JSON.parse(await file.text());
    if (!j || !['hraz', 'lumi'].includes(j.app) || !isObj(j.data) || !isObj(j.data.config)) throw new Error(t('d.notBackup'));
    if (locked) throw new Error(t('d.notInDeep'));
    // ze zálohy se bere jen to, co projde kontrolou (cleanConfig, cleanStats)
    await api.storage.local.set({ config: cleanConfig(j.data.config), stats: cleanStats(j.data.stats) });
    alert(t('d.imported'));
  } catch (err) { alert(t('d.importFail') + err.message); }
};

// Změna samotných statistik (každou minutu) nepřekresluje formuláře, aby se nesmazalo rozepsané.
api.storage.onChanged.addListener((changes) => {
  if (Object.keys(changes).every((k) => k === 'stats' || k === 'passes')) renderLight(); else render();
});
render();
setInterval(renderLight, 30000);
