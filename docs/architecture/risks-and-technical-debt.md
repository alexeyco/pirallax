# Risks and technical debt

- **Steering is keystrokes, not a protocol.** Typing into a TUI is exact only
  while the pane is idle; an amendment typed mid-stream interleaves with output.
  Debt: a machine channel (the subagent grows a listener) would make steering
  structured. Accepted for v1: steering is an amendment, not a control channel.
- **Session files are append-only JSONL with a tree.** Branching entries exist
  in the format; the tracker reads file order. A subagent that rewinds its own
  transcript (steered backwards) could hide a final message. Debt: read the tree
  properly if that ever bites.
- **The run lives in the session's memory.** If the orchestrating Pi session
  dies, the store is gone while panes keep running; recovery is manual (the
  panes are visible tabs). Debt: persist the store when runs get long.
- **`enabledModels` is read at command time from two paths.** Settings read
  through Pi's own API would track non-default agent dirs; the file read covers
  the common cases only.
- **`rex window close` syntax is verified against one CLI version.** The adapter
  is the single place to adjust.
