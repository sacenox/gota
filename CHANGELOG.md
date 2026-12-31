# Changelog

All notable changes to `sacenox/gota` appear in this file.

## [0.3.1] - 2026-12-31

### Added
- **`gota.physics`:** Added `EMPTY_BVH_NODE`, `EMPTY_TRI`, `Bvh.export_into`, `bvh_query_aabb_slices`, `bvh_raycast_slices`, `bvh_cast_sphere_slices`, and `step_sphere_slices` so flat `@repr(C)` fixed arrays inside `@export` WASM state structs run bit-identical zero-alloc BVH queries and sphere stepping without owning heap `Vec` buffers.
- **`gota.camera`:** Added `@repr(C)` integer mode tags (`CHASE_MODE_FOLLOW`, `CHASE_MODE_FINISH_ORBIT`, `CHASE_MODE_FROZEN`) and conversion helpers (`chase_mode_to_tag`, `chase_mode_from_tag`, `ChaseOrbitCamera.chase_mode`, `ChaseOrbitCamera.set_mode`).
- **`web/shell.js`:** Added conditional Pointer Lock through `bootGame({ pointerLock, wantsPointerLock })` with automatic `wasm.gota_wants_pointer_lock` / `${ffiPrefix}_wants_pointer_lock` querying and automatic `document.exitPointerLock()` after `step` when Pointer Lock turns off.

### Changed
- **`gota.camera`:** Marked `ChaseOrbitCamera` `@repr(C)` with a `u32` `mode` field so games embed it directly in `@export` `@repr(C)` WASM state structs with zero packing adapters.

### Fixed
- **`gota.font_gen`:** Wrote generated `.png` and `.blood` output files via `write_readable_bytes` with `0644` permissions (`OUTPUT_FILE_MODE`) instead of `0600`, allowing static HTTP servers to serve `font-sdf.png` directly without manual `chmod`.

## [0.3.0] - 2026-12-31

### Added
- **`gota.physics` (`pkg/physics`, `caps: []`):** 120 Hz `FixedClock`, `Aabb`, `Tri`, flat-array `Bvh` (`query_aabb`, `raycast`, swept `cast_sphere` CCD), `SurfaceMat`/`SurfaceTable`, `KinematicBox` moving platforms, `TriggerVolume` (sphere, box, upright cylinder), `GravityFrame` (arbitrary 3D up with 180° antipodal guard and 300 ms `Quat` slerp), and `SphereBody` + Schornbaum impulse solver with internal-edge normal smoothing, ramp no-bounce sliding, bumper/boost rules, and moving-platform velocity transfer.
- **`gota.vfx` (`pkg/vfx`, `caps: []`):** Zero-alloc fixed-capacity `ParticlePool` (billboard & 3D tumbling quads), ring-buffered camera-facing tapered `RibbonTrail`, surface-aligned fading `DecalPool`, and batched `emit_to_render` encoder for `gota.render`.
- **`gota.input` (`pkg/input`, `caps: []`):** Physical scancode bitmask (`KEY_W`..`KEY_M`), analog `GamepadState` with deadzone, Pointer Lock raw mouse look with spike filter, queued edge actions, coyote-time, and jump-buffer timers.
- **`gota.camera`:** Gravity-aware 3rd-person `ChaseOrbitCamera` (300 ms gravity `Quat` slerp, screen-tilt-preserving look-over offset, wall pull-in helper, speed-driven FOV warp, finish orbit, OOB camera freeze) and `OrbitConfig` `wheel_pull`/`wheel_recenter` fields.
- **`gota.audio` & `web/audio.js`:** Continuous looping `LoopVoice` / `LoopBank` (up to 8 concurrent loops) and `audio.updateLoops` with smooth `setTargetAtTime` gain/pitch/pan ramps and click-free start/stop.
- **`gota.render` & `web/gpu.js`:** `CMD_SKYBOX` (fullscreen atmospheric sky gradient, sunlit horizon mist, and sun disc glow at `z = 1.0` with `LEQUAL`), `CMD_AUDIO_LOOPS`, and `FLAG_VERTEX_ALPHA` / `FLAG_NO_DEPTH_WRITE` for alpha-blended VFX meshes without depth-write artifacts.
- **`gota.rig`:** Zero-alloc slice-based `Skeleton.eval_pose_slices` and `Skeleton.blend_pose_slices`.
- **`gota.math`:** `powf`, `acosf`, `asinf`, `Vec3.neg`/`len_sq`/`dist_sq`/`dist`/`normalize_or`, `quat_conj`, `quat_normalize`, `quat_rotate`, `quat_slerp`, `quat_from_to`, and `quat_from_to_with_fallback`.
- **`web/shell.js`:** Physical `e.code` scancode forwarding (`input_scancode`), optional Pointer Lock (`pointerLock: true`) with raw `movementX`/`movementY` deltas (`input_look`, `input_pointer_lock`), and `navigator.getGamepads()` polling (`input_gamepad`).

### Fixed
- **`gota.audio`:** `SoundQueue.merge_into` copies pre-jittered `SoundEvent` entries directly without re-rolling `dst` RNG jitter while still honoring `dst` cooldowns and mute state.

## [0.2.0] - 2026-12-31

### Added
- Custom GLSL shader hook contract ([docs/shaders.md](docs/shaders.md)) supporting `worldCustomFs`, `glbPreSampleFs`, `glbCustomFs`, and `postPbrHook` via `bootGame({ shaders })`.
- `scripts/sync-web.sh` to copy `web/{audio,glb,gpu,shell}.js` into consuming games with a `gota-web.json` commit stamp.
- Portable `scripts/bench.sh` CLI supporting custom directories, URLs, query strings, resolutions, software WebGL fallback, JSON export, and screenshot capture across Chromium and Firefox.
- Visual showcase assets (`assets/showcase-yendor.png`, `assets/showcase-yendor-rip.png`, `assets/showcase-sandbox.png`, `assets/social-preview.png`).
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
