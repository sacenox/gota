# 3D GLB Assets, `gota.glb_tools`, Materials, and `gota.rig`

Gota loads standard binary glTF 2.0 (`.glb`) assets exported from any 3D tool, including Blender, Blockbench, Baku (`ba`), procedural Blood generators, or existing `.glb` libraries. Process manifests, collision meshes, pivots, and embedded textures with `gota.glb_tools` so browser WebGL2 and native hosts consume identical assets.

## `gota.glb_tools` CLI Recipes

Every `gota.glb_tools` command writes atomically with `0644` permissions so static web servers serve generated assets without manual `chmod`. Run `blood run gota.glb_tools.main` from a `gota` checkout and pass paths to your game files.

### 1. Collision Extraction (`collision` + `.gcol`)

Extract world-space triangles from a single `.glb` or a JSON scene instance list (`[{"glb": "prop.glb", "pos": [x,y,z], "rot_y": rad, "scale": [sx,sy,sz], "surface": 0}]`):

```bash
blood run gota.glb_tools.main -- collision level.glb --out game/level_col.blood --out-bin web/assets/level.gcol --scale 1.0 --surface-id 0 --namespace my_game
```

The generated `.blood` file contains zero comments (`caps: []`) and exports `COLLISION_TRI_COUNT: u32`, `COLLISION_BVH_NODE_COUNT: u32`, and `push_collision_tris(mut tris: Vec<gota.physics.Tri>)` for direct compilation into both WASM and native `game/`. For runtime binary loading, read `.gcol` (`GCOL_MAGIC`, 16-byte header + 40 bytes/triangle) via `std.sys.Fs.read` on native (or fetch inside `bootGame({ onInit })` into a WASM export on web), decode with `gota.physics.load_collision_bin(bytes, mut tris)`, and build a flat BVH with `Bvh.build` + `Bvh.export_into_checked`.

### 2. Asset Manifest & Blood Bindings (`gen-manifest`)

Generate 0-indexed `manifest.json` (GLB asset IDs `0..127`, independent of texture slot `0`) and typed Blood constants from declarative `assets.json` (`{"assets": [{"const_name": "ASSET_CRATE", "name": "crate", "path": "crate.glb", "double_sided": false}], "rigs": [{"prefix": "HERO", "fn_prefix": "hero", "path": "hero_rig.json"}]}`):

```bash
blood run gota.glb_tools.main -- gen-manifest assets.json web/assets/manifest.json game/assets_gen.blood
```

When the referenced `.glb` exists on disk, `gen-manifest` parses its mesh-bearing nodes via `gota.gltf` in exact GLB order and emits `pub const <ASSET_CONST>_PART_<NODE>: u32 = 1u32 << <idx>` bitmask constants alongside each asset ID so `part_mask` toggles never rely on hand-guessing or Python inspection.

### 3. Pivot Re-Centering & Buffer Packing (`pivots` / `pivots-pack`)

Re-center mesh pivots from inspect JSON files; prefer `pivots-pack` to also deduplicate buffer views:

```bash
blood run gota.glb_tools.main -- pivots-pack model.glb inspect.json
```

### 4. Texture Resizing & Compression (`optimize-textures`)

Clamp embedded GLB base/normal and metallic-roughness textures to power-of-two bounds to reduce download size and VRAM:

```bash
blood run gota.glb_tools.main -- optimize-textures --max-dim 1024 --max-mr 512 --quality 88 web/assets/*.glb
```

## glTF 2.0 Material & Rendering Rules

Both `web/gpu.js` and `pkg/native_host` (`Renderer3D`) enforce identical glTF 2.0 material semantics:

| glTF Material Mode / Ext | Engine Behavior |
| :--- | :--- |
| `alphaMode: "OPAQUE"` | Standard Cook-Torrance GGX PBR, depth writes enabled, fast unmasked 2048px directional shadow pass |
| `alphaMode: "MASK"` | Discards fragments where `texAlpha * baseAlpha < alphaCutoff` in both PBR and shadow cutout passes (`shadowMask*`) |
| `alphaMode: "BLEND"` | Alpha-blended (`SRC_ALPHA, ONE_MINUS_SRC_ALPHA`, `depthMask(false)`) full Cook-Torrance GGX PBR with zero forced glass rim |
| `KHR_materials_transmission` | `transmissionFactor > 0.0` activates transmissive Fresnel glass highlights scaled by `transmissionFactor` |
| `KHR_materials_emissive_strength` | Multiplies linear `emissiveFactor` for 5-mip Jimenez HDR bloom pickup; pair with `emit_tonemap(TONEMAP_AGX)` to preserve saturated amber/orange rib separation |
| `TANGENT` + `normalTexture` | Uses exported MikkTSpace `VEC4` `TANGENT` attributes (transformed by skinning matrices on skinned meshes) and falls back to `dFdx`/`dFdy` cotangent frames when omitted; samples all GLB textures with up to 8x anisotropic filtering |
| `occlusionTexture` / ORM R-channel | Drives both diffuse ambient AO and Lagarde/de Rousiers specular AO (`specAO`) on prefiltered IBL cubemap reflections |
| `doubleSided` | Controlled per asset in `manifest.json` or overridden via `bootGame({ assetOptions })` and `Renderer3D.load_manifest_dir_with(..., default_ds)` (`.Off`, `.Gltf`, `.Always`) |

Export MikkTSpace `TANGENT` attributes whenever a model carries a `normalTexture`, and inspect parsed primitives directly with `gota.gltf.parse_glb` (`Primitive.has_tangents`, `Primitive.morph_targets`).

## Skeletal Rigging Ceilings (`gota.rig`)

- Hard GPU skinning limit: `MAX_SKIN_JOINTS = 16` (`MAX_FK_JOINTS = 16`) bones per skinned draw (`emit_draw_skinned_asset`). Split larger characters or collapse non-deforming helper bones before export.
- Morph limit: `MAX_MORPH_TARGETS = 4` per primitive.
- Zero-alloc runtime evaluation: store fixed `[Mat4; 16]` bone palettes in `@repr(C)` `State` and call `Skeleton.eval_pose_slices` and `Skeleton.blend_pose_slices` in `step`.
- Pure parser: `gota.gltf.parse_glb(bytes)` runs in `caps: []` code and exposes `GlbDocument`, `Primitive.tangents`, `Primitive.min`/`max`, `Primitive.morph_targets`, and `extract_world_triangles(doc, root_xform)`.

## Optional Procedural 3D Authoring: `anomalyco/baku` (`ba`)

When a project wants code-first procedural 3D modeling, rigging, and Cycles texture baking in Blood without coupling Baku into Gota itself, pair Gota with [`anomalyco/baku`](https://github.com/anomalyco/baku) (`ba`). Delegate Baku scene APIs, warm sessions, and bake options to `ba guide` or Baku's own Agent Skill rather than duplicating them here.

Three operational caveats apply when exporting `.glb` files from `ba` into Gota:

- Current `ba` compiles scene scripts with Blood `0.0.28` (`BLOOD=$HOME/.blood/toolchains/v0.0.28/blood`), while Gota game code compiles with Blood `0.0.30`.
- `ba run --out` writes `.glb` files with `0600` permissions and marks exported materials `doubleSided: true`; run `chmod 0644 web/assets/*.glb` and control culling via `manifest.json` (`double_sided`) or `DoubleSidedMode`.
- Upstream `anomalyco/baku` carries open bugs `#712`, `#713`, and `#714` affecting rolled-bone rigs and multi-target morph animations; build `ba` from [`https://github.com/sacenox/baku`](https://github.com/sacenox/baku) if a project hits those issues.
