# 006 — Legacy migration silently drops unknown card IDs

**Severity:** Low
**Status:** Code audit, 2026-12-02

## Summary

The old build contained a hardcoded rescue in its normal logic (old `app.js:71-74`):
holdings recorded under one specific card ID (`player/kairi`) were rewritten to a
different ID. The current migration path (`album.js`, `legacyAlbum`) has no such
rewrite, and holdings whose ID is not in the known card set are silently discarded
during migration.

## Impact

A returning player whose saved data contains the legacy ID loses that card with no
notice and no record. Silent data loss in a collection game — the collection is the
product.
