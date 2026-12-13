# Crosscutting concepts

- **Injection for tests** — the extension's default export takes `(pi, deps)`.
  Tests replace the adapter, the store, the environment, and the temp root;
  production takes the defaults. Nothing reads globals except `process.env` and
  `process.cwd()` at the gate and spawn points.
- **Pure builders beside every shell-out** — each `rex` invocation has a pure
  argument builder in `lib/rex.ts`; tests assert on the arguments, and the
  adapter only executes them.
- **Cursor discipline** — every session-file read goes through
  `openCursor`/`readCursor`; offsets and the incomplete trailing line live in
  the store, so a partial JSONL line is never parsed early.
- **Errors as results** — tool operations return error results instead of
  throwing, so the orchestrating model reads the failure and reacts; command
  handlers throw, and Pi surfaces that to the user.
- **Result details always present** — every tool result carries `details` (null
  when empty), matching Pi's result contract.
- **House spec format** — `docs/spec/` follows the WHEN/THEN format the
  `spec:check` script enforces; normative text uses SHALL/MUST only.
