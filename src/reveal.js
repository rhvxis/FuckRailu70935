"use strict";
window.cardReveal = (() => {
  const dialog = document.getElementById("opening");
  const target = dialog.querySelector(".tear-target");
  const skip = dialog.querySelector(".pack-skip");
  const stage = dialog.querySelector(".pack-stage");
  const cardFace = dialog.querySelector(".pull-card");

  function play(card) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return Promise.resolve();
    }

    dialog.dataset.rarity = card.rarity;
    dialog.querySelector(".pull-icon").src = card.image;
    dialog.querySelector(".pull-name").textContent = card.name;
    dialog.querySelector(".pull-rank").textContent = card.rarity;
    stage.style.setProperty("--tear", 0);
    dialog.classList.remove("is-opened");
    dialog.hidden = false;
    dialog.showModal();
    target.focus({ preventScroll: true });

    return new Promise(resolve => {
      const listeners = new AbortController();
      const options = { signal: listeners.signal };
      let timer;
      let startX;
      let pointer;
      let opened = false;

      function finish() {
        listeners.abort();
        clearTimeout(timer);
        dialog.close();
        dialog.hidden = true;
        resolve();
      }

      function openPack() {
        if (opened) return;
        opened = true;
        dialog.classList.add("is-opened");
        skip.focus({ preventScroll: true });
        // The timeout also completes the opening if animations are disabled.
        timer = setTimeout(finish, 2150);
      }

      function drag(event) {
        if (event.pointerId !== pointer || opened) return;
        const distance = Math.abs(event.clientX - startX);
        const progress = Math.min(1, distance / (stage.clientWidth * 0.55));
        stage.style.setProperty("--tear", progress);
        if (progress >= 1) openPack();
      }

      target.addEventListener("pointerdown", event => {
        if (!event.isPrimary || event.button !== 0 || opened) return;
        pointer = event.pointerId;
        startX = event.clientX;
        target.setPointerCapture(pointer);
      }, options);
      target.addEventListener("pointermove", drag, options);
      target.addEventListener("pointercancel", () => {
        pointer = undefined;
        if (!opened) stage.style.setProperty("--tear", 0);
      }, options);
      target.addEventListener("pointerup", event => {
        if (event.pointerId === pointer) {
          pointer = undefined;
          openPack();
        }
      }, options);
      target.addEventListener("click", openPack, options);
      skip.addEventListener("click", finish, options);
      dialog.addEventListener("cancel", event => {
        event.preventDefault();
        finish();
      }, options);
      cardFace.addEventListener("animationend", event => {
        if (event.target === cardFace && event.animationName === "card-from-pack") finish();
      }, options);
    });
  }
  return { play };
})();
