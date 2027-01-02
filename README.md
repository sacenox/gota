<p align="center"><img src="assets/gota.svg" alt="Gota" width="72" height="72"></p>
<h1 align="center">gota</h1>
<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/sacenox/gota?style=flat-square&color=c9121e" alt="MIT License"></a>
  <a href="https://github.com/sacenox/gota/releases"><img src="https://img.shields.io/github/v/release/sacenox/gota?style=flat-square&color=c9121e" alt="Release"></a>
</p>

Gota provides 2D and 3D game engine packages written in [Blood](https://github.com/anomalyco/blood) (`0.0.30`) that run on WebAssembly (`wasm32-unknown-unknown`) with a zero-dependency WebGL2 + Web Audio + WebRTC/WebSocket browser shell (`web/`) and natively on Linux (Wayland, X11, and Headless via runtime-loaded EGL 1.5, GLES 3.0, PipeWire/PulseAudio/ALSA) and Windows 11 (`x86_64-pc-windows-msvc` via runtime-loaded Win32, WGL OpenGL 3.3 Core, WASAPI, and Winsock2 TCP/UDP networking). All 15 core runtime packages under `pkg/` declare `caps: []` and run under `blood test` without a GPU.

## Status & Limitations

- Pre-alpha (`v0.13.0`) targeting Blood `0.0.30`; APIs still shift between minor releases.
- Ships a browser WebGL2 shell (`web/`) and native Linux and Windows 11 hosts (`pkg/native_host` + `pkg/{window,gl,audio_out}`) with zero third-party link-time dependencies; macOS remains unplanned for now.
- Ships no visual scene editor by design; games define scenes, UI layout, and asset manifests in Blood code.
- Current renderer ceilings: 32 dynamic 3D point lights, 8 spot lights (4 shadowed with 512px atlas tiles and volumetric cones), 128 projected world decals, 32 2D point lights, 32-bone GPU skinning per pose (single or instanced crowd draws), 32 persistent GPU instance slots with wind/LOD, 4-layer triplanar terrain splatting, depth-buffer SSR, camera-velocity motion blur, contact shadows, and up to two 2048px directional shadow cascades.

## Games Built with Gota

All five games below ship across Web (WebGL2), Linux, and Windows 11 desktop.

<table>
  <tr><td width="50%"><a href="https://fibrin.xonecas.io"><img src="assets/showcase-fibrin.png" alt="Fibrin 2D gameplay" width="100%"></a><br><a href="https://github.com/sacenox/fibrin"><strong>Fibrin</strong></a> (<a href="https://fibrin.xonecas.io">play</a>): 2D cartoon twin-stick bullet-hell roguelite.</td><td width="50%"><a href="https://hemorush.xonecas.io"><img src="assets/showcase-hemorush.png" alt="Hemorush 3D FPS gameplay" width="100%"></a><br><a href="https://github.com/sacenox/hemorush"><strong>Hemorush</strong></a> (<a href="https://hemorush.xonecas.io">play</a>): 3D QuakeWorld-style midair aerial FPS with 4-player co-op.</td></tr>
  <tr><td width="50%"><a href="https://shudama.xonecas.io"><img src="assets/showcase-shudama.png" alt="Shudama 3D marble gameplay" width="100%"></a><br><a href="https://github.com/sacenox/shudama"><strong>Shudama (朱玉)</strong></a> (<a href="https://shudama.xonecas.io">play</a>): 3D 120 Hz origami rolling-marble platformer.</td><td width="50%"><a href="https://yendor.xonecas.io"><img src="assets/showcase-yendor.png" alt="Yendor 3D rogue gameplay" width="100%"></a><br><a href="https://github.com/sacenox/yendor"><strong>Yendor</strong></a> (<a href="https://yendor.xonecas.io">play</a>): 3D Unix Rogue v5.4.4 dungeon crawler.</td></tr>
  <tr><td width="50%"><a href="https://droplets.xonecas.io"><img src="assets/showcase-droplets.png" alt="Droplets 3D puzzle gameplay" width="100%"></a><br><a href="https://github.com/sacenox/droplets"><strong>Droplets</strong></a> (<a href="https://droplets.xonecas.io">play</a>): 3D tabletop Lemmings puzzle game.</td><td width="50%"><a href="examples/sandbox/"><img src="assets/showcase-sandbox.png" alt="Gota Sandbox 3D scene" width="100%"></a><br><a href="examples/sandbox/"><strong>Gota Sandbox</strong></a>, <a href="examples/fps_starter/"><strong>FPS Starter</strong></a> &amp; <a href="examples/coop_lobby/"><strong>Co-op Lobby</strong></a>: Runnable WebGL2 + native examples.</td></tr>
</table>

## Quick Start

Requires Blood `0.0.30` ([releases](https://github.com/anomalyco/blood/releases/tag/v0.0.30)), `wasm-ld` (`lld`), and a static HTTP server (`python3 -m http.server` or `caddy`). `scripts/bench.sh` also uses Node.js 22+ and Chromium or Firefox. Open `examples/sandbox/web/`, `examples/fps_starter/web/`, `examples/coop_lobby/web/`, or `examples/path_a_showcase/web/` after starting the server:

```bash
git clone https://github.com/sacenox/gota.git && cd gota
./scripts/test-all.sh && ./scripts/build.sh
python3 -m http.server 4190
```

Scaffold a new external dual-target (WebAssembly + native Linux/Windows 11) project in one command, or follow the minimal 3D cube walkthrough in [docs/quickstart.md](docs/quickstart.md):

```bash
./scripts/new-project.sh /path/to/my_game --3d --tag v0.13.0
cd /path/to/my_game && blood pkg lock && blood check && blood test && ./scripts/build.sh
```

Run the pure `caps: []` 3D and co-op examples natively on Linux (Wayland, X11, or Headless) without a browser, or build all six Windows 11 `.exe` examples with `pwsh -NoProfile -File scripts\build-windows.ps1 -OutDir build`:

```bash
blood build gota_native_sandbox.main --release -o build/native_sandbox
./build/native_sandbox --display auto --audio auto

blood build gota_native_3d.main --release -o build/native_3d
./build/native_3d --display auto --audio auto

blood build gota_native_path_a_showcase.main --release -o build/native_path_a_showcase
./build/native_path_a_showcase --display auto

blood build gota_native_coop_lobby.main --release -o build/coop_lobby
./build/coop_lobby --host --display auto
./build/coop_lobby --join <ROOM_CODE> --display auto
```

## Agent Skill

Gota ships a built-in Agent Skill at [`.agents/skills/gota/`](.agents/skills/gota/SKILL.md) with five self-contained cookbooks under [`.agents/skills/gota/references/`](.agents/skills/gota/references/) covering 3D GLB assets, 2D sprites and `gota.ui`, native Linux and Windows 11 desktop builds, `gota.net` co-op lobbies, and audio/visual QA.

Install the skill into any external game repository (Codex, Antigravity, Claude Code, OpenCode, Cursor):

```bash
npx skills add sacenox/gota --skill gota
```

Pair this skill with the Blood `0.0.30` compiler skill (shipped with the Blood toolchain). When authoring procedural 3D assets or procedural audio in Blood, pair it with the optional [`anomalyco/baku`](https://github.com/anomalyco/baku) (`ba guide`) and [`anomalyco/blood-sound`](https://github.com/anomalyco/blood-sound) ecosystem companions.

## Packages & Documentation

| Path | Namespace / Role | Summary & Reference |
| :--- | :--- | :--- |
| [`pkg/math`](pkg/math) | `gota.math` | Vectors, quaternions, matrices, checked screen projection, sphere/capsule/AABB rays, easing, damped springs ([docs/api-math.md](docs/api-math.md)) |
| [`pkg/render`](pkg/render) | `gota.render` | Linear-memory 2D/3D render command encoder and `MeshBuilder` ([docs/api-render.md](docs/api-render.md)) |
| [`pkg/sprite`](pkg/sprite) | `gota.sprite` | Sorted 2D sprite batcher, autotiled tilemaps, flipbook animation, decal ring ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/font`](pkg/font) | `gota.font` | SDF font atlas measurement, optical cap-height centering, rotated text ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/ui`](pkg/ui) | `gota.ui` | Rect layout combinators and immediate-mode buttons, sliders, toggles, `TextInput`, minimaps ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/rig`](pkg/rig) | `gota.rig` | Zero-alloc GLB skinning, FK evaluation, auto-duration/looping clips, `.grig` binary loading ([docs/api-gltf-tools.md](docs/api-gltf-tools.md)) |
| [`pkg/camera`](pkg/camera) | `gota.camera` | `Camera2D`, `OrbitCamera`, `IsoFollowCamera`, `ChaseOrbitCamera`, `FpsCamera`, viewmodels ([docs/api-camera.md](docs/api-camera.md)) |
| [`pkg/audio`](pkg/audio) | `gota.audio` | Cooldown/jitter sound queue, 3D spatial attenuation, `LoopBank`, pure-Blood PCM16/IMA-ADPCM WAV encoders ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/physics`](pkg/physics) | `gota.physics` | 120 Hz fixed clock, 2D tile-grid/spatial-hash/CCD, 3D BVH, sphere and FPS capsule solvers ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/vfx`](pkg/vfx) | `gota.vfx` | Fixed-capacity particle pool, ribbon trails, and fading decals ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/input`](pkg/input) | `gota.input` | Physical scancode bitmask (`KEY_W..KEY_0`, `KEY_CTRL`), sub-frame `pressed_mask`, gamepad deadzone, Pointer Lock deltas, coyote/jump timers ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/gltf`](pkg/gltf) | `gota.gltf` | Standalone pure `caps: []` binary glTF 2.0 (`.glb`) parser, writer, pure-Blood PNG/JPEG/BCn/KTX2 codecs, QEM mesh simplifier, crease normals, and world-triangle extractor ([docs/api-gltf-tools.md](docs/api-gltf-tools.md)) |
| [`pkg/net`](pkg/net) | `gota.net` | Pure `caps: []` transport-agnostic `NetInbox`/`NetOutbox` bus, bit/byte/quantized codecs, `SnapshotRing`, and `LoopbackNet` simulator ([docs/api-net.md](docs/api-net.md)) |
| [`pkg/nav`](pkg/nav) | `gota.nav` | Pure `caps: []` multi-level 3D convex-polygon NavMesh, funnel pathfinding, raycasting, flow fields, `.gnav` loader, and crowd steering ([docs/api-nav.md](docs/api-nav.md)) |
| [`pkg/world`](pkg/world) | `gota.world` | Pure `caps: []` 3D Catmull-Rom splines, heightfield stamping with chord clearance, cross-section extrusion, organic Surface Nets SDF sculpting, and geotropic terrain/roadside scatter ([docs/api-world.md](docs/api-world.md)) |
| [`pkg/window`](pkg/window) | `gota.window` | Standalone runtime-loaded Linux (Wayland HiDPI, X11) and Windows 11 (Win32) windowing with `DisplayMode`, pointer capture, cursor shapes, and clipboard |
| [`pkg/gl`](pkg/gl) | `gota.gl` | Standalone runtime-loaded Linux EGL 1.5 + GLES 3.0 and Windows 11 WGL OpenGL 3.3 Core loader with S3TC/RGTC compressed texture support and ES 3.00 to 330 Core translation |
| [`pkg/audio_out`](pkg/audio_out) | `gota.audio_out` | Standalone runtime-loaded Linux (PipeWire/PulseAudio, ALSA), Windows 11 (WASAPI), and Null mixer with pure-Blood PCM/float32/IMA-ADPCM WAV decoder |
| [`pkg/native_host`](pkg/native_host) | `gota.native_host` | Native Linux and Windows 11 2D/3D PBR, IBL, SSAO, 5-mip bloom, AgX/PBR Neutral, KTX2-BCn textures, automatic multi-LOD, `ShaderHooks`, `HostCli`, `NetTransport`, and audio executor ([docs/native-host.md](docs/native-host.md)) |
| [`tools/`](tools/) | `font_gen`, `glb_tools`, `sfx_qa` | Native Blood CLIs for TTF-to-SDF atlases, GLB normalize/LOD/KTX2-BCn textures/pivots/manifests/collision/rig/nav export ([docs/api-gltf-tools.md](docs/api-gltf-tools.md), [docs/api-nav.md](docs/api-nav.md)), and WAV mastering/QA |
| [`web/`](web/) | `shell.js`, `gpu.js`, `glb.js`, `audio.js`, `net.js` | Zero-dependency WebGL2 PBR/2D renderer, glTF 2.0 + KTX2-BCn + multi-LOD loader, Web Audio (with IMA-ADPCM decoder), and WebRTC/WebSocket/BroadcastChannel net shell ([docs/boot-game.md](docs/boot-game.md), [docs/api-net.md](docs/api-net.md), [docs/shaders.md](docs/shaders.md)) |
| [`scripts/`](scripts/) | `test-all.sh`, `build.sh`, `build-windows.ps1`, `new-project.sh`, `sync-web.sh`, `sync-native.sh`, `shots.sh`, `bench.sh` | Workspace tests, WASM and Windows 11 `.exe` builds, dual-target project scaffolding, web/native vendor sync, headless Chromium screenshots, and GPU/CPU pass profiling |

## Project Links & License

[docs/quickstart.md](docs/quickstart.md) · [ROADMAP.md](ROADMAP.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [CHANGELOG.md](CHANGELOG.md) · [LICENSE](LICENSE) (MIT)
