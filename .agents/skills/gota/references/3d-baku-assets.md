# 3D Assets, Baku (`ba`), and `gota.glb_tools`

Author all 3D models, UVs, rigs, material bakes, and GLB processing in Blood through Baku (`ba`) and `gota.glb_tools`. Never write Python `bpy` or standalone Blender scripts.

## Warm-Session Baku Workflow

Keep one Baku session warm across edits so the scene and Cycles worker stay loaded between runs. Current `ba` (`0.0.0-dev-151` and `sacenox/baku`) requires Blood `0.0.28` (`BLOOD=$HOME/.blood/toolchains/v0.0.28/blood`) while game code compiles on Blood `0.0.29`. Use `./scripts/baku.sh` inside a `gota` checkout (auto-detects the Blood version `ba` expects) or set `BLOOD` explicitly before calling `ba`:

```bash
./scripts/baku.sh run asset.blood --session s01 --preset workbench --views four_angles --rulers --render build/blockout.png
./scripts/baku.sh run asset.blood --session s01 --views four_angles --rulers --render build/lookdev.png --spp 16 --device GPU --out web/assets/asset.glb
chmod 0644 web/assets/asset.glb
./scripts/baku.sh --session s01 session.save --path build/asset.blend
./scripts/baku.sh --session s01 session.shutdown
```

Note two Baku GLB export defaults: `--out` creates `.glb` files with `0600` mode (run `chmod 0644` before serving or shipping), and Baku marks exported glTF materials `doubleSided: true` by default (override per asset in `manifest.json` or via `DoubleSidedMode`).

For fast in-place tweaks without rewriting the whole script, pipe a Blood snippet into the warm session via stdin (`-`):

```bash
ba run - --session s01 --preset workbench --render build/tweak.png <<'EOF'
use baku;
pub fn run(s: baku.Scene) needs { baku.Baku } fails { baku.BaError } {
    let crate_obj = s.object("Crate")?
    let _ = crate_obj.at(0.0, 0.0, 0.5)?
    s.lint()?
}
EOF
```

### Inline Geometry, Framing, and Contact Checks

Validate geometry and scale inside `pub fn run(s: baku.Scene)` before exporting `.glb`:

- Call `s.lint()?` at the end of `run` to validate mesh topology, transforms, and export hygiene.
- Check interpenetration and ground contact with `s.clearance(a, b)`, `baku.clearance_exact(a, b)?`, and `s.overlaps([a, b])?`.
- Render orthographic ruler contact sheets directly from Blood with `s.views("four_angles", film, "scale.png", baku.Views { rulers: true, targets: [hero] })?` or via CLI `--views four_angles --rulers`.
- Inspect every rendered PNG at high resolution before moving to engine integration.

### Baking Textures and Lightmaps

Run `ba guide bake` for full enum options. Standard Cycles bake flow inside Blood:

```blood
let target = s.object("PropLow")?
let high = s.object("PropHigh")?
let opts = baku.BakeOptions {
    kind: .Normal,
    pass_filter: [.Direct, .Indirect],
    uv_layer: "UVMap",
    width: 1024,
    height: 1024,
    samples: 64,
    device: "GPU",
    margin: 6,
    margin_type: .AdjacentFaces,
    normal_space: .Tangent,
    format: .Auto,
    image_name: "PropNormal",
    material_slots: [0],
}
s.bake_selected_to_active(target, [high], opts)?
```

Use `s.bake_object(target, opts)?` for single-mesh `.Ao`, `.Diffuse`, `.Roughness`, or `.Combined` bakes.

### Upstream Baku Limitations & Maintained Fork (`sacenox/baku`)

Upstream `anomalyco/baku` currently carries three open bugs that break rigged and morph-target GLB pipelines:

- `#712`: multi-target morph animations drop or overwrite target channels on export.
- `#713`: bone roll values diverge on rigged skeletons.
- `#714`: `MeshVertexLookup` mismatches vertices on same-count evaluated meshes.

Use the maintained fork at `https://github.com/sacenox/baku` (synced with upstream `dev` with fixes for `#712`, `#713`, and `#714`) for all rigged, bone-roll-sensitive, and multi-morph (`MAX_MORPH_TARGETS = 4`) assets:

```bash
git clone https://github.com/sacenox/baku.git && cd baku
cargo build --release
export PATH="$PWD/target/release:$PATH"
```

Pass the built `ba` binary through `PATH` or invoke `./scripts/baku.sh` inside a `gota` checkout. Verify exported `TANGENT` attributes and morph targets with `gota.gltf.parse_glb` (`Primitive.has_tangents`, `Primitive.morph_targets`).

## `gota.glb_tools` CLI Recipes

Every `gota.glb_tools` output writes atomically with `0644` permissions so static web servers serve generated assets without manual `chmod`.

### 1. Collision Extraction (`collision` + `.gcol`)

Extract world-space triangles from a single `.glb` or a JSON scene instance list (`[{"glb": "prop.glb", "pos": [x,y,z], "rot_y": rad, "scale": [sx,sy,sz], "surface": 0}]`):

```bash
blood run gota.glb_tools.main -- collision level.glb --out game/level_col.blood --out-bin web/assets/level.gcol --scale 1.0 --surface-id 0 --namespace my_game
```

The generated `.blood` file contains zero comments (`caps: []`) and exports `COLLISION_TRI_COUNT: u32`, `COLLISION_BVH_NODE_COUNT: u32`, and `push_collision_tris(mut tris: Vec<gota.physics.Tri>)` (compile directly into both WASM and native `game/`). For runtime binary loading, read `.gcol` (`GCOL_MAGIC`, 16-byte header + 40 bytes/triangle) via `std.sys.Fs.read` on native (or fetch inside `bootGame({ onInit })` into a WASM export on web), decode with `gota.physics.load_collision_bin(bytes, mut tris)`, and build a flat BVH with `Bvh.build` + `Bvh.export_into_checked`.

### 2. Asset Manifest & Blood Bindings (`gen-manifest`)

Generate 0-indexed `manifest.json` (GLB asset IDs `0..127`, independent of texture slot `0`) and typed Blood constants from declarative `assets.json` (`{"assets": [{"const_name": "ASSET_CRATE", "name": "crate", "path": "crate.glb", "double_sided": false}], "rigs": [{"prefix": "HERO", "fn_prefix": "hero", "path": "hero_rig.json"}]}`):

```bash
blood run gota.glb_tools.main -- gen-manifest assets.json web/assets/manifest.json game/assets_gen.blood
```

When the referenced `.glb` exists on disk, `gen-manifest` parses its mesh-bearing nodes via `gota.gltf` in exact GLB order and emits `pub const <ASSET_CONST>_PART_<NODE>: u32 = 1u32 << <idx>` bitmask constants alongside each asset ID so `part_mask` toggles never rely on hand-guessing or Python inspection. Run `blood run gota.glb_tools.main` from a `gota` checkout and pass paths to your external game files.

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

## Skeletal Rigging Ceilings (`gota.rig`)

- Hard GPU skinning limit: `MAX_SKIN_JOINTS = 16` (`MAX_FK_JOINTS = 16`) bones per skinned draw (`emit_draw_skinned_asset`). Split larger characters or collapse non-deforming helper bones in Baku before export.
- Morph limit: `MAX_MORPH_TARGETS = 4` per primitive.
- Zero-alloc runtime evaluation: store fixed `[Mat4; 16]` bone palettes in `@repr(C)` `State` and call `Skeleton.eval_pose_slices` and `Skeleton.blend_pose_slices` in `step`.
- Pure parser: `gota.gltf.parse_glb(bytes)` runs in `caps: []` code and exposes `GlbDocument`, `Primitive.tangents`, `Primitive.min`/`max`, `Primitive.morph_targets`, and `extract_world_triangles(doc, root_xform)`.
