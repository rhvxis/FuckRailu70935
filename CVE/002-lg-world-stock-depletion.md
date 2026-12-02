# 002 — LG world-stock depletion: unique cards are first-come and script-harvestable

**Severity:** High
**Status:** Confirmed live, 2026-12-02

## Summary

The 11 LG cards are a **world stock**: one copy of each type exists across all
players. Once drawn, a type never appears in the gacha again. The client's own trade
dialog says so (`app.js:524`): "このLGは全体で1枚だけです。成立すると相手に渡り、
ガチャからは再び出ません。" The public rates note only says "LGはそれぞれ一枚しか
手に入りません" (`app.js:620`), which reads as one-per-person; the reality is
one-per-world.

## Evidence

- A fresh token's `load` on 2026-12-02 returned **`remainingLG: 2`** — 9 of the 11
  types are already gone forever. By ~21:05 JST the same day it read **1**: the
  stock visibly depletes in real time.
- The rates modal computes the LG row from that server value (`app.js:605-620`):
  label "残り X / 11 種", and `legendaryRate = remainingLG > 0 ? 0.1 : 0` — at zero
  remaining, LG probability is 0%.
- The catalog still counts all 380 cards (`updateHead` shows `cards.length`), so the
  displayed collection can never be completed by anyone who starts now: the ceiling
  is 371 + whatever LG remain, and those are first-come.
- LG supply depends on `items.js` loading: it pushes the LG definitions onto the
  global `CREATORS` array after the fact (see 007).

## Impact

Combined with 001 (unlimited disposable identities), the last 2 LG types are
expected to fall within ~1,000 scripted draws (LG total rate 0.1%, ≈100 tokens) —
a script can permanently deny them to every legitimate player. Even without abuse,
the design silently converts "collectible catalog" into "already sold out" for 9 of
11 top-rarity cards, undisclosed anywhere except a trade-confirmation dialog.
