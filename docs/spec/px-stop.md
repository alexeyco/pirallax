# Stop

## Purpose

End a run on request: abort every running subagent and close every pane, with a
confirmation in front.

## Global Constraints

- `/px:stop` asks for confirmation before stopping; declining leaves the run
  untouched.
- Stopping sends `ctrl+c` to each running pane, then closes the pane's window.
- A pane that already died is skipped without turning into an error.
- Stopped subagents keep their session files; their partial state stays on disk
  for later reading.
- The `px` tool's `stop` operation stops without a second confirmation; the
  model has already been asked by the command.

## Requirements

### Confirm before stopping

The `/px:stop` handler SHALL ask for confirmation and stop only on acceptance.

#### Accepted

- **GIVEN** a run with two running subagents
- **WHEN** `/px:stop` is invoked and confirmed
- **THEN** each running pane receives `ctrl+c`, each window is closed, and a
  summary names how many subagents stopped

#### Declined

- **GIVEN** a run with two running subagents
- **WHEN** `/px:stop` is invoked but the confirmation is declined
- **THEN** no pane receives keys, no window closes, and the run continues

### Nothing to stop

The handler SHALL report when no run is active instead of failing.

#### Idle

- **WHEN** `/px:stop` is invoked with no running subagents
- **THEN** a notice says there is no active pirallax run

### Stop through the tool

The `px` tool SHALL abort and close every running subagent when called with
`op: "stop"`.

#### Tool stop

- **WHEN** the `px` tool is called with `op: "stop"` and two agents are running
- **THEN** both panes receive `ctrl+c`, both windows close, and the result names
  how many subagents stopped

#### Dead pane

- **WHEN** a pane's process has already exited before the stop
- **THEN** the key press and the close are attempted and their failures are
  swallowed; the subagent still ends as stopped
