# pirallax

Orchestrate Pi subagents across Rex tabs: scope evaluation, per-subagent models,
session-file tracking, and steering.

## Why

A big task drowns one Pi session: the context fills with dead ends, and every
step runs after the last one. pirallax splits a task when splitting pays, runs
the parts as parallel subagents in new tabs of the current Rex session, and
brings the results back into one summary.

The decision to split is explicit and evaluated first. A small or tightly
coupled task never leaves the current session: the command walks a checklist
(parallelizability, file disjointness, context size, irreversible risk, cost)
and, when subagents are not justified, says why and works in-session.

## Install

```sh
pi install npm:pirallax
```

Then `/reload`, or restart Pi. Requires Pi 1.8 or newer and the Rex CLI
connected to a running Rex server.

To run a checkout instead, for development:

```sh
pi install /path/to/pirallax
```

Pi loads the checkout as is, so `/reload` picks up every change. `pi list` shows
which one is installed; `pi remove <source>` removes it.

## What it does

- **Rex-gated** — the extension registers its commands only when Pi runs inside
  a Rex pane (`REX_BLOCK` set). Outside Rex, `/px:start` and `/px:stop` do not
  exist.
- **`/px:start <task>`** — the session's model evaluates the scope against the
  checklist, presents a decomposition plan (at most four subtasks with disjoint
  file sets), confirms it through the interactive question tool when one is
  loaded, and spawns one interactive Pi per subtask in a background tab.
- **Per-subagent models** — the orchestrator picks each subtask's model from the
  scoped-model list (`enabledModels` in Pi settings) and passes it with
  `--model`; without a fit, the subagent inherits the session default.
- **Session-file tracking** — every subagent starts with a pinned `--session`
  file. The orchestrator reads the JSONL live, streams progress, and settles a
  subagent the moment its final assistant message closes the run — on its own
  background tick, so the tab closes without waiting for a `wait` call.
- **Steering** — amendments typed into a running subagent's tab through
  `rex send`, without stopping it.
- **`/px:stop`** — after a confirmation, aborts every running subagent (ctrl+c)
  and closes its tab.
- **Cost accounting** — each settled subagent's usage is recorded with
  `appendUsage`, so the run's cost shows up in `/session`.
- **Verification** — after the run, the orchestrator runs the project's own
  check command and reports per subagent what changed.

Nesting is ruled out by construction: subagents run plain Pi without pirallax,
so a subagent has no orchestration commands.

## Docs

Details live in [docs](docs/architecture/index.md): the behavior specification
(`docs/spec/`, WHEN/THEN scenarios), the architecture document (arc42), the
decision records (`docs/adr/`), and the [glossary](docs/glossary.md).

## Development

- `npm install`
- `npm run check` — typecheck, lint, test, Markdown formatting, and the
  specification format, what CI runs.

Workflow in [CONTRIBUTING.md](CONTRIBUTING.md), changes in
[CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
