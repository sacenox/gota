# Gota Roadmap

Gota builds a modular 2D and 3D game engine in Blood (`wasm32-unknown-unknown` and native). Runtime packages under `pkg/*` declare `caps: []` with zero frame-loop heap allocation, while `web/*.js` stays a thin zero-dependency WebGL2 and Web Audio shell.

## Shipped (`v0.1.0` through `v0.8.0`)

`v0.8.0` ships 12 pure `caps: []` runtime packages (`math`, `render`, `sprite`, `font`, `ui`, `rig`, `camera`, `audio`, `physics`, `vfx`, `input`, `gltf`), 4 native Linux platform and host packages (`window`, `gl`, `audio_out`, `native_host`) with runtime `dlopen` loading and zero link-time OS `.so` dependencies, three native CLI tools (`font_gen`, `glb_tools`, `sfx_qa`), a 2D and 3D WebGL2 + Web Audio browser shell, API reference docs (`docs/`), and runnable browser and native examples (`examples/sandbox/`, `examples/fps_starter/`, `examples/native_triangle/`, `examples/native_2d/`, `examples/native_3d/`). Five live WebGL2 games run on `v0.7.0`: Fibrin, Hemorush, Shudama, Yendor, and Droplets.

See [CHANGELOG.md](CHANGELOG.md) for full release notes across `v0.1.0` through `v0.8.0`.

## v0.9 - Renderer Scaling

Upcoming `v0.9` work targets 2D and 3D renderer throughput and draw-call scaling across both `web/gpu.js` and `pkg/native_host`:

| Initiative | Scope | Target Outcome |
| :--- | :--- | :--- |
| RGBA32F instanced skinning | `pkg/render`, `pkg/rig`, `web/gpu.js`, `pkg/native_host` | Pack animated skeletons into an `RGBA32F` texture to draw 100+ skinned characters in one instanced call per mesh. |
| Split static/dynamic shadows | `pkg/camera`, `pkg/render`, `web/gpu.js`, `pkg/native_host` | Cache static environment depth separately from a tight moving-actor shadow frustum to cut per-frame shadow cost. |
| CPU frustum & AABB culling | `pkg/math`, `pkg/render` | Extract six frustum planes from `CameraOutput`, cull GLB local bounds before encoding draw commands, and expose counters. |
| Tiled/clustered light lists | `pkg/render`, `web/gpu.js`, `pkg/native_host` | Lift the current 16-point-light 3D uniform ceiling for torch-lit dungeons and multi-light scenes. |

## Planned `caps: []` Packages & Extensions

- `gota.physics` extensions: oriented boxes, convex hulls, and multi-body contact graphs on top of the existing 2D grid/CCD and 3D BVH/sphere/capsule solvers.
- `gota.audio` extensions: HRTF pan profiles, voice priority culling, Doppler pitch shifts, and looping ambient zones.
- `gota.nav`: zero-allocation 2D/3D grid A*, multi-agent flow fields, convex polygon NavMesh pathfinding with funnel string-pulling, and local steering avoidance.
- `gota.net`: bit-packed state delta codec, rollback/lockstep tick ring buffer, and a thin WebSocket/WebRTC transport shim in `web/`.

## Tooling & Examples

- Additional runnable examples in `examples/`: 2D starter, physics testbed, instanced skinning benchmark, and spatial audio demo.
- `tools/glb_tools` QA checks: triangle-budget linter, UV/normal validator, and LOD generator.
- Headless WebGL2 compile check for custom shader hooks in [docs/shaders.md](docs/shaders.md).

## Proposing Work

Check open issues labeled [`roadmap`](https://github.com/sacenox/gota/labels/roadmap) or [`package`](https://github.com/sacenox/gota/labels/package), open a [New Package proposal](.github/ISSUE_TEMPLATE/new_package.yml), or start a thread in [GitHub Discussions](https://github.com/sacenox/gota/discussions). Follow [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) so new packages ship with `caps: []`, unit tests, and verified browser output.
