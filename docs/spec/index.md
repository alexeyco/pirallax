# Behavior specification

What pirallax does, as observable scenarios. Each file is a capability with
WHEN/THEN scenarios and the exact values that bind it; terms are in the
[glossary](../glossary.md). How it is built is in the
[architecture document](../architecture/index.md).

If a scenario and the implementation disagree, the implementation is wrong.

## Scenarios

- [Start](px-start.md) — Rex gating, scope evaluation, the plan, the
  confirmation, and spawning subagent panes.
- [Stop](px-stop.md) — the confirmation, the abort keys, and closing panes.
- [Tracking](tracking.md) — session files, progress, settling, steering, and
  usage attribution.

## Out of Scope

- Nested orchestration: a subagent never has orchestration commands.
- Concrete integrations for multiplexers other than Rex.
- The interactive question tool's own behavior; pirallax only calls it when it
  is loaded.
- Choice of project check commands; pirallax asks the orchestrating model to use
  whatever the project defines.
- Themes, footers, and any transcript rendering.
- Remote Rex hosts and sessions other than the current one.
