# 001 — Disposable token identity: daily draw limit bypass

**Severity:** High
**Status:** Confirmed live, 2026-12-02

## Summary

There are no accounts. A player's identity is a random 32-byte token generated
client-side (`album.js:36-41`, `newSession()`), stored only in IndexedDB, and sent as
`Authorization: Bearer <token>` to `/.netlify/functions/game`. The server enforces the
"10 draws per day" limit **per token** — and anyone can mint a new token at will.

## Evidence

- `album.js:36-41`: token = `crypto.getRandomValues(new Uint8Array(32))` hex. No
  registration, no proof of anything, no binding to IP, device, or person.
- Measured 2026-12-02 from a single IP: **16 fresh tokens × 10 draws = 156 draws went
  through immediately** (about a minute). Clearing site data or opening a private
  window is enough for a casual user; a script needs nothing at all.
- Consolidation path exists inside normal features: the market (`market.js:47-56`
  accept flow) lets a chosen counterparty's offer be accepted, so cards pulled on
  throwaway tokens can be moved to a main token. The random-trade matcher can also be
  self-matched in low-traffic hours.

## Impact

The daily limit — the game's only pacing/economy control — does not exist in
practice. Combined with finding 002, it also makes the remaining world-unique LG
cards script-harvestable.

## Note

The previous build's equivalent hole (logo-tap bonus, unlimited draws) was fixed by
moving state server-side; the fix replaced it with an identity that is itself
disposable.
