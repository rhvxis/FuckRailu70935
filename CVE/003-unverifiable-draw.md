# 003 — The draw is unverifiable; advertised rates are display-only

**Severity:** Medium (structural)
**Status:** Confirmed by code audit + sampling, 2026-12-02

## Summary

The draw runs entirely inside the Netlify Function (`album.js:5`,
`{action:"draw"}`). The weights used to render the "排出確率" modal —
`album.js:4`, `{ N: 10, R: 7, SR: 4, SSR: 2, UR: 1 }` — are a client-side display
formula. Nothing in the shipped code guarantees the server uses the same numbers,
and there is no commitment, log, or receipt a player could check a draw against.

Additionally, the rates are not published anywhere static: if the `load` response
hasn't arrived, the modal only says "通信して最新の排出確率を確認してください"
(`app.js:600-604`). Offline or during an outage, the advertised odds simply vanish.

## Sampling (for fairness)

156 live draws on 2026-12-02 (N 86 / R 48 / SR 20 / SSR 2 / UR 0 / LG 0) are
consistent with the displayed per-card weighting model (expected 82.7 / 49.0 /
21.0 / 2.9 / 0.30 / 0.16) and reject a per-rarity weighting model. So there is **no
evidence the current display lies** — the finding is that players have no way to
verify this themselves, and the operator has already changed the underlying numbers
once without notice (UR total 3% → 0.193% between builds).
