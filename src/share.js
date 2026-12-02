"use strict";

window.cardSharing = (() => {
  const ink = "#202036";
  const cream = "#fffdf5";
  const tints = { UR: "#ffce53", SSR: "#d8adf1", SR: "#a7c6ff", R: "#8ce3cc", N: "#d1dae5" };
  const spectrum = ["#ff7893", "#ffa85f", "#ffe678", "#71e5a9", "#53dceb", "#87a5ff", "#d29bff"];
  const font = '"Hiragino Kaku Gothic ProN", "Yu Gothic", system-ui, sans-serif';
  let isOwned = () => false;
  let prepared;

  const postText = card => `【${card.rarity}】${card.name}のカードをゲット！\n#脱プロ民ガチャ`;

  function controls(card) {
    if (!isOwned(card.id)) return "";
    const intent = new URL("https://x.com/intent/tweet");
    intent.searchParams.set("text", postText(card));
    const cardUrl = new URL("/.netlify/functions/card", location.origin);
    cardUrl.searchParams.set("id", card.id);
    intent.searchParams.set("url", cardUrl.href);
    return `<div class="card-sharing" data-share-card="${encodeURIComponent(card.id)}">
      <button type="button" class="x-post" data-share-action="post" disabled>Xに画像付きで共有</button>
      <button type="button" data-share-action="image" aria-expanded="false">カード画像</button>
      <div class="share-panel" hidden>
        <p class="share-status" role="status"></p>
        <img class="share-preview" alt="共有用のカード画像" hidden>
        <div class="share-image-actions" hidden>
          <button type="button" data-share-action="native" hidden>画像付きで共有</button>
          <a data-share-action="save" download>PNGを保存</a>
          <a data-x-compose href="${intent.href}" target="_blank" rel="noopener noreferrer">Xの投稿画面を開く</a>
        </div>
      </div></div>`;
  }

  function readImage(path) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("カード画像を読み込めませんでした"));
      image.src = path;
    });
  }

  function drawCover(ctx, image, x, y, w, h) {
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const sw = w / scale, sh = h / scale;
    ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  }

  function lines(ctx, text, width) {
    const result = [];
    let line = "";
    const chars = typeof Intl.Segmenter === "function"
      ? Array.from(new Intl.Segmenter("ja", { granularity: "grapheme" }).segment(text), s => s.segment)
      : Array.from(text);
    for (const char of chars) {
      if (char === "\n" || (line && ctx.measureText(line + char).width > width)) {
        result.push(line);
        line = "";
      }
      if (char !== "\n") line += char;
    }
    if (line) result.push(line);
    return result;
  }

  function fillCircle(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function rainbow(ctx, x1, y1, x2, y2) {
    const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
    spectrum.forEach((color, i) => gradient.addColorStop(i / (spectrum.length - 1), color));
    return gradient;
  }

  async function renderPng(card) {
    const isItem = card.kind === "item";
    const isLG = card.rarity === "LG";
    const [portrait, field] = await Promise.all([
      readImage(card.image),
      isLG ? null : readImage("assets/field-" + card.rarity.toLowerCase() + ".webp"),
    ]);
    const canvas = document.createElement("canvas");
    canvas.width = 840;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("画像を作成できませんでした");
    ctx.font = "900 54px " + font;
    const names = lines(ctx, card.name, 732);
    ctx.font = "32px " + font;
    const desc = lines(ctx, card.description || (isItem ? "アニマルアイテム" : "脱プロプレイヤー"), 732);
    const detailsY = 493;
    const descriptionY = detailsY + names.length * 69 + 14;
    const footerY = descriptionY + desc.length * 50 + 22;
    canvas.height = footerY + 98;

    ctx.fillStyle = cream;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (field) {
      drawCover(ctx, field, 7, 7, 826, 440);
    } else {
      ctx.save();
      ctx.globalAlpha = .65;
      ctx.fillStyle = rainbow(ctx, 38, 100, 800, 340);
      ctx.fillRect(7, 7, 826, 440);
      ctx.restore();
      const light = ctx.createRadialGradient(420, 228, 32, 420, 228, 405);
      light.addColorStop(0, "rgba(255,255,255,.90)");
      light.addColorStop(.58, "rgba(255,255,255,.54)");
      light.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = light;
      ctx.fillRect(7, 7, 826, 440);
    }
    if (isItem) {
      const scale = Math.min(540 / portrait.naturalWidth, 365 / portrait.naturalHeight);
      const w = portrait.naturalWidth * scale, h = portrait.naturalHeight * scale;
      ctx.drawImage(portrait, (840 - w) / 2, (455 - h) / 2, w, h);
    } else {
      fillCircle(ctx, 427, 237, 150, ink);
      fillCircle(ctx, 420, 226, 150, cream);
      fillCircle(ctx, 420, 226, 142, ink);
      fillCircle(ctx, 420, 226, 136, cream);
      ctx.save();
      ctx.clip();
      drawCover(ctx, portrait, 284, 90, 272, 272);
      ctx.restore();
    }
    ctx.fillStyle = ink;
    ctx.fillRect(7, 445, 826, 6);
    ctx.fillStyle = isLG ? rainbow(ctx, 36, 69, 176, 69) : tints[card.rarity];
    ctx.fillRect(35, 37, 142, 62);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.strokeRect(35, 37, 142, 62);
    ctx.fillStyle = ink;
    ctx.font = "900 36px system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText("♦ " + card.rarity, 106, 69, 127);
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.font = "900 54px " + font;
    names.forEach((line, i) => ctx.fillText(line, 53, detailsY + i * 69));
    ctx.font = "32px " + font;
    desc.forEach((line, i) => ctx.fillText(line, 54, descriptionY + i * 50));
    ctx.fillStyle = "#e4dfd4";
    ctx.fillRect(53, footerY, 734, 2);
    ctx.fillStyle = ink;
    ctx.font = "bold 30px " + font;
    ctx.fillText("脱プロ民ガチャ", 53, footerY + 29);
    if (isLG) {
      ctx.strokeStyle = rainbow(ctx, 18, 36, 820, 260);
      ctx.lineWidth = 14;
      ctx.strokeRect(13, 13, canvas.width - 26, canvas.height - 26);
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 7;
    ctx.strokeRect(3.5, 3.5, 833, canvas.height - 7);
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error("画像を作成できませんでした"));
    }, "image/png"));
  }

  async function prepare(root, card) {
    const group = root.querySelector("[data-share-card]");
    if (!group) return;
    const post = group.querySelector(".x-post");
    const panel = group.querySelector(".share-panel");
    const status = panel.querySelector(".share-status");
    status.textContent = "画像を準備中…";
    try {
      if (prepared?.id !== card.id) {
        if (prepared?.url) URL.revokeObjectURL(prepared.url);
        prepared = { id: card.id, blob: renderPng(card) };
      }
      const entry = prepared;
      const blob = await entry.blob;
      if (!group.isConnected || !isOwned(card.id) || prepared !== entry) return;
      const url = entry.url ||= URL.createObjectURL(blob);
      const filename = card.rarity + "-" + card.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_") + ".png";
      if (typeof File === "function") entry.file ||= new File([blob], filename, { type: "image/png" });
      const save = panel.querySelector('[data-share-action="save"]');
      save.download = filename;
      save.href = url;
      const preview = panel.querySelector(".share-preview");
      preview.src = url;
      preview.hidden = false;
      panel.querySelector(".share-image-actions").hidden = false;
      panel.querySelector('[data-share-action="native"]').hidden =
        !(entry.file && navigator.share && navigator.canShare?.({files: [entry.file]}));
      status.textContent = "";
      post.disabled = false;
    } catch {
      if (prepared?.id === card.id) prepared = undefined;
      panel.hidden = false;
      status.textContent = "画像を準備できませんでした。カードを開き直してください。";
    }
  }

  document.addEventListener("click", async event => {
    const target = event.target.closest("[data-share-action]");
    if (!target) return;
    const group = target.closest("[data-share-card]");
    const card = window.CREATORS.find(c => encodeURIComponent(c.id) === group?.dataset.shareCard);
    if (!card || !isOwned(card.id)) {
      event.preventDefault();
      group?.remove();
      return;
    }
    const panel = group.querySelector(".share-panel");
    if (target.dataset.shareAction === "image") {
      panel.hidden = !panel.hidden;
      target.setAttribute("aria-expanded", String(!panel.hidden));
    }
    const post = target.dataset.shareAction === "post";
    if (post && !(prepared?.file && navigator.canShare?.({files:[prepared.file]}))) {
      panel.hidden = false;
      panel.querySelector(".share-status").textContent = "カード画像のリンク付きで投稿できます。";
      panel.querySelector("[data-x-compose]").click();
      return;
    }
    if ((post || target.dataset.shareAction === "native") && prepared?.id === card.id && prepared.file) {
      try {
        await navigator.share({files: [prepared.file], text: postText(card)});
      } catch (error) {
        if (error.name !== "AbortError") {
          panel.hidden = false;
          group.querySelector(".share-status").textContent = "PNGを保存して、Xの投稿に添付できます。";
        }
      }
    }
  });
  return Object.freeze({ controls, prepare, setOwnerCheck(check) { isOwned = check; } });
})();
