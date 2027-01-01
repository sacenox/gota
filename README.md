<p align="center"><img src="assets/gota.svg" alt="Gota" width="72" height="72"></p>
<h1 align="center">gota</h1>
<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/sacenox/gota?style=flat-square&color=c9121e" alt="MIT License"></a>
  <a href="https://github.com/sacenox/gota/releases"><img src="https://img.shields.io/github/v/release/sacenox/gota?style=flat-square&color=c9121e" alt="Release"></a>
</p>

Gota provides 2D and 3D game engine packages written in [Blood](https://github.com/anomalyco/blood) (`0.0.30`) that run on WebAssembly (`wasm32-unknown-unknown`) with a zero-dependency WebGL2 + Web Audio + WebRTC/WebSocket browser shell (`web/`) and natively on Linux (Wayland, X11, and Headless via runtime-loaded EGL 1.5, GLES 3.0, PipeWire/PulseAudio/ALSA) and Windows 11 (`x86_64-pc-windows-msvc` via runtime-loaded Win32, WGL OpenGL 3.3 Core, WASAPI, and Winsock2 TCP/UDP networking). All 13 core runtime packages under `pkg/` declare `caps: []` and run under `blood test` without a GPU.

## Status & Limitations

- Pre-alpha (`v0.10.3`) targeting Blood `0.0.30`; APIs still shift between minor releases.
- Ships a browser WebGL2 shell (`web/`) and native Linux and Windows 11 hosts (`pkg/native_host` + `pkg/{window,gl,audio_out}`) with zero third-party link-time dependencies; macOS remains unplanned for now.
- Ships no visual scene editor by design; games define scenes, UI layout, and asset manifests in Blood code.
- Current renderer ceilings: 16 dynamic 3D point lights, 32 2D point lights, 16-bone GPU skinning per draw, and a single 2048px directional shadow map.
- No pathfinding (`gota.nav`) package yet.

## Games Built with Gota

All five games below run live in WebGL2 on `gota` `v0.7.0`.

<table>
  <tr><td width="50%"><a href="https://fibrin.xonecas.io"><img src="assets/showcase-fibrin.png" alt="Fibrin 2D gameplay" width="100%"></a><br><a href="https://github.com/sacenox/fibrin"><strong>Fibrin</strong></a> (<a href="https://fibrin.xonecas.io">play</a>): 2D cartoon twin-stick bullet-hell roguelite, 301 KB <code>.wasm</code>.</td><td width="50%"><a href="https://hemorush.xonecas.io"><img src="assets/showcase-hemorush.png" alt="Hemorush 3D FPS gameplay" width="100%"></a><br><a href="https://github.com/sacenox/hemorush"><strong>Hemorush</strong></a> (<a href="https://hemorush.xonecas.io">play</a>): 3D QuakeWorld-style midair aerial FPS, 446 KB <code>.wasm</code>.</td></tr>
  <tr><td width="50%"><a href="https://shudama.xonecas.io"><img src="assets/showcase-shudama.png" alt="Shudama 3D marble gameplay" width="100%"></a><br><a href="https://github.com/sacenox/shudama"><strong>Shudama (朱玉)</strong></a> (<a href="https://shudama.xonecas.io">play</a>): 3D 120 Hz origami rolling-marble platformer, 371 KB <code>.wasm</code>.</td><td width="50%"><a href="https://yendor.xonecas.io"><img src="assets/showcase-yendor.png" alt="Yendor 3D rogue gameplay" width="100%"></a><br><a href="https://github.com/sacenox/yendor"><strong>Yendor</strong></a> (<a href="https://yendor.xonecas.io">play</a>): 3D Unix Rogue v5.4.4 dungeon crawler, 373 KB <code>.wasm</code>.</td></tr>
  <tr><td width="50%"><a href="https://droplets.xonecas.io"><img src="assets/showcase-droplets.png" alt="Droplets 3D puzzle gameplay" width="100%"></a><br><a href="https://github.com/sacenox/droplets"><strong>Droplets</strong></a> (<a href="https://droplets.xonecas.io">play</a>): 3D tabletop Lemmings puzzle game, 613 KB <code>.wasm</code>.</td><td width="50%"><a href="examples/sandbox/"><img src="assets/showcase-sandbox.png" alt="Gota Sandbox 3D scene" width="100%"></a><br><a href="examples/sandbox/"><strong>Gota Sandbox</strong></a> &amp; <a href="examples/fps_starter/"><strong>FPS Starter</strong></a>: Runnable in-repo WebGL2 examples.</td></tr>
</table>

## Quick Start

Requires Blood `0.0.30` ([releases](https://github.com/anomalyco/blood/releases/tag/v0.0.30)), `wasm-ld` (`lld`), and a static HTTP server (`python3 -m http.server` or `caddy`). `scripts/bench.sh` also uses Node.js 22+ and Chromium or Firefox. Open `examples/sandbox/web/` or `examples/fps_starter/web/` after starting the server:

```bash
git clone https://github.com/sacenox/gota.git && cd gota
./scripts/test-all.sh && ./scripts/build.sh
python3 -m http.server 4190
```

Scaffold a new external dual-target (WebAssembly + native Linux/Windows 11) project in one command:

```bash
./scripts/new-project.sh /path/to/my_game --3d --tag v0.10.3
cd /path/to/my_game && blood pkg lock && blood check && blood test && ./scripts/build.sh
```

To run the pure `caps: []` 3D and co-op examples (`examples/sandbox`, `examples/fps_starter`, and `examples/coop_lobby`) natively on Linux (Wayland, X11, or Headless) without a browser:

```bash
blood build gota_native_sandbox.main --release -o build/native_sandbox
./build/native_sandbox --display auto --audio auto

blood build gota_native_3d.main --release -o build/native_3d
./build/native_3d --display auto --audio auto

blood build gota_native_coop_lobby.main --release -o build/coop_lobby
./build/coop_lobby --host --display auto
./build/coop_lobby --join <ROOM_CODE> --display auto
```

### Minimal 3D cube from scratch

Create a game directory with `package.blood` and `my_game.blood`:

```blood
Package {
    name: "my_game"
    src: "."
    entry: "my_game"
    caps: []
    ffi: Ffi { symbols: ["game_*"] }
    deps: [
        Dep { name: "gota.math",   source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.10.3", path: "pkg/math" } }
        Dep { name: "gota.render", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.10.3", path: "pkg/render" } }
        Dep { name: "gota.camera", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.10.3", path: "pkg/camera" } }
    ]
}
```

```blood
namespace my_game

@repr(C)
pub struct State {
    pub cam: gota.camera.OrbitCamera
    pub elapsed: f32
    pub uploaded: u32
}

priv fn upload_cube(mut w: gota.render.CmdWriter, mut cmd: [u32], mut data: [f32], mut idx: [u32]) {
    let mb = gota.render.MeshBuilder.begin(w)
    let p0 = gota.math.vec3(-0.7, 0.0, -0.7)
    let p1 = gota.math.vec3(0.7, 0.0, -0.7)
    let p2 = gota.math.vec3(0.7, 0.0, 0.7)
    let p3 = gota.math.vec3(-0.7, 0.0, 0.7)
    let q0 = gota.math.vec3(-0.7, 1.4, -0.7)
    let q1 = gota.math.vec3(0.7, 1.4, -0.7)
    let q2 = gota.math.vec3(0.7, 1.4, 0.7)
    let q3 = gota.math.vec3(-0.7, 1.4, 0.7)
    let s = gota.render.SHADING_PBR
    mb.quad(mut w, mut data, mut idx, p1, p0, q0, q1, gota.math.vec3(0.0, 0.0, -1.0), 0.85, 0.14, 0.18, s)
    mb.quad(mut w, mut data, mut idx, p3, p2, q2, q3, gota.math.vec3(0.0, 0.0, 1.0), 0.85, 0.14, 0.18, s)
    mb.quad(mut w, mut data, mut idx, p0, p3, q3, q0, gota.math.vec3(-1.0, 0.0, 0.0), 0.72, 0.12, 0.16, s)
    mb.quad(mut w, mut data, mut idx, p2, p1, q1, q2, gota.math.vec3(1.0, 0.0, 0.0), 0.72, 0.12, 0.16, s)
    mb.quad(mut w, mut data, mut idx, q0, q3, q2, q1, gota.math.vec3(0.0, 1.0, 0.0), 0.94, 0.22, 0.24, s)
    mb.finish(mut w, mut cmd, 1)
}

@export("game_state_bytes")
pub fn state_bytes() -> u32 { std.mem.size_of<State>().to_u32() }
@export("game_cmd_capacity")
pub fn cmd_capacity() -> u32 { gota.render.CMD_CAPACITY }
@export("game_data_capacity")
pub fn data_capacity() -> u32 { gota.render.DATA_CAPACITY }
@export("game_idx_capacity")
pub fn idx_capacity() -> u32 { gota.render.IDX_CAPACITY }

@export("game_init")
pub fn init(mut s: State) {
    s.cam = gota.camera.OrbitCamera.new(gota.camera.default_orbit_config(gota.math.vec3(0.0, 0.7, 0.0), 6.5))
    s.elapsed = 0.0
    s.uploaded = 0
}

@export("game_reset_gpu_uploads")
pub fn reset_gpu_uploads(mut s: State) { s.uploaded = 0 }

@export("game_step")
pub fn step(mut s: State, dt: f32, width: u32, height: u32, mut cmd: [u32], mut data: [f32], mut idx: [u32]) -> u32 {
    s.elapsed += dt
    let _ = s.cam.step(dt, 0.0, 0.0, 0.0)
    let aspect = width.to_f32() / gota.math.maxf(height.to_f32(), 1.0)
    let cam = s.cam.compute(aspect)
    let key = gota.math.vec3(0.5, 0.8, 0.6).normalize()
    let w = gota.render.CmdWriter.new()
    if s.uploaded == 0 {
        upload_cube(mut w, mut cmd, mut data, mut idx)
        s.uploaded = 1
    }
    w.emit_clear(mut cmd, mut data, 0.04, 0.05, 0.08, 1.0)
    w.emit_camera(mut cmd, mut data, cam.view_proj, cam.position, s.elapsed, key, 0.22, 0.0, 1.0)
    w.emit_skybox(mut cmd, mut data, gota.math.vec3(0.10, 0.18, 0.34), gota.math.vec3(0.55, 0.66, 0.78), gota.math.vec3(0.08, 0.09, 0.12), key, gota.math.vec3(1.0, 0.92, 0.78), 0.35)
    let model = gota.math.mat4_rotation_y(s.elapsed * 0.9)
    w.emit_draw_mesh(mut cmd, mut data, 1, 0, model, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)
    w.emit_post_process(mut cmd, mut data, 0.95, 0.2, 0.15, 1.0)
    w.cmd_len.to_u32()
}
```

Add `web/index.html` (importing `web/main.js` with `import { bootGame } from './shell.js'; bootGame({ wasmUrl: 'my_game.wasm', ffiPrefix: 'game' });`), fetch the `v0.10.3` shell files, compile, and serve:

```html
<!doctype html>
<meta charset="utf-8"><title>My Gota Game</title>
<style>html,body,canvas{margin:0;width:100%;height:100%;display:block;overflow:hidden;background:#0c0e14}</style>
<canvas id="view"></canvas><p id="problem" role="alert" hidden></p>
<script type="module" src="main.js"></script>
```

```bash
for f in audio.js glb.js gpu.js net.js shell.js; do curl -fsSL "https://raw.githubusercontent.com/sacenox/gota/v0.10.3/web/$f" -o "web/$f"; done
blood pkg lock && blood check
blood build my_game --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o web/my_game.wasm
python3 -m http.server 4190 --directory web
```

## Agent Skill

Gota ships a built-in Agent Skill at [`.agents/skills/gota/`](.agents/skills/gota/SKILL.md) with five self-contained cookbooks under [`.agents/skills/gota/references/`](.agents/skills/gota/references/) covering Baku (`ba`) 3D assets, 2D sprites and `gota.ui`, native Linux and Windows 11 desktop builds, `gota.net` co-op lobbies, and audio/visual QA.

Install the skill into any external game repository (Codex, Antigravity, Claude Code, OpenCode, Cursor):

```bash
npx skills add sacenox/gota --skill gota
```

Pair this skill with the Blood `0.0.30` compiler skill (shipped with the Blood toolchain) and the Baku (`ba`) skill/guide (`ba guide`) when authoring 3D assets.

## Packages & Documentation

| Path | Namespace / Role | Summary & Reference |
| :--- | :--- | :--- |
| [`pkg/math`](pkg/math) | `gota.math` | Vectors, quaternions, matrices, rays, AABB intersections, easing, damped springs |
| [`pkg/render`](pkg/render) | `gota.render` | Linear-memory 2D/3D render command encoder and `MeshBuilder` ([docs/api-render.md](docs/api-render.md)) |
| [`pkg/sprite`](pkg/sprite) | `gota.sprite` | Sorted 2D sprite batcher, autotiled tilemaps, flipbook animation, decal ring ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/font`](pkg/font) | `gota.font` | SDF font atlas measurement, optical cap-height centering, rotated text ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/ui`](pkg/ui) | `gota.ui` | Rect layout combinators and immediate-mode buttons, sliders, toggles, `TextInput`, minimaps ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/rig`](pkg/rig) | `gota.rig` | Zero-alloc GLB skinning, FK evaluation, and TRS/morph clip blending |
| [`pkg/camera`](pkg/camera) | `gota.camera` | `Camera2D`, `OrbitCamera`, `IsoFollowCamera`, `ChaseOrbitCamera`, `FpsCamera`, viewmodels ([docs/api-camera.md](docs/api-camera.md)) |
| [`pkg/audio`](pkg/audio) | `gota.audio` | Cooldown/jitter sound queue, 3D spatial attenuation, continuous `LoopBank` ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/physics`](pkg/physics) | `gota.physics` | 120 Hz fixed clock, 2D tile-grid/spatial-hash/CCD, 3D BVH, sphere and FPS capsule solvers ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/vfx`](pkg/vfx) | `gota.vfx` | Fixed-capacity particle pool, ribbon trails, and fading decals ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/input`](pkg/input) | `gota.input` | Physical scancode bitmask, gamepad deadzone, Pointer Lock deltas, coyote/jump timers ([docs/api-ui-vfx.md](docs/api-ui-vfx.md)) |
| [`pkg/gltf`](pkg/gltf) | `gota.gltf` | Standalone pure `caps: []` binary glTF 2.0 (`.glb`) parser and world-triangle extractor ([docs/api-gltf-tools.md](docs/api-gltf-tools.md)) |
| [`pkg/net`](pkg/net) | `gota.net` | Pure `caps: []` transport-agnostic `NetInbox`/`NetOutbox` bus, bit/byte/quantized codecs, `SnapshotRing`, and `LoopbackNet` simulator ([docs/api-net.md](docs/api-net.md)) |
| [`pkg/window`](pkg/window) | `gota.window` | Standalone runtime-loaded (`dlopen`) Linux Wayland (HiDPI), X11 (with `CLIPBOARD`), and Headless windowing with FPS pointer capture and cursor shapes |
| [`pkg/gl`](pkg/gl) | `gota.gl` | Standalone runtime-loaded EGL 1.5 context manager and dynamic GLES 3.0 proc loader (`@indirect fn`) |
| [`pkg/audio_out`](pkg/audio_out) | `gota.audio_out` | Standalone runtime-loaded PipeWire/PulseAudio, ALSA, and Null mixer with pure-Blood PCM/float32/IMA-ADPCM WAV decoder |
| [`pkg/native_host`](pkg/native_host) | `gota.native_host` | Native Linux 2D/3D PBR, shadow, skybox, UI, post-process, `ShaderHooks`, `HostCli`, `NetTransport`, and audio `CmdWriter` executor ([docs/native-host.md](docs/native-host.md)) |
| [`tools/`](tools/) | `font_gen`, `glb_tools`, `sfx_qa` | Native Blood CLIs for TTF-to-SDF atlases, GLB pivots/manifests/textures/collision export ([docs/api-gltf-tools.md](docs/api-gltf-tools.md)), and WAV mastering/QA |
| [`web/`](web/) | `shell.js`, `gpu.js`, `glb.js`, `audio.js`, `net.js` | Zero-dependency WebGL2 PBR/2D renderer, glTF 2.0 loader, Web Audio, and WebRTC/WebSocket/BroadcastChannel net shell ([docs/boot-game.md](docs/boot-game.md), [docs/api-net.md](docs/api-net.md), [docs/shaders.md](docs/shaders.md)) |
| [`scripts/`](scripts/) | `test-all.sh`, `build.sh`, `new-project.sh`, `sync-web.sh`, `sync-native.sh`, `baku.sh`, `shots.sh`, `bench.sh` | Workspace tests, WASM builds, dual-target project scaffolding, web/native vendor sync, Baku wrapper, headless Chromium screenshots, and GPU/CPU pass profiling |

## Project Links & License

[ROADMAP.md](ROADMAP.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [CHANGELOG.md](CHANGELOG.md) · [LICENSE](LICENSE) (MIT)
