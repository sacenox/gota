# Gota Custom Shader & Rendering Contract

`web/gpu.js` accepts optional GLSL ES 3.00 hook snippets through `bootGame({ shaders })`. Games inject custom material and full-screen post-processing logic without editing or forking `web/gpu.js`.

## Hook Points

Pass any subset of these keys inside `shaders`:

| Key | Target Program | Runs When |
| :--- | :--- | :--- |
| `worldCustomFs` | `world3d` (procedural meshes) | `shadingId >= 16` (`gota.render.SHADING_CUSTOM_0..N`) |
| `glbPreSampleFs` | `glb3d`, `glbInst3d`, `glbSkin3d` | Start of `main()`, before texture sampling |
| `glbCustomFs` | `glb3d`, `glbInst3d`, `glbSkin3d` | After texture/normal sampling when `shadingId >= 16` |
| `postPbrHook` | `glb3d`, `glbInst3d`, `glbSkin3d` | End of built-in `SHADING_PBR` before atmospheric fog and `fragColor` output |
| `postProcessFs` | `postComposite` (3D full-screen composite) | Final 3D composite pass over the full frame (skybox + world + GLB + bloom + outlines + vignette + `CMD_POST_GRADE`) |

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

Return `true` to write `result` to `fragColor` and skip default shading. Return `false` to fall through. Call `applyFog(rgb, worldPos)` inside your hook if you want atmospheric distance fog on custom world materials.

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

Return the adjusted linear HDR RGB color. Built-in `SHADING_PBR` applies `max(lit, vec3(0.0))`, atmospheric distance fog (`applyFog`), and attaches `alpha` afterward.

### `postProcessFs` (`v0.7.0`)

```glsl
vec3 evalPostProcess(
  vec3 color,
  vec2 uv,
  float time,
  vec2 resolution
)
```

Runs at the end of `postComposite` after FXAA, chromatic aberration, ACES tonemapping, sRGB gamma, depth outlines, vignette, and built-in `CMD_POST_GRADE`. `color` holds display-referred sRGB `[0..1]`; return the graded RGB value (clamped to `[0..1]` on output).

Inside `postProcessFs`, these uniforms and varyings stay in scope:

- `vec2 vUv`: screen UV `[0..1]`
- `float uTime`: elapsed seconds from `CMD_CAMERA`
- `vec2 uResolution`: framebuffer pixel dimensions `(width, height)`
- `vec2 uInvRes`: `1.0 / uResolution`
- `float uExposure`: effective exposure (`camExposure * postExposure`)
- `float uVignette`: vignette strength from `CMD_POST_PROCESS`
- `vec4 uPostGrade`: `rgb` color-grade tint, `w` contrast from `CMD_POST_GRADE`
- `vec4 uPostAnalog`: `x` grain strength, `y` chromatic split px, `z` saturation, `w` frame seed
- `sampler2D uSceneTex`, `uBloomTex`, `uDepthTex`: raw HDR scene, half-res bloom, and `DEPTH_COMPONENT24` depth textures

If `postProcessFs` omits an explicit `evalPostProcess` function declaration, `web/gpu.js` wraps the snippet body inside `vec3 evalPostProcess(vec3 color, vec2 uv, float time, vec2 resolution) { ... return color; }`.

## Stable Built-In Helpers

Both `world3d` and `glb*` fragment shaders expose these functions for reuse inside hooks:

- `vec3 fresnelSchlick(float cosTheta, vec3 f0)`
- `vec3 shadeGgx(vec3 l, vec3 radiance, vec3 n, vec3 v, vec3 diffBase, vec3 f0, float a2, float k, float gvDenom)`
- `float sampleShadowPcf(vec4 shadowPos, vec3 N, vec3 L)`
- `vec3 evalDynamicLights(vec3 worldPos, vec3 normal, vec3 viewDir, vec3 albedo, float roughness, float metallic)`
- `vec3 applyFog(vec3 color, vec3 worldPos)`

`glb*` fragment shaders also expose:

- `vec3 fresnelRough(float cosTheta, vec3 f0, float rough)`
- `vec2 envBrdfApprox(float roughness, float ndv)`
- `vec3 perturbNormal(vec3 N, vec4 tangent, vec3 wp, vec2 uv, float scale)`
- `vec3 envRadiance(vec3 d, float rough, vec3 keyDir, vec3 keyTint)`

## Stable Uniforms and Varyings

### Shared 3D Uniforms (`world3d` and `glb*`)

- `uniform vec4 uCamPosTime`: `xyz` camera world position, `w` elapsed seconds.
- `uniform vec4 uKeyDirAmbient`: `xyz` directional key light direction, `w` ambient strength.
- `uniform vec3 uKeyColor`: directional key light linear radiance (`CMD_ENVIRONMENT` scales `key_rgb * 1.40`; default `(1.38, 1.42, 1.50)`).
- `uniform vec3 uSkyAmbientColor`: upper hemisphere ambient linear RGB (`CMD_ENVIRONMENT` scales `sky_ambient_rgb * 0.22`).
- `uniform vec3 uGroundAmbientColor`: lower hemisphere ambient linear RGB (`CMD_ENVIRONMENT` scales `ground_ambient_rgb * 0.22`).
- `uniform vec4 uFogColorDensity`: `rgb` linear fog color, `w` exponential fog density (`emit_camera` `fog_density`).
- `uniform vec4 uShadowParams`: `x` depth bias, `y` shadow strength (`<= 0.001` disables shadow sampling).
- `uniform int uLightCount`: active scene point light count (`0..16`, `CMD_LIGHTS`).
- `uniform vec4 uLightPosRad[16]`: `xyz` world position, `w` attenuation radius.
- `uniform vec4 uLightColInt[16]`: `rgb` linear color, `w` intensity.
- `uniform int uDynLightCount`: active transient dynamic point light count (`0..16`, `CMD_POINT_LIGHTS`).
- `uniform vec4 uDynLightPosRad[16]`: `xyz` dynamic light world position, `w` attenuation radius.
- `uniform vec4 uDynLightColInt[16]`: `rgb` dynamic light linear color, `w` intensity.
- `uniform sampler2D uShadowMap`: 2048px directional depth map.

### GLB-Only Uniforms

- `uniform vec4 uBaseColor`: linear material base color factor.
- `uniform vec3 uEmissiveFactor`: linear emissive factor (scaled by `KHR_materials_emissive_strength`).
- `uniform vec4 uMatPbr`: `x` metallic, `y` roughness, `z` `transmissionFactor` from `KHR_materials_transmission` (`0.0` for non-transmissive `OPAQUE`/`MASK`/`BLEND` PBR), `w` alpha cutoff for `MASK` mode.
- `uniform vec2 uNormalInfo`: `x` `1.0` when a normal map binds, `y` normal scale.
- `uniform float uOcclusionStrength`: strength multiplier for `uOcclusionMap` (`1.0` default).
- `uniform vec3 uEnvZenith`, `uEnvHorizon`, `uEnvNadir`: linear environment colors driving the procedural 5-mip prefiltered IBL cubemap.
- `uniform float uEnvSpecStrength`: environment specular reflection multiplier (`1.0` default, set by `CMD_ENVIRONMENT`).
- `uniform sampler2D uBaseMap`, `uMrMap`, `uEmissiveMap`, `uNormalMap`, `uOcclusionMap` (defaults to `uMrMap` ORM red channel when `occlusionTexture` does not appear separately).
- `uniform samplerCube uEnvMap`: lazily updated 5-mip GGX-prefiltered procedural environment cubemap on texture unit `5`.

### Varyings

- Shared: `vWorldPos`, `vLocalPos`, `vNormal`, `vUv`, `vColor`, `vEmissive`, `vMat`, `vShadowPos`.
- GLB-Only: `vTangent` (world-space `TANGENT` `xyz` + handedness `w`, or `0` when omitted), `vIsSkinned`.

## `v0.10.0` PBR IBL, SSAO, `TANGENT`, Bloom Pyramid & Tonemapping

- Prefiltered IBL + specular AO: `CMD_SKYBOX` and `CMD_ENVIRONMENT` lazily bake a 128px 5-mip GGX-prefiltered procedural cubemap (`uEnvMap`) with sky panels, horizon silhouette variation, sun lobe, and ground bounce. GLB PBR evaluates Karis/Lazarov split-sum BRDF (`envBrdfApprox`) attenuated by Lagarde/de Rousiers `specAO = clamp(pow(max(ndv + ao, 1e-4), exp2(-16.0 * roughness - 1.0)) - 1.0 + ao, 0.0, 1.0)`.
- Opt-in SSAO (`CMD_SSAO = 27`): `emit_ssao(strength, radius, bias)` or `emit_ssao_default()` runs a half-res 12-tap world-space horizon occlusion pass plus separable 7-tap depth-aware bilateral blur, protecting HDR emissives (`hdrPeak > 0.85`) and skipping viewmodel pixels drawn after `emit_clear_depth`.
- Exported `TANGENT` attributes and anisotropy: `web/glb.js` and `pkg/native_host` bind glTF `TANGENT` (`VEC4`) at attribute location `9`, transform it through world, instanced, and skinning matrices, and fall back seamlessly to `dFdx`/`dFdy` cotangent frames when omitted. Both WebGL2 and native GLES/WGL apply up to 8x anisotropic filtering to mipmapped GLB textures.
- 5-mip bloom pyramid and tonemappers (`CMD_TONEMAP = 28`): `postComposite` runs a 5-mip Jimenez progressive downsample (13-tap Karis prefilter on mip 0) and 9-tap additive tent upsample chain, then applies `TONEMAP_ACES` (`0`, default), `TONEMAP_AGX` (`1`, Blender AgX inset + 6th-order sigmoid + outset), or `TONEMAP_PBR_NEUTRAL` (`2`, Khronos PBR Neutral).

### World3D Texture Uniforms

- `uniform sampler2D uWorldTex`: bound on texture unit `0` when `CMD_WORLD_BIND_TEX` selects a loaded user texture (`texId = 1..31`).
- `uniform float uHasWorldTex`: `1.0` when `uWorldTex` binds a user texture, `0.0` for untextured draws.
- `uniform float uWorldTexPremul`: `1.0` when the bound texture uses premultiplied alpha storage (unpremultiplied before linear albedo tinting).

## 3D Environment, Atmospheric Fog, Exposure & Grading (`v0.7.0`)

### Atmospheric Distance Fog & Camera Exposure (`CMD_CAMERA`)

- `CmdWriter.emit_camera(..., fog_density, exposure)` drives both `uFogColorDensity.w` and camera exposure:
  - When `fog_density <= 0.0`, `applyFog` leaves linear color untouched (identical to `v0.6.1`).
  - When `fog_density > 0.0`, `world3d` and `glb*` apply smooth exponential distance fog `1.0 - exp(-fog_density * dist)` across `5m..80m` (values around `0.015..0.15` produce clear atmospheric depth).
  - Effective post-tonemap exposure equals `camExposure * postExposure`. When `emit_camera` passes `exposure <= 0.0`, `camExposure` defaults to `1.0`; when `emit_post_process` passes `exposure <= 0.001`, `postExposure` defaults to `1.0`.

### Environment Lighting Precedence (`CMD_ENVIRONMENT` & `CMD_SKYBOX`)

Every frame resets lighting uniforms to the `v0.6.1` neutral defaults. Commands override them with order-independent precedence:

1. **`CMD_SKYBOX` alone:** Converts sRGB `zenith_rgb`, `horizon_rgb`, and `nadir_rgb` to linear (`pow(c, 2.2)`), drives GLB `envRadiance` sky reflections (`uEnvZenith`, `uEnvHorizon`, `uEnvNadir`), and sets the default fog RGB to linear `horizon_rgb` so distant fog blends seamlessly into the horizon.
2. **`CMD_ENVIRONMENT` (`25`):** `CmdWriter.emit_environment(mut cmd, mut data, key_rgb, sky_ambient_rgb, ground_ambient_rgb, fog_rgb, env_spec_strength)` explicitly sets directional `uKeyColor`, hemisphere `uSkyAmbientColor` / `uGroundAmbientColor` (and bounce/rim tint), sRGB-to-linear `uFogColorDensity.rgb`, and `uEnvSpecStrength`. When `CMD_SKYBOX` does not run in the same frame, `CMD_ENVIRONMENT` also derives `uEnvZenith`/`uEnvHorizon`/`uEnvNadir` from `sky_ambient_rgb` and `ground_ambient_rgb`.
3. **Both `CMD_SKYBOX` and `CMD_ENVIRONMENT`:** `CMD_SKYBOX` supplies the directional sky reflection dome (`zenith`/`horizon`/`nadir`), while `CMD_ENVIRONMENT` controls key light RGB, hemisphere ambient RGB, fog RGB, and reflection intensity (`env_spec_strength`).

### Built-In 3D Post-Process Grading (`CMD_POST_GRADE = 26`)

- `CmdWriter.emit_post_grade(mut cmd, mut data, grain_strength, chromatic_strength, saturation, contrast, tint_r, tint_g, tint_b)` applies film grain, radial chromatic aberration (pixel offset), saturation, contrast, and RGB color-grade tint across the final 3D composite pass without custom GLSL.
- Defaults to identity (`0, 0, 1, 1, 1, 1, 1`) at the start of every frame, skipping grain, chromatic, saturation, and contrast work when omitted.

## GLB Alpha Modes & Shadows (`v0.7.0`)

- **`alphaMode: "OPAQUE"`:** Standard PBR, writes depth, casts fast unmasked directional shadows (`shadowStatic`/`shadowInst`/`shadowSkin`).
- **`alphaMode: "MASK"`:** Discards fragments with `texAlpha * baseAlpha < alphaCutoff` in both the main PBR pass and the directional shadow pass (`shadowMaskStatic`/`shadowMaskInst`/`shadowMaskSkin`), producing crisp perforated cutout shadows for grates, fences, and foliage. Respects `doubleSided` in shadows.
- **`alphaMode: "BLEND"` (standard glTF 2.0 PBR):** Renders with alpha blending (`SRC_ALPHA, ONE_MINUS_SRC_ALPHA`, `depthMask(false)`) through the full Cook-Torrance GGX PBR pipeline, honoring `metallicFactor`, `roughnessFactor`, and `baseColorFactor.a` with zero forced Fresnel glass rim.
- **`KHR_materials_transmission` (`transmissionFactor > 0.0`):** Enables transmissive glass Fresnel specular highlights scaled by `transmissionFactor` (`uMatPbr.z`).

## Multi-Texture Registry, Premultiplied Alpha & 2D/3D Blending

### Texture Registry (`bootGame({ textures })`)

- `texId = 0` stays reserved for untextured solid quads and the dedicated R8 SDF font atlas (`fontUrl`).
- User textures occupy `texId = 1..31` (`MAX_TEXTURES = 32`) via `textures`: either an array of `{ id, url, filter?, wrap?, srgb?, premultiplyAlpha?, normal?, fixAlphaEdges? }` or an object map `{ [id]: url | { url, ... } }`.
- `web/shell.js` fetches and decodes `fontUrl`, `textures`, and `manifestUrl` assets in parallel during boot and on `webglcontextrestored`.
- **Alpha decoding & premultiplied compositing (`v0.6.1+` default):**
  - By default, RGBA user textures decode with premultiplied alpha (`createImageBitmap({ premultiplyAlpha: 'premultiply' })`) and composite with `ONE, ONE_MINUS_SRC_ALPHA` in `SPRITE2D_FS` and `UI2D_FS`, preventing dark or colored bilinear/mipmap halos along cutout edges. In `world3d`, `uWorldTexPremul` unpremultiplies before multiplying linear albedo.
  - Set `premultiplyAlpha: false` to keep straight-alpha texture storage (`createImageBitmap({ premultiplyAlpha: 'none' })`). When straight alpha runs, `web/gpu.js` applies transparent-pixel neighbor bleed (`fixAlphaEdgesPixels`) by default unless `fixAlphaEdges: false` disables it.
  - Set `normal: true` for tangent-space 2D normal atlases: forces straight-alpha decode (`premultiplyAlpha: 'none'`) and marks the slot non-premultiplied so normal XYZ channels stay intact.
- **Color space & sampling defaults:**
  - `srgb: false` (default) uploads as linear `gl.RGBA8`. Set `srgb: true` to upload as `gl.SRGB8_ALPHA8` for hardware sRGB-to-linear decoding in linear HDR world shading.
  - `filter: "linear"` (default) generates full WebGL2 mipmaps (`LINEAR_MIPMAP_LINEAR` / `LINEAR`); `filter: "nearest"` disables mipmaps (`NEAREST` / `NEAREST`).
  - `wrap: "clamp"` (default) sets `CLAMP_TO_EDGE`; `wrap: "repeat"` sets `REPEAT` for tileable textures.

### 2D UI Sprites, Rotation, 9-Slice & Multiply Blend (`CMD_UI_SPRITES`)

- `CMD_UI_SPRITES` (`16`) executes inline with `CMD_UI_QUADS` (`8`) in command-stream order. Each instance occupies 16 floats (`UI_SPRITE_STRIDE`).
- `u0 < 0.0` draws rotated solid quads (`push_ui_quad_rot`); `texId = 0` draws rotated SDF font glyphs (`gota.font.emit_text_rot`); `texId = 1..31` draws textured RGBA sprites (`push_ui_sprite`, `push_ui_sprite_rot`, `push_ui_nine_slice`).
- `UI_FLAG_MULTIPLY` (`1`) enables multiply blending (`DST_COLOR, ZERO` with `vec3(1.0 - a) + premulRgb`) for fringe-free ink-on-paper overlays.

### Textured 3D World Meshes (`CMD_UPLOAD_MESH` stride 12 & `CMD_WORLD_BIND_TEX`)

- `MeshBuilder.vert_uv` / `quad_uv` / `finish_uv` upload 12-float vertices (`VERT_UV_STRIDE = 12`: `pos3, normal3, color3, mat1, uv2`) through a 6-arg `CMD_UPLOAD_MESH`. Legacy 5-arg 10-float uploads keep `aUv = (0, 0)`.
- `CmdWriter.emit_world_bind_tex(mut cmd, tex_id)` (`CMD_WORLD_BIND_TEX = 17`) binds a user texture (`1..31`) or unbinds (`0`) for subsequent `CMD_DRAW_MESH` commands.

### Dynamic Point Lights & Stylized Cel-Outline Post

- `CmdWriter.emit_point_lights(mut cmd, mut data, lights, count)` (`CMD_POINT_LIGHTS = 18`) uploads up to `16` transient `@repr(C)` `PointLight` entries (reset to `0` at the start of every frame) evaluated by `evalDynamicLights` in `world3d` and `glb*`.
- `CmdWriter.emit_outline_config(mut cmd, mut data, strength, depth_thresh, r, g, b)` (`CMD_OUTLINE_CONFIG = 19`) draws screen-space depth-discontinuity ink outlines from `sceneDepthTex` (`strength = 0.0` default off per frame).

## Native Host `ShaderHooks` Parity (`pkg/native_host`, `v0.8.1`)

`gota.native_host` mirrors `bootGame({ shaders })` 1:1 through `ShaderHooks`, `Renderer3D.create_with_shaders(gl, width, height, hooks)`, and `Renderer2D.create_with_shaders(gl, width, height, hooks)`. Pass the exact same GLSL ES 3.00 hook snippets on Web and native Linux:

| `ShaderHooks` Field | Web Key (`web/gpu.js`) | Target Programs |
| :--- | :--- | :--- |
| `world_custom_fs` | `worldCustomFs` | `world3d` (`Renderer3D`) |
| `glb_pre_sample_fs` | `glbPreSampleFs` | `glb3d`, `glbInst3d`, `glbSkin3d` (`Renderer3D`) |
| `glb_custom_fs` | `glbCustomFs` | `glb3d`, `glbInst3d`, `glbSkin3d` (`Renderer3D`) |
| `post_pbr_hook` | `postPbrHook` | `glb3d`, `glbInst3d`, `glbSkin3d` (`Renderer3D`) |
| `post_process_fs` | `postProcessFs` | `postComposite` (`Renderer3D` and `Renderer2D`) |
| `sprite2d_custom_fs` | native extension | `sprite2d` (`Renderer2D`, `evalCustomSprite2D(vec4 color, vec2 uv, vec3 worldPos, int flags, float flash)`) |

`Renderer3D` binds `vIsSkinned` across static, instanced, and skinned GLB vertex shaders and supplies `uResolution`, `uTime`, `uExposure`, and `uVignette` inside `postComposite`, matching `web/gpu.js`. `examples/sandbox/native/` runs `examples/sandbox/game` with the exact same `world_custom_fs` droplet shader hook used in `examples/sandbox/web/main.js`.
