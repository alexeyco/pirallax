# 0001 — Ship the TypeScript sources with no build step

- Status: accepted
- Date: 2026-12-14

## Context

Pi loads packages as TypeScript entry points and runs them directly. A build
step would add a dist directory, source maps, and a publish pipeline to
maintain, for a package whose entire surface is already TypeScript.

## Decision

pirallax publishes and installs its TypeScript sources as is. `package.json`
points Pi at `extensions/*.ts`; imports use `.ts` extensions; typecheck is
`tsc --noEmit`.

## Consequences

No build pipeline to run or trust; what a contributor reads is exactly what Pi
executes. The sources must typecheck under the exact strictness Pi's own types
assume, enforced by `npm run check`.
