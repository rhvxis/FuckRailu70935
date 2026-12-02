"use strict";

const iconPaths = {
  pack: '<path d="m5 3 2 1 2-1 3 1 3-1 2 1 2-1v18l-2-1-2 1-3-1-3 1-2-1-2 1z"/><path d="M6 7h12M6 17h12m-6-8 1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  trade: '<path d="M3 8h16l-4-4m6 12H5l4 4"/>',
  book: '<path d="M12 5v15M3 4c3-1 6 0 9 2 3-2 6-3 9-2v14c-3-1-6 0-9 2-3-2-6-3-9-2z"/>',
  stack:
    '<rect x="7" y="3" width="13" height="16" rx="2"/><path d="M4 7v13a2 2 0 0 0 2 2h10m-3-15 1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  history: '<path d="M3 12a9 9 0 1 0 2-5M3 3v5h5m4-1v5l3 2"/>',
  infinity:
    '<path d="M12 12c-2-3-3-5-6-5-5 0-5 10 0 10 3 0 4-2 6-5s3-5 6-5c5 0 5 10 0 10-3 0-4-2-6-5z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
  sparkle:
    '<path fill="currentColor" stroke="#252337" stroke-width="1.4" d="m10 1 2.3 6.8 6.8 2.3-6.8 2.3L10 20l-2.4-7.6L1 10.1l6.6-2.3z"/><path fill="#7edbd6" stroke="#252337" stroke-width="1.3" d="m19.2 13 1.2 3.4 3.1 1.3-3.1 1.2-1.2 3.5-1.3-3.5-3.1-1.2 3.1-1.3z"/>',
  chevron: '<path d="m8 5 7 7-7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  diamond:
    '<path fill="currentColor" stroke="none" d="m12 1 8 11-8 11-8-11z"/>',
  external: '<path d="M13 4h7v7m0-7-10 10m6-1v6H5V8h6"/>',
  youtube:
    '<path fill="currentColor" stroke="none" d="M23 7c-.3-2-1.3-2.8-3.2-3C16 3.5 8 3.5 4.2 4 2.3 4.2 1.3 5 1 7a26 26 0 0 0 0 10c.3 2 1.3 2.8 3.2 3 3.8.5 11.8.5 15.6 0 1.9-.2 2.9-1 3.2-3a26 26 0 0 0 0-10Z"/><path fill="white" stroke="none" d="M10 8v8l7-4z"/>',
  x: '<path fill="currentColor" stroke="none" d="M3 2h5.3l4.9 6.7L19.1 2h2.3l-7.2 8.4L22 22h-5.2l-5.9-8L4 22H1.7l8.3-9.8L3 2zm3 1.7L17.6 20h1.8L7.8 3.7z"/>',
  tiktok:
    '<path fill="currentColor" stroke="none" d="M14 2h3c.5 3.3 2.3 4.8 5 5v3.5a9 9 0 0 1-5-1.7v7.1a6.9 6.9 0 1 1-7-6.9h1v3.7a3.4 3.4 0 1 0 2.7 3.3V2z"/>',
  mirrativ:
    '<path fill="currentColor" stroke="none" d="M3 4h18v13h-8l-5 5v-5H3z"/><path stroke="white" d="M8 10h1m6 0h1"/>',
  "ニコニコ": '<rect x="2" y="7" width="20" height="13" rx="3"/><path d="m6 2 6 5 6-5M7 12h2m6 0h2m-8 4h6"/>',
};
const svg = (name) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  (iconPaths[name] || "") +
  "</svg>";
const icon = (name) =>
  '<i data-icon="' + name + '" aria-hidden="true">' + svg(name) + "</i>";
document
  .querySelectorAll("i[data-icon]")
  .forEach((el) => (el.innerHTML = svg(el.dataset.icon)));
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
const $ = (id) => document.getElementById(id);
const rarities = ["LG", "UR", "SSR", "SR", "R", "N"];
const album = window.albumAPI;

const cards = window.CREATORS;
const byId = new Map(cards.map((c) => [c.id, c]));
const pool = Object.fromEntries(
  rarities.map((r) => [r, cards.filter((c) => c.rarity === r)]),
);
const normalWeight = cards.reduce((sum, card) => sum + (card.rarity === "LG" ? 0 : album.weights[card.rarity]), 0);
let state = { counts: {}, total: 0, history: [], daily: { used: 0 } };
window.cardSharing.setOwnerCheck(id => (state.counts[id] || 0) > 0);
let remainingLG = null;
let tradeBusy = false;
let tradeTimer;
let liveOffer = null;
let waitGeneration = 0;
let visibleDetail = null;
let seenReceipt = "";
try { seenReceipt = localStorage.getItem("datsupro-last-trade") || ""; } catch {}
let clockStatus = "loading";
let refreshNumber = 0;
let rolloverTimer;
let refreshAfterAction = false;

function showAlbum() {
  updateHead();
  if (page === "book") renderBook();
  if (page === "history") historyHTML();
  if (page === "trade") renderTrade();
  if (page === "market") renderMarket();
  updateTradeAlert();
  if (visibleDetail && modal.open) {
    const qty = state.counts[visibleDetail];
    if (!qty) closeModal();
    else {
      modalBody.querySelector(".detail-qty").textContent = "所持 " + qty + " 枚";
      modalBody.querySelector(".offer-from-detail").hidden = !!state.trade?.pending || availableCount(visibleDetail) < 1 || clockStatus !== "ready";
    }
  }
}

function applyAlbum(result) {
  const before = state.trade?.recent?.[0]?.id;
  const pending = state.trade?.pending;
  state = result.state;
  const latest = state.trade?.recent?.[0];
  if (pending && latest && latest.id !== before) {
    const received = byId.get(latest.received);
    if (received) $("notice").textContent = "交換が成立しました。届いたカードは" + received.name + "です";
  }
  remainingLG = result.remainingLG;
  clockStatus = "ready";
  clearTimeout(rolloverTimer);
  rolloverTimer = setTimeout(refreshState, result.nextResetAt - result.serverNow + 250);
  showAlbum();
  scheduleTradePoll();
}

function scheduleTradePoll() {
  clearTimeout(tradeTimer);
  if (document.hidden) return;
  if (liveOffer && state.trade?.pending?.id !== liveOffer) liveOffer = null;
  if (page === "trade" && liveOffer) tradeTimer = setTimeout(refreshState, 2000);
  else if (["market","trade","gacha"].includes(page)) tradeTimer = setTimeout(refreshState, page === "market" ? 8000 : 20000);
}

async function refreshState() {
  if (pulling || tradeBusy) {
    refreshAfterAction = true;
    return;
  }
  const request = ++refreshNumber;
  try {
    const result = page === "trade" && !document.hidden && liveOffer ? await album.pulse(liveOffer) : await album.load();
    if (request === refreshNumber) applyAlbum(result);
  } catch {
    const saved = await album.read().catch(() => null);
    if (request !== refreshNumber) return;
    if (saved) state = saved;
    clockStatus = "unavailable";
    showAlbum();
    scheduleTradePoll();
  }
}

const modal = $("modal"),
  modalBody = $("modal-body");
let page = "gacha",
  pulling = false;
const strong = (label, attrs, light = false) =>
  '<button class="strong-button' +
  (light ? " light" : "") +
  '" ' +
  attrs +
  ">" +
  label +
  "</button>";
const badge = (r) => '<span class="rarity">' + icon("diamond") + r + "</span>";
const platformBadge = (p) =>
  '<span class="platform platform-' +
  p.toLowerCase() +
  '">' +
  icon(iconPaths[p.toLowerCase()] ? p.toLowerCase() : "book") +
  esc(p) +
  "</span>";
const cardImage = (c, lazy = true) =>
  '<img class="portrait" src="' +
  esc(c.image) +
  '" alt="' +
  esc(c.name) +
  "の" +
  (c.kind === "item" ? "カードイラスト" : c.originalImage ? "アイコン" : "図鑑アイコン") +
  '" ' +
  (lazy ? 'loading="lazy" ' : "") +
  'decoding="async">';
const percent = number => number.toLocaleString("ja-JP", {
  maximumFractionDigits: 3,
});
function cardPlatforms(c) {
  return [...Object.keys(c.links), ...(c.communities || [])];
}
function cardHTML(c, offer = false) {
  const media = cardPlatforms(c);
  const shown = media[0];
  const qty = state.counts[c.id] || 0;
  return (
    '<button class="card rarity-' +
    c.rarity.toLowerCase() +
    (offer ? '" data-offer-card="' : '" data-card="') +
    esc(c.id) +
    '" aria-label="' +
    esc(c.name) +
    "、" +
    c.rarity +
    (offer ? '、交換に出す"><span class="card-art">' : '、詳細を見る"><span class="card-art">') +
    badge(c.rarity) +
    cardImage(c) +
    (qty
      ? '<span class="owned-pin">×' + qty + "</span>"
      : "") +
    '</span><span class="card-info"><b class="card-name">' +
    esc(c.name) +
    "</b>" +
    '<span class="platform-group">' +
    (c.kind === "item" ? '<span class="platform">' + esc(c.itemType || "アイテム") + "</span>" : shown ? platformBadge(shown) : '<span class="platform">脱プロプレイヤー</span>') +
    (media.length > 1
      ? '<span class="plus">+' + (media.length - 1) + "</span>"
      : "") +
    "</span></span></button>"
  );
}
function updateDrawControls() {
  const left = 10 - state.daily.used;
  const status = $("daily-remaining");
  const ready = clockStatus === "ready";
  const count = ready ? "本日あと " + left + " / 10 回" :
    clockStatus === "loading" ? "本日の残り回数を確認中" : "通信して残り回数を確認";
  if (status.textContent !== count) status.textContent = count;
  document.querySelectorAll('[data-draw="1"]').forEach(button => {
    button.disabled = pulling || tradeBusy || clockStatus === "loading" || (ready && left === 0);
    const label = !ready && clockStatus !== "loading" ? "再接続" : ready && left === 0 ? "本日分は終了" :
      button.closest("dialog") ? "もう1回引く" : "1回引く";
    if (button.dataset.drawLabel !== label) {
      button.innerHTML = icon("pack") + label;
      button.dataset.drawLabel = label;
    }
  });
}
function updateHead() {
  updateDrawControls();
  $("owned-count").textContent = Object.keys(state.counts).length;
  document
    .querySelectorAll(".total-count")
    .forEach((n) => (n.textContent = cards.length));
}
function empty(iconName, title, desc, action) {
  return (
    '<div class="empty-box">' +
    icon(iconName) +
    "<h2>" +
    title +
    "</h2><p>" +
    desc +
    "</p>" +
    action +
    "</div>"
  );
}
const rarityFilter = $("rarity-filter");
for (const rarity of rarities) rarityFilter.add(new Option(rarity, rarity));
rarityFilter.addEventListener("change", renderBook);

function renderBook() {
  const selected = rarityFilter.value;
  const collection = selected === "all" ? cards : pool[selected];
  const owned = collection.filter(c => state.counts[c.id]);
  $("book-count").textContent = owned.length + " / " + collection.length + " 種";
  const emptyTitle = selected === "all" ? "まだカードがありません" : selected + "のカードはまだありません";
  $("book-grid").innerHTML = owned.length ? owned.map(c => cardHTML(c)).join("") :
    empty("book", emptyTitle, "", '<a class="strong-button" href="#gacha">ガチャを引く</a>');
}
function historyHTML() {
  $("draw-count").textContent = "累計 " + state.total + " 回";
  if (!state.history.length) {
    $("history-list").innerHTML = empty(
      "history",
      "まだガチャ履歴がありません",
      "ガチャを引くと、ここで結果を見返せます。",
      '<a class="strong-button" href="#gacha">ガチャを引きに行く</a>',
    );
    return;
  }
  const fmt = new Intl.DateTimeFormat("ja-JP", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Tokyo",
  });
  $("history-list").innerHTML = state.history
    .map(
      (g) =>
        '<article class="history-group"><div class="history-head"><h2>' +
        (g.ids.length === 1 ? "1回ガチャ" : "10連ガチャ") +
        "</h2><time>" +
        esc(fmt.format(new Date(g.time))) +
        '</time></div><div class="history-cards">' +
        g.ids
          .map((id) => {
            const c = byId.get(id);
            return c ? historyChip(c, true) : "";
          })
          .join("") +
        "</div></article>",
    )
    .join("");
}
function closeModal() {
  visibleDetail = null;
  if (modal.open) modal.close();
}
function showModal(html) {
  visibleDetail = null;
  modalBody.innerHTML = html;
  if (!modal.open) {
    modal.showModal();
    document.body.classList.add("modal-open");
  }
  modal.scrollTop = 0;
  $("close").focus({ preventScroll: true });
}
function route() {
  closeModal();
  const [part] = (location.hash.slice(1) || "gacha").split("/");
  if (part !== "trade" && page === "trade") stopLiveSearch();
  page = ["gacha", "book", "trade", "market", "history"].includes(part) ? part : "gacha";
  if (page === "trade") {
    renderTrade();
    updateTradeAlert();
  } else if (page === "book") {
    renderBook();
  } else if (page === "history") {
    historyHTML();
  }
  if (page === "market") renderMarket();
  scheduleTradePoll();
  ["gacha", "book", "trade", "market", "history"].forEach(
    (key) => ($(key + "-page").hidden = page !== key),
  );
  document.querySelectorAll("[data-nav]").forEach((a) => {
    const active = a.dataset.nav === page;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  updateHead();
  window.scrollTo(0, 0);
  if (clockStatus === "ready") refreshState();
}
const profileActions = {
  YouTube: "YouTubeチャンネルを開く",
  TikTok: "TikTokプロフィールを開く",
  X: "Xプロフィールを開く",
  Mirrativ: "Mirrativプロフィールを開く",
  "ニコニコ": "ニコニコのプロフィールを開く",
};

function sourceAction(url) {
  const { hostname, pathname } = new URL(url);
  if (
    hostname.endsWith("youtube.com") &&
    /^\/(watch|shorts|live)\b/.test(pathname)
  )
    return "投稿した動画を見る";
  if (
    hostname === "youtu.be" ||
    (hostname === "www.nicovideo.jp" && pathname.startsWith("/watch/")) ||
    (hostname.endsWith("tiktok.com") && pathname.includes("/video/"))
  )
    return "投稿した動画を見る";
  if (hostname === "x.com" && pathname.includes("/status/"))
    return "Xの投稿を見る";
  return "紹介の出典を開く";
}

function destinationRow(label, url, symbol) {
  const safeUrl = esc(url);
  const readable = esc(url.replace(/^https?:\/\/(www\.)?/, ""));
  return `<div class="destination">
    <a class="destination-link" href="${safeUrl}" target="_top" rel="noreferrer">
      ${icon(symbol)}<span class="destination-text"><strong>${esc(label)}</strong><small>${readable}</small></span>
    </a>
    <button type="button" class="copy-url" data-copy-url="${safeUrl}" aria-label="${esc(label)}：URLをコピー">URLをコピー</button>
    <div class="copy-fallback" hidden><label>URLを長押ししてコピー<input type="url" readonly value="${safeUrl}"></label></div>
  </div>`;
}

async function copyDestination(button) {
  const field = button.parentElement.querySelector(".copy-fallback");
  try {
    await navigator.clipboard.writeText(button.dataset.copyUrl);
    field.hidden = true;
    button.textContent = "コピー済み";
    $("notice").textContent = "URLをコピーしました";
  } catch {
    field.hidden = false;
    const input = field.querySelector("input");
    input.focus();
    input.select();
    input.setSelectionRange(0, input.value.length);
  }
}

function showDetail(c, kind = "details", isNew = false) {
  const got = state.counts[c.id];
  if (!got) return;
  const media = Object.entries(c.links)
    .map(([platform, url]) =>
      destinationRow(profileActions[platform], url, platform.toLowerCase()),
    )
    .join("");
  const source = c.source && !Object.values(c.links).includes(c.source)
    ? destinationRow(c.sourceLabel || (c.communities?.includes("参加型配信") ? "紹介元の配信を見る" : sourceAction(c.source)), c.source, "external")
    : "";
  const destinations = media + source;
  const foot =
    '<div class="detail-foot"><span>' +
    (!c.originalImage ? "図鑑オリジナルアイコン · " : "") +
    '<span class="detail-qty">所持 ' + got + " 枚</span></span></div>";
  const actions = kind === "single"
    ? strong(icon("pack") + "もう1回引く", 'data-draw="1"') +
      strong("閉じる", "data-close", true)
    : "";
  showModal(
    '<h2 class="modal-heading" id="dialog-title">' +
      (kind === "single" ? "ガチャ結果" : "カード詳細") +
      '</h2><article class="detail-surface rarity-' +
      c.rarity.toLowerCase() +
      '"><div class="detail-art">' +
      badge(c.rarity) +
      cardImage(c, false) +
      (isNew ? '<span class="new-tag">NEW</span>' : "") +
      '</div><div class="detail-content"><h3 class="detail-name">' +
      esc(c.name) +
      '</h3><p class="description">' +
      esc(c.description || "脱プロプレイヤー") +
      "</p>" +
      (destinations ? '<div class="destinations">' + destinations + "</div>" : "") +
      foot +
      window.cardSharing.controls(c) +
      '<button type="button" class="offer-from-detail" data-offer-card="' + esc(c.id) + '"' +
      (state.trade?.pending || availableCount(c.id) < 1 || clockStatus !== "ready" ? " hidden" : "") + ">" +
      icon("trade") + "このカードを交換に出す</button>" +
      "</div></article>" +
      (actions ? '<div class="detail-actions">' + actions + "</div>" : ""),
  );
  window.cardSharing.prepare(modalBody, c);
  visibleDetail = c.id;
  updateDrawControls();
}
async function draw() {
  if (pulling || tradeBusy || !cards.length) return;
  if (clockStatus !== "ready") {
    clockStatus = "loading";
    updateDrawControls();
    await refreshState();
    return;
  }
  pulling = true;
  ++refreshNumber;
  updateDrawControls();
  try {
    const result = await album.draw();
    applyAlbum(result);
    if (result.limit) {
      $("notice").textContent = "本日分は終了しました。日本時間0時に回復します。";
      return;
    }
    const card = byId.get(result.cardId);
    closeModal();
    await window.cardReveal.play(card);
    showDetail(card, "single", result.isNew);
  } catch {
    clockStatus = "unavailable";
    showModal(
      '<h2 class="modal-heading" id="dialog-title">ガチャを開けませんでした</h2>' +
      '<p class="notice-text">通信とブラウザの保存設定を確認して、もう一度お試しください。</p>' +
      '<div class="detail-actions">' + strong("閉じる", "data-close") + '</div>',
    );
  } finally {
    pulling = false;
    showAlbum();
    if (refreshAfterAction) {
      refreshAfterAction = false;
      refreshState();
    }
  }
}
function historyChip(card, canOpen) {
  const owned = canOpen && state.counts[card.id] > 0;
  const tag = owned ? "button" : "span";
  const attrs = owned ? ' type="button" data-card="' + esc(card.id) + '"' : "";
  return "<" + tag + attrs + ' class="history-card rarity-' + card.rarity.toLowerCase() + '">' +
    cardImage(card) + badge(card.rarity) + esc(card.name) + "</" + tag + ">";
}

function updateTradeAlert() {
  const latest = state.trade?.recent?.[0];
  if (latest && latest.id !== seenReceipt && page === "trade" && !document.hidden) {
    seenReceipt = latest.id;
    try { localStorage.setItem("datsupro-last-trade", seenReceipt); } catch {}
  }
  document.querySelector(".trade-alert").hidden = !latest || latest.id === seenReceipt;
}

function renderTrade() {
  const board = $("trade-board");
  const trade = state.trade || {};
  const pendingCard = trade.pending && byId.get(trade.pending.cardId);
  if (clockStatus === "loading") {
    board.innerHTML = '<p class="trade-message">交換状況を読み込み中…</p>';
  } else if (clockStatus !== "ready") {
    board.innerHTML = empty("trade", "交換状況を確認できません", "接続が戻ったら交換結果を確認できます。",
      strong("再読み込み", "data-trade-refresh"));
  } else if (pendingCard) {
    board.innerHTML = '<article class="trade-pending"><h2>' + (liveOffer === trade.pending.id ? "相手を待っています" : "待機状況を確認中") + "</h2>" +
      historyChip(pendingCard, true) + '<p>この画面を開いたままお待ちください。</p>' +
      strong("交換を取り消す", 'data-cancel-offer="' + esc(trade.pending.id) + '"' + (tradeBusy ? " disabled" : ""), true) +
      "</article>";
  } else {
    const owned = cards.filter(c => availableCount(c.id) > 0)
      .sort((a, b) => state.counts[b.id] - state.counts[a.id]);
    board.innerHTML = owned.length
      ? '<h2 class="trade-subtitle">交換に出す1枚を選ぶ</h2><div class="book-grid trade-grid">' +
        owned.map(c => cardHTML(c, true)).join("") + '</div>'
      : empty("trade", "交換に出せるカードがありません", "", '<a class="strong-button" href="#gacha">ガチャを引く</a>');
  }
  const latest = trade.recent?.[0];
  const gave = byId.get(latest?.gave);
  const received = byId.get(latest?.received);
  $("trade-latest").innerHTML = gave && received
    ? '<h2 class="trade-subtitle">直近の交換</h2><div class="trade-receipt"><div><small>渡したカード</small>' +
      historyChip(gave, false) + '</div><i class="trade-direction" aria-hidden="true">' + svg("chevron") +
      '</i><div><small>届いたカード</small>' + historyChip(received, true) + '</div></div>'
    : "";
}

function confirmOffer(id) {
  const c = byId.get(id);
  if (!c || availableCount(id) < 1 || tradeBusy || pulling || clockStatus !== "ready") return;
  if (state.trade?.pending) {
    goToTrades();
    return;
  }
  const text = c.rarity === "LG"
    ? "このLGは全体で1枚だけです。成立すると相手に渡り、ガチャからは再び出ません。"
    : state.counts[id] === 1 ? "最後の1枚です。交換が成立すると相手に渡ります。" : "所持 " + state.counts[id] + " 枚から1枚を出します。";
  showModal('<h2 class="modal-heading" id="dialog-title">この1枚をランダム交換？</h2>' +
    '<div class="trade-preview rarity-' + c.rarity.toLowerCase() + '"><div class="trade-preview-art">' + cardImage(c, false) +
    '</div><div>' + badge(c.rarity) + '<h3>' + esc(c.name) + '</h3></div></div><p class="trade-confirm-text">' + text +
    ' 同時に待機している相手と1枚ずつ交換します。</p><div class="detail-actions">' +
    strong(icon("trade") + "交換に出す", 'data-submit-offer="' + esc(c.id) + '"') + strong("戻る", "data-close", true) + "</div>");
}

function confirmCancellation(id) {
  if (tradeBusy || state.trade?.pending?.id !== id) return;
  showModal('<h2 class="modal-heading" id="dialog-title">交換を取り消しますか？</h2>' +
    '<div class="detail-actions">' + strong("取り消す", 'data-submit-cancel="' + esc(id) + '"') +
    strong("待ち続ける", "data-close", true) + "</div>");
}

function goToTrades() {
  closeModal();
  if (page !== "trade") location.hash = "trade";
  else renderTrade();
}

async function changeTrade(action, id) {
  if (tradeBusy || pulling || clockStatus !== "ready") return;
  if (action === "offer" && (state.trade?.pending || !state.counts[id])) {
    goToTrades();
    return;
  }
  if (action === "cancel" && state.trade?.pending?.id !== id) {
    goToTrades();
    return;
  }
  tradeBusy = true;
  ++refreshNumber;
  const generation = waitGeneration;
  const previousResult = state.trade?.recent?.[0]?.id;
  modalBody.querySelectorAll("button").forEach(button => { button.disabled = true; });
  updateDrawControls();
  try {
    const result = action === "offer" ? await album.offer(id) : await album.cancel(id);
    if (action === "offer" && result.state.trade.pending) {
      if (document.hidden || generation !== waitGeneration) album.leave(result.state.trade.pending.id);
      else liveOffer = result.state.trade.pending.id;
    } else liveOffer = null;
    applyAlbum(result);
    if (!document.hidden && generation === waitGeneration) goToTrades();
    const latest = result.state.trade?.recent?.[0];
    const received = latest && latest.id !== previousResult && byId.get(latest.received);
    $("notice").textContent = received ? received.name + "との交換が成立しました" :
      result.state.trade?.pending ? "交換相手を待っています" : "交換を取り消しました";
  } catch {
    closeModal();
    clockStatus = "unavailable";
    goToTrades();
    refreshAfterAction = true;
    $("notice").textContent = "交換状況を再確認しています";
  } finally {
    tradeBusy = false;
    showAlbum();
    if (refreshAfterAction) {
      refreshAfterAction = false;
      refreshState();
    }
  }
}

function handleTradeButton(b) {
  if (b.hasAttribute("data-offer-card")) confirmOffer(b.dataset.offerCard);
  else if (b.hasAttribute("data-cancel-offer")) confirmCancellation(b.dataset.cancelOffer);
  else if (b.hasAttribute("data-submit-offer")) changeTrade("offer", b.dataset.submitOffer);
  else if (b.hasAttribute("data-submit-cancel")) changeTrade("cancel", b.dataset.submitCancel);
  else if (b.hasAttribute("data-trade-refresh")) {
    b.disabled = true;
    refreshState();
  } else return false;
  return true;
}

async function awaitRatesRefresh() {
  await refreshState();
  if (modal.open && $("dialog-title")?.textContent === "排出確率") showRates();
}

function showRates() {
  if (clockStatus !== "ready" || !Number.isInteger(remainingLG)) {
    showModal('<h2 class="modal-heading" id="dialog-title">排出確率</h2><p class="notice-text">通信して最新の排出確率を確認してください。</p>' +
      '<div class="detail-actions">' + strong("再読み込み", "data-refresh-rates") + "</div>");
    return;
  }
  const legendaryRate = remainingLG > 0 ? 0.1 : 0;
  const rows = rarities.map(rarity => {
    const lg = rarity === "LG";
    const amount = lg ? remainingLG : pool[rarity].length;
    const each = lg ? (amount ? legendaryRate / amount : 0) : album.weights[rarity] * (100 - legendaryRate) / normalWeight;
    const label = lg ? "残り " + amount + " / " + pool.LG.length + " 種" : amount + " 種";
    return '<div class="rate-row rarity-' + rarity.toLowerCase() + '">' + badge(rarity) +
      '<span class="amount">' + label + (amount ? " · 1種あたり約 " + percent(each) + "%" : "") +
      '</span><b>' + (lg ? '合計 ' + percent(legendaryRate) : percent(each * amount)) + '%</b></div>';
  }).join("");
  showModal('<h2 class="modal-heading" id="dialog-title">排出確率</h2><div class="rate-list">' + rows +
    '</div><p class="lg-note">LGはそれぞれ一枚しか手に入りません。</p>');
}
$("rates").addEventListener("click", () => {
  showRates();
  awaitRatesRefresh();
});
$("close").addEventListener("click", closeModal);
modal.addEventListener("close", () => {
  if (!modal.open) document.body.classList.remove("modal-open");
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.hasAttribute("data-refresh-rates")) {
    b.disabled = true;
    awaitRatesRefresh();
    return;
  }
  if (handleTradeButton(b)) return;
  if (b.hasAttribute("data-copy-url")) {
    copyDestination(b);
    return;
  }
  if (b.dataset.draw === "1") {
    draw();
    return;
  }
  if (b.hasAttribute("data-card")) {
    const c = byId.get(b.dataset.card);
    if (c) showDetail(c);
    return;
  }
  if (b.hasAttribute("data-close")) closeModal();
});
document.addEventListener(
  "error",
  (e) => {
    if (
      e.target instanceof HTMLImageElement &&
      e.target.classList.contains("portrait") &&
      !e.target.dataset.fallback
    ) {
      e.target.dataset.fallback = "1";
      e.target.src = "assets/fallback.webp";
    }
  },
  true,
);
function stopLiveSearch() {
  ++waitGeneration;
  if (liveOffer) album.leave(liveOffer);
  liveOffer = null;
}
window.addEventListener("pagehide", stopLiveSearch);
window.addEventListener("hashchange", route);
window.addEventListener("storage", event => {
  if (event.key === "datsupro-album-updated") refreshState();
});
window.addEventListener("online", refreshState);
window.addEventListener("focus", () => { if (state.trade?.pending) refreshState(); });
window.addEventListener("pageshow", event => { if (event.persisted) refreshState(); });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshState();
  else { clearTimeout(tradeTimer); stopLiveSearch(); }
});

try { localStorage.removeItem("datsupro-card-album-v1"); } catch {}
route();
refreshState();
