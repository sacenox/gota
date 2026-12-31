# Gota Roadmap

Gota targets a complete, modular, code-first 3D game engine stack in **Blood** (`wasm32-unknown-unknown` + native) that replaces GUI-bound engines for both human developers and AI coding agents.

Every runtime package under `pkg/*` upholds three invariants:

1. **Pure &amp; deterministic (`caps: []`):** Zero ambient I/O, zero platform globals, reproducible fixed-timestep behavior testable via `blood test`.
2. **Zero frame-loop heap churn:** Flat typed buffers, fixed-capacity pools, and linear-memory command encoding across the WASM &harr; WebGL2 boundary.
3. **Thin zero-dependency browser shell:** Keep simulation, physics, animation, UI layout, and audio scheduling in Blood; execute only WebGL2/Web Audio primitives in `web/*.js`.

---

## Shipped (`v0.2.0`)

- Core runtime packages: `gota.math`, `gota.render`, `gota.font`, `gota.rig`, `gota.camera`, `gota.audio`.
- Native Blood asset pipeline tools: `gota.font_gen`, `gota.glb_tools`, `gota.sfx_qa`.
- Zero-dependency WebGL2 PBR + Web Audio shell (`web/{shell,gpu,glb,audio}.js`) with custom GLSL hook contract ([docs/shaders.md](docs/shaders.md)).
- Portable headless Chromium/Firefox GPU pass profiler (`scripts/bench.sh`) and screenshot verifier (`scripts/shots.sh`).
- Production dogfood validation in [Yendor](https://github.com/sacenox/yendor) and [Droplets](https://github.com/sacenox/droplets).

---

## v0.3 — Renderer &amp; Performance Upgrades

High-impact upgrades targeting 100+ animated 3D entities at locked 1080p 60–120 FPS on integrated GPUs.

| Initiative | Scope | Target Outcome |
| :--- | :--- | :--- |
| **RGBA32F Instanced Pose-Texture Skinning** | `pkg/render`, `pkg/rig`, `web/gpu.js` | Pack multiple skinned character skeletons into a single `RGBA32F` data texture and draw animated crowds in one instanced WebGL2 call per mesh. |
| **Split Static / Dynamic Shadow Maps** | `pkg/camera`, `pkg/render`, `web/gpu.js` | Cache static environment shadows into a dedicated depth map and update a tight dynamic shadow frustum each frame for moving actors, cutting shadow-pass GPU time on large scenes. |
| **CPU Frustum &amp; AABB Culling** | `pkg/math`, `pkg/render` | Extract six frustum planes from `CameraOutput`, test transformed GLB local bounds before encoding draw commands, and expose culled/submitted counters. |
| **Light Culling &amp; Multi-Light Grid** | `pkg/render`, `web/gpu.js` | Scale beyond the current 16-point-light uniform ceiling via tiled or clustered light lists for torch-lit dungeons and dense neon scenes. |
| **Procedural Sky &amp; Distance Fog Controls** | `pkg/render`, `web/gpu.js` | Expose declarative fog color/density and procedural sky-gradient commands through `CmdWriter` without custom shader boilerplate. |

---

## Upcoming Pure-Blood Packages (`pkg/*`, `caps: []`)

Each package below opens a clean, self-contained area for contributors to design and build.

### `gota.physics` — Deterministic 3D Collision &amp; Rigid Bodies
- Broadphase spatial hash and static BVH over triangle/box geometry.
- Primitive shapes: `Sphere`, `Capsule`, `Box`, `Plane`, plus swept casts (`raycast`, `sphere_cast`, `capsule_sweep`).
- Kinematic character controller (step-up, slope limit, slide-and-collide) suited for 3D action, platformer, and dungeon games.
- Fixed-timestep rigid-body solver with deterministic impulse resolution and sleep islands.

### `gota.vfx` — Declarative GPU Particles, Ribbons &amp; Decals
- Fixed-capacity particle pools with seeded deterministic PRNG (`xorshift32`) so visual effects replay identically across runs.
- Instanced camera-facing billboards, velocity-aligned sparks, trail ribbons, and projected floor decals encoded straight into `gota.render.CmdWriter`.
- Curve-driven color, alpha, scale, and emissive over lifetime for bloom-ready impacts and spell bursts.

### `gota.input` — Action Mapping, Buffering &amp; Replay
- Declarative action bindings mapping raw keyboard, pointer, touch, and gamepad state from `web/shell.js` into typed Blood enums.
- Input buffering windows and coyote-time timers for crisp game feel.
- Compact deterministic input-log recorder/player enabling automated regression replays and headless soak tests.

### `gota.audio3d` — Spatial 3D Audio &amp; Ambient Mixing
- World-space emitters attached to `Vec3` positions and listener poses derived from `CameraPose`.
- Distance rolloff curves, stereo/HRTF pan calculation, max-voice priority culling, and subtle Doppler/pitch variation feeding `gota.audio.SoundQueue` and Web Audio `PannerNode`.
- Looping ambient beds with smooth zone crossfades.

### `gota.nav` — Grid, Flow-Field &amp; NavMesh Pathfinding
- Zero-allocation A* on 2D/3D grids with diagonal corner rules and weighted terrain costs.
- Multi-agent flow fields for hordes and Lemmings/RTS crowd steering.
- Convex polygon NavMesh queries (`find_nearest`, `find_path`, funnel string-pulling) plus local RVO/steering avoidance.

### `gota.net` — Deterministic Lockstep &amp; State Delta Codec
- Compact bit-packed snapshot encoder/decoder with delta compression against acknowledged tick baselines.
- Rollback / lockstep frame ring buffer built on pure `caps: []` state snapshots.
- Thin WebSocket / WebRTC data-channel transport shim in `web/` matching Gota's zero-dependency shell philosophy.

---

## Tooling &amp; Examples

- **More runnable examples (`examples/`):** Physics sandbox, 200-agent instanced skinning benchmark, and spatial audio showcase.
- **Asset QA extensions (`tools/glb_tools`):** Triangle-budget linter, UV/normal sanity validator, and automated LOD generator.
- **Shader test harness:** Headless WebGL2 compile-check for custom shader hooks documented in [docs/shaders.md](docs/shaders.md).

---

## How to Contribute to the Roadmap

1. Browse open issues tagged [`roadmap`](https://github.com/sacenox/gota/labels/roadmap) or [`package`](https://github.com/sacenox/gota/labels/package).
2. Propose a new package or API using the [New Package issue template](.github/ISSUE_TEMPLATE/new_package.yml) or open a thread in [GitHub Discussions](https://github.com/sacenox/gota/discussions).
3. Follow [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) so every new package ships with `caps: []`, comprehensive `blood test` coverage, and verified browser output.
