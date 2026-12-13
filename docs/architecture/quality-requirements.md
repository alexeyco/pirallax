# Quality requirements

- **Correctness of the mechanics** — pane lifecycle, byte offsets, and keys are
  exact; the unit suite covers every builder, the incremental reader, the store
  transitions, and the tool operations with stubbed Pi and Rex.
- **Understandability** — a contributor reads the specification, then the
  architecture strategy, then one module. The whole lib is under five files.
- **Safety** — the user confirms the plan before panes open and the stop before
  panes close; both confirmations are in the specification.
- **Operability in the worst case** — a dead pane, an unreadable session file,
  or a declined confirmation never leaves the run half-stopped: the store keeps
  a settled status per subagent, and the rest continue.
- **Testability without a server** — no test needs Rex or Pi; the live check is
  a documented manual step, not a unit suite.
