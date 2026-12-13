# Constraints

Mechanics established against the real thing and frozen as constraints;
regressions here are bugs even when tests stay green.

- Pi parses a command name as everything after `/` up to the first space, so
  `px:start` and `px:stop` are single names; colons are already first-class
  (`/skill:name`, collision suffixes `/review:1`).
- `--session <path>` opens the session file at that path when it exists and
  creates it there when it does not; the parent directory must exist first, so
  pirallax creates the run directory before the first spawn.
- A session file is append-only JSONL; entries carry a `type` field, and an
  assistant message settles a run only with `stopReason: "stop"`.
- `appendUsage` entries leave the model context untouched but count into
  `/session` and session stats; the kind for pirallax is `subagent`.
- Tool results must carry `details`; partial updates stream through the update
  callback with the same shape.
- Rex opens a tab with `window new <label> -- COMMAND...` and reports
  `.block_ids` and `.window_id` with `--json`; it types text with `send` (no
  newline added), presses keys with `send-key` (`ctrl+c`), and closes tabs with
  `window close`.
- Rex sets `REX_BLOCK` in the environment of terminals it opens; a subagent pane
  therefore sees its own `REX_BLOCK`, which changes nothing for it — the
  subagent has no pirallax loaded.
