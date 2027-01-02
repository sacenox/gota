# `gota.world` API Reference

`pkg/world` (`caps: []`, `test_caps: []`) provides pure-Blood 3D spline corridors, heightfield stamping with triangle-chord road clearance, cross-section mesh extrusion (`.glb` `PrimitiveData` and runtime `MeshBuilder`), organic SDF-to-mesh sculpting (Surface Nets + smooth CSG + triplanar UVs + baked vertex AO), and geotropic roadside/terrain `AssetInstanceExt` scatter across WebAssembly and native targets.

## Architecture: Zero-Heap Runtime vs `Vec` Authoring

`gota.world` splits every subsystem into two layers sharing identical math:

- Flat slice APIs (`build_arc_lut_into`, `spline_sample_slice`, `spline_nearest_slice`, `spline_offset_frame_safe`, `apply_stamps_to_heightfield_single`, `terrain_mask_at_single`, `build_terrain_chunk_mesh`, `extrude_spline_to_mesh`, `place_along_spline_into`, `scatter_on_heightfield_into`) operate on caller-owned `@repr(C)` arrays inside WASM or native `State` without frame-loop heap allocation.
- `Vec` authoring wrappers (`Spline3D.build`, `apply_stamps_to_heightfield`, `build_terrain_chunk_primitive`, `extrude_spline_to_primitive`, `place_along_spline`, `scatter_on_heightfield`) build offline or load-time `.glb` chunks and cached GPU instance arrays (`CmdWriter.emit_upload_asset_instances`).

## Coordinate & Euler Invariants

- World up equals `WORLD_UP = (0, 1, 0)`. At every spline point, `right_flat = normalize(tangent x WORLD_UP)` points to the right of travel and `up_flat = right_flat x tangent`.
- Curvature `k = (vel.z * acc.x - vel.x * acc.z) / |vel_xz|^3` yields `k > 0` for left turns and `k < 0` for right turns. Positive banking roll (`roll = clamp(k * bank_curvature_gain, -max_bank_rad, max_bank_rad)`) raises the outside edge on left turns (`right = right_flat * cos(roll) + up_flat * sin(roll)`).
- `spline_deck_height(sample, lateral_d)` computes `sample.pos.y + lateral_d * sample.right.y`. Terrain carving, bridge decks, road ribbons, and `GroundMode.SplineDeck` placements all reference this formula.
- `spline_offset_frame_safe(sample, lateral, height, min_radius_ratio)` computes the compression factor `ratio = 1.0 + k * lateral` and clamps only the compressing inside edge when `|k| > 1e-5` and `ratio < min_radius_ratio` (`effective_lateral = (min_radius_ratio - 1.0) / k`, `inside_clamped = true`). Expanding outside offsets remain untouched.
- `basis_to_instance_euler` and `geotropic_euler` emit `(yaw, pitch, roll)` matching Gota's `instRotate` order `Ry(yaw) * Rx(pitch) * Rz(roll)` across both `web/gpu.js` and `pkg/native_host`.

## Splines (`pkg/world/spline.blood`)

Centripetal Catmull-Rom splines (`alpha = 0.5`) with 4-point Gauss-Legendre arc-length LUTs (`DEFAULT_SPLINE_SUBSTEPS = 16`, range `4..=64`) and golden-section plus Newton nearest-point projection.

| Symbol | Role |
| :--- | :--- |
| `SplineKnot` / `EMPTY_SPLINE_KNOT` | `@repr(C)` knot with `pos`, `width` (default `6.0`), `bank_override`, `surface_id`, `zone_id`, and `flags` (`KNOT_FLAG_BANK_OVERRIDE = 1`) |
| `SplineHeader`, `SplineLutEntry`, `Spline3D` | Flat header (`knot_count`, `lut_count`, `substeps_per_seg`, `closed`, `total_length`, `max_bank_rad`, `bank_curvature_gain`), arc-length LUT entry, and `Vec`-backed wrapper |
| `spline_lut_required_len(knot_count, closed, substeps_per_seg)` | Returns exact LUT entry count (`seg_count * substeps_per_seg + 1`) |
| `build_arc_lut_into(knots, closed, substeps, max_bank, gain, mut lut_out)` | Builds an arc-length LUT into a caller slice (`fails { WorldError }`) |
| `Spline3D.build(knots, closed, substeps, max_bank, gain)` | Allocates and builds a `Spline3D` (`fails { WorldError }`) |
| `spline_sample_slice` / `Spline3D.sample` | Samples `SplineSample` (`pos`, `tangent`, `right`, `up`, `roll`, `curvature`, `width`, `surface_id`, `zone_id`, `s`) at arc length `s` |
| `spline_nearest_slice` / `Spline3D.nearest` | Resolves multi-branch hairpins via top-16 local minima and returns `SplineNearest { s, d, dist_sq }` |
| `spline_offset_frame_safe(sample, lateral, height, min_radius_ratio)` | Returns `OffsetFrame` with inside-only foldover clamping (`DEFAULT_MIN_RADIUS_RATIO = 0.25`) |

## Terrain Stamping & Chunks (`pkg/world/terrain_stamp.blood`)

Stamps mutate any `gota.physics.HeightfieldHeader` + `[f32]` height array in place, followed by up to 4 barycentric-weighted triangle-chord clearance passes so coarse terrain triangles never poke through curved or banked road ribbons.

| Constructor / Function | Role |
| :--- | :--- |
| `stamp_spline_corridor(spline_idx, s0, s1, extra_hw, blend, deck_off, chord_margin, max_cut, max_fill)` | Carves carriageway to `spline_deck_height + deck_off` and blends cut/fill shoulders; skips endpoint tapering on full-loop closed splines and supports wrapped `s_start > s_end` intervals |
| `stamp_bridge_cutout(spline_idx, s0, s1, extra_hw, depth, abutment_feather_s, blend)` | Lowers ravine terrain below bridge decks (`HeightOp.LowerOnly`) while keeping abutments flush |
| `stamp_tunnel_envelope(spline_idx, s0, s1, extra_hw, arch_height, portal_feather_s, blend, zone_id)` | Raises mountain rock cover (`HeightOp.RaiseOnly`) above tunnel arches with feathered portals |
| `stamp_plateau` / `stamp_basin` / `stamp_noise_mask` | Elliptical flat pads, depressed basins, and deterministic road-cleared fBM terrain relief |
| `apply_stamps_to_heightfield` / `apply_stamps_to_heightfield_single` | Applies stamps and barycentric chord-clearance passes (skipping bridge and tunnel spans); returns the count of distinct chord-adjusted vertices |
| `terrain_mask_at` / `terrain_mask_at_single` | Returns normalized `TerrainMask { road, shoulder, cliff, grass, tunnel, bridge, surface_id, zone_id }` (sum equals `1.0` across surface weights; falls back to `grass = 1.0` on non-finite normals) |
| `stamp_tunnel_weight` / `stamp_bridge_weight` | Evaluates feathered tunnel or bridge envelope weight (`0..1`) at `(spline_index, s, abs_d, half_width)` |
| `build_terrain_chunk_primitive` / `build_terrain_chunk_mesh` | Builds diagonal-matched terrain chunks (`PrimitiveData` with tangents or `MeshBuilder` stream) with optional `TerrainMeshConfig.skirt_depth` border skirts |

## Profile Extrusion (`pkg/world/extrude.blood`)

Sweeps 2D `(lateral, height)` `ProfilePoint` cross sections along any spline arc range `[s_start, s_end]` with arc-length UVs, inside-only hairpin foldover protection, and 2D ear-clipping end caps for both convex and concave cross sections.

| Function | Role |
| :--- | :--- |
| `profile_road_ribbon(half_width, crown_height, shoulder_width, shoulder_drop, u_scale)` | Smooth 5-point crowned road surface with shoulders |
| `profile_curb_skirt(half_width, side, curb_width, curb_height, skirt_depth, u_scale)` | Hard-edged left (`side < 0`) or right (`side >= 0`) curb and vertical skirt |
| `profile_tunnel_arch(half_width, wall_height, arch_height, arch_segments, u_scale)` | Inward-facing arched tunnel lining with uniform arc-length UVs |
| `profile_bridge_deck_and_parapets(half_width, deck_thickness, parapet_width, parapet_height, u_scale)` | Hard-edged U-shaped bridge deck (roadway datum at `height = 0.0`) with raised parapets; caps cleanly via ear clipping without sealing the roadway notch |
| `profile_guardrail_beam(lateral_offset, rail_height, beam_half_height, beam_depth, u_scale)` | Hard-edged rectangular guardrail beam |
| `profile_compute_arc_uvs` / `profile_compute_normals` | Computes cumulative arc-length `u` coordinates and 2D profile normals for custom cross sections |
| `extrude_spline_to_primitive` / `extrude_spline_slice_to_primitive` | Sweeps into `gota.gltf.PrimitiveData` with `BankMode` (`.FollowSpline`, `.Level`, `.Clamped`), `ExtrudeOptions` (`max_bank_rad`, `width_mode`, `ref_width`, `min_radius_ratio` in `[0, 1)`, `flip_winding`, `cap_ends`, `compute_tangents`) |
| `extrude_spline_to_mesh` | Sweeps directly into `gota.render.MeshBuilder` with pre-checked buffer overflow reporting |

## Roadside Placement & Scatter (`pkg/world/scatter.blood`)

Generates `gota.render.AssetInstanceExt` arrays ready for `CmdWriter.emit_upload_asset_instances` and `emit_draw_cached_instances`.

| Function / Type | Role |
| :--- | :--- |
| `geotropic_euler(yaw, surface_normal, blend, max_tilt_rad)` | Blends `WORLD_UP` toward `surface_normal`, clamps tilt angle to `max_tilt_rad`, and returns exact `(yaw, pitch, roll)` |
| `basis_to_instance_euler(forward, bank_rad, axis)` | Converts forward direction plus bank angle and asset `ForwardAxis` (`.PosZ`, `.NegZ`, `.PosX`, `.NegX`) to `(yaw, pitch, roll)`, including vertical gimbal-lock handling |
| `place_along_spline` / `place_along_spline_into` | Places posts, signs, lamps, or barriers along `[s_start, s_end]` using `AlongSplineConfig` (`LateralAnchor`, `GroundMode`, `chord_span`, `skip_inside_fold`, `exclude_tunnels`, `exclude_bridges`, bitmask `exclude_zone_mask` testing `1u32 << zone_id`) |
| `scatter_on_heightfield` / `scatter_on_heightfield_into` | Deterministic jittered-grid scatter (`ScatterRule`) with spatial-hash `min_spacing` (`scatter_on_heightfield`), `heightfield_ring_min` slope grounding, road/tunnel/bridge/zone exclusion, geotropic tilt clamp, and color/scale/wind jitter |

## Organic SDF Sculptor (`pkg/world/sdf_mesh.blood`)

Builds watertight organic rock arches, boulders, cliffs, and trunks from a flat `Vec<SdfNode>` arena using Surface Nets with a 1-voxel positive outer padding shell, ambiguous checkerboard-face resolution, zero-gradient-guarded Newton projection, analytical gradients, 5-tap SDF crevice AO baked into linear `COLOR_0`, triplanar box-projected UVs, optional `gota.gltf.simplify_primitive` decimation, and tangent generation.

| Symbol | Role |
| :--- | :--- |
| `SdfBuilder` / `SdfGraph` / `SdfNode` | Arena builder supporting `sphere`, `ellipsoid`, `round_box`, `capsule`, `capped_cone`, `torus`, `plane`, hard/smooth CSG (`union`, `smooth_union`, `subtract`, `smooth_subtract`, `intersect`, `smooth_intersect`), 3D domain-warped fBM (`displace_fbm`), `stratify_y`, and `transform` (`into_graph` finalizes) |
| `SdfMeshOptions` | Grid bounds (`bounds_min`, `bounds_max`), `voxel_size`, `max_voxels` (`262_144` default), `uv_scale`, `bake_vertex_ao`, `ao_floor`, `simplify_ratio`, `target_tris`, `compute_tangents`, and `material_index` |
| `sdf_eval(graph, root, p)` / `sdf_gradient(graph, root, p, h)` | Bounds-checked, cycle-safe SDF evaluation and central-difference gradient |
| `sdf_mesh_to_primitive(graph, root, opts) -> PrimitiveData fails { WorldError }` | Extracts a closed 2-manifold `PrimitiveData` ready for `GlbWriter` or custom material binding |
| `sdf_mesh_to_glb(graph, root, opts, mesh_name, mat) -> Vec<u8> fails { WorldError, GltfError }` | Meshes directly into a validated binary `.glb` |

## Minimal End-to-End Example

```blood
let sp = gota.world.Spline3D.build(knots.view_of(), false)?
let stamps = [
    gota.world.stamp_spline_corridor(0u32, 0.0, sp.length(), 0.5, 4.0, 0.0),
    gota.world.stamp_bridge_cutout(0u32, 40.0, 80.0, 0.5, 8.0),
]
let _adjusted = gota.world.apply_stamps_to_heightfield(
    hf_hdr, mut heights.slice_mut(0u64, heights.len()), [sp.clone()], stamps,
)?

let road_prof = gota.world.profile_road_ribbon(4.0, 0.0, 0.8, 0.15)
let road_prim = gota.world.extrude_spline_to_primitive(
    sp, road_prof.view_of(), 0.0, 40.0, 2.0, .FollowSpline, 4.0, 0,
)?

let rule = gota.world.EMPTY_SCATTER_RULE
rule.min_spacing = 6.0
rule.min_road_clearance = 2.5
rule.max_tilt_rad = 0.12
rule.exclude_bridges = true
let pines = gota.world.scatter_on_heightfield(
    hf_hdr, heights.view_of(), [sp.clone()], stamps, rule,
)
w.emit_upload_asset_instances(mut cmd, mut data, 0u32, pines.view_of(), pines.len().to_u32())
```
