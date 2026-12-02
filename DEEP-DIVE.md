# Deep dive, round 2 — 脱プロ民ガチャ

Follow-up to the 2026-12-02 audit (`audit-2026-12-02.md`). Round 1's headline was
the silent rate cut. Round 2 found something worse, mapped the rest of the API,
and put numbers on the rarity reshuffle and the catalog's data quality. All
data-quality figures below were re-verified by script against `src/creators.js`
+ `src/items.js` (380 cards) on 2026-12-02.

## 1. The headline: the save forgery never died — it moved (CVE/008)

Round 1 credited the current build with fixing the old build's localStorage
tampering: state moved server-side, with revision control. That credit is
withdrawn.

On a token's **first** `load`, the client may attach a `legacy` object — the old
build's local save — and the server adopts its `counts` as the player's real
holdings. The only server-side check is that each card ID exists and is not LG.
Quantities are sanitized and adoption is capped at 30 cards total per token
(round-3 correction, see CVE/008); `total` is silently recomputed from the
adopted counts; no proof is required that the legacy save ever existed. And
because identity is a free, client-generated token (CVE/001), "once per token"
means "as often as you like".

Confirmed live with throwaway tokens and zero draws: up to 30 chosen cards per
token — **including all 5 URs** — adopted and persisted server-side; a full
collection is ~13 tokens plus market consolidation away. Re-verified still
unpatched on 2026-12-02 23:42 JST, after the operator's public acknowledgment.
The collection economy the server migration was built to
protect does not exist. Full write-up: [CVE/008](CVE/008-legacy-migration-forgery.md).

## 2. The API is three endpoints, not one

Round 1 only knew `POST /.netlify/functions/game`. Round 2 mapped the full
surface (details in [API.md](API.md)):

- `game` — everything stateful, in one endpoint with an `action` field:
  `load`, `draw`, the random-trade trio (`offer` / `cancel` / `pulse`, plus
  fire-and-forget `leave`), and six market actions (`list`, `bid`, `accept`,
  `reject`, `withdraw`, `unlist`). Every response is the full state.
- `live` — an **unauthenticated** GET feed of every player's acquisitions,
  polled every 2 s by every open gacha tab.
- `card?id=` — the per-card link target used in X share posts.

Measured along the way: a fresh `load` ships the **entire market (38 listings,
UUIDs and bid arrays included)** to anyone with a token; the daily quota resets
at **00:00 JST** with `daily.day` tracked as an epoch-day integer (20789
observed); and a **global version counter** (14202 observed) ticks across all
players and doubles as the live feed's cursor.

## 3. The rarity reshuffle: downgrades dominate

218 of the 302 surviving cards changed rarity between builds; names, texts,
images and links changed on **zero** of them. The full per-card data is in
[`data/rarity-changes.csv`](data/rarity-changes.csv); the model is in
[`data/rates.json`](data/rates.json). The flow, from the transition matrix:

- **Out of the old UR tier (22 cards), 21 were downgraded**: 8 straight to N,
  7 to R, 6 to SR. The new UR tier has 5 cards total.
- SSR bled downward too: 17 to N, 13 to R, 12 to SR (of 45 old SSRs).
- The single largest flow in the whole matrix is **R → N, 30 cards**; SR → N
  adds another 21.
- Upgrades into UR exist but are token: **N → UR exactly once** (キノシタ,
  `nicovideo.jp/user/52186396`), R → UR twice, SR → UR once.

Combined with the rate cut (UR total 3% → 0.193%), a player who pulled a UR in
the old build was hit twice: the card itself was reclassified, and the tier it
left shrank to a fifteenth of its former rate. No changelog exists anywhere in
the game.

## 4. Catalog data quality

The catalog is the product in a collection game. Its condition:

- **Copy-pasted descriptions.** Only 3 description texts are reused across
  cards, but they cover 45 cards — **42 duplicate copies** beyond the first use
  of each text. The most repeated is 「「徒党チーム」のメンバー紹介に登場。」
  on 18 cards; the bare fallback **「脱プロプレイヤー」** ("a datsupro player",
  and nothing else) is the entire description of 15 cards. The **average
  description across all 380 cards is 27 characters**.
- **Missing provenance.** `creators.js` opens with the comment *"Each source
  documents the activity described on its card"* — yet **10 cards have no
  `source` at all**, and **43 of the 369 creator cards have an empty `links`
  object** (the 11 LG items ship empty links too, by design). A tenth of the
  catalog can't tell you who the person is or where to find them.
- **Generic artwork.** **45 cards have `originalImage: false`** — placeholder /
  reused icon art instead of the person's own image.
- **The `alias` field.** Exactly **one** card in 380 has an `alias` field:
  `player/reibito` (れいびと, alias 「れれ」). No shipped code reads `alias`
  (round 1, §6-1). Fittingly, the card itself is a lowest-quality entry: its
  description is the bare fallback 「脱プロプレイヤー」, it has no links, and it
  has no source. A schema experiment, abandoned on the one card nobody filled in.
- **What is clean:** zero duplicate IDs, zero duplicate names, and every one of
  the 380 card images is a `.webp` under `assets/people/` or `assets/items/`.

## Round 4 (2026-12-02 night): the rest of the API is, annoyingly, well built

Probed hard for a second major hole after the operator's acknowledgment. All
negative, all measured live with throwaway tokens:

- **Ownership / IDOR.** Offering, listing, or bidding a card you do not own →
  `409`. Unlisting, rejecting, accepting, or withdrawing *another player's*
  market entries → `409`. Bidding on your own listing → `409`. A second bid
  escrowing the same card → `409` (bids genuinely reserve the card).
- **Races.** 12 parallel draws → exactly 1 success, daily counter at 1.
  Parallel double-offer of one card → second rejected by the revision guard.
  **Cross-user race** (seller `accept` fired simultaneously with bidder
  `withdraw`, 4 rounds) → exactly one side wins every time; combined card
  totals stayed at 2 — no duplication, no loss.
- **Idempotency.** Replaying an exact `requestId` returns the cached response
  without re-executing; reusing the same UUID under the next revision executes
  normally. Draw without a `requestId` → `400`.
- **Input surface.** Unknown action names (admin/grant/reset/claim/…) → `400`.
  Extra draw fields (`cardId`, `rarity`, `seed`, `force`) are ignored. Token
  must be 64 hex chars (`401` otherwise); malformed JSON → clean `400`, no
  stack traces. No hidden functions (`admin`, `stats`, `backup`, `export`,
  `debug` all `404`); no `.env` / `.git/config` / `netlify.toml` exposure.
  The share-card function does not reflect unknown IDs into its HTML.

The pattern is consistent: wherever the *current* build's own machinery is
concerned — revision-checked state transitions, escrow, idempotency — it is
careful. The one Critical hole (CVE-008) lives in the compatibility path kept
for the *previous* build's saves. The migration door, not the new walls.

A follow-up brute-force sweep (same night) widened the net and still found
nothing: ~90 candidate function names (only `game` / `live` / `card` exist),
~110 candidate action names (no hidden actions), malformed `requestId`
formats (no colon, negative, float, empty UUID → all `400`), wrong-typed
parameters (array/object/null/number/10k-char `cardId` → all `400`),
non-POST methods → `405`, uppercase-hex tokens → `401` (strict lowercase
validation), `legacy` variants (string/array/null, `__proto__`/`constructor`
keys dropped as unknown IDs, fake `daily`/`history` **not** adopted, legacy
on a second `load` or on `draw` ignored), `live` query parameters ignored,
`card` path traversal / null-byte / oversized IDs → clean `404`, and no
static residue (no `.js.map` source maps, no `.bak`/`.old`, no
`package.json`, no `.env`, no `.git/`). The operator's source repository
does not appear to be public: GitHub code search for the game's distinctive
strings (`datsupro`, server error messages, the site subdomain) returns no
matching repository, and no GitHub user matches the operator's handle.

## Round 5 (2026-12-03): dynamic verification in a real browser

The stock client was run in headless Chromium (fresh profiles throughout)
and its wire traffic and IndexedDB state observed directly.

- **CVE-008 through the genuine UI.** Planting one old-save record in
  IndexedDB (key `player`) made the unmodified client send the legacy
  migration itself; the album then showed a UR as owned ×3 with zero draws
  made. Full transcript in [CVE/008](CVE/008-legacy-migration-forgery.md).
- **Random-trade lifecycle.** An offer that is not kept alive silently
  expires after roughly 15–20 s: the pending entry vanishes, the card's
  reservation is released, no receipt is produced. With both sides running
  the real UI (which pulses every 2 s), two offers matched almost
  immediately and swapped **atomically and rarity-blind** — an N card for a
  UR card — both clients receiving receipts under the *same* trade ID with
  mirrored gave/received fields, totals conserved.
- **Draw recovery after response loss.** The draw response was killed at
  the response stage (server already committed). The client kept the
  pending command in IndexedDB; on reload its *only* game request was the
  resend with the **identical requestId**, and the server returned the
  cached result — exactly one card, daily counter at 1, one history entry.
  No double draw. The perform/recover machinery works as designed.
- **Boot traffic.** First load contacts only the site's own functions
  (`game`, plus the `live` poll). No third-party trackers or analytics.

## Pointers

- [API.md](API.md) — endpoint/action map, code-derived vs measured.
- [CVE/](CVE/) — 001–008; 008 is the round-2 headline.
- [LG.md](LG.md) — the world-stock LG mechanic, and the rate-display nuance
  (0.1% split by *remaining* types, not by 11).
- [`data/`](data/) — `rarity-changes.csv` (all 218 transitions), `rates.json`
  (old vs new rate models).
