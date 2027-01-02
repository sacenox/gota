# Gota Custom Shader & Rendering Contract

`web/gpu.js` and `pkg/native_host` accept optional GLSL ES 3.00 hook snippets through `bootGame({ shaders })`, `bootGame({ shadersDir, shaderFiles })`, `bootGame({ manifestUrl, shadersDir })` (using `shaders` recorded by `glb_tools gen-manifest`), and `ShaderHooks.load_dir(dir)`. Games inject custom material, sprite, and full-screen post-processing logic without editing or forking `web/gpu.js` or `pkg/native_host`.

## Hook Points

Pass any subset of these keys inside `shaders` (inline GLSL or `.glsl` file URLs), list filenames in `shaderFiles`, or let `glb_tools gen-manifest` record present files from `web/shaders/` into `manifest.json` so browsers fetch only active hooks with zero `404` requests:

| Key (`shaders` / `web/gpu.js`) | Canonical Key | Shared File | Target Program | Runs When |
| :--- | :--- | :--- | :--- | :--- |
| `worldCustomFs` | `world_custom` | `world_custom.glsl` | `world3d`, `worldInst3d` (static and instanced procedural meshes) | `shadingId >= 16` (`gota.render.SHADING_CUSTOM_0..N`) |
| `glbPreSampleFs` | `glb_pre_sample` | `glb_pre_sample.glsl` | `glb3d`, `glbInst3d`, `glbSkin3d` | Start of `main()`, before texture sampling |
| `glbCustomFs` | `glb_custom` | `glb_custom.glsl` | `glb3d`, `glbInst3d`, `glbSkin3d` | After texture/normal sampling when `shadingId >= 16` |
| `postPbrHook` | `post_pbr` | `post_pbr.glsl` | `world3d`, `worldInst3d`, `glb3d`, `glbInst3d`, `glbSkin3d` | End of built-in `SHADING_PBR` before atmospheric fog and `fragColor` output |
| `postProcessFs` | `post_process` | `post_process.glsl` | `postComposite` (3D and 2D full-screen composite) | Final composite pass over the full frame (skybox + world + GLB + bloom + outlines + vignette + `CMD_POST_GRADE`) |
| `sprite2dCustomFs` | `sprite2d_custom` | `sprite2d_custom.glsl` | `sprite2d` (2D instanced sprites) | End of 2D sprite lighting/flash pass before `fragColor` output |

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

`evalCustomGlbShading` runs only when `shadingId >= 16` (`gota.render.SHADING_CUSTOM_0..N`). Built-in ids such as `SHADING_PBR` skip this hook.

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

`evalPostPbr` runs on the PBR path of both `world3d` / `worldInst3d` and `glb*` shaders after built-in shading finishes, before `applyFog` and `fragColor`. On `world3d` / `worldInst3d`, `isSkinned` equals `0.0`, `ao` equals `1.0`, and `roughness`, `metallic`, `uMaterialId`, and `uMaterialFlags` default to `0.34`, `0.0`, `0`, and `0` unless set via `CmdWriter.emit_world_material` (`CMD_WORLD_MATERIAL = 40`). This hook does not share the `shadingId >= 16` guard: a custom shader with `shadingId >= 16` that returns `false` from `evalCustomWorldShading` or `evalCustomGlbShading` still reaches `evalPostPbr` on the PBR path.

### `postProcessFs`

```glsl
vec3 evalPostProcess(
  vec3 color,
  vec2 uv,
  float time,
  vec2 resolution
)
```

Runs at the end of `postComposite` after FXAA, chromatic aberration, selectable tonemapping (ACES, Blender AgX, or Khronos PBR Neutral via `CMD_TONEMAP`), sRGB gamma, depth outlines, vignette, and built-in `CMD_POST_GRADE`. `color` holds display-referred sRGB `[0..1]`; return the graded RGB value (clamped to `[0..1]` on output).

Inside `postProcessFs`, the 3D composite shader defines `#define GOTA_POST_3D 1` and the 2D composite shader defines `#define GOTA_POST_2D 1`. Gate 3D-only sampler or matrix accesses with `#ifdef GOTA_POST_3D` when sharing one `post_process.glsl` across 2D and 3D targets (on WebGL2, `web/gpu.js` links `post2d` lazily on the first 2D composite pass, so 3D-only games referencing `uDepthTex` without `#ifdef GOTA_POST_3D` still boot cleanly).

These uniforms and varyings stay in scope on both 3D `postComposite` and 2D `post2d`:

- `vec2 vUv`: screen UV `[0..1]`
- `sampler2D uSceneTex`: raw scene color
- `sampler2D uBloomTex`: 5-mip progressive bloom texture (bound to a black fallback on 2D frames without bloom)
- `vec2 uInvRes`: `1.0 / uResolution`
- `vec2 uResolution`: framebuffer pixel dimensions `(width, height)`
- `float uTime`: elapsed seconds from `CMD_CAMERA` (or frame counter in 2D)
- `float uExposure`: effective exposure (`camExposure * postExposure`)
- `float uVignette`: vignette strength from `CMD_POST_PROCESS` (or `CMD_LIGHT2D_AMBIENT` fallback in 2D)
- `vec4 uPostParams`: `(bloomThreshold, bloomStrength, vignette, exposure)`
- `vec4 uPostGrade`: `rgb` color-grade tint, `w` contrast from `CMD_POST_GRADE`
- `vec4 uPostAnalog`: `x` grain strength, `y` chromatic split px, `z` saturation, `w` frame seed
- `vec4 uCustomParams[4]`: per-frame custom game uniforms from `CMD_CUSTOM_UNIFORMS` (`33`)

3D `postComposite` (`GOTA_POST_3D`) additionally exposes: `sampler2D uDepthTex` (`DEPTH_COMPONENT24`), `sampler2D uSsaoTex`, `mat4 uInvViewProj`, `vec3 uKeyDirView`, `vec3 uCamForward`, and `vec4 uSunScreenPos` (`xy` sun UV `[0..1]`, `z` facing visibility `[0..1]`, `w` sun direction Y). 2D `post2d` (`GOTA_POST_2D`) omits `uDepthTex` and `uSsaoTex` so 2D games never sample an unbound depth attachment.

If `postProcessFs` omits an explicit `evalPostProcess` function declaration, `web/gpu.js` and `pkg/native_host` wrap the snippet body inside `vec3 evalPostProcess(vec3 color, vec2 uv, float time, vec2 resolution) { ... return color; }`.

### `sprite2dCustomFs`

```glsl
vec4 evalCustomSprite2D(
  vec4 color,
  vec2 uv,
  vec3 worldPos,
  int flags,
  float flash
)
```

Runs at the end of `sprite2d` after 2D normal-mapped lighting and hit-flash blending. Return the modified premultiplied `vec4` color. If `sprite2dCustomFs` omits an explicit `evalCustomSprite2D` function declaration, `web/gpu.js` and `pkg/native_host` wrap the snippet body inside `vec4 evalCustomSprite2D(vec4 color, vec2 uv, vec3 worldPos, int flags, float flash) { ... return color; }`.

## Stable Built-In Helpers

Both `world3d` and `glb*` fragment shaders expose these functions for reuse inside hooks:

- `vec3 fresnelSchlick(float cosTheta, vec3 f0)`
- `vec3 shadeGgx(vec3 l, vec3 radiance, vec3 n, vec3 v, vec3 diffBase, vec3 f0, float a2, float k, float gvDenom)`
- `float sampleShadowPcf(vec4 shadowPos, vec3 worldPos, vec3 N, vec3 L)` (evaluates 1 or 2 shadow cascades with slope-scaled bias; GLB passes feed geometric normal `geoN`)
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
- `uniform vec4 uFogHeightParams`: `x` `base_y`, `y` `height_falloff`, `z` `max_opacity`, `w` `aerial_sky_blend` (`CMD_FOG_HEIGHT = 31`).
- `uniform vec3 uFogHorizonColor`: linear skybox horizon RGB blended into distant fog when `aerial_sky_blend > 0.0`.
- `uniform vec4 uShadowParams`: `x` depth bias, `y` shadow strength (`<= 0.001` disables shadow sampling).
- `uniform mat4 uFarLightViewProj`: far cascade light view-projection matrix (`CMD_SHADOW_CASCADE_FAR = 30`).
- `uniform vec4 uShadowCascade`: `x` `split_dist`, `y` `blend_width`, `z` active flag (`1.0` when `CMD_SHADOW_CASCADE_FAR` ran this frame).
- `uniform int uLightCount`: active scene point light count (`0..32`, `CMD_LIGHTS`).
- `uniform vec4 uLightPosRad[32]`: `xyz` world position, `w` attenuation radius.
- `uniform vec4 uLightColInt[32]`: `rgb` linear color, `w` intensity.
- `uniform int uDynLightCount`: active transient dynamic point light count (`0..32`, `CMD_POINT_LIGHTS`).
- `uniform vec4 uDynLightPosRad[32]`: `xyz` dynamic light world position, `w` attenuation radius.
- `uniform vec4 uDynLightColInt[32]`: `rgb` dynamic light linear color, `w` intensity.
- `uniform sampler2D uShadowMap`: near 2048px directional depth map (texture unit `4`).
- `uniform sampler2D uShadowMapFar`: far 2048px directional depth map (texture unit `8`, bound to a white dummy texture when single-cascade).
- `uniform mat4 uInvViewProj`, `uniform vec3 uKeyDirView`, `uniform vec3 uCamForward`, `uniform vec4 uSunScreenPos`, `uniform vec4 uCustomParams[4]`: inverse camera matrix, view-space key light direction, world camera forward vector, projected sun screen coordinates (`xy` UV, `z` facing weight, `w` sun Y), and 4 per-frame custom game `vec4` uniforms (`CMD_CUSTOM_UNIFORMS = 33`).
- `uniform vec3 uEnvZenith`, `uEnvHorizon`, `uEnvNadir`, `uniform float uEnvSpecStrength`, `uniform samplerCube uEnvMap`: linear environment colors, specular multiplier, and lazily updated 5-mip GGX-prefiltered procedural environment cubemap on texture unit `5`.
- `uniform int uMaterialId`, `uniform int uMaterialFlags`: on GLB passes, populated from glTF material index and `extras.gotaMaterialFlags`; on `world3d` / `worldInst3d`, populated from `CMD_WORLD_MATERIAL` (`40`, defaults `0`, `0` each frame).

### GLB-Only Uniforms

- `uniform vec4 uBaseColor`: linear material base color factor.
- `uniform vec3 uEmissiveFactor`: linear emissive factor (scaled by `KHR_materials_emissive_strength`).
- `uniform vec4 uMatPbr`: `x` metallic, `y` roughness, `z` `transmissionFactor` from `KHR_materials_transmission` (`0.0` for non-transmissive `OPAQUE`/`MASK`/`BLEND` PBR), `w` alpha cutoff for `MASK` mode.
- `uniform vec2 uNormalInfo`: `x` `1.0` when a normal map binds, `y` normal scale.
- `uniform float uOcclusionStrength`: strength multiplier for `uOcclusionMap` (`1.0` default).
- `uniform int uMaterialId`: 0-based glTF material index within the bound GLB asset (or `-1` for fallback material), usable inside `post_pbr.glsl` and `glb_custom.glsl`.
- `uniform int uMaterialFlags`: per-material bitmask (`MAT_FLAG_MATTE = 1`, `MAT_FLAG_FOLIAGE = 2`, `MAT_FLAG_TRANSLUCENT = 4`, `MAT_FLAG_DOUBLE_SIDED = 8`) populated from glTF `extras.gotaMaterialFlags` and material mode (`MASK` sets `MAT_FLAG_FOLIAGE`, high-roughness non-metals set `MAT_FLAG_MATTE`, `BLEND` sets `MAT_FLAG_TRANSLUCENT`, `doubleSided` sets `MAT_FLAG_DOUBLE_SIDED`). High-roughness matte and foliage materials automatically attenuate grazing IBL specular (`specAO`) to prevent plastic rim washout.
- `uniform float uAlphaToCoverage`: `1.0` when `MASK` materials render into an MSAA target (`emit_msaa`).
- `uniform sampler2D uBaseMap`, `uMrMap`, `uEmissiveMap`, `uNormalMap`, `uOcclusionMap` (defaults to `uMrMap` ORM red channel when `occlusionTexture` does not appear separately).

### Varyings

- Shared: `vWorldPos`, `vLocalPos`, `vNormal`, `vUv`, `vColor`, `vEmissive`, `vMat`, `vShadowPos`.
- GLB-Only: `vTangent` (world-space `TANGENT` `xyz` + handedness `w`, or `0` when omitted), `vIsSkinned`.

## `v0.10.0` PBR IBL, SSAO, `TANGENT`, Bloom Pyramid & Tonemapping

- Prefiltered IBL + specular AO: `CMD_SKYBOX` and `CMD_ENVIRONMENT` lazily bake a 128px 5-mip GGX-prefiltered procedural cubemap (`uEnvMap`) with sky panels, horizon silhouette variation, sun lobe, and ground bounce. GLB PBR evaluates Karis/Lazarov split-sum BRDF (`envBrdfApprox`) attenuated by Lagarde/de Rousiers `specAO = clamp(pow(max(ndv + ao, 1e-4), exp2(-16.0 * roughness - 1.0)) - 1.0 + ao, 0.0, 1.0)`.
- Opt-in SSAO (`CMD_SSAO = 27`): `emit_ssao(strength, radius, bias)` or `emit_ssao_default()` runs a half-res 12-tap world-space horizon occlusion pass plus separable 7-tap depth-aware bilateral blur, protecting HDR emissives (`hdrPeak > 0.85`) and skipping viewmodel pixels drawn after `emit_clear_depth`.
- Exported `TANGENT` attributes and anisotropy: `web/glb.js` and `pkg/native_host` bind glTF `TANGENT` (`VEC4`) at attribute location `9`, transform it through world, instanced, and skinning matrices, and fall back automatically to `dFdx`/`dFdy` cotangent frames when omitted. Both WebGL2 and native GLES/WGL apply up to 8x anisotropic filtering to mipmapped GLB textures.
- 5-mip bloom pyramid and tonemappers (`CMD_TONEMAP = 28`): `postComposite` runs a 5-mip Jimenez progressive downsample (13-tap Karis prefilter on mip 0) and 9-tap additive tent upsample chain, then applies `TONEMAP_ACES` (`0`, default), `TONEMAP_AGX` (`1`, Blender AgX inset + 6th-order sigmoid + outset), or `TONEMAP_PBR_NEUTRAL` (`2`, Khronos PBR Neutral).

### World3D Texture & Material Uniforms

- `uniform sampler2D uWorldTex`: bound on texture unit `0` when `CMD_WORLD_BIND_TEX` selects a loaded user texture (`texId = 1..31`).
- `uniform float uHasWorldTex`: `1.0` when `uWorldTex` binds a user texture, `0.0` for untextured draws.
- `uniform float uWorldTexPremul`: `1.0` when the bound texture uses premultiplied alpha storage (unpremultiplied before linear albedo tinting).
- `uniform float uWorldRoughness`, `uniform float uWorldMetallic`: procedural world material roughness (`0.34` default) and metallic (`0.0` default), overridden per draw batch via `CmdWriter.emit_world_material` (`CMD_WORLD_MATERIAL = 40`, auto-reset each frame).

## 3D Environment, Atmospheric Fog, Exposure & Grading

### Atmospheric Distance Fog & Camera Exposure (`CMD_CAMERA`)

- `CmdWriter.emit_camera(..., fog_density, exposure)` drives both `uFogColorDensity.w` and camera exposure:
  - When `fog_density <= 0.0`, `applyFog` leaves linear color untouched.
  - When `fog_density > 0.0`, `world3d`, `worldInst3d`, and `glb*` apply smooth exponential distance fog `1.0 - exp(-fog_density * dist)` across `5m..80m` (values around `0.015..0.15` produce clear atmospheric depth).
  - Emitting `CmdWriter.emit_fog_height(mut cmd, mut data, base_y, height_falloff, max_opacity, aerial_sky_blend)` (`CMD_FOG_HEIGHT = 31`, auto-reset each frame) modulates exponential fog by analytic ray height falloff above `base_y`, caps opacity at `max_opacity`, and mixes distant aerial haze toward `uFogHorizonColor`.
  - Effective post-tonemap exposure equals `camExposure * postExposure`. When `emit_camera` passes `exposure <= 0.0`, `camExposure` defaults to `1.0`; when `emit_post_process` passes `exposure <= 0.001`, `postExposure` defaults to `1.0`.

### Environment Lighting Precedence (`CMD_ENVIRONMENT`, `CMD_SKYBOX` & `CMD_SKYBOX_EXT`)

Every frame resets lighting uniforms to neutral defaults. Commands override them with order-independent precedence:

1. `CMD_SKYBOX` alone converts sRGB `zenith_rgb`, `horizon_rgb`, and `nadir_rgb` to linear (`pow(c, 2.2)`), drives GLB `envRadiance` sky reflections (`uEnvZenith`, `uEnvHorizon`, `uEnvNadir`), and sets the default fog RGB to linear `horizon_rgb` so distant fog blends into the horizon. Legacy `CMD_SKYBOX` keeps the original 3-stop gradient, mist band, and procedural env cubemap appearance intact.
2. `CMD_SKYBOX_EXT` (`39`) drives `uSkyExtA` `(horizon_power, cloud_coverage, cloud_density, cloud_speed)` and `uSkyExtB` `(cloud_scale, haze_strength, sun_glow, sky_tex_id)`: the same procedural sky model renders the visible skybox and the 5-mip GGX prefiltered IBL env cubemap (`ENV_FACE_FS` ext branch), adding layered FBM clouds lit by `uKeyDir`, horizon haze, optional equirectangular `uSkyTex` (unit `9`, UV `(atan(d.z, d.x)/(2π)+0.5, 0.5 - asin(clamp(d.y,-1,1))/π)`, mapping top-of-image `v = 0` to zenith `+Y` and sampled via `textureLod(..., 0.0)` to avoid a `±π` derivative seam), and a configurable horizon exponent. The env cubemap re-bakes automatically whenever sky parameters or the bound sky texture version change.
3. `CMD_ENVIRONMENT` (`25`) via `CmdWriter.emit_environment(mut cmd, mut data, key_rgb, sky_ambient_rgb, ground_ambient_rgb, fog_rgb, env_spec_strength)` sets directional `uKeyColor`, hemisphere `uSkyAmbientColor` / `uGroundAmbientColor` (and bounce/rim tint), sRGB-to-linear `uFogColorDensity.rgb`, and `uEnvSpecStrength`. When `CMD_SKYBOX` does not run in the same frame, `CMD_ENVIRONMENT` also derives `uEnvZenith`/`uEnvHorizon`/`uEnvNadir` from `sky_ambient_rgb` and `ground_ambient_rgb`.
4. Both `CMD_SKYBOX` and `CMD_ENVIRONMENT`: `CMD_SKYBOX` supplies the directional sky reflection dome (`zenith`/`horizon`/`nadir`), while `CMD_ENVIRONMENT` controls key light RGB, hemisphere ambient RGB, fog RGB, and reflection intensity (`env_spec_strength`).

### Built-In Post-Process Grading (`CMD_POST_GRADE = 26`)

- `CmdWriter.emit_post_grade(mut cmd, mut data, grain_strength, chromatic_strength, saturation, contrast, tint_r, tint_g, tint_b)` applies film grain, radial chromatic aberration (pixel offset), saturation, contrast, and RGB color-grade tint in `postComposite` without custom GLSL.
- On 3D frames, `postComposite` runs automatically before UI or on `emit_post_process`. On 2D frames, `CMD_POST_GRADE` applies when `emit_post_process` runs; when a 2D frame omits `emit_post_process`, `POST_2D_FS` uses `CMD_LIGHT2D_AMBIENT` vignette, grain, and chromatic split instead.
- Defaults to identity (`0, 0, 1, 1, 1, 1, 1`) at the start of every frame, skipping grain, chromatic, saturation, and contrast work when omitted.

## GLB Alpha Modes & Shadows

| Mode / Extension | Rendering & Shadow Behavior |
| :--- | :--- |
| `alphaMode: "OPAQUE"` | Standard PBR, writes depth, casts fast unmasked directional shadows (`shadowStatic`/`shadowInst`/`shadowSkin`) |
| `alphaMode: "MASK"` | Screen-space derivative sharpening (`(alpha - cutoff) / max(fwidth(alpha), 1e-4) + 0.5`) replaces raw binary cutoff in the main PBR pass and enables `SAMPLE_ALPHA_TO_COVERAGE` on MSAA scene targets (`emit_msaa`). Shadow passes retain cutout discard (`shadowMask*`). GLB MASK base-color images generate coverage-preserving alpha mip chains (`web/glb.js`, `pkg/native_host/assets.blood`) rescaling each mip around `alphaCutoff` so distant foliage avoids pinprick collapse and shimmer. |
| `alphaMode: "BLEND"` | Standard glTF 2.0 alpha blending (`SRC_ALPHA, ONE_MINUS_SRC_ALPHA`, `depthMask(false)`) through Cook-Torrance GGX PBR honoring `metallicFactor`, `roughnessFactor`, and `baseColorFactor.a` with zero forced Fresnel rim |
| `KHR_materials_transmission` | Enables transmissive glass Fresnel specular highlights scaled by `transmissionFactor` (`uMatPbr.z > 0.0`) |

## Multi-Texture Registry, Premultiplied Alpha & 2D/3D Blending

### Texture Registry (`bootGame({ textures })`)

- `texId = 0` stays reserved for untextured solid quads and the dedicated R8 SDF font atlas (`fontUrl`).
- User textures occupy `texId = 1..31` (`MAX_TEXTURES = 32`) via `textures`: either an array of `{ id, url, filter?, wrap?, srgb?, premultiplyAlpha?, normal?, fixAlphaEdges? }` or an object map `{ [id]: url | { url, ... } }`.
- `web/shell.js` fetches and decodes `fontUrl`, `textures`, and `manifestUrl` assets in parallel during boot and on `webglcontextrestored`.
- Alpha decoding & premultiplied compositing:
  - By default, RGBA user textures decode with premultiplied alpha (`createImageBitmap({ premultiplyAlpha: 'premultiply' })`) and composite with `ONE, ONE_MINUS_SRC_ALPHA` in `SPRITE2D_FS` and `UI2D_FS`, preventing dark or colored bilinear/mipmap halos along cutout edges. In `world3d`, `uWorldTexPremul` unpremultiplies before multiplying linear albedo.
  - Set `premultiplyAlpha: false` to keep straight-alpha texture storage (`createImageBitmap({ premultiplyAlpha: 'none' })`). When straight alpha runs, `web/gpu.js` applies transparent-pixel neighbor bleed (`fixAlphaEdgesPixels`) by default unless `fixAlphaEdges: false` disables it.
  - Set `normal: true` for tangent-space 2D normal atlases: forces straight-alpha decode (`premultiplyAlpha: 'none'`) and marks the slot non-premultiplied so normal XYZ channels stay intact.
- Color space & sampling defaults:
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

- `CmdWriter.emit_point_lights(mut cmd, mut data, lights, count)` (`CMD_POINT_LIGHTS = 18`) uploads up to `32` transient `@repr(C)` `PointLight` entries (reset to `0` at the start of every frame) evaluated by `evalDynamicLights` in `world3d`, `worldInst3d`, and `glb*`. Use `gota.render.select_nearest_point_lights` to select the closest `32` lights from a larger scene pool with optional smooth distance fade.
- `CmdWriter.emit_outline_config(mut cmd, mut data, strength, depth_thresh, r, g, b)` (`CMD_OUTLINE_CONFIG = 19`) draws screen-space depth-discontinuity ink outlines from `sceneDepthTex` (`strength = 0.0` default off per frame).

## Native Host `ShaderHooks` Parity (`pkg/native_host`)

`gota.native_host` mirrors `bootGame({ shaders })` 1:1 through `ShaderHooks`, `Renderer3D.create_with_shaders(gl, width, height, hooks)`, and `Renderer2D.create_with_shaders(gl, width, height, hooks)`. Pass the exact same GLSL ES 3.00 hook snippets on Web, native Linux, and Windows 11 (`gota.gl` translates `#version 300 es` to `#version 330 core` automatically on Windows WGL):

| `ShaderHooks` Field | Web Key (`web/gpu.js`) | Shared File (`shaders/`) | Target Programs |
| :--- | :--- | :--- | :--- |
| `world_custom_fs` | `worldCustomFs` | `world_custom.glsl` | `world3d`, `worldInst3d` (`Renderer3D`) |
| `glb_pre_sample_fs` | `glbPreSampleFs` | `glb_pre_sample.glsl` | `glb3d`, `glbInst3d`, `glbSkin3d` (`Renderer3D`) |
| `glb_custom_fs` | `glbCustomFs` | `glb_custom.glsl` | `glb3d`, `glbInst3d`, `glbSkin3d` (`Renderer3D`) |
| `post_pbr_hook` | `postPbrHook` | `post_pbr.glsl` | `world3d`, `worldInst3d`, `glb3d`, `glbInst3d`, `glbSkin3d` (`Renderer3D`) |
| `post_process_fs` | `postProcessFs` | `post_process.glsl` | `postComposite` (`Renderer3D` and `Renderer2D`) |
| `sprite2d_custom_fs` | `sprite2dCustomFs` | `sprite2d_custom.glsl` | `sprite2d` (`Renderer2D` and `web/gpu.js`) |

`Renderer3D` binds `vIsSkinned` across static, instanced, and skinned GLB vertex shaders and supplies `uResolution`, `uTime`, `uExposure`, and `uVignette` inside `postComposite`, matching `web/gpu.js`. `examples/sandbox/` shares one `examples/sandbox/web/shaders/world_custom.glsl` file across both `examples/sandbox/web/main.js` (`shaders: { world_custom: 'shaders/world_custom.glsl' }`) and `examples/sandbox/native/main.blood` (`ShaderHooks.load_dir`).


## Capture Color Transfer & Canonical Readback

Both backends write display-referred sRGB RGBA8 bytes in `postComposite` (`tonemap -> pow(1/2.2) -> grade -> clamp`). Native `dump_framebuffer_png` reads the bound FBO with `glReadPixels(GL_RGBA, GL_UNSIGNED_BYTE)`, flips rows, and writes those raw bytes into PNG without an extra transfer curve. Web capture parity uses the canonical readback path instead of Chromium compositor screenshots: `web/shell.js` requests `preserveDrawingBuffer: true` with `colorSpace: 'srgb'` and exposes `window[globalName].readPixels()` (raw bottom-up RGBA bytes) plus `window[globalName].readPixelsPng()` (top-down flipped PNG data URL). `scripts/shots.sh --readback` calls `readPixelsPng()` and decodes its base64 PNG, eliminating browser compositor color management from web-vs-native comparisons while keeping `--readback` opt-in so default compositor screenshots stay unchanged.
