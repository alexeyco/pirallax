# AGENTS.md

pirallax is a Pi coding agent package that orchestrates subagents across Rex
tabs. It evaluates a task's scope, decomposes what pays to split, runs each part
as an interactive Pi in a background Rex tab, tracks the parts through their
pinned session files, and reports back. It does not change how tools run inside
any session.

## Layout

- `extensions/orchestrator.ts` — the one Pi extension: Rex gating, the
  `px:start` and `px:stop` commands, and the `px` tool (start, wait, steer,
  stop). Its default export takes `(pi, deps)`; `deps` injects the adapter, the
  run store, the environment, and a temp root for tests.
- `lib/` — pure modules with no Pi in them: `rex.ts`, the multiplexer adapter
  and its argument builders; `session-file.ts`, incremental JSONL reading and
  message helpers; `run-store.ts`, the state of one run; `scoped-models.ts`, the
  `enabledModels` list from Pi settings; `instruction.ts`, the exact texts
  handed to the orchestrating model and to each subagent.
- `scripts/spec-check.mjs` — the specification format check.
- `__tests__/` — Vitest tests. Tests stub `ExtensionAPI` and the adapter; they
  never touch a real Rex server or a real Pi session.
- `docs/` — behavior specification (`spec/`, WHEN/THEN scenarios, each file's
  Global Constraints), the architecture document (`architecture/`, arc42),
  decision records (`adr/`), and the glossary.

## Commands

- `npm run check` — typecheck, lint, test, Markdown formatting, and the
  specification format, what CI runs. One command, one exit status.
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — oxlint, warnings fail
- `npm test` — Vitest, single run
- `npm run test:watch`
- `npm run format` — rewrite every Markdown file with Prettier
- `npm run format:check` — verify Markdown formatting without changing files
- `npm run spec:check` — verify the specification format

Run `npm run check` after every change and before handing work back; its green
run is the evidence that the change works. Tests run with a throwaway `HOME`
(`vitest.config.ts`); never write to the real `~/.pi` in a test.

## Live check

Tests stub Pi and Rex, so they cannot see how a real run behaves. After a change
to the extension, load it in a real session: open a tab with a real terminal
(`rex run -- pi --no-session`), run `pi -e extensions/orchestrator.ts` inside a
Rex pane, start a small two-subagent run with `/px:start`, and watch the panes
open, stream progress, and close. The architecture constraints list the
mechanics that must not regress.

## Conventions

- TypeScript ESM, `.ts` import extensions, `strict` plus
  `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
- The extension file's interface is its default export and the `deps` type
  alone. Helpers inside it are not exported for tests; a test asserts through
  the commands and the tool.
- Rex is reached only through the adapter in `lib/rex.ts`; never spawn `rex`
  from anywhere else.
- Command names are `px:*`; tool results always carry `details`.
