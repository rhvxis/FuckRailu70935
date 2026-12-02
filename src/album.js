"use strict";

window.albumAPI = (() => {
  const weights = Object.freeze({ N: 10, R: 7, SR: 4, SSR: 2, UR: 1 });
  const endpoint = "/.netlify/functions/game";
  const sessionKey = "online-album";
  let database;
  let currentToken;
  let work = Promise.resolve();

  function openAlbum() {
    if (database) return database;
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open("datsupro-pack-album-v2", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("album");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); database = null; };
        db.onclose = () => { database = null; };
        resolve(db);
      };
    }).catch(error => { database = null; throw error; });
    return database;
  }

  async function stored(key) {
    const db = await openAlbum();
    return new Promise((resolve, reject) => {
      const request = db.transaction("album").objectStore("album").get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function newSession() {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
    return { token, snapshot: null, pending: null };
  }

  // The identity and the single outstanding command are shared by every tab.
  // Commit changes to both in one transaction before sending anything.
  async function editSession(change = () => false) {
    const db = await openAlbum();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("album", "readwrite");
      const store = tx.objectStore("album");
      const request = store.get(sessionKey);
      let session, failure;
      request.onsuccess = () => {
        try {
          session = request.result || newSession();
          if (change(session) || !request.result) store.put(session, sessionKey);
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => { currentToken = session.token; resolve(session); };
      tx.onabort = () => reject(failure || tx.error || new Error("図鑑を保存できませんでした"));
    });
  }

  function legacyAlbum(old) {
    if (!old?.counts || !Array.isArray(old.history) || !old.daily) return null;
    const known = new Set(window.CREATORS.filter(card => card.rarity !== "LG").map(card => card.id));
    const counts = Object.fromEntries(Object.entries(old.counts).filter(
      ([id, qty]) => known.has(id) && Number.isSafeInteger(qty) && qty > 0,
    ));
    const history = old.history.slice(0, 100)
      .filter(row => Number.isSafeInteger(row?.time) && Array.isArray(row.ids))
      .map(row => ({ time: row.time, ids: row.ids.filter(id => known.has(id)).slice(0, 10) }))
      .filter(row => row.ids.length);
    return { counts, history, total: old.total, daily: { day: old.daily.day, used: old.daily.used } };
  }

  async function send(token, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify(body),
        mode: "same-origin",
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) {
        const error = new Error(typeof data.error === "string" ? data.error : "サーバーと通信できませんでした");
        error.confirmed = [400, 401, 403, 409, 413, 422].includes(response.status);
        throw error;
      }
      if (!data.state?.counts || !data.state?.daily || !Number.isSafeInteger(data.version) ||
          !Number.isSafeInteger(data.state.revision) || !Number.isFinite(data.serverNow) ||
          !Number.isFinite(data.nextResetAt)) throw new Error("図鑑を読み込めませんでした");
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function saveResponse(data, command) {
    const saved = await editSession(session => {
      let changed = false;
      if (command && session.pending?.requestId === command.requestId) {
        session.pending = null;
        changed = true;
      }
      const old = session.snapshot;
      // A delayed response from another tab must never roll back the collection.
      if (!old || data.version > old.version ||
          (data.version === old.version && data.serverNow >= old.serverNow)) {
        const { state, serverNow, nextResetAt, remainingLG, version } = data;
        session.snapshot = { state, serverNow, nextResetAt, remainingLG, version };
        changed = true;
      }
      return changed;
    });
    if (command) {
      try { localStorage.setItem("datsupro-album-updated", command.requestId); } catch {}
    }
    return { ...data, ...saved.snapshot };
  }

  async function loadFromServer(session) {
    const body = { action: "load" };
    if (!session.snapshot) {
      const legacy = legacyAlbum(await stored("player"));
      if (legacy) body.legacy = legacy;
    }
    return saveResponse(await send(session.token, body));
  }

  async function read() {
    return (await stored(sessionKey))?.snapshot?.state || (await stored("player")) || null;
  }

  function sameCommand(command, action, fields) {
    return command.action === action &&
      command.cardId === fields.cardId && command.offerId === fields.offerId && command.listingId === fields.listingId && command.bidId === fields.bidId;
  }

  async function perform(action, fields) {
    let session = await editSession();
    if (!session.snapshot) {
      const result = await loadFromServer(session);
      if (action === "load") return result;
    }
    for (;;) {
      session = await editSession(slot => {
        if (slot.pending || action === "load") return false;
        const requestId = (slot.snapshot.state.revision + 1) + ":" + crypto.randomUUID();
        slot.pending = { action, requestId, ...fields };
        return true;
      });
      const command = session.pending;
      if (!command) return loadFromServer(session);
      const requested = sameCommand(command, action, fields);
      try {
        const result = await saveResponse(await send(session.token, command), command);
        if (requested) return result;
        if (action === "load") return result;
      } catch (error) {
        // Timeouts and 5xx can follow a successful commit. Keep the original
        // request ID so reloading or retrying can recover the exact operation.
        if (!error.confirmed) throw error;
        await editSession(slot => {
          if (slot.pending?.requestId !== command.requestId) return false;
          slot.pending = null;
          return true;
        });
        const refreshed = await loadFromServer(session);
        if (requested) throw error;
        if (action === "load") return refreshed;
      }
    }
  }

  function run(action, fields = {}) {
    const next = work.then(() => perform(action, fields));
    work = next.catch(() => {});
    return next;
  }

  return Object.freeze({
    weights, read, load: () => run("load"), draw: () => run("draw"),
    market: (action, fields) => run(action, fields),
    pulse: async offerId => {
      const session = await editSession();
      return saveResponse(await send(session.token, { action: "pulse", offerId }));
    },
    leave: offerId => {
      if (!currentToken || !offerId) return;
      fetch(endpoint, { method: "POST", keepalive: true, credentials: "omit",
        headers: { Authorization: "Bearer " + currentToken, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "leave", offerId }) }).catch(() => {});
    },
    offer: cardId => run("offer", { cardId }), cancel: offerId => run("cancel", { offerId }),
  });
})();
