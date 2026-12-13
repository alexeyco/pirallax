# Context and scope

## System context

- **Pi** loads pirallax as a package. pirallax registers commands and one tool
  into the session; it does not render anything and does not change how Pi's own
  tools run.
- **Rex** provides the terminals. pirallax reaches Rex only through the `rex`
  CLI, which finds the server itself. The presence of `REX_BLOCK` in Pi's
  environment is the gate: outside Rex, pirallax registers nothing.
- **Subagents** are plain interactive Pi processes. They are started without
  pirallax, so they cannot orchestrate; nesting is impossible by construction.
- **The question tool** (conventionally `ask`) is another extension's tool.
  pirallax calls it when loaded and asks in plain text otherwise.

## Scope

In scope: the orchestration flow inside one Rex session — evaluation,
confirmation, spawning, tracking, steering, stopping, usage attribution.

Out of scope: multiplexers other than Rex (the adapter is their seam), remote
Rex hosts, other sessions than the current one, anything a subagent does inside
its own session, and repository state management beyond running the project's
check command.
