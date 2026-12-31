<p align="center">
  <img src="assets/gota.svg" alt="Gota" width="84" height="84">
</p>

<h1 align="center">gota</h1>

<p align="center">
  <strong>Code-first, agent-native 2D &amp; 3D game engine framework in Blood &rarr; WebAssembly + WebGL2</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/sacenox/gota?style=flat-square&color=c9121e" alt="MIT License"></a>
  <a href="https://github.com/anomalyco/blood/releases/tag/v0.0.28"><img src="https://img.shields.io/badge/Blood-0.0.28-c9121e?style=flat-square" alt="Blood 0.0.28"></a>
  <img src="https://img.shields.io/badge/Target-WASM32%20%2B%20WebGL2-1e293b?style=flat-square" alt="WASM32 + WebGL2">
  <img src="https://img.shields.io/badge/JS%20Deps-0-16a34a?style=flat-square" alt="Zero JS Deps">
  <a href="https://github.com/sacenox/gota/releases"><img src="https://img.shields.io/github/v/release/sacenox/gota?style=flat-square&color=c9121e" alt="GitHub Release"></a>
  <a href="https://github.com/sacenox/gota/discussions"><img src="https://img.shields.io/github/discussions/sacenox/gota?style=flat-square&color=3b82f6" alt="GitHub Discussions"></a>
</p>

<p align="center">
  Pure <code>caps: []</code> Blood packages compiled to tiny LTO WebAssembly binaries, paired with a zero-dependency WebGL2 PBR + Web Audio browser shell and automated headless GPU benchmarking.
</p>

<p align="center">
  <strong>Play Live (WebGL2):</strong>
  <a href="https://fibrin.xonecas.io">Fibrin</a> &middot;
  <a href="https://hemorush.xonecas.io">Hemorush</a> &middot;
  <a href="https://shudama.xonecas.io">Shudama (朱玉)</a> &middot;
  <a href="https://yendor.xonecas.io">Yendor</a> &middot;
  <a href="https://droplets.xonecas.io">Droplets</a>
</p>

---

## Visual Showcase

<table>
  <tr>
    <td width="50%">
      <a href="https://fibrin.xonecas.io">
        <img src="assets/showcase-fibrin.png" alt="Fibrin — 1930s Fleischer cartoon bloodstream 2D twin-stick bullet-hell roguelite with normal-mapped dynamic point lights" width="100%">
      </a>
      <br>
      <strong><a href="https://github.com/sacenox/fibrin">Fibrin</a></strong> (<a href="https://fibrin.xonecas.io"><strong>Play Live</strong></a>) — 1930s Fleischer cartoon bloodstream 2D twin-stick bullet-hell roguelite on <code>gota</code> <code>v0.7.0</code>: 2048&times;2048 smooth-AA premultiplied-alpha sprites, 10 runtime packages (<code>gota.sprite</code>, <code>Camera2D</code>, 2D normal-mapped <code>CMD_POINT_LIGHTS_2D</code>, <code>gota.physics</code> 2D, <code>gota.ui</code>), 164 BPM pure-Blood 1930s Swing Jazz soundtrack, 40/40 Blood tests, and <strong>298 KB</strong> release WASM at <strong>140.1 FPS @ 1080p</strong> (Intel UHD 770).
    </td>
    <td width="50%">
      <a href="https://hemorush.xonecas.io">
        <img src="assets/showcase-hemorush.png" alt="Hemorush — QuakeWorld Midair aerial FPS with cel outlines, rocket trails, and midair gibs" width="100%">
      </a>
      <br>
      <strong><a href="https://github.com/sacenox/hemorush">Hemorush</a></strong> (<a href="https://hemorush.xonecas.io"><strong>Play Live</strong></a>) — Clean-room QuakeWorld Midair aerial FPS shipping 9 <code>gota</code> <code>v0.7.0</code> packages: <code>CapsuleBody</code> QW air-strafe physics, <code>CMD_POINT_LIGHTS</code>, <code>CMD_OUTLINE_CONFIG</code> cel silhouettes, <code>FpsCamera</code>, <code>SoundQueue.push_3d</code>, <code>RibbonTrail</code>, 3 arenas, and rigged <code>R1 // SYRINGE SPRINTER</code> bots in <code>DUEL 1v1</code> &amp; <code>FFA 4P</code> at <strong>76–86 FPS @ 1080p</strong> (Intel UHD 770).
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="https://shudama.xonecas.io">
        <img src="assets/showcase-shudama.png" alt="Shudama — sunlit artisanal textured-washi and sumi-ink 120 Hz rolling-marble physics" width="100%">
      </a>
      <br>
      <strong><a href="https://github.com/sacenox/shudama">Shudama (朱玉)</a></strong> (<a href="https://shudama.xonecas.io"><strong>Play Live</strong></a>) — Sunlit artisanal textured-washi, sumi-ink &amp; red sealing-wax 120 Hz rolling-marble platformer. Ships 8 <code>gota</code> <code>v0.7.0</code> packages and verbatim <code>gota/web/*</code> with multi-texture washi HUD and surface-aligned sumi-ink trails at <strong>&gt; 100 FPS @ 1080p</strong> (Intel UHD 770).
    </td>
    <td width="50%">
      <a href="https://yendor.xonecas.io">
        <img src="assets/showcase-yendor.png" alt="Yendor v0.7.0 — 3D Blood-Moon Monolith Rogue with glowing CMD_POINT_LIGHTS doorways and Gothic Stone 9-slice UI" width="100%">
      </a>
      <br>
      <strong><a href="https://github.com/sacenox/yendor">Yendor</a></strong> (<a href="https://yendor.xonecas.io"><strong>Play Live</strong></a>) — 3D Mignola-chiaroscuro Unix Rogue v5.4.4 port on <code>gota</code> <code>v0.7.0</code> with glowing doorway <code>CMD_POINT_LIGHTS</code>, Gothic Stone 9-slice UI &amp; 12 Mignola item icons, 52 procedural Baku GLBs, and verbatim <code>gota/web/*</code> in a <strong>310 KB</strong> release WASM at <strong>127 FPS @ 1080p</strong> (Intel UHD 770).
    </td>
  </tr>
</table>

<details>
<summary><strong>More screenshots: Gota Sandbox, Shudama Origami Desk &amp; Yendor RIP Tombstone</strong></summary>
<br>
<table>
  <tr>
    <td width="33%">
      <a href="examples/sandbox/">
        <img src="assets/showcase-sandbox.png" alt="Gota Sandbox — procedural arterial drop studio scene" width="100%">
      </a>
      <br>
      <strong><a href="examples/sandbox/">Gota Sandbox</a></strong> — Runnable end-to-end verification app in <strong>40 KB</strong> release WASM exercising 6 core runtime packages, custom <code>worldCustomFs</code> GLSL shading, SDF HUD layout, orbit spring camera, and Web Audio cues.
    </td>
    <td width="33%">
      <a href="https://shudama.xonecas.io">
        <img src="assets/showcase-shudama-desk.png" alt="Shudama — Origami Course Select Desk with textured washi cards and wax seals" width="100%">
      </a>
      <br>
      <strong>Shudama — Origami Course Select Desk</strong> — Multi-texture washi cards, 9-slice ink borders, rotated wax seals, and SDF typography rendered in pure Blood via <code>CMD_UI_SPRITES</code> and <code>gota.font</code>.
    </td>
    <td width="33%">
      <a href="https://yendor.xonecas.io">
        <img src="assets/showcase-yendor-rip.png" alt="Yendor — 3D tombstone RIP screen with SDF typography and PBR altar" width="100%">
      </a>
      <br>
      <strong>Yendor — RIP Tombstone Scene</strong> — 3D tombstone screen with SDF typography and PBR altar.
    </td>
  </tr>
</table>
</details>

---

## Games Built with Gota

| Game | Play Live | Highlights | Gota Stack |
| :--- | :--- | :--- | :--- |
| **[Fibrin](https://github.com/sacenox/fibrin)** | **[Play Live](https://fibrin.xonecas.io)** | 1930s Fleischer cartoon bloodstream 2D twin-stick bullet-hell roguelite (2D sprites + normal-mapped dynamic `CMD_POINT_LIGHTS_2D`, `Camera2D`, `gota.physics` 2D, `gota.ui`, 164 BPM pure-Blood 1930s Swing Jazz soundtrack, 40/40 Blood tests, 298 KB release WASM, 140.1 FPS @ 1080p on Intel UHD 770) | 10 `v0.7.0` packages (`gota.math`, `gota.render`, `gota.sprite`, `gota.font`, `gota.ui`, `gota.camera`, `gota.audio`, `gota.physics`, `gota.vfx`, `gota.input`) + verbatim `gota/web/*` |
| **[Hemorush](https://github.com/sacenox/hemorush)** | **[Play Live](https://hemorush.xonecas.io)** | Clean-room QuakeWorld Midair aerial FPS (`CapsuleBody` QW air-strafe physics, `CMD_POINT_LIGHTS`, `CMD_OUTLINE_CONFIG`, `FpsCamera`, `SoundQueue.push_3d`, `RibbonTrail`, 3 arenas, `DUEL 1v1` &amp; `FFA 4P` rigged `R1 // SYRINGE SPRINTER` bots, 21/21 Blood tests, 76–86 FPS @ 1080p on Intel UHD 770) | 9 `v0.7.0` packages (`gota.math`, `gota.render`, `gota.font`, `gota.rig`, `gota.camera`, `gota.audio`, `gota.physics`, `gota.vfx`, `gota.input`) + verbatim `gota/web/*` |
| **[Shudama (朱玉)](https://github.com/sacenox/shudama)** | **[Play Live](https://shudama.xonecas.io)** | Sunlit artisanal textured-washi, sumi-ink &amp; red sealing-wax rolling-marble physics platformer (8 handcrafted courses, 120 Hz Marble Blast physics, multi-texture washi HUD, surface-aligned sumi-ink trails, PB ghost replays, 23 procedural Baku GLBs, 20 pure-Blood SFX cues, &gt; 100 FPS @ 1080p on Intel UHD 770) | 8 `v0.7.0` packages (`gota.math`, `gota.render`, `gota.font`, `gota.camera`, `gota.audio`, `gota.physics`, `gota.vfx`, `gota.input`) + verbatim `gota/web/*` |
| **[Yendor](https://github.com/sacenox/yendor)** | **[Play Live](https://yendor.xonecas.io)** | 3D Mignola-chiaroscuro Unix Rogue v5.4.4 port on `gota` `v0.7.0` (glowing doorway `CMD_POINT_LIGHTS`, Gothic Stone 9-slice UI + 12 Mignola item icons, 52 procedural Baku GLBs, 310 KB release WASM, 127 FPS @ 1080p on Intel UHD 770) | 6 `v0.7.0` packages (`gota.math`, `gota.render`, `gota.font`, `gota.rig`, `gota.camera`, `gota.audio`) + verbatim `gota/web/*` |
| **[Droplets](https://github.com/sacenox/droplets)** | **[Play Live](https://droplets.xonecas.io)** | 3D tabletop miniature Lemmings-inspired puzzle game (70+ Blood unit tests, 84–109 FPS) | 5 `v0.7.0` packages &amp; tools (`gota.math`, `gota.camera`, `gota.audio`, `gota.rig`, `gota.glb_tools`) |

---

## Why Gota? (Code-First for Coding Agents)

Traditional 3D engines hide game state inside visual editors, binary scene files, and inspector clicks. Coding agents cannot reliably diff, test, or reason about editor clicks. Gota flips the stack so every subsystem lives in plain, deterministic, inspectable Blood code.

| Concern | GUI-First Engines (Godot / Unity / Unreal) | Gota (Code-First &amp; Agent-Native) |
| :--- | :--- | :--- |
| **Scene &amp; Game State** | Inspector hierarchies, `.tscn`/`.prefab` diffs, hidden editor state | Plain Blood structs and pure `caps: []` runtime packages |
| **Testing &amp; Oracles** | Manual playtesting or fragile UI harness scripts | Fast headless `blood test` unit oracles on native targets with zero GPU required |
| **Rendering Boundary** | Deep OO scene-graph coupling across native plugins | Flat linear-memory WASM &harr; WebGL2 command ABI (`gota.render.CmdWriter`) |
| **3D Assets &amp; Rigs** | Point-and-click Blender exports and manual rig tweaks | Procedural Baku GLBs + pure-Blood `gota.glb_tools` pivot/texture/manifest CLI |
| **Web Delivery** | Heavy JS bundlers, megabyte runtimes, npm dependency trees | 4 zero-dependency ES modules (`web/*.js`) + 40–310 KB LTO `.wasm` binaries |
| **Performance &amp; Visual QA** | Ad-hoc profiler clicks | One-command `scripts/shots.sh` screenshots + `scripts/bench.sh` Chromium/Firefox GPU pass profiling |

### Clean Architectural Split

1. **Pure Blood Runtime (`pkg/*`, `caps: []`):** Eleven pure packages—math, linear-memory render command encoding, 2D sprite/tilemap/animation/decal batching, SDF text layout with optical cap-height centering, immediate-mode UI widgets, skeletal and GLB rig evaluation, 2D/orbit/chase/FPS cameras, spatial/looping audio scheduling, 2D grid/spatial-hash/CCD and 3D BVH/sphere/capsule physics, zero-alloc VFX, and scancode/gamepad/Pointer Lock input—compile cleanly for both `wasm32-unknown-unknown` and native tests with zero frame-loop heap churn.
2. **Native Blood Pipeline Tools (`tools/*`):** Pure-Blood CLI utilities convert TTF fonts into SDF atlases (measuring cap-height ratios directly from glyph outlines), optimize GLB pivots/buffers/textures, emit declarative Blood asset manifests, and master/QA WAV audio.
3. **Thin Browser Shell (`web/`):** Four zero-dependency ES modules handle WebGL2 2D lit sprite/normal-map/shadow rendering, GGX 3D PBR rendering, 2048px PCF directional shadows, 16-bone GPU skinning, instancing, half-res bloom, ACES + FXAA, context-loss recovery, glTF 2.0/GLB loading, and Web Audio playback. Game rules, camera math, and UI layout never enter JS.

---

## 5-Minute Quickstart

### Prerequisites

- **Blood `0.0.28`** — download release binaries from [anomalyco/blood/releases/tag/v0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28) and verify `blood --version`. On Linux x86_64:
  ```bash
  mkdir -p "$HOME/.blood/v0.0.28"
  curl -fsSL https://github.com/anomalyco/blood/releases/download/v0.0.28/blood-0.0.28-linux-x86_64.tar.gz | tar -xz -C "$HOME/.blood/v0.0.28"
  export PATH="$HOME/.blood/v0.0.28:$PATH"
  ```
- **`wasm-ld` (`lld`)** — links `--target wasm32-unknown-unknown` binaries (`sudo apt install lld` / `sudo pacman -S lld` / `brew install lld`).
- **Static HTTP server** — `python3 -m http.server`, `npx serve`, or `caddy`.
- **Node.js 20+ and Chromium/Firefox** *(optional)* — needed only for GPU/CPU benchmarking (`scripts/bench.sh`).

### 1. Run the Examples locally

Clone Gota, run the full workspace test suite, build both release WASM examples (`examples/sandbox` and `examples/fps_starter`), and serve them:

```bash
git clone https://github.com/sacenox/gota.git
cd gota
./scripts/test-all.sh
./scripts/build.sh
python3 -m http.server 4190
```

*(Or serve with Caddy: `caddy file-server --root . --listen 127.0.0.1:4190`.)*

- Open `http://127.0.0.1:4190/examples/sandbox/web/` to orbit, pan, zoom, and trigger audio cues on the procedural arterial-red drop scene.
- Open `http://127.0.0.1:4190/examples/fps_starter/web/` to explore the minimal FPS starter exercising `FpsCamera`, world-lit viewmodels (`make_viewmodel_camera_world` + `viewmodel_local_to_world`), `alphaMode: "MASK"` cutout shadows, matte `alphaMode: "BLEND"` GLB PBR, `CMD_SKYBOX` + `CMD_ENVIRONMENT`, exponential distance fog, `CMD_POST_GRADE` + `postProcessFs`, and `gota.ui` HUD widgets.

### 2. Create a new Gota game from scratch (`v0.7.0`)

Create a fresh game folder:

```bash
mkdir -p my_game/web && cd my_game
```

Write `package.blood` targeting `wasm32-unknown-unknown` with pure `caps: []` and `v0.7.0` Git dependencies:

```blood
Package {
    name: "my_game"
    src: "."
    entry: "my_game"
    caps: []
    ffi: Ffi { symbols: ["game_*"] }
    deps: [
        Dep { name: "gota.math",   source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.7.0", path: "pkg/math" } }
        Dep { name: "gota.render", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.7.0", path: "pkg/render" } }
        Dep { name: "gota.camera", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.7.0", path: "pkg/camera" } }
    ]
}
```

<details>
<summary><strong>Add any of the 11 Gota <code>v0.7.0</code> runtime packages with <code>blood pkg add</code></strong></summary>

Once `package.blood` exists in your folder, add any extra packages you need:

```bash
blood pkg add https://github.com/sacenox/gota.git --name gota.math    --tag v0.7.0 --path pkg/math
blood pkg add https://github.com/sacenox/gota.git --name gota.render  --tag v0.7.0 --path pkg/render
blood pkg add https://github.com/sacenox/gota.git --name gota.sprite  --tag v0.7.0 --path pkg/sprite
blood pkg add https://github.com/sacenox/gota.git --name gota.font    --tag v0.7.0 --path pkg/font
blood pkg add https://github.com/sacenox/gota.git --name gota.ui      --tag v0.7.0 --path pkg/ui
blood pkg add https://github.com/sacenox/gota.git --name gota.rig     --tag v0.7.0 --path pkg/rig
blood pkg add https://github.com/sacenox/gota.git --name gota.camera  --tag v0.7.0 --path pkg/camera
blood pkg add https://github.com/sacenox/gota.git --name gota.audio   --tag v0.7.0 --path pkg/audio
blood pkg add https://github.com/sacenox/gota.git --name gota.physics --tag v0.7.0 --path pkg/physics
blood pkg add https://github.com/sacenox/gota.git --name gota.vfx     --tag v0.7.0 --path pkg/vfx
blood pkg add https://github.com/sacenox/gota.git --name gota.input   --tag v0.7.0 --path pkg/input
```

</details>

Write `my_game.blood` exporting the minimal `game_*` FFI hooks required by `web/shell.js`:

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

Write `web/index.html` and `web/main.js`:

```html
<!doctype html>
<meta charset="utf-8">
<title>My Gota Game</title>
<style>html,body,canvas{margin:0;width:100%;height:100%;display:block;overflow:hidden;background:#0c0e14}</style>
<canvas id="view"></canvas>
<p id="problem" role="alert" hidden></p>
<script type="module" src="main.js"></script>
```

```js
import { bootGame } from './shell.js';

bootGame({
  wasmUrl: 'my_game.wasm',
  ffiPrefix: 'game',
});
```

<details>
<summary><strong>Optional <code>bootGame</code> assets, textures, audio, and custom shaders</strong></summary>

When you add GLBs, an SDF font atlas, UI/VFX textures, WAV audio cues, or GLSL hooks ([docs/shaders.md](docs/shaders.md)), pass them to `bootGame`:

```js
import { bootGame } from './shell.js';

bootGame({
  wasmUrl: 'my_game.wasm',
  ffiPrefix: 'game',
  manifestUrl: 'assets/manifest.json',
  fontUrl: 'textures/font-sdf.png',
  textures: [
    { id: 1, url: 'textures/ui-atlas.png' },
    { id: 2, url: 'textures/brush-stroke.png', wrap: 'repeat' },
  ],
  audioCues: [null, 'audio/click.wav'],
});
```

</details>

Pull the 4 zero-dependency web shell modules pinned to `v0.7.0` directly into `web/` (no local `gota` clone needed):

```bash
for f in audio.js glb.js gpu.js shell.js; do
  curl -fsSL "https://raw.githubusercontent.com/sacenox/gota/v0.7.0/web/$f" -o "web/$f"
done
```

*(If you keep a local `gota` clone, `/path/to/gota/scripts/sync-web.sh ./web` copies the same 4 files and stamps `web/gota-web.json` with the exact commit.)*

Lock dependencies, typecheck, build the LTO WASM binary, and serve `web/`:

```bash
blood pkg lock
blood check
blood build my_game --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o web/my_game.wasm
python3 -m http.server 4190 --directory web
```

Open `http://127.0.0.1:4190/` to see a lit, spinning 3D PBR cube under an atmospheric skybox in a **19 KB** WebAssembly binary.

### 3. Profile GPU/CPU passes &amp; run pipeline tools

Inside a `gota` checkout (after building `examples/sandbox/web/sandbox.wasm` in Step 1), `scripts/bench.sh` measures per-pass WebGL2 GPU/CPU timings (`EXT_disjoint_timer_query_webgl2`), draw calls, and triangle counts using Node's built-in HTTP server:

```bash
./scripts/bench.sh --help
./scripts/bench.sh --browser chromium --res 1280x720 --frames 30
./scripts/bench.sh --res 1920x1080,1280x720 --shots build/bench-shots --out build/bench.json
./scripts/bench.sh --dir ../my_game/web --gpu swiftshader
```

Run the native Blood asset pipeline CLIs directly via `blood run`:

```bash
blood run gota.sfx_qa.main -- check examples/sandbox/web/audio/click.wav
blood run gota.sfx_qa.main -- synth-click /tmp/click.wav
blood run gota.font_gen.main -- --help
blood run gota.glb_tools.main -- --help
```

---

## Documentation &amp; Examples

- **[docs/api-render.md](docs/api-render.md)** — `gota.render` `CmdWriter`, command ordering rules, units, 3D/2D opcodes, `emit_environment`, and `emit_post_grade`.
- **[docs/api-camera.md](docs/api-camera.md)** — `gota.camera` (`OrbitCamera`, `IsoFollowCamera`, `ChaseOrbitCamera`, `FpsCamera`, `Camera2D`, and world-lit viewmodel recipe).
- **[docs/api-ui-vfx.md](docs/api-ui-vfx.md)** — `gota.ui`, `gota.font`, `gota.vfx`, `gota.sprite`, `gota.audio`, `gota.physics`, and `gota.input`.
- **[docs/boot-game.md](docs/boot-game.md)** — `web/shell.js` `bootGame(...)` option shapes, FFI exports, Pointer Lock, textures, audio, and WebGL context lifecycle.
- **[docs/shaders.md](docs/shaders.md)** — Custom GLSL shader hooks (`worldCustomFs`, `glbPreSampleFs`, `glbCustomFs`, `postPbrHook`, `postProcessFs`), premultiplied-alpha texture defaults, GLB alpha modes, and 3D environment/fog rules.
- **[examples/fps_starter/](examples/fps_starter/)** — Minimal 3D FPS starter with `FpsCamera`, world-lit viewmodel, masked-shadow &amp; matte-blend GLBs, `CMD_SKYBOX` + `CMD_ENVIRONMENT`, exponential fog, `CMD_POST_GRADE`, and `gota.ui` HUD.
- **[examples/sandbox/](examples/sandbox/)** — Procedural arterial-red drop studio scene with custom `worldCustomFs` shading, orbit spring camera, SDF HUD, and Web Audio cues.

---

## Package &amp; Tooling Matrix

### Runtime Packages (`pkg/*`, `caps: []`, WASM32 + Native)

| Package | Namespace | Capabilities &amp; Highlights |
| :--- | :--- | :--- |
| [`pkg/math`](pkg/math) | `gota.math` | `@repr(C)` `Vec3`, `Quat` (`quat_rotate`, `quat_slerp`, `quat_from_to`), `Affine`, `Mat4`, `Ray3`, AABB/plane/local-plane intersections, screen projection, easing, analytical critically damped `Spring` |
| [`pkg/render`](pkg/render) | `gota.render` | Zero-GC linear-memory `CmdWriter` (`emit_skybox`, `emit_environment`, `emit_post_grade`, `emit_point_lights`, `emit_outline_config`, `emit_camera` fog/exposure, `emit_camera_2d`, `emit_light2d_ambient`, `emit_point_lights_2d`, `push_sprite_2d`, `emit_sprite_batch`, `emit_sound_queue`, `emit_loop_bank`, `emit_audio_mute`, `emit_world_bind_tex`, `push_ui_sprite`/`_rot`/`_nine_slice`, `push_ui_quad_rot`, `emit_ui_sprites` with `UI_FLAG_MULTIPLY`), `@repr(C)` `PointLight` / `PointLight2D`, procedural `MeshBuilder` (`has_geometry`, `vert_uv`, `quad_uv`, `finish_uv`), `FLAG_VERTEX_ALPHA`, `FLAG_NO_DEPTH_WRITE`, `SPRITE_FLAG_*` (`FLIP_H`, `FLIP_V`, `TRANSPOSE`), generic `SHADING_PBR` / `SHADING_UNLIT` / `SHADING_CUSTOM_0..N` command ABI |
| [`pkg/sprite`](pkg/sprite) | `gota.sprite` | `@repr(C)` zero-heap 2D sprite/tilemap toolkit: `SpriteItem` (`with_flip`), `SpriteBatch` (stable O(N log N) `sort_key` Y/layer sorting, `flush`), `Tilemap2D` (`reset`, `autotile_mask4`, `autotile_mask8`, `autotile4_shape_xform`, `TILE_FLIP_*`/`TILE_ROT_*`, `uv_inset` + `half_texel_inset`, `emit_visible`), `Anim2D` (loop/oneshot/pingpong + `uv_rect`), persistent `256`-entry `DecalRing2D` |
| [`pkg/font`](pkg/font) | `gota.font` | Data-driven `FontAtlas` with optical `cap_height_ratio` (`text_cap_h`, `text_y_centered`, `FontAtlas.text_y_centered`), optional `TextStyle` drop shadow, SDF text measurement, axis-aligned and centered rotated (`emit_text_rot`, `emit_text_bytes_rot`) quad emission |
| [`pkg/ui`](pkg/ui) | `gota.ui` | Pure `caps: []` `@repr(C)` layout &amp; immediate-mode widget toolkit: `UiRect` (`inset`, `inset_xy`, `split_top`/`bottom`/`left`/`right`, `grid_cell`, `align_center`, `contains`), `UiTheme` (`toggle_off_text`), `UiDragState`, `draw_nine_slice_rect`, `draw_button`, `draw_slider`, `draw_slider_captured`, `draw_toggle`, `draw_segmented_bar`, `draw_minimap_grid`, `draw_banner_toast` |
| [`pkg/rig`](pkg/rig) | `gota.rig` | `JointPose` + `eval_rig_fk`, zero-alloc GLB accessor reader, glTF skin/inverse-bind loader, single-parse `read_clip_from`, zero-copy `eval_pose_into`, slice-based `eval_pose_slices` / `blend_pose_slices`, TRS + morph-target clip sampler |
| [`pkg/camera`](pkg/camera) | `gota.camera` | `CameraPose`, `CameraOutput`, `@repr(C)` `Camera2D` (exponential follow, bounded aim look-ahead, player-in-bounds clamp, quadratic trauma shake, directional recoil kick, zoom punch, pixel-snap, `screen_to_world`/`screen_to_world_virtual`/`world_to_screen`/`visible_aabb`/`emit`), `OrbitCamera`, `IsoFollowCamera`, `@repr(C)` `ChaseOrbitCamera`, `@repr(C)` `FpsCamera` (`viewmodel_pose`), `make_viewmodel_camera_world`, `viewmodel_local_to_world`, `make_viewmodel_camera`, `make_shadow_view` |
| [`pkg/audio`](pkg/audio) | `gota.audio` | `@derive(Copy)` `SoundQueue` (cooldowns, xorshift32 jitter, clean `merge_into`, stereo pan, 3D spatial `spatialize_3d` / `push_3d` with inverse-distance rolloff and rear damping, mute) + `LoopBank` (`LoopVoice`, up to 8 concurrent pitched/panned continuous loops) |
| [`pkg/physics`](pkg/physics) | `gota.physics` | 120 Hz `FixedClock`, 2D top-down `TileGrid2D` (`reset`, `move_and_slide_aabb` with `in_air` chasm/half-wall hopping, knockback decay, DDA `raycast_grid_2d`), fixed-capacity `SpatialHash2D` (`reset`), anti-tunneling `sweep_circle_vs_grid` CCD, `HitstopClock`, plus 3D `Aabb`, flat-array `Bvh` + slice-backed queries, `@repr(C)` `CapsuleBody` FPS controller, `SurfaceTable`, `KinematicBox`, `TriggerVolume`, `GravityFrame`, and `SphereBody` Schornbaum impulse solver |
| [`pkg/vfx`](pkg/vfx) | `gota.vfx` | Zero-alloc UV-mapped `ParticlePool` (`spawn_uv`, `spawn_burst_uv`, billboard + 3D tumbling quads), ring-buffered camera-facing and surface-aligned (`push_point_normal`, `emit_surface_mesh`) `RibbonTrail`, surface-aligned fading `DecalPool` (`spawn_uv`), batched `emit_to_render` into `gota.render` |
| [`pkg/input`](pkg/input) | `gota.input` | Physical scancode bitmask (`KEY_W`..`KEY_M`), analog `GamepadState` with deadzone, Pointer Lock raw mouse look with spike rejection, queued edge actions, coyote-time &amp; jump-buffer timers |

### Native CLI Tools (`tools/*`)

| Tool | Namespace | Purpose |
| :--- | :--- | :--- |
| [`tools/font_gen`](tools/font_gen) | `gota.font_gen` | Pure-Blood TTF parser &amp; SDF atlas PNG + `pub const FONT_ATLAS: gota.font.FontAtlas` Blood codegen (`--ttf`, `--out-png`, `--out-blood`, `--namespace`, `--const`, `--cell`, `--em`, `--spread`, `--baseline`) |
| [`tools/glb_tools`](tools/glb_tools) | `gota.glb_tools` | GLB binary R/W, Z-up &rarr; Y-up `pivots`, `pivots-pack` bufferView deduplication, configurable `optimize-textures`, declarative `gen-manifest` (`assets.json` &rarr; `manifest.json` + Blood `ASSET_*`/rig codegen) |
| [`tools/sfx_qa`](tools/sfx_qa) | `gota.sfx_qa` | Parameterized PCM-16 WAV encoder/decoder, `finalize_oneshot` mastering (DC removal, cosine fade, soft-clip, peak normalize), automated clip/NaN/click QA checker, test click synthesis |

### Browser Shell (`web/`) &amp; Automation (`scripts/`)

| Path | Role |
| :--- | :--- |
| [`web/shell.js`](web/shell.js) | Configurable `bootGame({ wasmUrl, ffiPrefix, manifestUrl, fontUrl, textures, audioCues, audioOptions, shaders, mode2d, pointerLock, wantsPointerLock, onInit, assetOptions, onFrame, persistence, debugHooks })` with parallel multi-texture registry (`texId = 1..31`), physical scancode, safe async Pointer Lock (`Promise.resolve(...).catch(() => {})` + automatic release), and Gamepad forwarding |
| [`web/gpu.js`](web/gpu.js) | WebGL2 command executor: 2D premultiplied-alpha lit sprite/normal-map/dedicated-shadow-prepass/hit-flash/emissive/additive batcher with device-pixel snap, flip/transpose normal transforms, highlight rolloff, and `CMD_AUDIO_MUTE` (`CMD_CAMERA_2D`, `CMD_LIGHT2D_AMBIENT`, `CMD_POINT_LIGHTS_2D` up to 32 lights, `CMD_SPRITE_BATCH`, vintage 2D vignette/grain/chromatic composite), 3D GGX PBR, dynamic multi-light (`CMD_POINT_LIGHTS` + `evalDynamicLights`), optional depth-discontinuity cel outlines (`CMD_OUTLINE_CONFIG`), atmospheric `CMD_SKYBOX`, 2048px PCF directional shadows, 16-bone skinning, instancing, textured + per-vertex alpha VFX meshes (`CMD_WORLD_BIND_TEX`, stride-12 UVs), rotated/9-slice/multiply 2D UI sprites (`CMD_UI_SPRITES`), `CMD_AUDIO_LOOPS`, half-res bloom, ACES + FXAA, context-loss recovery, custom shader hooks ([docs/shaders.md](docs/shaders.md)) |
| [`web/glb.js`](web/glb.js) | Standalone glTF 2.0 / GLB loader preserving rest TRS, local bounds, optional `TANGENT`, `doubleSided: "gltf" \| true \| false`, sRGB/linear mipmaps, `KHR_materials_transmission`, `KHR_materials_emissive_strength` |
| [`web/audio.js`](web/audio.js) | Config-driven `createAudioShell(cueFiles, { masterGain, debounceMs, autoPreload })` with upfront `OfflineAudioContext` decoding, gesture unlock, `DynamicsCompressorNode`, `playEvents` batch playback, continuous `updateLoops` with smooth ramp/pitch/pan, mute |
| [`scripts/test-all.sh`](scripts/test-all.sh) | Runs `blood test` across all workspace packages, tools, and examples |
| [`scripts/build.sh`](scripts/build.sh) | Builds release `wasm32-unknown-unknown` binaries for `examples/sandbox` and `examples/fps_starter` with `0644` permissions |
| [`scripts/baku.sh`](scripts/baku.sh) | Baku (`ba`) + Blood toolchain wrapper for procedural 3D modeling |
| [`scripts/shots.sh`](scripts/shots.sh) | Readiness-polled headless Chromium WebGL2 screenshot harness |
| [`scripts/bench.sh`](scripts/bench.sh) | Portable WebGL2 GPU/CPU pass-timing profiler for Chromium and Firefox |
| [`scripts/sync-web.sh`](scripts/sync-web.sh) | Syncs `web/{audio,glb,gpu,shell}.js` into a consuming game with a `gota-web.json` commit stamp |

---

## Contributing &amp; Roadmap

Gota grows toward a complete, modular, agent-native replacement for GUI-heavy 3D engines. Upcoming high-impact milestones include:

- **v0.8 Renderer Upgrades:** RGBA32F instanced pose-texture GPU skinning for crowds, split static/dynamic shadow cascades, and frustum culling in `gota.render`.
- **Upcoming Pure-Blood Packages (`caps: []`):** `gota.nav` and `gota.net`.

Explore the full plan and claim a milestone:

- **[ROADMAP.md](ROADMAP.md)** — Detailed architecture targets for upcoming packages and renderer features.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Dev setup, adding a `gota.*` package, working with coding agents via [AGENTS.md](AGENTS.md), and PR checklist.
- **[CHANGELOG.md](CHANGELOG.md)** — Release history (`v0.7.0`, `v0.6.1`, `v0.6.0`, `v0.5.0`, `v0.4.0`, `v0.3.1`, `v0.3.0`, `v0.2.0`, `v0.1.0`).
- **[GitHub Discussions](https://github.com/sacenox/gota/discussions)** — Design proposals, showcases, and Blood game-dev Q&amp;A.

## License

MIT &mdash; see [LICENSE](LICENSE).
