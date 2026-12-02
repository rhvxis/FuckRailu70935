# API map — 脱プロ民ガチャ (effortless-torte-0ce99b.netlify.app)

The site itself is static files. All dynamic behavior goes through **three Netlify
Functions**. Round 1 of the audit only knew about `game`; `live` and `card` were
found in round 2 (`src/live.js`, `src/share.js`).

Legend: **[code]** = derived from the shipped client source in `src/`.
**[measured]** = observed against the live API on 2026-12-02.

---

## 1. `POST /.netlify/functions/game` — the whole game

The single stateful endpoint: collection, draws, trades, and the market.

### Transport and identity [code]

- `src/album.js:5,78-105`: `POST` with `Content-Type: application/json` and
  `Authorization: Bearer <token>`; 12 s client timeout; `credentials: "omit"`.
- The token is the entire identity: 32 random bytes, hex-encoded, generated
  client-side (`newSession()`, `album.js:36-41`) and stored in IndexedDB
  (`datsupro-pack-album-v2`). No account, no registration (see CVE/001).
- Commands are serialized client-side with **at most one outstanding command**.
  Each carries a `requestId` of the form `"<revision+1>:<uuid>"`, so a retry after
  a timeout replays the exact same operation instead of double-applying it
  (`album.js:148-188`). On a "confirmed" error (HTTP 400/401/403/409/413/422) the
  pending command is dropped and state is reloaded; on timeouts/5xx the original
  request ID is kept for recovery.
- Error responses are JSON `{ "error": "<message>" }`.

### Response envelope [code]

Every successful action returns the same envelope — the client refuses anything
missing these fields (`album.js:98-100`):

```json
{
  "state":       { "counts": {}, "history": [], "total": 0,
                   "daily": { "day": 0, "used": 0 },
                   "revision": 0, "market": [], "reserved": {}, "trade": {} },
  "version":     0,          // global counter, see below
  "serverNow":   0,          // server clock, ms epoch
  "nextResetAt": 0,          // next daily reset, ms epoch
  "remainingLG": 0           // world LG stock left (see LG.md)
}
```

`state` is always the **full** state: the player's counts/history/daily quota,
the trade status (`trade.pending`, `trade.recent`), cards reserved by listings
(`reserved`), and the **entire market board** (`market`). `draw` adds three
fields of its own: `cardId`, `isNew`, and `limit` (see below).

### Actions [code]

All actions are `POST` bodies of the form `{ "action": <name>, ...fields }`.

| Action | Sent by | Fields | Role |
|---|---|---|---|
| `load` | `album.load()` — every page refresh/poll | — (first load may add `legacy`, below) | Fetch the full state. This is also the polling call: every 20 s on the gacha page, 8 s on the market page, 2 s on the trade page (`src/app.js:107-117`). |
| `draw` | `album.draw()` | — | One gacha pull. Response adds `cardId` (what you got) and `isNew`. When the daily quota is exhausted the response carries `limit` instead and the client shows 「本日分は終了しました」(`src/app.js:441-450`). |
| `offer` | `album.offer(cardId)` | `cardId` | Put one copy of a card up for **random trade**; creates `state.trade.pending`. If the tab is hidden or the page is abandoned right after, the client immediately follows up with `leave` (`src/app.js:563-566`). |
| `cancel` | `album.cancel(offerId)` | `offerId` | Cancel your pending random-trade offer. |
| `pulse` | `album.pulse(offerId)` | `offerId` | Trade-wait heartbeat: while an offer is pending on the trade page, the client polls with `pulse` instead of `load` every 2 s (`src/app.js:122`). Same full-state envelope back. |
| `leave` | `album.leave(offerId)` | `offerId` | Fire-and-forget abandonment of a pending offer: `fetch` with `keepalive: true`, response ignored (`album.js:199-205`). Sent on page hide/unload. |
| `list` | `album.market("list", …)` | `cardId` | Create a market listing offering one copy of a card (`src/market.js`). |
| `bid` | `album.market("bid", …)` | `listingId`, `cardId` | Propose your card in exchange for a listing. |
| `accept` | `album.market("accept", …)` | `listingId`, `bidId` | Listing owner accepts a bid — the swap executes. |
| `reject` | `album.market("reject", …)` | `listingId`, `bidId` | Listing owner rejects a bid. |
| `withdraw` | `album.market("withdraw", …)` | `listingId`, `bidId` | Bidder retracts their own bid. |
| `unlist` | `album.market("unlist", …)` | `listingId` | Listing owner removes the listing. |

### Measured facts [measured, 2026-12-02]

- **`load` really does return the whole market to everyone.** A fresh token's
  `load` included **38 listings**, each with a UUID `id`, the offered `cardId`,
  a `mine` flag, and a `bids` array (each bid with its own UUID and `cardId`).
  There is no separate market endpoint and no pagination (see CVE/005).
- **Daily reset is 00:00 JST.** `nextResetAt` corresponds to 15:00 UTC, and the
  client schedules its own rollover timer from `nextResetAt - serverNow`.
  The quota is 10 draws/day (round-1 measurement: the 11th draw returns `limit`).
- **`daily.day` is an epoch-day integer** (days since 1970-01-01 UTC): `20789`
  observed (= 2026-12-02). It is also the value the legacy migration echoes back
  (CVE/008).
- **`version` is a global, monotonically increasing counter**, shared across
  players: `14202` observed during the audit; the same counter shows up as
  `cursor` on the live feed (below). The client uses it to refuse stale snapshots
  from other tabs (`album.js:107-129`).
- **`remainingLG: 2`** on fresh tokens — 9 of the 11 world-unique LG cards are
  already gone (see LG.md, CVE/002).
- **First-load legacy migration:** if a token has no server state yet, the client
  attaches a `legacy` object (the old build's localStorage save, filtered by
  `legacyAlbum()` in `album.js:70-82`) to its first `load`, and the server adopts
  it as the player's real collection. The client-side filter is the only
  filtering there is — see **CVE/008** for the forgery this enables.

### The LG rate nuance

`data/rates.json` computes LG from the static catalog: 0.1% total ÷ all 11 types
= **0.0091% per card**. That is *not* what the live display shows. `showRates()`
(`src/app.js:605-620`) divides the 0.1% by the **remaining** stock instead:
`legendaryRate / remainingLG`. At `remainingLG = 2` the displayed per-card rate is
**≈0.05%** — five times the static figure — and the row is labeled
「残り 2 / 11 種」. The total stays 0.1% either way; what changes is how it is
split. (And at `remainingLG = 0` the LG rate becomes exactly 0%.)

---

## 2. `GET /.netlify/functions/live` — everyone's pulls, public

- **[code]** `src/live.js:38`: plain `GET`, **no Authorization header**,
  `credentials: "omit"`. The client polls it every 2 s (4 s after an error), but
  only while the gacha page is shown and the tab is visible.
- **[measured]** Response shape, confirmed 2026-12-02:

```json
{ "cursor": 14204, "serverNow": 1796212815830, "events": [] }
```

- **[code]** Each event is `{ seq, cardId, time }`. The client keeps a cursor and
  displays every event with `seq > cursor` as a ticker line —
  「<card name> を獲得！」 — i.e. **a public, unauthenticated feed of what every
  player just pulled**, broadcast to all visitors. The `cursor` is the same
  global counter as `version` on the game endpoint (14202 during the audit,
  14204 on a later spot check — it moves even when the ticker shows nothing,
  because it counts all game activity).

## 3. `GET /.netlify/functions/card?id=<cardId>` — share links

- **[code]** `src/share.js:17-21`: for an owned card, the client builds an X post
  intent (`https://x.com/intent/tweet`) whose `url` parameter is
  `<origin>/.netlify/functions/card?id=<cardId>` — so shared posts link to a
  per-card page served by this function (presumably rendering the card with
  social-preview metadata), not to the game itself. The card image attached to
  the post is rendered client-side on a canvas (`renderPng()` in `share.js`);
  this endpoint is only the link target.
- The endpoint's server-side behavior was not probed in this audit; its role
  above is inferred from the client code that constructs the URL.
