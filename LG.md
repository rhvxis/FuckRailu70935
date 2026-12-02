# What "LG" is in 脱プロ民ガチャ

LG is the top rarity tier, added in the current build. Unlike every other tier —
which are creator/person cards defined in `src/creators.js` — the LG cards are
**item cards**, defined separately in `src/items.js`, which pushes them onto the
global `CREATORS` array at load time.

## The 11 LG cards

| ID | Name | Item type |
|---|---|---|
| item/luka | ルカ | 水鉄砲 |
| item/dino | ディーノ | 火炎放射 |
| item/nyorocchi | にょろっち | 足止めトラップ（にょろ） |
| item/asshi | アッシー | シャボン銃（シャボン） |
| item/mamemaru | 豆まる | インパルスグレネード（インパ） |
| item/gabriel | ガブリエル | 人狼棒 |
| item/nyackle | ニャックル | 近接 |
| item/kokemi | コケ美＆ピヨ助 | リモートボム |
| item/hawk | ホーク | グレネード |
| item/moguru | もぐる君 | テレポート |
| item/konta | コン太 | 変身 |

## The mechanic: one copy per type, worldwide

- Each LG type exists **exactly once across all players**. The server tracks the
  remaining stock and reports it to every client as `remainingLG` in the `load`
  response.
- Measured with a fresh session on 2026-12-02: **`remainingLG: 2`**. Nine of the
  eleven types have already been drawn by someone and will never appear in the
  gacha again. Which two types remain is not exposed to clients.
- **Update, later the same day (2026-12-02 ~21:05 JST): `remainingLG: 1`.** One
  more type was drawn within hours — ten of the eleven are now gone, and exactly
  one LG type remains drawable, ever, for everyone.
- While stock remains, LG's combined draw rate is 0.1%, split across the remaining
  types (~0.05% each at 2 remaining). The rates code zeroes it when the stock runs
  out (`src/app.js`, `showRates`: `legendaryRate = remainingLG > 0 ? 0.1 : 0`).
- The only other way to obtain an LG is the random trade: the trade dialog
  (`src/app.js:524`) states "このLGは全体で1枚だけです。成立すると相手に渡り、
  ガチャからは再び出ません。" — the copy changes hands, no new copy is created,
  and the partner is random, so a specific type cannot be hunted.
- The public wording is weaker than the reality: the rates modal only says
  "LGはそれぞれ一枚しか手に入りません" ("each LG can be obtained only once"),
  which reads as one-per-person. The world-stock nature is stated only inside the
  trade-confirmation dialog.

## Consequence

The catalog header counts all 380 cards including these 11. With 9 types already
extinct, **no new player can ever complete the catalog** (ceiling: 371 + the last
2, first-come). Nothing in the game discloses this.
