"use strict";

function availableCount(id) {
  return (state.counts[id] || 0) - (state.reserved?.[id] || 0);
}

function marketChip(id) {
  const c = byId.get(id);
  return c ? historyChip(c, false) : "";
}

function marketButton(label, action, listing = "", bid = "") {
  return strong(label, 'data-market="' + action + '" data-listing="' + esc(listing) + '" data-bid="' + esc(bid) + '"', true);
}

function renderMarket() {
  const rows = state.market || [];
  const board = $("market-board");
  const listButton = document.querySelector('[data-market="list"]');
  listButton.disabled = tradeBusy || clockStatus !== "ready";
  if (clockStatus !== "ready") {
    board.innerHTML = clockStatus === "loading" ? "読み込み中…" : marketButton("再読み込み", "refresh");
    return;
  }
  function listing(row) {
    const bids = row.bids.map(b => '<div class="bid-row">' + marketChip(b.cardId) +
      (row.mine ? marketButton("交換する","accept",row.id,b.id) + marketButton("却下","reject",row.id,b.id)
        : marketButton("提案を取り消す","withdraw",row.id,b.id)) + '</div>').join("");
    return '<article class="listing"><div class="listing-head">' + marketChip(row.cardId) +
      (row.mine ? marketButton("出品を取り下げる","unlist",row.id) : row.bids.length ? "" : marketButton("交換を提案","bid",row.id)) +
      '</div>' + (row.mine && !bids ? '<small>提案待ち</small>' : '') + bids + '</article>';
  }
  const mine = rows.filter(row => row.mine);
  const others = rows.filter(row => !row.mine);
  board.innerHTML = (mine.length ? '<h2>自分の出品</h2>' + mine.map(listing).join("") : "") +
    '<h2>みんなの出品</h2>' + (others.map(listing).join("") || '<p>まだ出品はありません。</p>');
}

function marketDialog(action, listingId, bidId) {
  const row = state.market?.find(r => r.id === listingId);
  const bid = row?.bids.find(b => b.id === bidId);
  const selectCard = action === "list" || action === "bid";
  const options = selectCard ? cards.filter(c => availableCount(c.id) > 0).map(c =>
    '<option value="' + esc(c.id) + '">' + esc(c.name) + '（' + c.rarity + '） ×' + availableCount(c.id) + '</option>').join("") : "";
  const labels = {list:"1枚出品する", bid:"交換を提案する", accept:"この提案で交換する", reject:"提案を却下する", unlist:"出品を取り下げる", withdraw:"提案を取り消す"};
  showModal('<h2 class="modal-heading" id="dialog-title">' + labels[action] + '</h2>' +
    (row ? '<p>出品カード</p>' + marketChip(row.cardId) : "") +
    (bid ? '<p>提案カード</p>' + marketChip(bid.cardId) : "") +
    (selectCard ? options ? '<label class="market-picker">自分が出すカード<select id="market-choice">' + options + '</select></label>' : '<p>出せるカードがありません。</p>' : "") +
    '<div class="detail-actions">' + ((!selectCard || options) ? strong(labels[action], 'data-market-submit="' + action + '" data-listing="' + esc(listingId) + '" data-bid="' + esc(bidId) + '"') : "") +
    strong("戻る","data-close",true) + '</div>');
}

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-market], [data-market-submit]");
  if (!button || tradeBusy) return;
  const { market, marketSubmit, listing, bid } = button.dataset;
  if (market === "refresh") return refreshState();
  if (market) return marketDialog(market, listing || "", bid || "");
  const fields = {};
  if (listing) fields.listingId = listing;
  if (bid) fields.bidId = bid;
  if ($("market-choice")) fields.cardId = $("market-choice").value;
  tradeBusy = true;
  ++refreshNumber;
  button.disabled = true;
  try {
    applyAlbum(await album.market(marketSubmit, fields));
    closeModal();
    $("notice").textContent = ({list:"出品しました",bid:"提案しました",accept:"交換が成立しました",reject:"却下しました",withdraw:"提案を取り消しました",unlist:"出品を取り下げました"})[marketSubmit];
  } catch (error) {
    showModal('<h2 class="modal-heading" id="dialog-title">コンペ</h2><p>' + esc(error.message) + '</p>' + strong("閉じる","data-close"));
  } finally {
    tradeBusy = false;
    refreshAfterAction = false;
    showAlbum();
    refreshState();
  }
});
