# glTF 2.0, `gota.rig`, Collision Binary, and `glb_tools` Reference

`pkg/gltf` (`caps: []`), `pkg/rig` (`caps: []`), `pkg/physics/collision_io.blood` (`caps: []`), `pkg/nav` (`caps: []`), and `tools/glb_tools` form a shared pure-Blood asset pipeline across WASM games, native hosts, and offline build tools.

## `gota.gltf` Parser (`pkg/gltf`, `caps: []`)

`parse_glb(bytes: [u8]) -> GlbDocument fails { GltfError }` parses binary glTF 2.0 (`.glb`) files directly in pure Blood without host capabilities.

| Type / Function | Contents / Behavior |
| :--- | :--- |
| `GlbDocument` | Holds `meshes: Vec<Mesh>`, `nodes: Vec<Node>`, `scene_roots: Vec<u32>`, `skins: Vec<Skin>`, `materials: Vec<Material>`, and `images: Vec<EmbeddedImage>` |
| `Primitive` | Stores `positions` (`VEC3`), `normals` (`VEC3`), `tangents` (`VEC4`, `has_tangents`), `uvs` (`VEC2`), `colors` (`VEC4`), `joints` / `weights` (`has_skin`), `indices`, `min` / `max` position bounds (`has_bounds`), `morph_targets: Vec<MorphTarget>`, `material_index`, and `mode` |
| `MorphTarget` | Stores per-target `POSITION` and `NORMAL` delta arrays |
| `Material` | Extracts `base_color_factor`, `metallic_factor`, `roughness_factor`, `emissive_factor`, `emissive_strength` (`KHR_materials_emissive_strength`), `transmission_factor` (`KHR_materials_transmission`), `clearcoat_factor` / `clearcoat_roughness` (`KHR_materials_clearcoat`), `subsurface_strength` (`extras.gotaSubsurface`), `normal_scale`, `alpha_mode` (`.Opaque`, `.Mask`, `.Blend`), `alpha_cutoff`, `double_sided`, `material_flags` (`extras.gotaMaterialFlags`), and image indices |
| `extract_world_triangles(doc, root_xform) -> Vec<GltfTriangle>` | Walks the scene node hierarchy, multiplies `root_xform` with each node transform, preserves outward winding under negative-scale determinants, and drops degenerate faces |
| `extract_world_triangle_coords(doc, root_xform) -> Vec<f32>` | Flattens extracted world triangles into `9 * N` floats (`v0.xyz, v1.xyz, v2.xyz`) ready for `gota.physics.push_flat_triangles` |
| `transform_point_mat4(m, p) -> [f32; 3]` | Transforms a 3D point by a column-major 4x4 matrix |

`COLOR_0` (`Primitive.colors`) multiplies the sRGB-decoded base color directly in linear space in `web/gpu.js` and `pkg/native_host/shaders_3d.blood`. Author `COLOR_0` values in linear space; sRGB-authored vertex colors wash out lit terrain and materials.

## `gota.gltf.GlbWriter` Binary glTF 2.0 Writer (`pkg/gltf`, `caps: []`)

`pkg/gltf/writer.blood` (`caps: []`) serializes valid glTF 2.0 `.glb` binaries directly in pure Blood for procedural 3D asset generators and build tools without hand-rolling JSON or binary buffer chunks.

| Type / Method | Role / Behavior |
| :--- | :--- |
| `GlbWriter.new() -> GlbWriter` | Creates an empty glTF 2.0 writer with 4-byte aligned binary buffer packing |
| `MaterialSpec` | PBR material fields with defaults: `name`, `base_color_factor` (`[1,1,1,1]`), `metallic_factor` (`0.0`), `roughness_factor` (`0.8`), `emissive_factor` (`[0,0,0]`), `emissive_strength` (`1.0`, writes `KHR_materials_emissive_strength` when `!= 1.0`), `clearcoat_factor` (`0.0`), `clearcoat_roughness` (`0.0`, writes `KHR_materials_clearcoat` when `clearcoat_factor > 1e-6`), `subsurface_strength` (`0.0`, writes `extras.gotaSubsurface` when `> 1e-6`), `alpha_mode` (`.Opaque`, `.Mask`, `.Blend`), `alpha_cutoff` (`0.5`), `double_sided` (`false`), `base_color_texture` (`-1`), `normal_texture` (`-1`), `normal_scale` (`1.0`), `metallic_roughness_texture` (`-1`), `occlusion_texture` (`-1`), `occlusion_strength` (`1.0`), `emissive_texture` (`-1`), and `material_flags` (`0`, written to `extras.gotaMaterialFlags`) |
| `SamplerSpec` | Texture sampler wrap (`WRAP_REPEAT`, `WRAP_CLAMP_TO_EDGE`, `WRAP_MIRRORED_REPEAT`) and filter (`FILTER_NEAREST`, `FILTER_LINEAR`, `FILTER_*_MIPMAP_*`) settings registered via `add_sampler(spec)` and attached with `add_png_texture_with_sampler` or `add_image_texture_with_sampler` |
| `PrimitiveData.new(material: i32) -> PrimitiveData` | Mesh primitive container holding `positions` (`3*N`), optional `normals` (`3*N`), `tangents` (`4*N` `VEC4`, or generate via `compute_tangents(positions, normals, uvs, indices)`), `uvs` (`2*N`), `colors` (`COLOR_0` with `color_components: 3` or `4`), `joints` (`4*N` `u16`), `weights` (`4*N` `f32`), and `indices_u16` or `indices_u32` |
| `NodeSpec` | Scene node descriptor: `name`, `mesh` (`-1`), `skin` (`-1`), `parent` (`-1`), `translation`, `rotation` (XYZW quaternion), and `scale` |
| `w.add_png_texture(png_bytes: [u8]) -> u32 fails { GltfError }` | Embeds PNG bytes (`image/png`) into the GLB binary chunk and creates image + texture entries (`add_image_texture(mime_type, bytes)` accepts any MIME type) |
| `w.add_material(spec: MaterialSpec) -> u32 fails { GltfError }` | Validates texture index and finite parameters, then appends a PBR material |
| `w.add_mesh(name: str) -> u32` / `w.add_primitive(mesh_idx, prim) fails { GltfError }` | Appends meshes and validates vertex counts, index bounds, finite floats, and `POSITION` min/max bounds |
| `w.add_node(spec: NodeSpec) -> u32` / `w.add_child(parent, child)` / `w.set_node_skin(node_idx, skin_idx)` | Builds the scene hierarchy and attaches meshes or skins to nodes |
| `w.add_skin(name, joints: [u32], inverse_bind_matrices: [f32]) -> u32 fails { GltfError }` | Validates parent-before-child topological joint order and optional `16 * joints.len` inverse bind matrices |
| `w.add_animation(name: str) -> u32` / `w.add_anim_channel(anim_idx, target_node, path: AnimPath, times, values, interpolation: AnimInterpolation)` | Writes TRS animation clips (`AnimPath.Translation` / `.Rotation` / `.Scale`, `AnimInterpolation.Linear` / `.Step`) with keyframe min/max time bounds |
| `w.finish_glb_checked() -> Vec<u8> fails { GltfError }` / `w.finish_glb() -> Vec<u8>` | `finish_glb_checked` rejects meshes or mesh-bearing nodes with zero primitives (`GltfError.MalformedGlb`), then emits a spec-compliant 12-byte GLB header + padded JSON and BIN chunks that round-trip through `gota.gltf.parse_glb`, `gota.rig`, `web/glb.js`, and `Renderer3D`. `finish_glb` wraps `finish_glb_checked` and returns an empty `Vec` on error |

## Pure `caps: []` Image, Block Compression & QEM Modules (`pkg/gltf`)

`gota.gltf` exports zero-capability codecs and mesh processing routines shared by procedural Blood generators, `tools/glb_tools`, and `pkg/native_host`:

### PNG Codec & PBR Helpers (`pkg/gltf/png.blood`)

- `encode_rgba_png(width, height, rgba_top_down) -> Vec<u8>` / `encode_rgba_png_flipped(width, height, rgba_bottom_up) -> Vec<u8>` / `encode_gray_png(width, height, gray_top_down) -> Vec<u8>`
- `decode_rgba_png(bytes: [u8]) -> DecodedPng fails { PngError }` (`DecodedPng { width, height, pixels: Vec<u8> }`)
- `premultiply_rgba(mut rgba)`, `fix_alpha_edges_rgba(mut rgba, width, height)`, `fix_alpha_edges_rgba_ex(mut rgba, width, height, passes: u32, premul_clean: bool)`, `flip_rows_y(width, height, bpp, src)`, `crc32_bytes(data)`
- `derive_normal_map_sobel(rgba: [u8], width: u32, height: u32, strength: f32, wrap: bool) -> Vec<u8>`: derives a tangent-space RGBA8 normal map from albedo luminance
- `pack_orm_map(rgba: [u8], width: u32, height: u32, rough_min: f32, rough_max: f32, metallic: f32, ao_strength: f32) -> Vec<u8>`: packs R=occlusion, G=roughness, B=metallic, A=255 into RGBA8
- `downsample_rgba_half(rgba, width, height) -> (Vec<u8>, u32, u32)` and `resize_rgba_bilinear(src, src_w, src_h, dst_w, dst_h) -> Vec<u8>`

### Baseline JPEG, BCn & KTX 2.0 Codecs (`pkg/gltf/{jpeg,bcn,ktx2}.blood`)

| Symbol | Role |
| :--- | :--- |
| `decode_jpeg(bytes: [u8]) -> DecodedJpeg fails { JpegError }` | Pure-Blood baseline JPEG decoder returning RGBA8 pixels |
| `encode_rgb_jpeg(width, height, rgba_top_down, quality: u8, subsample_420: bool = true) -> Vec<u8>` | Pure-Blood baseline RGB JPEG encoder (BT.601 YCbCr, 8x8 forward DCT, Annex K quantization and Huffman tables) |
| `BcnFormat` | Block compression enum: `Bc1Unorm`, `Bc1Srgb`, `Bc3Unorm`, `Bc3Srgb`, `Bc5Unorm` |
| `encode_bcn_level` / `decode_bcn_level_rgba` / `bcn_level_byte_size` / `build_rgba_mip_chain` | Encodes and software-decodes BC1/BC3/BC5 mip levels (BC5 reconstructs unit-hemisphere Z on software decode) and builds coverage-preserving alpha mip chains for `MASK` textures |
| `is_ktx2_bytes` / `encode_ktx2` / `decode_ktx2` / `encode_rgba_to_ktx2` | Khronos KTX 2.0 container reader/writer (`vkFormat` 131/132/137/138/141) with optional RFC 1950 ZLIB supercompression (`supercompressionScheme = 3`) via `std.compress.deflate` |

### QEM Simplifier & Crease Normals (`pkg/gltf/simplify.blood`)

| Symbol | Role |
| :--- | :--- |
| `recompute_normals(mut prim: PrimitiveData, crease_deg: f32)` | Rebuilds smooth area-weighted normals (`>= 180`), flat face normals (`<= 0`), or crease-split normals (`0 < deg < 180`) while preserving UVs, colors, and skin weights |
| `SimplifyConfig` / `SimplifyResult` | Controls `target_ratio`, `target_tris`, `max_error`, `boundary_weight`, `uv_seam_weight`, `lock_borders`, `crease_deg`, `recompute_normals`, and `compute_tangents` |
| `simplify_primitive(src: PrimitiveData, cfg: SimplifyConfig) -> (PrimitiveData, SimplifyResult) fails { GltfError }` | Position-welded Garland-Heckbert QEM mesh decimator with boundary and UV-seam preservation, link-condition 2-manifold guard, normal-flip rejection, lazy binary heap, attribute interpolation, and tangent regeneration |

## `.gcol` Binary Collision Format (`pkg/physics`)

`pkg/physics/collision_io.blood` (`caps: []`) loads pre-extracted collision triangles into `gota.physics.Tri` vectors or directly into flat `@repr(C)` BVH buffers:

| Symbol | Role |
| :--- | :--- |
| `GCOL_MAGIC: u32 = 0x4C4F4347` | Little-endian `"GCOL"` header magic (`GCOL_VERSION = 1`, `GCOL_HEADER_BYTES = 16`, `GCOL_TRI_BYTES = 40`) |
| `ColError` | Error enum (`TruncatedBuffer`, `InvalidMagic`, `UnsupportedVersion`, `InvalidFloat`, `TrailingBytes`, `BufferTooSmall { needed_tris, needed_nodes }`) |
| `push_flat_triangles(coords, surface_id, body_id, mut tris) -> u32` | Appends non-degenerate `Tri` entries from flat `9 * N` coordinates |
| `encode_collision_bin(tris) -> Vec<u8>` | Serializes a 16-byte header (`magic, version, count, reserved`) followed by 40 bytes per triangle (`v0, v1, v2` as 9 little-endian `f32` plus `surface_id: u32`) |
| `load_collision_bin(bytes, mut tris) -> Option<u32>` | Validates header magic, version, and byte length, then appends all `Tri` entries with `body_id = -1` |
| `load_col_bin_into(bytes, mut nodes_out, mut tris_out) -> (u64, u64) fails { ColError }` | Validates `.gcol` bytes, builds the BVH, and copies into fixed slices or fails with `ColError.BufferTooSmall { needed_tris, needed_nodes }` |
| `Bvh.export_into_exact(bvh, mut nodes_out, mut tris_out) -> (u64, u64) fails { ColError }` | Copies all BVH nodes and triangles into fixed slices or fails with `ColError.BufferTooSmall { needed_tris, needed_nodes }` instead of silently truncating |

## `tools/glb_tools` CLI

Always run `blood run gota.glb_tools.main -- <subcommand> ...` from a `gota` checkout and pass paths to your game files. Running `blood run gota.glb_tools.main` inside an external game workspace fails with `expected exactly one build entry` because `gota.glb_tools` lives in the `gota` workspace rather than the game workspace.

For standalone procedural generator packages (such as `tools/gen_car/` or `tools/gen_env/`) that sit outside a game's `workspace.blood`, declare pinned `.Git` dependencies (using `https://github.com/sacenox/gota.git` or a local `file:///abs/path/to/gota` URL) and run `blood pkg lock` inside that tool directory. To share math or layout constants between the game package and an offline generator without duplicating code, place the shared pure `caps: []` package as a sibling member in the root `workspace.blood` and import it from both packages.

### `info`

Inspects a `.glb` or `.grig` file and prints node, mesh, primitive, vertex, and triangle counts, `TANGENT`/`SKIN` presence, world-space bounds, embedded animation clips, materials (including `alphaMode`, `doubleSided`, and `gotaMaterialFlags`), embedded image sizes (including KTX2 BC1/BC3/BC5 format, dimensions, mip count, and estimated GPU VRAM bytes), and warnings (empty meshes, empty-mesh nodes, non-finite bounds):

```bash
blood run gota.glb_tools.main -- info web/assets/hero.glb
blood run gota.glb_tools.main -- info web/assets/hero.grig
```

### `normalize`

Conditions external, sculpted, or AI-generated `.glb` models into Gota-ready assets in one deterministic pure-Blood pass: bakes static node transforms (or folds non-joint Armature parent transforms into skinned root joints while updating `inverseBindMatrices`), aligns `--forward` (`-z`, `+z`, `+x`, `-x`) to canonical `-Z`, scales uniformly (`--target-height`, `--target-length`, or `--target-width`), grounds the pivot (`--ground bottom-center|origin|none`, `--sink <m>`), rebuilds crease normals and `TANGENT` attributes, downscales textures (`--max-tex <px>`), applies `--alpha-bleed` to `MASK` materials, optionally derives Sobel normal and packed ORM textures (`--derive-pbr`), and strips unreferenced buffers and materials:

```bash
blood run gota.glb_tools.main -- normalize raw.glb -o web/assets/hero.glb \
  --target-height 2.5 --ground bottom-center --forward +x --derive-pbr --max-tex 1024
```

Files carrying glTF `animations` fail unless `--drop-animations` is passed, preventing accidental clip loss (run `glb_tools rig` first for animated characters).

### `lod`

Generates QEM-decimated LOD tiers (`<prefix>_lod1.glb`, `<prefix>_lod2.glb`, ...) in pure Blood while keeping node count, primitive ordering, material indices, and `PART_*` bitmasks identical across every tier:

```bash
blood run gota.glb_tools.main -- lod web/assets/hero.glb \
  --ratios 0.4,0.15 --dists 40,110 \
  --manifest-spec assets.json --asset HERO
```

- `--ratios <r1,r2,...>`: per-tier target triangle ratios in `(0, 1]`.
- `--dists <d1,d2,...>`: strictly ascending positive camera-switch distances (count must match `--ratios`; validated before any files write).
- `--manifest-spec <assets.json> --asset <name|const_name>`: verifies the asset exists before writing LOD GLBs and patches its `"lods"` array (up to `MAX_ASSET_LODS = 4` tiers).
- `--max-error`, `--boundary-weight`, `--uv-seam-weight`, `--crease-deg`, `--lock-borders`: forwarded to `gota.gltf.simplify_primitive`.

### `collision`

Exports a single `.glb` or a JSON scene instance list into a zero-comment `caps: []` Blood source file and an optional `.gcol` binary:

```bash
blood run gota.glb_tools.main -- collision level.glb --out game/level_col.blood --out-bin web/assets/level.gcol --scale 1.0 --surface-id 0 --namespace my_game
```

Generated Blood modules export `COLLISION_TRI_COUNT: u32`, `COLLISION_BVH_NODE_COUNT: u32`, `COL_BIN_TRIS: u64`, `COL_BIN_NODES: u64`, and `push_collision_tris(mut tris: Vec<gota.physics.Tri>)`. The CLI also prints `collision: COL_BIN_TRIS=<N>, COL_BIN_NODES=<M>` to stderr so external games can size fixed `@repr(C)` arrays passed to `gota.physics.load_col_bin_into` accurately.

Scene JSON files accept an array (or an object with `instances: [...]`) of entries with `glb`, optional `pos` (`[x, y, z]`), `rot_y` (radians around Y), `scale` (number or `[sx, sy, sz]`), and `surface`. The tool also accepts legacy aliases `path`, `position`, `yaw`, Y-axis `rotation`, and `surface_id`; unknown instance keys fail with an error.

### `gen-manifest`

Generates `manifest.json` and Blood asset, rig, and per-part visibility bitmask constants (`pub const ASSET_<NAME>_PART_<NODE>: u32 = 1u32 << <idx>`) matching exact GLB mesh-node order from a declarative `assets.json` specification using web-root-relative paths (`"path": "assets/crate.glb"`):

```bash
blood run gota.glb_tools.main -- gen-manifest [--shaders-dir <dir>] [--namespace <ns>] [--prefix <PREFIX>] assets.json web/assets/manifest.json game/assets_gen.blood
```

- `--namespace <ns>`: overrides `"namespace"` in `assets.json` (defaults to `game`).
- `--prefix <PREFIX>` (alias `--const-prefix <PREFIX>`): prefixes generated asset constant names (also reads `"const_prefix"` or `"prefix"` from `assets.json`), normalizing a trailing underscore without double-prefixing.
- Tri-state `"double_sided"`: each asset entry accepts `false` (default), `true`, or `"gltf"` (respect per-material glTF `doubleSided` flags), emitted into `manifest.json` as `"doubleSided": false | true | "gltf"`. Any other value fails with an error.
- Explicit `"id"` (`0..127`): any asset entry in `assets.json` may specify an explicit integer `"id"`; omitted IDs auto-fill the lowest free slot in `0..127`. Duplicate IDs, out-of-range IDs, and duplicate generated constant names (across asset, `_PART_*`, and rig constants) fail with an error.
- Optional `"lods"`: up to `4` reduced LOD tiers (`[{"path": "assets/pine_lod1.glb", "minDist": 45.0}, ...]`; accepts `"minDist"` or `"min_dist"`). `gen-manifest` validates non-empty paths, finite `minDist > 0`, strictly ascending distances, and `<= 4` entries, omitting `"lods"` in `manifest.json` when empty. `PART_*` constants generate from the base LOD0 GLB.

To locate each `.glb` for `PART_*` extraction, `gen-manifest` checks in order: `path` directly (absolute or cwd-relative), `parent(parent(manifest.json)) / path` (web root, e.g. `web/` + `assets/crate.glb`), `parent(manifest.json) / path`, and `parent(assets.json) / path`. Missing `.glb` files print a stderr warning instead of silently omitting `PART_*` constants. Pass `ASSET_<NAME>_PART_<NODE>` bitmasks (or combine them with `|`) as `part_mask` in `CmdWriter.emit_draw_asset`, `emit_draw_skinned_asset`, and `emit_draw_skinned_instanced_asset` to toggle sub-meshes without hardcoding bit indices.

`gen-manifest` also scans the web root `shaders/` directory (or an explicit `--shaders-dir <dir>` CLI flag or `"shaders_dir"` field in `assets.json`) for the 6 shader hook files (`world_custom.glsl`, `glb_pre_sample.glsl`, `glb_custom.glsl`, `post_pbr.glsl`, `post_process.glsl`, `sprite2d_custom.glsl`) and writes a deterministic lexicographically sorted `"shaders"` array in `{ "assets": [...], "shaders": [...] }`. A missing default `shaders/` directory writes `"shaders": []`, whereas a missing explicit `--shaders-dir` or `"shaders_dir"` fails with an error. `bootGame({ manifestUrl, shadersDir: 'shaders' })` fetches only active shader hooks with zero `404` responses while `Renderer3D.load_manifest_dir` reads `"assets"` and ignores extra keys.

### `pivots` and `pivots-pack`

Re-centers mesh pivots in a `.glb` from one or more inspect JSON files. Nodes carrying `matrix` decompose to TRS before pivot updates, and `pivots-pack` deduplicates buffer views while remapping sparse accessor buffer view references:

```bash
blood run gota.glb_tools.main -- pivots-pack model.glb inspect.json
```

### `optimize-textures`

Resizes and re-encodes embedded GLB textures in pure Blood with zero external CLI dependencies (`--format jpeg-png` for portable glTF 2.0 authoring or `--format ktx2-bcn` for GPU block-compressed shipping builds), reporting before/after disk bytes and GPU VRAM bytes:

```bash
blood run gota.glb_tools.main -- optimize-textures --format ktx2-bcn --max-dim 1024 --max-mr 512 web/assets/*.glb
blood run gota.glb_tools.main -- optimize-textures --format jpeg-png --max-dim 1024 --max-mr 512 --quality 85 web/assets/*.glb
```

- `--format jpeg-png` (default): encodes opaque `baseColor`/`emissive` as pure-Blood baseline JPEG, `MASK`/`BLEND` albedo as alpha-bled PNG32, and `normal`/ORM maps as lossless PNG.
- `--format ktx2-bcn`: encodes ZLIB-supercompressed KTX 2.0 (`image/ktx2`) textures with pre-baked mip chains (`BC1_SRGB` 8:1 VRAM for opaque albedo/emissive, `BC3_SRGB` 4:1 VRAM with coverage-preserving alpha mips for `MASK`/`BLEND`, `BC5_UNORM` 4:1 VRAM for tangent-space normal maps, and `BC1_UNORM` 8:1 VRAM or `--orm-format png` for ORM).
- `--supercompress zlib|none`: controls KTX2 ZLIB supercompression (defaults to `zlib`).
- Rejects images shared across incompatible color-space or channel roles (such as `baseColor` + `normal` or `baseColor` + `metallicRoughness`).

### `rig` (`.grig` + `.blood`)

Extracts a GLB skin (`--skin 0` default) and all embedded animation clips with automatic glTF durations into a compact `.grig` binary (`GRIG_MAGIC = 0x47495247`, `GRIG_VERSION = 1`) and/or a zero-comment `caps: []` Blood module:

```bash
blood run gota.glb_tools.main -- rig hero.glb --out-bin web/assets/hero.grig --out-blood game/hero_rig.blood --namespace my_game --const HERO_RIG [--fps 30] [--key-tol 0.001]
```

Pass `--fps <10..240>` (`RIG_DEFAULT_FPS = 30`, clamped to `[RIG_MIN_BAKE_FPS, RIG_MAX_BAKE_FPS]`) to set clip baking rate and `--key-tol <f32>` to decimate redundant intermediate keyframes without altering endpoints.

Generated Blood modules export `<NAME>_JOINT_COUNT`, `<NAME>_CLIP_COUNT`, `<NAME>_KEY_COUNT` (total `TrsKey` slots across all clips), per-clip index and duration constants (`<NAME>_CLIP_<CLIP>`, `<NAME>_CLIP_<CLIP>_DURATION`, `<NAME>_CLIP_DURATIONS`), and embedded `RIG_GRIG: [u8; N]` (or `<NAME>: [u8; N]` with `--const`) bytes loadable with `gota.rig.load_rig_bin` or zero-alloc `gota.rig.load_rig_bin_into`.

Both `Skeleton.read_glb` and `glb_tools rig` support up to `MAX_SKIN_JOINTS = 32` (`MAX_FK_JOINTS = 32`) joints and require `skins[0].joints` to list parent joints before child joints in topological order.

### `nav` (`.gnav` + `.blood`)

Bakes a multi-level convex-polygon `gota.nav` navigation mesh from a `.glb`, scene `.json`, or `.gcol` file into `.gnav` and/or zero-comment `caps: []` `.blood`:

```bash
blood run gota.glb_tools.main -- nav level.glb --out-bin web/assets/level.gnav --out-blood game/level_nav.blood --namespace my_game
```

See [docs/api-nav.md](api-nav.md) for all voxelizer flags (`--radius`, `--height`, `--max-slope`, `--step-height`, `--cell-size`, `--cell-height`, `--scale`) and runtime `gota.nav` query APIs.

## `gota.rig` Clip Auto-Duration, Looping & `.grig` Loading (`pkg/rig`, `caps: []`)

| Symbol | Behavior |
| :--- | :--- |
| `list_clips(glb_bytes) -> Vec<ClipInfo> fails { RigError }` | Lists every animation clip in a `.glb` with its `name`, computed `duration` (from glTF sampler input timestamps), and `channel_count` |
| `Skeleton.read_clip_auto(glb_bytes, name) -> AnimClip fails { RigError }` | Reads a named clip directly from a `.glb` without hand-specifying `duration` or `key_count` (`read_clip_by_index` selects by 0-based animation index) |
| `SampleWrap` (`Clamp`, `Loop`) | Controls pose evaluation at clip boundaries: `SampleWrap.Clamp` clamps `phase` to `[0, 1]`, while `SampleWrap.Loop` wraps `phase` modulo `1.0` and interpolates across the seam between last and first keys |
| `eval_pose_slices_wrap` / `eval_pose_slices_loop` / `eval_pose_loop` / `blend_pose_slices_wrap` / `blend_pose_loop` | Zero-alloc skinning and cross-fade evaluators supporting `SampleWrap.Loop` for continuous cyclic walk/run/idle loops |
| `load_rig_bin(bytes) -> LoadedRig fails { RigError }` / `encode_rig_bin(skel, clips, clip_names)` | Decodes or encodes `.grig` binaries into `LoadedRig { skeleton, clips, clip_names }` with `LoadedRig.clip_count()` and `LoadedRig.find_clip(name)` |
| `load_rig_bin_into(bytes, mut skel, mut clips, mut keys) -> i32 fails { RigError }` | Decodes `.grig` once directly into flat `@repr(C)` `Skeleton`, `[RigClipMeta]`, and `[TrsKey]` arrays inside WASM `State` (`load_rig_bin_into_with_morphs` also fills `[f32]` morph weights) |
| `Skeleton.eval_flat_clip` / `eval_flat_clip_loop` / `blend_flat_clips` / `blend_flat_clips_loop` | Zero-alloc evaluators reading `RigClipMeta` slices directly from flat `[TrsKey]` buffers stored in `@repr(C) State` |
| `RigPose.to_mat4s_32` / `write_skin_matrices` / `write_skin_matrices_f32` | Packs 1..32 joint skin matrices (`MAX_SKIN_JOINTS = 32`) into `[Mat4]` or flat `[f32]` slices |
| `Skeleton.read_clip_opts` / `read_clip_auto_opts` / `read_clip_by_index_opts` / `decimate_clip` / `decimate_clip_wrap` | Configurable bake FPS (`auto_key_count_at_fps`, `clamp_bake_fps`) and tolerance-based keyframe decimation |
| `PoseCacheHeader` / `pose_cache_header` / `pose_cache_begin` / `pose_cache_store` / `pose_cache_get` / `pose_cache_get_slice` / `pose_cache_read_matrices` | Per-frame reusable pose cache (`POSE_CACHE_STRIDE = 512`, `POSE_CACHE_LEGACY_STRIDE = 256`) stored in flat `@repr(C)` arrays so shadow and main passes evaluate each actor pose once per frame |
