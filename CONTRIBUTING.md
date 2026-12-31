# Contributing to Gota

Thank you for helping build a code-first, agent-native 3D game engine in Blood.

## Prerequisites

- **Blood `0.0.28`** (`blood --version`) — download release binaries from [anomalyco/blood/releases](https://github.com/anomalyco/blood/releases/tag/v0.0.28).
- **`wasm-ld` (`lld`)** — required to link `wasm32-unknown-unknown` builds (`apt install lld` / `pacman -S lld` / `brew install lld`).
- **Node.js 20+** — required for `scripts/bench.sh` and JS syntax checks (`node --check`).
- **Chromium or Firefox** — required for GPU/CPU pass profiling and screenshots (`scripts/bench.sh --shots build/shots`). `scripts/shots.sh` also uses `agent-browser` and `caddy`.
- **Static HTTP server** — `python3 -m http.server`, `npx serve`, or `caddy` to serve `examples/sandbox/web/` locally.

## Development Workflow

1. Fork and clone `sacenox/gota`, then create a focused branch.
2. Run the full workspace test suite:

```bash
./scripts/test-all.sh
```

3. Build the sandbox WASM target and verify zero regressions in a live browser:

```bash
blood build gota_sandbox --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o examples/sandbox/web/sandbox.wasm
./scripts/bench.sh --browser chromium --res 1280x720 --frames 30 --shots build/bench-shots
```

4. Benchmark GPU/CPU pass timings across Chromium and Firefox when touching `pkg/render`, `pkg/rig`, `pkg/camera`, or `web/gpu.js`:

```bash
./scripts/bench.sh --browser chromium --res 1280x720 --frames 30
./scripts/bench.sh --res 1920x1080,1280x720 --out build/bench.json
```

## Adding a New `gota.*` Package

Before opening a large PR for a new package (such as `gota.nav` or `gota.net`), check [ROADMAP.md](ROADMAP.md) and open a [New Package proposal](.github/ISSUE_TEMPLATE/new_package.yml) or [Discussion](https://github.com/sacenox/gota/discussions) to align on the API surface.

Every runtime package under `pkg/<name>/` must follow these constraints:

1. **Declare `caps: []`** in `pkg/<name>/package.blood` so the package stays pure, deterministic, and portable across `wasm32-unknown-unknown` and native targets.
2. **Avoid frame-loop heap churn** — prefer value types, `@repr(C)` layouts, fixed-capacity buffers, and caller-provided output slices.
3. **Keep dependencies minimal** — depend only on Blood's standard library and existing `gota.*` packages.
4. **Ship deterministic unit tests** in `pkg/<name>/<name>_tests.blood` runnable via `./scripts/test-all.sh`.
5. **Preserve the thin JS boundary** — never move simulation, math, animation, or UI layout logic into `web/*.js`. Expose custom shader needs through `bootGame({ shaders })` ([docs/shaders.md](docs/shaders.md)).

## Working with AI Coding Agents

Gota welcomes PRs authored with or by AI coding agents. Point your agent at [AGENTS.md](AGENTS.md) before starting work. Key rules enforced in review and CI:

- **Blood for everything:** Implement runtime logic, math, rigging, font generation, GLB processing, and audio QA in `.blood`. Avoid Python or external Blender scripts.
- **Zero comments in code and config:** Omit `//`, `/* */`, and `#` comments in `.blood`, `.js`, shell scripts, and config files (required shebangs `#!/bin/sh` and `#!/usr/bin/env bash` excepted). Express rationale in commit messages, PR descriptions, and `docs/`.
- **Real verification:** Run `./scripts/test-all.sh`, inspect live WebGL2 screenshots when visuals change, and verify zero console/WebGL errors.
- **Conventional commits:** Group related changes into clean, logical commits (`feat:`, `fix:`, `perf:`, `docs:`, `chore:`).

## Pull Request Checklist

- [ ] `./scripts/test-all.sh` passes with zero failures.
- [ ] `examples/sandbox` builds cleanly for `wasm32-unknown-unknown`.
- [ ] `node --check web/*.js` and `bash -n scripts/*.sh` pass.
- [ ] Zero comments added in `.blood`, `.js`, `.sh`, or `.yml` files (beyond required shebangs).
- [ ] Visual or renderer changes include live screenshot inspection and/or `scripts/bench.sh` numbers.
- [ ] Docs (`README.md`, `docs/shaders.md`, `ROADMAP.md`) reflect any public API or CLI changes.

## Community

All contributors follow our [Code of Conduct](CODE_OF_CONDUCT.md). Questions and design ideas belong in [GitHub Discussions](https://github.com/sacenox/gota/discussions).
