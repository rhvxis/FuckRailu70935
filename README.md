# FuckRailu70935

Client source of **脱プロ民ガチャ** (https://effortless-torte-0ce99b.netlify.app/), fetched from the live site on 2026-12-02 for analysis.

## Contents

- `src/` — every JS/CSS/HTML file the site serves, as delivered:
  - `index.html`, `app.js`, `creators.js` (card catalog data), `items.js` (LG cards), `album.js` (server API client / session), `market.js`, `trade` UI, `live.js`, `share.js`, `reveal.js`, and stylesheets.

The gacha draw itself runs server-side in a Netlify Function (`/.netlify/functions/game`); the client only renders state and the advertised rate formula.

## Notable findings (verified 2026-12-02)

- Advertised top-rarity rates were silently cut: UR total 3% → 0.193%, SSR 9% → 1.856% vs the previous build.
- 218 of 302 surviving cards (72%) had their rarity changed without notice; names, text, images and links unchanged.
- LG cards are a world-stock system: one copy of each of the 11 types exists across all players. The server reported `remainingLG: 2` to a fresh session — 9 types can never be drawn again, while the catalog still lists all 380 cards as collectible.
- The 10-draws-per-day limit is enforced per client-generated random token only.
