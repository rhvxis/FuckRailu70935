# 007 — Fragile cross-file global coupling; silent feature loss on partial load

**Severity:** Low (robustness)
**Status:** Code audit, 2026-12-02

## Summary

`market.js`, `live.js` and `share.js` are not modules: they reference `app.js`
globals (`state`, `byId`, `esc`, `cardImage`, `badge`, `strong`, `$`, …) directly
and only work because of the `defer` order in `index.html`. If any one file 404s or
the order changes, the rest die in a chain of `ReferenceError`s.

Worst case is the LG supply: `items.js` appends the 11 LG definitions to the global
`CREATORS` array after the fact. If `items.js` fails to load, LG silently disappears
from the catalog and from the rates display — the rates denominator can render as
"残り X / 0 種" — while the server still has world-stock LG state.

Leftover scaffolding of the same kind: `app.js:693` deletes the long-dead
localStorage key `datsupro-card-album-v1` on every boot; `app.js:272` labels every
history group that isn't exactly 1 card as "10連ガチャ" although no 10-pull exists
in the current build.
