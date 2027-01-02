# `gota.render` API Reference

`pkg/render` (`caps: []`) encodes flat linear-memory command, float-data, and index buffers consumed by `web/gpu.js` and `web/audio.js`.

## Buffer Capacities & Constants

- `CMD_CAPACITY: u32 = 16384`, `DATA_CAPACITY: u32 = 262144`, `IDX_CAPACITY: u32 = 131072`
- `MAX_POINT_LIGHTS: u32 = 32`, `POINT_LIGHT_STRIDE: u64 = 8`
- `MAX_POINT_LIGHTS_2D: u32 = 32`, `POINT_LIGHT_2D_STRIDE: u64 = 8`, `SPRITE_2D_STRIDE: u64 = 20`
- `VERT_STRIDE: u64 = 10` (`pos3, norm3, col3, mat1`), `VERT_UV_STRIDE: u64 = 12` (`+ uv2`), `UI_SPRITE_STRIDE: u64 = 16`
- `MESH_INSTANCE_STRIDE: u64 = 12` (`tx, ty, tz, yaw, sx, sy, sz, shading, r, g, b, em_boost`)
- `SKINNED_BONES_PER_POSE: u64 = 32` (`MAX_BONES = 32`), `SKINNED_INSTANCE_STRIDE: u64 = 24`, `SKINNED_POSE_STRIDE: u64 = 256` (16-bone row), `SKINNED_POSE_STRIDE_32: u64 = 512` (32-bone row)
- `ASSET_INSTANCE_EXT_STRIDE: u64 = 16`, `SKYBOX_EXT_STRIDE: u64 = 24`, `MAX_CACHED_INSTANCE_SLOTS: u64 = 32`
- `MAX_SPOT_LIGHTS: u32 = 8`, `MAX_SPOT_SHADOWS: u32 = 4`, `SPOT_LIGHT_STRIDE: u64 = 16`
- `MAX_DECALS: u32 = 128`, `DECAL_STRIDE: u64 = 40`
- `MAT_FLAG_MATTE = 1`, `MAT_FLAG_FOLIAGE = 2`, `MAT_FLAG_TRANSLUCENT = 4`, `MAT_FLAG_DOUBLE_SIDED = 8`, `MAT_FLAG_TERRAIN_SPLAT = 16`
- `SPOT_FLAG_NONE = 0`, `SPOT_CAST_SHADOW = 1`, `SPOT_VOLUMETRIC = 2`
- `DECAL_FLAG_NONE = 0`, `DECAL_FLAG_MULTIPLY = 1`, `DECAL_FLAG_EMISSIVE = 2`, `DECAL_FLAG_WRITE_WETNESS = 4`
- `AUDIO_EVENT_FLOATS: u64 = 5`, `AUDIO_LOOP_FLOATS: u64 = 5` (5th float carries per-event/per-loop lowpass `cutoff_hz`)

### Draw & Blend Flags

| Constant | Value | Meaning |
| :--- | :--- | :--- |
| `FLAG_NO_DEPTH` | `1` | Disable depth test and depth write |
| `FLAG_ALPHA_BLEND` | `2` | Standard alpha blend (`SRC_ALPHA, ONE_MINUS_SRC_ALPHA`), disables depth write |
| `FLAG_DOUBLE_SIDED` | `4` | Disable backface culling |
| `FLAG_ADDITIVE` | `8` | Additive blend (`SRC_ALPHA, ONE`), disables depth write; vertex alpha and `FLAG_SOFT_SPRITE` attenuate additive RGB |
| `FLAG_VERTEX_ALPHA` | `16` | Read per-vertex alpha from vertex slot 10 (`aMat`) multiplied by `tint_a` |
| `FLAG_NO_DEPTH_WRITE` | `32` | Disable depth writes while preserving depth testing |
| `FLAG_SOFT_SPRITE` | `64` | Apply radial circular falloff `(1 - r^2)^2` on world quad UVs (soft-edged particles and ribbons) |
| `UI_FLAG_NONE` / `UI_FLAG_MULTIPLY` | `0` / `1` | Premultiplied over vs multiply blend for `CMD_UI_SPRITES` |
| `SPRITE_FLAG_SHADOW` | `1` | Draw ground contact ellipse in dedicated shadow pre-pass |
| `SPRITE_FLAG_EMISSIVE` | `2` | Skip 2D lighting (fullbright) |
| `SPRITE_FLAG_ADDITIVE` | `4` | Additive glow blend in 2D sprite pass |
| `SPRITE_FLAG_PIXEL_SNAP` | `8` | Snap 2D sprite vertices to framebuffer device pixels |
| `SPRITE_FLAG_FLIP_H` / `SPRITE_FLAG_FLIP_V` / `SPRITE_FLAG_TRANSPOSE` | `16` / `32` / `64` | Flip/transpose 2D UVs and tangent-space normal maps |

### Shading IDs & Tonemap Modes

- `SHADING_PBR = 0.0`, `SHADING_UNLIT = 1.0`, `SHADING_CUSTOM_0..7 = 16.0..23.0`, `shading_custom(slot: u32) -> f32`.
- `TONEMAP_ACES: i32 = 0` (default), `TONEMAP_AGX: i32 = 1` (Blender AgX), `TONEMAP_PBR_NEUTRAL: i32 = 2` (Khronos PBR Neutral).

## Command Stream Ordering Rules

`web/gpu.js` executes commands strictly in emitted order within each `step(...)` call:

1. Optional mesh uploads (`MeshBuilder.finish` / `finish_uv`): upload static meshes once (`s.uploaded == 0`), or dynamic VFX meshes each frame. Re-upload after `reset_gpu_uploads` on `webglcontextrestored`.
2. Optional shadow passes (`emit_shadow_pass`, optional `emit_shadow_cascade_far` for a second 2048px far cascade, and optional `emit_spot_shadow_pass` for up to 4 scissored 512px spot tiles in a 1024px atlas): subsequent `emit_draw_mesh` / `emit_draw_mesh_instances` / `emit_draw_asset` / `emit_draw_skinned_asset` / `emit_draw_asset_instanced` / `emit_draw_skinned_instanced*` commands render depth only (honoring `alphaMode: "MASK"` cutouts).
3. Main scene clear (`emit_clear`): ends any active shadow pass, binds the HDR `sceneFbo` (or MSAA target), and clears color + depth (`alpha = 0.0` for empty SSR mask).
4. Camera and environment (`emit_camera`, `emit_skybox` / `emit_skybox_ext`, `emit_environment`, `emit_fog_height`, `emit_lighting_quality`, `emit_terrain_splat`, `emit_lights`, `emit_point_lights`, `emit_spot_lights`, `emit_contact_shadows`, `emit_ssr`, `emit_motion_blur`): emit `emit_camera` before `emit_skybox` and 3D draws so `uViewProj` and `uInvViewProj` match the active view. `emit_skybox` and `emit_environment` compose independently of order and drive the 5-mip prefiltered IBL cubemap plus Lagarde/de Rousiers AO specular occlusion.
5. Opaque 3D draws (`emit_world_bind_tex`, `emit_world_material`, `emit_draw_mesh`, `emit_draw_mesh_instances`, `emit_draw_asset`, `emit_draw_skinned_asset`, `emit_draw_asset_instanced*`, `emit_draw_cached_instances`, `emit_draw_skinned_instanced_asset*`), optional projected world decals (`emit_draw_decals`, resolving MSAA first if active and binding a depth-free color FBO to avoid feedback loops), then transparent/VFX meshes.
6. Optional pre-bloom screen-space passes and world-lit viewmodel pass: `emit_ssao_default` or `emit_ssao` before `emit_clear_depth` so ground contact shadows capture world depth before depth clear; then `emit_clear_depth`, `emit_camera` with `make_viewmodel_camera_world(...)`, and `emit_draw_asset` with `viewmodel_local_to_world(...)`. Contact shadows (`CMD_CONTACT_SHADOWS`), volumetric spot cones (`SPOT_VOLUMETRIC`), and depth-buffer SSR (`CMD_SSR`) run in HDR right before the 5-mip Jimenez bloom pyramid so reflected highlights and light shafts bloom naturally.
7. Post-process configuration and composite (`emit_outline_config`, `emit_post_grade`, `emit_tonemap`, `emit_post_process`): emit `emit_outline_config`, `emit_post_grade`, `emit_tonemap`, and `emit_motion_blur` before `emit_post_process` (or before the first `emit_ui_quads`/`emit_ui_sprites`, which auto-triggers `postComposite` if `emit_post_process` did not run yet).
8. 2D UI overlay (`emit_ui_quads`, `emit_ui_sprites`): executes directly on the swapchain after 3D/2D post-processing in exact emitted order.
9. Audio (`emit_audio_mute`, `emit_sound_queue`, `emit_loop_bank`): can appear anywhere in the frame; executes on `web/audio.js` or `gota.audio_out`.

## Command Reference (`CmdWriter`)

Create a fresh writer per frame via `CmdWriter.new()` (or reset an existing writer with `w.reset()`) and return `w.cmd_len.to_u32()` from `step(...)`. Inspect buffer usage with `w.stats() -> CmdStats` (`cmd_len`, `data_len`, `idx_len`, `overflowed`) and reserve raw index slices with `w.alloc_indices(mut idx, count) -> Option<u32>`.

### Frame, Camera & Shadow Commands

- `emit_clear(mut cmd, mut data, r, g, b, a)`: linear/sRGB clear color `[0..1]`; clears color + depth and begins the scene FBO pass.
- `emit_clear_depth(mut cmd)`: clears depth buffer only (preserves color; ideal before viewmodel draws).
- `emit_shadow_pass(mut cmd, mut data, light_vp: Mat4, bias: f32, strength: f32)`: enters the near 2048px directional shadow pass (`bias ~ 0.0010..0.0016`, `strength` in `[0..1]`). Both backends enable slope-scaled depth offset (`polygonOffset(1.8, 2.0)`) and sample GLB shadows against the geometric normal to prevent wall striping on wide outdoor frustums.
- `make_shadow_cascade_views(camera_pos: Vec3, light_dir: Vec3, near_half: f32, far_half: f32, depth_range: f32) -> (Mat4, Mat4)`: builds texel-snapped near and far orthographic light view-projection matrices centered on `camera_pos` for jitter-free outdoor 2-cascade shadows.
- `emit_shadow_cascade_far(mut cmd, mut data, far_vp: Mat4, split_dist: f32, blend_width: f32)`: opt-in `CMD_SHADOW_CASCADE_FAR` (`30`) entering a second 2048px shadow cascade (allocated lazily on first use, auto-reset off each frame). Emit in exact order before `emit_clear`; fragments transition smoothly from near to far across `[split_dist - blend_width, split_dist]`:

```blood
let (near_vp, far_vp) = gota.render.make_shadow_cascade_views(cam_pos, sun_dir, 24.0, 96.0, 140.0)
w.emit_shadow_pass(mut cmd, mut data, near_vp, 0.0014, 0.85)
w.emit_draw_asset(mut cmd, mut data, ASSET_HERO, 0xffffffff, 0, hero_model, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)
w.emit_shadow_cascade_far(mut cmd, mut data, far_vp, 22.0, 4.0)
w.emit_draw_cached_instances(mut cmd, mut data, SLOT_TREES, ASSET_TREE, 0xffffffff, 0, 180.0, ASSET_TREE_LOD, 60.0)
w.emit_clear(mut cmd, mut data, 0.08, 0.12, 0.18, 1.0)
```
- `emit_camera(mut cmd, mut data, vp: Mat4, cam: Vec3, time_sec: f32, key_dir: Vec3, ambient: f32, fog_density: f32, exposure: f32)`:
  - `key_dir`: unit vector pointing toward the directional key light.
  - `ambient`: scalar ambient multiplier (`~0.1..0.35`).
  - `fog_density`: `0.0` disables distance fog; `0.015..0.15` applies smooth exponential fog (`1 - exp(-fog_density * dist)`).
  - `exposure`: multiplies with `emit_post_process` `exposure` (`<= 0.0` keeps `1.0` / previous camera exposure).
- `emit_fog_height(mut cmd, mut data, base_y: f32, height_falloff: f32, max_opacity: f32, aerial_sky_blend: f32)`: opt-in `CMD_FOG_HEIGHT` (`31`, auto-reset each frame) configuring exponential height fog above `base_y`, clamping total fog at `max_opacity` (`[0..1]`), and blending distant haze toward the skybox horizon color by `aerial_sky_blend` (`[0..1]`). Requires `fog_density > 0.0` in `emit_camera`.
- `emit_skybox(mut cmd, mut data, zenith_rgb: Vec3, horizon_rgb: Vec3, nadir_rgb: Vec3, sun_dir: Vec3, sun_rgb: Vec3, mist_strength: f32)`: colors in sRGB `[0..1]`; `mist_strength` in `[0..1]`.
- `emit_skybox_ext(mut cmd, mut data, zenith_rgb, horizon_rgb, nadir_rgb, sun_dir, sun_rgb, mist_strength, horizon_power, cloud_coverage, cloud_density, cloud_speed, cloud_scale, haze_strength, sun_glow, sky_tex_id: u32)`: opt-in `CMD_SKYBOX_EXT` (`39`, auto-reset each frame). `horizon_power` controls the horizon-to-zenith exponent (`0.52` legacy default; ~`0.20..0.30` for a steep blue zenith and tight warm horizon band). Procedural FBM clouds drift at `cloud_speed` and `cloud_scale`, horizon haze mixes at `haze_strength`, and sun halo/disc scale with `sun_glow`. A `sky_tex_id` in `1..31` samples a user equirectangular texture in both the skybox and the 5-mip GGX IBL env cubemap bake (`uEnvMap`), mapping top-of-image (`v = 0`) to zenith (`+Y`) at mip 0; bind sRGB-decoded textures (`srgb: true`). Non-finite inputs sanitize to safe defaults.
- `emit_wind(mut cmd, mut data, dir_x: f32, dir_z: f32, gust_strength: f32, speed: f32)`: opt-in `CMD_WIND` (`34`, auto-reset each frame to `0`) feeding `uWindParams`; wind vertex bending stays disabled while `gust_strength <= 0.0`.
- `emit_msaa(mut cmd, samples: u32)`: opt-in `CMD_MSAA` (`38`, auto-reset each frame to `1`) selecting offscreen 3D scene MSAA sample count; both backends clamp to hardware `MAX_SAMPLES`, match the MSAA color renderbuffer format strictly to `sceneFbo` (`RGBA16F` or `RGBA8`), resolve via `blitFramebuffer` before SSAO/post, and disable MSAA cleanly (`samples = 1`) if hardware allocation fails. `MASK` GLB materials enable `SAMPLE_ALPHA_TO_COVERAGE` on MSAA targets.
- `emit_custom_uniforms(mut cmd, mut data, slot: u32, x: f32, y: f32, z: f32, w: f32)`: opt-in `CMD_CUSTOM_UNIFORMS` (`33`, auto-reset to zero each frame) uploading up to `4` per-frame `vec4` slots (`slot` in `0..3`) exposed as `uniform vec4 uCustomParams[4]` across `world3d`, `glb*`, `postComposite` (3D), and `post2d`.
- `emit_environment(mut cmd, mut data, key_rgb: Vec3, sky_ambient_rgb: Vec3, ground_ambient_rgb: Vec3, fog_rgb: Vec3, env_spec_strength: f32)`: configures directional key RGB (linear, `(1,1,1)` = standard sunlight), sky/ground hemisphere ambient RGB (linear), fog RGB (sRGB `[0..1]` matching `emit_skybox`), and metallic reflection multiplier (`1.0` default).

### 3D Lights & Post-Processing

- `push_light(mut data, x, y, z, radius, r, g, b, intensity) -> bool` + `emit_lights(mut cmd, count, data_off)`: persistent scene point lights (up to `MAX_POINT_LIGHTS = 32`). Passing `count > 32` sets `w.overflowed = true` and clamps to `32`.
- `emit_point_lights(mut cmd, mut data, lights: [PointLight], count: u32)`: per-frame transient dynamic point lights (up to `MAX_POINT_LIGHTS = 32`, auto-reset each frame). `PointLight` holds `{ pos: Vec3, radius, r, g, b, intensity }`. Passing `count > 32` or `count > lights.len` sets `w.overflowed = true` and clamps to the available capacity.
- `select_nearest_point_lights(camera_pos: Vec3, lights: [PointLight], count: u32, fade_start: f32, fade_end: f32, mut out: [PointLight]) -> u32`: selects the closest active lights from a larger world pool into `out` (capped at `min(out.len, 32)`), sorted nearest-first with optional smooth distance fade between `fade_start` and `fade_end` (pass `fade_end <= fade_start` to disable fading).
- `emit_outline_config(mut cmd, mut data, strength: f32, depth_thresh: f32, r, g, b)`: screen-space depth-discontinuity ink outline (`strength = 0.0` disables).
- `emit_post_grade(mut cmd, mut data, grain_strength, chromatic_strength, saturation, contrast, tint_r, tint_g, tint_b)`: full-screen grade and grain in `postComposite` (`0, 0, 1, 1, 1, 1, 1` = identity; auto-reset each frame). Applies on 3D frames and on 2D frames when `emit_post_process` runs; 2D frames that omit `emit_post_process` use `CMD_LIGHT2D_AMBIENT` vignette, grain, and chromatic split via `POST_2D_FS`.
- `emit_ssao(mut cmd, mut data, strength: f32, radius: f32, bias: f32)`: opt-in half-res depth SSAO and short-range ground contact shadows with separable bilateral blur (`strength = 0.0` default off per frame; protects HDR emissives and skips viewmodels drawn after `emit_clear_depth`).
- `emit_ssao_default(mut cmd, mut data)`: one-line convenience wrapper calling `emit_ssao(..., 0.72, 0.48, 0.025)`.
- `emit_tonemap(mut cmd, mode: i32)`: selects `TONEMAP_ACES` (`0`, default), `TONEMAP_AGX` (`1`, Blender AgX), or `TONEMAP_PBR_NEUTRAL` (`2`, Khronos PBR Neutral) for the current frame.
- `emit_post_process(mut cmd, mut data, bloom_threshold, bloom_strength, vignette, exposure)`: runs the 5-mip Jimenez progressive bloom pyramid (13-tap Karis prefilter + 9-tap tent upsample), optional SSAO composite, camera-velocity motion blur (when `CMD_MOTION_BLUR` activates) or FXAA, selected tonemapper, outlines, vignette, `CMD_POST_GRADE`, and `postProcessFs`.

### Extended 3D Lighting, Terrain Splatting, SSR, Motion Blur & Decals (Opcodes `41..48`)

All eight commands auto-reset to disabled defaults at the start of every frame and allocate extra GPU FBOs lazily on first use:

- `CMD_LIGHTING_QUALITY` (`41`): `emit_lighting_quality(mut cmd, mut data, foliage_sss, sss_distortion = 0.35, wet_clearcoat_boost = 0.0, spec_aa_strength = 1.0)`. Controls backlit subsurface translucency on `MAT_FLAG_FOLIAGE` / `MAT_FLAG_TRANSLUCENT` materials (combined with per-material `extras.gotaSubsurface`), optional upward-facing wet clearcoat boost, and Tokuyoshi-Kaplanyan geometric specular AA (`1.0` default; flat surfaces stay unchanged). GLB materials carrying `KHR_materials_clearcoat` (`clearcoat_factor`, `clearcoat_roughness`) evaluate an energy-conserving dual-lobe clearcoat BRDF across directional sun, spot lights, and 5-mip IBL.
- `CMD_TERRAIN_SPLAT` (`42`): `emit_terrain_splat(mut cmd, mut data, cfg: TerrainSplatConfig)` (`DEFAULT_TERRAIN_SPLAT`). Bakes four albedo (`albedo_tex_ids`, `srgb: true`, `wrap: repeat`, `.a` optional height) and four normal (`normal_tex_ids`, `normal: true`, `wrap: repeat`) texture slots lazily into `GL_TEXTURE_2D_ARRAY` mip pyramids on units `10` and `11`. Active on draws tagged `MAT_FLAG_TERRAIN_SPLAT` (`16`), reading linear `COLOR_0` RGBA weights `[layer0, layer1, layer2, layer3]` (matching `gota.world.TerrainMeshConfig { encode_mask_in_color: true }`) and blending planar XZ sampling into Golus whiteout triplanar sampling between `triplanar_ny_start` (`0.78`) and `triplanar_ny_full` (`0.55`).
- `CMD_SPOT_LIGHTS` (`43`) & `CMD_SPOT_SHADOW_PASS` (`44`): `SpotLight` (`EMPTY_SPOT_LIGHT`, 16 floats: `pos`, `range`, `dir`, `intensity`, `r`, `g`, `b`, `inner_cos`, `outer_cos`, `vol_density`, `vol_anisotropy`, `flags`) and `make_spot_light_vp(spot, near_plane = 0.25) -> Mat4`. `emit_spot_lights(mut cmd, mut data, lights, count)` uploads up to `8` spot lights (`SPOT_CAST_SHADOW = 1`, `SPOT_VOLUMETRIC = 2`). `emit_spot_shadow_pass(mut cmd, mut data, slot, spot_vp, bias = 0.0018)` renders shadow casters into scissored 512px tile `slot` (`0..3`) of the lazy `1024x1024` `DEPTH_COMPONENT24` spot atlas (unit `12`), sampled with tile-clamped 3x3 PCF in lit passes and single-tap Henyey-Greenstein raymarching in the additive volumetric cone pass.
- `CMD_CONTACT_SHADOWS` (`45`): `emit_contact_shadows(mut cmd, mut data, strength = 0.65, ray_length = 0.32, thickness = 0.08, max_dist = 45.0)`. Runs an 8-step depth-buffer screen-space shadow march along `uKeyDir` onto `scene_color_only_fbo` (`DST_COLOR, ZERO`) before bloom.
- `CMD_SSR` (`46`): `emit_ssr(mut cmd, mut data, strength = 0.85, max_roughness = 0.45, max_dist = 35.0, thickness = 0.25, border_fade = 0.12, max_steps = 24.0, flat_wet_boost = 0.0)`. Encodes material reflectivity into `scene_color_tex.a` (zero extra MRT), raymarches `uDepthTex` with 5-step binary refinement into lazy `scene_hdr_b_fbo`, and blends screen-space reflections with prefiltered `uEnvMap` fallback before Karis bloom.
- `CMD_MOTION_BLUR` (`47`): `emit_motion_blur(mut cmd, mut data, strength = 0.65, max_radius_px = 20.0, sky_factor = 0.15, reset = false)`. Reprojects world pixels using the previous frame's `world_cam_vp` inside `postComposite` (zero extra FBO) with depth-discontinuity rejection to prevent foreground-to-sky bleed; pass `reset = true` on camera cuts.
- `CMD_DRAW_DECALS` (`48`): `DecalBox` (`EMPTY_DECAL_BOX`, 40 floats: `model`, `inv_model`, `r`, `g`, `b`, `a`, `tex_id`, `roughness`, `normal_fade`, `flags`), `DecalBox.from_trs(pos, yaw, pitch, roll, size, tex_id, flags) -> DecalBox`, and `emit_draw_decals(mut cmd, mut data, decals, count)` (up to `128` OBBs). Renders back-face instanced unit cubes against `uDepthTex` on `scene_color_only_fbo` with alpha, `DECAL_FLAG_MULTIPLY`, or `DECAL_FLAG_EMISSIVE` blending, normal-angle fade (`normal_fade`), and an optional `GL_MAX` wetness alpha subpass (`DECAL_FLAG_WRITE_WETNESS`) feeding `CMD_SSR`.

### GPU Texture Units, Uniform Budget & Lazy VRAM

- Active texture units never exceed `12 / 16`: units `0..8` carry PBR maps, sun shadows, `uEnvMap` (unit `5`), and `uBoneTex` (unit `7`); unit `9` carries `uSkyTex` in sky/env passes; units `10` and `11` carry `uTerrainAlbedoArray` and `uTerrainNormalArray`; unit `12` carries `uSpotShadowAtlas`. Units `13..15` remain free.
- `GLB3D_FS` uses at most `217 / 224` fragment uniform `vec4` vectors even with all shader hooks active, staying strictly inside the WebGL2 / OpenGL ES 3.0 minimum of `224`.
- Lazy VRAM lifecycle at `1920x1080`: games that omit opcodes `41..48` allocate `0 B` of extra VRAM. Peak allocation with all features active totals `~31.25 MB` (`4.00 MB` spot shadow atlas, `10.66 MB` for 512px 4-layer albedo + normal mip arrays, `16.59 MB` `RGBA16F` `scene_hdr_b_fbo`; `scene_color_only_fbo` and `terrain_bake_fbo` reuse existing textures with `0 B` extra). All lazy targets release on `resize`, `destroy`, and WebGL context loss.

### 3D Geometry & GLB Assets

- `emit_world_bind_tex(mut cmd, tex_id: u32)`: binds `tex_id` (`1..31`) or unbinds (`0`) for subsequent `emit_draw_mesh` calls.
- `emit_world_material(mut cmd, mut data, roughness: f32, metallic: f32, material_id: u32, material_flags: u32)`: emits `CMD_WORLD_MATERIAL` (`40`, auto-reset to `(0.34, 0.0, 0, 0)` each frame), setting `uWorldRoughness`, `uWorldMetallic`, `uMaterialId`, and `uMaterialFlags` for subsequent `world3d` and `worldInst3d` draws (visible inside `post_pbr.glsl` and `world_custom.glsl`).
- `emit_draw_mesh(mut cmd, mut data, mesh_id, flags, model: Mat4, tint_r, tint_g, tint_b, tint_a, em_r, em_g, em_b, shading)`: draws uploaded procedural mesh `0..63`.
- Instanced procedural meshes (`CMD_DRAW_MESH_INSTANCED`, opcode `32`): draws repeated procedural meshes (`0..63`) in one instanced draw call across both PBR and directional shadow passes:
  - `MeshInstance`: `@repr(C)` 12-float record `{ tx, ty, tz, yaw, sx, sy, sz, shading, r, g, b, em_boost }` (`MeshInstance.new(pos, yaw, scale)` and `EMPTY_MESH_INSTANCE`). Sets per-instance linear emissive glow to `pow(baseCol, 2.2) * max(em_boost, 0.0)`.
  - `emit_draw_mesh_instances(mut cmd, mut data, mesh_id, flags, instances: [MeshInstance], instance_count)`: copies `instance_count` records into `data` and emits `CMD_DRAW_MESH_INSTANCED` (sets `w.overflowed = true` on buffer or slice overflow).
  - Low-level streaming helpers `push_mesh_instance(mut data, inst: MeshInstance) -> bool` and `emit_draw_mesh_instanced(mut cmd, mesh_id, instance_count, flags, data_off)` allow sharing one uploaded instance slice across shadow and main passes.
- `emit_draw_asset(mut cmd, mut data, asset_id, part_mask, flags, model: Mat4, tint_r, tint_g, tint_b, tint_a, em_r, em_g, em_b, shading)`: draws static GLB asset `0..127` (`0` works as a valid asset ID, independent of texture slot `0`; `part_mask = 0xffffffff` draws all parts, or combine `ASSET_<NAME>_PART_<NODE>` bitmasks emitted by `gota.glb_tools gen-manifest`).
- `emit_draw_skinned_asset(mut cmd, mut data, asset_id, part_mask, flags, model: Mat4, tint_r, tint_g, tint_b, tint_a, em_r, em_g, em_b, shading, bones: [Mat4], bone_count: u32)`: draws up to `32`-bone GPU-skinned GLB asset.
- `push_instance(mut data, tx, ty, tz, yaw, sx, sy, sz, shading, r, g, b, em_boost) -> bool` + `emit_draw_asset_instanced(mut cmd, asset_id, instance_count, flags, data_off)`: draws instanced GLB meshes (12-float `AssetInstance`/`MeshInstance` path unchanged).
- `AssetInstanceExt`: `@repr(C)` 16-float record `{ tx, ty, tz, yaw, pitch, roll, sx, sy, sz, shading, r, g, b, em, wind_amp, wind_phase }` (`AssetInstanceExt.new(pos, yaw, scale)` and `EMPTY_ASSET_INSTANCE_EXT`). `push_asset_instance_ext(mut data, inst) -> bool`, `emit_draw_asset_instanced_ext(mut cmd, asset_id, instance_count, flags, data_off)`, `emit_draw_asset_instanced_ext_masked(mut cmd, asset_id, instance_count, flags, data_off, part_mask)`, and `emit_draw_asset_instances_ext(mut cmd, mut data, asset_id, flags, instances, count)` emit `CMD_DRAW_ASSET_INSTANCED_EXT` (`35`). `emit_draw_asset_instanced_ext_masked` filters drawn GLB parts across both main PBR and directional shadow passes (omitting `part_mask` defaults to `0xffffffff`). Both main and shadow vertex shaders apply YXZ yaw/pitch/roll rotation and height-masked wind bending `bend = max(localPos.y, 0.0)^1.5 * wind_amp * gust * sin(time * speed + worldPhase + wind_phase)` along world XZ wind direction, keeping roots pinned at `localPos.y <= 0`. Both backends pre-scan `CMD_CAMERA` before shadow passes so shadow wind silhouettes and LOD splits match the current frame's camera position and time.
- Cached GPU instance buffers: `emit_upload_asset_instances(mut cmd, mut data, slot: u32, instances: [AssetInstanceExt], count)` emits `CMD_UPLOAD_ASSET_INSTANCES` (`36`) into persistent slot `0..31` once (pass `count = 0` to clear a slot). `emit_draw_cached_instances(mut cmd, mut data, slot, asset_id, part_mask, flags, max_dist = 0.0, lod_asset_id = 0, lod_dist = 0.0)` emits `CMD_DRAW_CACHED_INSTANCES` (`37`), drawing the cached buffer in shadow and main passes with zero per-frame VBO upload. Non-zero `max_dist` culls instances with XZ distance `>= max_dist` in the vertex shader; non-zero `lod_dist` with a loaded `lod_asset_id` splits near `asset_id` (`< lod_dist`) and far `lod_asset_id` (`>= lod_dist`) draws cleanly without double-drawing at the boundary.
- CPU LOD helpers: `select_instance_lod(camera_pos, instance_pos, max_dist, lod_dist) -> InstanceLod` (`.Culled` / `.Base` / `.Reduced`, matching shader XZ distance and exclusive upper bounds), `resolve_instance_lod_asset(lod, base_asset_id, lod_asset_id) -> Option<u32>`, and `partition_asset_instances_ext_by_lod(camera_pos, instances, count, max_dist, lod_dist, mut base_out, mut lod_out) -> (u32, u32)` pre-split instance arrays for separate cached near/far slots or asset IDs.
- Instanced GPU skinning (`CMD_DRAW_SKINNED_INSTANCED`, opcode `29`): draws animated character crowds in one instanced draw per GLB part in both PBR and shadow (`OPAQUE` and `MASK`) passes, sampling a shared `RGBA32F` bone palette texture (`uBoneTex`, `128 x pose_count`, up to `32` bones per pose) bound to texture unit `7`:
  - `SkinnedInstance`: `@repr(C)` 24-float record `{ model: Mat4, tint_r, tint_g, tint_b, tint_a, pose_slot: u32, em_boost, shading, pad }` (`SkinnedInstance.new(model, pose_slot)` and `EMPTY_SKINNED_INSTANCE`). Both `CMD_DRAW_SKINNED_INSTANCED` and `CMD_DRAW_ASSET_INSTANCED` preserve baked GLB `emissiveFactor`, `emissiveTexture`, and `KHR_materials_emissive_strength` intact when `em_boost = 0.0`, and add `albedo * em_boost` on top when `em_boost > 0.0`.
  - `write_skinned_pose(mut bone_palettes: [f32], pose_slot: u32, bones: [Mat4], bone_count: u32) -> bool`: packs up to `16` bone matrices into `bone_palettes[pose_slot * 256 ..]`, filling unused bone slots with identity; pass `bones_per_pose = 32` to `emit_draw_skinned_instanced_asset_ex` with `512`-float rows (`SKINNED_POSE_STRIDE_32`) for `17..32` joint rigs.
  - `emit_draw_skinned_instanced_asset(mut cmd, mut data, asset_id, part_mask, flags, instances: [SkinnedInstance], instance_count, bone_palettes: [f32], pose_count)` and `emit_draw_skinned_instanced_asset_ex(..., bones_per_pose: u32)`: copy instances and bone palette rows into `data` and emit `CMD_DRAW_SKINNED_INSTANCED`.
  - Low-level streaming helpers `push_skinned_instance(mut data, inst) -> bool`, `push_skinned_pose(mut data, bones, bone_count) -> bool`, and `emit_draw_skinned_instanced(mut cmd, asset_id, part_mask, flags, instance_count, instance_off, pose_count, palette_off)` allow sharing one uploaded palette offset across shadow and main passes so the GPU skips duplicate `uBoneTex` uploads.

### Procedural `MeshBuilder`

- `MeshBuilder.begin(w) -> MeshBuilder`
- `mb.has_geometry() -> bool`
- `mb.vert(mut w, mut data, p, n, r, g, b, shading) -> u32` / `mb.tri(mut w, mut idx, a, b, c)` / `mb.quad(...)` + `mb.finish(mut w, mut cmd, mesh_id)` (10-float stride).
- `mb.vert_uv(mut w, mut data, p, n, r, g, b, shading, u, v) -> u32` / `mb.quad_uv(mut w, mut data, mut idx, p0, p1, p2, p3, n, r, g, b, shading, u0, v0, u1, v1)` + `mb.finish_uv(mut w, mut cmd, mesh_id)` (12-float stride with UVs).

### 2D World, UI & Audio Commands

- `emit_camera_2d(mut cmd, mut data, center_x, center_y, zoom, rot_rad, virtual_w, virtual_h)`: sets 2D orthographic world projection (`virtual_w/h <= 0` falls back to canvas pixel size).
- `emit_light2d_ambient(mut cmd, mut data, r, g, b, intensity, vignette, grain, chromatic_split)`: sets 2D ambient lighting and 2D post effects.
- `emit_point_lights_2d(mut cmd, mut data, lights: [PointLight2D], count)`: uploads up to `32` 2.5D point lights (`{ x, y, z_height, radius, r, g, b, intensity }`).
- `push_sprite_2d(...) -> bool` + `emit_sprite_batch(mut cmd, sprite_count, data_off)`: emits instanced 2D sprites (normally driven through `gota.sprite.SpriteBatch`).
- `push_ui_quad(...)` / `push_solid_quad(...)` + `emit_ui_quads(mut cmd, tex_id, quad_count, data_off)`: axis-aligned UI quads and SDF glyphs (`tex_id = 0` for solid/SDF font). Compound `gota.ui` widgets (`draw_banner_toast`, `draw_segmented_bar`, `draw_button`, etc.) emit `CMD_UI_QUADS` internally; close any open manual quad batch before invoking them.
- `push_ui_sprite(...)` / `push_ui_sprite_rot(...)` / `push_ui_quad_rot(...)` / `push_ui_nine_slice(...)` + `emit_ui_sprites(mut cmd, tex_id, flags, sprite_count, data_off)`: rotated/textured/9-slice UI quads.
- `emit_sound_queue(mut cmd, mut data, mut q: SoundQueue) -> u32`, `emit_loop_bank(mut cmd, mut data, bank: LoopBank) -> u32`, `emit_audio_mute(mut cmd, muted: bool)`.
- Native execution note: `Renderer2D.execute_with_audio` and `Renderer3D.execute_with_audio` take `data_len` as a bounds check, so passing the full backing buffer length (`data.len()`) works safely whenever the game's `step` returns only `cmd_len`.
