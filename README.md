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
| `pkg/math` | `gota.math` | `@repr(C)` `Vec3`, `Quat`, `Affine`, `Mat4`, `Ray3`, AABB/plane intersections, screen projection, easing, analytical critically damped `Spring` |
| `pkg/render` | `gota.render` | Zero-GC linear-memory `CmdWriter`, procedural `MeshBuilder`, generic `SHADING_PBR` / `SHADING_UNLIT` / `SHADING_CUSTOM_0..N` command ABI |
| `pkg/font` | `gota.font` | Data-driven `FontAtlas`, optional `TextStyle` drop shadow, SDF text measurement and quad emission |
| `pkg/rig` | `gota.rig` | `JointPose` + `eval_rig_fk`, zero-alloc GLB accessor reader, glTF skin/inverse-bind loader, parameterized TRS + morph-target clip sampler and cross-clip blender |
| `pkg/camera` | `gota.camera` | `CameraPose`, `CameraOutput`, spring-damped pan/orbit/zoom controller, cursor-anchored wheel zoom, smooth crane-arc transitions, texel-snapped `make_shadow_view` |
| `pkg/audio` | `gota.audio` | Deterministic `SoundQueue` ring buffer, per-cue cooldowns, xorshift32 pitch/gain jitter, world-position stereo pan, mute toggle, `CmdWriter` drain |

### Native CLI Tools (`tools/*`)

| Package | Namespace | Purpose |
| :--- | :--- | :--- |
| `tools/font_gen` | `gota.font_gen` | Pure-Blood TTF parser & SDF atlas PNG + `gota.font.FontAtlas` Blood code generator (`--ttf`, `--out-png`, `--out-blood`, `--namespace`, `--cell`, `--em`, `--spread`) |
| `tools/glb_tools` | `gota.glb_tools` | GLB binary R/W, Z-up→Y-up `pivots`, `pivots-pack` bufferView deduplication, configurable `optimize-textures`, declarative `gen-manifest` (`assets.json` → `manifest.json` + Blood `ASSET_*`/rig codegen) |
| `tools/sfx_qa` | `gota.sfx_qa` | Parameterized PCM-16 WAV encoder/decoder, `finalize_oneshot` mastering (DC removal, cosine fade, soft-clip, peak normalize), automated clip/NaN/click QA checker, and test click synthesis |

### Browser Shell (`web/`) & Scripts (`scripts/`)

| Path | Role |
| :--- | :--- |
| `web/shell.js` | Configurable `bootGame({ wasmUrl, ffiPrefix, manifestUrl, fontUrl, audioCues, shaders, onFrame, persistence, debugHooks })` |
| `web/gpu.js` | WebGL2 command executor with GGX PBR, 2048px PCF shadow map, 16-bone skinning, instancing, half-res bloom, ACES + FXAA, optional custom shader hooks |
| `web/glb.js` | Standalone glTF 2.0 / GLB loader with manifest-driven `doubleSided`, sRGB/linear mipmaps, `KHR_materials_transmission`, `KHR_materials_emissive_strength` |
| `web/audio.js` | Config-driven `createAudioShell(cueFiles)` with gesture unlock, `DynamicsCompressorNode`, smooth mute, stereo pan, failed-cue tracking |
| `scripts/test-all.sh` | Runs `blood test` across all `pkg/*`, `tools/*`, and `examples/sandbox/game` |
| `scripts/art.sh` | Sandboxed headless `agy` 3D art-agent runner (defaults to `claude-opus-5-5-high`, read-only refs, git cleanliness guard) |
| `scripts/baku.sh` | Baku (`ba`) + Blood toolchain wrapper |
| `scripts/shots.sh` | Readiness-polled headless Chromium WebGL2 screenshot harness |
| `scripts/bench.sh` | Intel UHD 770 / NVIDIA GPU pass-timing profiler for Chromium and Firefox |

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

## License

MIT — see [LICENSE](LICENSE).
