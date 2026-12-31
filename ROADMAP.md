# Gota Roadmap

Gota targets a complete, modular, code-first 3D game engine stack in **Blood** (`wasm32-unknown-unknown` + native) that replaces GUI-bound engines for both human developers and AI coding agents.

Every runtime package under `pkg/*` upholds three invariants:

1. **Pure &amp; deterministic (`caps: []`):** Zero ambient I/O, zero platform globals, reproducible fixed-timestep behavior testable via `blood test`.
2. **Zero frame-loop heap churn:** Flat typed buffers, fixed-capacity pools, and linear-memory command encoding across the WASM &harr; WebGL2 boundary.
3. **Thin zero-dependency browser shell:** Keep simulation, physics, animation, UI layout, and audio scheduling in Blood; execute only WebGL2/Web Audio primitives in `web/*.js`.

---

## Shipped (`v0.7.0`)

- **11 pure `caps: []` runtime packages:** `gota.math`, `gota.render`, `gota.sprite`, `gota.font`, `gota.ui`, `gota.rig`, `gota.camera`, `gota.audio`, `gota.physics`, `gota.vfx`, and `gota.input`.
- **`v0.7.0` 3D Lookdev, GLB Spec Correctness, World-Lit Viewmodels &amp; Docs/Starter Release:**
  - **3D Atmospheric Fog, Camera Exposure &amp; Environment Lighting (`gota.render`, `web/gpu.js`):** Wired `emit_camera` `fog_density` (`applyFog`) and `exposure` (`camExposure * postExposure`), added `CMD_ENVIRONMENT` (`25`, `CmdWriter.emit_environment`) for directional key RGB, hemisphere ambient RGB, fog RGB, and `env_spec_strength`, and coupled `CMD_SKYBOX` to GLB sky reflection gradients and default fog color.
  - **3D Full-Screen Post Grading &amp; Shader Hook (`gota.render`, `web/gpu.js`):** Added `CMD_POST_GRADE` (`26`, `CmdWriter.emit_post_grade`) for zero-GLSL film grain, chromatic aberration, saturation, contrast, and color-grade tint, plus the `bootGame({ shaders: { postProcessFs } })` full-screen composite hook.
  - **glTF 2.0 Alpha-Mode &amp; Shadow Fixes (`web/glb.js`, `web/gpu.js`):** Rendered non-transmissive `alphaMode: "BLEND"` materials through standard Cook-Torrance PBR (reserving glass Fresnel strictly for `KHR_materials_transmission`), and added alpha-tested `alphaMode: "MASK"` shadow cutouts across static, instanced, and skinned GLBs.
  - **World-Lit Viewmodels, API Reference &amp; FPS Starter (`gota.camera`, `docs/`, `examples/fps_starter/`):** Added `make_viewmodel_camera_world`, `viewmodel_local_to_world`, and `FpsCamera.viewmodel_pose`, shipped complete API reference pages (`docs/api-render.md`, `docs/api-camera.md`, `docs/api-ui-vfx.md`, `docs/boot-game.md`, updated `docs/shaders.md`), and added runnable `examples/fps_starter/`.
- **`v0.6.1` 2D Sprite Edge Quality, Orientation &amp; Ergonomics:**
  - **Zero-halo 2D sprite/UI rendering (`web/gpu.js`, `web/shell.js`):** Decode-time premultiplied alpha uploads (`premultiplyAlpha: 'premultiply'`) with `ONE, ONE_MINUS_SRC_ALPHA` compositing, straight-alpha `fixAlphaEdgesPixels` edge bleed for `normal: true` / `premultiplyAlpha: false`, framebuffer device-pixel snapping for `SPRITE_FLAG_PIXEL_SNAP`, soft highlight rolloff (`lit / (1.0 + max(lit - 1.0, 0.0) * 0.45)`) in `SPRITE2D_FS`, and a dedicated ground-shadow pre-pass for `SPRITE_FLAG_SHADOW`.
  - **Sprite &amp; tile orientation (`gota.render`, `gota.sprite`, `web/gpu.js`):** `SPRITE_FLAG_FLIP_H` (`16`), `SPRITE_FLAG_FLIP_V` (`32`), `SPRITE_FLAG_TRANSPOSE` (`64`), `SpriteItem.with_flip`, tangent-space normal transforms under flip/transpose/rotation, packed `TILE_FLIP_*`/`TILE_ROT_*` flags, `autotile_mask8`, `autotile4_shape_xform`, `TileAtlasDesc.uv_inset` + `half_texel_inset`, shared exact tile boundaries, and in-place `Tilemap2D.reset`.
  - **Fibrin QA ergonomics (`gota.camera`, `gota.physics`, `gota.render`, `gota.ui`):** `Camera2D.screen_to_world_virtual`, in-place `TileGrid2D.reset` &amp; `SpatialHash2D.reset`, `CMD_AUDIO_MUTE` (`24`, `CmdWriter.emit_audio_mute` &rarr; idempotent `audio.setMuted`), persistent `UiDragState` + `draw_slider_captured`, and high-contrast `UiTheme.toggle_off_text`.
- **`v0.6.0` Flagship 2D Engine + `gota.ui` pillars:**
  - **`gota.sprite` (`pkg/sprite`) + `gota.render` + `web/gpu.js`:** New 2D GPU opcodes `CMD_CAMERA_2D` (`20`), `CMD_LIGHT2D_AMBIENT` (`21`, ambient + vintage vignette/grain/chromatic split), `CMD_POINT_LIGHTS_2D` (`22`, up to 32 colored 2.5D point lights with normal-atlas `dot(N, L)` lighting and quadratic falloff), and `CMD_SPRITE_BATCH` (`23`, 20-float instanced sprite buffer supporting flipX/flipY, squash-and-stretch, Z-hop `y - z_hop`, soft ellipse drop-shadows `SPRITE_FLAG_SHADOW`, white hit-flash `flash_mix`, unlit `SPRITE_FLAG_EMISSIVE`, and `SPRITE_FLAG_ADDITIVE`). Pure `@repr(C)` `SpriteBatch` (stable O(N log N) Y/layer sorting + `flush`), `Tilemap2D` (`autotile_mask4` + frustum-culled `emit_visible`), `Anim2D` (`loop`/`oneshot`/`pingpong`), and persistent `256`-entry `DecalRing2D`.
  - **`gota.camera` (`camera2d.blood`):** `@repr(C)` `Camera2D` + `Camera2DConfig` + `EMPTY_CAMERA_2D` with exponential player follow, bounded cursor look-ahead, player-in-bounds clamp, quadratic trauma shake, directional recoil kick (`push`), `zoom_punch`, optional `pixel_snap`, exact `screen_to_world`/`world_to_screen`/`visible_aabb`, and `emit`.
  - **`gota.physics` (`physics2d.blood`):** `@repr(C)` top-down `TileGrid2D` (`TILE_EMPTY`/`SOLID`/`HALF_WALL`/`CHASM`/`SLIP`/`HAZARD`) with axis-separated `move_and_slide_aabb` (`in_air` chasm/half-wall hopping + knockback decay), exact DDA `raycast_grid_2d`, zero-heap `SpatialHash2D`, anti-tunneling `sweep_circle_vs_grid` CCD with corner/wall bounce normals, and `HitstopClock`.
  - **`gota.ui` (`pkg/ui`) + Optical `gota.font`:** Backwards-compatible `cap_height_ratio: f32 = 0.715` on `FontAtlas` (measured from glyph outlines in `gota.font_gen`), `text_cap_h`, `text_y_centered`, `FontAtlas.text_y_centered` for `±0.5px` optical alignment, plus pure `@repr(C)` `UiRect` layout combinators and immediate-mode `draw_nine_slice_rect`, `draw_button`, `draw_slider`, `draw_toggle`, `draw_segmented_bar`, `draw_minimap_grid`, and `draw_banner_toast`.
  - **`v0.5.1` backlog polish:** Safe async `Promise.resolve(canvas.requestPointerLock?.()).catch(() => {})` in `web/shell.js`, `MeshBuilder.has_geometry()` in `gota.render`, and `bootGame({ mode2d })` + automatic 2D/3D pass selection in `web/gpu.js`.
  - **Dogfooded live on `v0.6.0`:** **[Fibrin](https://github.com/sacenox/fibrin)** ([Play Live](https://fibrin.xonecas.io) — 1930s Fleischer cartoon bloodstream 2D twin-stick bullet-hell roguelite exercising 10 `v0.6.0` packages including `gota.sprite`, `Camera2D`, `CMD_POINT_LIGHTS_2D`, `gota.physics` 2D, and `gota.ui`, with a 164 BPM pure-Blood Swing Jazz soundtrack, 40/40 Blood tests, 298 KB release WASM, and 140.1 FPS @ 1080p on Intel UHD 770).
- **`v0.5.0` 3D FPS &amp; Stylized Action pillars:**
  - **`gota.physics` (`capsule.blood`):** Flat `@repr(C)` zero-alloc `CapsuleBody` FPS character controller (`DEFAULT_QW_CAPSULE_CONFIG`, `bvh_cast_capsule_slices`, `step_capsule_slices` with QuakeWorld `air_wish_cap` air-strafe acceleration, coyote + auto-bunnyhop jumping, 4-plane slide-move, and `step_height` stair climbing), `ground_trace_height_slices`, `apply_radial_impulse`, and exact swept `cast_segment_capsule`.
  - **`gota.render` + `web/gpu.js`:** `CMD_POINT_LIGHTS` (`18`) dynamic 16-light arrays (`PointLight`, `CmdWriter.emit_point_lights`, shared `evalDynamicLights` GLSL helper across `world3d` and `glb*`) and `CMD_OUTLINE_CONFIG` (`19`) screen-space depth-discontinuity cel-ink silhouettes backed by a `DEPTH_COMPONENT24` HDR scene depth texture.
  - **`gota.camera` (`fps_camera.blood`):** `@repr(C)` `FpsCamera` (`NaN`-safe `look`, strafe roll tilt, view bob, weapon recoil + landing punch decay, orthonormal `basis`, `pose`) and origin-centered `make_viewmodel_camera` projection.
  - **`gota.audio`:** True 3D spatial audio (`SpatialParams`, `spatialize_3d`, and `SoundQueue.push_3d`) with windowed inverse-distance rolloff, stereo azimuth panning, rear damping, and `max_dist` silence culling.
  - **Dogfooded live on `v0.5.0`:** **[Hemorush](https://github.com/sacenox/hemorush)** ([Play Live](https://hemorush.xonecas.io) — clean-room QuakeWorld Midair aerial FPS exercising all 9 `v0.5.0` packages, 21/21 Blood tests, 76–86 FPS @ 1080p on Intel UHD 770) and **[Yendor](https://github.com/sacenox/yendor)** ([Play Live](https://yendor.xonecas.io) — upgraded to `v0.5.0` with glowing doorway `CMD_POINT_LIGHTS` and Gothic Stone 9-slice UI + 12 Mignola item icons).
- **Continuous 3D sphere physics (`gota.physics`):** 120 Hz `FixedClock`, flat-array `Bvh` (`query_aabb`, `raycast`, swept `cast_sphere` CCD), `SurfaceTable`, `KinematicBox` moving platforms, `TriggerVolume`, `GravityFrame` (90°/180° flips with 300 ms slerp), and `SphereBody` Schornbaum impulse solver with internal-edge seam smoothing.
- **Zero-alloc VFX (`gota.vfx`):** Fixed-capacity `ParticlePool`, camera-facing tapered `RibbonTrail`, surface-aligned fading `DecalPool`, and per-vertex alpha `emit_to_render` batching.
- **Action &amp; device input (`gota.input` + `web/shell.js`):** Physical scancode bitmask, Pointer Lock raw mouse deltas with spike rejection, Gamepad API polling with deadzones, queued edge actions, coyote-time, and jump-buffering.
- **Camera, audio &amp; atmospheric upgrades:** Gravity-aware `ChaseOrbitCamera`, continuous looping `LoopBank` / `CMD_AUDIO_LOOPS`, procedural atmospheric `CMD_SKYBOX`, slice-based zero-alloc rig evaluation (`eval_pose_slices` / `blend_pose_slices`), and `OrbitConfig` `wheel_pull` / `wheel_recenter`.
- **`v0.3.1` ergonomics:** `@repr(C)` `ChaseOrbitCamera`, slice-backed BVH queries (`bvh_query_aabb_slices`, `bvh_raycast_slices`, `bvh_cast_sphere_slices`, `step_sphere_slices`), conditional Pointer Lock in `web/shell.js`, and `0644` `gota.font_gen` outputs.
- **`v0.4.0` textured UI, multi-texture registry &amp; textured 3D VFX:** Parallel `texId = 1..31` texture registry (`bootGame({ textures })`), `CMD_UI_SPRITES` (rotated, 9-slice, and multiply-blended 2D quads), rotated SDF text (`emit_text_rot` / `emit_text_bytes_rot`), `CMD_WORLD_BIND_TEX` + stride-12 textured `MeshBuilder` (`vert_uv` / `quad_uv` / `finish_uv`), UV-mapped `ParticlePool`/`DecalPool`, surface-aligned `RibbonTrail.emit_surface_mesh`, checked BVH export (`Bvh.export_into_checked`), and `NaN`/non-finite input guards — dogfooded end-to-end by **[Shudama (朱玉)](https://github.com/sacenox/shudama)** (8 `v0.4.0` packages + verbatim `gota/web/*`, multi-texture artisanal washi HUD, 120 Hz Marble Blast physics, surface-aligned sumi-ink trails, &gt; 100 FPS @ 1080p on Intel UHD 770).
- Native Blood asset pipeline tools (`gota.font_gen`, `gota.glb_tools`, `gota.sfx_qa`), zero-dependency WebGL2 PBR + Web Audio shell, and portable Chromium/Firefox benchmarking (`scripts/bench.sh`).

---

## v0.8 — 3D Renderer &amp; Crowd Performance Upgrades

High-impact upgrades targeting 100+ animated 3D entities at locked 1080p 60–120 FPS on integrated GPUs.

| Initiative | Scope | Target Outcome |
| :--- | :--- | :--- |
| **RGBA32F Instanced Pose-Texture Skinning** | `pkg/render`, `pkg/rig`, `web/gpu.js` | Pack multiple skinned character skeletons into a single `RGBA32F` data texture and draw animated crowds in one instanced WebGL2 call per mesh. |
| **Split Static / Dynamic Shadow Maps** | `pkg/camera`, `pkg/render`, `web/gpu.js` | Cache static environment shadows into a dedicated depth map and update a tight dynamic shadow frustum each frame for moving actors, cutting shadow-pass GPU time on large scenes. |
| **CPU Frustum &amp; AABB Culling** | `pkg/math`, `pkg/render` | Extract six frustum planes from `CameraOutput`, test transformed GLB local bounds before encoding draw commands, and expose culled/submitted counters. |
| **Light Culling &amp; Multi-Light Grid** | `pkg/render`, `web/gpu.js` | Scale beyond the current 16-point-light uniform ceiling via tiled or clustered light lists for torch-lit dungeons and dense neon scenes. |

---

## Upcoming Pure-Blood Packages (`pkg/*`, `caps: []`)

Each package below opens a clean, self-contained area for contributors to design and build.

### `gota.physics` (Next Extensions)
- Oriented boxes, convex hulls, and multi-body contact graphs building on the `v0.5.0` BVH + swept sphere/capsule solvers.

### `gota.audio` (Next Extensions)
- HRTF pan profiles, max-voice priority culling, subtle Doppler pitch shifts, and looping ambient zones building on `v0.5.0` `spatialize_3d` / `push_3d`.

### `gota.nav` — Grid, Flow-Field &amp; NavMesh Pathfinding
- Zero-allocation A* on 2D/3D grids with diagonal corner rules and weighted terrain costs.
- Multi-agent flow fields for hordes and Lemmings/RTS crowd steering.
- Convex polygon NavMesh queries (`find_nearest`, `find_path`, funnel string-pulling) plus local RVO/steering avoidance.

### `gota.net` — Deterministic Lockstep &amp; State Delta Codec
- Compact bit-packed snapshot encoder/decoder with delta compression against acknowledged tick baselines.
- Rollback / lockstep frame ring buffer built on pure `caps: []` state snapshots.
- Thin WebSocket / WebRTC data-channel transport shim in `web/` matching Gota's zero-dependency shell philosophy.

---

## Tooling &amp; Examples

- **More runnable examples (`examples/`):** Physics sandbox, 200-agent instanced skinning benchmark, and spatial audio showcase.
- **Asset QA extensions (`tools/glb_tools`):** Triangle-budget linter, UV/normal sanity validator, and automated LOD generator.
- **Shader test harness:** Headless WebGL2 compile-check for custom shader hooks documented in [docs/shaders.md](docs/shaders.md).

---

## How to Contribute to the Roadmap

1. Browse open issues tagged [`roadmap`](https://github.com/sacenox/gota/labels/roadmap) or [`package`](https://github.com/sacenox/gota/labels/package).
2. Propose a new package or API using the [New Package issue template](.github/ISSUE_TEMPLATE/new_package.yml) or open a thread in [GitHub Discussions](https://github.com/sacenox/gota/discussions).
3. Follow [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) so every new package ships with `caps: []`, comprehensive `blood test` coverage, and verified browser output.
