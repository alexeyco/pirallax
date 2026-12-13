# Solution strategy

The decisions that shape everything else; each has a record in `docs/adr/`.

1. **The model orchestrates; the package executes.** Evaluation and
   decomposition are language-model judgment, delivered as one instruction
   message plus tool descriptions. pirallax owns only mechanics that must be
   exact: gating, pane lifecycle, session-file reads, keys.
2. **Interactive subagents, machine-tracked.** Subagents run as real TUI
   sessions in visible tabs, so the user can watch or intervene directly. The
   machine side tracks them through pinned session files instead of parsing the
   screen.
3. **One adapter seam.** Rex's five operations live in `lib/rex.ts`; nothing
   else spells the CLI. A second multiplexer implements the same interface.
4. **Soft discovery over hard dependency.** The question tool is looked up by
   name at call time; absence degrades to a text question, never to a failure.
5. **Facts over interpretation in tracking.** A subagent is settled when its
   session file's last assistant message says `stop`; usage is attributed
   verbatim from that message. No inference, no heuristics.
