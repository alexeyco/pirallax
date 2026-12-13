# Contributing to pirallax

Thank you for looking into pirallax. This document is the workflow; the
architecture lives in `docs/architecture/`, the behavior contract in
`docs/spec/`, and the agent-facing notes in `AGENTS.md`.

## Set up

```sh
npm install
npm run check
```

A green `npm run check` is the baseline before any change. Tests run with a
throwaway `HOME`, so they never touch your real Pi configuration.

## Make a change

1. Read the behavior specification for what you are changing. If a scenario and
   the implementation disagree, the implementation is wrong — fix the code or,
   when the behavior should change, change the spec in the same commit.
2. Make the smallest change that serves the behavior. Pure logic belongs in
   `lib/`, Pi-facing glue in `extensions/orchestrator.ts`. Rex is reached only
   through the adapter.
3. Extend or adjust tests in `__tests__/`. Tests stub Pi and Rex; a test that
   needs a real server is a live check, not a unit test.
4. Run `npm run check` and make it green.

## Verify live

Tests cannot see a real orchestration run. For changes to the extension, verify
in a real session before handing work back:

- Start Pi inside a Rex pane with `pi -e extensions/orchestrator.ts`.
- Run a small `/px:start` with two trivial subtasks.
- Watch the panes open in the background, report progress, settle, and close.
- Run `/px:stop` and confirm it stops cleanly.

Report what you saw; a change without a live check says so.

## Submit

Branch from `master`, keep the subject line in the imperative, and describe the
verification in the pull request. The PR template lists the checks; mark only
what actually ran.

## Report problems

Open an issue with the Pi version (`pi --version`), the pirallax version, the
Rex version (`rex --version`), and the smallest reproduction.
