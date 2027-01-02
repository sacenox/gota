# 3D GLB Assets, `gota.glb_tools`, Materials, `gota.rig`, Instanced Skinning, `gota.nav`, and `gota.world`

Gota loads standard binary glTF 2.0 (`.glb`) assets exported from any 3D tool, including Blender, Blockbench, Baku (`ba`), pure-Blood `gota.gltf.GlbWriter` generators, or existing `.glb` libraries. Process manifests, collision meshes, pivots, and embedded textures with `gota.glb_tools` so browser WebGL2 and native hosts consume identical assets.

## Pure-Blood GLB 2.0 Authoring (`gota.gltf.GlbWriter`, `caps: []`)

Never hand-roll glTF JSON, binary GLB chunk serialization, or PNG codecs in Blood. Use `gota.gltf.GlbWriter` (`pkg/gltf/writer.blood`, `caps: []`), which writes spec-compliant `.glb` files supporting `COLOR_0` vertex colors (linear space; `color_components: 3` or `4`), `TANGENT` (`compute_tangents`), full PBR texture slots (`base_color_texture`, `normal_texture`/`normal_scale`, `metallic_roughness_texture`, `occlusion_texture`/`occlusion_strength`, `emissive_texture`), `material_flags` (`extras.gotaMaterialFlags`, including `MAT_FLAG_TERRAIN_SPLAT = 16`), `clearcoat_factor` / `clearcoat_roughness` (`KHR_materials_clearcoat`), `subsurface_strength` (`extras.gotaSubsurface`), `emissive_factor` + `emissive_strength` (`KHR_materials_emissive_strength`), `AlphaMode.Opaque` / `.Mask` / `.Blend`, `double_sided`, `SamplerSpec` (`WRAP_*`/`FILTER_*`, `add_sampler`, `add_png_texture_with_sampler`), embedded PNG textures (`add_png_texture` paired with pure `caps: []` `gota.gltf.{encode_rgba_png, decode_rgba_png, fix_alpha_edges_rgba_ex, derive_normal_map_sobel, pack_orm_map, resize_rgba_bilinear}`), hierarchical nodes, skeletal skins (`add_skin`, validating parent-before-child topological joint order), and TRS animation clips (`add_animation` + `add_anim_channel` with `AnimPath.Translation` / `.Rotation` / `.Scale` and `AnimInterpolation.Linear` / `.Step`). Call `w.finish_glb_checked()?` to fail loudly on empty zero-primitive meshes or nodes instead of emitting empty geometry:

```blood
let w = gota.gltf.GlbWriter.new()
let tex_idx = w.add_png_texture(png_bytes)?
let mat_idx = w.add_material(gota.gltf.MaterialSpec {
    name: "stone"
    base_color_factor: [1.0, 1.0, 1.0, 1.0]
    roughness_factor: 0.85
    base_color_texture: tex_idx.to_i32()
})?
let prim = gota.gltf.PrimitiveData.new(mat_idx.to_i32())
let mesh_idx = w.add_mesh("wall")
w.add_primitive(mesh_idx, prim)?
let _ = w.add_node(gota.gltf.NodeSpec { name: "wall", mesh: mesh_idx.to_i32() })?
let glb_bytes = w.finish_glb_checked()?
```

Output bytes round-trip cleanly through `gota.gltf.parse_glb`, `gota.rig`, `gota.glb_tools`, `web/glb.js`, and `Renderer3D`.

## `gota.glb_tools` CLI Recipes

Every `gota.glb_tools` command writes atomically with `0644` permissions so static web servers serve generated assets without manual `chmod`. Always run `blood run gota.glb_tools.main -- ...` from a `gota` checkout and pass paths to your external game files. Running it inside a game workspace fails with `expected exactly one build entry` because `gota.glb_tools` lives in the `gota` workspace.

### 0. Asset Inspection (`info`)

Inspect any `.glb` or `.grig` file for node/mesh/primitive/triangle counts, `TANGENT`/`SKIN` flags, world-space bounds, embedded clips, materials (`alphaMode`, `doubleSided`, `gotaMaterialFlags`), embedded images (including KTX2 BC1/BC3/BC5 format, dimensions, mip count, and GPU VRAM bytes), and warnings (empty meshes, empty-mesh nodes, non-finite bounds):

```bash
blood run gota.glb_tools.main -- info web/assets/hero.glb
blood run gota.glb_tools.main -- info web/assets/hero.grig
```

### 1. External GLB Conditioning (`normalize`)

Condition sculpted, photogrammetry, or AI-3D `.glb` assets into canonical meters, `-Z` forward, grounded pivot, rebuilt crease normals and `TANGENT` attributes, downscaled/alpha-bled textures, and optional derived Sobel normal + ORM maps in one pure-Blood pass:

```bash
blood run gota.glb_tools.main -- normalize raw.glb -o web/assets/hero.glb \
  --target-height 2.5 --ground bottom-center --forward +x --derive-pbr --max-tex 1024
```

- Static meshes bake node transforms into vertex buffers (flipping winding on negative determinants, including non-indexed primitives); skinned meshes fold non-joint Armature parent transforms into root joints and update `inverseBindMatrices`.
- Fails safely when input carries `animations` unless `--drop-animations` is passed (run `glb_tools rig` first to keep animation clips).

### 2. Automatic QEM LOD Generation (`lod`)

Generate Garland-Heckbert QEM LOD tiers (`_lod1.glb`, `_lod2.glb`, ...) while preserving exact node order, primitive order, material indices, and `PART_*` bitmasks across all tiers, and optionally patch `"lods"` in `assets.json` (up to `4` tiers):

```bash
blood run gota.glb_tools.main -- lod web/assets/hero.glb \
  --ratios 0.4,0.15 --dists 40,110 --manifest-spec assets.json --asset HERO
```

### 3. Collision Extraction (`collision` + `.gcol`)

Extract world-space triangles from a single `.glb` or a JSON scene instance list (`[{"glb": "prop.glb", "pos": [x,y,z], "rot_y": rad, "scale": [sx,sy,sz], "surface": 0}]`):

```bash
blood run gota.glb_tools.main -- collision level.glb --out game/level_col.blood --out-bin web/assets/level.gcol --scale 1.0 --surface-id 0 --namespace my_game
```

The generated `.blood` file contains zero comments (`caps: []`) and exports `COLLISION_TRI_COUNT: u32`, `COLLISION_BVH_NODE_COUNT: u32`, `COL_BIN_TRIS: u64`, `COL_BIN_NODES: u64`, and `push_collision_tris(mut tris: Vec<gota.physics.Tri>)` for direct compilation into both WASM and native `game/` (stderr also logs `collision: COL_BIN_TRIS=..., COL_BIN_NODES=...`). For runtime binary loading, read `.gcol` (`GCOL_MAGIC`, 16-byte header + 40 bytes/triangle) via `std.sys.Fs.read` on native (or fetch inside `bootGame({ onInit })` into a WASM export on web), size fixed `@repr(C)` arrays using `COL_BIN_TRIS` and `COL_BIN_NODES`, and load directly with fail-loud `gota.physics.load_col_bin_into(bytes, mut nodes, mut tris)` (or decode with `load_collision_bin`, build with `Bvh.build`, and export via `Bvh.export_into_exact`). Undersized slices fail with `ColError.BufferTooSmall { needed_tris, needed_nodes }` instead of silently truncating collision geometry.

### 4. Asset Manifest & Multi-LOD Bindings (`gen-manifest`)

Generate 0-indexed `manifest.json` (GLB asset IDs `0..127`, independent of texture slot `0`) and typed Blood constants from declarative `assets.json` using web-root-relative paths (`{"assets": [{"const_name": "ASSET_CRATE", "name": "crate", "path": "assets/crate.glb", "double_sided": false, "lods": [{"path": "assets/crate_lod1.glb", "minDist": 45.0}]}], "rigs": [{"prefix": "HERO", "fn_prefix": "hero", "path": "hero_rig.json"}]}`):

```bash
blood run gota.glb_tools.main -- gen-manifest [--shaders-dir <dir>] [--namespace <ns>] [--prefix <PREFIX>] assets.json web/assets/manifest.json game/assets_gen.blood
```

`gen-manifest` honors explicit `"id"` (`0..127`) entries, tri-state `"double_sided"` (`false` default, `true`, or `"gltf"`), and optional `"lods"` chains (up to `4` entries with finite `minDist > 0`, strictly ascending). Both `web/gpu.js` and `pkg/native_host` switch manifest LODs automatically by horizontal XZ camera distance across `CMD_DRAW_ASSET`, `CMD_DRAW_ASSET_INSTANCED`, `CMD_DRAW_ASSET_INSTANCED_EXT`, and `CMD_DRAW_CACHED_INSTANCES` (explicit `lod_asset_id` in `emit_draw_cached_instances` keeps override precedence). `gen-manifest` rejects duplicate IDs or duplicate generated constants, resolves each base `.glb` for `PART_*` bitmask constants (`pub const <ASSET_CONST>_PART_<NODE>: u32 = 1u32 << <idx>`), and records active `web/shaders/*.glsl` hooks under `"shaders"` for zero-404 browser loading.

### 5. Pivot Re-Centering & Buffer Packing (`pivots` / `pivots-pack`)

Re-center mesh pivots from inspect JSON files; prefer `pivots-pack` to also deduplicate buffer views:

```bash
blood run gota.glb_tools.main -- pivots-pack model.glb inspect.json
```

### 6. Pure-Blood Texture Compression (`optimize-textures`)

Compress embedded GLB textures in pure Blood (zero ImageMagick or BasisU dependencies) in either portable glTF 2.0 mode (`--format jpeg-png`) or shipping GPU block-compressed mode (`--format ktx2-bcn`):

```bash
blood run gota.glb_tools.main -- optimize-textures --format ktx2-bcn --max-dim 1024 --max-mr 512 web/assets/*.glb
blood run gota.glb_tools.main -- optimize-textures --format jpeg-png --max-dim 1024 --max-mr 512 --quality 85 web/assets/*.glb
```

- `--format ktx2-bcn` embeds ZLIB-supercompressed KTX 2.0 (`image/ktx2`) mip chains (`BC1_SRGB` opaque albedo 8:1 VRAM, `BC3_SRGB` `MASK`/`BLEND` with coverage-preserving alpha mips 4:1 VRAM, `BC5_UNORM` tangent-space normals 4:1 VRAM, `BC1_UNORM` or `--orm-format png` for ORM). Both `web/glb.js` and `pkg/native_host` upload directly via `compressedTexImage2D` / `glCompressedTexImage2D`, fall back to pure-JS / pure-Blood BCn decode when extensions lack support, and reconstruct BC5 normal Z in `perturbNormal`.
- `--format jpeg-png` encodes opaque albedo/emissive as pure-Blood baseline JPEG and keeps `MASK`/`BLEND`, normal, and ORM maps lossless PNG.

### 7. Rig Baking (`rig` -> `.grig` + `.blood`)

Bake a GLB skin (`--skin 0`) and all embedded clips (auto-computed glTF durations) into a `.grig` binary (`GRIG_MAGIC`) and/or a zero-comment `caps: []` `.blood` module exporting `<NAME>_JOINT_COUNT`, `<NAME>_CLIP_COUNT`, `<NAME>_KEY_COUNT`, clip index/duration constants, and embedded `RIG_GRIG` / `<NAME>` bytes:

```bash
blood run gota.glb_tools.main -- rig hero.glb --out-bin web/assets/hero.grig --out-blood game/hero_rig.blood --namespace my_game --const HERO_RIG --fps 30 --key-tol 0.001
```

### 8. NavMesh Baking (`nav` -> `.gnav` + `.blood`)

Voxelize a `.glb`, scene `.json`, or `.gcol` file into a multi-level convex-polygon `.gnav` v1/v2 binary and/or `caps: []` `.blood` module (`NAV_POLY_COUNT`, `NAV_BIN_VERTS`, `NAV_BIN_POLYS`, `NAV_BIN_GRID_OFFSETS`, `NAV_BIN_GRID_REFS`, `NAV_BIN_BYTES`, `load_nav()`). Pass `--area-mask trail_,bridge_`, `--exclude-mask water_,creek_`, `--corridor-cost 0.5`, and `--terrain-cost 1.0` to tag preferred trails, preserve narrow bridges across radius erosion, and exclude unwalkable geometry:

```bash
blood run gota.glb_tools.main -- nav level.glb --out-bin web/assets/level.gnav --out-blood game/level_nav.blood --namespace my_game --radius 0.45 --height 2.0 --max-slope 45.0 --step-height 0.45 --area-mask trail_,bridge_ --exclude-mask water_
```

## glTF 2.0 Material & Rendering Rules

Both `web/gpu.js` and `pkg/native_host` (`Renderer3D`) enforce identical glTF 2.0 material semantics:

| glTF Material Mode / Ext | Engine Behavior |
| :--- | :--- |
| `alphaMode: "OPAQUE"` | Standard Cook-Torrance GGX PBR, depth writes enabled, fast unmasked 2048px directional shadow pass |
| `alphaMode: "MASK"` | Screen-space derivative sharpening (`fwidth(alpha)`), `SAMPLE_ALPHA_TO_COVERAGE` on MSAA targets (`emit_msaa`), coverage-preserving alpha mip rescale on upload, and shadow cutout discard (`shadowMask*`) |
| `alphaMode: "BLEND"` | Alpha-blended (`SRC_ALPHA, ONE_MINUS_SRC_ALPHA`, `depthMask(false)`) full Cook-Torrance GGX PBR with zero forced glass rim |
| `KHR_materials_transmission` | `transmissionFactor > 0.0` activates transmissive Fresnel glass highlights scaled by `transmissionFactor` |
| `KHR_materials_clearcoat` | `clearcoatFactor` + `clearcoatRoughnessFactor` evaluate an energy-conserving dual-lobe clearcoat BRDF across sun, spot lights, and 5-mip IBL with geometric specular AA |
| `extras.gotaSubsurface` | Per-material backlit subsurface translucency strength (`[0..2]`), combining with `CMD_LIGHTING_QUALITY` on `MAT_FLAG_FOLIAGE` / `MAT_FLAG_TRANSLUCENT` meshes |
| `MAT_FLAG_TERRAIN_SPLAT` (`16`) | Reads linear `COLOR_0` RGBA weights `[layer0..3]` against `CMD_TERRAIN_SPLAT` 4-layer `GL_TEXTURE_2D_ARRAY` albedo/normal pyramids with Golus whiteout triplanar blending on steep slopes |
| `KHR_materials_emissive_strength` | Multiplies linear `emissiveFactor` for 5-mip Jimenez HDR bloom pickup; pair with `emit_tonemap(TONEMAP_AGX)` to preserve saturated amber/orange rib separation |
| `TANGENT` + `normalTexture` | Uses exported MikkTSpace `VEC4` `TANGENT` attributes (transformed by skinning matrices on skinned meshes) and falls back to `dFdx`/`dFdy` cotangent frames when omitted; samples all GLB textures with up to 8x anisotropic filtering |
| `occlusionTexture` / ORM R-channel | Drives both diffuse ambient AO and Lagarde/de Rousiers specular AO (`specAO`) on prefiltered IBL cubemap reflections; high-roughness matte and `MASK` foliage materials (`uMaterialId`, `uMaterialFlags`) attenuate grazing IBL specular automatically |
| `doubleSided` | Controlled per asset in `manifest.json` or overridden via `bootGame({ assetOptions })` and `Renderer3D.load_manifest_dir_with(..., default_ds)` (`.Off`, `.Gltf`, `.Always`) |

Author `COLOR_0` vertex colors in linear space (both backends multiply `COLOR_0` directly into linear albedo). Export MikkTSpace `TANGENT` attributes whenever a model carries a `normalTexture`, and inspect parsed primitives directly with `gota.gltf.parse_glb` (`Primitive.has_tangents`, `Primitive.morph_targets`).

## Skeletal Rigging (`gota.rig`) & Instanced GPU Skinning (`CMD_DRAW_SKINNED_INSTANCED`)

- Hard skinning ceiling: `MAX_SKIN_JOINTS = 32` (`MAX_FK_JOINTS = 32`) bones per pose and `MAX_MORPH_TARGETS = 4` per primitive.
- Topological joint ordering: `Skeleton.read_glb` and `glb_tools rig` require `skins[0].joints` to list parent joints before child joints in topological order.
- Auto-duration clips, looping, key decimation, and `.grig`: inspect clips with `gota.rig.list_clips(glb_bytes)`, load clips directly via `Skeleton.read_clip_auto[_opts]` or `read_clip_by_index[_opts]`, evaluate cyclic loops with `SampleWrap.Loop`, and decode baked `.grig` binaries via `gota.rig.load_rig_bin(bytes)` (native `Vec`) or flat `@repr(C)` `load_rig_bin_into(bytes, mut skel, mut clips, mut keys)` once in `State.init()`.
- Zero-alloc WASM skinning & reusable `PoseCache`: store `Skeleton` (`EMPTY_SKELETON`), `[RigClipMeta; N]`, `[TrsKey; K]`, and a flat `PoseCacheHeader` + `[f32]` palette + `[u32]` stamp array in `@repr(C) State`, evaluate each actor pose once per frame via `eval_flat_clip_loop` / `blend_flat_clips_loop` into `pose_cache_store`, and reuse the cached slice across shadow and main passes (`pose_cache_get_slice` / `pose_cache_read_matrices`).
- Instanced crowd skinning (`CMD_DRAW_SKINNED_INSTANCED`): pack shared animated poses into `[f32]` rows (`256` floats for 16-bone rows via `write_skinned_pose`, or `512` floats via `SKINNED_POSE_STRIDE_32` with `emit_draw_skinned_instanced_asset_ex(..., 32u32)` for 17..32-bone rigs), fill `[SkinnedInstance]` records (`em_boost = 0.0` preserves baked GLB emissive; `em_boost > 0.0` adds `albedo * em_boost`), and emit once for shadow and main passes. Both WebGL2 and native `Renderer3D` sample `uBoneTex` on unit `7` across PBR and shadow (`OPAQUE` + `MASK`) passes.
- Pure parser: `gota.gltf.parse_glb(bytes)` runs in `caps: []` code and exposes `GlbDocument`, `Primitive.tangents`, `Primitive.min`/`max`, `Primitive.morph_targets`, and `extract_world_triangles(doc, root_xform)`.

## Multi-Level 3D Navigation (`gota.nav`, `caps: []`)

- Spatial grid resolution: `NAV_MIN_CELL_SIZE = 0.5` m (`NAV_DEFAULT_CELL_SIZE = 2.0` m, `NAV_MAX_GRID_DIM = 256` per XZ axis) keeps dense village and town lookups fast without leaking across nearby rooms or ledges.
- Flat `@repr(C)` WASM pattern: size fixed arrays in `State` with literal bounds >= `NAV_BIN_VERTS`, `NAV_BIN_POLYS`, `NAV_BIN_GRID_OFFSETS`, and `NAV_BIN_GRID_REFS`, decode `.gnav` once in `State.init()` with `load_nav_bin_into(NAV_BIN_BYTES, mut s.verts, mut s.polys, mut s.grid_offsets, mut s.grid_polys) -> NavHeader`, and run zero-alloc `find_nearest_point_slices`, `find_path_slices`, `find_path_partial_slices`, `nav_raycast_slices`, `random_reachable_point_slices`, `build_flow_field_slices` (writing `dist`, `next_poly`, `heap` and returning `NavFlowHeader`), `sample_flow_direction_slices`, `constrain_to_nav_slices`, `steer_crowd_agent_slices`, and `steer_crowd_agent_with_obstacles_slices` (passing `[NavObstacle]` cylindrical obstacles `{ x, y, z, radius, half_height }` to steer crowds around dynamic props, doors, or carts with 3D vertical filtering).
- Native `Vec` convenience: load `.gnav` with `gota.nav.load_nav_bin(bytes)` (or generated `load_nav()`), allocate `NavQueryScratch.for_mesh(nav)` and `NavFlowField.for_mesh(nav)` once, and call `find_nearest_point`, `find_path`, `find_path_partial`, `nav_raycast`, `random_reachable_point`, `build_flow_field`, `sample_flow_direction`, `steer_crowd_agent`, `steer_crowd_agent_with_obstacles`, and `constrain_to_nav`.

## Procedural Worlds, Splines & Scatter (`gota.world`, `caps: []`)

Use `gota.world` for road/track corridors, carved terrain chunks, extruded bridges/tunnels/guardrails, and geotropic foliage or prop placement (see `docs/api-world.md`):

- Splines (`pkg/world/spline.blood`): build open or closed centripetal Catmull-Rom splines with `Spline3D.build` (or zero-alloc `build_arc_lut_into`), query frames via `sample`/`spline_sample_slice`, resolve multi-branch switchbacks via `nearest`/`spline_nearest_slice`, and compute safe inside-only clamped offsets via `spline_offset_frame_safe`.
- Terrain stamping (`pkg/world/terrain_stamp.blood`): compose `stamp_spline_corridor`, `stamp_bridge_cutout`, `stamp_tunnel_envelope`, `stamp_plateau`, `stamp_basin`, and `stamp_noise_mask`, apply with `apply_stamps_to_heightfield[_single]` (barycentric triangle-chord clearance keeps coarse cells clear of banked roads while skipping bridge and tunnel spans), query normalized `TerrainMask` via `terrain_mask_at[_single]`, and mesh chunks with optional border skirts via `build_terrain_chunk_primitive` or `build_terrain_chunk_mesh`.
- Cross-section extrusion (`pkg/world/extrude.blood`): sweep built-in (`profile_road_ribbon`, `profile_curb_skirt`, `profile_tunnel_arch`, `profile_bridge_deck_and_parapets`, `profile_guardrail_beam`) or custom profiles with `extrude_spline_to_primitive` (into `GlbWriter`) or `extrude_spline_to_mesh` (`MeshBuilder`), with concave 2D ear-clipped end caps (`cap_ends: true`) and tangent generation.
- Organic SDF sculpting (`pkg/world/sdf_mesh.blood`): compose smooth-CSG shapes (`SdfBuilder` with `sphere`, `ellipsoid`, `round_box`, `capsule`, `capped_cone`, `torus`, `plane`, `smooth_union`, `smooth_subtract`, `displace_fbm`, `stratify_y`, `transform`) and mesh to watertight closed 2-manifold `PrimitiveData` or `.glb` via `sdf_mesh_to_primitive` / `sdf_mesh_to_glb` (Surface Nets with baked linear `COLOR_0` SDF crevice AO, triplanar UVs, optional `simplify_ratio` QEM decimation, and tangents). Follow with `glb_tools normalize --derive-pbr`, `glb_tools lod`, and `glb_tools optimize-textures --format ktx2-bcn`.
- Placement and scatter (`pkg/world/scatter.blood`): generate `AssetInstanceExt` arrays for `CmdWriter.emit_upload_asset_instances` with `place_along_spline[_into]` (guardrail posts, tunnel lamps, barriers) and `scatter_on_heightfield[_into]` (spatial-hash `min_spacing`, `heightfield_ring_min` slope grounding, `geotropic_euler` / `basis_to_instance_euler` matching `instRotate`, and road/tunnel/bridge/zone-bitmask exclusion).

## Optional Procedural 3D Authoring: `anomalyco/baku` (`ba`)

When a project wants code-first procedural 3D modeling, rigging, and Cycles texture baking in Blood without coupling Baku into Gota itself, pair Gota with [`anomalyco/baku`](https://github.com/anomalyco/baku) (`ba`). Delegate Baku scene APIs, warm sessions, and bake options to `ba guide` or Baku's own Agent Skill rather than duplicating them here.

Three operational caveats apply when exporting `.glb` files from `ba` into Gota:

- Current `ba` compiles scene scripts with Blood `0.0.28` (`BLOOD=$HOME/.blood/toolchains/v0.0.28/blood`), while Gota game code compiles with Blood `0.0.30`.
- `ba run --out` writes `.glb` files with `0600` permissions and marks exported materials `doubleSided: true`; run `chmod 0644 web/assets/*.glb` and control culling via `manifest.json` (`double_sided`) or `DoubleSidedMode`.
- Upstream `anomalyco/baku` carries open bugs `#712`, `#713`, and `#714` affecting rolled-bone rigs and multi-target morph animations; build `ba` from [`https://github.com/sacenox/baku`](https://github.com/sacenox/baku) if a project hits those issues.
