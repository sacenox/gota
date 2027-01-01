# `gota.math` API Reference (`pkg/math`)

`gota.math` (`caps: []`) provides `@repr(C)` 3D vector, quaternion, affine, matrix, spring, screen-projection, and ray-intersection primitives in a right-handed Y-up coordinate system.

## Core Types & Constants

- `Vec3` (`vec3(x, y, z)`, `ZERO`, `ONE`): `add`, `sub`, `scale`, `neg`, `dot`, `cross`, `len_sq`, `len`, `dist_sq`, `dist`, `normalize_or`, `normalize`, `lerp`.
- `Quat` (`NO_TURN`, `quat_identity`): `quat_mul`, `quat_axis_angle`, `quat_mix` / `Quat.mix`, `quat_conj`, `quat_normalize`, `quat_rotate`, `quat_slerp`, `quat_from_to`, `quat_from_to_with_fallback`.
- `Affine` (`IDENTITY_AFFINE`): `Affine.placed(turn, origin)`, `direction`, `point`, `after`, `to_mat4`.
- `Mat4` (`IDENTITY_MAT4`, `mat4_identity`): column-major 4x4 matrices with `mat4_mul`, `mat4_translation`, `mat4_scale`, `mat4_rotation_x/y/z`, `mat4_trs`, `mat4_compose_trs`, `mat4_invert`, `mat4_look_at`, `mat4_ortho`, `mat4_perspective`, `mat4_perspective_focal`, `mat4_transform_point`, `mat4_unproject`.
- Scalar helpers and springs: `PI`, `TAU`, `DEG_TO_RAD`, `sinf`, `cosf`, `tanf`, `atan2f`, `sqrtf`, `absf`, `floorf`, `minf`, `maxf`, `clampf`, `lerpf`, `expf`, `powf`, `acosf`, `asinf`, `smoothstepf`, `smootherstep`, `Spring` (`ZERO_SPRING`, `ONE_SPRING`, `spring_settled`, `Spring.step(omega, dt) -> bool`).

## Screen Projection & Unprojection

- `ndc_ray(inv_vp: Mat4, nx: f32, ny: f32) -> Ray3` and `screen_ray(inv_vp: Mat4, px: f32, py: f32, width: f32, height: f32) -> Ray3`: build world-space rays from NDC or top-left pixel coordinates.
- `project_screen(vp: Mat4, p: Vec3, width: f32, height: f32) -> (f32, f32)`: projects `p` into top-left screen pixels without behind-camera rejection.
- `project_screen_checked(vp: Mat4, p: Vec3, width: f32, height: f32) -> Option<Vec3>`: projects `p` into top-left screen pixels `(x, y)` plus clip NDC depth `z`. Returns `.None` when `clip.w <= 1.0e-5` (behind the camera or on the eye plane) or when `p`, viewport size, or projected coordinates contain `NaN` or infinity. Use this for world-to-HUD nameplates, health bars, and off-screen markers.

## Ray Intersections & `RayHit`

```blood
@repr(C)
@derive(Copy)
pub struct RayHit {
    pub t: f32
    pub point: Vec3
    pub normal: Vec3
}
```

- `ray_hit_sphere(origin: Vec3, dir: Vec3, center: Vec3, radius: f32, max_t: f32) -> Option<RayHit>`: normalizes `dir`, rejects non-finite inputs, `radius <= 0.0`, `max_t < 0.0`, or zero-length `dir`. Returns `t: 0.0` at `origin` when the ray starts inside the sphere, or the nearest entry hit in `[0, max_t]` with outward unit `normal`.
- `ray_hit_capsule(origin: Vec3, dir: Vec3, a: Vec3, b: Vec3, radius: f32, max_t: f32) -> Option<RayHit>`: intersects a ray against the capsule swept along segment `a..b` with `radius` (cylinder wall plus both hemispherical end caps; falls back to `ray_hit_sphere` when `a` and `b` coincide within `1.0e-6`). Returns `t: 0.0` when starting inside, or the nearest hit in `[0, max_t]` with outward unit `normal`.
- Plane and box queries: `ray_hit_plane_y(ray, plane_y) -> Option<Vec3>`, `ray_hit_plane_z(ray, plane_z) -> Option<Vec3>`, `ray_hit_local_plane_z(ray, model, max_t) -> Option<Vec3>`, `ray_hit_aabb(ray, lo, hi, max_t) -> Option<f32>`, `ray_hit_local_box_point(ray, model, lo, hi, max_t) -> Option<(f32, Vec3)>`, `ray_hit_local_box(ray, model, lo, hi, max_t) -> Option<f32>`.
