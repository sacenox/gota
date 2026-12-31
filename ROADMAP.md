# Gota Roadmap

Gota builds a modular 2D and 3D game engine in Blood (`wasm32-unknown-unknown` and native). Runtime packages under `pkg/*` declare `caps: []` with zero frame-loop heap allocation, while `web/*.js` stays a thin zero-dependency WebGL2 and Web Audio shell.

## Shipped (`v0.1.0` through `v0.8.4`)

`v0.8.4` targets Blood `0.0.29` and ships 12 pure `caps: []` runtime packages (`math`, `render`, `sprite`, `font`, `ui`, `rig`, `camera`, `audio`, `physics`, `vfx`, `input`, `gltf`), 4 native Linux platform and host packages (`window`, `gl`, `audio_out`, `native_host`) with runtime `dlopen` loading and zero link-time OS `.so` dependencies, three native CLI tools (`font_gen`, `glb_tools`, `sfx_qa`), a 2D and 3D WebGL2 + Web Audio browser shell, `sync-web.sh` and `sync-native.sh` vendor sync scripts, single-source `shaders/*.glsl` loading with headless EGL validation, IMA-ADPCM WAV audio, Wayland HiDPI scaling, API reference docs (`docs/`), and runnable browser and native examples. Five live WebGL2 games run on Gota: Fibrin, Hemorush, Shudama, Yendor, and Droplets.

See [CHANGELOG.md](CHANGELOG.md) for full release notes across `v0.1.0` through `v0.8.4`.

## v0.9 - Multiplayer (`gota.net`, Issue #12)

Upcoming `v0.9` adds invite-based 2 to 4 player co-op lobbies without leaking transport or OS capabilities into game code:

| Initiative | Scope | Target Outcome |
| :--- | :--- | :--- |
| Transport-agnostic message bus | `pkg/net` (`caps: []`) | Fixed-capacity `NetInbox` and `NetOutbox` binary queues shared across WASM and native simulations |
| Compact wire codecs | `pkg/net` (`caps: []`) | Zero-alloc bit/byte packing, quantized transform codecs, and snapshot/delta framing |
| Deterministic loopback harness | `pkg/net` (`caps: []`) | `LoopbackNet` simulator with configurable latency, jitter, and packet loss for `blood test` |
| Lobby UX and transport shims | `pkg/ui`, `web/`, `pkg/native_host` | Room-code UI, clipboard/deep-link invite handoff, browser WebRTC/WebSocket shim, and native LAN/relay transport (Steam Lobbies and Sockets ready) |

## v0.9 / v0.10 - Native Windows Desktop & Advanced Lighting

Next desktop and rendering milestones expand native distribution to Windows and lift current GPU ceilings across both `web/gpu.js` and `pkg/native_host`:

| Initiative | Scope | Target Outcome |
| :--- | :--- | :--- |
| Native Windows Desktop | `pkg/window`, `pkg/gl`, `pkg/audio_out` | `@target(os: "windows")` Win32, WGL/ANGLE, and WASAPI backends so all five games ship as native Windows `.exe` builds (Steam ready) |
| Advanced Lighting | `pkg/render`, `web/gpu.js`, `pkg/native_host` | Split/cascaded directional shadows, spot lights, contact/ambient occlusion, IBL/probe bounce, and lifted point-light ceilings |
| Instanced skinning and morphs | `pkg/render`, `pkg/rig`, `web/gpu.js`, `pkg/native_host` | Pack animated skeletons and morph weights into `RGBA32F` textures to draw 100+ skinned characters in one instanced call per mesh |
| CPU frustum and AABB culling | `pkg/math`, `pkg/render` | Extract six frustum planes from `CameraOutput`, cull GLB local bounds before encoding draw commands, and expose counters |

## Planned `caps: []` Packages & Extensions

- `gota.physics` extensions: oriented boxes, convex hulls, and multi-body contact graphs on top of existing 2D grid/CCD and 3D BVH/sphere/capsule solvers.
- `gota.audio` extensions: HRTF pan profiles, voice priority culling, Doppler pitch shifts, and looping ambient zones.
- `gota.nav`: zero-allocation 2D/3D grid A*, multi-agent flow fields, convex polygon NavMesh pathfinding with funnel string-pulling, and local steering avoidance.
- `gota.vfx` slice pools and `InputState.max_frame_delta` spike capping.

## Tooling & Examples

- Additional runnable examples in `examples/`: 2D starter, physics testbed, instanced skinning benchmark, and spatial audio demo.
- `tools/glb_tools` QA checks: triangle-budget linter, UV/normal validator, and LOD generator.

## Proposing Work

Check open issues labeled [`roadmap`](https://github.com/sacenox/gota/labels/roadmap) or [`package`](https://github.com/sacenox/gota/labels/package), open a [New Package proposal](.github/ISSUE_TEMPLATE/new_package.yml), or start a thread in [GitHub Discussions](https://github.com/sacenox/gota/discussions). Follow [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) so new packages ship with `caps: []`, unit tests, and verified browser output.
