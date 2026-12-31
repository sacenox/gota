# Changelog

All notable changes to `sacenox/gota` appear in this file.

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
