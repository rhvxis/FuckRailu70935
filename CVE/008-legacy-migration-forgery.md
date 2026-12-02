# 008 — Legacy migration adopts client-declared holdings verbatim (save forgery)

**Severity:** Critical
**Status:** Confirmed live twice, 2026-12-02 (independent tokens)

## Summary

The old build kept the collection in `localStorage`, where anyone could edit it.
The current build moved state server-side — but the one-time migration path kept
the door open. On a token's **first** `load`, the client may attach a `legacy`
object (the old local save). The server adopts `legacy.counts` as the player's
real holdings after only one check: each ID must be an existing non-LG card.
Quantities are taken as declared.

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

Anyone can grant themselves **any quantity of every non-LG card in the game —
including all 5 URs — without drawing once**, then feed the forged collection into
the market/trade systems. The collection economy the server migration was built to
protect does not exist. LG cards appear to be excluded by the same ID check (the
client's known-ID set excludes LG; server behavior for real LG IDs was not tested,
in line with a no-harm probing policy).

## Relation to the "fixed" list

This supersedes the earlier "localStorage tampering: fixed" note. The forgery did
not die; it moved from an always-available edit to a once-per-(free)-token
migration call.
