# 008 — Legacy migration adopts client-declared holdings verbatim (save forgery)

**Severity:** Critical
**Status:** Confirmed live twice, 2026-12-02 (independent tokens)

## Summary

The old build kept the collection in `localStorage`, where anyone could edit it.
The current build moved state server-side — but the one-time migration path kept
the door open. On a token's **first** `load`, the client may attach a `legacy`
object (the old local save). The server adopts `legacy.counts` as the player's
real holdings after only one check: each ID must be an existing non-LG card.
Quantities are sanitized (positive integers only) and the adoption is capped
at **30 cards total per token** (see the round-3 correction below) — but the
choice of *which* cards is entirely the caller's.

The client-side filter (`src/album.js`, `legacyAlbum()`) is irrelevant — the API
can be called directly, and the server performs no further validation: no proof
the legacy save ever existed, no plausibility check on quantities, no cross-check
against `total` (which the server silently recomputes from the adopted counts).

## Reproduction (own throwaway token, zero draws)

```http
POST /.netlify/functions/game
Authorization: Bearer <fresh random token>
{"action":"load","legacy":{
  "counts":{"nicovideo.jp/user/52186396":1,"x.com/alrrrr_s":1,"bogus/id":5},
  "history":[],"total":999,"daily":{"day":20789,"used":0}}}
```

Result: the UR card キノシタ and the N card あいさわ were adopted as owned, the
bogus ID was dropped, `total` was recomputed to 2 — and a second plain `load`
returned the same counts: **the forged holdings are persisted server-side**.

An earlier probe adopted UR×2 + N×5 the same way. The migration fires only while
the token has no server state, which costs nothing: tokens are free (see 001).

## Impact

Anyone can grant themselves **up to 30 chosen non-LG cards per token — including
all 5 URs — without drawing once**, then feed the forged collection into the
market/trade systems. A full 369-card collection takes ~13 free tokens plus
market consolidation (tokens are free, see 001), so the cap slows the forgery
down without closing it. The collection economy the server migration was built
to protect does not exist. LG cards appear to be excluded by the same ID check (the
client's known-ID set excludes LG; server behavior for real LG IDs was not tested,
in line with a no-harm probing policy).

## Round 3 re-verification (2026-12-02 23:42 JST) — still unpatched, with a correction

Hours after the operator publicly acknowledged this report (quote-post: 「あつ」),
the hole was re-tested with a fresh throwaway token: `legacy.counts` was still
adopted and persisted. All client files were byte-identical to the audit
snapshot at the time.

Round-3 probing also **corrects the original "quantities taken as declared"
claim**. Measured adoption rules:

- Negative, zero, float, and string quantities are dropped (sanitized).
- A single card declared at 1,000,000,000 was adopted as **30**.
- Two real cards declared 20 + 20 were adopted as **20 + 10** (total 30);
  15 + 15 → 30; 20 + 5 → 25. Entries are processed in key order and adoption
  stops at a **cumulative cap of 30 cards per token**.

So one migration yields at most 30 cards — but *any* 30, URs included, and
tokens are unlimited.

Other round-3 probes came back **negative** (the server is careful here):
offering/listing/bidding a card you do not own → `409`; parallel double-offer
of one card → revision guard rejects the second (`409`); 12 parallel draws →
exactly 1 success, daily counter at 1; draw without a `requestId` → `400`;
the share-card function does not reflect unknown IDs into its HTML.

## Relation to the "fixed" list

This supersedes the earlier "localStorage tampering: fixed" note. The forgery did
not die; it moved from an always-available edit to a once-per-(free)-token
migration call.
