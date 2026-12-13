# 0003 — Keep the multiplexer behind one adapter

- Status: accepted
- Date: 2026-12-14

## Context

pirallax shells out to `rex` for five operations: open a pane, close it, type
text, press a key, read the screen. Other agent multiplexers are plausible
future targets, but none is in hand.

## Decision

The adapter interface (`MultiplexerAdapter`) lives in `lib/rex.ts` together with
the Rex implementation and its pure argument builders. Nothing else in the
package spells a multiplexer command or name.

## Consequences

The seam exists from day one, so a second multiplexer is an implementation, not
a refactor. Until one exists, the interface carries exactly Rex's operations —
no speculative generality. Every `rex` call in the package sits in one file, so
CLI changes are one-file fixes.
