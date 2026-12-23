/* Hraz – webová ukázka: pískoviště hráze. Jen tady si můžeš hráz nastavit podle sebe (velikost, pár běžných dřev
   a dekorací). Vzácná dřeva a lepší dekorace jsou jen v rozšíření, za soustředění. Nic se neukládá do dat ukázky. */
const PLAY_WOODS = ['willow', 'aspen', 'poplar', 'spruce', 'pine', 'birch', 'alder', 'larch', 'beech', 'ash', 'maple', 'oak'];
const PLAY_DECOS = ['scene-dawn', 'scene-winter', 'flag-blue', 'flag-red', 'flag-leaf', 'flag-check', 'lamp-warm', 'lamp-blue', 'torch',
  'duck', 'frog', 'fish', 'owl', 'heron', 'kingfisher', 'otter', 'reeds', 'lilies', 'mushrooms', 'flowers', 'clouds', 'shooting', 'fireflies', 'dragonfly'];
const PLAY_STEPS = [15, 120, 400, 900, 1800, 3600, 5000]; // jedna hodnota pro každou etapu hráze
const PLAY_TXT = {
  en: {
    title: 'Dam playground',
    lead: 'Only here in the demo you can build the dam yourself. Make it bigger and watch it hold back the distractions that float over a small one.',
    size: 'Size', woods: 'Woods', decos: 'Decorations',
    more: (w, d) => `${w} more woods and ${d} more decorations and scenes wait in the extension. You earn them only by focusing:`,
    stage: (i, n) => `Stage ${i} of ${n}`,
  },
  cs: {
    title: 'Pískoviště hráze',
    lead: 'Jen tady v ukázce si můžeš hráz postavit podle sebe. Zvětši ji a sleduj, jak zadrží rozptýlení, která malou hráz přeplavou.',
    size: 'Velikost', woods: 'Dřeva', decos: 'Dekorace',
    more: (w, d) => `V rozšíření čeká dalších ${w} dřev a ${d} dekorací a prostředí. Vyděláš si je jen soustředěním:`,
    stage: (i, n) => `Etapa ${i} z ${n}`,
  },
};
const play = { logs: 900, woods: ['willow', 'birch', 'pine'], decos: ['reeds', 'duck', 'flag-blue'], dam: null };
try { Object.assign(play, JSON.parse(localStorage.getItem('hraz-play') || '{}')); } catch { /* nic */ }
play.dam = null;
play.woods = play.woods.filter((id) => PLAY_WOODS.includes(id));
play.decos = play.decos.filter((id) => PLAY_DECOS.includes(id));
play.logs = Math.max(0, Math.min(5000, +play.logs || 0));

function playSave() { try { localStorage.setItem('hraz-play', JSON.stringify({ logs: play.logs, woods: play.woods, decos: play.decos })); } catch { /* nic */ } }
function playOpts() {
  const deco = { scene: null, flag: null, light: null, critter: [], plant: [], sky: [] };
  for (const id of play.decos) {
    const d = DECOS.find((x) => x.id === id);
    if (DECO_SLOTS[d.slot] === 'one') deco[d.slot] = id; else deco[d.slot].push(id);
  }
  return { woods: WOODS.filter((w) => play.woods.includes(w.id)), deco };
}
function playRender() {
  const T = PLAY_TXT[LANG] || PLAY_TXT.en, $p = (id) => document.getElementById(id);
  pxSet($p('playTitle'), T.title);
  $p('playLead').textContent = T.lead;
  $p('playSizeL').textContent = T.size;
  $p('playWoodsL').textContent = T.woods;
  $p('playDecosL').textContent = T.decos;
  // co v ukázce není: jen siluety se vzácností a počtem klád, ať je na co se těšit
  const LOCKED = [['w', 'cherry'], ['d', 'scene-sunset'], ['d', 'beaver'], ['d', 'lanterns'], ['w', 'lava'], ['d', 'scene-blood'], ['w', 'void'], ['d', 'scene-aurora']];
  $p('playMore').innerHTML = `<span>${escapeHtml(T.more(WOODS.length - PLAY_WOODS.length, DECOS.length - PLAY_DECOS.length))}</span><span class="lockrow">${LOCKED.map(([k, id]) => {
    const it = (k === 'w' ? WOODS : DECOS).find((x) => x.id === id);
    const nm = it.secret ? '???' : t('rarity')[it.rar];
    return `<span title="${escapeHtml(nm)} · ${escapeHtml(fmtLogs(it.cost))}">${k === 'w' ? woodImg(it, false, 40) : decoImg(id, false, 40, true)}<i style="color:${RARITY[it.rar]}">${escapeHtml(nm)}</i><i>${escapeHtml(fmtLogs(it.cost))}</i></span>`;
  }).join('')}</span>`;
  const li = levelInfo(play.logs);
  $p('playStage').innerHTML = `<b>${escapeHtml(li.name)}</b> <span class="muted">· ${escapeHtml(T.stage(li.index + 1, LEVELS.length))} · ${escapeHtml(fmtLogs(play.logs))}</span>`;
  $p('playRange').value = play.logs;
  $p('playSteps').innerHTML = LEVELS.map((L, i) => `<button class="${li.index === i ? 'on' : ''}" data-s="${i}" title="${escapeHtml(L.name)}">${i + 1}</button>`).join('');
  $p('playWoods').innerHTML = PLAY_WOODS.map((id) => {
    const w = WOODS.find((x) => x.id === id);
    return `<button class="pick ${play.woods.includes(id) ? 'on' : ''}" data-w="${id}" aria-pressed="${play.woods.includes(id)}">${woodImg(w, true, 32)}<span>${escapeHtml(woodName(w))}</span></button>`;
  }).join('');
  $p('playDecos').innerHTML = PLAY_DECOS.map((id) => `<button class="pick ${play.decos.includes(id) ? 'on' : ''}" data-d="${id}" aria-pressed="${play.decos.includes(id)}">${decoImg(id, true, 36)}<span>${escapeHtml(t('deco')[id])}</span></button>`).join('');
  $p('playSteps').querySelectorAll('[data-s]').forEach((b) => b.onclick = () => playSet(PLAY_STEPS[+b.dataset.s]));
  $p('playWoods').querySelectorAll('[data-w]').forEach((b) => b.onclick = () => { playToggle(play.woods, b.dataset.w); });
  $p('playDecos').querySelectorAll('[data-d]').forEach((b) => b.onclick = () => {
    const d = DECOS.find((x) => x.id === b.dataset.d);
    // prostředí, vlajka a světlo jsou jen jedny
    if (DECO_SLOTS[d.slot] === 'one' && !play.decos.includes(d.id)) play.decos = play.decos.filter((id) => DECOS.find((x) => x.id === id).slot !== d.slot);
    playToggle(play.decos, d.id);
  });
}
function playToggle(arr, id) {
  const i = arr.indexOf(id);
  if (i >= 0) arr.splice(i, 1); else arr.push(id);
  play.dam.configure(playOpts());
  playSave(); playRender();
}
function playSet(v) {
  play.logs = Math.max(0, Math.min(5000, Math.round(v)));
  play.dam.set(play.logs);
  playSave(); playRender();
}
function startPlay() {
  play.dam = mountDam(document.getElementById('playDam'), play.logs, { p: 3, h: 380, key: 'hraz-play-seen', ...playOpts() });
  const r = document.getElementById('playRange');
  r.oninput = () => playSet(+r.value);
  playRender();
}
