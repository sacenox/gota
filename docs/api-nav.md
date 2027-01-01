# `gota.nav` API Reference & `glb_tools nav`

`pkg/nav` (`caps: []`, `test_caps: []`) provides pure-Blood multi-level 3D convex-polygon navigation meshes, funnel pathfinding, raycasting, multi-goal Dijkstra flow fields, and local crowd steering across WebAssembly and native targets with zero frame-loop heap allocation.

## Binary Format (`.gnav`)

`pkg/nav/nav_bin.blood` encodes and loads compact little-endian `.gnav` navmesh binaries (`GNAV_MAGIC = 0x56414E47`, `GNAV_VERSION = 1`, `GNAV_HEADER_BYTES = 32`):

- `load_nav_bin(bytes: [u8]) -> NavMesh fails { NavError }`: validates magic, version, finite floats, polygon vertex counts (`3..=6`), vertex/neighbor indices, and spatial grid bounds before returning a ready `NavMesh`.
- `encode_nav_bin(nav: NavMesh) -> Vec<u8>`: serializes a `NavMesh` to `.gnav` bytes.
- `NavMesh.build(src_verts, src_polys, cell_size, agent_radius, agent_height) -> NavMesh`: constructs a `NavMesh` and XZ spatial acceleration grid directly in pure Blood without `.gnav` I/O.

## Core Types & Ceilings

| Symbol | Role / Limit |
| :--- | :--- |
| `NavMesh` | Stores `verts`, `polys`, `grid` (`NavGrid`), `layer_count`, `cell_size`, `agent_radius`, and `agent_height` |
| `NavPoly` | Convex polygon with `3..=NAV_MAX_POLY_VERTS` (`6`) vertex indices, `neighbors: [i32; 6]` (`NAV_NO_NEIGHBOR = -1`), `layer_id` (stacked floor/bridge/ramp layer), `flags`, `center`, AABB bounds, `normal`, and `area` |
| `NavPoint` | `{ poly: i32, pos: Vec3, dist: f32 }` snapped surface point (`poly = -1` when invalid) |
| `NavRayHit` | `{ hit: bool, t: f32, pos: Vec3, hit_normal: Vec3, end_poly: i32 }` boundary hit result |
| `CrowdSteerResult` | `{ velocity: Vec3, next_pos: Vec3, poly: i32, hit_boundary: bool }` constrained agent step |
| `NavQueryScratch` | Reusable A*, corridor, funnel, and BFS scratch buffers; allocate once via `NavQueryScratch.for_mesh(nav)` for zero-alloc frame queries |
| `NavFlowField` | Reusable Dijkstra flow field supporting up to `NAV_MAX_FLOW_GOALS = 8` simultaneous goals; allocate once via `NavFlowField.for_mesh(nav)` |
| Grid ceiling | `NAV_MAX_GRID_DIM = 256` cells per XZ axis |

## Pathfinding, Raycast, Flow Fields & Crowd Steering

| Function | Behavior |
| :--- | :--- |
| `find_nearest_point(nav, pos, max_dist) -> Option<NavPoint>` | Queries the XZ spatial grid across all stacked layers within `max_dist` and returns the closest point on the nearest polygon (resolves overlapping bridges and upper floors by 3D distance) |
| `find_path(nav, mut scratch, start, goal, mut out_waypoints) -> i32` | Runs polygon A* plus simple stupid funnel string-pulling into `out_waypoints`, returning waypoint count (`0` when unreachable) |
| `find_path_partial(nav, mut scratch, start, goal, mut out_waypoints) -> i32` | Same as `find_path`, falling back to the closest reachable polygon when `goal` sits off-mesh or behind a blocked barrier |
| `nav_raycast(nav, start, target) -> NavRayHit` | Walks polygon portals from `start` toward `target` and stops at the first unlinked mesh boundary edge with outward `hit_normal` and parameter `t` in `[0..1]` |
| `random_reachable_point(nav, mut scratch, origin, max_radius, seed) -> Option<NavPoint>` | Deterministically samples an area-weighted reachable polygon point within `max_radius` of `origin` using `seed` |
| `build_flow_field(nav, goals, mut field)` | Runs reverse multi-source Dijkstra across the polygon graph from up to `8` goal points, storing distances and next-portal edges in `field` |
| `sample_flow_direction(nav, field, pos) -> Vec3` | Returns a unit horizontal steering vector from `pos` toward the next portal or goal in `field` (zero vector when off-mesh or at goal) |
| `steer_crowd_agent(nav, desired_dir, self_idx, positions, velocities, radii, agent_height, max_speed, sep_weight, dt) -> CrowdSteerResult` | Combines `desired_dir` with 3D-layered neighbor separation (filtering agents on other floors via `agent_height`), integrates velocity over `dt`, and constrains motion onto the navmesh |
| `constrain_to_nav(nav, prev_pos, next_pos) -> NavPoint` | Slides or clamps an agent move from `prev_pos` to `next_pos` along mesh portals and boundaries, keeping stacked vertical layer continuity |

## Baking NavMeshes (`glb_tools nav`)

`gota.glb_tools nav` voxelizes world triangles into a multi-level heightfield, erodes by agent radius, connects steppable ramps and stairs across layers, merges walkable spans into convex polygons, and writes `.gnav` and/or zero-comment `caps: []` `.blood` output with `0644` permissions:

```bash
blood run gota.glb_tools.main -- nav level.glb --out-bin web/assets/level.gnav --out-blood game/level_nav.blood --namespace my_game
```

Accepted inputs: a binary glTF `.glb`, a scene instance `.json` (same schema as `glb_tools collision`), or a pre-baked `.gcol` collision binary.

| Flag | Default | Purpose |
| :--- | :--- | :--- |
| `--out-bin <path>` | none | Output `.gnav` binary path (at least one of `--out-bin` or `--out-blood` required) |
| `--out-blood <path>` / `--out <path>` | none | Output `caps: []` Blood module embedding `NAV_POLY_COUNT`, `NAV_VERT_COUNT`, `NAV_LAYER_COUNT`, `NAV_BIN_LEN`, `NAV_BIN_BYTES`, and `load_nav() -> NavMesh fails { NavError }` |
| `--namespace <NS>` | none | Optional `namespace <NS>` header in generated `.blood` output |
| `--radius <f32>` | `0.45` | Walkable agent clearance radius in world units |
| `--height <f32>` | `2.0` | Walkable vertical headroom clearance in world units |
| `--max-slope <deg>` | `45.0` | Maximum walkable surface slope in degrees |
| `--step-height <f32>` | `0.45` | Maximum vertical step-up between neighboring spans |
| `--cell-size <f32>` | `0.35` | Horizontal XZ voxel cell size in world units |
| `--cell-height <f32>` | `0.15` | Vertical Y voxel resolution in world units |
| `--scale <f32>` | `1.0` | Uniform input geometry scale factor |
