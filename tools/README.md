# tools/api.js

A dependency-free Node CLI that speaks the site's API exactly like the web
client does (protocol source: `../src/album.js`; endpoint reference:
`../API.md`).

```sh
node api.js token          # your player token (auto-created, stored in .datsupro-token)
node api.js load           # full state: collection, daily count, market, remainingLG
node api.js draw           # one draw
node api.js live           # the unauthenticated "who pulled what" feed
node api.js raw '{"action":"load"}'
```

State-changing actions automatically fetch state first and attach the
idempotency `requestId` (`<next revision>:<uuid>`) the real client uses.
Market and trade commands (`list`, `bid`, `accept`, `offer`, …) mirror
`market.js` / `app.js`; see `node api.js` with no arguments for the full list.

Your token is your whole identity — there are no accounts (see
`../CVE/001-disposable-token-identity.md`). Anything you do with this tool is
done as that token's player.
