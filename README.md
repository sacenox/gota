<p align="center">
  <img src="assets/gota.svg" alt="Gota" width="76" height="76">
</p>

<h1 align="center">Gota</h1>

<p align="center">
  Code-first, agent-native 3D game engine framework written in <strong>Blood</strong> (<code>0.0.28</code>) for WebAssembly and native targets, paired with a zero-dependency WebGL2 + Web Audio shell.
</p>

---

## Architecture

Gota splits every game along a clean declarative boundary:

1. **Pure Blood Runtime (`pkg/*`, `caps: []`):** Math, linear-memory render command encoding, SDF text layout, skeletal & GLB rig evaluation, spring-damped camera control, and deterministic audio cue scheduling compile together into a single LTO-optimized `wasm32-unknown-unknown` binary.
2. **Native Blood Pipeline Tools (`tools/*`):** Pure-Blood CLI generators and validators for TrueType-to-SDF font atlases, GLB pivot/bufferView/texture optimization + declarative manifest codegen, and WAV mastering + automated audio QA.
3. **Thin Browser Shell (`web/`):** Zero-dependency WebGL2 PBR renderer (GGX, 2048px PCF directional shadows, GPU skinning, instancing, half-res bloom, ACES + FXAA, context-loss recovery), glTF 2.0/GLB loader, and Web Audio playback with `DynamicsCompressorNode`.

## Packages

### Runtime (`pkg/*`, `caps: []`, WASM32 + Native)

| Package | Namespace | Purpose |
| :--- | :--- | :--- |
| `pkg/math` | `gota.math` | `@repr(C)` `Vec3`, `Quat`, `Affine`, `Mat4`, `Ray3`, AABB/plane/local-plane intersections, screen projection, easing, analytical critically damped `Spring` (`ZERO_SPRING`, `ONE_SPRING`) |
| `pkg/render` | `gota.render` | Zero-GC linear-memory `CmdWriter` (including `emit_sound_queue`), procedural `MeshBuilder`, generic `SHADING_PBR` / `SHADING_UNLIT` / `SHADING_CUSTOM_0..N` command ABI |
| `pkg/font` | `gota.font` | Data-driven `FontAtlas`, optional `TextStyle` drop shadow, SDF text measurement and quad emission |
| `pkg/rig` | `gota.rig` | `JointPose` + `eval_rig_fk`, zero-alloc GLB accessor reader, glTF skin/inverse-bind loader, single-parse `read_clip_from`, zero-copy `eval_pose_into`, TRS + morph-target clip sampler and cross-clip blender |
| `pkg/camera` | `gota.camera` | `CameraPose`, `CameraOutput`, const-constructible `OrbitCamera` (asymmetric & zoom-coupled pan bounds, configurable drag/wheel sensitivity), `IsoFollowCamera`, crane-arc transitions, texel-snapped `make_shadow_view` |
| `pkg/audio` | `gota.audio` | Zero-dependency `@derive(Copy)` `SoundQueue` (`EMPTY_SOUND_QUEUE`), `merge_into`, per-cue cooldowns, xorshift32 pitch/gain jitter, parameterized stereo pan, mute toggle, flat `[cue_id, vol, pitch, pan]` `write_out` |

### Native CLI Tools (`tools/*`)

| Package | Namespace | Purpose |
| :--- | :--- | :--- |
| `tools/font_gen` | `gota.font_gen` | Pure-Blood TTF parser & SDF atlas PNG + `pub const FONT_ATLAS: gota.font.FontAtlas` Blood code generator (`--ttf`, `--out-png`, `--out-blood`, `--namespace`, `--const`, `--cell`, `--em`, `--spread`, `--baseline`) |
| `tools/glb_tools` | `gota.glb_tools` | GLB binary R/W, Z-up→Y-up `pivots`, `pivots-pack` bufferView deduplication, configurable `optimize-textures`, declarative `gen-manifest` (`assets.json` → `manifest.json` + Blood `ASSET_*`/rig codegen) |
| `tools/sfx_qa` | `gota.sfx_qa` | Parameterized PCM-16 WAV encoder/decoder, `finalize_oneshot` mastering (DC removal, cosine fade, soft-clip, peak normalize), automated clip/NaN/click QA checker, and test click synthesis |

### Browser Shell (`web/`) & Scripts (`scripts/`)

| Path | Role |
| :--- | :--- |
| `web/shell.js` | Configurable `bootGame({ wasmUrl, ffiPrefix, manifestUrl, fontUrl, audioCues, audioOptions, shaders, onInit, assetOptions, onFrame, persistence, debugHooks })` |
| `web/gpu.js` | WebGL2 command executor with GGX PBR, 2048px PCF shadow map, 16-bone skinning, instancing, half-res bloom, ACES + FXAA, and custom shader hooks ([docs/shaders.md](docs/shaders.md)) |
| `web/glb.js` | Standalone glTF 2.0 / GLB loader preserving rest TRS, local bounds, optional `TANGENT`, `doubleSided: "gltf" \| true \| false`, sRGB/linear mipmaps, `KHR_materials_transmission`, `KHR_materials_emissive_strength` |
| `web/audio.js` | Config-driven `createAudioShell(cueFiles, { masterGain, debounceMs, autoPreload })` with upfront `OfflineAudioContext` decoding, gesture unlock, `DynamicsCompressorNode`, `playEvents` batch playback, smooth mute, stereo pan |
| `scripts/test-all.sh` | Runs `blood test` across all `pkg/*`, `tools/*`, and `examples/sandbox/game` |
| `scripts/baku.sh` | Baku (`ba`) + Blood toolchain wrapper |
| `scripts/shots.sh` | Readiness-polled headless Chromium WebGL2 screenshot harness |
| `scripts/bench.sh` | Portable WebGL2 GPU/CPU pass-timing profiler for Chromium and Firefox (`--help` for options) |
| `scripts/sync-web.sh` | Copies `web/{audio,glb,gpu,shell}.js` into a consuming game's web directory with a `gota-web.json` commit stamp |

## Games Built with Gota

Reference implementations built on Gota:

- **[Yendor](https://github.com/sacenox/yendor)** — *Blood-Moon Monolith*: a 3D Mignola-chiaroscuro Unix Rogue v5.4.4 port using all 6 `gota.{math,render,font,rig,camera,audio}` packages and the generic `gota/web` WebGL2/WebAudio shell.
- **[Droplets](https://github.com/sacenox/droplets)** ([play live](https://droplets.xonecas.io)) — a 3D tabletop miniature Lemmings-inspired puzzle game using `gota.{math,camera,audio,rig,glb_tools}`.

## Quickstart

Run the full test suite across all runtime packages, tools, and sandbox:

```bash
./scripts/test-all.sh
```

Build and run the sandbox example:

```bash
cd examples/sandbox/game
blood build gota_sandbox --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o ../web/sandbox.wasm
cd ../../..
caddy file-server --root . --listen 127.0.0.1:4190
```

Open `http://127.0.0.1:4190/examples/sandbox/web/` to orbit, zoom, and trigger audio cues on the procedural arterial-red drop studio scene.

## Benchmarking

`scripts/bench.sh` measures WebGL2 GPU/CPU timings, per-pass shader breakdowns (via `EXT_disjoint_timer_query_webgl2`), and draw/triangle counts across Chromium and Firefox using Node's built-in HTTP server and browser debugging protocols.

Inspect all CLI flags:

```bash
./scripts/bench.sh --help
```

Example invocations:

```bash
# Quick Chromium smoke run against examples/sandbox
./scripts/bench.sh --browser chromium --res 1280x720 --frames 30

# Full 1080p + 720p sweep across both browsers with JSON output and screenshots
./scripts/bench.sh --res 1920x1080,1280x720 --shots build/bench-shots --out build/bench.json

# Benchmark another game directory with a query string and software WebGL fallback
./scripts/bench.sh --dir ../my-game/web --query "?shot=0" --gpu swiftshader

# Benchmark an already-running local dev server
./scripts/bench.sh --url http://127.0.0.1:4190/examples/sandbox/web/ --browser chromium
```

## License

MIT — see [LICENSE](LICENSE).
