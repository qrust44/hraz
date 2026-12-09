/* Úvodní průvodce: co chceš používat → které weby → jak přísně. */
const $ = (id) => document.getElementById(id);
let state;
let step = 0;
const pick = {
  features: { friction: true, limits: false, block: true, focus: true, schedules: false, rewards: true },
  sites: new Set(),
  custom: [],
  catLevel: {},
  catLimit: {},
  catPeriod: {},
};
const WIZ_FEATURES = ['friction', 'limits', 'block', 'focus']; // stavba hráze běží vždy, plány jsou v nastavení
// jak přísná je která funkce (sloupečky jako u stupňů); soustředění je zvlášť, na čas zavře všechno
const FEAT_RANK = { friction: 2, limits: 3, block: 4 };
const CLOCK = '<svg class="clock" viewBox="0 0 12 12" width="24" height="24" shape-rendering="crispEdges" fill="currentColor"><path d="M4 0h4v1h2v1h1v2h1v4h-1v2h-1v1h-2v1h-4v-1h-2v-1h-1v-2h-1v-4h1v-2h1v-1h2zM4 2v1h-1v1h-1v4h1v1h1v1h4v-1h1v-1h1v-4h-1v-1h-1v-1zM5 3h2v3h2v2h-4z"/></svg>';
const STEPS = ['intro', 'features', 'sites', 'levels', 'done'];

function protective() { const f = pick.features; return f.friction || f.limits || f.block || f.focus; }
function categoriesInUse() {
  const cats = siteCatalog().map((c) => ({ ...c, chosen: [...pick.sites].filter((s) => c.sites.includes(s)) })).filter((c) => c.chosen.length);
  if (pick.custom.length) cats.push({ id: 'custom', name: t('cat.custom'), chosen: pick.custom });
  return cats;
}

function render() {
  $('back').textContent = t('w.back');
  $('back').style.visibility = step === 0 || step === STEPS.length - 1 ? 'hidden' : 'visible';
  $('err').classList.add('hidden');
  $('langs').innerHTML = step === 0 ? langSwitchHtml() : '';
  $('langs').querySelectorAll('[data-lang]').forEach((b) => b.onclick = async () => {
    renameDefaultGroups(state.config, LANG, b.dataset.lang);
    setLang(b.dataset.lang);
    state.config.settings.lang = b.dataset.lang;
    await saveConfig(state.config);
    render();
  });
  const el = $('step');
  el.classList.remove('fade'); void el.offsetWidth; el.classList.add('fade');
  ({ intro, features, sites, levels, done })[STEPS[step]](el);
  pxAll();
}

let heroDam = null;
function intro(el) {
  el.innerHTML = `
    <h1>${t('w.title')}</h1>
    <p class="lead">${t('w.lead')}</p>
    <div class="hero-dam" id="hero"></div>
    <p class="small faint">${t('w.note')}</p>`;
  // ukázková hráz se postaví od nuly
  heroDam = mountDam($('hero'), 900, { p: 3, h: 240, intro: true });
  $('next').textContent = t('w.start');
}

// Stupnice „mírné → přísné“: dílky se rozsvěcí podle toho, co je zvolené (víc voleb = plná a bliká).
function scaleHtml() { return `<div class="scale"><span>${t('w.gentle')}</span><b class="segs">${[1, 2, 3, 4].map((i) => `<i class="i${i}"></i>`).join('')}</b><span>${t('w.strict')}</span></div>`; }
function fillScale(el, rank, max = rank === 4) {
  el.querySelectorAll('.scale .segs i').forEach((x, i) => x.classList.toggle('on', i < rank));
  el.querySelector('.scale')?.classList.toggle('max', !!max);
}

function features(el) {
  el.innerHTML = `
    <h1>${t('w.featTitle')}</h1>
    <p class="lead">${t('w.featLead')}</p>
    ${scaleHtml()}
    <div class="opts">${FEATURES.filter((f) => WIZ_FEATURES.includes(f.id)).map((f) => `<div class="opt pxbox ${FEAT_RANK[f.id] ? `i${FEAT_RANK[f.id]}` : 'i0'} ${pick.features[f.id] ? 'on' : ''}" data-f="${f.id}">
      <span class="ic">${FEAT_RANK[f.id] ? meterHtml(FEAT_RANK[f.id]) : CLOCK}</span><span><b>${t(`f.${f.id}`)}</b><span class="muted small">${t(`f.${f.id}.d`)}</span></span><span class="box"></span></div>`).join('')}</div>`;
  const upd = () => fillScale(el, Math.max(0, ...Object.keys(FEAT_RANK).filter((k) => pick.features[k]).map((k) => FEAT_RANK[k])), Object.keys(FEAT_RANK).every((k) => pick.features[k]));
  el.querySelectorAll('[data-f]').forEach((c) => c.onclick = () => { pick.features[c.dataset.f] = !pick.features[c.dataset.f]; c.classList.toggle('on'); upd(); });
  upd();
  $('next').textContent = t('w.next');
}

function sites(el) {
  el.innerHTML = `
    <h1>${t('w.sitesTitle')}</h1>
    <p class="lead">${t('w.sitesLead')}</p>
    ${siteCatalog().map((c) => `<div class="cat"><div class="label">${c.name}</div>
      <div class="chips">${c.sites.map((s) => `<span class="chip ${pick.sites.has(s) ? 'on' : ''}" data-s="${s}">${s}</span>`).join('')}</div></div>`).join('')}
    <div class="cat"><div class="label">${t('w.custom')}</div>
      <div class="chips" style="margin-bottom:${pick.custom.length ? 10 : 0}px">${pick.custom.map((d) => `<span class="chip on" data-c="${d}">${d} ×</span>`).join('')}</div>
      <div class="row"><input type="text" id="customIn" placeholder="${t('w.customPh')}" class="grow"><button id="customAdd">${t('add')}</button></div>
    </div>`;
  el.querySelectorAll('[data-s]').forEach((c) => c.onclick = () => { const s = c.dataset.s; pick.sites.has(s) ? pick.sites.delete(s) : pick.sites.add(s); c.classList.toggle('on'); });
  el.querySelectorAll('[data-c]').forEach((c) => c.onclick = () => { pick.custom = pick.custom.filter((x) => x !== c.dataset.c); sites(el); });
  const add = () => {
    const ds = $('customIn').value.split(/[\s,]+/).map(cleanDomain).filter(Boolean);
    if (!ds.length) { $('customIn').style.setProperty('--bc', 'var(--danger)'); return; }
    pick.custom = [...new Set([...pick.custom, ...ds])]; sites(el); $('customIn').focus();
  };
  $('customAdd').onclick = add;
  $('customIn').onkeydown = (e) => { if (e.key === 'Enter') add(); };
  $('next').textContent = t('w.next');
}

function levels(el) {
  const f = pick.features;
  const cats = categoriesInUse();
  const def = defaultLevel(f);
  cats.forEach((c) => { pick.catLevel[c.id] ??= c.id === 'video' && f.limits ? 'limit' : def; pick.catLimit[c.id] ??= 30; });
  el.innerHTML = `
    <h1>${t('w.levelsTitle')}</h1>
    <p class="lead">${t('w.levelsLead')}${f.focus ? t('w.levelsFocus') : ''}</p>
    ${scaleHtml()}
    <div>${cats.map((c) => `<div class="grp pxbox">
      <div class="row spread wrap-row" style="margin-bottom:12px"><h3>${c.name}</h3><span class="small faint">${c.chosen.join(', ')}</span></div>
      ${levelPickerHtml(c.id, pick.catLevel[c.id], f)}
      <p class="lvl-desc small muted">${levelDesc(pick.catLevel[c.id])}</p>
      ${pick.catLevel[c.id] === 'limit' ? `<div class="row wrap-row small gap16" style="margin-top:12px"><span class="row">${t('d.limitRow2', `<input type="number" min="1" max="10000" value="${pick.catLimit[c.id]}" data-lim="${c.id}">`)}</span>
        <span class="row wrap-row gap8">${periodPickerHtml(c.id, pick.catPeriod[c.id] ??= { limitPeriod: 'day', limitN: 7, limitUnit: 'day' })}</span></div>` : ''}
    </div>`).join('')}</div>`;
  el.querySelectorAll('[data-picker] .lvl').forEach((x) => x.onclick = () => { pick.catLevel[x.parentElement.dataset.picker] = x.dataset.level; levels(el); });
  el.querySelectorAll('[data-lim]').forEach((i) => i.onchange = () => { pick.catLimit[i.dataset.lim] = Math.max(1, +i.value || 30); });
  bindPeriodPicker(el, (k) => pick.catPeriod[k], () => levels(el));
  fillScale(el, Math.max(0, ...cats.map((c) => LEVEL_RANK[pick.catLevel[c.id]] || 0)));
  $('next').textContent = t('w.save');
}

function done(el) {
  const f = pick.features;
  el.innerHTML = `
    <h1>${t('w.doneTitle')}</h1>
    <p class="lead">${f.rewards ? t('w.doneLeadR') : t('w.doneLead')}</p>
    <div class="panel">
      <h3 style="margin-bottom:6px">${t('w.tipTitle')}</h3>
      <p class="muted">${t('w.tip')}${f.focus ? t('w.tipFocus') : t('w.tipSite')}</p>
    </div>`;
  $('next').textContent = t('w.openDash');
}

async function save() {
  const cfg = state.config;
  cfg.features = { ...pick.features, rewards: true };
  const existing = new Set(cfg.groups.flatMap((g) => g.domains));
  for (const c of categoriesInUse()) {
    const fresh = c.chosen.filter((d) => !existing.has(d));
    let g = cfg.groups.find((x) => x.cat === c.id || x.name === c.name);
    if (g) { g.domains.push(...fresh); g.level = pick.catLevel[c.id]; if (pick.catPeriod[c.id]) Object.assign(g, pick.catPeriod[c.id]); }
    else {
      g = newGroup(c.name, c.id, fresh, pick.catLevel[c.id]);
      g.limitMin = pick.catLimit[c.id] || 30;
      Object.assign(g, pick.catPeriod[c.id] || {});
      cfg.groups.push(g);
    }
  }
  cfg.onboarded = true;
  await saveConfig(cfg);
}

$('next').onclick = async () => {
  const err = (m) => { $('err').textContent = m; $('err').classList.remove('hidden'); };
  const name = STEPS[step];
  if (name === 'features' && !protective()) return err(t('w.errFeat'));
  if (name === 'sites' && !pick.sites.size && !pick.custom.length) return err(t('w.errSites'));
  if (name === 'levels') await save();
  if (name === 'done') { location.href = 'dashboard.html'; return; }
  step++; render(); window.scrollTo(0, 0);
};
$('back').onclick = () => { if (step > 0) { step--; render(); } };

(async () => {
  state = await loadAll();
  if (state.config.onboarded) {
    pick.features = { ...state.config.features };
    // předvyplnit weby, které už má
    const all = Object.values(SITE_CATALOG).flatMap((c) => Object.values(c).flat());
    for (const g of state.config.groups) for (const d of g.domains) if (all.includes(d)) pick.sites.add(d);
  }
  render();
})();
