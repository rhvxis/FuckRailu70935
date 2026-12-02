#!/usr/bin/env node
// api.js — command-line client for the datsupro-gacha API.
// Implements the same protocol the web client (src/album.js) speaks, so every
// call below is one the game itself makes. Node >= 18, no dependencies.
//
// Endpoints (see ../API.md):
//   POST /.netlify/functions/game   Bearer-token JSON actions
//   GET  /.netlify/functions/live   unauthenticated acquisition feed
//   GET  /.netlify/functions/card   share-card endpoint used by src/share.js
//
// Identity is a random 32-byte hex token, exactly like the web client
// (album.js newSession()). It is kept in ./.datsupro-token so state survives
// between invocations; delete the file (or `node api.js token --new`) to
// start over as a brand-new player. DATSU_TOKEN env / --token also work.

import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.DATSU_BASE || "https://effortless-torte-0ce99b.netlify.app";
const TOKEN_FILE = join(dirname(fileURLToPath(import.meta.url)), ".datsupro-token");

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf("--" + name);
  return i >= 0 ? args[i + 1] : null;
};
const has = (name) => args.includes("--" + name);
const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--token");

function loadToken() {
  if (flag("token")) return flag("token");
  if (process.env.DATSU_TOKEN) return process.env.DATSU_TOKEN;
  if (existsSync(TOKEN_FILE)) return readFileSync(TOKEN_FILE, "utf8").trim();
  const token = randomBytes(32).toString("hex");
  writeFileSync(TOKEN_FILE, token + "\n", { mode: 0o600 });
  return token;
}

let revision = null; // learned from load; needed to build requestIds like the client

async function game(body) {
  const res = await fetch(BASE + "/.netlify/functions/game", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + loadToken() },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (data?.state?.revision != null) revision = data.state.revision;
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${data.error || JSON.stringify(data)}`);
  return data;
}

// State-changing actions carry an idempotency requestId of
// "<next revision>:<uuid>", mirroring album.js perform().
async function act(action, fields = {}) {
  if (revision == null) await game({ action: "load" });
  return game({ action, requestId: `${revision + 1}:${randomUUID()}`, ...fields });
}

const out = (x) => console.log(JSON.stringify(x, null, 2));
const need = (v, usage) => { if (!v) { console.error("usage: " + usage); process.exit(2); } return v; };

const [cmd, a, b] = positional;
try {
  switch (cmd) {
    case "token":
      if (has("new")) { writeFileSync(TOKEN_FILE, randomBytes(32).toString("hex") + "\n", { mode: 0o600 }); }
      console.log(loadToken());
      break;
    case "load": out(await game({ action: "load" })); break;
    case "draw": out(await act("draw")); break;
    // random trade (app.js / album.js)
    case "offer": out(await act("offer", { cardId: need(a, "api.js offer <cardId>") })); break;
    case "cancel": out(await act("cancel", { offerId: need(a, "api.js cancel <offerId>") })); break;
    case "pulse": out(await game({ action: "pulse", offerId: need(a, "api.js pulse <offerId>") })); break;
    case "leave": out(await game({ action: "leave", offerId: need(a, "api.js leave <offerId>") })); break;
    // market / competition (market.js)
    case "list": out(await act("list", { cardId: need(a, "api.js list <cardId>") })); break;
    case "bid": out(await act("bid", { listingId: need(a, "api.js bid <listingId> <cardId>"), cardId: need(b, "api.js bid <listingId> <cardId>") })); break;
    case "accept": out(await act("accept", { listingId: need(a, "api.js accept <listingId> <bidId>"), bidId: need(b, "api.js accept <listingId> <bidId>") })); break;
    case "reject": out(await act("reject", { listingId: need(a, "api.js reject <listingId> <bidId>"), bidId: need(b, "api.js reject <listingId> <bidId>") })); break;
    case "withdraw": out(await act("withdraw", { listingId: need(a, "api.js withdraw <listingId> <bidId>"), bidId: need(b, "api.js withdraw <listingId> <bidId>") })); break;
    case "unlist": out(await act("unlist", { listingId: need(a, "api.js unlist <listingId>") })); break;
    // unauthenticated endpoints
    case "live": {
      const res = await fetch(BASE + "/.netlify/functions/live");
      console.log(await res.text());
      break;
    }
    case "card": {
      const res = await fetch(BASE + "/.netlify/functions/card?id=" + encodeURIComponent(need(a, "api.js card <cardId>")));
      console.log("HTTP", res.status, res.headers.get("content-type"));
      const text = await res.text();
      console.log(text.slice(0, 2000));
      break;
    }
    // send an arbitrary game-action body (your token): api.js raw '{"action":"load"}'
    case "raw": out(await game(JSON.parse(need(a, 'api.js raw \'{"action":"load"}\'')))); break;
    default:
      console.log(`usage:
  node api.js token [--new]            show (or regenerate) your player token
  node api.js load                     full state incl. market + remainingLG
  node api.js draw                     draw once (counts toward the daily 10)
  node api.js offer <cardId>           put a card up for random trade
  node api.js cancel <offerId>         cancel your trade offer
  node api.js pulse <offerId>          poll your pending trade
  node api.js leave <offerId>          leave trade matching
  node api.js list <cardId>            list a card on the market
  node api.js bid <listingId> <cardId> propose a trade for a listing
  node api.js accept <listingId> <bidId>
  node api.js reject <listingId> <bidId>
  node api.js withdraw <listingId> <bidId>
  node api.js unlist <listingId>
  node api.js live                     unauthenticated acquisition feed
  node api.js card <cardId>            share-card endpoint probe
  node api.js raw '<json>'             arbitrary game action with your token
options: --token <hex> | DATSU_TOKEN | DATSU_BASE (default the live site)`);
  }
} catch (e) {
  console.error("error:", e.message);
  process.exit(1);
}
