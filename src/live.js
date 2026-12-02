"use strict";

(() => {
  const line = document.getElementById("live-line");
  let session;
  function start() {
    const home = location.hash === "" || location.hash.split("/")[0] === "#gacha";
    if (document.hidden || !home) { stop(); return; }
    if (session) return;
    const run = session = { cursor:null, queue:[], timer:0, animation:0, showing:false, controller:null };
    poll(run);
  }
  function stop() {
    if (!session) return;
    clearTimeout(session.timer);
    clearTimeout(session.animation);
    session.controller?.abort();
    session = null;
    line.replaceChildren();
  }
  function next(run) {
    run.queue = run.queue.filter(e => e.expires > performance.now());
    const card = run.queue.shift()?.card;
    run.showing = !!card;
    if (!card) { line.replaceChildren(); return; }
    line.innerHTML = '<span class="live-event rarity-' + card.rarity.toLowerCase() + '">' +
      cardImage(card,false) + badge(card.rarity) + '<b>' + esc(card.name) + '</b><small>を獲得！</small></span>';
    run.animation = setTimeout(() => {
      line.firstElementChild?.classList.add("leaving");
      run.animation = setTimeout(() => next(run), 270);
    }, run.queue.length ? 1500 : 3700);
  }
  async function poll(run) {
    run.controller = new AbortController();
    const timeout = setTimeout(() => run.controller.abort(), 6000);
    let delay = 2000;
    try {
      const response = await fetch("/.netlify/functions/live", {signal:run.controller.signal, credentials:"omit"});
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (run !== session) return;
      if (run.cursor !== null) {
        for (const e of data.events) {
          const card = byId.get(e.cardId);
          if (e.seq > run.cursor && card) run.queue.push({card, expires:performance.now()+15000-(data.serverNow-e.time)});
        }
      }
      run.cursor = Math.max(run.cursor ?? 0, data.cursor);
      run.queue = run.queue.slice(-8);
      if (!run.showing) next(run);
    } catch {
      if (run !== session) return;
      run.cursor = null;
      run.queue = [];
      run.showing = false;
      clearTimeout(run.animation);
      line.replaceChildren();
      delay = 4000;
    } finally {
      clearTimeout(timeout);
      if (run === session) run.timer = setTimeout(() => poll(run), delay);
    }
  }
  window.addEventListener("hashchange", start);
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", start);
  document.addEventListener("visibilitychange", start);
  start();
})();
