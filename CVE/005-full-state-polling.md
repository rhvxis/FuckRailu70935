# 005 — Full-state polling: entire market listing resent every few seconds

**Severity:** Low
**Status:** Confirmed live, 2026-12-02

## Summary

The client polls `album.load` on fixed timers (`app.js:110-117`): every 2 s while a
trade is pending, 8 s on the market screen, 20 s on the gacha screen — per open tab.
Every `load` response is the **full state, including the complete market listing**
(verified against live responses). `live.js:36` separately polls the acquisition
feed every 2 s, broadcasting other players' rare pulls to all visitors.

## Impact

Bandwidth and function invocations scale with tabs × full-state size rather than
with changes; the whole market's contents are continuously redistributed to every
client whether they open the market or not. Mostly a cost/robustness flaw, listed
because the response shape also means any future sensitive field added to state
would be broadcast by default.
