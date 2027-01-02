# `gota.camera` API Reference

`pkg/camera` (`caps: []`) provides pure `@repr(C)` 3D and 2D camera controllers using a right-handed Y-up 3D coordinate system (`+X` right, `+Y` up, `-Z` forward) and a Y-down 2D screen/world coordinate system. Angles use radians unless noted.

## Shared Output Types

- `CameraOutput`: `{ view_proj: Mat4, view: Mat4, proj: Mat4, position: Vec3, forward: Vec3 }`, returned by all 3D cameras and consumed by `CmdWriter.emit_camera`.
- `CameraPose`: `{ eye: Vec3, target: Vec3, focal: f32, shift_y: f32 }`, lens-based pose used by `OrbitCamera`, `camera_output_from_pose(...)`, and `lerp_camera_pose(a, b, t, crane_arc_y)`.

## `FpsCamera` & World-Lit Viewmodels

`FpsCamera` (`DEFAULT_FPS_CAMERA_CONFIG`, `EMPTY_FPS_CAMERA`) tracks yaw/pitch, strafe roll tilt, walk bob, weapon recoil kick, and landing dip.

- `FpsCamera.new(eye_pos: Vec3, yaw: f32, cfg: FpsCameraConfig) -> FpsCamera`
- `cam.look(dx: f32, dy: f32, cfg)`: `NaN`-safe raw mouse delta update; clamps pitch to `[FPS_MIN_PITCH, FPS_MAX_PITCH]` (`±1.52 rad`).
- `cam.kick(pitch_kick: f32, back_kick: f32)`: adds recoil impulse.
- `cam.land_punch(impact_speed: f32)`: adds landing dip.
- `cam.step(eye_pos: Vec3, vel: Vec3, grounded: bool, cfg, dt: f32)`: decays recoil/dip, updates strafe roll and walk bob.
- `cam.basis() -> (fwd: Vec3, right: Vec3, up: Vec3)`: orthonormal world basis including roll tilt.
- `cam.pose(aspect: f32, near: f32, far: f32) -> CameraOutput`: computes main 3D world view/projection.
- `cam.pose_with_offset(local_offset: Vec3, yaw_offset: f32, pitch_offset: f32, roll_offset: f32, aspect: f32, near: f32, far: f32) -> CameraOutput`: `NaN`-safe offset pose for lean, peek, recoil shake, or camera-relative cutaway views without mutating `FpsCamera` state.

### World-Lit Viewmodel Recipe (`v0.7.0`, Recommended)

To light a first-person weapon from the player's actual world position and orientation (receiving directional key light, shadows, environment reflections, `CMD_LIGHTS`, and `CMD_POINT_LIGHTS` wherever the player walks):

```blood
let world_cam = s.cam.pose(aspect, 0.05, 220.0)
w.emit_camera(mut cmd, mut data, world_cam.view_proj, world_cam.position, s.elapsed, key_dir, 0.28, 0.03, s.exposure)
w.emit_draw_mesh(mut cmd, mut data, 1, 0, gota.math.mat4_identity(), 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)

w.emit_clear_depth(mut cmd)
let vm_cam = gota.camera.make_viewmodel_camera_world(world_cam, 1.15, aspect, 0.01, 10.0)
w.emit_camera(mut cmd, mut data, vm_cam.view_proj, vm_cam.position, s.elapsed, key_dir, 0.28, 0.0, s.exposure)

let vm_local = gota.math.mat4_translation(0.24, -0.19, -0.44)
let vm_world = gota.camera.viewmodel_local_to_world(world_cam, vm_local)
w.emit_draw_asset(mut cmd, mut data, ASSET_VIEWMODEL, 0xffffffff, 0, vm_world, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)
```

- `make_viewmodel_camera_world(world_cam: CameraOutput, fov_rad: f32, aspect: f32, near: f32, far: f32) -> CameraOutput` keeps `world_cam.view`, `world_cam.position`, and `world_cam.forward` while replacing `proj` with the viewmodel FOV/near/far frustum.
- `viewmodel_local_to_world(world_cam: CameraOutput, local_model: Mat4) -> Mat4` transforms a camera-local weapon matrix (`+X` right, `+Y` up, `-Z` forward) into true world space so clip-space framing matches camera-local rendering identically while all lighting evaluates at the player's real position.
- `FpsCamera.viewmodel_pose(cam, fov_rad, aspect, near, far) -> CameraOutput` computes `make_viewmodel_camera_world(cam.pose(...), ...)` directly.
- `viewmodel_point_to_world_ray(world_cam: CameraOutput, vm_cam: CameraOutput, vm_world_point: Vec3) -> (Vec3, Vec3)` projects `vm_world_point` through `vm_cam.view_proj` into screen NDC and unprojects through `world_cam.view_proj` inverse, returning `(origin, unit_dir)` in world space passing through the exact screen pixel of the rendered viewmodel point.
- `viewmodel_muzzle_to_world(world_cam: CameraOutput, vm_cam: CameraOutput, vm_local_point: Vec3, world_depth: f32) -> Vec3` transforms a camera-local muzzle tip into `vm_cam` space, maps it onto the matching `world_cam` screen ray, and returns `origin + unit_dir * world_depth` so world-pass tracers and sparks align pixel-for-pixel with the rendered barrel tip across FOV differences.
- Legacy `make_viewmodel_camera(fov_rad, aspect, near, far) -> CameraOutput` stays available for backwards compatibility, placing the camera at world origin `(0, 0, 0)` with identity view (unlit by distant world point lights).

```blood
let vm_cam = gota.camera.make_viewmodel_camera_world(world_cam, 1.05, aspect, 0.01, 10.0)
let muzzle_world = gota.camera.viewmodel_muzzle_to_world(world_cam, vm_cam, gota.math.vec3(0.24, -0.18, -0.78), 0.9)
```

## `OrbitCamera`

Spring-damped turntable/inspect camera (`DEFAULT_ORBIT_CONFIG`, `EMPTY_ORBIT_CAMERA`, `default_orbit_config(pivot, base_dist)`):

- `OrbitCamera.new(config) -> OrbitCamera`
- `cam.reset()`, `cam.drag(dx, dy, orbit: bool)`, `cam.wheel_zoom(delta_y, nx, ny, aspect, anchor_plane_z) -> bool`
- `cam.step(dt, pan_x_dir, pan_y_dir, zoom_dir) -> bool`
- `cam.pose() -> CameraPose`, `cam.compute(aspect) -> CameraOutput`, `cam.pointer_ray(nx, ny, aspect) -> Option<Ray3>`

## `IsoFollowCamera`

Spring-damped isometric follow camera (`DEFAULT_ISO_FOLLOW_CONFIG`, `EMPTY_ISO_FOLLOW_CAMERA`):

- `IsoFollowCamera.new(config, x, z)`, `cam.set_target(x, z)`, `cam.snap_target(x, z)`
- `cam.wheel_zoom(delta_y) -> bool`, `cam.step(dt) -> bool`, `cam.distance() -> f32`
- `cam.compute(aspect) -> CameraOutput`, `cam.ray_hit_plane_y(px, py, width, height, plane_y) -> Option<Vec3>`

## `ChaseOrbitCamera`

Gravity-aware third-person chase camera (`DEFAULT_CHASE_ORBIT_CONFIG`, `EMPTY_CHASE_ORBIT_CAMERA`, `@repr(C)` mode tags `CHASE_MODE_FOLLOW` / `CHASE_MODE_FINISH_ORBIT` / `CHASE_MODE_FROZEN`):

- `ChaseOrbitCamera.new(config, yaw)`, `cam.reset(yaw)`, `cam.look(dx, dy)`, `cam.step(dt, speed)`
- `cam.set_gravity_up(new_up, instant)` / `cam.set_gravity_rot(target_rot, instant)`
- `cam.up()`, `cam.horizontal_forward()`, `cam.horizontal_right()`
- `cam.ideal_eye(focus)`, `cam.pull_in_hit(focus, candidate_eye, hit_pos, hit_normal)`, `cam.compute_with_eye(focus, eye, aspect)`, `cam.compute(focus, aspect)`
- `cam.freeze_oob(focus)`, `cam.start_finish_orbit()`, `cam.resume_follow()`, `cam.chase_mode()`, `cam.set_mode(mode)`

## Directional Shadow View (`make_shadow_view`)

```blood
make_shadow_view(
    target: Vec3,
    light_dir: Vec3,
    half_w: f32,
    half_h: f32,
    eye_dist: f32,
    near: f32,
    far: f32,
    shadow_map_px: f32,
) -> Mat4
```

Constructs a texel-snapped orthographic shadow view-projection matrix (`shadow_map_px = 2048.0` eliminates shimmering on moving targets).

## `Camera2D`

Top-down / side-scrolling 2D camera (`DEFAULT_CAMERA_2D_CONFIG`, `EMPTY_CAMERA_2D`):

- `Camera2D.new(x, y, cfg)`
- `cam.step(target_x, target_y, aim_world_x, aim_world_y, vp_w, vp_h, cfg, dt)`: exponential follow, bounded look-ahead, player-in-bounds padding clamp, trauma shake decay, recoil/zoom decay.
- `cam.add_trauma(amount)`, `cam.push(angle_rad, force)`, `cam.zoom_punch(delta)`
- `cam.world_to_screen(wx, wy, vp_w, vp_h) -> (f32, f32)`
- `cam.screen_to_world(sx, sy, vp_w, vp_h) -> (f32, f32)`
- `cam.screen_to_world_virtual(sx, sy, vp_w, vp_h, virt_w, virt_h) -> (f32, f32)`: maps physical canvas pointer coords into virtual 2D viewports with zero drift.
- `cam.visible_aabb(vp_w, vp_h) -> Aabb2D`
- `cam.emit(mut w, mut cmd, mut data, virtual_w, virtual_h)`: emits `CMD_CAMERA_2D`.
