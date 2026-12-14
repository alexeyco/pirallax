# Tracking

## Purpose

Follow every running subagent through its pinned session file, settle finished
ones, attribute their usage, and let amendments reach a running pane.

## Global Constraints

- A subagent's session file is read incrementally from a byte offset; a trailing
  line without its newline is never parsed early.
- A subagent settles when its last assistant message carries the stop reason
  `stop`; anything else leaves it running.
- Settling a subagent closes its window, records its usage with `appendUsage`
  under the kind `subagent`, and keeps its final text.
- Tracking ticks on its own while a run is active: a subagent settles — and its
  window closes — as soon as its session file shows the final message, whether
  or not a `wait` call is in flight. Wait and the background tick share one read
  of a session file; the tracking stops once nothing runs.
- An errored subagent's window closes too, with the failure text kept.
- One `wait` call tracks for up to ten minutes and then returns with the running
  count; the model calls `wait` again.
- Steering types the amendment text into the pane and presses enter; only
  running subagents can be steered.
- An unreadable session file marks that subagent as errored, with the failure
  text kept; other subagents continue.

## Requirements

### Track through the session file

The `wait` operation SHALL advance each running subagent's session-file read and
report one line per subagent.

#### Progress

- **GIVEN** a running subagent whose session file has an assistant message
  without a final stop reason
- **WHEN** `wait` runs
- **THEN** the report line names the subagent, `running`, and the tail of its
  latest text

#### Settled

- **GIVEN** a running subagent whose session file ends with an assistant message
  that carries the stop reason `stop`
- **WHEN** `wait` runs
- **THEN** the subagent settles as done, its final text is kept, its window
  closes, and the report line names it done with the text's tail

#### Settle when nothing runs

- **WHEN** `wait` runs after every subagent has settled
- **THEN** the result repeats the settled states and does not keep waiting

### Report a capped wait

A single `wait` call SHALL stop tracking at its cap even while agents run.

#### Cap reached

- **GIVEN** a running subagent and a wait cap of zero
- **WHEN** `wait` runs
- **THEN** the result says how many are still running and to call `wait` again

### Settle without waiting

A run SHALL track itself while it is active, without waiting for a `wait` call.

#### Background settle

- **GIVEN** an active run whose subagent's session file ends with the final
  assistant message
- **WHEN** the background tick runs, with no `wait` call in flight
- **THEN** the subagent settles as done and its window closes

#### Watcher stops with the run

- **WHEN** the last running subagent settles
- **THEN** the background tracking stops until a new run starts

### Attribute usage

Settling a subagent SHALL record its usage in the orchestrating session.

#### Usage recorded

- **GIVEN** a subagent settles with a final message that carries provider,
  model, and usage
- **WHEN** it settles
- **THEN** an usage entry is appended with the kind `subagent`, that provider
  and model, that usage, and the pane label as the note

#### No usage on the message

- **GIVEN** a subagent settles with a final message that carries no usage
- **WHEN** it settles
- **THEN** no usage entry is appended, and the subagent still settles as done

### Steer a running subagent

The `steer` operation SHALL type its text into the pane and press enter.

#### Steering

- **GIVEN** a running subagent
- **WHEN** `steer` names it with amendment text
- **THEN** the text is typed into the pane and enter is pressed

#### Steering a settled agent

- **WHEN** `steer` names a subagent that is done or stopped
- **THEN** the result is a message naming the subagent and its state, and no
  keys reach any pane

### Survive a broken agent

A subagent whose session file cannot be read SHALL end as errored without
touching the others.

#### Unreadable file

- **GIVEN** a running subagent whose session file does not exist
- **WHEN** `wait` runs
- **THEN** that subagent settles as errored with the failure text, and every
  other running subagent is still advanced

#### Errored pane

- **GIVEN** a subagent that settled as errored
- **WHEN** it settles
- **THEN** its window closes, and the failure text stays in the report
