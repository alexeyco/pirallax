# Deployment view

- pirallax ships as an npm package installed with `pi install npm:pirallax`; Pi
  loads it at session start. No build step: the published files are the
  TypeScript sources.
- The `rex` CLI must be on `PATH` of the machine Pi runs on, with a reachable
  Rex server. pirallax does not install or start Rex.
- Subagent session files live under the system temp directory
  (`pirallax/<run-id>/`), one per subagent; they are throwaway and the OS
  reclaims the directory.
- Runtime requirements: Node 20 or newer; Pi 1.8 or newer; Rex 1.0 or newer.
