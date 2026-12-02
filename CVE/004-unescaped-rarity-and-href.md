# 004 — Unescaped rarity and unvalidated href schemes (data-dependent XSS surface)

**Severity:** Medium (latent — current data is clean)
**Status:** Code audit, 2026-12-02

## Summary

Player-facing strings are generally passed through `esc()` (`app.js:35-43`) before
reaching `innerHTML`, and all 380 current data entries were checked: no malicious
URLs, nothing non-https. The defense, however, relies on the data staying benign
rather than on sanitization:

- `badge()` and the per-rarity class names interpolate `c.rarity` into HTML
  **without escaping** (`app.js:145` and elsewhere; same pattern in `live.js`).
  Rarity is currently one of a fixed set, but nothing validates that.
- `destinationRow` (`app.js:352-361`) builds `href` from card data without checking
  the scheme. A `javascript:` URL in the hand-edited 162 KB `creators.js` data file
  would pass `esc()` unchanged and execute on click.

## Impact

One bad entry in a hand-maintained data file — a typo, a malicious submission, a
compromised edit — becomes stored XSS for every visitor. The surface exists today;
only the data's good behavior prevents it.
