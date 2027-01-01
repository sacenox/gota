# Contributing to Gota

Thanks for helping build Gota, a code-first 2D and 3D game engine in Blood.

## Prerequisites

- Blood `0.0.30` (`blood --version`) from [anomalyco/blood/releases](https://github.com/anomalyco/blood/releases/tag/v0.0.30).
- `wasm-ld` (`lld`) for linking `wasm32-unknown-unknown` builds (`apt install lld` / `pacman -S lld` / `brew install lld`).
- Node.js 22+ for `scripts/bench.sh` and JS syntax checks (`node --check`).
- Chromium or Firefox for GPU/CPU pass profiling and screenshots (`scripts/bench.sh --shots build/shots`). `scripts/shots.sh` also uses `agent-browser` and `caddy`.
- A static HTTP server (`python3 -m http.server`, `npx serve`, or `caddy`) to serve `examples/sandbox/web/`, `examples/fps_starter/web/`, and `examples/coop_lobby/web/`.

## Development Workflow

1. Fork and clone `sacenox/gota`, then create a focused branch.
2. Run the workspace test suite:

```bash
./scripts/test-all.sh
```

3. Build all three example WASM targets (`sandbox`, `fps_starter`, `coop_lobby`) and verify zero console or WebGL errors in a browser:

```bash
./scripts/build.sh
./scripts/bench.sh --browser chromium --res 1280x720 --frames 30 --shots build/bench-shots
```

4. Profile Chromium and Firefox pass timings when changing `pkg/render`, `pkg/rig`, `pkg/camera`, or `web/gpu.js`:

```bash
./scripts/bench.sh --res 1920x1080,1280x720 --out build/bench.json
```

## Adding a New `gota.*` Package

Before opening a large PR for a new package (such as `gota.nav`), check [ROADMAP.md](ROADMAP.md) and open a [New Package proposal](.github/ISSUE_TEMPLATE/new_package.yml) or [Discussion](https://github.com/sacenox/gota/discussions) to align on the API surface.

Every runtime package under `pkg/<name>/` follows five rules:

1. Declare `caps: []` in `pkg/<name>/package.blood` so the package compiles cleanly on `wasm32-unknown-unknown` and native targets.
2. Avoid frame-loop heap allocation; use value types, `@repr(C)` layouts, fixed-capacity buffers, and caller-provided output slices.
3. Depend only on Blood's standard library and existing `gota.*` packages.
4. Ship deterministic unit tests in `pkg/<name>/<name>_tests.blood` runnable via `./scripts/test-all.sh`.
5. Keep simulation, math, animation, and UI layout out of `web/*.js`; expose custom shaders via `bootGame({ shadersDir })` or `bootGame({ shaders })` ([docs/shaders.md](docs/shaders.md)).

## Working with AI Coding Agents

Gota welcomes PRs authored with or by coding agents. Point agents at [AGENTS.md](AGENTS.md) first. Review enforces four core rules:

- Write runtime logic, math, rigging, font generation, GLB processing, and audio QA in `.blood` rather than Python or external Blender scripts.
- Omit `//`, `/* */`, and `#` comments in `.blood`, `.js`, shell scripts, and config files (required shebangs `#!/bin/sh` and `#!/usr/bin/env bash` excepted). Put rationale in commit messages, PR descriptions, and `docs/`.
- Run `./scripts/test-all.sh`, inspect live WebGL2 screenshots when visuals change, and verify zero console or WebGL errors.
- Group related changes into conventional commits (`feat:`, `fix:`, `perf:`, `docs:`, `chore:`).

## Pre-Push Anti-Slop & Hygiene Checklist

Before pushing any commit or opening a PR, run this pass over your diff:

- [ ] Prose reads in plain human engineering voice: zero contrast rhetoric ("Traditional X; we flip the stack"), zero bold-lead bullet walls, zero em dashes (`U+2014`), and zero hype buzzwords (`artisanal`, `handcrafted`, `snappy`, `seamless`, `pillars`, `high-impact`, `verbatim`, `flagship`, `comprehensive`).
- [ ] Every quoted version, test count, FPS number, and `.wasm` size matches the current build.
- [ ] Public docs lead with real in-engine screenshots (never AI concept art at the top) and real-gameplay `1280x640` social previews.
- [ ] Dead helpers, redundant wrappers, and code comments (beyond required shebangs) stay out of the diff.
- [ ] `./scripts/test-all.sh`, `blood check`, `./scripts/build.sh`, `node --check web/*.js`, and `bash -n scripts/*.sh` pass locally (no GitHub Actions CI workflows).
- [ ] Docs (`README.md`, `docs/*.md`, `ROADMAP.md`) match any public API or CLI changes.

## Community

All contributors follow our [Code of Conduct](CODE_OF_CONDUCT.md). Questions and design ideas belong in [GitHub Discussions](https://github.com/sacenox/gota/discussions).
