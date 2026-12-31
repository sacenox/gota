<p align="center">
  <img src="assets/gota.svg" alt="Gota" width="84" height="84">
</p>

<h1 align="center">gota</h1>

<p align="center">
  <strong>Code-first, agent-native 3D game engine framework in Blood &rarr; WebAssembly + WebGL2</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/sacenox/gota?style=flat-square&color=c9121e" alt="MIT License"></a>
  <a href="https://github.com/sacenox/gota/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/sacenox/gota/ci.yml?branch=main&style=flat-square&label=CI" alt="CI"></a>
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
  <a href="https://shudama.xonecas.io">Shudama (朱玉)</a> &middot;
  <a href="https://yendor.xonecas.io">Yendor</a> &middot;
  <a href="https://droplets.xonecas.io">Droplets</a>
</p>

---

## Visual Showcase

<table>
  <tr>
    <td width="50%">
      <a href="https://shudama.xonecas.io">
        <img src="assets/showcase-shudama.png" alt="Shudama — sunlit artisanal textured-washi and sumi-ink 120 Hz rolling-marble physics" width="100%">
      </a>
      <br>
      <strong><a href="https://github.com/sacenox/shudama">Shudama (朱玉)</a></strong> (<a href="https://shudama.xonecas.io"><strong>Play Live</strong></a>) — Sunlit artisanal textured-washi, sumi-ink &amp; red sealing-wax 120 Hz rolling-marble platformer. Ships 8 <code>gota</code> <code>v0.4.0</code> packages and verbatim <code>gota/web/*</code> with multi-texture washi HUD and surface-aligned sumi-ink trails at <strong>&gt; 100 FPS @ 1080p</strong> (Intel UHD 770).
    </td>
    <td width="50%">
      <a href="https://yendor.xonecas.io">
        <img src="assets/showcase-yendor.png" alt="Yendor — 3D Blood-Moon Monolith Rogue gameplay" width="100%">
      </a>
      <br>
      <strong><a href="https://github.com/sacenox/yendor">Yendor</a></strong> (<a href="https://yendor.xonecas.io"><strong>Play Live</strong></a>) — 3D Mignola-chiaroscuro Unix Rogue v5.4.4 port. Ships 6 <code>gota.*</code> packages, 52 procedural Baku GLBs, and the generic <code>gota/web</code> shell in a <strong>310 KB</strong> release WASM running at <strong>127 FPS @ 1080p</strong> (Intel UHD 770).
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="https://shudama.xonecas.io">
        <img src="assets/showcase-shudama-desk.png" alt="Shudama — Origami Course Select Desk with textured washi cards and wax seals" width="100%">
      </a>
      <br>
      <strong><a href="https://github.com/sacenox/shudama">Shudama — Origami Course Select Desk</a></strong> (<a href="https://shudama.xonecas.io"><strong>Play Live</strong></a>) — Multi-texture washi cards, 9-slice ink borders, rotated wax seals, and SDF typography rendered in pure Blood via <code>CMD_UI_SPRITES</code> and <code>gota.font</code>.
    </td>
    <td width="50%">
      <a href="examples/sandbox/">
        <img src="assets/showcase-sandbox.png" alt="Gota Sandbox — procedural arterial drop studio scene" width="100%">
      </a>
      <br>
      <strong><a href="examples/sandbox/">Gota Sandbox</a></strong> — Runnable end-to-end verification app in <strong>40 KB</strong> release WASM exercising 6 core runtime packages, custom <code>worldCustomFs</code> GLSL shading, SDF HUD layout, orbit spring camera, and Web Audio cues.
    </td>
  </tr>
</table>

<details>
<summary><strong>More screenshots: Yendor RIP Tombstone Scene</strong></summary>
<br>
<p align="center">
  <a href="https://yendor.xonecas.io">
    <img src="assets/showcase-yendor-rip.png" alt="Yendor — 3D tombstone RIP screen with SDF typography and PBR altar" width="760">
  </a>
</p>
</details>

---

## Games Built with Gota

| Game | Play Live | Highlights | Gota Stack |
| :--- | :--- | :--- | :--- |
| **[Shudama (朱玉)](https://github.com/sacenox/shudama)** | **[Play Live](https://shudama.xonecas.io)** | Sunlit artisanal textured-washi, sumi-ink &amp; red sealing-wax rolling-marble physics platformer (8 handcrafted courses, 120 Hz Marble Blast physics, multi-texture washi HUD, surface-aligned sumi-ink trails, PB ghost replays, 23 procedural Baku GLBs, 20 pure-Blood SFX cues, &gt; 100 FPS @ 1080p on Intel UHD 770) | 8 `v0.4.0` packages (`gota.math`, `gota.render`, `gota.font`, `gota.camera`, `gota.audio`, `gota.physics`, `gota.vfx`, `gota.input`) + verbatim `gota/web/*` |
| **[Yendor](https://github.com/sacenox/yendor)** | **[Play Live](https://yendor.xonecas.io)** | 3D Mignola-chiaroscuro Unix Rogue v5.4.4 port (52 procedural Baku GLBs, 310 KB release WASM, 127 FPS @ 1080p on Intel UHD 770) | 6 packages (`gota.math`, `gota.render`, `gota.font`, `gota.rig`, `gota.camera`, `gota.audio`) + `gota/web/*` |
| **[Droplets](https://github.com/sacenox/droplets)** | **[Play Live](https://droplets.xonecas.io)** | 3D tabletop miniature Lemmings-inspired puzzle game (70+ Blood unit tests, 84–109 FPS) | 5 packages &amp; tools (`gota.math`, `gota.camera`, `gota.audio`, `gota.rig`, `gota.glb_tools`) |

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

1. **Pure Blood Runtime (`pkg/*`, `caps: []`):** Math, linear-memory render command encoding, SDF text layout, skeletal and GLB rig evaluation, spring-damped cameras, and deterministic audio cue scheduling compile cleanly for both `wasm32-unknown-unknown` and native tests with zero frame-loop heap churn.
2. **Native Blood Pipeline Tools (`tools/*`):** Pure-Blood CLI utilities convert TTF fonts into SDF atlases, optimize GLB pivots/buffers/textures, emit declarative Blood asset manifests, and master/QA WAV audio.
3. **Thin Browser Shell (`web/`):** Four zero-dependency ES modules handle WebGL2 GGX PBR rendering, 2048px PCF directional shadows, 16-bone GPU skinning, instancing, half-res bloom, ACES + FXAA, context-loss recovery, glTF 2.0/GLB loading, and Web Audio playback. Game rules, camera math, and UI layout never enter JS.

---

## 5-Minute Quickstart

### 1. Run Gota locally

Clone the repository and run the full workspace test suite:

```bash
git clone https://github.com/sacenox/gota.git
cd gota
./scripts/test-all.sh
```

Build and launch the interactive 3D sandbox:

```bash
cd examples/sandbox/game
blood build gota_sandbox --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o ../web/sandbox.wasm
cd ../../..
caddy file-server --root . --listen 127.0.0.1:4190
```

Open `http://127.0.0.1:4190/examples/sandbox/web/` to orbit, pan, zoom, and trigger audio cues on the procedural arterial-red drop scene.

### 2. Add Gota to a Blood game (pinned to `v0.5.0`)

Add the runtime packages you need with `blood pkg add`:

```bash
blood pkg add https://github.com/sacenox/gota.git --name gota.math    --tag v0.5.0 --path pkg/math
blood pkg add https://github.com/sacenox/gota.git --name gota.render  --tag v0.5.0 --path pkg/render
blood pkg add https://github.com/sacenox/gota.git --name gota.font    --tag v0.5.0 --path pkg/font
blood pkg add https://github.com/sacenox/gota.git --name gota.rig     --tag v0.5.0 --path pkg/rig
blood pkg add https://github.com/sacenox/gota.git --name gota.camera  --tag v0.5.0 --path pkg/camera
blood pkg add https://github.com/sacenox/gota.git --name gota.audio   --tag v0.5.0 --path pkg/audio
blood pkg add https://github.com/sacenox/gota.git --name gota.physics --tag v0.5.0 --path pkg/physics
blood pkg add https://github.com/sacenox/gota.git --name gota.vfx     --tag v0.5.0 --path pkg/vfx
blood pkg add https://github.com/sacenox/gota.git --name gota.input   --tag v0.5.0 --path pkg/input
```

Minimal `package.blood` targeting `wasm32-unknown-unknown` with pure `caps: []`:

```blood
Package {
    name: "my_game"
    src: "."
    entry: "my_game"
    caps: []
    ffi: Ffi { symbols: ["game_*"] }
    deps: [
        Dep { name: "gota.math",    source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.5.0", path: "pkg/math" } }
        Dep { name: "gota.render",  source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.5.0", path: "pkg/render" } }
        Dep { name: "gota.camera",  source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.5.0", path: "pkg/camera" } }
        Dep { name: "gota.audio",   source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.5.0", path: "pkg/audio" } }
        Dep { name: "gota.physics", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.5.0", path: "pkg/physics" } }
        Dep { name: "gota.vfx",     source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.5.0", path: "pkg/vfx" } }
        Dep { name: "gota.input",   source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.5.0", path: "pkg/input" } }
    ]
}
```

### 3. Sync the zero-dependency web shell &amp; boot

Copy `web/{audio,glb,gpu,shell}.js` into your game's `web/` directory (stamping `gota-web.json` with the exact Gota commit):

```bash
/path/to/gota/scripts/sync-web.sh ./web
```

Boot the WASM binary and optional custom GLSL hooks from your `web/main.js` (see [docs/shaders.md](docs/shaders.md)):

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

### 4. Profile GPU/CPU passes across Chromium &amp; Firefox

`scripts/bench.sh` measures per-pass WebGL2 GPU/CPU timings (`EXT_disjoint_timer_query_webgl2`), draw calls, and triangle counts using Node's built-in HTTP server and browser debugging protocols:

```bash
./scripts/bench.sh --help
./scripts/bench.sh --browser chromium --res 1280x720 --frames 30
./scripts/bench.sh --res 1920x1080,1280x720 --shots build/bench-shots --out build/bench.json
./scripts/bench.sh --dir ../my-game/web --query "?shot=0" --gpu swiftshader
```

---

## Package &amp; Tooling Matrix

### Runtime Packages (`pkg/*`, `caps: []`, WASM32 + Native)

| Package | Namespace | Capabilities &amp; Highlights |
| :--- | :--- | :--- |
| [`pkg/math`](pkg/math) | `gota.math` | `@repr(C)` `Vec3`, `Quat` (`quat_rotate`, `quat_slerp`, `quat_from_to`), `Affine`, `Mat4`, `Ray3`, AABB/plane/local-plane intersections, screen projection, easing, analytical critically damped `Spring` |
| [`pkg/render`](pkg/render) | `gota.render` | Zero-GC linear-memory `CmdWriter` (`emit_skybox`, `emit_point_lights`, `emit_outline_config`, `emit_sound_queue`, `emit_loop_bank`, `emit_world_bind_tex`, `push_ui_sprite`/`_rot`/`_nine_slice`, `push_ui_quad_rot`, `emit_ui_sprites` with `UI_FLAG_MULTIPLY`), `@repr(C)` `PointLight`, procedural `MeshBuilder` (`vert_uv`, `quad_uv`, `finish_uv`), `FLAG_VERTEX_ALPHA`, `FLAG_NO_DEPTH_WRITE`, generic `SHADING_PBR` / `SHADING_UNLIT` / `SHADING_CUSTOM_0..N` command ABI |
| [`pkg/font`](pkg/font) | `gota.font` | Data-driven `FontAtlas`, optional `TextStyle` drop shadow, SDF text measurement, axis-aligned and centered rotated (`emit_text_rot`, `emit_text_bytes_rot`) quad emission |
| [`pkg/rig`](pkg/rig) | `gota.rig` | `JointPose` + `eval_rig_fk`, zero-alloc GLB accessor reader, glTF skin/inverse-bind loader, single-parse `read_clip_from`, zero-copy `eval_pose_into`, slice-based `eval_pose_slices` / `blend_pose_slices`, TRS + morph-target clip sampler |
| [`pkg/camera`](pkg/camera) | `gota.camera` | `CameraPose`, `CameraOutput`, `OrbitCamera` (`wheel_pull`, `wheel_recenter`, asymmetric/zoom-coupled pan bounds), `IsoFollowCamera`, `@repr(C)` gravity-aware 3rd-person `ChaseOrbitCamera`, `@repr(C)` `FpsCamera` (strafe roll, view bob, recoil/land kick, orthonormal `basis`), origin-centered `make_viewmodel_camera`, texel-snapped `make_shadow_view` |
| [`pkg/audio`](pkg/audio) | `gota.audio` | `@derive(Copy)` `SoundQueue` (cooldowns, xorshift32 jitter, clean `merge_into`, stereo pan, 3D spatial `spatialize_3d` / `push_3d` with inverse-distance rolloff and rear damping, mute) + `LoopBank` (`LoopVoice`, up to 8 concurrent pitched/panned continuous loops) |
| [`pkg/physics`](pkg/physics) | `gota.physics` | 120 Hz `FixedClock`, `Aabb`, flat-array `Bvh` + slice-backed queries (`Bvh.counts`, `Bvh.export_into`, `Bvh.export_into_checked`, `bvh_query_aabb_slices`, `bvh_raycast_slices`, `bvh_cast_sphere_slices`, `bvh_cast_capsule_slices`, `step_sphere_slices`, `step_capsule_slices`), QuakeWorld-grade `@repr(C)` `CapsuleBody` FPS controller (air-strafe, bunnyhop, stair step-up, `ground_trace_height_slices`, `apply_radial_impulse`, `cast_segment_capsule`), `SurfaceTable`, `KinematicBox`, `TriggerVolume`, `GravityFrame`, and `SphereBody` Schornbaum impulse solver |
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
| [`web/shell.js`](web/shell.js) | Configurable `bootGame({ wasmUrl, ffiPrefix, manifestUrl, fontUrl, textures, audioCues, audioOptions, shaders, pointerLock, wantsPointerLock, onInit, assetOptions, onFrame, persistence, debugHooks })` with parallel multi-texture registry (`texId = 1..31`), physical scancode, conditional Pointer Lock (`wantsPointerLock(wasm, statePtr)` or `gota_wants_pointer_lock` auto-query with automatic release), and Gamepad forwarding |
| [`web/gpu.js`](web/gpu.js) | WebGL2 command executor: GGX PBR, dynamic multi-light (`CMD_POINT_LIGHTS` + `evalDynamicLights`), optional depth-discontinuity cel outlines (`CMD_OUTLINE_CONFIG`), atmospheric `CMD_SKYBOX`, 2048px PCF directional shadows, 16-bone skinning, instancing, textured + per-vertex alpha VFX meshes (`CMD_WORLD_BIND_TEX`, stride-12 UVs), rotated/9-slice/multiply 2D UI sprites (`CMD_UI_SPRITES`), `CMD_AUDIO_LOOPS`, half-res bloom, ACES + FXAA, context-loss recovery, custom shader hooks ([docs/shaders.md](docs/shaders.md)) |
| [`web/glb.js`](web/glb.js) | Standalone glTF 2.0 / GLB loader preserving rest TRS, local bounds, optional `TANGENT`, `doubleSided: "gltf" \| true \| false`, sRGB/linear mipmaps, `KHR_materials_transmission`, `KHR_materials_emissive_strength` |
| [`web/audio.js`](web/audio.js) | Config-driven `createAudioShell(cueFiles, { masterGain, debounceMs, autoPreload })` with upfront `OfflineAudioContext` decoding, gesture unlock, `DynamicsCompressorNode`, `playEvents` batch playback, continuous `updateLoops` with smooth ramp/pitch/pan, mute |
| [`scripts/test-all.sh`](scripts/test-all.sh) | Runs `blood test` across all `pkg/*`, `tools/*`, and `examples/sandbox/game` |
| [`scripts/baku.sh`](scripts/baku.sh) | Baku (`ba`) + Blood toolchain wrapper for procedural 3D modeling |
| [`scripts/shots.sh`](scripts/shots.sh) | Readiness-polled headless Chromium WebGL2 screenshot harness |
| [`scripts/bench.sh`](scripts/bench.sh) | Portable WebGL2 GPU/CPU pass-timing profiler for Chromium and Firefox |
| [`scripts/sync-web.sh`](scripts/sync-web.sh) | Syncs `web/{audio,glb,gpu,shell}.js` into a consuming game with a `gota-web.json` commit stamp |

---

## Contributing &amp; Roadmap

Gota grows toward a complete, modular, agent-native replacement for GUI-heavy 3D engines. Upcoming high-impact milestones include:

- **v0.6 Renderer Upgrades:** RGBA32F instanced pose-texture GPU skinning for crowds, split static/dynamic shadow cascades, and frustum culling in `gota.render`.
- **Upcoming Pure-Blood Packages (`caps: []`):** `gota.nav` and `gota.net`.

Explore the full plan and claim a milestone:

- **[ROADMAP.md](ROADMAP.md)** — Detailed architecture targets for upcoming packages and renderer features.
- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Dev setup, adding a `gota.*` package, working with coding agents via [AGENTS.md](AGENTS.md), and PR checklist.
- **[CHANGELOG.md](CHANGELOG.md)** — Release history (`v0.5.0`, `v0.4.0`, `v0.3.1`, `v0.3.0`, `v0.2.0`, `v0.1.0`).
- **[GitHub Discussions](https://github.com/sacenox/gota/discussions)** — Design proposals, showcases, and Blood game-dev Q&amp;A.

## License

MIT &mdash; see [LICENSE](LICENSE).
