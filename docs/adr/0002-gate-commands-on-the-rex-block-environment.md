# 0002 — Gate commands on the REX_BLOCK environment

- Status: accepted
- Date: 2026-12-14

## Context

pirallax is meaningless outside Rex: without a multiplexer there is nothing to
spawn into. The command list must not offer commands that cannot work, and a
runtime check inside each handler would still advertise the commands.

## Decision

The extension checks `REX_BLOCK` once, at load, and registers nothing when it is
absent. Inside Rex, `px:start` and `px:stop` exist; outside Rex they do not
appear at all.

## Consequences

Zero runtime gating code and an honest command list everywhere. The gate is
load-time: a session started outside Rex that later moves into a Rex pane needs
`/reload`. Rex sets `REX_BLOCK` in every pane it opens, which is the whole
contract.
