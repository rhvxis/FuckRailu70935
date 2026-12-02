# Vulnerability notes — 脱プロ民ガチャ (effortless-torte-0ce99b.netlify.app)

Findings from a source + live-API audit on 2026-12-02, against the client source in `../src/`
and the server endpoint `/.netlify/functions/game`.

IDs below are local audit identifiers for this repository, not official CVE assignments.

| ID | Title | Severity |
|---|---|---|
| [008](008-legacy-migration-forgery.md) | Legacy migration adopts client-declared holdings (30-card cap per token) — forge any chosen non-LG cards, no draws needed | **Critical** |
| [001](001-disposable-token-identity.md) | Disposable token identity — daily draw limit is per-token, draws are effectively unlimited | High |
| [002](002-lg-world-stock-depletion.md) | World-stock LG cards can be script-harvested before legitimate players see them | High |
| [003](003-unverifiable-draw.md) | Draw is server-side and unverifiable; advertised rates are a client-side display formula only | Medium |
| [004](004-unescaped-rarity-and-href.md) | Rarity string and link hrefs reach HTML without escaping / scheme validation (data-dependent XSS surface) | Medium |
| [005](005-full-state-polling.md) | Polling endpoints return full state incl. the entire market listing, every 2–20 s per tab | Low |
| [006](006-legacy-migration-loss.md) | Legacy migration silently drops holdings whose card ID is not in the known set | Low |
| [007](007-fragile-global-coupling.md) | Cross-file global coupling — one failed script silently removes LG or halts the app | Low |

## Fixed since the previous build (2026-11-30), for the record

- Logo-tap bonus granted +10 draws every 20 taps with no cap (old `app.js:58-60`) — removed; the limit is now enforced server-side (verified: the 11th draw returns `limit`).
- Collection state was plain `localStorage` JSON and freely editable — now server-held with revision control. **Caveat:** the forgery survived through the migration path; see 008.

## Not vulnerabilities (operator integrity issues, documented in the repo README)

- Silent rate cut (UR total 3% → 0.193%, SSR 9% → 1.856%) and silent rarity changes on 218 of 302 surviving cards.
- LG completion is impossible for latecomers by design (see 002) while the catalog still advertises 380 collectible cards.
