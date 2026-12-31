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
- `vec3 evalDynamicLights(vec3 worldPos, vec3 normal, vec3 viewDir, vec3 albedo, float roughness, float metallic)`

`glb*` fragment shaders also expose:

- `vec3 fresnelRough(float cosTheta, vec3 f0, float rough)`
- `vec3 perturbNormal(vec3 N, vec3 wp, vec2 uv, float scale)`
- `vec3 envRadiance(vec3 d, float rough, vec3 keyDir, vec3 keyTint)`

## Stable Uniforms and Varyings

### Shared Uniforms

- `uniform vec4 uCamPosTime` — `xyz` camera world position, `w` elapsed seconds.
- `uniform vec4 uKeyDirAmbient` — `xyz` directional key light direction, `w` ambient strength.
- `uniform vec4 uShadowParams` — `x` depth bias, `y` shadow strength (`<= 0.001` disables shadow sampling).
- `uniform int uLightCount` — active scene point light count (`0..16`, `CMD_LIGHTS`).
- `uniform vec4 uLightPosRad[16]` — `xyz` world position, `w` attenuation radius.
- `uniform vec4 uLightColInt[16]` — `rgb` linear color, `w` intensity.
- `uniform int uDynLightCount` — active transient dynamic point light count (`0..16`, `CMD_POINT_LIGHTS`).
- `uniform vec4 uDynLightPosRad[16]` — `xyz` dynamic light world position, `w` attenuation radius.
- `uniform vec4 uDynLightColInt[16]` — `rgb` dynamic light linear color, `w` intensity.
- `uniform sampler2D uShadowMap` — 2048px directional depth map.

### GLB-Only Uniforms

- `uniform vec4 uBaseColor` — linear material base color factor.
- `uniform vec3 uEmissiveFactor` — linear emissive factor (already scaled by `KHR_materials_emissive_strength`).
- `uniform vec4 uMatPbr` — `x` metallic, `y` roughness, `z` `1.0` for blend mode, `w` alpha cutoff for mask mode.
- `uniform vec2 uNormalInfo` — `x` `1.0` when normal map binds, `y` normal scale.
- `uniform sampler2D uBaseMap`, `uMrMap`, `uEmissiveMap`, `uNormalMap`.

### Varyings

- Shared: `vWorldPos`, `vLocalPos`, `vNormal`, `vUv`, `vColor`, `vEmissive`, `vMat`, `vShadowPos`.
- GLB-Only: `vIsSkinned`.

### World3D Texture Uniforms (`v0.4.0`)

- `uniform sampler2D uWorldTex` — bound on texture unit `0` when `CMD_WORLD_BIND_TEX` selects a loaded user texture (`texId = 1..31`).
- `uniform float uHasWorldTex` — `1.0` when `uWorldTex` binds a user texture, `0.0` for untextured draws.

## Vertex-Alpha VFX & Atmospheric Skybox (`v0.3.0`)

- `world3d` supports per-vertex alpha via `gota.render.FLAG_VERTEX_ALPHA` (`16`). When active, `WORLD3D_VS` reads alpha from the 10th vertex float (`aMat`) multiplied by `uTint.a` while sourcing `vMat` from `uEmissiveMat.w` (defaulting to `SHADING_UNLIT`).
- `gota.render.FLAG_NO_DEPTH_WRITE` (`32`) disables depth writes independently of blending.
- `CmdWriter.emit_skybox(...)` (`CMD_SKYBOX`) renders a fullscreen atmospheric sky gradient, sunlit horizon mist, and sun disc glow at `z = 1.0` with `LEQUAL` depth testing and `depthMask(false)`. Games that omit `CMD_SKYBOX` preserve their `CMD_CLEAR` color.

## Multi-Texture Registry, Textured 2D Sprites & Textured 3D VFX (`v0.4.0`)

### Texture Registry (`bootGame({ textures })`)

- `texId = 0` stays reserved for untextured solid quads and the dedicated R8 SDF font atlas (`fontUrl`).
- User textures occupy `texId = 1..31` (`MAX_TEXTURES = 32`) via `textures`: either an array of `{ id, url, filter?, wrap?, srgb? }` or an object map `{ [id]: url | { url, filter?, wrap?, srgb? } }`.
- `web/shell.js` fetches and decodes `fontUrl`, `textures`, and `manifestUrl` assets in parallel during boot and on `webglcontextrestored`, using straight alpha (`premultiplyAlpha: 'none'`, `UNPACK_PREMULTIPLY_ALPHA_WEBGL = false`).
- **Color space & sampling defaults:**
  - `srgb: false` (default) uploads as linear `gl.RGBA8` so 2D UI sprites and 3D VFX decals match authored straight-alpha pixels without unexpected sRGB gamma shifts. Set `srgb: true` to upload as `gl.SRGB8_ALPHA8` when hardware sRGB-to-linear decoding fits linear HDR world shading.
  - `filter: "linear"` (default) generates full WebGL2 mipmaps (`LINEAR_MIPMAP_LINEAR` / `LINEAR`); `filter: "nearest"` disables mipmaps (`NEAREST` / `NEAREST`).
  - `wrap: "clamp"` (default) sets `CLAMP_TO_EDGE`; `wrap: "repeat"` sets `REPEAT` for tileable brush strokes and paper grain.

### 2D UI Sprites, Rotation, 9-Slice & Multiply Blend (`CMD_UI_SPRITES`)

- `CMD_UI_SPRITES` (`16`) executes inline with `CMD_UI_QUADS` (`8`) in exact command-stream order. Each sprite instance occupies 16 floats (`UI_SPRITE_STRIDE`): `(cx, cy, w, h, u0, v0, u1, v1, r, g, b, a, angle_rad, 0, 0, 0)`.
- `u0 < 0.0` draws rotated solid quads (`push_ui_quad_rot`); `texId = 0` draws rotated SDF font glyphs (`gota.font.emit_text_rot` / `emit_text_bytes_rot`); `texId = 1..31` draws textured RGBA sprites (`push_ui_sprite`, `push_ui_sprite_rot`, `push_ui_nine_slice`).
- `UI_FLAG_MULTIPLY` (`1`) enables straight-alpha multiply blending (`DST_COLOR, ZERO` with `mix(vec3(1.0), rgb, a)`) for ink-on-paper overlays with fringe-free transparent edges.

### Textured 3D World Meshes (`CMD_UPLOAD_MESH` stride 12 & `CMD_WORLD_BIND_TEX`)

- `MeshBuilder.vert_uv` / `quad_uv` / `finish_uv` upload 12-float vertices (`VERT_UV_STRIDE = 12`: `pos3, normal3, color3, mat1, uv2`) through a 6-arg `CMD_UPLOAD_MESH`. Legacy 5-arg 10-float uploads keep `aUv = (0, 0)`.
- `CmdWriter.emit_world_bind_tex(mut cmd, tex_id)` (`CMD_WORLD_BIND_TEX = 17`) binds a user texture (`1..31`) or unbinds (`0`) for subsequent `CMD_DRAW_MESH` commands. When `uHasWorldTex > 0.5`, `world3d` multiplies `albedo *= tex.rgb; alpha *= tex.a;` and discards pixels with `alpha < 0.01`, honoring `FLAG_ALPHA_BLEND`, `FLAG_VERTEX_ALPHA`, and `FLAG_NO_DEPTH_WRITE`.

## Dynamic Point Lights & Stylized Cel-Outline Post (`v0.5.0`)

### Dynamic Point Lights (`CMD_POINT_LIGHTS = 18`)

- `CmdWriter.emit_point_lights(mut cmd, mut data, lights, count)` encodes up to `MAX_POINT_LIGHTS = 16` `@repr(C)` `PointLight` entries (`POINT_LIGHT_STRIDE = 8`: `pos.xyz, radius, r, g, b, intensity`) and uploads `uDynLightCount`, `uDynLightPosRad[16]`, and `uDynLightColInt[16]`.
- `web/gpu.js` resets `uDynLightCount = 0` at the start of every frame so transient flashes (rockets, muzzle flashes, explosions) never linger when omitted, while leaving scene lights from `CMD_LIGHTS` intact.
- Both `world3d` and `glb*` fragment shaders evaluate `evalDynamicLights(worldPos, normal, viewDir, albedo, roughness, metallic)` using smooth windowed inverse-square attenuation `(1 - (d / r)^2)^2 / (1 + 0.55 * d^2)` with GGX diffuse + specular shading. Custom `worldCustomFs`, `glbCustomFs`, and `postPbrHook` shaders can call `evalDynamicLights(...)` directly.

### Stylized Ink-Outline Post-Process (`CMD_OUTLINE_CONFIG = 19`)

- `sceneFbo` attaches a `DEPTH_COMPONENT24` depth texture (`sceneDepthTex`) sampled in the post-composite pass (`uDepthTex`) with zero extra geometry passes.
- `CmdWriter.emit_outline_config(mut cmd, mut data, strength, depth_thresh, r, g, b)` enables screen-space depth-discontinuity ink outlines blended into the tonemapped frame before vignette (`strength = 0.0` default off per frame, skipping depth sampling when disabled).
