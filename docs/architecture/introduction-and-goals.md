# Introduction and goals

## What pirallax is

A Pi coding agent package that orchestrates subagents across Rex tabs. One
session keeps its context small by sending whole subtasks to parallel Pi
processes, each in its own background tab, and reading them back through their
pinned session files.

## Quality goals

- **Comprehension over cleverness** — the orchestrating model does the judgment
  (evaluation, decomposition, confirmation); the package does the mechanics.
  Every mechanic is a small, testable module.
- **Observable by construction** — subagents are interactive Pi sessions in
  visible tabs; the user can open any pane and watch, at any moment.
- **Reversible defaults** — nothing pirallax does touches the repository beyond
  what the subtasks themselves change; panes close, session files stay in the
  system temp directory.
- **Zero coupling where it costs nothing** — the question tool is found at call
  time; Rex lives behind one adapter; no dependency beyond Pi itself.

## Stakeholders

The user running long Pi sessions in Rex; the orchestrating model, which
consumes the instruction and the tool descriptions; contributors, who read the
specification first.
