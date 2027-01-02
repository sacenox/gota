# `gota.nav` API Reference & `glb_tools nav`

`pkg/nav` (`caps: []`, `test_caps: []`) provides pure-Blood multi-level 3D convex-polygon navigation meshes, funnel pathfinding, raycasting, multi-goal Dijkstra flow fields, and local crowd steering across WebAssembly and native targets with zero frame-loop heap allocation.

## Binary Format (`.gnav`)

`pkg/nav/nav_bin.blood` encodes and loads compact little-endian `.gnav` navmesh binaries (`GNAV_MAGIC = 0x56414E47`, `GNAV_VERSION = 1`, `GNAV_VERSION_V2 = 2` with per-polygon `cost_weight`, `GNAV_HEADER_BYTES = 32`):

- `load_nav_bin(bytes: [u8]) -> NavMesh fails { NavError }`: validates magic, version, finite floats, polygon vertex counts (`3..=6`), vertex/neighbor indices, and spatial grid bounds before returning a ready `NavMesh`.
- `load_nav_bin_into(bytes: [u8], mut verts: [Vec3], mut polys: [NavPoly], mut grid_offsets: [u32], mut grid_polys: [u32]) -> NavHeader fails { NavError }`: decodes `.gnav` once into caller-owned flat arrays inside `@repr(C) State` for zero-alloc WASM queries, failing with `NavError.BufferTooSmall` when any slice lacks capacity.
- `encode_nav_bin(nav: NavMesh) -> Vec<u8>`: serializes a `NavMesh` to `.gnav` bytes.
- `NavMesh.build(src_verts, src_polys, cell_size, agent_radius, agent_height) -> NavMesh`: constructs a `NavMesh` and XZ spatial acceleration grid directly in pure Blood without `.gnav` I/O.

## Core Types & Ceilings

| Symbol | Role / Limit |
| :--- | :--- |
| `NavMesh` | Stores `verts`, `polys`, `grid` (`NavGrid`), `layer_count`, `cell_size`, `agent_radius`, and `agent_height` (`NavMesh.header()` extracts a flat `NavHeader`) |
| `NavHeader` / `EMPTY_NAV_HEADER` | `@repr(C) @derive(Copy)` flat metadata (`vert_count`, `poly_count`, `layer_count`, `grid_cols`, `grid_rows`, `grid_origin_x`, `grid_origin_z`, `cell_size`, `agent_radius`, `agent_height`, `grid_ref_count`) for WASM `State` |
| `NavPoly` / `EMPTY_NAV_POLY` | `@repr(C) @derive(Copy)` convex polygon with `3..=NAV_MAX_POLY_VERTS` (`6`) vertex indices, `neighbors: [i32; 6]` (`NAV_NO_NEIGHBOR = -1`), `layer_id` (stacked floor/bridge/ramp layer), `flags`, `center`, AABB bounds, `normal`, `area` (`NAV_AREA_DEFAULT = 0`, `NAV_AREA_TRAIL = 1`, `NAV_AREA_BRIDGE = 2`), and traversal `cost_weight` (`NAV_DEFAULT_COST = 1.0`, read via `nav_poly_cost_weight`) |
| `NavFlowHeader` / `EMPTY_NAV_FLOW_HEADER` | `@repr(C) @derive(Copy)` flow-field header (`poly_count`, `goal_count`, `goal_positions: [Vec3; 8]`, `goal_polys: [i32; 8]`) for flat slice-backed flow fields |
| `NavPoint` | `{ poly: i32, pos: Vec3, dist: f32 }` snapped surface point (`poly = -1` when invalid) |
| `NavRayHit` | `{ hit: bool, t: f32, pos: Vec3, hit_normal: Vec3, end_poly: i32 }` boundary hit result |
| `CrowdSteerResult` | `{ velocity: Vec3, next_pos: Vec3, poly: i32, hit_boundary: bool }` constrained agent step |
| `NavObstacle` / `EMPTY_NAV_OBSTACLE` | `@repr(C) @derive(Copy)` dynamic cylindrical obstacle `{ x, y, z, radius, half_height }` avoided during crowd steering |
| `NavQueryScratch` | Reusable A*, corridor, funnel, and BFS scratch buffers; allocate once via `NavQueryScratch.for_mesh(nav)` for zero-alloc frame queries |
| `NavFlowField` | Reusable Dijkstra flow field supporting up to `NAV_MAX_FLOW_GOALS = 8` simultaneous goals; allocate once via `NavFlowField.for_mesh(nav)` |
| Spatial grid bounds | `NAV_MIN_CELL_SIZE = 0.5` m (`NAV_DEFAULT_CELL_SIZE = 2.0` m), `NAV_MAX_GRID_DIM = 256` cells per XZ axis (auto-clamps cell size upward when map span exceeds `255 * cell_size`) |

## Pathfinding, Raycast, Flow Fields & Crowd Steering

| Function | Behavior |
| :--- | :--- |
| `find_nearest_point(nav, pos, max_dist) -> Option<NavPoint>` | Queries the XZ spatial grid across all stacked layers within `max_dist` and returns the closest point on the nearest polygon (resolves overlapping bridges and upper floors by 3D distance) |
| `find_path(nav, mut scratch, start, goal, mut out_waypoints) -> i32` | Runs polygon A* plus simple stupid funnel string-pulling into `out_waypoints`, returning waypoint count (`0` when unreachable) |
| `find_path_partial(nav, mut scratch, start, goal, mut out_waypoints) -> i32` | Same as `find_path`, falling back to the closest reachable polygon when `goal` sits off-mesh or behind a blocked barrier |
| `nav_raycast(nav, start, target) -> NavRayHit` | Walks polygon portals from `start` toward `target` and stops at the first unlinked mesh boundary edge with outward `hit_normal` and parameter `t` in `[0..1]` |
| `random_reachable_point(nav, mut scratch, origin, max_radius, seed) -> Option<NavPoint>` | Deterministically samples an area-weighted reachable polygon point within `max_radius` of `origin` using `seed` |
| `build_flow_field(nav, goals, mut field)` / `build_flow_field_weighted(nav, goals, mut field)` | Runs reverse multi-source Dijkstra across the polygon graph from up to `8` goal points, storing distances and next-portal edges in `field` (`_weighted` scales edge costs by `nav_poly_cost_weight`) |
| `count_nav_islands(nav) -> u32` | Counts disconnected walkable polygon islands for bake validation |
| `sample_flow_direction(nav, field, pos) -> Vec3` | Returns a unit horizontal steering vector from `pos` toward the next portal or goal in `field` (zero vector when off-mesh or at goal) |
| `steer_crowd_agent(nav, desired_dir, self_idx, positions, velocities, radii, agent_height, max_speed, sep_weight, dt) -> CrowdSteerResult` | Combines `desired_dir` with 3D-layered neighbor separation (filtering agents on other floors via `agent_height`), integrates velocity over `dt`, and constrains motion onto the navmesh |
| `steer_crowd_agent_with_obstacles(nav, desired_dir, self_idx, positions, velocities, radii, obstacles: [NavObstacle], agent_height, max_speed, sep_weight, dt) -> CrowdSteerResult` | Same crowd steering plus dynamic cylindrical obstacle avoidance (filtering obstacles by vertical `half_height` overlap) |
| `constrain_to_nav(nav, prev_pos, next_pos) -> NavPoint` | Slides or clamps an agent move from `prev_pos` to `next_pos` along mesh portals and boundaries, keeping stacked vertical layer continuity |

## Flat `@repr(C)` Slice-Backed WASM APIs

WASM `@export` functions require flat `@repr(C)` `State` structs with zero `Vec` fields. Decode `.gnav` once inside `State.init()` via `load_nav_bin_into` and call the `*_slices` equivalents per frame with zero allocations:

- `find_nearest_point_slices(hdr, verts, polys, grid_offsets, grid_polys, pos, max_dist) -> Option<NavPoint>`
- `find_path_slices` / `find_path_partial_slices(hdr, verts, polys, grid_offsets, grid_polys, start, goal, mut g_cost, mut f_cost, mut parent, mut state_arr, mut poly_chain, mut out_waypoints) -> i32`
- `nav_raycast_slices(hdr, verts, polys, grid_offsets, grid_polys, start, target) -> NavRayHit`
- `random_reachable_point_slices(hdr, verts, polys, grid_offsets, grid_polys, origin, max_radius, seed, mut visited, mut bfs_queue, mut reach_cum_area) -> Option<NavPoint>`
- `build_flow_field_slices` / `build_flow_field_weighted_slices(hdr, verts, polys, grid_offsets, grid_polys, goals, mut dist, mut next_poly, mut heap) -> NavFlowHeader`
- `sample_flow_direction_slices(hdr, verts, polys, grid_offsets, grid_polys, flow_hdr, next_poly, pos) -> Vec3`
- `constrain_to_nav_slices(hdr, verts, polys, grid_offsets, grid_polys, prev_pos, next_pos) -> NavPoint`
- `steer_crowd_agent_slices(hdr, verts, polys, grid_offsets, grid_polys, desired_dir, self_idx, positions, velocities, radii, agent_height, max_speed, sep_weight, dt) -> CrowdSteerResult`
- `steer_crowd_agent_with_obstacles_slices(hdr, verts, polys, grid_offsets, grid_polys, desired_dir, self_idx, positions, velocities, radii, obstacles: [NavObstacle], agent_height, max_speed, sep_weight, dt) -> CrowdSteerResult`

Size fixed-capacity arrays in `@repr(C) State` using literal bounds >= the sizing constants emitted by `glb_tools nav --out-blood` (`NAV_BIN_VERTS`, `NAV_BIN_POLYS`, `NAV_BIN_GRID_OFFSETS`, `NAV_BIN_GRID_REFS`):

```blood
@repr(C)
pub struct State {
    pub nav_hdr: gota.nav.NavHeader
    pub nav_verts: [gota.math.Vec3; 256]
    pub nav_polys: [gota.nav.NavPoly; 64]
    pub nav_grid_offsets: [u32; 256]
    pub nav_grid_polys: [u32; 512]
    pub flow_hdr: gota.nav.NavFlowHeader
    pub flow_dist: [f32; 64]
    pub flow_next: [i32; 64]
    pub flow_heap: [i32; 64]
}
```

## Baking NavMeshes (`glb_tools nav`)

`gota.glb_tools nav` voxelizes world triangles into a multi-level heightfield, erodes by agent radius, connects steppable ramps and stairs across layers, merges walkable spans into convex polygons, and writes `.gnav` and/or zero-comment `caps: []` `.blood` output with `0644` permissions:

```bash
blood run gota.glb_tools.main -- nav level.glb --out-bin web/assets/level.gnav --out-blood game/level_nav.blood --namespace my_game
```

Accepted inputs: a binary glTF `.glb`, a scene instance `.json` (same schema as `glb_tools collision`), or a pre-baked `.gcol` collision binary.

| Flag | Default | Purpose |
| :--- | :--- | :--- |
| `--out-bin <path>` | none | Output `.gnav` binary path (at least one of `--out-bin` or `--out-blood` required) |
| `--out-blood <path>` / `--out <path>` | none | Output `caps: []` Blood module embedding `NAV_POLY_COUNT`, `NAV_VERT_COUNT`, `NAV_LAYER_COUNT`, `NAV_BIN_LEN`, `NAV_BIN_VERTS`, `NAV_BIN_POLYS`, `NAV_BIN_GRID_OFFSETS`, `NAV_BIN_GRID_REFS`, `NAV_BIN_BYTES`, and `load_nav() -> NavMesh fails { NavError }` |
| `--namespace <NS>` | none | Optional `namespace <NS>` header in generated `.blood` output |
| `--radius <f32>` | `0.45` | Walkable agent clearance radius in world units |
| `--height <f32>` | `2.0` | Walkable vertical headroom clearance in world units |
| `--max-slope <deg>` | `45.0` | Maximum walkable surface slope in degrees |
| `--step-height <f32>` | `0.45` | Maximum vertical step-up between neighboring spans |
| `--cell-size <f32>` | `0.35` | Horizontal XZ voxel cell size in world units |
| `--cell-height <f32>` | `0.15` | Vertical Y voxel resolution in world units |
| `--scale <f32>` | `1.0` | Uniform input geometry scale factor |
| `--corridor-cost <f32>` | `0.5` | Traversal cost multiplier for triangles matched by `--area-mask` / `--corridor-prefix` (`NAV_AREA_TRAIL` / `NAV_AREA_BRIDGE`) |
| `--terrain-cost <f32>` | `1.0` | Traversal cost multiplier for standard walkable terrain triangles (`NAV_AREA_DEFAULT`) |
| `--area-mask <list>` / `--corridor-prefix <list>` | none | Comma-separated node/mesh name prefixes tagged as preferred corridors or protected narrow bridges (repeatable; bridge spans preserve connectivity against radius erosion) |
| `--exclude-mask <list>` / `--exclude-prefix <list>` | none | Comma-separated node/mesh name prefixes excluded from walkable rasterization (such as water or decorative props; repeatable) |
