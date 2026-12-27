# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.3] - 2026-12-27

### Changed

- Updated development dependencies to Pi coding agent 1.11.0, oxlint 1.99.0, and
  TypeScript 7.1.2.

## [0.1.2] - 2026-12-14

### Changed

- A run tracks itself: while it is active, a background tick settles subagents
  on its own, so a finished subagent's pane closes the moment its final message
  lands instead of waiting for the next `wait` call. An errored subagent's pane
  closes too.

## [0.1.1] - 2026-12-14

### Fixed

- Subagent panes spawn again: `--json` is passed to `rex window new` before the
  `--` separator, where it previously landed in the spawned command's arguments
  and Rex answered with plain text instead of JSON.

## [0.1.0] - 2026-12-14

### Added

- Rex-gated `/px:start` and `/px:stop` commands and the `px` tool (start, wait,
  steer, stop), registered only when Pi runs inside a Rex pane.
- Scope evaluation against the five-criteria checklist before any subagent
  spawns, with the decomposition plan confirmed through the interactive question
  tool when one is loaded, or plain text otherwise.
- Parallel subagents as interactive Pi tabs in the current Rex session, at most
  four per run, each started with a pinned `--session` file and an optional
  `--model` from the scoped-model list.
- Live tracking through the pinned session files, steering amendments into
  running panes, and per-subagent usage attribution with `appendUsage`.
