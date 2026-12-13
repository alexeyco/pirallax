# Glossary

Terms pirallax uses, in the meaning this repository gives them.

- **Run** — one orchestration: the task, its subagents, and their state, from
  `px:start` until every subagent settled. One run is active at a time.
- **Subagent** — a plain interactive Pi process running one subtask in its own
  tab, started with a pinned session file. A subagent never has pirallax's
  commands.
- **Subtask** — the self-contained text one subagent works on. It is the only
  part of the plan the subagent sees.
- **Orchestration instruction** — the user message `/px:start` hands to the
  session's model: the task, the checklist, the scoped models, and the steps.
- **Scope checklist** — the five criteria the orchestrating model answers per
  line before deciding to split: parallelizability, file disjointness, context
  size, irreversible risk, cost.
- **Plan** — the decomposition the model presents for confirmation: at most four
  subtasks with disjoint file sets, each with a label, a subtask, and an
  optional model.
- **Question tool** — an interactive question tool loaded in the session,
  conventionally named `ask`. pirallax finds it by name at call time and falls
  back to plain text without it.
- **Scoped models** — the model patterns the user curates in Pi settings
  (`enabledModels`); the per-subtask model choices come from this list.
- **Session file** — a Pi session as JSONL on disk. Pinning it with `--session`
  makes a subagent's whole transcript readable at a known path.
- **Settled** — a subagent that finished (done), was aborted (stopped), or
  failed (errored). Only settled subagents have a final state.
- **Steering** — typing an amendment into a running subagent's pane and pressing
  enter, without stopping it.
- **Pane, window, tab** — Rex terms: a pane is one terminal, a window is the tab
  that holds it. pirallax opens one window per subagent.
- **Adapter** — the five-operation seam (`spawnPane`, `closePane`, `sendText`,
  `sendKey`, `capture`) every multiplexer integration implements. Rex is the
  first; the rest of pirallax never names the CLI.
- **`REX_BLOCK`** — the pane id Rex sets in the environment of terminals it
  opens; its presence is the whole Rex gate.
