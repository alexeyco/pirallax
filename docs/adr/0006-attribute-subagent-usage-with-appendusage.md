# 0006 — Attribute subagent usage with appendUsage

- Status: accepted
- Date: 2026-12-14

## Context

Subagent tokens land in the subagent's own session, invisible to the
orchestrating session's statistics. The scope checklist weighs cost, so the user
needs the run's cost visible without opening each session file.

## Decision

When a subagent settles, the tracker reads provider, model, and usage from the
final assistant message and appends them with `pi.appendUsage` under the kind
`subagent`, with the pane label as the note. Entries leave the orchestrating
session's context untouched.

## Consequences

The run's cost shows up in `/session` and the session stats without any extra
surface. No double counting: usage entries are outside the transcript. A settled
message without usage settles anyway; attribution is best-effort by design.
