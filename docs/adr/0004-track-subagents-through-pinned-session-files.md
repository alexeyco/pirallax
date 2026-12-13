# 0004 — Track subagents through pinned session files

- Status: accepted
- Date: 2026-12-14

## Context

Subagents run as interactive TUI sessions: best for the user watching a tab,
hard for a machine that wants progress and the final report. Reading the pane
screen means parsing rendered text; guessing from outside means polling
processes.

## Decision

Every subagent starts with `--session` pinned to a fresh file under the system
temp directory. The tracker reads that JSONL incrementally from a byte offset,
treats the last assistant message with `stopReason: "stop"` as the settle
signal, and takes the final report from that message's text.

## Consequences

Tracking is exact, incremental, and independent of the TUI: output width,
colors, and scrolling are irrelevant. The user keeps the interactive session
with steering through real keys. The cost is one file per subagent in the temp
directory, and a read model that follows file order rather than the session's
entry tree — acceptable while subagents do not rewind their own transcripts.
