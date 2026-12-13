# Start

## Purpose

Turn one task into a confirmed decomposition and one background pane per part,
or stay in-session when splitting does not pay.

## Global Constraints

- The extension registers anything only when the environment carries
  `REX_BLOCK`, the pane id Rex assigns to Pi's own terminal.
- Command names are `px:start` and `px:stop`; the tool name is `px`.
- One run at a time; a second `/px:start` while agents run is refused.
- One to four subagents per run; every subagent gets a pane of its own, in a new
  tab of the session Pi already runs in, opened without stealing focus.
- A subagent is plain `pi` run directly (no shell), always with `--session`
  pinned to a fresh file under the system temp directory, and with `--model`
  only when the plan names one.
- The scope checklist has five criteria: parallelizability, file disjointness,
  context size, irreversible risk, cost.
- A plan is confirmed before any pane opens: through the interactive question
  tool when the session has one loaded, otherwise as a plain text question.
- The `px` tool refuses `start` unless `confirm` is true.

## Requirements

### Gate on Rex

The extension SHALL register commands and the tool only when `REX_BLOCK` is set
in the environment.

#### Outside Rex

- **WHEN** the extension loads without `REX_BLOCK` set
- **THEN** no command and no tool is registered, and nothing appears in the
  command list

#### Inside Rex

- **WHEN** the extension loads with `REX_BLOCK` set
- **THEN** `px:start`, `px:stop`, and the `px` tool are all registered

### Evaluate before splitting

The `/px:start` handler SHALL hand the orchestration instruction to the
session's own model as a user message, with the task and the scoped-model list
filled in.

#### Empty task

- **WHEN** `/px:start` is invoked without arguments
- **THEN** the handler throws a usage error naming the command

#### The instruction

- **WHEN** `/px:start refactor the importer` is invoked
- **THEN** the session model receives the task, the five checklist criteria, the
  scoped-model patterns from Pi settings, and the rule that subagents run plain
  `pi` without pirallax

#### Scoped models

- **WHEN** the `enabledModels` setting lists model patterns
- **THEN** the instruction lists them as the per-subtask choices, and an empty
  list is presented as "none configured; omit the model"

### Confirm the plan

The instruction SHALL require the model to present the decomposition and wait
for acceptance before spawning.

#### With a question tool

- **GIVEN** the session has an interactive question tool loaded
- **WHEN** the plan is presented
- **THEN** the confirmation goes through that tool

#### Without a question tool

- **GIVEN** no interactive question tool is loaded
- **WHEN** the plan is presented
- **THEN** the model asks in plain text and waits for the reply

### Spawn only after confirmation

The `px` tool SHALL refuse to start a run unless the call carries
`confirm: true`.

#### Unconfirmed start

- **WHEN** the `px` tool is called with `op: "start"` and no `confirm: true`
- **THEN** the result is an error telling the model to present the plan and get
  acceptance first, and no pane opens

#### Confirmed start

- **WHEN** the `px` tool is called with `confirm: true` and one to four subtasks
- **THEN** each subtask gets a tab named `<n>-<label>`, spawned in the
  background, with the subagent prompt, the pinned `--session` path, and
  `--model` exactly when the plan names a model

#### Too many parts

- **WHEN** the plan carries more than four subtasks
- **THEN** the result is an error naming the limit, and no pane opens

#### A run is already active

- **WHEN** the `px` tool is asked to start while agents are still running
- **THEN** the result is an error naming the active run, and no new pane opens
