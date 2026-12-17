/* Hraz – překryv stránky. Když na otevřené stránce vyprší čas (propustka, limit, začne soustředění),
   pozadí sem vloží tenhle skript místo přesměrování: přes stránku se položí brána v rámečku a video nebo
   zvuk se zastaví. Stránka se nenačítá znovu, takže po prodloužení video pokračuje tam, kde bylo. */
(() => {
  const api = globalThis.browser ?? globalThis.chrome;
  // už tu je: jen ohlásit, ať pozadí ví, že překryv drží
  if (globalThis.__hrazOverlay) { api.runtime.sendMessage({ type: 'overlay-ready' }).catch(() => {}); return; }
  const root = document.documentElement;
  const frame = document.createElement('iframe');
  frame.src = api.runtime.getURL('gate.html') + '?ov=1#!' + location.href;
  frame.setAttribute('allow', 'clipboard-write');
  frame.style.cssText = 'all:initial;position:fixed;inset:0;width:100vw;height:100vh;border:0;margin:0;padding:0;z-index:2147483647;background:#040b16;display:block;color-scheme:dark';
  const prevOverflow = root.style.overflow;
  root.style.overflow = 'hidden';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});

  // video a zvuk, které jsme zastavili, se po odchodu překryvu pustí znovu
  const paused = new Set();
  const pauseAll = () => document.querySelectorAll('video, audio').forEach((m) => { if (!m.paused) { paused.add(m); m.pause(); } });
  pauseAll();
  const iv = setInterval(() => {
    pauseAll();
    if (!frame.isConnected) root.appendChild(frame); // stránka ho zahodila: vrátit
  }, 400);
  root.appendChild(frame);
  frame.addEventListener('load', () => frame.focus());

  function off() {
    clearInterval(iv);
    frame.remove();
    root.style.overflow = prevOverflow;
    for (const m of paused) m.play?.().catch(() => {});
    api.runtime.onMessage.removeListener(onMsg);
    globalThis.__hrazOverlay = null;
  }
  function onMsg(msg) { if (msg?.type === 'hraz-overlay-off') off(); }
  api.runtime.onMessage.addListener(onMsg);
  globalThis.__hrazOverlay = { off };
})();
