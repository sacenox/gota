# Changelog

All notable changes to `sacenox/gota` appear in this file.

## [0.13.0] - 2027-01-02

### Added
- `pkg/render`, `web/gpu.js`, and `pkg/native_host` (#59, #61, #62, #70, #75): added outdoor photorealism and shader parity across WebGL2 and native hosts, including `CMD_WIND` (`34`) and `AssetInstanceExt` (`CMD_DRAW_ASSET_INSTANCED_EXT = 35`) with height-masked vertex wind, `emit_draw_asset_instanced_ext_masked` per-part `part_mask` filtering in main and shadow passes, persistent GPU instance cache slots (`CMD_UPLOAD_ASSET_INSTANCES = 36`, `CMD_DRAW_CACHED_INSTANCES = 37`) with distance culling and LOD switching, opt-in MSAA scene targets (`CMD_MSAA = 38`) with `SAMPLE_ALPHA_TO_COVERAGE` and coverage-preserving `MASK` alpha mips, `CMD_SKYBOX_EXT` (`39`) with FBM clouds, haze, and equirectangular `sky_tex_id` IBL baking, `CMD_CUSTOM_UNIFORMS` (`33`, `uCustomParams[4]`), `CMD_WORLD_MATERIAL` (`40`, `emit_world_material`), and `post_pbr.glsl` + `uEnvMap` support on `world3d` and `worldInst3d`.
- `pkg/render`, `pkg/rig`, and `tools/glb_tools` (#63): expanded GPU skinning from 16 to 32 bones (`MAX_SKIN_JOINTS = 32`, `SKINNED_POSE_STRIDE_32 = 512`, `emit_draw_skinned_instanced_asset_ex`), added reusable `PoseCacheHeader` (`pose_cache_*`) for sharing poses across shadow and main passes, and added configurable bake FPS (`--fps`) and keyframe decimation (`--key-tol`, `decimate_clip_wrap`).
- `pkg/gltf` and `tools/glb_tools` (#58, #65, #71, #76): added pure `caps: []` PNG codec (`encode_rgba_png`, `decode_rgba_png`) and image helpers (`fix_alpha_edges_rgba_ex`, `derive_normal_map_sobel`, `pack_orm_map`, `resize_rgba_bilinear`), expanded `GlbWriter` with full PBR texture slots, `SamplerSpec`, `compute_tangents`, `material_flags`, and fail-loud `finish_glb_checked`, added tri-state `double_sided: true | false | "gltf"` in `glb_tools gen-manifest`, and added `glb_tools info` inspecting `.glb` (including JSON-only GLBs) and `.grig` files.
- `pkg/physics` and `pkg/native_host` (#60): added shared `@repr(C)` `HeightfieldHeader` terrain sampler and capsule/ray collider (`heightfield.blood`) and heap-allocated `StateBox<T: std.Copy + std.Storable>` (`state_box.blood`) for multi-MB native game state.
- `pkg/audio`, `pkg/audio_out`, `web/audio.js`, and `tools/sfx_qa` (#64, #78): added per-voice distance lowpass filtering (`air_absorption_cutoff`, `spatialize_3d_filtered`, 5-float audio records), click-free priority voice stealing, block-aligned IMA-ADPCM loop encoders (`encode_wav_ima_adpcm_loop[_exact]`, `encode_wav_ima_adpcm_mono_loop[_exact]`), and `sfx_qa` sparse `--cues` (`null` holes, explicit `id` jumps, per-cue `loop`) and `--loop-prefix` mixed-bank checking.
- `pkg/nav` and `tools/glb_tools` (#66): added `.gnav` v2 weighted areas (`NAV_AREA_TRAIL`, `NAV_AREA_BRIDGE`), `--area-mask` / `--exclude-mask` / `--corridor-cost`, and narrow-bridge preservation across radius erosion.
- `pkg/input`, `pkg/ui`, `pkg/native_host`, and `web/shell.js` (#73): added generic printable ASCII key tracking (`InputState.on_ascii_key`, `is_char_down`, `is_char_pressed`, `end_frame`, `${ffiPrefix}_input_char`), plus right and middle button fields (`right_*`, `middle_*`) directly on `UiPointer`.
- `pkg/native_host`, `web/glb.js`, `web/shell.js`, and `scripts/sync-native.sh` (#57, #67, #72, #77): added `parse_asset_manifest_full`, `load_manifest_rigs` (`LoadedManifestRig`), `Renderer3D.load_manifest_dir_host`, `validate_manifest_expected_ids`, `summarize_manifest_load`, `wrap_manifest_error`, `format_gltf_error`, `format_frame_stats_json_ext`, `validate_shader_hooks_{2d,3d}_current_ctx`, `parse_shader_validate_cli`, `run_shader_validate_cli`, `loadGrig` + `bootGame({ onRig })`, `window.__gota.qa` telemetry, `readPixels` / `readPixelsPng` canonical readback (`scripts/shots.sh --readback`), deterministic `?frames=N` / `?time=T`, and `HostCli` `--dump-every` / `--frames-dir` / `--stats-json` + `validate_buffer_caps`.
- `pkg/vfx` (`caps: []`, #53): added per-particle alpha and emissive, `FLAG_SOFT_SPRITE`, `set_tex_id`, `emit_into`, and ribbon taper/distance-fade controls.

### Fixed
- `web/shell.js`, `pkg/camera`, `pkg/window`, and `pkg/native_host` (#52, #69, #73): stabilized Pointer Lock recapture and synthetic release handling, enabled `XkbSetDetectableAutoRepeat` on X11, preserved `xkb_state_key_get_one_sym` on Wayland while mapping shifted digit keysyms (`!@#$%^&*()`) in `InputBridge.map_keysym_to_mask`, cleared native ASCII state on `KeyUp` even while Ctrl/Alt/Super stay held, fixed `web/shell.js` `SHIFTED_DIGITS` off-by-one and physical `e.code` shifted punctuation release, and filtered `_input_char` to printable ASCII `32..126`.
- `web/gpu.js` and `pkg/native_host` (#53, #54, #55, #68, #74): unified `FLAG_ADDITIVE` to `SRC_ALPHA, ONE` across WebGL2 and native, attenuated grazing IBL specular (`specAO`) on high-roughness matte and `MASK` foliage materials, separated 3D (`GOTA_POST_3D`) and 2D (`GOTA_POST_2D`) post shaders with full 2D uniform parity (`uBloomTex`, `uPostParams`, `uPostGrade`, `uPostAnalog`, `uCustomParams[4]`), linked WebGL2 `post2d` lazily so 3D-only `uDepthTex` hooks boot cleanly, and honored `TextureOptions.clamp` across `Renderer3D` and `Renderer2D` (`Rgba8`, `SdfR8`, `MaskR8`).
- `tools/glb_tools`, `pkg/rig`, and `scripts/` (#56, #72): fixed `gen-manifest` shader discovery and `new-project.sh` `allow_ffi: true`, added `gota.rig` to `scripts/sync-native.sh` (7 pure deps), and preserved distinct missing-skin vs malformed-JSON diagnostics in `Skeleton.read_glb`.

### Changed
- `docs/`, `.agents/skills/gota/`, `pkg/gltf/README.md`, `README.md`, `ROADMAP.md`, and `examples/fps_starter` (#79): fixed `extras.gotaMaterialFlags` and `FLAG_ADDITIVE` (`SRC_ALPHA, ONE`) drift, documented `StateBox<T: std.Copy + std.Storable>` `@derive(Copy)`, `allow_ffi: true`, 2-cascade shadow order, texture wrap defaults, `HeightfieldHeader` row-major layout, standalone tool `.Git` deps, and all `v0.13.0` APIs, and bumped release tags and `examples/fps_starter` (`V0.13.0`).

## [0.12.0] - 2027-01-01

### Added
- `web/shell.js`, `web/glb.js`, `web/audio.js`, `tools/glb_tools`, and `pkg/native_host` (#50, #51): added the `bootGame` `onProgress` streaming stage and byte-progress callback (`wasm`, `shaders`, `font`, `assets`, `audio`, `ready`), plus zero-404 shader hook loading through explicit `shaders`, `shaderFiles`, `glb_tools gen-manifest` `"shaders"` discovery, and object-manifest parsing in `pkg/native_host/assets.blood`.
- `pkg/render`, `web/gpu.js`, and `pkg/native_host`: raised `MAX_POINT_LIGHTS` to `32` with `w.overflowed` overflow tracking and `select_nearest_point_lights`; added opt-in 2-cascade outdoor directional shadows (`CMD_SHADOW_CASCADE_FAR`, `make_shadow_cascade_views`, `emit_shadow_cascade_far`), opt-in height and aerial sky-horizon fog (`CMD_FOG_HEIGHT`, `emit_fog_height`), and instanced procedural meshes (`CMD_DRAW_MESH_INSTANCED`, `MeshInstance`, `emit_draw_mesh_instances`).
- `pkg/gltf` (`caps: []`): added pure-Blood `gota.gltf.GlbWriter` supporting static meshes, `COLOR_0` vertex colors, PBR metallic-roughness and emissive materials, `MASK` and `BLEND` alpha modes, embedded PNG textures, and skins with skeletal TRS animations.
- `pkg/nav` (`caps: []`): relaxed spatial grid cell sizes down to `0.5 m` and added 3D-layered `NavObstacle` crowd avoidance (`steer_crowd_agent_with_obstacles_slices`).
- `pkg/physics` (`caps: []`) and `tools/glb_tools`: added fail-loud `ColError.BufferTooSmall`, `load_col_bin_into`, and `Bvh.export_into_exact`, and emitted `COL_BIN_TRIS` and `COL_BIN_NODES` sizing constants from `glb_tools collision`.
- `pkg/input`, `pkg/window`, `pkg/native_host`, and `web/shell.js`: added physical `KEY_CTRL` (`ctrl_down`, `ctrl_pressed`) across Web, Linux X11/Wayland, Windows Win32, and `InputBridge`.
- `pkg/vfx` (`caps: []`): added opt-in `FLAG_ADDITIVE` blending and HDR emissive controls to `ParticlePool`, `RibbonTrail`, and `DecalPool`.
- `pkg/math` (`caps: []`): added `project_screen_checked`, `RayHit`, `ray_hit_sphere`, and `ray_hit_capsule`.
- `pkg/net` (`caps: []`), `pkg/native_host`, and `web/net.js`: added `DeltaMask256`, unified `1400 B` `NET_MAX_UNRELIABLE_BYTES` and `413` `ErrorRaised` MTU parity across `LoopbackNet`, native LAN UDP, and Web, and added zero-alloc `NetChunkAssembler` and `NetOutbox.send_chunked`.
- `pkg/native_host` and `scripts/new-project.sh`: added `parse_host_cli_ext`, `extra_flag_value`, and `has_extra_flag` for custom game flags alongside standard host flags, and added full 3D package dependencies to `scripts/new-project.sh --3d`.

### Fixed
- `web/gpu.js` and `pkg/native_host`: fixed WebGL2 `x >= 1024` SSAO FP16 coordinate collapse with `precision highp int;` and eliminated grazing-angle shadow acne using geometric normal receiver bias (`geoN`), slope-scaled bias, and `polygonOffset`.

### Changed
- `README.md`, `ROADMAP.md`, `SECURITY.md`, `docs/`, `.agents/skills/gota/`, and `examples/fps_starter`: synced documentation and skill cookbooks for all `v0.12.0` APIs, updated renderer ceilings (`32` 3D point lights, 2-cascade shadows), and bumped release tag references and `examples/fps_starter` (`V0.12.0`).

## [0.11.0] - 2027-01-01

### Added
- `pkg/nav` (`gota.nav`, `caps: []`) and `tools/glb_tools` (`nav`, #47): added the 14th pure runtime package for multi-level 3D convex-polygon navigation meshes, including A* and funnel pathfinding, partial paths, raycasts, multi-target flow fields, 3D layered crowd steering, `.gnav` binary encoding/decoding, flat `@repr(C)` zero-alloc WASM slice APIs (`load_nav_bin_into`, `*_slices`), and the `glb_tools nav` voxel baker preserving flat-layer elevation across ramp seams while emitting `.gnav` and `.blood` sizing constants.
- `pkg/render`, `web/gpu.js`, and `pkg/native_host` (#48): added instanced GPU skinning (`CMD_DRAW_SKINNED_INSTANCED`, `SkinnedInstance`, `write_skinned_pose`, `emit_draw_skinned_instanced_asset`) sampling a shared `RGBA32F` bone palette texture (`uBoneTex` on unit `7`) cached across shadow (`OPAQUE` and `MASK`) and main PBR passes on WebGL2, native Linux GLES 3.0+, and Windows 11 WGL 3.3+ Core, preserving baked GLB emissives while adding per-instance `em_boost` on instanced skinned and static draws.
- `pkg/rig` (`caps: []`) and `tools/glb_tools` (`rig`, #49): added automatic glTF clip duration detection (`list_clips`, `Skeleton.read_clip_auto`, `read_clip_by_index`), cyclic `SampleWrap.Loop` evaluation across wrap seams, the compact `.grig` binary format (`encode_rig_bin`, `load_rig_bin`), flat `@repr(C)` zero-alloc WASM loading and evaluation (`load_rig_bin_into`, `eval_flat_clip*`, `blend_flat_clips*`), and the `glb_tools rig` CLI subcommand emitting `.grig` and `.blood` clip and sizing constants.
- `scripts/shots.sh`: added `--query <qs>` matching `scripts/bench.sh --query` (stripping any leading `?` and appending to the served URL).

### Fixed
- `pkg/gl` and `pkg/native_host` (#46): saved and restored the active EGL or WGL context via `GlContext.save_current()`, `SavedGlContext.restore(...)`, and `GlContext.make_current()` so `validate_shader_hooks_2d` and `validate_shader_hooks_3d` (including `GLB_SKIN_INST3D_VS` validation) leave active host contexts intact.
- `tools/glb_tools`: resolved web-root-relative `.glb` paths (`parent(parent(manifest.json))` and absolute Windows paths) and printed stderr warnings for missing assets in `gen-manifest`, and formatted `RigError`, `GltfError`, and `ToolError` diagnostics cleanly on CLI failure.

### Changed
- `docs/`, `.agents/skills/gota/`, `README.md`, `ROADMAP.md`, `SECURITY.md`, and `examples/fps_starter`: decoupled `anomalyco/baku` (`ba`) as an optional external companion (removing `scripts/baku.sh` and making `3d-assets.md` tool-agnostic), documented `gota.nav`, instanced GPU skinning, `.grig` and flat `@repr(C)` WASM APIs, `skins[0].joints` parent-before-child topological ordering, and `scripts/shots.sh --query`, and bumped release tag references and `examples/fps_starter` (`V0.11.0`).

## [0.10.4] - 2027-01-01

### Changed
- `pkg/audio_out`, `pkg/native_host`, and `examples/`: dropped the `gota.audio` dependency and re-export shims from `pkg/audio_out` (restoring zero `gota.*` runtime dependencies while `pkg/audio` owns pure WAV encoding), moved `examples/sandbox`'s droplet hook into a shared `examples/sandbox/web/shaders/world_custom.glsl` loaded by both browser and native hosts, and migrated `examples/native_3d` and `examples/sandbox/native` onto shared `parse_host_cli` and `format_*_error` helpers from `pkg/native_host`.
- `scripts/sync-web.sh`, `scripts/sync-native.sh`, `scripts/new-project.sh`, and `examples/*/web/index.html`: deduplicated git archive and GitHub tarball fetch helpers in `sync-web.sh` and `sync-native.sh` and added standard `<meta name="description">`, `<noscript>`, and SVG favicon tags to all example and scaffold HTML entry pages.
- `README.md`, `docs/quickstart.md`, `assets/showcase-sandbox.png`, `docs/`, `pkg/*/README.md`, `examples/*/README.md`, `.github/ISSUE_TEMPLATE/`, and `.agents/skills/gota/`: tightened `README.md` to 98 lines by moving the cube walkthrough into `docs/quickstart.md`, refreshed `assets/showcase-sandbox.png` on Blood `0.0.30`, updated package/example docs and templates, and bumped `v0.10.4` tags and `examples/fps_starter` (`V0.10.4`).

### Removed
- `pkg/camera`, `pkg/native_host`, `pkg/window`, and `assets/`: removed 4 unused private symbols (`camctl_vec3_finite`, `fixed32_to_str`, `WL_POINTER_RELEASE`, `WL_KEYBOARD_RELEASE`) and 782 KB of unreferenced showcase PNGs (`assets/showcase-shudama-desk.png`, `assets/showcase-yendor-rip.png`).

## [0.10.3] - 2027-01-01

### Added
- `pkg/audio`, `pkg/audio_out`, `web/audio.js`, and `scripts/sync-native.sh`: moved `encode_wav_pcm16` and `encode_wav_ima_adpcm` into pure `caps: []` `pkg/audio/wav.blood`, added `encode_wav_ima_adpcm_mono(sample_rate, mono_samples)` for direct 1-channel mono IMA-ADPCM encoding, and added a built-in mono and stereo IMA-ADPCM (`0x0011`) decoder in `web/audio.js` alongside native `gota.audio_out.decode_wav`.
- `tools/sfx_qa`: decoded PCM16, PCM24, IEEE float32, and IMA-ADPCM (`0x0011`) WAVs directly and added `check --loop` cyclic wrap-seam click verification.
- `pkg/input`, `pkg/native_host`, and `web/shell.js`: added physical digit scancodes `KEY_1..KEY_9` and `KEY_0` across browser and native hosts, added sub-frame key tap latching (`InputState.pressed_mask`, `consume_pressed`, `take_pressed`, `clear_pressed`), and propagated `pressed_mask` through `InputBridge.sync_into` and `commit_from` without double-fires.
- `scripts/shots.sh`: added `--dir <web-dir>`, `--port <port>`, and `--out <out-png>` flags for external projects while keeping positional in-repo usage backwards-compatible, and failed loudly when the chosen port already has a listener on `127.0.0.1`.

### Changed
- `scripts/new-project.sh`: enriched `--2d` and `--3d` dual-target scaffolds with asset directory resolution (`Option` unwrapping), complete input/audio wiring, and release build helpers.
- `docs/boot-game.md`, `docs/api-render.md`, `docs/native-host.md`, `README.md`, `examples/fps_starter`, and `.agents/skills/gota/`: documented the optional `anomalyco/blood-sound` offline workflow (including `100.0` LUFS tolerance for short one-shots), `encode_wav_ima_adpcm_mono`, `sfx_qa --loop`, `consume_pressed`, `window.__gota.audioStats()` function usage, 2D and 3D `emit_post_grade` support, and `v0.10.3` tags.

## [0.10.2] - 2027-01-01

### Changed
- Migrated the workspace, all 13 pure `caps: []` runtime packages, all 4 native Linux/Windows 11 host packages (`window`, `gl`, `audio_out`, `native_host`), all 3 CLI tools (`font_gen`, `glb_tools`, `sfx_qa`), all WASM and native examples, `scripts/baku.sh`, documentation (`README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `docs/native-host.md`, `pkg/*/README.md`), and `.agents/skills/gota/` to Blood `0.0.30` (`#b47e811c` Linux, `#29ac5249` Windows 11). All packages compiled and passed cleanly under Blood `0.0.30` lent-local ownership diagnostics with zero runtime code changes.
- Updated HUD subtitles in `examples/sandbox/game/sandbox.blood` (`BLOOD 0.0.30`) and `examples/fps_starter/game/fps_starter.blood` (`V0.10.2`).

## [0.10.1] - 2027-01-01

### Added
- `scripts/new-project.sh`: added a self-contained dual-target external workspace scaffolder (`scripts/new-project.sh <dest> [--2d|--3d] [--tag vX.Y.Z | --branch <name> | --rev <sha>]`) generating `workspace.blood`, pure `caps: []` `game/` + tests, `native/` launcher using `parse_host_cli` + `preload_wav_cues` + `format_*_error` + `InputBridge.sync_into`, `web/` shell, and `scripts/build.sh`.
- `scripts/sync-native.sh` and `scripts/sync-web.sh`: added `--branch <name>` and `--rev <sha>` support alongside `--tag <vX.Y.Z>`; `sync-native.sh` now emits portable `.Git` dependencies by default when syncing untagged local checkouts (pass `--local-paths` explicitly for monorepo `.Path` dependencies).
- `pkg/native_host/host_util.blood`: added `PreloadedClip`, `preload_wav_cues`, non-failing `send_preloaded_cues` (decoding clips before opening the linear audio channel), `parse_host_cli`, and shared error formatters (`format_window_error`, `format_gl_error`, `format_audio_error`, `format_host_error`); updated `examples/native_2d/main.blood` to follow this launcher pattern.
- `tools/glb_tools/manifest.blood`: extended `gen-manifest` to parse referenced `.glb` files via `gota.gltf` and emit `pub const <ASSET_CONST>_PART_<NODE>: u32 = 1u32 << <idx>` bitmask constants matching exact GLB mesh-node order with identifier sanitization and duplicate disambiguation.
- `pkg/input/input.blood` and `pkg/native_host/input_bridge.blood`: added `InputState.consume_jump_pressed()` for direct jump-edge consumption without coyote timer arming, plus `InputBridge.sync_into` and `InputBridge.commit_from` for drift-free one-frame input synchronization.

### Fixed
- `web/gpu.js` and `pkg/native_host/shaders_3d.blood`: eliminated grazing-angle vertical SSAO wall striping across WebGL2, Native Linux GLES 3.0, and Windows 11 WGL 3.3 Core by declaring `precision highp sampler2D;` on depth-sampling shaders (preventing GLSL ES 3.00 `lowp` depth quantization), sampling exact full-resolution texel centers via `texelFetch`/`textureSize`, applying normal-offset sample origins (`min(0.015 + 0.003 * camDist, radius * 0.15)`), and scaling horizon bias by grazing angle (`1.0 / max(dot(N, V), 0.2)`) while preserving tight wall-floor and prop-floor contact shadows.
- `scripts/baku.sh`: auto-detects the Blood toolchain version `ba` expects (preferring Blood `0.0.28` when `ba` requires `0.0.28` while staying forward-compatible as `ba` advances).
- `tools/font_gen/main.blood`: changed defaults to `--cell 48 --em 34 --spread 2.5`, caught `FontGenError` in `main()`, and printed full hairline peak diagnostics (worst glyph codepoint/peak + concrete `--cell`/`--em`/`--spread` fix suggestion) to stderr before exiting non-zero under `--strict`.
- Hardening wave (`#21` to `#45`):
  - Pure runtime packages (`pkg/math`, `pkg/input`, `pkg/ui`, `pkg/font`, `pkg/rig`, `pkg/physics`, `pkg/sprite`, `pkg/vfx`, `pkg/audio`, `pkg/net`): rejected NaN/infinite inputs across look deltas, gamepad axes, timer steps, camera updates, and BVH/physics queries; hardened UI slider capture and `TextInputState` UTF-8/cursor handling; preserved rig matrix reflection signs and optical font centering bounds.
  - GLB parser and CLI tools (`pkg/gltf`, `tools/glb_tools`, `tools/font_gen`, `tools/sfx_qa`): validated TTF table bounds, GLB sparse accessor remapping, matrix-to-TRS pivot decomposition and rotation swizzle, collision schema aliases with unknown-key rejection, and JSON string escaping in `gen-manifest`.
  - Native host, audio, GL, and windowing (`pkg/gl`, `pkg/audio_out`, `pkg/window`, `pkg/native_host`): injected portable GLSL 330 Core `packHalf2x16`/`packSnorm2x16`/`packUnorm2x16` helpers on desktop WGL when referenced; resampled decoded audio clips to the active mixer rate; restored X11/Wayland cursor shape and visibility; emitted `MouseMove` before unmoved button and wheel events; hardened PNG/JPEG decoders against malformed dimensions/tables and hardened LAN `NetTransport` against oversized/unwelcomed peer floods.
  - Browser shell (`web/net.js`, `web/shell.js`): hardened WebSocket teardown, WebRTC fallback handling, and keyup chord tracking.
- `.agents/skills/gota/`, `docs/`, and `README.md`: documented `scripts/new-project.sh`, `scripts/baku.sh` Blood `0.0.28` selection, `font_gen --strict` defaults, `gen-manifest` `PART_*` bitmasks, `HostCli` + `preload_wav_cues` + `format_*_error`, `consume_jump_pressed`, `UiPointer` edge clearing, `ToggleResult.value`, compound `gota.ui` batch ordering, GLB asset IDs `0..127`, Baku `0600`/`doubleSided` export defaults, native `TextureOptions`, and `blood pkg lock` ordering.

## [0.10.0] - 2027-01-01

### Added
- `web/gpu.js`, `web/glb.js`, `pkg/gltf`, and `pkg/native_host` (#17): added a lazily updated 128px 5-mip GGX-prefiltered procedural environment cubemap (`uEnvMap`) driven automatically by `CMD_SKYBOX` and `CMD_ENVIRONMENT` (with sky panels, horizon silhouette contrast, sun highlight lobe, and ground bounce), Karis/Lazarov split-sum BRDF (`envBrdfApprox`), glTF `occlusionTexture` + `occlusionStrength` parsing (defaulting to ORM red channel), and Lagarde/de Rousiers physically-motivated specular AO (`specAO`) across WebGL2, Native Linux GLES 3.0+, and Native Windows 11 WGL 3.3 Core.
- `pkg/render`, `web/gpu.js`, and `pkg/native_host` (#18): added opt-in `CMD_SSAO` (`27`), `CmdWriter.emit_ssao(strength, radius, bias)`, and one-line `CmdWriter.emit_ssao_default()`, running a half-res 12-tap world-space horizon SSAO pass plus separable 7-tap depth-aware bilateral blur with HDR emissive protection and pre-`CLEAR_DEPTH` capture for FPS viewmodel isolation.
- `pkg/gl`, `pkg/native_host`, `web/glb.js`, and `web/gpu.js` (#19): wired exported glTF `TANGENT` (`VEC4`, attribute location `9`) vertex attributes across static, instanced, and skinned GLB shaders with automatic fallback to `dFdx`/`dFdy` cotangent frames when omitted; added `GL_TEXTURE_MAX_ANISOTROPY_EXT`, `GL_MAX_TEXTURE_MAX_ANISOTROPY_EXT`, `GL_NUM_EXTENSIONS`, `Gl.get_float`, `Gl.has_extension`, and `Gl.query_max_anisotropy` in `pkg/gl` and applied up to 8x anisotropic filtering to all mipmapped GLB textures on WebGL2 and native GLES/WGL.
- `pkg/render`, `web/gpu.js`, and `pkg/native_host` (#20): replaced single-radius bloom with a 5-mip Jimenez progressive bloom pyramid (13-tap Karis prefilter on mip 0 + 9-tap additive tent upsample), and added `CMD_TONEMAP` (`28`), `CmdWriter.emit_tonemap(mode)`, and selectable `TONEMAP_ACES` (`0`, default), `TONEMAP_AGX` (`1`, Blender AgX inset + 6th-order sigmoid + outset), and `TONEMAP_PBR_NEUTRAL` (`2`, Khronos PBR Neutral).
- `examples/fps_starter` and `examples/native_3d`: upgraded the shared pure-Blood lookdev scene with a chrome + `AO=0.25` recessed cavity pillar, SSAO ground contact shadows (`O` toggle), a MikkTSpace `TANGENT` normal-mapped oblique riveted armor plate, and ribbed `KHR_materials_emissive_strength = 4.2` thermal coils under AgX + 5-mip bloom (`M` tonemap cycle).
- `.agents/skills/gota/`, `docs/api-render.md`, `docs/shaders.md`, and `README.md`: documented all `v0.10.0` PBR lighting, SSAO, `TANGENT`, anisotropy, bloom pyramid, and tonemapping features plus explicit upstream `anomalyco/baku` bug warnings (`#712`, `#713`, `#714`) pointing to the maintained `https://github.com/sacenox/baku` fork.

## [0.9.3] - 2026-12-31

### Added
- `.agents/skills/gota/SKILL.md` and five self-contained cookbooks under `.agents/skills/gota/references/` (`3d-baku-assets.md`, `2d-sprites-ui.md`, `native-desktop.md`, `multiplayer-net.md`, `audio-and-qa.md`): added the built-in Gota Agent Skill covering Blood `0.0.29` dual-target project structure, anti-default-prior rules, verified package/tool ceilings, Baku (`ba`) 3D workflows, white-background smooth-AA 2D sprites and `gota.ui`, native Linux and Windows 11 builds, `gota.net` co-op networking, audio synthesis/QA, and pre-push visual verification.
- `README.md`: added the `## Agent Skill` section with `npx skills add sacenox/gota --skill gota` and companion pointers to the Blood and Baku skills, and updated inline tag examples to `v0.9.3`.

### Changed
- `AGENTS.md`: updated package counts to reflect all 13 pure `caps: []` runtime packages and 4 runtime-loaded native host packages, added `sync-web.sh`, `sync-native.sh`, `build-windows.ps1`, and `.agents/skills/gota/` references, and refreshed engine guardrails.

## [0.9.2] - 2026-12-31

### Added
- `scripts/build-windows.ps1` and `docs/native-host.md`: added a one-command Windows release build script for all five native `.exe` binaries (`native_triangle.exe`, `native_2d.exe`, `native_3d.exe`, `native_sandbox.exe`, and `native_coop_lobby.exe`) and documented `GOTA_OPENGL_DLL` and `PATH` Mesa lookup for headless VMs and CI runners.

### Fixed
- `pkg/gl` (`wgl.blood`, `sys.blood`, `package.blood`): resolved `GOTA_OPENGL_DLL`, exe-local `opengl32.dll`, and non-`System32` `PATH` `opengl32.dll` candidates via `SearchPathA` + `LoadLibraryExA(LOAD_WITH_ALTERED_SEARCH_PATH)` while preserving native hardware ICD loading on standard Windows PCs; kept process-lifetime `opengl32.dll`/`gdi32.dll`/`user32.dll` handles loaded on context teardown to prevent Mesa D3D12 ICD unload crashes (`0xc0000005`).
- `tools/glb_tools/manifest.blood`, `tools/font_gen/main.blood`, `tools/sfx_qa/main.blood`, and `examples/native_{triangle,2d,3d,sandbox}/main.blood`: replaced hardcoded `"/"` `parent_dir` splits with `std.path.parent` so Windows backslash paths create output directories reliably, and updated example CLI help strings to list `win32` and `wasapi`.
- `pkg/gl/gl_tests.blood`, `pkg/window/window_tests.blood`, `pkg/native_host/host_tests.blood`, and `tools/glb_tools/glb_tools_tests.blood`: made dynlib, backend resolution, desktop GL version checks, `LOCALAPPDATA` state-path checks, and JSON test fixture paths cross-platform so all 158 workspace tests pass natively on Windows 11 (`x86_64-pc-windows-msvc`) and Linux.

## [0.9.1] - 2026-12-31

### Added
- `pkg/window`, `pkg/gl`, `pkg/audio_out`, and `pkg/native_host` (#15, #16): added Win32 windowing with `DisplayMode` (`Windowed`, `Borderless`, `Fullscreen`), WGL OpenGL 3.3 Core context creation with automatic GLSL ES 3.00 to 330 Core shader translation, runtime-loaded shared-mode event-driven WASAPI audio output, `HostCli` display mode flags, `%LOCALAPPDATA%` state path resolution, and vendored test exclusion in `scripts/sync-native.sh`.

## [0.9.0] - 2026-12-31

### Added
- `pkg/net` (`gota.net`, `caps: []`, #12): added the 13th pure runtime package providing a transport-agnostic `@repr(C)` `NetInbox`/`NetOutbox` multiplayer binary bus with overflow guards, versioned wire framing (`encode_wire`/`decode_wire`), `ByteWriter`/`ByteReader`, `BitWriter`/`BitReader`, quantized transform codecs (`pack_vec3_quant`, 4-byte `pack_quat_smallest3`, 6-byte `pack_quat_smallest3_hi`, `pack_yaw_pitch`), `SnapshotHeader`/`DeltaMask`/`AckTracker`/`SnapshotRing` delta and join-in-progress resync framing, and deterministic in-memory `LoopbackNet` simulator with configurable latency, jitter, packet drop, and unreliable reordering.
- `pkg/ui` (`gota.ui`, `caps: []`, #12): added zero-heap `TextInputState` (`@repr(C)` fixed `[u8; 64]`, cursor movement, ASCII char input, backspace, paste, focus toggle, submit) and `render_text_input` room-code widget.
- `pkg/window` (`gota.window`, #12): added `Window.get_clipboard` and `Window.set_clipboard` supporting native X11 `CLIPBOARD` selection via runtime-loaded `libX11.so.6` and deterministic in-memory buffers on Headless and Wayland with zero new link-time `.so` dependencies.
- `web/net.js`, `web/shell.js`, and `scripts/sync-web.sh` (#12): added zero-dependency browser networking (`bootGame({ net })`) supporting WebRTC DataChannels (ordered reliable + unordered `maxRetransmits: 0` unreliable via WebSocket signaling), direct WebSocket room-relay fallback, same-browser `BroadcastChannel` local multi-tab testing, `?join=CODE` startup invite injection, and `navigator.clipboard` handoff; updated `scripts/sync-web.sh` to copy `net.js`.
- `pkg/native_host` (`net_transport.blood`, `host_util.blood`, `scripts/sync-native.sh`, #12): added pure-Blood `NetTransport` (`LanConfig`, `encode_lan_code`/`decode_lan_code`, non-blocking TCP reliable + UDP unreliable transport, heartbeat RTT measurement, host-disconnect detection, clipboard integration, and Steam Lobbies / Steam Networking Sockets drop-in seam), wired `--host`, `--join <CODE>`, `+connect_lobby <CODE>`, `--port <N>`, and `--name <NAME>` into `HostCli`, and updated `scripts/sync-native.sh` with `.Net` and `gota.net`.
- `examples/coop_lobby/` (#12): added a runnable dual WebAssembly + native Linux 2 to 4 player co-op Hub starter with a 4-player `LoopbackNet` unit test covering hosting, room-code/URL joins, reliable cosmetic sync, unreliable quantized movement with 10% drop, join-in-progress full resync, and host disconnect.
- `docs/api-net.md` (#12): added multiplayer reference covering `gota.net`, `web/net.js`, `NetTransport`, and the Steamworks integration seam; updated `README.md`, `ROADMAP.md`, `docs/boot-game.md`, and `docs/native-host.md`.

## [0.8.4] - 2026-12-31

### Changed
- Migrated the workspace, all 12 pure `caps: []` runtime packages, all 4 native Linux host packages (`window`, `gl`, `audio_out`, `native_host`), all 3 CLI tools (`font_gen`, `glb_tools`, `sfx_qa`), all WASM and native examples, `scripts/baku.sh`, and documentation (`README.md`, `CONTRIBUTING.md`, `ROADMAP.md`, `AGENTS.md`, `docs/native-host.md`, `pkg/*/README.md`) to Blood `0.0.29` (`#60aab0c7`).
- Updated `examples/sandbox/game/sandbox.blood` HUD subtitle to display Blood `0.0.29`.
- Cleared internal `unmarked_copy` and `manual_for_else` lint advice in `pkg/physics/capsule.blood` (`@derive(Copy)` on private `SlideMoveOut` and `for ... else` search loops) and `pkg/sprite/sprite.blood` (`SpriteBatch.sort`).

## [0.8.3] - 2026-12-31

### Added
- `scripts/sync-native.sh` and `scripts/sync-web.sh` (#13): added `scripts/sync-native.sh <dest> [--tag vX.Y.Z]` copying `pkg/{window,gl,audio_out,native_host}` into `<dest>/native/vendor/gota/` with `0644` permissions, rewriting `native_host/package.blood`'s pure `caps: []` dependencies to pinned `.Git` tags for external workspaces, and writing a `gota-native.json` version/commit stamp; updated `scripts/sync-web.sh` with `0644` permissions and `--tag vX.Y.Z` support via local `git archive` or GitHub tarball fallback.
- `pkg/native_host` (`shader_hooks.blood`) and `web/shell.js` / `web/gpu.js`: added `ShaderHooks.load_dir(dir)` loading optional `{world_custom,glb_pre_sample,glb_custom,post_pbr,post_process,sprite2d_custom}.glsl` files, `validate_shader_hooks_3d(hooks)` and `validate_shader_hooks_2d(hooks)` headless EGL GLSL validators, `bootGame({ shadersDir, shaderUrls })` parallel loader in `web/shell.js`, and `sprite2dCustomFs` support in `web/gpu.js`.
- `pkg/audio_out` (`wav.blood`): added pure-Blood IMA-ADPCM (`0x0011`, mono and stereo) WAV decoding and encoding (`encode_wav_ima_adpcm`) alongside `load_audio_file(path)` with `.mp3` to sibling `.wav` fallback.
- `pkg/render` (`render.blood`): added backwards-compatible `overflowed: bool = false` on `CmdWriter` and `MeshBuilder` (set on every bounds bailout) plus `MeshBuilder.finish_checked` and `MeshBuilder.finish_uv_checked`.
- `pkg/native_host` (`host_util.blood`, `png.blood`, `renderer_3d.blood`): added opt-in `HostCli.parse`, `HostCli.usage`, `resolve_asset_dir`, `load_wav_cues`, `dump_framebuffer_png`, and `xdg_state_path`; ported `fix_alpha_edges_rgba` for straight-alpha and normal-map uploads in `Renderer2D` and `Renderer3D`; added `Renderer3D.load_manifest_dir_with(..., default_ds)`.
- `pkg/native_host` (`input_bridge.blood`): added right and middle mouse button tracking (`right_*`, `middle_*`), `MOD_CTRL | MOD_ALT | MOD_SUPER` scancode guards matching `web/shell.js`, and `keysym_to_ascii(keycode, mods)`.
- `pkg/window` (`wayland_proto.blood`, `wayland.blood`, `headless.blood`, `window.blood`): wired Wayland HiDPI scaling (`wl_output.scale`, `wl_surface.preferred_buffer_scale`, `wp_fractional_scale_v1`, `wp_viewporter`) into `Window.scale()`, `Window.fb_width()`, `Window.fb_height()`, and pointer coordinates.
- `tools/font_gen` (`main.blood`): added hairline SDF glyph detection (`HAIRLINE_SDF_MIN_PEAK = 180`, `find_hairline_glyphs`), stderr warnings on printable ASCII glyphs (`33..126`) below peak `180`, and `--strict` failure mode.
- `docs/native-host.md`, `docs/api-gltf-tools.md`, `docs/boot-game.md`, `README.md`, and `ROADMAP.md`: documented the `v0.8.x` native Linux host, dual-target `State.new()` / `State.init()` convention, `gota.gltf`, `.gcol` binary collision, `glb_tools`, and upcoming `v0.9` / `v0.10` roadmap milestones.

### Fixed
- `pkg/native_host` (`assets.blood`): tracked explicit `id` presence in `parse_asset_manifest` via `el.opt_field("id")` so assets with `id: 0` load cleanly instead of dropping silently.
- `web/gpu.js` and `pkg/native_host` (`shaders_3d.blood`): scaled `CMD_OUTLINE_CONFIG` depth sample step by `max(1.0, uResolution.y / 720.0)` for resolution-consistent ink outlines across WebGL2 and native.
- `tools/glb_tools` (`glb.blood`, `collision.blood`, `manifest.blood`, `pivots.blood`, `textures.blood`, #14): replaced `std.sys.Fs.write`, `std.sys.write_text`, and `std.sys.Fs.write_atomic` output writes with atomic `write_readable_bytes` / `write_readable_text` (`0644`) so generated `.blood`, `.gcol`, `manifest.json`, and `.glb` outputs ship world-readable for static web servers.
- `pkg/physics` (`physics2d.blood`): annotated `spatial_bucket` with `@overflow(wrap)` to clear `unchecked_hash_mul` lint warnings.

## [0.8.2] - 2026-12-31

### Added
- `pkg/gl` (`constants.blood`, `sys.blood`, `gles3.blood`): added 3D texture constants and methods (`GL_TEXTURE_3D`, `GL_TEXTURE_WRAP_R`, `GL_TEXTURE8`..`GL_TEXTURE15`, `Gl.tex_storage_3d`, `Gl.tex_sub_image_3d`, `Gl.tex_sub_image_3d_rgba8`), hardware shadow sampler objects (`GL_TEXTURE_COMPARE_MODE`, `GL_TEXTURE_COMPARE_FUNC`, `GL_COMPARE_REF_TO_TEXTURE`, `Gl.gen_sampler`, `Gl.delete_sampler`, `Gl.bind_sampler`, `Gl.sampler_parameter_i`), float texture uploads (`GL_RGBA32F`, `GL_R32F`, `Gl.tex_image_2d_rgba32f`, `Gl.tex_sub_image_2d_rgba32f`), and mid-frame framebuffer operations (`Gl.copy_tex_sub_image_2d`, `Gl.invalidate_framebuffer`) alongside headless EGL verification of depth `blit_framebuffer` and `Gl.color_mask`.
- `pkg/gltf` (`types.blood`, `parser.blood`): extended pure `caps: []` `Primitive` parsing with optional `TANGENT` (`VEC4`, `tangents`, `has_tangents`), `POSITION` accessor `min`/`max` bounds (`min`, `max`, `has_bounds`, computing exact bounds from vertex positions when omitted in JSON), and morph target `POSITION`/`NORMAL` deltas (`MorphTarget`, `morph_targets`).
- `pkg/native_host` (`jpeg.blood`, `png.blood`, `assets.blood`, `executor.blood`, `renderer_3d.blood`): added pure-Blood baseline 8-bit JPEG (`SOF0`) decoder `decode_jpeg` (4:4:4, 4:2:2, 4:2:0 YCbCr, grayscale, DRI restart intervals, Huffman tables, dequantization, integer 8x8 IDCT, RGBA8 output), `HostError.MalformedJpeg`, and unified `decode_image` auto-detecting PNG (`89 50 4E 47`) vs JPEG (`FF D8`) across GLB and texture uploads with zero `libjpeg` dependency.
- `pkg/window` (`types.blood`, `sys.blood`, `x11.blood`, `wayland_proto.blood`, `wayland.blood`, `headless.blood`, `window.blood`): added `CursorShape` (`Default`, `Pointer`, `Grabbing`), `Window.cursor_shape`, and `Window.set_cursor_shape` using runtime-loaded `XCreateFontCursor` (`XC_left_ptr`/`XC_hand2`/`XC_fleur`) + `XDefineCursor` on X11, optional `wp_cursor_shape_manager_v1` on Wayland, and state tracking on Headless with zero new link-time dependencies.

## [0.8.1] - 2026-12-31

### Added
- `pkg/gltf` (`triangles.blood`, #10): added pure `caps: []` `GltfTriangle`, `transform_point_mat4`, `extract_world_triangles(doc, root_xform)`, and `extract_world_triangle_coords(doc, root_xform)` to extract world-space mesh triangles with node hierarchy transforms, negative-scale winding preservation, and degenerate face filtering.
- `pkg/physics` (`collision_io.blood`, #10): added pure `caps: []` `push_flat_triangles(coords, surface_id, body_id, mut tris)`, `encode_collision_bin(tris)`, and `load_collision_bin(bytes, mut tris)` for compact `.gcol` binary collision loading into `Bvh.build` / `Bvh.export_into`.
- `tools/glb_tools` (`collision.blood`, #10): added `glb_tools collision <input.glb|scene.json> --out <out.blood> [--out-bin <out.gcol>] [--scale S] [--surface-id N] [--namespace NS]` supporting single GLB files and JSON scene instance lists, emitting zero-comment `caps: []` Blood modules (`COLLISION_TRI_COUNT`, `COLLISION_BVH_NODE_COUNT`, `push_collision_tris`) and optional `.gcol` binaries.
- `pkg/camera` (`fps_camera.blood`, #11): added `viewmodel_point_to_world_ray(world_cam, vm_cam, vm_world_point) -> (Vec3, Vec3)` and `viewmodel_muzzle_to_world(world_cam, vm_cam, vm_local_point, world_depth) -> Vec3` to map viewmodel-local muzzle points onto screen-aligned world camera rays across differing viewmodel and world FOVs.
- `pkg/native_host` (`shader_hooks.blood`): added `ShaderHooks` (`world_custom_fs`, `glb_pre_sample_fs`, `glb_custom_fs`, `post_pbr_hook`, `post_process_fs`, `sprite2d_custom_fs`), `Renderer3D.create_with_shaders`, `Renderer2D.create_with_shaders`, `vIsSkinned` varyings across GLB vertex shaders, and `uResolution`/`uTime`/`uExposure`/`uVignette` uniforms in `postComposite` for 1:1 parity with `web/gpu.js`.
- `examples/sandbox/native/` (`gota_native_sandbox`): added native Linux desktop launcher running `examples/sandbox/game`'s exact `caps: []` `gota_sandbox` simulation with its custom `world_custom_fs` droplet shader hook, SDF HUD, and click audio cue across Wayland, X11, and Headless EGL.

## [0.8.0] - 2026-12-31

### Added
- `pkg/window` (`gota.window`): standalone Linux windowing package loading `libwayland-client.so.0`, `libwayland-egl.so.1`, `libxkbcommon.so.0`, `libX11.so.6`, and `libXi.so.6` strictly at runtime via `dlopen`/`dlsym` and `@indirect fn`. Supports Wayland (`xdg-shell`, relative pointer, pointer constraints), X11 (`XInput2` raw motion pointer capture), and Headless backends with `BLOOD_DISPLAY` selection and zero link-time OS `.so` dependencies.
- `pkg/gl` (`gota.gl`): standalone EGL 1.5 context manager (`libEGL.so.1`) and dynamic GLES 3.0 proc loader (`eglGetProcAddress` with `libGLESv2.so.2` fallback) supporting Wayland, X11, and surfaceless/headless rendering, shared `#version 300 es` shaders, FBOs, and `glReadPixels`.
- `pkg/audio_out` (`gota.audio_out`): standalone runtime-loaded Linux audio driver supporting PipeWire/PulseAudio (`libpulse-simple.so.0`), ALSA (`libasound.so.2`), and Null output, paired with a pure-Blood WAV decoder (PCM16 and IEEE float32) and a background `std.tasks.PoolTasks` software mixer (polyphonic one-shots, looping tracks, stereo pan, click-free mute ramp, soft clipping).
- `pkg/gltf` (`gota.gltf`, `caps: []`): standalone pure-Blood binary glTF 2.0 (`.glb`) parser extracting meshes, primitives, accessors, node transforms, skins, PBR materials (`OPAQUE`, `MASK`, `BLEND`, `KHR_materials_transmission`, `KHR_materials_emissive_strength`), and embedded PNG/JPEG bytes.
- `pkg/native_host` (`gota.native_host`): native Linux `CmdWriter` executor (`Renderer2D`, `Renderer3D`, `InputBridge`, pure-Blood PNG codec, GLB/manifest GPU uploader) running the exact 2D, 3D PBR, 2048px shadow map (`MASK` cutout shadows), skybox, environment, fog, post-process, SDF/9-slice UI, and audio command stream emitted by pure `caps: []` `gota` games using shared `#version 300 es` shaders matching `web/gpu.js`.
- `examples/native_triangle/`, `examples/native_2d/`, and `examples/native_3d/`: native Linux binaries exercising EGL/GLES 3.0, 2D normal-mapped lighting with live PipeWire audio, and `examples/fps_starter`'s exact pure `caps: []` `gota_fps_starter` 3D FPS scene across Wayland, X11, and Headless at 1080p.

## [0.7.0] - 2026-12-31

### Added
- `gota.render` & `web/gpu.js` (`CMD_ENVIRONMENT = 25` & `CMD_SKYBOX` Environment Coupling, #4): added `CmdWriter.emit_environment(mut cmd, mut data, key_rgb, sky_ambient_rgb, ground_ambient_rgb, fog_rgb, env_spec_strength)` and wired `uKeyColor`, `uSkyAmbientColor`, `uGroundAmbientColor`, `uFogColorDensity`, `uEnvZenith`, `uEnvHorizon`, `uEnvNadir`, and `uEnvSpecStrength` across `world3d` and `glb*` shaders. `CMD_SKYBOX` now also drives GLB `envRadiance` sky reflections and default fog color when `CMD_ENVIRONMENT` does not override them.
- `gota.render` & `web/gpu.js` (`CMD_POST_GRADE = 26` & `postProcessFs` Full-Screen 3D Post Hook, #3): added `CmdWriter.emit_post_grade(mut cmd, mut data, grain_strength, chromatic_strength, saturation, contrast, tint_r, tint_g, tint_b)` (defaulting to zero-effect identity each frame) and the `bootGame({ shaders: { postProcessFs } })` hook executing in `postComposite` with `color`, `vUv`, `uTime`, `uResolution`, `uExposure`, `uVignette`, `uPostGrade`, `uPostAnalog`, and scene/bloom/depth textures available.
- `gota.camera` (`make_viewmodel_camera_world`, `viewmodel_local_to_world`, `FpsCamera.viewmodel_pose`, #7): added world-space viewmodel camera and transform helpers so first-person weapons render with identical clip-space framing while evaluating directional, hemisphere, shadow, reflection, and `CMD_POINT_LIGHTS` lighting at the player's actual world position and orientation.
- API Reference Docs & `examples/fps_starter/` (#9): added code-verified reference pages (`docs/api-render.md`, `docs/api-camera.md`, `docs/api-ui-vfx.md`, `docs/boot-game.md`), `scripts/build.sh`, and runnable `examples/fps_starter/` (with pure-Blood GLB generator `examples/fps_starter/gen_assets`) demonstrating `FpsCamera`, world-lit viewmodels, masked-shadow & matte-blend GLBs, `CMD_SKYBOX` + `CMD_ENVIRONMENT`, exponential fog, `CMD_POST_GRADE` + `postProcessFs`, and `gota.ui` HUD widgets.

### Fixed
- `web/gpu.js` (`emit_camera` `fog_density` & `exposure`, #2): wired `fog_density` across `world3d` and `glb*` shaders via `applyFog` (`1 - exp(-fog_density * dist)`, untouched when `<= 0.0`) blending toward `CMD_ENVIRONMENT` fog RGB or `CMD_SKYBOX` horizon RGB, and multiplied `camExposure * postExposure` in `postComposite` (`camExposure` defaults to `1.0` when `<= 0.0`).
- `web/glb.js` & `web/gpu.js` (GLB `alphaMode: "BLEND"` Standard PBR, #5): restricted the transmissive Fresnel glass shader branch to materials declaring `KHR_materials_transmission` (`transmissionFactor > 0.0`); standard glTF 2.0 `alphaMode: "BLEND"` materials now render through full Cook-Torrance GGX PBR honoring `metallicFactor`, `roughnessFactor`, and `baseColorFactor.a` with zero forced Fresnel glass rim.
- `web/gpu.js` (GLB `alphaMode: "MASK"` Shadow Pass Cutouts, #6): added alpha-tested shadow shaders (`shadowMaskStatic`, `shadowMaskInst`, `shadowMaskSkin`) passing UVs and sampling `uBaseMap` to discard fragments below `alphaCutoff` while preserving the fast unmasked shadow path for opaque geometry and respecting `doubleSided`.
- `docs/shaders.md` (Premultiplied Alpha & `v0.7.0` Contract, #8): updated `docs/shaders.md` to match the `v0.6.1+` decode-time premultiplied-alpha default (`premultiplyAlpha: 'premultiply'`), document per-texture opt-outs (`premultiplyAlpha: false`, `normal: true`, `fixAlphaEdges`), and document all `v0.7.0` hooks, uniforms, and GLB alpha/shadow behaviors.

## [0.6.1] - 2026-12-31

### Added
- `gota.render` & `web/gpu.js` (`CMD_AUDIO_MUTE` & 2D Sprite Orientation Flags): added `CMD_AUDIO_MUTE` (`24`) and `CmdWriter.emit_audio_mute(mut cmd, muted)` wired directly to idempotent `audio.setMuted(muted)` in `web/gpu.js` / `web/audio.js` so `[M]` immediately silences active SFX and loops with zero custom JS glue. Added `SPRITE_FLAG_FLIP_H` (`16`), `SPRITE_FLAG_FLIP_V` (`32`), and `SPRITE_FLAG_TRANSPOSE` (`64`) across `gota.render`, `gota.sprite`, and `web/gpu.js`.
- `gota.sprite` (`pkg/sprite`): added declarative `SpriteItem.with_flip(flip_h, flip_v)`, packed tile orientation constants (`TILE_ID_MASK`, `TILE_FLIP_H`, `TILE_FLIP_V`, `TILE_TRANSPOSE`, `TILE_ROT_90`, `TILE_ROT_180`, `TILE_ROT_270`) and helpers (`tile_pack`, `tile_id`, `tile_flags`, `tile_xform_to_sprite_flags`), 8-bit autotiling (`AUTOTILE_NE`/`SE`/`SW`/`NW`, `autotile_mask8`), 4-bit canonical shape + rotation solver (`TILE_SHAPE_*`, `autotile4_shape_xform`), backwards-compatible `TileAtlasDesc.uv_inset: f32 = 0.0` + `half_texel_inset`, exact shared tile edge coordinates in `emit_tilemap_visible`, and in-place `Tilemap2D.reset`.
- `gota.camera` (`camera2d.blood`): added `Camera2D.screen_to_world_virtual(sx, sy, vp_w, vp_h, virt_w, virt_h)` to map physical canvas pointer coordinates cleanly into virtual 2D viewports with zero aim drift.
- `gota.physics` (`physics2d.blood`): added in-place `TileGrid2D.reset` and `SpatialHash2D.reset` avoiding large stack copies.
- `gota.ui` (`pkg/ui`): added `@repr(C)` `UiDragState` (`EMPTY_UI_DRAG_STATE`, `new`, `clear`, `is_active`, `update`) + `draw_slider_captured` for persistent off-rect slider dragging, and backwards-compatible `UiTheme.toggle_off_text: UiColor = DEFAULT_TOGGLE_OFF_TEXT` for crisp high-contrast `OFF` toggle badges.

### Fixed
- `web/gpu.js` & `web/shell.js` (Zero-Halo Premultiplied Alpha, Device-Pixel Snap, Highlight Rolloff, Shadow Pre-Pass): switched default RGBA texture uploads to decode-time premultiplied alpha (`createImageBitmap({ premultiplyAlpha: 'premultiply' })`) with `ONE, ONE_MINUS_SRC_ALPHA` blending in `SPRITE2D_FS`, `SPRITE2D_SHADOW_FS`, and `UI2D_FS`, plus straight-alpha edge-bleed cleanup (`fixAlphaEdgesPixels`) when `premultiplyAlpha: false` or `normal: true` runs, eliminating green/cyan and dark bilinear/mipmap halos. Updated `SPRITE_FLAG_PIXEL_SNAP` to snap vertices in framebuffer device pixels, transformed tangent-space 2D normals cleanly under flip/transpose/rotation in `SPRITE2D_FS`, added soft highlight rolloff (`lit / (1.0 + max(lit - 1.0, 0.0) * 0.45)`) to prevent multi-light washout, and consolidated `SPRITE_FLAG_SHADOW` ellipses into a dedicated pre-pass so higher-layer projectile/orbiter shadows never draw over bosses or props.

## [0.6.0] - 2026-12-31

### Added
- `gota.render` & `web/gpu.js` (2D World Sprite & Lighting Opcodes): added `CMD_CAMERA_2D` (`20`), `CMD_LIGHT2D_AMBIENT` (`21`, ambient + vintage vignette/grain/chromatic split), `CMD_POINT_LIGHTS_2D` (`22`, up to `32` colored 2.5D point lights with normal-atlas `dot(N, L)` and flat `(0,0,1)` fallback), `CMD_SPRITE_BATCH` (`23`, 20-float instanced sprite buffer supporting flipX/flipY, squash-and-stretch, Z-hop `y - z_hop`, soft ellipse drop-shadows `SPRITE_FLAG_SHADOW`, white hit-flash `flash_mix`, `SPRITE_FLAG_EMISSIVE`, `SPRITE_FLAG_ADDITIVE`, `SPRITE_FLAG_PIXEL_SNAP`), `@repr(C)` `PointLight2D`, `CmdWriter.emit_camera_2d`, `emit_light2d_ambient`, `emit_point_lights_2d`, `push_sprite_2d`, `emit_sprite_batch`, and `MeshBuilder.has_geometry`. Added automatic 2D/3D pass execution and `bootGame({ mode2d })` in `web/gpu.js` and `web/shell.js`.
- `gota.sprite` (`pkg/sprite`, `caps: []`): added `@repr(C)` zero-heap `SpriteItem`, `SpriteBatch` (stable O(N log N) `sort_key` sorting, `sort_key_layer_y`, `flush`, `flush_unsorted`), `Tilemap2D` (`autotile_mask4`, `emit_visible`, `emit_tilemap_visible`), `Anim2D` (`ANIM_LOOP`, `ANIM_ONESHOT`, `ANIM_PINGPONG`, `step`, `uv_rect`), and `256`-entry persistent `DecalRing2D`.
- `gota.camera` (`camera2d.blood`): added `@repr(C)` `Camera2D`, `Camera2DConfig`, `DEFAULT_CAMERA_2D_CONFIG`, `EMPTY_CAMERA_2D`, and `Aabb2D` with exponential player follow, bounded aim look-ahead, player-in-bounds padding clamp, quadratic noise trauma shake (`add_trauma`), directional recoil kick (`push`), `zoom_punch`, optional `pixel_snap`, exact `screen_to_world` / `world_to_screen` / `visible_aabb`, and `emit`.
- `gota.physics` (`physics2d.blood`): added `@repr(C)` 2D top-down `TileGrid2D` (`TILE_EMPTY`, `TILE_SOLID`, `TILE_HALF_WALL`, `TILE_CHASM`, `TILE_SLIP`, `TILE_HAZARD`), `Body2D`, `Move2DResult`, axis-separated `move_and_slide_aabb` (`in_air` chasm/half-wall hopping + knockback decay), DDA `raycast_grid_2d`, zero-heap `SpatialHash2D` (`clear`, `insert`, `query_circle`, `query_aabb`), anti-tunneling `sweep_circle_vs_grid` CCD with flat/corner bounce normals, and `HitstopClock`.
- `gota.font` & `gota.font_gen`: added backwards-compatible `cap_height_ratio: f32 = 0.715` to `FontAtlas` (measured from uppercase glyph outlines in `tools/font_gen/main.blood`), plus `text_cap_h`, `text_y_centered`, `FontAtlas.text_cap_h`, and `FontAtlas.text_y_centered` for `±0.5px` optical alignment.
- `gota.ui` (`pkg/ui`, `caps: []`): added `@repr(C)` `UiColor`, `UiRect` (`inset`, `inset_xy`, `split_top`, `split_bottom`, `split_left`, `split_right`, `grid_cell`, `align_center`, `contains`), `UiPointer`, `UiTheme`, `DEFAULT_UI_THEME`, and immediate-mode helpers `draw_nine_slice_rect`, `draw_button`, `draw_slider`, `draw_toggle`, `draw_segmented_bar`, `draw_minimap_grid` (`ROOM_HIDDEN`/`SEEN`/`CURRENT`/`BOSS`/`SHOP`/`TREASURE`), and `draw_banner_toast`.

### Fixed
- `web/shell.js`: wrapped every `canvas.requestPointerLock?.()` invocation in `Promise.resolve(...).catch(() => {})` so rapid re-clicks after `Escape` never emit unhandled `SecurityError` promise rejections.

## [0.5.0] - 2026-12-31

### Added
- `gota.physics` (`capsule.blood`): added flat `@repr(C)` zero-alloc FPS character physics and projectile queries operating directly on `[BvhNode]` + `[Tri]` slices: `CapsuleConfig`, `DEFAULT_QW_CAPSULE_CONFIG`, `CapsuleBody`, `EMPTY_CAPSULE_BODY` (`new`, `feet_pos`, `eye_pos`), `CapsuleInput`, `EMPTY_CAPSULE_INPUT`, `CapsuleStepResult`, `EMPTY_CAPSULE_STEP_RESULT`, swept `bvh_cast_capsule_slices` with depenetration, `step_capsule_slices` (ground friction with `stop_speed`, coyote-time + auto-bunnyhop jumping, QuakeWorld air-strafe acceleration with `air_wish_cap`, iterative 4-plane `clip_velocity` slide-move, and `step_height` stair climbing), `ground_trace_height_slices`, `apply_radial_impulse`, and exact swept `cast_segment_capsule`.
- `gota.render` & `web/gpu.js`: added `CMD_POINT_LIGHTS` (`18`), `MAX_POINT_LIGHTS` (`16`), `POINT_LIGHT_STRIDE` (`8`), `@repr(C)` `PointLight`, `EMPTY_POINT_LIGHT`, and `CmdWriter.emit_point_lights` backed by `uDynLightCount` / `uDynLightPosRad[16]` / `uDynLightColInt[16]` and the shared `evalDynamicLights(worldPos, normal, viewDir, albedo, roughness, metallic)` GLSL helper in both `world3d` and `glb*` shaders.
- `gota.render` & `web/gpu.js`: added `CMD_OUTLINE_CONFIG` (`19`) and `CmdWriter.emit_outline_config` for optional screen-space depth-discontinuity ink silhouettes in the post-composite pass using a `DEPTH_COMPONENT24` scene depth texture (disabled by default at `strength = 0.0` with zero extra depth reads).
- `gota.camera` (`fps_camera.blood`): added `@repr(C)` `FpsCameraConfig`, `DEFAULT_FPS_CAMERA_CONFIG`, `FpsCamera`, `EMPTY_FPS_CAMERA` (`new`, `NaN`-safe `look` with `[-1.52, +1.52]` pitch clamp, `kick`, `land_punch`, `step` with strafe roll tilt, view bob, and recoil/landing decay, orthonormal `basis`, and `pose`), plus origin-centered `make_viewmodel_camera` for depth-cleared first-person weapon rendering.
- `gota.audio`: added `@repr(C)` `SpatialParams`, `NaN`-safe `spatialize_3d` (windowed inverse-distance rolloff, stereo azimuth panning, and subtle `0.85..1.0` rear damping), and `SoundQueue.push_3d` with automatic `max_dist` silence culling.

## [0.4.0] - 2026-12-31

### Added
- `web/shell.js` & `web/gpu.js`: added multi-texture registry (`bootGame({ textures })` accepting array or `id -> url | config` map for `texId = 1..31`, reserving `texId = 0` for solid/SDF font), parallel boot/context-restore loading, configurable `filter` (`linear` mipmapped / `nearest`), `wrap` (`clamp` / `repeat`), and `srgb` (`false` default `RGBA8` straight alpha or `true` `SRGB8_ALPHA8`).
- `gota.render` & `web/gpu.js`: added `CMD_UI_SPRITES` (`16`), `UI_SPRITE_STRIDE` (`16`), `UI_FLAG_NONE` / `UI_FLAG_MULTIPLY`, `CmdWriter.push_ui_sprite`, `push_ui_sprite_rot`, `push_ui_quad_rot`, `push_ui_nine_slice`, and `emit_ui_sprites` for rotated/textured/9-slice 2D UI quads and straight-alpha multiply blending interleaved with `CMD_UI_QUADS` in command-stream order.
- `gota.font`: added `emit_text_rot` and `emit_text_bytes_rot` for centered rotated SDF text with optional drop shadows.
- `gota.render` & `web/gpu.js`: added `CMD_WORLD_BIND_TEX` (`17`), `VERT_UV_STRIDE` (`12`), `CmdWriter.emit_world_bind_tex`, and `MeshBuilder.vert_uv` / `quad_uv` / `finish_uv` (6-arg `CMD_UPLOAD_MESH`) so `world3d` samples `uWorldTex` at `vUv` with `alpha < 0.01` discard while keeping 10-float `CMD_UPLOAD_MESH` and untextured `CMD_DRAW_MESH` callers unchanged.
- `gota.vfx`: added atlas UV support (`DecalPool.spawn_uv`, `ParticlePool.spawn_uv`, `ParticlePool.spawn_burst_uv`), per-point surface `normal` on `RibbonPoint` (`RibbonTrail.push_point_normal`), and surface-hugging `RibbonTrail.emit_surface_mesh` with arc-length tiled UVs.
- `gota.physics`: added `Bvh.counts`, `BvhExportResult`, and `Bvh.export_into_checked` to detect flat-array export overflow cleanly without altering `Bvh.export_into`.

### Fixed
- `gota.math`, `gota.physics`, `gota.vfx`, `gota.input`: guarded `clampf`, `FixedClock.advance`, `DecalPool.step`, `ParticlePool.step`, `RibbonTrail.step`, `apply_deadzone`, `InputState.on_look`, `InputState.step_timers`, and `InputState.move_axes` against `NaN` and non-finite inputs.
- `gota.vfx`: added per-segment `CmdWriter` buffer-capacity checks in `RibbonTrail.emit_mesh` and `RibbonTrail.emit_surface_mesh` (plus per-quad checks in `DecalPool.emit_mesh` and `ParticlePool.emit_mesh`) so buffer exhaustion never emits triangles referencing vertex `0`.

## [0.3.1] - 2026-12-31

### Added
- `gota.physics`: added `EMPTY_BVH_NODE`, `EMPTY_TRI`, `Bvh.export_into`, `bvh_query_aabb_slices`, `bvh_raycast_slices`, `bvh_cast_sphere_slices`, and `step_sphere_slices` so flat `@repr(C)` fixed arrays inside `@export` WASM state structs run bit-identical zero-alloc BVH queries and sphere stepping without owning heap `Vec` buffers.
- `gota.camera`: added `@repr(C)` integer mode tags (`CHASE_MODE_FOLLOW`, `CHASE_MODE_FINISH_ORBIT`, `CHASE_MODE_FROZEN`) and conversion helpers (`chase_mode_to_tag`, `chase_mode_from_tag`, `ChaseOrbitCamera.chase_mode`, `ChaseOrbitCamera.set_mode`).
- `web/shell.js`: added conditional Pointer Lock through `bootGame({ pointerLock, wantsPointerLock })` with automatic `wasm.gota_wants_pointer_lock` / `${ffiPrefix}_wants_pointer_lock` querying and automatic `document.exitPointerLock()` after `step` when Pointer Lock turns off.

### Changed
- `gota.camera`: marked `ChaseOrbitCamera` `@repr(C)` with a `u32` `mode` field so games embed it directly in `@export` `@repr(C)` WASM state structs with zero packing adapters.

### Fixed
- `gota.font_gen`: wrote generated `.png` and `.blood` output files via `write_readable_bytes` with `0644` permissions (`OUTPUT_FILE_MODE`) instead of `0600`, allowing static HTTP servers to serve `font-sdf.png` directly without manual `chmod`.

## [0.3.0] - 2026-12-31

### Added
- `gota.physics` (`pkg/physics`, `caps: []`): 120 Hz `FixedClock`, `Aabb`, `Tri`, flat-array `Bvh` (`query_aabb`, `raycast`, swept `cast_sphere` CCD), `SurfaceMat`/`SurfaceTable`, `KinematicBox` moving platforms, `TriggerVolume` (sphere, box, upright cylinder), `GravityFrame` (arbitrary 3D up with 180° antipodal guard and 300 ms `Quat` slerp), and `SphereBody` + Schornbaum impulse solver with internal-edge normal smoothing, ramp no-bounce sliding, bumper/boost rules, and moving-platform velocity transfer.
- `gota.vfx` (`pkg/vfx`, `caps: []`): zero-alloc fixed-capacity `ParticlePool` (billboard & 3D tumbling quads), ring-buffered camera-facing tapered `RibbonTrail`, surface-aligned fading `DecalPool`, and batched `emit_to_render` encoder for `gota.render`.
- `gota.input` (`pkg/input`, `caps: []`): physical scancode bitmask (`KEY_W`..`KEY_M`), analog `GamepadState` with deadzone, Pointer Lock raw mouse look with spike filter, queued edge actions, coyote-time, and jump-buffer timers.
- `gota.camera`: gravity-aware 3rd-person `ChaseOrbitCamera` (300 ms gravity `Quat` slerp, screen-tilt-preserving look-over offset, wall pull-in helper, speed-driven FOV warp, finish orbit, OOB camera freeze) and `OrbitConfig` `wheel_pull`/`wheel_recenter` fields.
- `gota.audio` & `web/audio.js`: continuous looping `LoopVoice` / `LoopBank` (up to 8 concurrent loops) and `audio.updateLoops` with smooth `setTargetAtTime` gain/pitch/pan ramps and click-free start/stop.
- `gota.render` & `web/gpu.js`: `CMD_SKYBOX` (fullscreen atmospheric sky gradient, sunlit horizon mist, and sun disc glow at `z = 1.0` with `LEQUAL`), `CMD_AUDIO_LOOPS`, and `FLAG_VERTEX_ALPHA` / `FLAG_NO_DEPTH_WRITE` for alpha-blended VFX meshes without depth-write artifacts.
- `gota.rig`: zero-alloc slice-based `Skeleton.eval_pose_slices` and `Skeleton.blend_pose_slices`.
- `gota.math`: `powf`, `acosf`, `asinf`, `Vec3.neg`/`len_sq`/`dist_sq`/`dist`/`normalize_or`, `quat_conj`, `quat_normalize`, `quat_rotate`, `quat_slerp`, `quat_from_to`, and `quat_from_to_with_fallback`.
- `web/shell.js`: physical `e.code` scancode forwarding (`input_scancode`), optional Pointer Lock (`pointerLock: true`) with raw `movementX`/`movementY` deltas (`input_look`, `input_pointer_lock`), and `navigator.getGamepads()` polling (`input_gamepad`).

### Fixed
- `gota.audio`: `SoundQueue.merge_into` copies pre-jittered `SoundEvent` entries directly without re-rolling `dst` RNG jitter while still honoring `dst` cooldowns and mute state.

## [0.2.0] - 2026-12-31

### Added
- Custom GLSL shader hook contract ([docs/shaders.md](docs/shaders.md)) supporting `worldCustomFs`, `glbPreSampleFs`, `glbCustomFs`, and `postPbrHook` via `bootGame({ shaders })`.
- `scripts/sync-web.sh` to copy `web/{audio,glb,gpu,shell}.js` into consuming games with a `gota-web.json` commit stamp.
- Portable `scripts/bench.sh` CLI supporting custom directories, URLs, query strings, resolutions, software WebGL fallback, JSON export, and screenshot capture across Chromium and Firefox.
- Visual showcase assets (`assets/showcase-yendor.png`, `assets/showcase-sandbox.png`, `assets/social-preview.png`).
- Community health files (`CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `ROADMAP.md`, `CHANGELOG.md`), GitHub issue/PR templates, and GitHub Actions CI (`.github/workflows/ci.yml`).
- Reference game showcase for [Yendor](https://github.com/sacenox/yendor) and [Droplets](https://github.com/sacenox/droplets).

### Changed
- Dogfooded Git package consumption (`blood pkg add` + `source: .Git`), runtime APIs, and `web/` shell across Yendor (127 FPS @ 1080p, 52 GLBs, 310 KB WASM) and Droplets (70+ tests, 84–109 FPS).
- Expanded `gota.camera` (`OrbitCamera` asymmetric and zoom-coupled pan bounds, configurable drag/wheel sensitivity, `IsoFollowCamera`, crane-arc transitions).
- Expanded `gota.audio` (`EMPTY_SOUND_QUEUE`, `merge_into`, zero-dependency `@derive(Copy)` `SoundQueue`, stereo pan).
- Expanded `gota.render` (`emit_sound_queue`), `gota.math` (`ZERO_SPRING`, `ONE_SPRING`), `gota.rig` (`read_clip_from`, `eval_pose_into`), and `tools/font_gen` CLI flags.
- Upgraded `web/glb.js`, `web/gpu.js`, `web/audio.js`, and `web/shell.js` with `doubleSided` modes, `KHR_materials_transmission`, `KHR_materials_emissive_strength`, and upfront `OfflineAudioContext` decoding.

### Removed
- Personal art-agent scripts (`scripts/art.sh`, `scripts/art-prompt-base.txt`) so the repository stays portable and self-contained.

## [0.1.0] - 2026-12-31

### Added
- Initial extraction of the Gota 3D game engine framework in Blood `0.0.28`:
  - Six pure `caps: []` runtime packages (`gota.math`, `gota.render`, `gota.font`, `gota.rig`, `gota.camera`, `gota.audio`).
  - Three native Blood CLI tools (`gota.font_gen`, `gota.glb_tools`, `gota.sfx_qa`).
  - Zero-dependency WebGL2 PBR + Web Audio browser shell (`web/{shell,gpu,glb,audio}.js`).
  - Runnable end-to-end `examples/sandbox` WASM32 verification app and `scripts/{test-all,baku,shots,bench}.sh`.
