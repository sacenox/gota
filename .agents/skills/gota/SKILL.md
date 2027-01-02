---
name: gota
description: Build, port, test, and ship 2D and 3D games with the Gota engine in Blood 0.0.30 for WebAssembly (WebGL2, Web Audio, WebRTC) and native Linux/Windows 11 desktop. Use when creating or editing Gota game projects, 3D GLB assets, 2D sprite atlases, SDF fonts, `gota.*` packages, `shaders/*.glsl`, `web/*.js` shells, or multiplayer co-op lobbies. Do not use for non-game Blood apps or Blood compiler work.
---

# Gota

Code-first 2D and 3D game engine in Blood `0.0.30` targeting WebAssembly (`wasm32-unknown-unknown`) and native Linux and Windows 11 desktops.

- Delegate Blood syntax, ownership, effects, and `std` APIs to the `blood` skill or `blood guide`. Inspect exact Gota signatures with `blood map --sig 'gota.<pkg>.*'` instead of guessing.
- In Blood `0.0.30`, slices (`[T]`) and fixed arrays (`[T; N]`) use `.len`, while `Vec` and `String` (`str`) use `.len()`.
- Do not read all `references/*.md` upfront. Load only the 1 or 2 cookbooks needed for the active task from [Reference Cookbooks](#reference-cookbooks).

## Never Reach For -> Use Instead

| Never reach for | Use instead |
| :--- | :--- |
| Node, npm, Vite, Three.js, Pixi, React | Zero-dependency `web/{shell,gpu,glb,audio,net}.js` via `scripts/sync-web.sh` |
| HTML/CSS DOM gameplay HUD or JS game simulation | `gota.ui` and `gota.font` inside pure `caps: []` Blood `game/` |
| Editing `web/gpu.js` for custom materials or post-FX | Shared `shaders/*.glsl` via `bootGame({ shaders })`, `shaderFiles`, or `gen-manifest` + `shadersDir`, and native `ShaderHooks.load_dir` |
| Python or Node scripts for glTF conditioning, LODs, manifests, collision, pivots, textures, fonts, or WAV QA | `gota.glb_tools` (`normalize`, `lod`, pure-Blood `optimize-textures`), `gota.font_gen --strict`, `gota.sfx_qa`, `gota.audio.encode_wav_ima_adpcm` |
| Hand-rolling binary GLB 2.0 JSON/chunk serialization, PNG/JPEG/KTX2 codecs, or organic rock meshes in Blood | Pure `caps: []` `gota.gltf.GlbWriter`, `gota.gltf.{png,jpeg,bcn,ktx2,simplify}`, and `gota.world.SdfBuilder` (`sdf_mesh_to_glb`) |
| External ImageMagick (`magick`), BasisU, or Python (`bpy`, `scipy`, `numpy`) scripts for asset compression or procedural audio | Pure-Blood `glb_tools optimize-textures --format ktx2-bcn` (or `jpeg-png`), `gota.world.sdf_mesh`, optional `anomalyco/baku` (`ba`, [references/3d-assets.md](references/3d-assets.md)), or `anomalyco/blood-sound` ([references/audio-and-qa.md](references/audio-and-qa.md)) |
| `#00FF00` chroma-green sprite backgrounds or binary alpha erosion | Pure `#FFFFFF` white background, smooth analytical AA, `2048x2048` atlases, and `fix_alpha_edges` |
| `//` or `/* */` comments in `.blood`, `.js`, or `.sh` | Zero comments in code and scripts (required shebangs only) |
| Mocking graphics or networking to claim completion | Live high-res screenshot inspection, `LoopbackNet` `blood test`, and `scripts/bench.sh` |

## Dual-Target Project Layout & Contracts

Keep gameplay, math, physics, camera, UI layout, audio scheduling, and net protocol in one pure `caps: []` package under `game/`. Browser and native hosts execute the exact same `CmdWriter` binary stream (`cmd`, `data`, `idx`).

```text
my_game/
  workspace.blood          # game, native/vendor/gota/{window,gl,audio_out,native_host}, native
  game/                    # pure caps: [] simulation + WASM @export FFI
  native/                  # Linux & Windows 11 launcher
    vendor/gota/           # synced via scripts/sync-native.sh <dest> --tag v0.13.0
  web/                     # index.html, main.js, synced {audio,glb,gpu,net,shell}.js, assets/, shaders/
```

Scaffold a new external dual-target workspace with `./scripts/new-project.sh <dest> [--2d|--3d] [--tag v0.13.0 | --branch main | --rev <sha>]`, then run `blood pkg lock` inside `<dest>` before running `blood check`, `blood test`, or `blood build`.

### `State.new()` and `State.init()` Contract

Mark game `State` `@repr(C)` with fixed-capacity structs and zero heap churn in frame loops. Provide both constructors:

```blood
@repr(C)
pub struct State { pub elapsed: f32, pub uploaded: u32 }
pub fn State.new() -> State { let s = State { elapsed: 0.0, uploaded: 0 }; s.init(); s }
pub fn State.init(mut s: State) { s.elapsed = 0.0; s.uploaded = 0 }
@export("game_init")
pub fn game_init(mut s: State) { s.init() }
```

Browser WASM allocates zeroed linear memory and calls `${ffiPrefix}_init(mut s)` -> `s.init()`. Native desktop runners construct small `State` structs with `State.new()`, or heap-allocate multi-MB `State` structs with `gota.native_host.StateBox.alloc_zeroed<State>()` (requiring `@derive(Copy)` on `State` to satisfy `T: std.Copy + std.Storable`) to prevent Windows 1 MB / Linux 8 MB stack overflows.

### External `game/package.blood` & `web/main.js`

Pin pure `caps: []` packages to a release tag in `game/package.blood`:

```blood
Package {
    name: "my_game"
    src: "."
    entry: "my_game"
    caps: []
    ffi: Ffi { symbols: ["game_*"] }
    deps: [
        Dep { name: "gota.math",   source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.13.0", path: "pkg/math" }, caps: [] }
        Dep { name: "gota.render", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.13.0", path: "pkg/render" }, caps: [] }
        Dep { name: "gota.camera", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.13.0", path: "pkg/camera" }, caps: [] }
    ]
}
```

Keep `web/index.html` minimal (`<canvas id="view">`, `<p id="problem" role="alert" hidden>`, `<script type="module" src="main.js">`) and `web/main.js` to one `bootGame` call:

```js
import { bootGame } from './shell.js';
bootGame({
  wasmUrl: 'my_game.wasm',
  ffiPrefix: 'game',
  manifestUrl: 'assets/manifest.json',
  fontUrl: 'textures/font-sdf.png',
  shadersDir: 'shaders',
  audioCues: [null, 'audio/click.wav'],
  onProgress({ stage, ratio, label }) {
  },
});
```

Avoid browser `404` console noise for unused shader hooks by passing `shaders: { post_process: 'shaders/post_process.glsl' }`, passing `shadersDir: 'shaders', shaderFiles: ['post_process.glsl']`, or generating `manifest.json` with `glb_tools gen-manifest` (which records present `web/shaders/*.glsl` hooks under `"shaders"`). Pass optional `onProgress({ stage, loaded, total, bytesLoaded, bytesTotal, ratio, label })` to drive a page loader smoothly across `'wasm'`, `'shaders'`, `'font'`, `'assets'`, `'audio'`, and `'ready'`.

### Required & Optional WASM FFI Exports

Export these symbols with your `ffiPrefix` (default `"game"` in `bootGame({ wasmUrl, ffiPrefix })`):

- Required: `${ffiPrefix}_state_bytes() -> u32`, `${ffiPrefix}_cmd_capacity() -> u32`, `${ffiPrefix}_data_capacity() -> u32`, `${ffiPrefix}_idx_capacity() -> u32`, `${ffiPrefix}_init(mut s: State)`, `${ffiPrefix}_step(mut s: State, dt: f32, w: u32, h: u32, mut cmd: [u32], mut data: [f32], mut idx: [u32]) -> u32`
- Input & context-loss: `_reset_gpu_uploads(mut s)`, `_input_key(mut s, key_code: u32, mods: u32, down: u32, repeat: u32)` (ASCII `32..126` plus special codes `256..263`: arrows, Enter, Escape, Tab, Backspace), `_input_char(mut s, ascii_code: u32, down: u32)` (printable ASCII `32..126` forwarding into `InputState.on_ascii_key`; query `is_char_down`/`is_char_pressed` and clear via `end_frame()`), `_input_scancode(mut s, mask: u32, down: u32)` (`KEY_W..KEY_M`, `KEY_1..KEY_9`, `KEY_0`, `KEY_CTRL = 1 << 27`; read held/latched taps via `ctrl_down()`, `ctrl_pressed()`, `consume_pressed(KEY_1)`, or `take_pressed()`), `_input_pointer(mut s, kind: u32, x: f32, y: f32, button: u32, wheel: f32)` (`kind`: `1` move, `2` down, `3` up, `4` wheel), `_input_look(mut s, dx: f32, dy: f32)`, `_input_pointer_lock(mut s, locked: u32)`, `_input_gamepad(mut s, lx: f32, ly: f32, rx: f32, ry: f32, lt: f32, rt: f32, buttons: u32, connected: u32)`, `_wants_pointer_lock(s) -> u32`
- Networking: `_net_in_capacity`, `_net_out_capacity`, `_net_apply`, `_net_drain`

### `CmdWriter` Per-Frame Emit Order

Create a fresh `gota.render.CmdWriter.new()` every frame and return `w.cmd_len.to_u32()` from `step`:

1. Procedural mesh uploads (`MeshBuilder.finish` / `finish_uv`, once when `s.uploaded == 0` or per frame for dynamic VFX; reset `s.uploaded = 0` inside `_reset_gpu_uploads`).
2. Optional `emit_shadow_pass` (plus optional `emit_shadow_cascade_far` with `make_shadow_cascade_views` for a 2nd far cascade, and optional `emit_spot_shadow_pass` with `make_spot_light_vp` for up to 4 scissored 512px spot tiles), optional `emit_wind`, and optional `emit_msaa(4)` followed by shadow-casting mesh/asset draws (both backends pre-scan `CMD_CAMERA` before shadows so wind silhouettes and cached-instance LOD splits match the current frame).
3. `emit_clear` (ends any shadow pass and binds the HDR or MSAA scene FBO, clearing alpha to `0.0` for empty SSR mask).
4. Camera and lighting: `emit_camera` (or `emit_camera_2d`), `emit_skybox` or `emit_skybox_ext` (horizon exponent, drifting FBM clouds, haze, sun glow, or equirectangular `sky_tex_id` feeding both skybox and IBL), `emit_environment` (drives the 5-mip prefiltered IBL cubemap + Lagarde AO specular occlusion on GLBs, with grazing `specAO` attenuation for matte/foliage materials), optional `emit_fog_height`, optional `emit_custom_uniforms(slot, x, y, z, w)` (`uCustomParams[4]`), optional `emit_lighting_quality` (backlit foliage SSS, wet clearcoat boost, specular AA), optional `emit_terrain_splat` (4-layer `GL_TEXTURE_2D_ARRAY` triplanar cliffs), `emit_lights`, `emit_point_lights` (up to `32`; use `select_nearest_point_lights` for larger pools; or `emit_light2d_ambient`, `emit_point_lights_2d`), optional `emit_spot_lights` (up to `8` spots, `4` shadowed / volumetric), optional `emit_contact_shadows`, optional `emit_ssr`, optional `emit_motion_blur`.
5. Opaque world and GLB draws (`emit_world_bind_tex`, `emit_world_material`, `emit_draw_mesh`, `emit_draw_mesh_instances`, `emit_draw_asset`, `emit_draw_skinned_asset`, `emit_draw_asset_instanced`, `emit_draw_asset_instances_ext`, `emit_draw_asset_instanced_ext_masked`, `emit_upload_asset_instances` + `emit_draw_cached_instances` with vertex-shader wind/LOD, `emit_draw_skinned_instanced_asset[_ex]` up to `32` bones), optional projected world decals (`emit_draw_decals`, up to `128` OBBs with optional SSR wetness alpha), then alpha-blended or additive (`SRC_ALPHA, ONE`, optional `FLAG_SOFT_SPRITE`) VFX (or `SpriteBatch.flush`). GLB normal maps use exported `TANGENT` attributes automatically, `MASK` textures generate coverage-preserving alpha mips + `SAMPLE_ALPHA_TO_COVERAGE` on MSAA targets, and GLB textures sample with up to 8x anisotropic filtering.
6. Optional SSAO, pre-bloom screen-space passes, and world-lit FPS viewmodel pass: emit `emit_ssao_default()` (or `emit_ssao(strength, radius, bias)`) before `emit_clear_depth` so ground contact shadows capture world depth and skip viewmodel pixels; then emit `emit_clear_depth`, `emit_camera(make_viewmodel_camera_world(...))`, `emit_draw_asset(viewmodel_local_to_world(...))`. Contact shadows, volumetric spot cones, and depth-buffer SSR run in HDR right before bloom.
7. `emit_outline_config`, `emit_post_grade`, `emit_motion_blur`, and optional `emit_tonemap(TONEMAP_ACES | TONEMAP_AGX | TONEMAP_PBR_NEUTRAL)` strictly before `emit_post_process` (5-mip Jimenez bloom pyramid; first `emit_ui_quads` / `emit_ui_sprites` auto-triggers 2D/3D post-composite if `emit_post_process` did not run).
8. 2D UI overlay (`emit_ui_quads`, `emit_ui_sprites`) after post-processing.
9. Audio (`emit_audio_mute`, `emit_sound_queue`, `emit_loop_bank`) anywhere in the frame.

## Package Map, Tools & Ceilings

### 15 Pure Runtime Packages (`pkg/*`, `caps: []`, WASM32 + Native)

| Package | Role |
| :--- | :--- |
| `gota.math` | `Vec3`/`Mat4`/`Quat`, `project_screen_checked`, `RayHit` (`ray_hit_sphere`, `ray_hit_capsule`), AABB intersections, easing, springs |
| `gota.render` | `CmdWriter` (`stats`, `reset`, `alloc_indices`), `MeshBuilder`, 2D/3D/UI/audio opcodes `1..48`, 2-cascade shadows, height fog, `CMD_WIND`, `CMD_WORLD_MATERIAL`, `CMD_LIGHTING_QUALITY`, `CMD_TERRAIN_SPLAT` (`TerrainSplatConfig`, `MAT_FLAG_TERRAIN_SPLAT`), `CMD_SPOT_LIGHTS` / `CMD_SPOT_SHADOW_PASS` (`SpotLight`, `make_spot_light_vp`), `CMD_CONTACT_SHADOWS`, `CMD_SSR`, `CMD_MOTION_BLUR`, `CMD_DRAW_DECALS` (`DecalBox`, `DecalBox.from_trs`), `AssetInstanceExt`, cached GPU instance slots (`0..31`) + LOD, `CMD_MSAA`, `CMD_SKYBOX_EXT`, `CMD_CUSTOM_UNIFORMS`, `FLAG_SOFT_SPRITE`, `MeshInstance`, `SkinnedInstance` (16 or 32 bones), `select_nearest_point_lights` |
| `gota.sprite` | `SpriteBatch`, `Tilemap2D` autotiling, `Anim2D`, `DecalRing2D` |
| `gota.font` | SDF font measurement, optical `text_y_centered`, straight and rotated text |
| `gota.ui` | `UiRect` layout combinators, `UiPointer` (left/right/middle buttons), buttons, sliders, toggles, `TextInputState`, minimaps |
| `gota.rig` | Zero-alloc GLB GPU skinning (up to `32` joints), FK evaluation, auto-duration/looping clips, key decimation, reusable `PoseCacheHeader` (`pose_cache_*`), `.grig` loader |
| `gota.camera` | `Camera2D`, `OrbitCamera`, `IsoFollowCamera`, `ChaseOrbitCamera`, `FpsCamera` (`pose_with_offset`), viewmodels |
| `gota.audio` | Cooldown/jitter `SoundQueue`, 3D spatialization + distance lowpass (`air_absorption_cutoff`, `spatialize_3d_filtered`), dirty-checked `LoopBank`, pure `caps: []` PCM16/block-aligned (`encode_wav_ima_adpcm_loop[_exact]`) IMA-ADPCM WAV encoders |
| `gota.physics` | 120 Hz `FixedClock`, 2D tile/spatial-hash/CCD, 3D BVH, `.gcol` I/O, shared `HeightfieldHeader` terrain sampler/collider, sphere and FPS capsule |
| `gota.vfx` | Fixed-capacity `ParticlePool` (`512`), `RibbonTrail` (`64`, taper/distance-fade), `DecalPool` (`64`) with per-particle alpha/emissive, `FLAG_SOFT_SPRITE`, `emit_into`, and unified `SRC_ALPHA, ONE` additive HDR emissive |
| `gota.input` | Physical scancode bitmask (`KEY_W..KEY_0`, `KEY_CTRL`), generic ASCII bitset (`on_ascii_key`, `is_char_down`, `is_char_pressed`, `end_frame`), `ctrl_down`/`ctrl_pressed`, `consume_pressed(KEY_1)` tap latch, gamepad deadzone, Pointer Lock, coyote/jump timers |
| `gota.gltf` | Pure `.glb` parser (meshes, tangents, morphs, PBR materials incl. `KHR_materials_clearcoat` & `extras.gotaSubsurface`), `GlbWriter` (`finish_glb_checked`, full PBR/clearcoat/SSS textures, `TANGENT`/`compute_tangents`, `SamplerSpec`, skins, TRS clips), pure `caps: []` PNG/JPEG/BCn/KTX2 codecs (`encode_rgba_png`, `decode_rgba_png`, `encode_rgb_jpeg`, `decode_jpeg`, `encode_rgba_to_ktx2`, `decode_ktx2`, `decode_bcn_level_rgba`, `fix_alpha_edges_rgba_ex`, `derive_normal_map_sobel`, `pack_orm_map`, `resize_rgba_bilinear`), QEM mesh simplifier (`simplify_primitive`, `recompute_normals`), world-triangle extractor |
| `gota.net` | Transport-agnostic `NetInbox`/`NetOutbox`, unified `1400 B` unreliable MTU (`413`), `DeltaMask256`, `NetChunkAssembler` / `send_chunked`, `SnapshotRing`, `LoopbackNet` |
| `gota.nav` | Multi-level 3D convex-polygon NavMesh (`0.5 m` min cell), `.gnav` v1/v2 weighted areas (`NAV_AREA_TRAIL`/`BRIDGE`), funnel pathfinding, raycast, weighted flow fields, `NavObstacle` crowd steering |
| `gota.world` | 3D centripetal Catmull-Rom splines (`Spline3D`, arc-length LUT, banking, inside-only hairpin clamp), heightfield stamping (`SplineCorridor`, `BridgeCutout`, `TunnelEnvelope`, `Plateau`, `Basin`, `NoiseMask`) with barycentric chord clearance, cross-section extrusion (`profile_*`, concave ear-clipped caps), organic Surface Nets SDF sculpting (`SdfBuilder`, `sdf_mesh_to_primitive`, `sdf_mesh_to_glb`), and geotropic `AssetInstanceExt` placement/scatter |

### 4 Vendored Native Host Packages & 3 CLI Tools

| Package / Tool | Caps / Role |
| :--- | :--- |
| `gota.window` | `[.Env]` runtime-loaded Linux Wayland/X11/Headless and Windows 11 Win32 windowing, HiDPI, clipboard |
| `gota.gl` | `[.Env]` runtime-loaded EGL 1.5 / GLES 3.0 and Windows WGL OpenGL 3.3 Core with S3TC/RGTC compressed texture upload and ES 3.00 translator |
| `gota.audio_out` | `[.Fs, .Scheduler]` runtime-loaded PipeWire/PulseAudio, ALSA, WASAPI, Null mixer, PCM/IMA-ADPCM WAV codec |
| `gota.native_host` | `[.Env, .Fs, .Net, .Scheduler]` native `Renderer2D`/`Renderer3D` (`load_manifest_dir_host`, `set_asset_lods`, `upload_ktx2_texture`, `load_manifest_rigs`), `StateBox<T>`, `ShaderHooks` (`validate_shader_hooks_*_current_ctx`), `InputBridge`, `HostCli` (`--dump-every`, `--frames-dir`, `--stats-json`, `format_frame_stats_json_ext`), `validate_buffer_caps`, `NetTransport` |
| `gota.font_gen` | CLI generating R8 SDF `.png` + `.blood` `FontAtlas` from `.ttf` (`--strict` hairline guard) |
| `gota.glb_tools` | CLI for `info` (including KTX2/VRAM), `normalize`, `lod` (QEM + `"lods"` patching), pure-Blood `optimize-textures` (`jpeg-png` & `ktx2-bcn`), `collision`, `gen-manifest` (`--namespace`, `--prefix`, tri-state `double_sided`, explicit IDs, `"lods"`), `pivots`, `pivots-pack`, `rig` (`--fps`, `--key-tol`), `nav` (`--area-mask`, `--exclude-mask`, `--corridor-cost`) |
| `gota.sfx_qa` | CLI for WAV mastering/QA (`check [--loop] [--loop-prefix <p>] [--dir <d>] [--cues <manifest.json>]` with sparse `null`/explicit-id cues across PCM16/PCM24/f32/IMA-ADPCM, `synth-click`) |

### Verified Engine Ceilings

| Subsystem | Hard limits |
| :--- | :--- |
| Render buffers | `CMD_CAPACITY = 16384`, `DATA_CAPACITY = 262144`, `IDX_CAPACITY = 131072` |
| 3D slots & shadows | `64` procedural meshes (static or instanced via `MeshInstance`), `128` GLB assets (`0..127`; ID `0` works independently of texture slot `0`), `32` texture slots (`0` font/solid, `1..31` user), `32` persistent GPU instance slots (`0..31`), `32` 3D point lights (`select_nearest_point_lights` for larger pools), `8` spot lights (`4` shadowed with `512px` tiles in a lazy `1024px` atlas + volumetric cones), `128` projected world OBB decals, `32` skin/FK bones per pose (`16` or `32` via instanced `RGBA32F` palette on unit `7`), `4` morph targets, `4` custom `vec4` shader uniform slots (`uCustomParams[4]`), `12 / 16` max active texture units (`0..12`; `13..15` free), `217 / 224` worst-case `GLB3D_FS` fragment uniform vectors, `2048px` near shadow map + opt-in `2048px` far cascade (`emit_shadow_cascade_far`), hardware-clamped MSAA (`emit_msaa`), `0 B` extra VRAM when opcodes `41..48` stay unused (`~31.25 MB` peak at 1080p when all activate) |
| 2D slots | `32` 2D point lights, `2048` sprites per `SpriteBatch`, `4096` tilemap cells, `256` 2D decals |
| Nav, Audio, VFX & Net | `6` verts/nav poly, `8` flow-field goals, `0.5 m` min nav cell size (`256` max grid dim); `32` sound events, `64` sound cues, `8` loop voices, `512` particles, `64` ribbon points, `64` 3D decals, `8` net peers, `1400 B` unreliable MTU / `16384 B` reliable max (`24576 B` wire buffers), `256`-entity `DeltaMask256`, `32`-chunk `NetChunkAssembler` |

## Exact Commands

Game workspace commands (run inside your game repo; always run `blood pkg lock` after creating or updating `.Git` dependencies):

```bash
blood pkg lock && blood check && blood lint && blood test
blood build my_game --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o web/my_game.wasm && chmod 0644 web/my_game.wasm
blood build my_game_native.main --release -o build/my_game_native
blood build my_game_native.main --target windows-x64 --emit ir -o build/win-ir
```

Windows native build (PowerShell; use `build-windows.ps1` inside a `gota` checkout to build Gota's six demos):

```powershell
blood pkg lock && blood check
blood build my_game_native.main --release -o build\my_game_native.exe
pwsh -NoProfile -File scripts\build-windows.ps1 -OutDir build
```

Gota repo scripts and CLI tools (run from a `gota` checkout; pass paths to your external game files when running `blood run gota.<tool>.main`):

```bash
./scripts/test-all.sh && ./scripts/build.sh
./scripts/new-project.sh /path/to/my_game --3d --tag v0.13.0
./scripts/sync-web.sh /path/to/my_game/web --tag v0.13.0
./scripts/sync-native.sh /path/to/my_game --tag v0.13.0
blood run gota.glb_tools.main -- info web/assets/hero.glb
blood run gota.glb_tools.main -- normalize raw.glb -o web/assets/hero.glb --target-height 2.5 --ground bottom-center --forward +x --derive-pbr --max-tex 1024
blood run gota.glb_tools.main -- lod web/assets/hero.glb --ratios 0.4,0.15 --dists 40,110 --manifest-spec assets.json --asset HERO
blood run gota.glb_tools.main -- optimize-textures --format ktx2-bcn --max-dim 1024 --max-mr 512 web/assets/*.glb
blood run gota.glb_tools.main -- collision level.glb --out game/level_col.blood --out-bin web/assets/level.gcol --namespace my_game
blood run gota.glb_tools.main -- gen-manifest assets.json web/assets/manifest.json game/assets_gen.blood
blood run gota.glb_tools.main -- pivots-pack model.glb inspect.json
blood run gota.glb_tools.main -- rig hero.glb --out-bin web/assets/hero.grig --out-blood game/hero_rig.blood --namespace my_game --const HERO_RIG
blood run gota.glb_tools.main -- nav level.glb --out-bin web/assets/level.gnav --out-blood game/level_nav.blood --namespace my_game
blood run gota.font_gen.main -- --ttf font.ttf --out-png web/textures/font-sdf.png --out-blood game/font_data.blood --namespace my_game --strict
blood run gota.sfx_qa.main -- check web/audio/*.wav
blood run gota.sfx_qa.main -- check --loop web/audio/ambience.wav
./scripts/shots.sh examples/sandbox/web/ build/shot.png
./scripts/bench.sh --dir /path/to/my_game/web --res 1920x1080 --browser chromium --frames 30
```

## Pre-Push Anti-Slop Verification Gate

Run every gate before tagging or publishing a Gota game:

1. Capture live screenshots via `./scripts/shots.sh` or native `--display headless --dump-png` and inspect every PNG directly at high resolution. Confirm zero WebGL errors (`getError() == 0`), zero console errors, zero alpha halos, and crisp optical text centering.
2. Profile live frame times with `./scripts/bench.sh --res 1920x1080` and verify 60 FPS on target hardware.
3. Put only genuine live gameplay captures in `README.md`; never substitute concept art or offline renders for gameplay media.
4. Populate `<title>`, `<meta name="description">`, Open Graph tags, and favicon in `web/index.html`.
5. Keep docs in plain engineering prose with zero hype buzzwords and zero comments in `.blood`, `.js`, or `.sh`.

## Reference Cookbooks

| Task | Cookbook |
| :--- | :--- |
| 3D GLB assets, `glb_tools`, materials, instanced skinning, `gota.rig`, `gota.nav`, `gota.world`, optional `baku` | [references/3d-assets.md](references/3d-assets.md) |
| 2D `#FFFFFF` smooth-AA sprites, `fix_alpha_edges`, `gota.sprite`, `font_gen --strict`, `gota.ui` | [references/2d-sprites-ui.md](references/2d-sprites-ui.md) |
| Native Linux/Windows 11 vendoring, `HostCli`, `DisplayMode`, WGL 330 Core, shared `shaders/*.glsl` | [references/native-desktop.md](references/native-desktop.md) |
| Multiplayer `gota.net` bus, codecs, `LoopbackNet` tests, `web/net.js`, LAN codes, Steam seam | [references/multiplayer-net.md](references/multiplayer-net.md) |
| `SoundQueue`/`LoopBank`, WAV/IMA-ADPCM, `sfx_qa`, `blood-sound`, `shots.sh`/`bench.sh`, release checklist | [references/audio-and-qa.md](references/audio-and-qa.md) |
