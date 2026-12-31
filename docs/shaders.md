# Gota Custom Shader Contract

`web/gpu.js` accepts optional GLSL ES 3.00 hook snippets through `bootGame({ shaders })`. Games inject custom shading logic without editing or forking `web/gpu.js`.

## Hook Points

Pass any subset of these keys inside `shaders`:

| Key | Target Program | Runs When |
| :--- | :--- | :--- |
| `worldCustomFs` | `world3d` (procedural meshes) | `shadingId >= 16` (`gota.render.SHADING_CUSTOM_0..N`) |
| `glbPreSampleFs` | `glb3d`, `glbInst3d`, `glbSkin3d` | Start of `main()`, before texture sampling |
| `glbCustomFs` | `glb3d`, `glbInst3d`, `glbSkin3d` | After texture/normal sampling when `shadingId >= 16` |
| `postPbrHook` | `glb3d`, `glbInst3d`, `glbSkin3d` | End of built-in `SHADING_PBR` before `fragColor` output |

## Hook Signatures

### `worldCustomFs`

```glsl
bool evalCustomWorldShading(
  int shadingId,
  vec3 worldPos,
  vec3 localPos,
  vec3 N,
  vec3 V,
  vec4 color,
  vec3 emissive,
  float time,
  out vec4 result
)
```

Return `true` to write `result` to `fragColor` and skip default shading. Return `false` to fall through.

### `glbPreSampleFs`

```glsl
bool evalGlbPreSample(
  int shadingId,
  vec3 worldPos,
  vec3 localPos,
  vec3 N,
  vec2 uv,
  vec4 color,
  vec3 emissive,
  float time,
  float isSkinned,
  out vec4 result
)
```

`isSkinned` equals `1.0` for `glbSkin3d` and `0.0` for static (`glb3d`) and instanced (`glbInst3d`) draws. Return `true` to early-out before sampling `uBaseMap`, `uMrMap`, `uEmissiveMap`, and `uNormalMap`.

### `glbCustomFs`

```glsl
bool evalCustomGlbShading(
  int shadingId,
  vec3 worldPos,
  vec3 localPos,
  vec3 N,
  vec3 V,
  vec3 albedo,
  float alpha,
  vec3 emissive,
  float ao,
  float metallic,
  float roughness,
  float time,
  float isSkinned,
  out vec4 result
)
```

Return `true` to write `result` to `fragColor` and skip built-in `SHADING_PBR` / `SHADING_UNLIT`.

### `postPbrHook`

```glsl
vec3 evalPostPbr(
  int shadingId,
  vec3 lit,
  vec3 worldPos,
  vec3 localPos,
  vec3 N,
  vec3 V,
  vec3 albedo,
  float ao,
  float metallic,
  float roughness,
  float shadow,
  float time,
  float isSkinned
)
```

Return the adjusted linear HDR RGB color. Built-in `SHADING_PBR` applies `max(lit, vec3(0.0))` and attaches `alpha` afterward.

## Stable Built-In Helpers

Both `world3d` and `glb*` fragment shaders expose these functions for reuse inside hooks:

- `vec3 fresnelSchlick(float cosTheta, vec3 f0)`
- `vec3 shadeGgx(vec3 l, vec3 radiance, vec3 n, vec3 v, vec3 diffBase, vec3 f0, float a2, float k, float gvDenom)`
- `float sampleShadowPcf(vec4 shadowPos, vec3 N, vec3 L)`

`glb*` fragment shaders also expose:

- `vec3 fresnelRough(float cosTheta, vec3 f0, float rough)`
- `vec3 perturbNormal(vec3 N, vec3 wp, vec2 uv, float scale)`
- `vec3 envRadiance(vec3 d, float rough, vec3 keyDir, vec3 keyTint)`

## Stable Uniforms and Varyings

### Shared Uniforms

- `uniform vec4 uCamPosTime` — `xyz` camera world position, `w` elapsed seconds.
- `uniform vec4 uKeyDirAmbient` — `xyz` directional key light direction, `w` ambient strength.
- `uniform vec4 uShadowParams` — `x` depth bias, `y` shadow strength (`<= 0.001` disables shadow sampling).
- `uniform int uLightCount` — active point light count (`0..16`).
- `uniform vec4 uLightPosRad[16]` — `xyz` world position, `w` attenuation radius.
- `uniform vec4 uLightColInt[16]` — `rgb` linear color, `w` intensity.
- `uniform sampler2D uShadowMap` — 2048px directional depth map.

### GLB-Only Uniforms

- `uniform vec4 uBaseColor` — linear material base color factor.
- `uniform vec3 uEmissiveFactor` — linear emissive factor (already scaled by `KHR_materials_emissive_strength`).
- `uniform vec4 uMatPbr` — `x` metallic, `y` roughness, `z` `1.0` for blend mode, `w` alpha cutoff for mask mode.
- `uniform vec2 uNormalInfo` — `x` `1.0` when normal map binds, `y` normal scale.
- `uniform sampler2D uBaseMap`, `uMrMap`, `uEmissiveMap`, `uNormalMap`.

### Varyings

- Shared: `vWorldPos`, `vLocalPos`, `vNormal`, `vColor`, `vEmissive`, `vMat`, `vShadowPos`.
- GLB-Only: `vUv`, `vIsSkinned`.

## Vertex-Alpha VFX & Atmospheric Skybox (`v0.3.0`)

- `world3d` supports per-vertex alpha via `gota.render.FLAG_VERTEX_ALPHA` (`16`). When active, `WORLD3D_VS` reads alpha from the 10th vertex float (`aMat`) multiplied by `uTint.a` while sourcing `vMat` from `uEmissiveMat.w` (defaulting to `SHADING_UNLIT`).
- `gota.render.FLAG_NO_DEPTH_WRITE` (`32`) disables depth writes independently of blending.
- `CmdWriter.emit_skybox(...)` (`CMD_SKYBOX`) renders a fullscreen atmospheric sky gradient, sunlit horizon mist, and sun disc glow at `z = 1.0` with `LEQUAL` depth testing and `depthMask(false)`. Games that omit `CMD_SKYBOX` preserve their `CMD_CLEAR` color.
