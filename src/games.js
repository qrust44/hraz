/* Minihry na prodloužení limitu. Každá zabere do půl minuty: není to žádná dřina,
   ale ani jedno kliknutí. Čím víc her ten den, tím jsou těžší (lv 0–6): delší řady,
   větší čísla, víc teček. Po dohrání (nebo po 30 s) si člověk vybere, kolik minut přidat. */
const GAMES = ['math', 'avg', 'dots', 'seq', 'memory', 'odd', 'sort', 'reverse', 'color', 'pairs', 'count', 'bigger'];

function gRand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function gShuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function gShake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

// Otázka s číselnou (nebo textovou) odpovědí, několik kol za sebou.
function answerRounds(el, rounds, make, onDone, type = 'number') {
  let r = 0, cur;
  const next = () => {
    if (r === rounds) return onDone();
    cur = make(r);
    el.innerHTML = `${rounds > 1 ? `<div class="label">${r + 1} / ${rounds}</div>` : ''}
      ${cur.pre || ''}<div class="ph gq" data-nowrap>${cur.q}</div>
      <form class="row gap8 gform"><input type="text" inputmode="${type === 'number' ? 'numeric' : 'text'}" autocomplete="off" class="grow" id="gAns"><button class="solid">OK</button></form>`;
    pxAll(el);
    const inp = el.querySelector('#gAns');
    inp.focus();
    el.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const v = inp.value.trim().toLowerCase().replace(',', '.');
      if (v !== '' && v === String(cur.a).toLowerCase()) { r++; next(); }
      else { gShake(inp); inp.select(); }
    };
  };
  next();
}

const GAME_IMPL = {
  // tři příklady: sčítání, odčítání, násobení
  math(el, done, lv = 0) {
    const top = 89 + lv * 40;
    answerRounds(el, 3 + (lv >= 3 ? 1 : 0), () => {
      const k = gRand(0, 2);
      if (k === 0) { const a = gRand(14 + lv * 8, top), b = gRand(14 + lv * 8, top); return { q: `${a} + ${b} =`, a: a + b }; }
      if (k === 1) { const a = gRand(40 + lv * 20, top + 10), b = gRand(11, a - 6); return { q: `${a} − ${b} =`, a: a - b }; }
      const a = gRand(3 + Math.floor(lv / 2), 9 + lv), b = gRand(4, 12 + lv); return { q: `${a} × ${b} =`, a: a * b };
    }, done);
  },
  // průměr čtyř čísel (vždy vyjde celé číslo)
  avg(el, done, lv = 0) {
    const cnt = 4 + Math.floor(lv / 2), spread = 9 + lv * 3;
    answerRounds(el, 1, () => {
      for (;;) {
        const m = gRand(8, 40 + lv * 12), n = Array.from({ length: cnt - 1 }, () => m + gRand(-spread, spread)), last = cnt * m - n.reduce((a, b) => a + b, 0);
        if (last > 0 && Math.abs(last - m) <= spread + 5) return { q: gShuffle([...n, last]).join(', '), a: m };
      }
    }, done);
  },
  // spojovačka: klikej na čísla 1 až 8 popořadě
  dots(el, done, lv = 0) {
    const N = 8 + lv, W = Math.min(560, el.clientWidth || 560), H = 240 + lv * 12, pts = [];
    let guard = 0;
    while (pts.length < N && guard++ < 5000) {
      const p = { x: gRand(24, W - 24), y: gRand(24, H - 24) };
      if (pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 60 - lv * 2)) pts.push(p);
    }
    let k = 0;
    el.innerHTML = `<div class="gdots pxbox" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}" shape-rendering="crispEdges"></svg>
      ${pts.map((p, i) => `<button class="gdot" data-n="${i}" style="left:${p.x - 17}px;top:${p.y - 17}px">${i + 1}</button>`).join('')}</div>`;
    const svg = el.querySelector('svg');
    el.querySelectorAll('.gdot').forEach((b) => b.onclick = () => {
      if (+b.dataset.n !== k) return gShake(b);
      b.classList.add('on');
      if (k > 0) svg.insertAdjacentHTML('beforeend', `<line x1="${pts[k - 1].x}" y1="${pts[k - 1].y}" x2="${pts[k].x}" y2="${pts[k].y}" stroke="#7cc4ff" stroke-width="4"/>`);
      if (++k === pts.length) setTimeout(done, 250);
    });
  },
  // jaké číslo bude dál
  seq(el, done, lv = 0) {
    // od třetí hry přibudou těžší řady: čtverce, fibonacci, rostoucí krok
    answerRounds(el, 2 + (lv >= 4 ? 1 : 0), () => {
      const k = gRand(0, lv >= 2 ? 5 : 2);
      let s;
      if (k === 0) { const a = gRand(2, 30 + lv * 10), d = gRand(3, 13 + lv * 3); s = [0, 1, 2, 3, 4].map((i) => a + i * d); }
      else if (k === 1) {
        // střídavý krok; od třetí hry nahoru a dolů (+x, −y), ale pořád do plusu
        const a = gRand(1, 20), y = gRand(2, 9 + lv), x = lv >= 2 ? y + gRand(2, 6) : gRand(2, 9);
        s = [a]; for (let i = 1; i < 5; i++) s.push(s[i - 1] + (i % 2 ? x : lv >= 2 ? -y : y));
      }
      else if (k === 2) { const a = gRand(2, 7), q = lv >= 3 ? 3 : 2; s = [0, 1, 2, 3, 4].map((i) => a * q ** i); }
      else if (k === 3) { const o = gRand(1, 6), c = gRand(0, 9); s = [0, 1, 2, 3, 4].map((i) => (i + o) ** 2 + c); }
      else if (k === 4) { s = [gRand(1, 6), gRand(2, 8)]; while (s.length < 5) s.push(s[s.length - 1] + s[s.length - 2]); }
      else { const a = gRand(1, 20), d = gRand(1, 4); s = [a]; for (let i = 1; i < 5; i++) s.push(s[i - 1] + d * i); }
      return { q: `${s.slice(0, 4).join(', ')}, ?`, a: s[4] };
    }, done);
  },
  // zapamatuj si šestimístný kód
  memory(el, done, lv = 0) {
    const len = 6 + Math.min(3, Math.floor((lv + 1) / 2));
    const round = () => {
      const code = Array.from({ length: len }, (_, i) => gRand(i ? 0 : 1, 9)).join('');
      el.innerHTML = `<div class="ph gq gcode" data-nowrap>${code}</div><div class="bar v" style="max-width:320px"><i id="gT" style="width:100%"></i></div>`;
      pxAll(el);
      requestAnimationFrame(() => { const b = el.querySelector('#gT'); b.style.transition = 'width 3s steps(12)'; b.style.width = '0%'; });
      setTimeout(() => {
        if (!el.isConnected) return;
        answerRounds(el, 1, () => ({ q: '•'.repeat(len), a: code }), done);
        // špatně? nový kód
        el.querySelector('form').onsubmit = (e) => { e.preventDefault(); if (el.querySelector('#gAns').value.trim() === code) done(); else round(); };
      }, 3000);
    };
    round();
  },
  // najdi jiný znak
  odd(el, done, lv = 0) {
    const PAIRS = [['O', 'Q'], ['E', 'F'], ['b', 'd'], ['p', 'q'], ['M', 'N'], ['C', 'G'], ['u', 'v'], ['3', '8'], ['m', 'n'], ['I', 'l']];
    let r = 0;
    const next = () => {
      if (r === 3) return done();
      // čím těžší, tím víc znaků a podobnější dvojice (ty jsou na konci seznamu)
      const pool = lv >= 3 ? PAIRS.slice(4) : PAIRS, [a, b] = gShuffle([...pool[gRand(0, pool.length - 1)]]), n = 35 + Math.min(6, lv) * 7, odd = gRand(0, n - 1);
      el.innerHTML = `<div class="label">${r + 1} / 3</div><div class="godd">${Array.from({ length: n }, (_, i) => `<button data-o="${i === odd ? 1 : 0}">${i === odd ? b : a}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-o]').forEach((x) => x.onclick = () => { if (x.dataset.o === '1') { r++; next(); } else gShake(x); });
    };
    next();
  },
  // seřaď od nejmenšího
  sort(el, done, lv = 0) {
    const nums = new Set(), lo = lv >= 3 ? -99 : 10, hi = 199 + lv * 120;
    while (nums.size < 6 + lv) nums.add(gRand(lo, hi));
    const order = [...nums].sort((a, b) => a - b);
    let k = 0;
    el.innerHTML = `<div class="gsort">${gShuffle([...nums]).map((v) => `<button data-v="${v}">${v}</button>`).join('')}</div>`;
    el.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => {
      if (b.classList.contains('on')) return;
      if (+b.dataset.v !== order[k]) return gShake(b);
      b.classList.add('on');
      if (++k === order.length) setTimeout(done, 250);
    });
  },
  // napiš slovo pozpátku
  reverse(el, done, lv = 0) {
    const words = gShuffle([...t('gm.words')]).sort((a, b) => (lv >= 3 ? b.length - a.length : 0));
    answerRounds(el, 2 + (lv >= 2 ? 1 : 0), (r) => ({ q: words[r], a: [...words[r]].reverse().join('') }), done, 'text');
  },
  // klikni na barvu písma, ne na to, co je napsané
  color(el, done, lv = 0) {
    const C = { red: '#ff5a6a', blue: '#5aa8ff', green: '#6fd6a0', yellow: '#ffd166', ...(lv >= 2 ? { purple: '#b48cff', orange: '#ff9f43' } : {}) }, names = t('gm.colors');
    const R = 3 + Math.floor(lv / 2);
    let r = 0;
    const next = () => {
      if (r === R) return done();
      const ids = Object.keys(C), word = ids[gRand(0, ids.length - 1)], ink = gShuffle(ids.filter((x) => x !== word))[0];
      el.innerHTML = `<div class="label">${r + 1} / ${R}</div><div class="ph gq" data-nowrap style="color:${C[ink]}">${names[word]}</div>
        <div class="gcol">${gShuffle([...ids]).map((id) => `<button data-c="${id}">${names[id]}</button>`).join('')}</div>`;
      pxAll(el);
      el.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { if (b.dataset.c === ink) { r++; next(); } else gShake(b); });
    };
    next();
  },
  // pexeso: otoč dvě karty, stejné zůstanou otočené
  pairs(el, done, lv = 0) {
    const SYM = ['★', '♣', '◆', '♠', '▲', '●', '■', '♥', '✚', '◐'], n = 4 + Math.min(4, Math.ceil(lv / 2));
    const cards = gShuffle([...gShuffle([...SYM]).slice(0, n)].flatMap((s) => [s, s]));
    let open = [], got = 0, busy = false;
    el.innerHTML = `<div class="gpairs">${cards.map((s, i) => `<button data-i="${i}" aria-label="?">?</button>`).join('')}</div>`;
    el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => {
      if (busy || b.classList.contains('on') || open.includes(b)) return;
      b.textContent = cards[+b.dataset.i]; b.setAttribute('aria-label', cards[+b.dataset.i]); b.classList.add('up'); open.push(b);
      if (open.length < 2) return;
      const [x, y] = open;
      if (x.textContent === y.textContent) { x.classList.add('on'); y.classList.add('on'); open = []; if (++got === n) setTimeout(done, 300); return; }
      busy = true;
      setTimeout(() => { for (const z of [x, y]) { z.textContent = '?'; z.setAttribute('aria-label', '?'); z.classList.remove('up'); } open = []; busy = false; }, 650);
    });
  },
  // kolikrát je v mřížce daný znak
  count(el, done, lv = 0) {
    const SYM = ['★', '●', '▲', '■', '◆'];
    answerRounds(el, 2, () => {
      const pool = SYM.slice(0, 3 + Math.min(2, Math.floor(lv / 2))), want = pool[gRand(0, pool.length - 1)], N = 24 + lv * 4;
      const grid = Array.from({ length: N }, () => pool[gRand(0, pool.length - 1)]), a = grid.filter((s) => s === want).length;
      return { pre: `<div class="gcnt"><b>${want}</b><span>${grid.join(' ')}</span></div>`, q: '?', a };
    }, done);
  },
  // které číslo je větší: klikni na větší ze dvou výrazů
  bigger(el, done, lv = 0) {
    const R = 4 + (lv >= 3 ? 1 : 0);
    let r = 0;
    const expr = () => {
      const k = gRand(0, lv >= 2 ? 2 : 1);
      if (k === 0) { const a = gRand(6, 40 + lv * 10), b = gRand(6, 40 + lv * 10); return [`${a} + ${b}`, a + b]; }
      if (k === 1) { const a = gRand(3, 12 + lv), b = gRand(3, 9 + lv); return [`${a} × ${b}`, a * b]; }
      const a = gRand(60, 150 + lv * 20), b = gRand(5, 50); return [`${a} − ${b}`, a - b];
    };
    const next = () => {
      if (r === R) return done();
      let x, y; do { x = expr(); y = expr(); } while (x[1] === y[1]);
      el.innerHTML = `<div class="label">${r + 1} / ${R}</div><div class="gbig">${[x, y].map((e, i) => `<button data-b="${e[1] > (i ? x : y)[1] ? 1 : 0}">${e[0]}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-b]').forEach((b) => b.onclick = () => { if (b.dataset.b === '1') { r++; next(); } else gShake(b); });
    };
    next();
  },
};

// Spustí náhodnou hru (jinou než minule) a po dohrání zavolá onDone.
function playRandomGame(el, onDone, lv = 0) {
  let last = null;
  try { last = localStorage.getItem('hraz-last-game'); } catch { /* nic */ }
  const pool = GAMES.filter((g) => g !== last), id = pool[Math.floor(Math.random() * pool.length)];
  try { localStorage.setItem('hraz-last-game', id); } catch { /* nic */ }
  GAME_IMPL[id](el, onDone, Math.max(0, Math.min(6, lv)));
  return id;
}
