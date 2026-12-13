# 0005 — Find the question tool by name at call time

- Status: accepted
- Date: 2026-12-14

## Context

Plan confirmation works best through an interactive question tool. pirallax is
self-contained and must not depend on any particular UX package, but a hard
dependency would couple two packages that change on different clocks.

## Decision

The instruction tells the orchestrating model to use an interactive question
tool when the session has one loaded (conventionally named `ask`) and to fall
back to a plain text question otherwise. pirallax holds no dependency and no
import; discovery happens through the model's own toolset at call time.

## Consequences

No coupling in either direction: the UX package can be absent, renamed, or
replaced, and the flow degrades to text, never to failure. Naming the convention
in the instruction is the only link. When a stable Pi API for capability
discovery appears, the instruction can name that instead.
