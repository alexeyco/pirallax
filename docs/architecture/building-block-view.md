# Building block view

## Level 1: the package

- `extensions/orchestrator.ts` — the Pi extension. Registers `px:start`,
  `px:stop`, and the `px` tool; owns the run lifecycle end to end. The only
  module that imports Pi.
- `lib/` — pure modules, unit-testable without Pi or Rex:
  - `rex.ts` — the `MultiplexerAdapter` interface, the Rex implementation (one
    `execFile` per operation), and the pure argument builders.
  - `session-file.ts` — offset-based incremental JSONL reading; message helpers
    (`lastAssistantMessage`, `isFinalMessage`, `extractUsage`, `textOf`).
  - `run-store.ts` — the run and its subagents, their statuses, their read
    cursors.
  - `scoped-models.ts` — `enabledModels` from the user's and the project's Pi
    settings, deduplicated.
  - `instruction.ts` — the orchestration instruction and the subagent prompt, as
    pure string builders.

## Level 2: the extension

The extension wires five pieces together: the gate (env check), two command
handlers, one tool with four operations (`start`, `wait`, `steer`, `stop`), and
the tracking loop that advances cursors and settles agents. All state lives in
the `RunStore` the `deps` object can replace for tests.

## Whiteboard rule

Anything new that talks to a multiplexer goes behind the adapter; anything new
that reads Pi state goes through a helper in `lib/`; the extension only wires.
