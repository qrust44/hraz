/* Hraz – webová ukázka: falešný prohlížeč s jednou kartou, ikonou rozšíření a „pozadím“. */
const $ = (id) => document.getElementById(id);
const APPDIR = new URL('app/', location.href).href;
const TXT = {
  en: {
    demo: 'web demo',
    intro: ['Go through the short setup in the browser below.', 'Click a distracting site, e.g. instagram.com, and watch the dam step in.', 'Click the {icon} Hraz icon at the top right of the browser for the popup: start focus or change the level.', 'Scroll down and build your own dam in the playground.'],
    introNote: 'Real sites cannot open inside the demo, so they are replaced with placeholders. For real blocking install the extension.',
    chrome: 'Add to Chrome / Brave / Edge', firefox: 'Add to Firefox', reset: 'Reset demo', confirmReset: 'Delete everything in the demo and start over?',
    placeholder: 'Type an address, e.g. instagram.com',
    made: 'Made by', and: 'and', sup: '♥ Support me', home: 'Home', priv: 'Privacy',
  },
  cs: {
    demo: 'webová ukázka',
    intro: ['Projdi krátké nastavení v prohlížeči dole.', 'Klikni na rozptylující web, třeba instagram.com, a sleduj, jak hráz zasáhne.', 'Klikni na ikonu Hraz {icon} vpravo nahoře v prohlížeči a otevře se okno rozšíření: spusť soustředění nebo změň stupeň.', 'Sjeď dolů a postav si vlastní hráz na pískovišti.'],
    introNote: 'Skutečné weby se v ukázce otevřít nedají, místo nich je zástupná stránka. Pro skutečné blokování si nainstaluj rozšíření.',
    chrome: 'Přidat do Chromu / Brave / Edge', firefox: 'Přidat do Firefoxu', reset: 'Začít ukázku znovu', confirmReset: 'Smazat všechno v ukázce a začít znovu?',
    placeholder: 'Napiš adresu, např. instagram.com',
    made: 'Vytvořili', and: 'a', sup: '♥ Podpoř mě', home: 'Úvod', priv: 'Soukromí',
  },
};
const QUICK = ['instagram.com', 'youtube.com', 'tiktok.com', 'facebook.com', 'x.com', 'reddit.com', 'netflix.com', 'twitch.tv', 'roblox.com', 'chess.com', '9gag.com', 'bbc.com', 'novinky.cz', 'idnes.cz', 'temu.com', 'aliexpress.com', 'wikipedia.org'];

const hub = window.__hrazHub = {
  rules: [], msgListeners: [], installed: [], alarmListeners: [], alarms: {}, timers: {},
  url: '',
  tab() { return { id: 1, windowId: 1, active: true, url: this.url }; },
  open(url) {
    url = String(url || '');
    let src, shown = url;
    if (url.startsWith(APPDIR)) {
      src = url;
      const hash = url.split('#')[1] || '';
      shown = url.includes('gate.html') ? hash.replace(/^!/, '') : 'hraz://' + url.slice(APPDIR.length).split('#')[0].replace('.html', '');
    } else if (/^https?:/i.test(url)) {
      const host = hostOf(url);
      const rule = this.rules[0];
      if (rule && rule.condition.requestDomains.some((d) => hostMatches(host, d))) {
        return this.open(`${APPDIR}gate.html#${url}`);
      }
      src = `site.html#${encodeURIComponent(host)}`;
    } else { src = 'site.html#'; shown = ''; url = ''; }
    this.url = url;
    $('url').value = shown;
    $('frame').src = src;
    this.closePopup();
  },
  close() { this.open(''); },
  badge(text) { $('badge').textContent = text; $('badge').classList.toggle('hidden', !text); },
  toast(title, msg) {
    const tst = $('toast');
    tst.innerHTML = `<b>${escapeHtml(title)}</b>${escapeHtml(msg)}`;
    tst.classList.remove('hidden');
    clearTimeout(this.toastT); this.toastT = setTimeout(() => tst.classList.add('hidden'), 6000);
  },
  message(msg) {
    return new Promise((resolve) => { for (const fn of this.msgListeners) if (fn(msg, {}, resolve) === true) return; resolve(undefined); });
  },
  alarmCreate(name, o) {
    this.alarmClear(name);
    const fire = () => this.alarmListeners.forEach((fn) => fn({ name }));
    if (o.periodInMinutes) this.timers[name] = setInterval(fire, o.periodInMinutes * 60000);
    else this.timers[name] = setTimeout(() => { delete this.alarms[name]; fire(); }, Math.max(0, o.when - Date.now()));
    this.alarms[name] = { name, ...o };
  },
  alarmClear(name) { clearInterval(this.timers[name]); clearTimeout(this.timers[name]); delete this.alarms[name]; return true; },
  closePopup() { $('pop').classList.add('hidden'); },
};

// stránky rozšíření, kam se přejde odkazem uvnitř rámu (průvodce → přehled)
$('frame').addEventListener('load', () => {
  try {
    const href = $('frame').contentWindow.location.href;
    if (href.startsWith(APPDIR) && href !== hub.url) {
      hub.url = href;
      $('url').value = href.includes('gate.html') ? (href.split('#')[1] || '').replace(/^!/, '') : 'hraz://' + href.slice(APPDIR.length).split('#')[0].replace('.html', '');
    }
  } catch { /* nic */ }
});

$('go').onsubmit = (e) => {
  e.preventDefault();
  let v = $('url').value.trim();
  if (!v) return hub.open('');
  if (v.startsWith('hraz://')) return hub.open(APPDIR + v.slice(7) + '.html');
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
  hub.open(v);
};
$('home').onclick = () => hub.open('');
$('extBtn').onclick = () => {
  const pop = $('pop');
  if (pop.classList.contains('hidden')) { $('popFrame').src = APPDIR + 'popup.html'; pop.classList.remove('hidden'); } else pop.classList.add('hidden');
  // na úzkém displeji se okno rozšíření přizpůsobí šířce (skutečné okno v liště má pevných 420 px)
  $('popFrame').onload = () => { const d = $('popFrame').contentDocument; if (d && pop.clientWidth < 424) d.body.style.width = '100%'; };
};
document.addEventListener('click', (e) => { if (!e.target.closest('#pop, #extBtn')) hub.closePopup(); });
$('reset').onclick = () => {
  if (!confirm(TXT[LANG]?.confirmReset || TXT.en.confirmReset)) return;
  Object.keys(localStorage).filter((k) => k.startsWith('hraz-demo:') || k.startsWith('hraz-dam-seen') || k.startsWith('hraz-play')).forEach((k) => localStorage.removeItem(k));
  location.reload();
};

async function shellTexts() {
  await loadAll(); // nastaví LANG podle nastavení ukázky
  const T = TXT[LANG] || TXT.en;
  $('t-demo').textContent = T.demo;
  $('t-intro').innerHTML = `<ol class="steps">${T.intro.map((x) => `<li><span>${escapeHtml(x).replace('{icon}', '<img class="ico" src="app/icons/toolbar32.png" width="20" height="20" alt="">')}</span></li>`).join('')}</ol><span class="small faint">${escapeHtml(T.introNote)}</span>`;
  $('dlChrome').textContent = T.chrome;
  $('dlFirefox').textContent = T.firefox;
  $('reset').textContent = T.reset;
  $('url').placeholder = T.placeholder;
  for (const k of ['made', 'and', 'sup', 'home', 'priv']) $('f-' + k).textContent = T[k];
  document.documentElement.lang = LANG;
  if (typeof play !== 'undefined' && play.dam) playRender();
}

async function startDemo() {
  $('dlChrome').href = APP.STORE.chrome;
  $('dlFirefox').href = APP.STORE.firefox;
  $('quick').innerHTML = QUICK.map((d) => `<span class="chip" data-q="${d}">${d}</span>`).join('');
  $('quick').querySelectorAll('[data-q]').forEach((c) => c.onclick = () => hub.open(`https://www.${c.dataset.q}/`));
  await shellTexts();
  browser.storage.onChanged.addListener((ch) => { if (ch.config) shellTexts(); });
  const first = !localStorage.getItem('hraz-demo:config');
  // „instalace“: pozadí otevře průvodce
  for (const fn of hub.installed) await fn({ reason: first ? 'install' : 'update' });
  if (!first) {
    const { config } = await loadAll();
    hub.open(config.onboarded ? '' : APPDIR + 'welcome.html');
  }
}
