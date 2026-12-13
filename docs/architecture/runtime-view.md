# Runtime view

## The orchestration run

1. **Gate** — at load, `REX_BLOCK` decides whether anything registers.
2. **Start** — `/px:start <task>` sends the orchestration instruction to the
   session's model. The model evaluates the checklist; if splitting does not
   pay, it explains and works in-session, and the flow ends here.
3. **Plan and confirm** — the model presents at most four subtasks and asks
   through the question tool, or in plain text, and waits.
4. **Spawn** — accepted, the model calls `px` with `op: "start"`. Each subtask
   becomes
   `rex window new <n>-<label> --shell=none --focus=false -- pi --session <file> [--model <pattern>] <subagent prompt>`.
5. **Track** — the model calls `op: "wait"`. The extension advances every
   subagent's byte offset in its session file, streams one status line per
   subagent, settles finished ones (usage attributed, window closed), and
   returns after ten minutes with the running count if work remains.
6. **Steer (optional)** — amendments go through `op: "steer"`: text typed into
   the pane, enter pressed.
7. **Finish** — with every subagent settled, the model collects final reports,
   runs the project's check command, and summarizes.
8. **Stop (optional)** — `/px:stop` (or `op: "stop"`) aborts the run after
   confirmation: `ctrl+c` per pane, window closed, status stopped.

## Failure paths

- A pane that dies before settling: the next `wait` finds no session file and
  marks the subagent errored.
- A subagent aborted by the user in its own tab: its last message carries
  `aborted`, so it never settles as done; it stays running until stopped or the
  session file shows a closed state.
- Rex unreachable at start: the spawn call fails and the model reports it; no
  partial run is kept, since spawns happen before the store records them.
