import { createFallbackTextures, uploadCoverageMipChain } from './glb.js';

export const CMD_CLEAR = 1;
export const CMD_CAMERA = 2;
export const CMD_LIGHTS = 3;
export const CMD_UPLOAD_MESH = 5;
export const CMD_DRAW_MESH = 6;
export const CMD_UI_QUADS = 8;
export const CMD_AUDIO_EVENTS = 9;
export const CMD_DRAW_ASSET = 10;
export const CMD_DRAW_ASSET_INSTANCED = 11;
export const CMD_SHADOW_PASS = 12;
export const CMD_POST_PROCESS = 13;
export const CMD_SKYBOX = 14;
export const CMD_AUDIO_LOOPS = 15;
export const CMD_UI_SPRITES = 16;
export const CMD_WORLD_BIND_TEX = 17;
export const CMD_POINT_LIGHTS = 18;
export const CMD_OUTLINE_CONFIG = 19;
export const CMD_CAMERA_2D = 20;
export const CMD_LIGHT2D_AMBIENT = 21;
export const CMD_POINT_LIGHTS_2D = 22;
export const CMD_SPRITE_BATCH = 23;
export const CMD_AUDIO_MUTE = 24;
export const CMD_ENVIRONMENT = 25;
export const CMD_POST_GRADE = 26;
export const CMD_SSAO = 27;
export const CMD_TONEMAP = 28;
export const CMD_DRAW_SKINNED_INSTANCED = 29;
export const CMD_SHADOW_CASCADE_FAR = 30;
export const CMD_FOG_HEIGHT = 31;
export const CMD_DRAW_MESH_INSTANCED = 32;
export const CMD_CUSTOM_UNIFORMS = 33;
export const CMD_WIND = 34;
export const CMD_DRAW_ASSET_INSTANCED_EXT = 35;
export const CMD_UPLOAD_ASSET_INSTANCES = 36;
export const CMD_DRAW_CACHED_INSTANCES = 37;
export const CMD_MSAA = 38;
export const CMD_SKYBOX_EXT = 39;
export const CMD_WORLD_MATERIAL = 40;
export const CMD_LIGHTING_QUALITY = 41;
export const CMD_TERRAIN_SPLAT = 42;
export const CMD_SPOT_LIGHTS = 43;
export const CMD_SPOT_SHADOW_PASS = 44;
export const CMD_CONTACT_SHADOWS = 45;
export const CMD_SSR = 46;
export const CMD_MOTION_BLUR = 47;
export const CMD_DRAW_DECALS = 48;
const ASSET_INSTANCE_EXT_STRIDE = 16;
const MAX_CACHED_INSTANCE_SLOTS = 32;

export const TONEMAP_ACES = 0;
export const TONEMAP_AGX = 1;
export const TONEMAP_PBR_NEUTRAL = 2;

export const UI_FLAG_NONE = 0;
export const UI_FLAG_MULTIPLY = 1;

export const SPRITE_FLAG_NONE = 0;
export const SPRITE_FLAG_SHADOW = 1;
export const SPRITE_FLAG_EMISSIVE = 2;
export const SPRITE_FLAG_ADDITIVE = 4;
export const SPRITE_FLAG_PIXEL_SNAP = 8;
export const SPRITE_FLAG_FLIP_H = 16;
export const SPRITE_FLAG_FLIP_V = 32;
export const SPRITE_FLAG_TRANSPOSE = 64;

export const CLEAR_COLOR = 1;
export const CLEAR_DEPTH = 2;
export const CLEAR_BOTH = 3;
export const FLAG_SOFT_SPRITE = 64;
export const MAT_FLAG_MATTE = 1;
export const MAT_FLAG_FOLIAGE = 2;
export const MAT_FLAG_TRANSLUCENT = 4;
export const MAT_FLAG_DOUBLE_SIDED = 8;
export const MAT_FLAG_TERRAIN_SPLAT = 16;

export const MAX_SPOT_LIGHTS = 8;
export const MAX_SPOT_SHADOWS = 4;
export const SPOT_LIGHT_STRIDE = 16;
export const SPOT_FLAG_NONE = 0;
export const SPOT_CAST_SHADOW = 1;
export const SPOT_VOLUMETRIC = 2;

export const MAX_DECALS = 128;
export const DECAL_STRIDE = 40;
export const DECAL_FLAG_NONE = 0;
export const DECAL_FLAG_MULTIPLY = 1;
export const DECAL_FLAG_EMISSIVE = 2;
export const DECAL_FLAG_WRITE_WETNESS = 4;

const MAX_MESHES = 64;
const MAX_TEXTURES = 32;
const MAX_LIGHTS = 32;
const MAX_LIGHTS_2D = 32;
const MAX_ASSETS = 128;
const MAX_ASSET_LODS = 4;
const MAX_BONES = 32;
const BONE_TEX_WIDTH = MAX_BONES * 4;
const SKINNED_INSTANCE_STRIDE = 24;
const SHADOW_SIZE = 2048;
const BLOOM_MIPS = 5;
const ENV_CUBE_SIZE = 128;
const ENV_CUBE_MIPS = 5;
const SPOT_SHADOW_SIZE = 1024;
const SPOT_SHADOW_TILE = 512;
const TERRAIN_ARRAY_LAYERS = 4;

const IDENTITY_MAT4 = new Float32Array([
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1,
]);
const DEFAULT_SKY_EXT_A = new Float32Array([0.52, 0, 0, 0]);
const DEFAULT_SKY_EXT_B = new Float32Array([1, 0, 1, 0]);
const DEFAULT_LIGHTING_QUALITY = new Float32Array([0.0, 0.35, 0.0, 1.0]);
const DEFAULT_CONTACT_PARAMS = new Float32Array([0.0, 0.32, 0.08, 45.0]);
const DEFAULT_MOTION_BLUR_PARAMS = new Float32Array([0.0, 20.0, 0.15, 0.0]);
const DEFAULT_SPOT_SHADOW_BIAS = new Float32Array([0.0018, 0.0018, 0.0018, 0.0018]);

const SHADOW_STATIC_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;

uniform mat4 uLightViewProj;
uniform mat4 uModel;
uniform mat4 uPartModel;

void main() {
  gl_Position = uLightViewProj * (uModel * uPartModel * vec4(aPos, 1.0));
}
`;

const SHADOW_INST_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 6) in vec4 iPosYaw;
layout(location = 7) in vec4 iScaleMat;
layout(location = 8) in vec4 iColorEmissive;
layout(location = 10) in vec4 iExt;
uniform mat4 uLightViewProj;
uniform mat4 uPartModel;
uniform vec4 uCamPosTime;
uniform vec4 uWindParams;
uniform float uInstanceExt;
uniform vec4 uInstanceCull;
vec3 instRotate(vec3 v, float cr, float sr, float cp, float sp, float cy, float sy) {
  vec3 r = vec3(v.x * cr - v.y * sr, v.x * sr + v.y * cr, v.z);
  r = vec3(r.x, r.y * cp - r.z * sp, r.y * sp + r.z * cp);
  return vec3(r.x * cy + r.z * sy, r.y, -r.x * sy + r.z * cy);
}
void main() {
  float instDist = distance(iPosYaw.xz, uCamPosTime.xz);
  if (instDist < uInstanceCull.x || (uInstanceCull.y > 0.0 && instDist >= uInstanceCull.y)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec4 a0 = iPosYaw;
  vec4 a1 = iScaleMat;
  vec4 a2 = iColorEmissive;
  vec4 a3 = iExt;
  float pitch = 0.0;
  float roll = 0.0;
  vec3 sc = a1.xyz;
  float windAmp = 0.0;
  float windPhase = 0.0;
  if (uInstanceExt > 0.5) {
    pitch = a1.x;
    roll = a1.y;
    sc = vec3(a1.z, a1.w, a2.x);
    windAmp = a3.z;
    windPhase = a3.w;
  }
  vec4 lp = uPartModel * vec4(aPos, 1.0);
  vec3 p = lp.xyz * sc;
  float cr = cos(roll);
  float sr = sin(roll);
  float cp = cos(pitch);
  float sp = sin(pitch);
  float cy = cos(a0.w);
  float sy = sin(a0.w);
  vec3 wp = instRotate(p, cr, sr, cp, sp, cy, sy) + a0.xyz;
  float wlen = length(uWindParams.xy);
  if (wlen > 0.0001 && windAmp > 0.0 && uWindParams.z > 0.0) {
    float worldPhase = a0.x * 0.37 + a0.z * 0.29;
    float bend = pow(max(lp.y, 0.0), 1.5) * windAmp * uWindParams.z * sin(uCamPosTime.w * uWindParams.w + worldPhase + windPhase);
    wp += vec3(uWindParams.x / wlen, 0.0, uWindParams.y / wlen) * bend;
  }
  gl_Position = uLightViewProj * vec4(wp, 1.0);
}`;

const SHADOW_SKIN_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 4) in vec4 aJoints;
layout(location = 5) in vec4 aWeights;

uniform mat4 uLightViewProj;
uniform mat4 uModel;
uniform mat4 uPartModel;
uniform mat4 uBones[32];

void main() {
  ivec4 j = clamp(ivec4(aJoints + 0.5), ivec4(0), ivec4(31));
  float wsum = aWeights.x + aWeights.y + aWeights.z + aWeights.w;
  mat4 skinMat = mat4(1.0);
  if (wsum >= 0.001) {
    vec4 w = aWeights / wsum;
    skinMat = w.x * uBones[j.x] + w.y * uBones[j.y] + w.z * uBones[j.z] + w.w * uBones[j.w];
  }
  gl_Position = uLightViewProj * (uModel * uPartModel * skinMat * vec4(aPos, 1.0));
}
`;

const SHADOW_SKIN_INST_VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

layout(location = 0) in vec3 aPos;
layout(location = 4) in vec4 aJoints;
layout(location = 5) in vec4 aWeights;
layout(location = 10) in vec4 iModel0;
layout(location = 11) in vec4 iModel1;
layout(location = 12) in vec4 iModel2;
layout(location = 13) in vec4 iModel3;
layout(location = 15) in vec4 iParams;

uniform mat4 uLightViewProj;
uniform mat4 uPartModel;
uniform sampler2D uBoneTex;
uniform int uMaxPoseRow;

mat4 fetchBone(int boneIdx, int poseRow) {
  int bx = boneIdx * 4;
  return mat4(
    texelFetch(uBoneTex, ivec2(bx, poseRow), 0),
    texelFetch(uBoneTex, ivec2(bx + 1, poseRow), 0),
    texelFetch(uBoneTex, ivec2(bx + 2, poseRow), 0),
    texelFetch(uBoneTex, ivec2(bx + 3, poseRow), 0)
  );
}

void main() {
  int poseRow = clamp(int(floor(iParams.x + 0.5)), 0, uMaxPoseRow);
  ivec4 j = clamp(ivec4(aJoints + 0.5), ivec4(0), ivec4(31));
  float wsum = aWeights.x + aWeights.y + aWeights.z + aWeights.w;
  mat4 skinMat = mat4(1.0);
  if (wsum >= 0.001) {
    vec4 w = aWeights / wsum;
    skinMat = mat4(0.0);
    if (w.x > 0.0) skinMat += w.x * fetchBone(j.x, poseRow);
    if (w.y > 0.0) skinMat += w.y * fetchBone(j.y, poseRow);
    if (w.z > 0.0) skinMat += w.z * fetchBone(j.z, poseRow);
    if (w.w > 0.0) skinMat += w.w * fetchBone(j.w, poseRow);
  }
  mat4 instModel = mat4(iModel0, iModel1, iModel2, iModel3);
  gl_Position = uLightViewProj * (instModel * uPartModel * skinMat * vec4(aPos, 1.0));
}
`;

const SHADOW_FS = `#version 300 es
precision highp float;
void main() {}
`;

const SHADOW_MASK_STATIC_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 2) in vec2 aUv;

uniform mat4 uLightViewProj;
uniform mat4 uModel;
uniform mat4 uPartModel;

out vec2 vUv;

void main() {
  vUv = aUv;
  gl_Position = uLightViewProj * (uModel * uPartModel * vec4(aPos, 1.0));
}
`;

const SHADOW_MASK_INST_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 2) in vec2 aUv;
layout(location = 6) in vec4 iPosYaw;
layout(location = 7) in vec4 iScaleMat;
layout(location = 8) in vec4 iColorEmissive;
layout(location = 10) in vec4 iExt;
uniform mat4 uLightViewProj;
uniform mat4 uPartModel;
uniform vec4 uCamPosTime;
uniform vec4 uWindParams;
uniform float uInstanceExt;
uniform vec4 uInstanceCull;
out vec2 vUv;
vec3 instRotate(vec3 v, float cr, float sr, float cp, float sp, float cy, float sy) {
  vec3 r = vec3(v.x * cr - v.y * sr, v.x * sr + v.y * cr, v.z);
  r = vec3(r.x, r.y * cp - r.z * sp, r.y * sp + r.z * cp);
  return vec3(r.x * cy + r.z * sy, r.y, -r.x * sy + r.z * cy);
}
void main() {
  vUv = aUv;
  float instDist = distance(iPosYaw.xz, uCamPosTime.xz);
  if (instDist < uInstanceCull.x || (uInstanceCull.y > 0.0 && instDist >= uInstanceCull.y)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec4 a0 = iPosYaw;
  vec4 a1 = iScaleMat;
  vec4 a2 = iColorEmissive;
  vec4 a3 = iExt;
  float pitch = 0.0;
  float roll = 0.0;
  vec3 sc = a1.xyz;
  float windAmp = 0.0;
  float windPhase = 0.0;
  if (uInstanceExt > 0.5) {
    pitch = a1.x;
    roll = a1.y;
    sc = vec3(a1.z, a1.w, a2.x);
    windAmp = a3.z;
    windPhase = a3.w;
  }
  vec4 lp = uPartModel * vec4(aPos, 1.0);
  vec3 p = lp.xyz * sc;
  float cr = cos(roll);
  float sr = sin(roll);
  float cp = cos(pitch);
  float sp = sin(pitch);
  float cy = cos(a0.w);
  float sy = sin(a0.w);
  vec3 wp = instRotate(p, cr, sr, cp, sp, cy, sy) + a0.xyz;
  float wlen = length(uWindParams.xy);
  if (wlen > 0.0001 && windAmp > 0.0 && uWindParams.z > 0.0) {
    float worldPhase = a0.x * 0.37 + a0.z * 0.29;
    float bend = pow(max(lp.y, 0.0), 1.5) * windAmp * uWindParams.z * sin(uCamPosTime.w * uWindParams.w + worldPhase + windPhase);
    wp += vec3(uWindParams.x / wlen, 0.0, uWindParams.y / wlen) * bend;
  }
  gl_Position = uLightViewProj * vec4(wp, 1.0);
}`;

const SHADOW_MASK_SKIN_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 2) in vec2 aUv;
layout(location = 4) in vec4 aJoints;
layout(location = 5) in vec4 aWeights;

uniform mat4 uLightViewProj;
uniform mat4 uModel;
uniform mat4 uPartModel;
uniform mat4 uBones[32];

out vec2 vUv;

void main() {
  vUv = aUv;
  ivec4 j = clamp(ivec4(aJoints + 0.5), ivec4(0), ivec4(31));
  float wsum = aWeights.x + aWeights.y + aWeights.z + aWeights.w;
  mat4 skinMat = mat4(1.0);
  if (wsum >= 0.001) {
    vec4 w = aWeights / wsum;
    skinMat = w.x * uBones[j.x] + w.y * uBones[j.y] + w.z * uBones[j.z] + w.w * uBones[j.w];
  }
  gl_Position = uLightViewProj * (uModel * uPartModel * skinMat * vec4(aPos, 1.0));
}
`;

const SHADOW_MASK_SKIN_INST_VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

layout(location = 0) in vec3 aPos;
layout(location = 2) in vec2 aUv;
layout(location = 4) in vec4 aJoints;
layout(location = 5) in vec4 aWeights;
layout(location = 10) in vec4 iModel0;
layout(location = 11) in vec4 iModel1;
layout(location = 12) in vec4 iModel2;
layout(location = 13) in vec4 iModel3;
layout(location = 15) in vec4 iParams;

uniform mat4 uLightViewProj;
uniform mat4 uPartModel;
uniform sampler2D uBoneTex;
uniform int uMaxPoseRow;

out vec2 vUv;

mat4 fetchBone(int boneIdx, int poseRow) {
  int bx = boneIdx * 4;
  return mat4(
    texelFetch(uBoneTex, ivec2(bx, poseRow), 0),
    texelFetch(uBoneTex, ivec2(bx + 1, poseRow), 0),
    texelFetch(uBoneTex, ivec2(bx + 2, poseRow), 0),
    texelFetch(uBoneTex, ivec2(bx + 3, poseRow), 0)
  );
}

void main() {
  vUv = aUv;
  int poseRow = clamp(int(floor(iParams.x + 0.5)), 0, uMaxPoseRow);
  ivec4 j = clamp(ivec4(aJoints + 0.5), ivec4(0), ivec4(31));
  float wsum = aWeights.x + aWeights.y + aWeights.z + aWeights.w;
  mat4 skinMat = mat4(1.0);
  if (wsum >= 0.001) {
    vec4 w = aWeights / wsum;
    skinMat = mat4(0.0);
    if (w.x > 0.0) skinMat += w.x * fetchBone(j.x, poseRow);
    if (w.y > 0.0) skinMat += w.y * fetchBone(j.y, poseRow);
    if (w.z > 0.0) skinMat += w.z * fetchBone(j.z, poseRow);
    if (w.w > 0.0) skinMat += w.w * fetchBone(j.w, poseRow);
  }
  mat4 instModel = mat4(iModel0, iModel1, iModel2, iModel3);
  gl_Position = uLightViewProj * (instModel * uPartModel * skinMat * vec4(aPos, 1.0));
}
`;

const SHADOW_MASK_FS = `#version 300 es
precision highp float;

in vec2 vUv;

uniform sampler2D uBaseMap;
uniform vec2 uAlphaParams;

void main() {
  float a = texture(uBaseMap, vUv).a * uAlphaParams.x;
  if (a < uAlphaParams.y) discard;
}
`;

const WORLD3D_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aMat;
layout(location = 4) in vec2 aUv;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat4 uLightViewProj;
uniform vec4 uTint;
uniform vec4 uEmissiveMat;
uniform float uUseVertAlpha;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec2 vUv;
out vec4 vColor;
out vec3 vEmissive;
out float vMat;
out vec4 vShadowPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  gl_Position = uViewProj * wp;
  vWorldPos = wp.xyz;
  vLocalPos = aPos;
  mat3 m3 = mat3(uModel);
  float det = determinant(m3);
  vec3 n = abs(det) > 1e-6 ? (transpose(inverse(m3)) * aNormal) : (m3 * aNormal);
  vNormal = length(n) > 1e-6 ? normalize(n) : vec3(0.0, 1.0, 0.0);
  vUv = aUv;
  float vAlpha = uUseVertAlpha > 0.5 ? clamp(aMat, 0.0, 1.0) * uTint.a : uTint.a;
  vColor = vec4(aColor * uTint.rgb, vAlpha);
  vEmissive = uEmissiveMat.rgb;
  vMat = uEmissiveMat.w >= 0.0 ? uEmissiveMat.w : (uUseVertAlpha > 0.5 ? 1.0 : aMat);
  vShadowPos = uLightViewProj * wp;
}
`;

const WORLD_INST3D_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aMat;
layout(location = 4) in vec2 aUv;
layout(location = 6) in vec4 iPosYaw;
layout(location = 7) in vec4 iScaleMat;
layout(location = 8) in vec4 iColorEmissive;

uniform mat4 uViewProj;
uniform mat4 uLightViewProj;
uniform float uUseVertAlpha;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec2 vUv;
out vec4 vColor;
out vec3 vEmissive;
out float vMat;
out vec4 vShadowPos;

void main() {
  vec3 sc = iScaleMat.xyz;
  vec3 p = aPos * sc;
  float cy = cos(iPosYaw.w);
  float sy = sin(iPosYaw.w);
  vec3 wp = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy) + iPosYaw.xyz;
  gl_Position = uViewProj * vec4(wp, 1.0);
  vWorldPos = wp;
  vLocalPos = aPos;
  vec3 safeSc = vec3(
    abs(sc.x) > 1e-4 ? sc.x : 1.0,
    abs(sc.y) > 1e-4 ? sc.y : 1.0,
    abs(sc.z) > 1e-4 ? sc.z : 1.0
  );
  vec3 sn = aNormal / safeSc;
  vec3 rotN = vec3(sn.x * cy + sn.z * sy, sn.y, -sn.x * sy + sn.z * cy);
  vNormal = length(rotN) > 1e-6 ? normalize(rotN) : vec3(0.0, 1.0, 0.0);
  vUv = aUv;
  float vAlpha = uUseVertAlpha > 0.5 ? clamp(aMat, 0.0, 1.0) : 1.0;
  vec3 baseCol = aColor * iColorEmissive.rgb;
  vColor = vec4(baseCol, vAlpha);
  vec3 baseLin = pow(max(baseCol, vec3(0.0)), vec3(2.2));
  vEmissive = baseLin * max(iColorEmissive.a, 0.0);
  vMat = iScaleMat.w >= 0.0 ? iScaleMat.w : (uUseVertAlpha > 0.5 ? 1.0 : aMat);
  vShadowPos = uLightViewProj * vec4(wp, 1.0);
}
`;

const DEFAULT_WORLD_CUSTOM_HOOK = `
bool evalCustomWorldShading(int shadingId, vec3 worldPos, vec3 localPos, vec3 N, vec3 V, vec4 color, vec3 emissive, float time, out vec4 result) {
  result = vec4(0.0);
  return false;
}
`;

const PATH_A_FS_UNIFORMS = `
uniform vec4 uMatClearcoatSss;
uniform vec4 uLightingQuality;
uniform vec2 uSsrMaskParams;
uniform sampler2DArray uTerrainAlbedoArray;
uniform sampler2DArray uTerrainNormalArray;
uniform sampler2D uSpotShadowAtlas;
uniform vec4 uSpotPosRange[8];
uniform vec4 uSpotDirInner[8];
uniform vec4 uSpotColOuter[8];
uniform vec4 uSpotShadowBias;
uniform ivec4 uSpotShadowIdx;
uniform mat4 uSpotShadowVp[4];
uniform int uSpotLightCount;
uniform vec4 uTerrainUvInvScales;
uniform vec4 uTerrainRoughness;
uniform vec4 uTerrainNormalScales;
uniform vec4 uTerrainTriParams;
`;

const PATH_A_FS_FUNCS = `
float specAaKernelA2(vec3 N, float aaStrength) {
  if (aaStrength <= 0.001) return 0.0;
  vec3 dndu = dFdx(N);
  vec3 dndv = dFdy(N);
  float variance = (0.15 * aaStrength) * (dot(dndu, dndu) + dot(dndv, dndv));
  return min(2.0 * variance, 0.18);
}

float applySpecularAa(float roughness, float kernelA2) {
  float a = roughness * roughness;
  float filteredA2 = clamp(a * a + kernelA2, 0.0004, 1.0);
  return sqrt(sqrt(filteredA2));
}

vec3 evalClearcoatDirect(vec3 L, vec3 radiance, vec3 Nc, vec3 V, float clearcoat, float ccA2, float ccK, float ccGvDenom, out float fcOut) {
  float ndl = max(dot(Nc, L), 0.0);
  if (ndl <= 0.0 || clearcoat <= 0.001) {
    fcOut = 0.0;
    return vec3(0.0);
  }
  vec3 H = normalize(V + L);
  float ndh = max(dot(Nc, H), 0.0);
  float vdh = max(dot(V, H), 0.0);
  float fc = (0.04 + 0.96 * pow5(clamp(1.0 - vdh, 0.0, 1.0))) * clearcoat;
  float dd = ndh * ndh * (ccA2 - 1.0) + 1.0;
  float dVis = (ccA2 * 0.25) / (max(3.14159265 * dd * dd, 1e-6) * max(ccGvDenom * (ndl * (1.0 - ccK) + ccK), 1e-5));
  fcOut = fc;
  return radiance * (dVis * fc * ndl);
}

vec3 evalSssDirect(vec3 L, vec3 radiance, vec3 N, vec3 V, vec3 albedo, float sss, float dist, float shadowMul) {
  vec3 hSss = normalize(L + N * dist);
  float backGlow = pow(clamp(dot(V, -hSss), 0.0, 1.0), 4.0);
  float wrapDiff = max(0.0, (dot(N, L) + 0.45) / 1.45);
  vec3 sssTint = mix(albedo, albedo * vec3(1.18, 1.08, 0.72), 0.35);
  return sssTint * radiance * ((backGlow * 1.35 + wrapDiff * 0.28) * sss * shadowMul);
}

float spotShadowBiasAt(int tile) {
  if (tile == 0) return uSpotShadowBias.x;
  if (tile == 1) return uSpotShadowBias.y;
  if (tile == 2) return uSpotShadowBias.z;
  return uSpotShadowBias.w;
}

mat4 spotShadowVpAt(int tile) {
  if (tile == 0) return uSpotShadowVp[0];
  if (tile == 1) return uSpotShadowVp[1];
  if (tile == 2) return uSpotShadowVp[2];
  return uSpotShadowVp[3];
}

int spotShadowTileForIndex(int spotIdx) {
  if (uSpotShadowIdx.x == spotIdx) return 0;
  if (uSpotShadowIdx.y == spotIdx) return 1;
  if (uSpotShadowIdx.z == spotIdx) return 2;
  if (uSpotShadowIdx.w == spotIdx) return 3;
  return -1;
}

float sampleSpotShadowPcf(int tile, vec3 worldPos, vec3 N, vec3 L) {
  vec4 sp = spotShadowVpAt(tile) * vec4(worldPos, 1.0);
  if (sp.w <= 1e-4) return 1.0;
  vec3 proj = (sp.xyz / sp.w) * 0.5 + 0.5;
  if (proj.x <= 0.0 || proj.x >= 1.0 || proj.y <= 0.0 || proj.y >= 1.0 || proj.z <= 0.0 || proj.z >= 1.0) return 1.0;
  vec2 tileOrig = vec2(float(tile & 1), float(tile >> 1)) * 0.5;
  vec2 texel = vec2(1.0 / 1024.0);
  vec2 uvMin = tileOrig + texel * 1.5;
  vec2 uvMax = tileOrig + vec2(0.5) - texel * 1.5;
  vec2 baseUv = tileOrig + proj.xy * 0.5;
  float ndl = max(dot(N, L), 0.0);
  float slope = clamp(sqrt(max(1.0 - ndl * ndl, 0.0)) / max(ndl, 0.08), 0.0, 5.0);
  float bias = spotShadowBiasAt(tile) * (0.45 + slope * 0.65);
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec2 u = clamp(baseUv + vec2(float(x), float(y)) * texel, uvMin, uvMax);
      float d = texture(uSpotShadowAtlas, u).r;
      lit += (proj.z - bias <= d) ? 1.0 : 0.0;
    }
  }
  return lit / 9.0;
}

vec3 decodeTerrainNormal(vec3 rawN, float scale) {
  vec2 nxy = (rawN.xy * 2.0 - 1.0) * scale;
  float nz = rawN.z > 0.001 ? (rawN.z * 2.0 - 1.0) : sqrt(max(0.0, 1.0 - dot(nxy, nxy)));
  return normalize(vec3(nxy, max(nz, 0.01)));
}

void sampleTerrainLayer(int layer, vec3 wp, vec3 geoN, float invScale, float nScale, float triT, vec3 triW, out vec3 colOut, out vec3 normOut, out float heightOut) {
  vec2 uvY = wp.xz * invScale;
  vec4 aY = texture(uTerrainAlbedoArray, vec3(uvY, float(layer)));
  vec3 cY = pow(max(aY.rgb, vec3(0.0)), vec3(2.2));
  vec3 tnY = decodeTerrainNormal(texture(uTerrainNormalArray, vec3(uvY, float(layer))).xyz, nScale);
  vec3 wNY = normalize(vec3(tnY.x + geoN.x, abs(tnY.z) * geoN.y, tnY.y + geoN.z));
  if (triT <= 0.01) {
    colOut = cY;
    normOut = wNY;
    heightOut = aY.a;
    return;
  }
  vec2 uvX = wp.zy * invScale;
  vec2 uvZ = wp.xy * invScale;
  vec4 aX = texture(uTerrainAlbedoArray, vec3(uvX, float(layer)));
  vec4 aZ = texture(uTerrainAlbedoArray, vec3(uvZ, float(layer)));
  vec3 cTri = pow(max(aX.rgb, vec3(0.0)), vec3(2.2)) * triW.x
            + cY * triW.y
            + pow(max(aZ.rgb, vec3(0.0)), vec3(2.2)) * triW.z;
  vec3 tnX = decodeTerrainNormal(texture(uTerrainNormalArray, vec3(uvX, float(layer))).xyz, nScale);
  vec3 tnZ = decodeTerrainNormal(texture(uTerrainNormalArray, vec3(uvZ, float(layer))).xyz, nScale);
  if (geoN.x < 0.0) tnX.x = -tnX.x;
  if (geoN.z < 0.0) tnZ.x = -tnZ.x;
  vec3 wNX = vec3(abs(tnX.z) * geoN.x, tnX.y + geoN.y, tnX.x + geoN.z);
  vec3 wNZ = vec3(tnZ.x + geoN.x, tnZ.y + geoN.y, abs(tnZ.z) * geoN.z);
  vec3 wNTri = normalize(wNX * triW.x + wNY * triW.y + wNZ * triW.z);
  colOut = mix(cY, cTri, triT);
  normOut = normalize(mix(wNY, wNTri, triT));
  heightOut = aX.a * triW.x + aY.a * triW.y + aZ.a * triW.z;
}

void evalTerrainSplat(vec3 wp, vec3 geoN, vec4 weights, out vec3 outAlbedo, out vec3 outNormal, out float outRoughness) {
  float nyStart = uTerrainTriParams.x;
  float nyFull = min(uTerrainTriParams.y, nyStart - 0.01);
  float triT = 1.0 - smoothstep(nyFull, nyStart, abs(geoN.y));
  vec3 triW = pow(abs(geoN), vec3(max(uTerrainTriParams.z, 1.0)));
  float triSum = triW.x + triW.y + triW.z;
  triW = triSum > 1e-5 ? triW / triSum : vec3(0.0, 1.0, 0.0);
  float hc = max(uTerrainTriParams.w - 1.0, 0.0);
  vec4 wts = clamp(weights, 0.0, 1.0);
  vec3 lc0; vec3 ln0; float lh0;
  vec3 lc1; vec3 ln1; float lh1;
  vec3 lc2; vec3 ln2; float lh2;
  vec3 lc3; vec3 ln3; float lh3;
  sampleTerrainLayer(0, wp, geoN, uTerrainUvInvScales.x, uTerrainNormalScales.x, triT, triW, lc0, ln0, lh0);
  sampleTerrainLayer(1, wp, geoN, uTerrainUvInvScales.y, uTerrainNormalScales.y, triT, triW, lc1, ln1, lh1);
  sampleTerrainLayer(2, wp, geoN, uTerrainUvInvScales.z, uTerrainNormalScales.z, triT, triW, lc2, ln2, lh2);
  sampleTerrainLayer(3, wp, geoN, uTerrainUvInvScales.w, uTerrainNormalScales.w, triT, triW, lc3, ln3, lh3);
  float w0 = wts.x;
  float w1 = wts.y;
  float w2 = wts.z;
  float w3 = wts.w;
  if (hc > 0.001) {
    w0 = max(w0 + (lh0 - 0.5) * hc, 0.0);
    w1 = max(w1 + (lh1 - 0.5) * hc, 0.0);
    w2 = max(w2 + (lh2 - 0.5) * hc, 0.0);
    w3 = max(w3 + (lh3 - 0.5) * hc, 0.0);
  }
  vec3 colSum = vec3(0.0);
  vec3 normSum = vec3(0.0);
  float roughSum = 0.0;
  float useSum = 0.0;
  if (w0 > 0.004) { colSum += lc0 * w0; normSum += ln0 * w0; roughSum += uTerrainRoughness.x * w0; useSum += w0; }
  if (w1 > 0.004) { colSum += lc1 * w1; normSum += ln1 * w1; roughSum += uTerrainRoughness.y * w1; useSum += w1; }
  if (w2 > 0.004) { colSum += lc2 * w2; normSum += ln2 * w2; roughSum += uTerrainRoughness.z * w2; useSum += w2; }
  if (w3 > 0.004) { colSum += lc3 * w3; normSum += ln3 * w3; roughSum += uTerrainRoughness.w * w3; useSum += w3; }
  if (useSum > 1e-5) {
    outAlbedo = colSum / useSum;
    outNormal = length(normSum) > 1e-5 ? normalize(normSum) : geoN;
    outRoughness = clamp(roughSum / useSum, 0.08, 1.0);
  } else {
    outAlbedo = lc0;
    outNormal = length(ln0) > 1e-5 ? normalize(ln0) : geoN;
    outRoughness = clamp(uTerrainRoughness.x, 0.08, 1.0);
  }
}

vec3 evalSpotLights(vec3 worldPos, vec3 N, vec3 geoN, vec3 V, vec3 diffBase, vec3 f0, vec3 albedo, float a2, float k, float gvDenom, float clearcoat, float ccA2, float ccK, float ccGvDenom, float sss, float sssDist) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    if (i >= uSpotLightCount) break;
    vec4 posRange = uSpotPosRange[i];
    float range = max(posRange.w, 0.001);
    vec3 toL = posRange.xyz - worldPos;
    float dist2 = dot(toL, toL);
    if (dist2 >= range * range) continue;
    float dist = sqrt(dist2);
    vec3 L = toL / max(dist, 1e-4);
    vec4 dirInner = uSpotDirInner[i];
    vec4 colOuter = uSpotColOuter[i];
    float innerCos = dirInner.w;
    float outerCos = colOuter.w;
    float cosAng = dot(-L, dirInner.xyz);
    float cone = smoothstep(outerCos, max(innerCos, outerCos + 0.001), cosAng);
    if (cone <= 0.001) continue;
    float w = max(1.0 - dist2 / (range * range), 0.0);
    float atten = (w * w) / (1.0 + 0.55 * dist2);
    float spotShadow = 1.0;
    int tile = spotShadowTileForIndex(i);
    if (tile >= 0) spotShadow = sampleSpotShadowPcf(tile, worldPos, geoN, L);
    vec3 radiance = colOuter.rgb * (cone * atten);
    float fcOut = 0.0;
    vec3 cc = evalClearcoatDirect(L, radiance * spotShadow, geoN, V, clearcoat, ccA2, ccK, ccGvDenom, fcOut);
    acc += shadeGgx(L, radiance * (1.0 - fcOut) * spotShadow, N, V, diffBase, f0, a2, k, gvDenom) + cc;
    if (sss > 0.001) {
      acc += evalSssDirect(L, radiance, N, V, albedo, sss, sssDist, mix(0.28, 1.0, spotShadow));
    }
  }
  return acc;
}
`;

function buildWorldFs(customHook, postPbrHook) {
  const hook = typeof customHook === 'string' && customHook.trim() ? customHook : DEFAULT_WORLD_CUSTOM_HOOK;
  const postHook = typeof postPbrHook === 'string' && postPbrHook.trim() ? postPbrHook : DEFAULT_POST_PBR_HOOK;
  return `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp samplerCube;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNormal;
in vec2 vUv;
in vec4 vColor;
in vec3 vEmissive;
in float vMat;
in vec4 vShadowPos;

uniform vec4 uCamPosTime;
uniform vec4 uKeyDirAmbient;
uniform vec3 uKeyColor;
uniform vec3 uSkyAmbientColor;
uniform vec3 uGroundAmbientColor;
uniform vec4 uFogColorDensity;
uniform vec4 uFogHeightParams;
uniform vec3 uFogHorizonColor;
uniform vec3 uEnvZenith;
uniform vec3 uEnvHorizon;
uniform vec3 uEnvNadir;
uniform float uEnvSpecStrength;
uniform vec4 uShadowParams;
uniform mat4 uFarLightViewProj;
uniform vec4 uShadowCascade;
uniform int uLightCount;
uniform vec4 uLightPosRad[32];
uniform vec4 uLightColInt[32];
uniform int uDynLightCount;
uniform vec4 uDynLightPosRad[32];
uniform vec4 uDynLightColInt[32];
uniform sampler2D uWorldTex;
uniform float uHasWorldTex;
uniform float uWorldTexPremul;
uniform sampler2D uShadowMap;
uniform sampler2D uShadowMapFar;
uniform samplerCube uEnvMap;
uniform float uSoftSprite;
uniform mat4 uInvViewProj;
uniform vec3 uKeyDirView;
uniform vec3 uCamForward;
uniform vec4 uSunScreenPos;
uniform vec4 uCustomParams[4];
uniform int uMaterialId;
uniform int uMaterialFlags;
uniform float uWorldRoughness;
uniform float uWorldMetallic;

out vec4 fragColor;

precision highp sampler2DArray;
${PATH_A_FS_UNIFORMS}

const int MAT_FLAG_MATTE = 1;
const int MAT_FLAG_FOLIAGE = 2;
const int MAT_FLAG_TRANSLUCENT = 4;
const int MAT_FLAG_TERRAIN_SPLAT = 16;
const float INV_PI = 0.31830988618;

float pow5(float x) {
  float x2 = x * x;
  return x2 * x2 * x;
}

vec3 fresnelSchlick(float cosTheta, vec3 f0) {
  return f0 + (1.0 - f0) * pow5(clamp(1.0 - cosTheta, 0.0, 1.0));
}

vec3 fresnelRough(float cosTheta, vec3 f0, float rough) {
  return f0 + (max(vec3(1.0 - rough), f0) - f0) * pow5(clamp(1.0 - cosTheta, 0.0, 1.0));
}

vec2 envBrdfApprox(float roughness, float ndv) {
  const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
  const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r = roughness * c0 + c1;
  float a004 = min(r.x * r.x, exp2(-9.28 * ndv)) * r.x + r.y;
  return vec2(-1.04, 1.04) * a004 + r.zw;
}

vec3 envRadiance(vec3 d, float rough, vec3 keyDir, vec3 keyTint) {
  vec3 col = mix(uEnvNadir, uEnvHorizon, smoothstep(-0.35, 0.15, d.y));
  col = mix(col, uEnvZenith, smoothstep(0.20, 0.85, d.y));
  float r2 = rough * rough;
  float dk = max(dot(d, keyDir), 0.0);
  col += keyTint * 0.45 * pow(dk, mix(36.0, 3.0, r2));
  return col;
}

vec3 shadeGgx(vec3 l, vec3 radiance, vec3 n, vec3 v, vec3 diffBase, vec3 f0, float a2, float k, float gvDenom) {
  float ndl = max(dot(n, l), 0.0);
  if (ndl <= 0.0) return vec3(0.0);
  vec3 h = normalize(v + l);
  float ndh = max(dot(n, h), 0.0);
  float vdh = max(dot(v, h), 0.0);
  vec3 f = fresnelSchlick(vdh, f0);
  float dd = ndh * ndh * (a2 - 1.0) + 1.0;
  float omk = 1.0 - k;
  float dVis = (a2 * 0.25) / (max(3.14159265 * dd * dd, 1e-6) * max(gvDenom * (ndl * omk + k), 1e-5));
  return ((1.0 - f) * diffBase + dVis * f) * (radiance * ndl);
}

float sampleCascadePcf(sampler2D smap, vec4 shadowPos, float ndl, float baseBias, out float coverage) {
  vec3 proj = shadowPos.xyz / max(shadowPos.w, 1e-5);
  proj = proj * 0.5 + 0.5;
  float edgeX = smoothstep(0.0, 0.05, proj.x) * (1.0 - smoothstep(0.95, 1.0, proj.x));
  float edgeY = smoothstep(0.0, 0.05, proj.y) * (1.0 - smoothstep(0.95, 1.0, proj.y));
  coverage = (proj.z > 0.999 || proj.z < 0.0) ? 0.0 : (edgeX * edgeY);
  if (coverage <= 0.001) return 1.0;
  float slope = clamp(sqrt(max(1.0 - ndl * ndl, 0.0)) / max(ndl, 0.08), 0.0, 6.0);
  float bias = max(baseBias * (0.45 + slope * 0.65), baseBias * 0.36);
  vec2 texel = vec2(1.0 / 2048.0);
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float depth = texture(smap, proj.xy + vec2(float(x), float(y)) * texel * 1.2).r;
      lit += (proj.z - bias <= depth) ? 1.0 : 0.0;
    }
  }
  return lit / 9.0;
}

float sampleShadowPcf(vec4 shadowPos, vec3 worldPos, vec3 N, vec3 L) {
  if (uShadowParams.y <= 0.001) return 1.0;
  float ndl = max(dot(N, L), 0.0);
  float ndlFade = smoothstep(0.01, 0.08, ndl);
  if (ndlFade <= 0.001) return 1.0 - uShadowParams.y;
  float covNear = 0.0;
  float litNear = 1.0;
  if (uShadowCascade.z <= 0.5) {
    litNear = sampleCascadePcf(uShadowMap, shadowPos, ndl, uShadowParams.x, covNear);
    if (covNear <= 0.001) return mix(1.0 - uShadowParams.y, 1.0, ndlFade);
    return mix(1.0 - uShadowParams.y, mix(1.0, litNear, uShadowParams.y * covNear), ndlFade);
  }
  float camDist = length(uCamPosTime.xyz - worldPos);
  float splitDist = max(uShadowCascade.x, 1.0);
  float blendW = max(uShadowCascade.y, 0.001);
  float blendT = smoothstep(splitDist - blendW, splitDist, camDist);
  if (blendT < 0.999) {
    litNear = sampleCascadePcf(uShadowMap, shadowPos, ndl, uShadowParams.x, covNear);
  }
  float useFar = max(blendT, 1.0 - covNear);
  float covFar = 0.0;
  float litFar = 1.0;
  if (useFar > 0.001) {
    vec4 farPos = uFarLightViewProj * vec4(worldPos, 1.0);
    litFar = sampleCascadePcf(uShadowMapFar, farPos, ndl, uShadowParams.x * 1.15, covFar);
  }
  float cov = mix(covNear, covFar, useFar);
  float lit = mix(litNear, litFar, useFar);
  if (cov <= 0.001) return mix(1.0 - uShadowParams.y, 1.0, ndlFade);
  return mix(1.0 - uShadowParams.y, mix(1.0, lit, uShadowParams.y * cov), ndlFade);
}

vec3 evalDynamicLights(vec3 worldPos, vec3 normal, vec3 viewDir, vec3 albedo, float roughness, float metallic) {
  if (uDynLightCount <= 0) return vec3(0.0);
  float r = clamp(roughness, 0.08, 1.0);
  float a = r * r;
  float a2 = a * a;
  float r1 = r + 1.0;
  float k = r1 * r1 * 0.125;
  float ndv = max(dot(normal, viewDir), 0.0);
  float gvDenom = ndv * (1.0 - k) + k;
  float m = clamp(metallic, 0.0, 1.0);
  vec3 f0 = mix(vec3(0.04), albedo, m);
  vec3 diffBase = (1.0 - m) * albedo * INV_PI;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 32; i++) {
    if (i >= uDynLightCount) break;
    vec4 posRad = uDynLightPosRad[i];
    vec4 colInt = uDynLightColInt[i];
    float rad = max(posRad.w, 0.001);
    vec3 toL = posRad.xyz - worldPos;
    float dist2 = dot(toL, toL);
    if (dist2 < rad * rad) {
      float dist = sqrt(dist2);
      vec3 L = toL / max(dist, 0.0001);
      float ratio = dist / rad;
      float window = max(1.0 - ratio * ratio, 0.0);
      float atten = (window * window) / (1.0 + 0.55 * dist2);
      acc += shadeGgx(L, colInt.rgb * (colInt.w * atten * 1.85), normal, viewDir, diffBase, f0, a2, k, gvDenom);
    }
  }
  return acc;
}

vec3 applyFog(vec3 color, vec3 worldPos) {
  float density = uFogColorDensity.w;
  if (density <= 0.00001) return color;
  float dist = length(uCamPosTime.xyz - worldPos);
  float heightFalloff = uFogHeightParams.y;
  float maxOpacity = clamp(uFogHeightParams.z, 0.0, 1.0);
  float aerialBlend = clamp(uFogHeightParams.w, 0.0, 1.0);
  if (heightFalloff <= 0.00001 && aerialBlend <= 0.00001 && maxOpacity >= 0.999) {
    float fogFactor = clamp(1.0 - exp(-density * dist), 0.0, 1.0);
    return mix(color, uFogColorDensity.rgb, fogFactor);
  }
  float hFactor = 1.0;
  if (heightFalloff > 0.00001) {
    float baseY = uFogHeightParams.x;
    float y0 = max(uCamPosTime.y - baseY, 0.0);
    float y1 = max(worldPos.y - baseY, 0.0);
    float dy = y1 - y0;
    if (abs(dy) > 0.001) {
      hFactor = (exp(-heightFalloff * y0) - exp(-heightFalloff * y1)) / (heightFalloff * dy);
    } else {
      hFactor = exp(-heightFalloff * y1);
    }
    hFactor = clamp(hFactor, 0.0, 1.0);
  }
  float heightFog = clamp(1.0 - exp(-density * dist * hFactor), 0.0, maxOpacity);
  float aerialFactor = aerialBlend > 0.00001
    ? clamp((1.0 - exp(-density * dist * 0.45)) * aerialBlend, 0.0, maxOpacity)
    : 0.0;
  float fogFactor = clamp(max(heightFog, aerialFactor), 0.0, maxOpacity);
  float skyMix = fogFactor > 0.0001 ? clamp((aerialFactor / max(fogFactor, 0.0001)) * aerialBlend, 0.0, 1.0) : 0.0;
  vec3 fogCol = mix(uFogColorDensity.rgb, uFogHorizonColor, skyMix);
  return mix(color, fogCol, fogFactor);
}

${PATH_A_FS_FUNCS}
${hook}
${postHook}

void main() {
  int shadingId = int(floor(vMat + 0.5));
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 geoN = N;
  vec3 V = normalize(uCamPosTime.xyz - vWorldPos);
  float softAlpha = 1.0;
  if (uSoftSprite > 0.5) {
    vec2 sc = vUv * 2.0 - 1.0;
    float sr2 = dot(sc, sc);
    if (sr2 >= 1.0) discard;
    float soft = 1.0 - sr2;
    softAlpha = soft * soft;
  }
  vec4 spriteColor = vec4(vColor.rgb, vColor.a * softAlpha);

  if (shadingId >= 16) {
    vec4 customOut;
    if (evalCustomWorldShading(shadingId, vWorldPos, vLocalPos, N, V, spriteColor, vEmissive, uCamPosTime.w, customOut)) {
      fragColor = customOut;
      return;
    }
  }

  vec3 albedo = pow(max(vColor.rgb, vec3(0.0)), vec3(2.2));
  float alpha = spriteColor.a;
  if (uHasWorldTex > 0.5) {
    vec4 tex = texture(uWorldTex, vUv);
    vec3 texRgb = (uWorldTexPremul > 0.5 && tex.a > 0.001) ? (tex.rgb / tex.a) : tex.rgb;
    albedo *= texRgb;
    alpha *= tex.a;
    if (alpha < 0.01) discard;
  }
  float roughness = clamp(uWorldRoughness, 0.02, 1.0);
  if (uTerrainTriParams.w > 0.5 && (uMaterialFlags & MAT_FLAG_TERRAIN_SPLAT) != 0) {
    vec3 tAlb = albedo;
    vec3 tN = N;
    float tRough = roughness;
    evalTerrainSplat(vWorldPos, geoN, vColor, tAlb, tN, tRough);
    albedo = tAlb;
    N = tN;
    roughness = tRough;
  }
  if (shadingId == 1) {
    fragColor = vec4(applyFog(max(albedo + vEmissive, vec3(0.0)), vWorldPos), alpha);
    return;
  }

  roughness = applySpecularAa(roughness, specAaKernelA2(N, uLightingQuality.w));
  vec3 keyDir = length(uKeyDirAmbient.xyz) > 0.001
    ? normalize(uKeyDirAmbient.xyz)
    : normalize(vec3(-0.48, 0.78, -0.38));
  float amb = uKeyDirAmbient.w > 0.001 ? uKeyDirAmbient.w : 0.08;
  float metallic = clamp(uWorldMetallic, 0.0, 1.0);
  float a = roughness * roughness;
  float a2 = a * a;
  float k = (roughness + 1.0) * (roughness + 1.0) * 0.125;
  float ndv = max(dot(N, V), 0.0);
  float gvDenom = ndv * (1.0 - k) + k;
  vec3 f0 = mix(vec3(0.045), albedo, metallic);
  vec3 diffBase = (1.0 - metallic) * albedo * INV_PI;
  float shadow = sampleShadowPcf(vShadowPos, vWorldPos, geoN, keyDir);
  vec3 Nc = geoN;
  float clearcoat = clamp(max(uMatClearcoatSss.x, uLightingQuality.z * smoothstep(0.35, 0.85, geoN.y)), 0.0, 1.0);
  float ccRoughRaw = clamp(uMatClearcoatSss.x > 0.001 ? uMatClearcoatSss.y : 0.08, 0.04, 1.0);
  float ccRough = applySpecularAa(ccRoughRaw, specAaKernelA2(Nc, uLightingQuality.w));
  float ccA = ccRough * ccRough;
  float ccA2 = ccA * ccA;
  float ccK = (ccRough + 1.0) * (ccRough + 1.0) * 0.125;
  float ndvCc = max(dot(Nc, V), 0.0);
  float ccGvDenom = ndvCc * (1.0 - ccK) + ccK;
  float sss = uMatClearcoatSss.z;
  if ((uMaterialFlags & (MAT_FLAG_FOLIAGE | MAT_FLAG_TRANSLUCENT)) != 0) sss = max(sss, uLightingQuality.x);
  float sssDist = clamp(uLightingQuality.y, 0.0, 1.0);

  vec3 keyCol = uKeyColor * 1.115;
  float fcSun = 0.0;
  vec3 ccSun = evalClearcoatDirect(keyDir, keyCol * shadow, Nc, V, clearcoat, ccA2, ccK, ccGvDenom, fcSun);
  vec3 total = shadeGgx(keyDir, keyCol * shadow * (1.0 - fcSun), N, V, diffBase, f0, a2, k, gvDenom) + ccSun;
  vec3 bounceDir = normalize(vec3(0.55, 0.38, 0.62));
  vec3 bounceCol = uSkyAmbientColor * 2.9;
  total += shadeGgx(bounceDir, bounceCol * mix(0.45, 1.0, shadow), N, V, diffBase, f0, a2, k, gvDenom);

  for (int i = 0; i < 32; i++) {
    if (i >= uLightCount) break;
    vec4 posRad = uLightPosRad[i];
    vec4 colInt = uLightColInt[i];
    float rad = max(posRad.w, 0.001);
    vec3 toL = posRad.xyz - vWorldPos;
    float dist2 = dot(toL, toL);
    if (dist2 < rad * rad) {
      float dist = sqrt(dist2);
      vec3 L = toL / max(dist, 0.0001);
      float ratio = dist / rad;
      float window = max(1.0 - ratio * ratio, 0.0);
      float atten = (window * window) / (1.0 + 0.55 * dist2);
      total += shadeGgx(L, colInt.rgb * (colInt.w * atten * 1.85), N, V, diffBase, f0, a2, k, gvDenom);
    }
  }
  total += evalDynamicLights(vWorldPos, N, V, albedo, roughness, metallic);
  total += evalSpotLights(vWorldPos, N, geoN, V, diffBase, f0, albedo, a2, k, gvDenom, clearcoat, ccA2, ccK, ccGvDenom, sss, sssDist);
  if (sss > 0.001) {
    total += evalSssDirect(keyDir, keyCol, N, V, albedo, sss, sssDist, mix(0.28, 1.0, shadow));
  }

  vec3 hemi = mix(uGroundAmbientColor, uSkyAmbientColor, N.y * 0.5 + 0.5);
  vec3 ambient = albedo * hemi * (amb * 6.0);
  vec3 specEnv = vec3(0.0);
  if (clearcoat > 0.001) {
    float aoEnv = 1.0;
    float fcEnv = (0.04 + 0.96 * pow5(clamp(1.0 - ndvCc, 0.0, 1.0))) * clearcoat;
    vec3 ccRefl = reflect(-V, Nc);
    vec3 ccPref = textureLod(uEnvMap, ccRefl, ccRough * 4.0).rgb;
    vec2 ccBrdf = envBrdfApprox(ccRough, ndvCc);
    float ccSpecAo = clamp(pow(max(ndvCc + aoEnv, 1e-4), exp2(-16.0 * ccRough - 1.0)) - 1.0 + aoEnv, 0.0, 1.0);
    vec3 ccEnv = ccPref * (0.04 * ccBrdf.x + ccBrdf.y) * clearcoat * ccSpecAo * mix(0.42, 1.0, shadow) * uEnvSpecStrength;
    ambient *= (1.0 - fcEnv);
    specEnv = specEnv * (1.0 - fcEnv) + ccEnv;
  }
  float rim = pow(1.0 - ndv, 3.2) * smoothstep(-0.2, 0.85, N.y) * 0.22;
  vec3 rimTint = uSkyAmbientColor * 8.0;
  vec3 lit = ambient + total + specEnv + rimTint * rim * mix(0.35, 1.0, shadow) + vEmissive;
  lit = evalPostPbr(shadingId, lit, vWorldPos, vLocalPos, N, V, albedo, 1.0, metallic, roughness, shadow, uCamPosTime.w, 0.0);
  lit = applyFog(max(lit, vec3(0.0)), vWorldPos);
  float outAlpha = alpha;
  if (uSsrMaskParams.x > 0.5 && uSoftSprite < 0.5 && alpha >= 0.999) {
    float baseGloss = smoothstep(uSsrMaskParams.y, 0.05, roughness);
    float ccGloss = clearcoat * smoothstep(uSsrMaskParams.y, 0.04, ccRough);
    outAlpha = clamp(max(baseGloss, ccGloss), 0.0, 1.0);
  }
  fragColor = vec4(lit, outAlpha);
}
`;
}

const GLB3D_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec4 aColor;
layout(location = 9) in vec4 aTangent;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat4 uPartModel;
uniform mat4 uLightViewProj;
uniform vec4 uTint;
uniform vec4 uEmissiveMat;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec4 vTangent;
out vec2 vUv;
out vec4 vColor;
out vec3 vEmissive;
out float vEmBoost;
out float vMat;
out vec4 vShadowPos;
out float vIsSkinned;

void main() {
  mat4 worldMat = uModel * uPartModel;
  vec4 wp = worldMat * vec4(aPos, 1.0);
  gl_Position = uViewProj * wp;
  vWorldPos = wp.xyz;
  vLocalPos = (uPartModel * vec4(aPos, 1.0)).xyz;
  mat3 m3 = mat3(worldMat);
  float det = determinant(m3);
  vec3 n = abs(det) > 1e-6 ? (transpose(inverse(m3)) * aNormal) : (m3 * aNormal);
  vNormal = length(n) > 1e-6 ? normalize(n) : vec3(0.0, 1.0, 0.0);
  vec3 t = m3 * aTangent.xyz;
  vTangent = vec4(length(t) > 1e-6 ? normalize(t) : vec3(0.0), aTangent.w);
  vUv = aUv;
  vec3 tintLin = pow(max(uTint.rgb, vec3(0.0)), vec3(2.2));
  vColor = vec4(aColor.rgb * tintLin, aColor.a * uTint.a);
  vEmissive = uEmissiveMat.rgb;
  vEmBoost = 0.0;
  vMat = uEmissiveMat.w;
  vShadowPos = uLightViewProj * wp;
  vIsSkinned = 0.0;
}
`;

const GLB_INST3D_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec4 aColor;
layout(location = 6) in vec4 iPosYaw;
layout(location = 7) in vec4 iScaleMat;
layout(location = 8) in vec4 iColorEmissive;
layout(location = 9) in vec4 aTangent;
layout(location = 10) in vec4 iExt;
uniform mat4 uViewProj;
uniform mat4 uPartModel;
uniform mat4 uLightViewProj;
uniform vec4 uCamPosTime;
uniform vec4 uWindParams;
uniform float uInstanceExt;
uniform vec4 uInstanceCull;
out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec4 vTangent;
out vec2 vUv;
out vec4 vColor;
out vec3 vEmissive;
out float vEmBoost;
out float vMat;
out vec4 vShadowPos;
out float vIsSkinned;
vec3 instRotate(vec3 v, float cr, float sr, float cp, float sp, float cy, float sy) {
  vec3 r = vec3(v.x * cr - v.y * sr, v.x * sr + v.y * cr, v.z);
  r = vec3(r.x, r.y * cp - r.z * sp, r.y * sp + r.z * cp);
  return vec3(r.x * cy + r.z * sy, r.y, -r.x * sy + r.z * cy);
}
void main() {
  float instDist = distance(iPosYaw.xz, uCamPosTime.xz);
  if (instDist < uInstanceCull.x || (uInstanceCull.y > 0.0 && instDist >= uInstanceCull.y)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vWorldPos = vec3(0.0);
    vLocalPos = vec3(0.0);
    vNormal = vec3(0.0, 1.0, 0.0);
    vTangent = vec4(0.0);
    vUv = vec2(0.0);
    vColor = vec4(0.0);
    vEmissive = vec3(0.0);
    vEmBoost = 0.0;
    vMat = 0.0;
    vShadowPos = vec4(0.0);
    vIsSkinned = 0.0;
    return;
  }
  vec4 a0 = iPosYaw;
  vec4 a1 = iScaleMat;
  vec4 a2 = iColorEmissive;
  vec4 a3 = iExt;
  float pitch = 0.0;
  float roll = 0.0;
  float sx = a1.x;
  float sy = a1.y;
  float sz = a1.z;
  float shading = a1.w;
  float colR = a2.x;
  float colG = a2.y;
  float colB = a2.z;
  float em = a2.w;
  float windAmp = 0.0;
  float windPhase = 0.0;
  if (uInstanceExt > 0.5) {
    pitch = a1.x;
    roll = a1.y;
    sx = a1.z;
    sy = a1.w;
    sz = a2.x;
    shading = a2.y;
    colR = a2.z;
    colG = a2.w;
    colB = a3.x;
    em = a3.y;
    windAmp = a3.z;
    windPhase = a3.w;
  }
  vec4 lp = uPartModel * vec4(aPos, 1.0);
  mat3 pm3 = mat3(uPartModel);
  float pdet = determinant(pm3);
  vec3 ln = abs(pdet) > 1e-6 ? (transpose(inverse(pm3)) * aNormal) : (pm3 * aNormal);
  vec3 sc = vec3(sx, sy, sz);
  vec3 p = lp.xyz * sc;
  float cr = cos(roll);
  float sr = sin(roll);
  float cp = cos(pitch);
  float sp = sin(pitch);
  float cy = cos(a0.w);
  float syw = sin(a0.w);
  vec3 wp = instRotate(p, cr, sr, cp, sp, cy, syw) + a0.xyz;
  float wlen = length(uWindParams.xy);
  if (wlen > 0.0001 && windAmp > 0.0 && uWindParams.z > 0.0) {
    float worldPhase = a0.x * 0.37 + a0.z * 0.29;
    float bend = pow(max(lp.y, 0.0), 1.5) * windAmp * uWindParams.z * sin(uCamPosTime.w * uWindParams.w + worldPhase + windPhase);
    wp += vec3(uWindParams.x / wlen, 0.0, uWindParams.y / wlen) * bend;
  }
  gl_Position = uViewProj * vec4(wp, 1.0);
  vWorldPos = wp;
  vLocalPos = lp.xyz;
  vec3 safeSc = vec3(
    abs(sx) > 1e-4 ? sx : 1.0,
    abs(sy) > 1e-4 ? sy : 1.0,
    abs(sz) > 1e-4 ? sz : 1.0
  );
  vec3 sn = ln / safeSc;
  vec3 rotN = instRotate(sn, cr, sr, cp, sp, cy, syw);
  vNormal = length(rotN) > 1e-6 ? normalize(rotN) : vec3(0.0, 1.0, 0.0);
  vec3 lt = pm3 * aTangent.xyz;
  vec3 st = lt * sc;
  vec3 rotT = instRotate(st, cr, sr, cp, sp, cy, syw);
  vTangent = vec4(length(rotT) > 1e-6 ? normalize(rotT) : vec3(0.0), aTangent.w);
  vUv = aUv;
  vec3 tintLin = pow(max(vec3(colR, colG, colB), vec3(0.0)), vec3(2.2));
  vec3 col = aColor.rgb * tintLin;
  vColor = vec4(col, aColor.a);
  vEmissive = vec3(0.0);
  vEmBoost = em;
  vMat = shading;
  vShadowPos = uLightViewProj * vec4(wp, 1.0);
  vIsSkinned = 0.0;
}`;

const GLB_SKIN3D_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec4 aColor;
layout(location = 4) in vec4 aJoints;
layout(location = 5) in vec4 aWeights;
layout(location = 9) in vec4 aTangent;

uniform mat4 uViewProj;
uniform mat4 uModel;
uniform mat4 uPartModel;
uniform mat4 uLightViewProj;
uniform vec4 uTint;
uniform vec4 uEmissiveMat;
uniform mat4 uBones[32];

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec4 vTangent;
out vec2 vUv;
out vec4 vColor;
out vec3 vEmissive;
out float vEmBoost;
out float vMat;
out vec4 vShadowPos;
out float vIsSkinned;

void main() {
  ivec4 j = clamp(ivec4(aJoints + 0.5), ivec4(0), ivec4(31));
  float weightSum = aWeights.x + aWeights.y + aWeights.z + aWeights.w;
  mat4 skinMat = mat4(1.0);
  if (weightSum >= 0.001) {
    vec4 w = aWeights / weightSum;
    skinMat = w.x * uBones[j.x]
      + w.y * uBones[j.y]
      + w.z * uBones[j.z]
      + w.w * uBones[j.w];
  }
  mat4 fullMat = uModel * uPartModel * skinMat;
  vec4 wp = fullMat * vec4(aPos, 1.0);
  gl_Position = uViewProj * wp;
  vWorldPos = wp.xyz;
  vLocalPos = (uPartModel * skinMat * vec4(aPos, 1.0)).xyz;
  mat3 m3 = mat3(fullMat);
  float det = determinant(m3);
  vec3 n = abs(det) > 1e-6 ? (transpose(inverse(m3)) * aNormal) : (m3 * aNormal);
  vNormal = length(n) > 1e-6 ? normalize(n) : vec3(0.0, 1.0, 0.0);
  vec3 t = m3 * aTangent.xyz;
  vTangent = vec4(length(t) > 1e-6 ? normalize(t) : vec3(0.0), aTangent.w);
  vUv = aUv;
  vec3 tintLin = pow(max(uTint.rgb, vec3(0.0)), vec3(2.2));
  vColor = vec4(aColor.rgb * tintLin, aColor.a * uTint.a);
  vEmissive = uEmissiveMat.rgb;
  vEmBoost = 0.0;
  vMat = uEmissiveMat.w;
  vShadowPos = uLightViewProj * wp;
  vIsSkinned = 1.0;
}
`;

const GLB_SKIN_INST3D_VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec4 aColor;
layout(location = 4) in vec4 aJoints;
layout(location = 5) in vec4 aWeights;
layout(location = 9) in vec4 aTangent;
layout(location = 10) in vec4 iModel0;
layout(location = 11) in vec4 iModel1;
layout(location = 12) in vec4 iModel2;
layout(location = 13) in vec4 iModel3;
layout(location = 14) in vec4 iTint;
layout(location = 15) in vec4 iParams;

uniform mat4 uViewProj;
uniform mat4 uPartModel;
uniform mat4 uLightViewProj;
uniform sampler2D uBoneTex;
uniform int uMaxPoseRow;

out vec3 vWorldPos;
out vec3 vLocalPos;
out vec3 vNormal;
out vec4 vTangent;
out vec2 vUv;
out vec4 vColor;
out vec3 vEmissive;
out float vEmBoost;
out float vMat;
out vec4 vShadowPos;
out float vIsSkinned;

mat4 fetchBone(int boneIdx, int poseRow) {
  int bx = boneIdx * 4;
  return mat4(
    texelFetch(uBoneTex, ivec2(bx, poseRow), 0),
    texelFetch(uBoneTex, ivec2(bx + 1, poseRow), 0),
    texelFetch(uBoneTex, ivec2(bx + 2, poseRow), 0),
    texelFetch(uBoneTex, ivec2(bx + 3, poseRow), 0)
  );
}

void main() {
  int poseRow = clamp(int(floor(iParams.x + 0.5)), 0, uMaxPoseRow);
  ivec4 j = clamp(ivec4(aJoints + 0.5), ivec4(0), ivec4(31));
  float weightSum = aWeights.x + aWeights.y + aWeights.z + aWeights.w;
  mat4 skinMat = mat4(1.0);
  if (weightSum >= 0.001) {
    vec4 w = aWeights / weightSum;
    skinMat = mat4(0.0);
    if (w.x > 0.0) skinMat += w.x * fetchBone(j.x, poseRow);
    if (w.y > 0.0) skinMat += w.y * fetchBone(j.y, poseRow);
    if (w.z > 0.0) skinMat += w.z * fetchBone(j.z, poseRow);
    if (w.w > 0.0) skinMat += w.w * fetchBone(j.w, poseRow);
  }
  mat4 instModel = mat4(iModel0, iModel1, iModel2, iModel3);
  mat4 fullMat = instModel * uPartModel * skinMat;
  vec4 wp = fullMat * vec4(aPos, 1.0);
  gl_Position = uViewProj * wp;
  vWorldPos = wp.xyz;
  vLocalPos = (uPartModel * skinMat * vec4(aPos, 1.0)).xyz;
  mat3 m3 = mat3(fullMat);
  float det = determinant(m3);
  vec3 n = abs(det) > 1e-6 ? (transpose(inverse(m3)) * aNormal) : (m3 * aNormal);
  vNormal = length(n) > 1e-6 ? normalize(n) : vec3(0.0, 1.0, 0.0);
  vec3 t = m3 * aTangent.xyz;
  vTangent = vec4(length(t) > 1e-6 ? normalize(t) : vec3(0.0), aTangent.w);
  vUv = aUv;
  vec3 tintLin = pow(max(iTint.rgb, vec3(0.0)), vec3(2.2));
  vec3 col = aColor.rgb * tintLin;
  vColor = vec4(col, aColor.a * iTint.a);
  vEmissive = vec3(0.0);
  vEmBoost = iParams.y;
  vMat = iParams.z;
  vShadowPos = uLightViewProj * wp;
  vIsSkinned = 1.0;
}
`;

const DEFAULT_GLB_PRE_SAMPLE_HOOK = `
bool evalGlbPreSample(int shadingId, vec3 worldPos, vec3 localPos, vec3 N, vec2 uv, vec4 color, vec3 emissive, float time, float isSkinned, out vec4 result) {
  result = vec4(0.0);
  return false;
}
`;

const DEFAULT_GLB_CUSTOM_HOOK = `
bool evalCustomGlbShading(int shadingId, vec3 worldPos, vec3 localPos, vec3 N, vec3 V, vec3 albedo, float alpha, vec3 emissive, float ao, float metallic, float roughness, float time, float isSkinned, out vec4 result) {
  result = vec4(0.0);
  return false;
}
`;

const DEFAULT_POST_PBR_HOOK = `
vec3 evalPostPbr(int shadingId, vec3 lit, vec3 worldPos, vec3 localPos, vec3 N, vec3 V, vec3 albedo, float ao, float metallic, float roughness, float shadow, float time, float isSkinned) {
  return lit;
}
`;

function buildGlbFs(preSampleHook, customHook, postPbrHook) {
  const preHook = typeof preSampleHook === 'string' && preSampleHook.trim() ? preSampleHook : DEFAULT_GLB_PRE_SAMPLE_HOOK;
  const hook = typeof customHook === 'string' && customHook.trim() ? customHook : DEFAULT_GLB_CUSTOM_HOOK;
  const postHook = typeof postPbrHook === 'string' && postPbrHook.trim() ? postPbrHook : DEFAULT_POST_PBR_HOOK;
  return `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp samplerCube;

in vec3 vWorldPos;
in vec3 vLocalPos;
in vec3 vNormal;
in vec4 vTangent;
in vec2 vUv;
in vec4 vColor;
in vec3 vEmissive;
in float vEmBoost;
in float vMat;
in vec4 vShadowPos;
in float vIsSkinned;

uniform vec4 uCamPosTime;
uniform vec4 uKeyDirAmbient;
uniform vec3 uKeyColor;
uniform vec3 uSkyAmbientColor;
uniform vec3 uGroundAmbientColor;
uniform vec4 uFogColorDensity;
uniform vec4 uFogHeightParams;
uniform vec3 uFogHorizonColor;
uniform vec3 uEnvZenith;
uniform vec3 uEnvHorizon;
uniform vec3 uEnvNadir;
uniform float uEnvSpecStrength;
uniform vec4 uShadowParams;
uniform mat4 uFarLightViewProj;
uniform vec4 uShadowCascade;
uniform int uLightCount;
uniform vec4 uLightPosRad[32];
uniform vec4 uLightColInt[32];
uniform int uDynLightCount;
uniform vec4 uDynLightPosRad[32];
uniform vec4 uDynLightColInt[32];

uniform vec4 uBaseColor;
uniform vec3 uEmissiveFactor;
uniform vec4 uMatPbr;
uniform vec2 uNormalInfo;
uniform float uOcclusionStrength;
uniform sampler2D uBaseMap;
uniform sampler2D uMrMap;
uniform sampler2D uEmissiveMap;
uniform sampler2D uNormalMap;
uniform sampler2D uShadowMap;
uniform sampler2D uShadowMapFar;
uniform samplerCube uEnvMap;
uniform sampler2D uOcclusionMap;
uniform mat4 uInvViewProj;
uniform vec3 uKeyDirView;
uniform vec3 uCamForward;
uniform vec4 uSunScreenPos;
uniform vec4 uCustomParams[4];
uniform int uMaterialId;
uniform int uMaterialFlags;
uniform float uAlphaToCoverage;

out vec4 fragColor;

precision highp sampler2DArray;
${PATH_A_FS_UNIFORMS}

const int MAT_FLAG_MATTE = 1;
const int MAT_FLAG_FOLIAGE = 2;
const int MAT_FLAG_TRANSLUCENT = 4;
const int MAT_FLAG_TERRAIN_SPLAT = 16;
const float INV_PI = 0.31830988618;

float pow5(float x) {
  float x2 = x * x;
  return x2 * x2 * x;
}

vec3 fresnelSchlick(float cosTheta, vec3 f0) {
  return f0 + (1.0 - f0) * pow5(clamp(1.0 - cosTheta, 0.0, 1.0));
}

vec3 fresnelRough(float cosTheta, vec3 f0, float rough) {
  return f0 + (max(vec3(1.0 - rough), f0) - f0) * pow5(clamp(1.0 - cosTheta, 0.0, 1.0));
}

vec2 envBrdfApprox(float roughness, float ndv) {
  const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
  const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r = roughness * c0 + c1;
  float a004 = min(r.x * r.x, exp2(-9.28 * ndv)) * r.x + r.y;
  return vec2(-1.04, 1.04) * a004 + r.zw;
}

vec3 shadeGgx(vec3 l, vec3 radiance, vec3 n, vec3 v, vec3 diffBase, vec3 f0, float a2, float k, float gvDenom) {
  float ndl = max(dot(n, l), 0.0);
  if (ndl <= 0.0) return vec3(0.0);
  vec3 h = normalize(v + l);
  float ndh = max(dot(n, h), 0.0);
  float vdh = max(dot(v, h), 0.0);
  vec3 f = fresnelSchlick(vdh, f0);
  float dd = ndh * ndh * (a2 - 1.0) + 1.0;
  float omk = 1.0 - k;
  float dVis = (a2 * 0.25) / (max(3.14159265 * dd * dd, 1e-6) * max(gvDenom * (ndl * omk + k), 1e-5));
  return ((1.0 - f) * diffBase + dVis * f) * (radiance * ndl);
}

vec3 perturbNormal(vec3 N, vec4 tangent, vec3 wp, vec2 uv, float scale) {
  vec3 rawN = texture(uNormalMap, uv).xyz;
  vec2 nxy = rawN.xy * 2.0 - 1.0;
  float nz = rawN.z > 0.001 ? (rawN.z * 2.0 - 1.0) : sqrt(max(0.0, 1.0 - dot(nxy, nxy)));
  vec3 mapN = vec3(nxy * scale, nz);
  if (length(tangent.xyz) > 0.5) {
    vec3 T = tangent.xyz - N * dot(N, tangent.xyz);
    float tLen = length(T);
    if (tLen > 1e-5) {
      T /= tLen;
      float hand = tangent.w < 0.0 ? -1.0 : 1.0;
      vec3 B = cross(N, T) * hand;
      return normalize(mat3(T, B, N) * mapN);
    }
  }
  vec3 dp1 = dFdx(wp);
  vec3 dp2 = dFdy(wp);
  vec2 duv1 = dFdx(uv);
  vec2 duv2 = dFdy(uv);
  vec3 dp2perp = cross(dp2, N);
  vec3 dp1perp = cross(N, dp1);
  vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
  float invmax = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-8);
  mat3 TBN = mat3(T * invmax, B * invmax, N);
  return normalize(TBN * mapN);
}

float sampleCascadePcf(sampler2D smap, vec4 shadowPos, float ndl, float baseBias, out float coverage) {
  vec3 proj = shadowPos.xyz / max(shadowPos.w, 1e-5);
  proj = proj * 0.5 + 0.5;
  float edgeX = smoothstep(0.0, 0.06, proj.x) * (1.0 - smoothstep(0.94, 1.0, proj.x));
  float edgeY = smoothstep(0.0, 0.06, proj.y) * (1.0 - smoothstep(0.94, 1.0, proj.y));
  coverage = (proj.z > 0.999 || proj.z < 0.0) ? 0.0 : (edgeX * edgeY);
  if (coverage <= 0.001) return 1.0;
  float slope = clamp(sqrt(max(1.0 - ndl * ndl, 0.0)) / max(ndl, 0.08), 0.0, 6.0);
  float bias = max(baseBias * (0.45 + slope * 0.65), baseBias * 0.36);
  vec2 texel = vec2(1.0 / 2048.0);
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float depth = texture(smap, proj.xy + vec2(float(x), float(y)) * texel * 1.20).r;
      lit += (proj.z - bias <= depth) ? 1.0 : 0.0;
    }
  }
  return lit / 9.0;
}

float sampleShadowPcf(vec4 shadowPos, vec3 worldPos, vec3 N, vec3 L) {
  if (uShadowParams.y <= 0.001) return 1.0;
  float ndl = max(dot(N, L), 0.0);
  float ndlFade = smoothstep(0.01, 0.08, ndl);
  if (ndlFade <= 0.001) return 1.0 - uShadowParams.y;
  float covNear = 0.0;
  float litNear = 1.0;
  if (uShadowCascade.z <= 0.5) {
    litNear = sampleCascadePcf(uShadowMap, shadowPos, ndl, uShadowParams.x, covNear);
    if (covNear <= 0.001) return mix(1.0 - uShadowParams.y, 1.0, ndlFade);
    return mix(1.0 - uShadowParams.y, mix(1.0, litNear, uShadowParams.y * covNear), ndlFade);
  }
  float camDist = length(uCamPosTime.xyz - worldPos);
  float splitDist = max(uShadowCascade.x, 1.0);
  float blendW = max(uShadowCascade.y, 0.001);
  float blendT = smoothstep(splitDist - blendW, splitDist, camDist);
  if (blendT < 0.999) {
    litNear = sampleCascadePcf(uShadowMap, shadowPos, ndl, uShadowParams.x, covNear);
  }
  float useFar = max(blendT, 1.0 - covNear);
  float covFar = 0.0;
  float litFar = 1.0;
  if (useFar > 0.001) {
    vec4 farPos = uFarLightViewProj * vec4(worldPos, 1.0);
    litFar = sampleCascadePcf(uShadowMapFar, farPos, ndl, uShadowParams.x * 1.15, covFar);
  }
  float cov = mix(covNear, covFar, useFar);
  float lit = mix(litNear, litFar, useFar);
  if (cov <= 0.001) return mix(1.0 - uShadowParams.y, 1.0, ndlFade);
  return mix(1.0 - uShadowParams.y, mix(1.0, lit, uShadowParams.y * cov), ndlFade);
}

vec3 envRadiance(vec3 d, float rough, vec3 keyDir, vec3 keyTint) {
  vec3 col = mix(uEnvNadir, uEnvHorizon, smoothstep(-0.35, 0.15, d.y));
  col = mix(col, uEnvZenith, smoothstep(0.20, 0.85, d.y));
  float r2 = rough * rough;
  float dk = max(dot(d, keyDir), 0.0);
  col += keyTint * 0.45 * pow(dk, mix(36.0, 3.0, r2));
  return col;
}

vec3 applyFog(vec3 color, vec3 worldPos) {
  float density = uFogColorDensity.w;
  if (density <= 0.00001) return color;
  float dist = length(uCamPosTime.xyz - worldPos);
  float heightFalloff = uFogHeightParams.y;
  float maxOpacity = clamp(uFogHeightParams.z, 0.0, 1.0);
  float aerialBlend = clamp(uFogHeightParams.w, 0.0, 1.0);
  if (heightFalloff <= 0.00001 && aerialBlend <= 0.00001 && maxOpacity >= 0.999) {
    float fogFactor = clamp(1.0 - exp(-density * dist), 0.0, 1.0);
    return mix(color, uFogColorDensity.rgb, fogFactor);
  }
  float hFactor = 1.0;
  if (heightFalloff > 0.00001) {
    float baseY = uFogHeightParams.x;
    float y0 = max(uCamPosTime.y - baseY, 0.0);
    float y1 = max(worldPos.y - baseY, 0.0);
    float dy = y1 - y0;
    if (abs(dy) > 0.001) {
      hFactor = (exp(-heightFalloff * y0) - exp(-heightFalloff * y1)) / (heightFalloff * dy);
    } else {
      hFactor = exp(-heightFalloff * y1);
    }
    hFactor = clamp(hFactor, 0.0, 1.0);
  }
  float heightFog = clamp(1.0 - exp(-density * dist * hFactor), 0.0, maxOpacity);
  float aerialFactor = aerialBlend > 0.00001
    ? clamp((1.0 - exp(-density * dist * 0.45)) * aerialBlend, 0.0, maxOpacity)
    : 0.0;
  float fogFactor = clamp(max(heightFog, aerialFactor), 0.0, maxOpacity);
  float skyMix = fogFactor > 0.0001 ? clamp((aerialFactor / max(fogFactor, 0.0001)) * aerialBlend, 0.0, 1.0) : 0.0;
  vec3 fogCol = mix(uFogColorDensity.rgb, uFogHorizonColor, skyMix);
  return mix(color, fogCol, fogFactor);
}

vec3 evalDynamicLights(vec3 worldPos, vec3 normal, vec3 viewDir, vec3 albedo, float roughness, float metallic) {
  if (uDynLightCount <= 0) return vec3(0.0);
  float r = clamp(roughness, 0.08, 1.0);
  float a = r * r;
  float a2 = a * a;
  float r1 = r + 1.0;
  float k = r1 * r1 * 0.125;
  float ndv = max(dot(normal, viewDir), 0.0);
  float gvDenom = ndv * (1.0 - k) + k;
  float m = clamp(metallic, 0.0, 1.0);
  vec3 f0 = mix(vec3(0.04), albedo, m);
  vec3 diffBase = (1.0 - m) * albedo * INV_PI;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 32; i++) {
    if (i >= uDynLightCount) break;
    vec4 posRad = uDynLightPosRad[i];
    vec4 colInt = uDynLightColInt[i];
    float rad = max(posRad.w, 0.001);
    vec3 toL = posRad.xyz - worldPos;
    float dist2 = dot(toL, toL);
    if (dist2 < rad * rad) {
      float dist = sqrt(dist2);
      vec3 L = toL / max(dist, 0.0001);
      float ratio = dist / rad;
      float window = max(1.0 - ratio * ratio, 0.0);
      float atten = (window * window) / (1.0 + 0.55 * dist2);
      acc += shadeGgx(L, colInt.rgb * (colInt.w * atten * 1.85), normal, viewDir, diffBase, f0, a2, k, gvDenom);
    }
  }
  return acc;
}

${PATH_A_FS_FUNCS}
${preHook}

${hook}

${postHook}

void main() {
  int shadingId = int(floor(vMat + 0.5));
  float time = uCamPosTime.w;

  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 geoN = N;
  vec4 preOut;
  if (evalGlbPreSample(shadingId, vWorldPos, vLocalPos, N, vUv, vColor, vEmissive, time, vIsSkinned, preOut)) {
    fragColor = preOut;
    return;
  }

  vec4 baseTex = texture(uBaseMap, vUv);
  float alpha = baseTex.a * uBaseColor.a * vColor.a;
  if (uMatPbr.w > 0.0) {
    float cutoff = clamp(uMatPbr.w, 0.001, 0.999);
    float aWidth = max(fwidth(alpha), 1e-4);
    float cov = clamp((alpha - cutoff) / aWidth + 0.5, 0.0, 1.0);
    if (uAlphaToCoverage > 0.5) {
      if (cov <= 0.0001) discard;
      alpha = cov;
    } else {
      if (cov < 0.5) discard;
      alpha = 1.0;
    }
  }

  vec3 albedo = baseTex.rgb * uBaseColor.rgb * vColor.rgb;
  vec3 orm = texture(uMrMap, vUv).rgb;
  float occSample = clamp(texture(uOcclusionMap, vUv).r, 0.0, 1.0);
  float ao = mix(1.0, occSample, clamp(uOcclusionStrength, 0.0, 1.0));
  float metallic = clamp(uMatPbr.x * orm.b, 0.0, 1.0);
  float roughness = clamp(uMatPbr.y * orm.g, 0.08, 1.0);
  bool terrainOn = uTerrainTriParams.w > 0.5 && (uMaterialFlags & MAT_FLAG_TERRAIN_SPLAT) != 0;
  if (terrainOn) {
    vec3 tAlb = albedo;
    vec3 tN = N;
    float tRough = roughness;
    evalTerrainSplat(vWorldPos, geoN, vColor, tAlb, tN, tRough);
    albedo = tAlb;
    N = tN;
    roughness = tRough;
  }

  vec3 matEmissive = texture(uEmissiveMap, vUv).rgb * uEmissiveFactor;
  vec3 totalEmissive = matEmissive + vEmissive + albedo * vEmBoost;

  if (!terrainOn && uNormalInfo.x > 0.5 && uNormalInfo.y > 0.001) {
    vec4 T = gl_FrontFacing ? vTangent : vec4(-vTangent.xyz, vTangent.w);
    N = perturbNormal(N, T, vWorldPos, vUv, uNormalInfo.y);
  }
  roughness = applySpecularAa(roughness, specAaKernelA2(N, uLightingQuality.w));
  vec3 V = normalize(uCamPosTime.xyz - vWorldPos);
  float ndv = max(dot(N, V), 0.0);

  if (shadingId >= 16) {
    vec4 customOut;
    if (evalCustomGlbShading(shadingId, vWorldPos, vLocalPos, N, V, albedo, alpha, totalEmissive, ao, metallic, roughness, time, vIsSkinned, customOut)) {
      fragColor = customOut;
      return;
    }
  }

  if (shadingId == 1) {
    fragColor = vec4(applyFog(max(albedo + totalEmissive, vec3(0.0)), vWorldPos), alpha);
    return;
  }

  vec3 keyDir = length(uKeyDirAmbient.xyz) > 0.001
    ? normalize(uKeyDirAmbient.xyz)
    : normalize(vec3(-0.48, 0.78, -0.38));

  if (uMatPbr.z > 0.001) {
    float trans = clamp(uMatPbr.z, 0.0, 1.0);
    vec3 H1 = normalize(keyDir + V);
    float specSharp = pow(max(dot(N, H1), 0.0), 120.0);
    float specBroad = pow(max(dot(N, H1), 0.0), 28.0) * 0.25;
    float fres = pow(1.0 - ndv, 2.6);
    vec3 glassCol = albedo * (0.20 + 0.35 * fres)
      + uKeyColor * 0.78 * (specSharp * 2.0 + specBroad)
      + totalEmissive;
    float glassAlpha = clamp(mix(alpha, 0.16 + fres * 0.54 + specSharp * 0.75, trans), 0.0, 0.92);
    fragColor = vec4(applyFog(max(glassCol, vec3(0.0)), vWorldPos), glassAlpha);
    return;
  }

  float a = roughness * roughness;
  float a2 = a * a;
  float rough1 = roughness + 1.0;
  float k = rough1 * rough1 * 0.125;
  float gvDenom = ndv * (1.0 - k) + k;
  vec3 f0 = mix(vec3(0.04), albedo, metallic);
  vec3 diffBase = (1.0 - metallic) * albedo * INV_PI;
  float ambStrength = uKeyDirAmbient.w > 0.001 ? uKeyDirAmbient.w : 0.08;
  float shadow = sampleShadowPcf(vShadowPos, vWorldPos, geoN, keyDir);
  vec3 Nc = geoN;
  float clearcoat = clamp(max(uMatClearcoatSss.x, uLightingQuality.z * smoothstep(0.35, 0.85, geoN.y)), 0.0, 1.0);
  float ccRoughRaw = clamp(uMatClearcoatSss.x > 0.001 ? uMatClearcoatSss.y : 0.08, 0.04, 1.0);
  float ccRough = applySpecularAa(ccRoughRaw, specAaKernelA2(Nc, uLightingQuality.w));
  float ccA = ccRough * ccRough;
  float ccA2 = ccA * ccA;
  float ccK = (ccRough + 1.0) * (ccRough + 1.0) * 0.125;
  float ndvCc = max(dot(Nc, V), 0.0);
  float ccGvDenom = ndvCc * (1.0 - ccK) + ccK;
  float sss = uMatClearcoatSss.z;
  if ((uMaterialFlags & (MAT_FLAG_FOLIAGE | MAT_FLAG_TRANSLUCENT)) != 0) sss = max(sss, uLightingQuality.x);
  float sssDist = clamp(uLightingQuality.y, 0.0, 1.0);

  vec3 keyCol = uKeyColor;
  float fcSun = 0.0;
  vec3 ccSun = evalClearcoatDirect(keyDir, keyCol * shadow, Nc, V, clearcoat, ccA2, ccK, ccGvDenom, fcSun);
  vec3 total = shadeGgx(keyDir, keyCol * shadow * (1.0 - fcSun), N, V, diffBase, f0, a2, k, gvDenom) + ccSun;
  vec3 bounceDir = normalize(vec3(0.58, 0.46, 0.62));
  vec3 bounceCol = uSkyAmbientColor * 2.5;
  total += shadeGgx(bounceDir, bounceCol * mix(0.42, 1.0, shadow), N, V, diffBase, f0, a2, k, gvDenom);

  for (int i = 0; i < 32; i++) {
    if (i >= uLightCount) break;
    vec4 posRad = uLightPosRad[i];
    vec4 colInt = uLightColInt[i];
    float rad = max(posRad.w, 0.001);
    vec3 toL = posRad.xyz - vWorldPos;
    float dist2 = dot(toL, toL);
    if (dist2 < rad * rad) {
      float dist = sqrt(dist2);
      vec3 L = toL / max(dist, 0.0001);
      float ratio = dist / rad;
      float window = max(1.0 - ratio * ratio, 0.0);
      float atten = (window * window) / (1.0 + 0.55 * dist2);
      total += shadeGgx(L, colInt.rgb * (colInt.w * atten * 1.85), N, V, diffBase, f0, a2, k, gvDenom);
    }
  }
  total += evalDynamicLights(vWorldPos, N, V, albedo, roughness, metallic);
  total += evalSpotLights(vWorldPos, N, geoN, V, diffBase, f0, albedo, a2, k, gvDenom, clearcoat, ccA2, ccK, ccGvDenom, sss, sssDist);
  if (sss > 0.001) {
    total += evalSssDirect(keyDir, keyCol, N, V, albedo, sss, sssDist, mix(0.28, 1.0, shadow));
  }

  vec3 hemiAmb = mix(uGroundAmbientColor, uSkyAmbientColor, N.y * 0.5 + 0.5);
  vec3 refl = reflect(-V, N);
  vec3 fEnv = fresnelRough(ndv, f0, roughness);
  vec3 kdEnv = (1.0 - fEnv) * (1.0 - metallic);
  vec2 brdf = envBrdfApprox(roughness, ndv);
  vec3 prefiltered = textureLod(uEnvMap, refl, roughness * 4.0).rgb;
  float specAO = clamp(pow(max(ndv + ao, 1e-4), exp2(-16.0 * roughness - 1.0)) - 1.0 + ao, 0.0, 1.0);
  float matteAtten = 1.0 - 0.55 * smoothstep(0.68, 0.96, roughness);
  if ((uMaterialFlags & MAT_FLAG_MATTE) != 0) matteAtten *= 0.55;
  if ((uMaterialFlags & MAT_FLAG_FOLIAGE) != 0) matteAtten *= 0.50;
  specAO *= matteAtten;
  vec3 specEnv = prefiltered * (f0 * brdf.x + brdf.y) * specAO * mix(0.42, 1.0, shadow) * uEnvSpecStrength;
  vec3 ambient = kdEnv * albedo * hemiAmb * (ambStrength * 6.4);
  if (clearcoat > 0.001) {
    float fcEnv = (0.04 + 0.96 * pow5(clamp(1.0 - ndvCc, 0.0, 1.0))) * clearcoat;
    vec3 ccRefl = reflect(-V, Nc);
    vec3 ccPref = textureLod(uEnvMap, ccRefl, ccRough * 4.0).rgb;
    vec2 ccBrdf = envBrdfApprox(ccRough, ndvCc);
    float ccSpecAo = clamp(pow(max(ndvCc + ao, 1e-4), exp2(-16.0 * ccRough - 1.0)) - 1.0 + ao, 0.0, 1.0);
    vec3 ccEnv = ccPref * (0.04 * ccBrdf.x + ccBrdf.y) * clearcoat * ccSpecAo * mix(0.42, 1.0, shadow) * uEnvSpecStrength;
    ambient *= (1.0 - fcEnv);
    specEnv = specEnv * (1.0 - fcEnv) + ccEnv;
  }
  vec3 lit = (ambient + total) * ao + specEnv + totalEmissive;
  lit = evalPostPbr(shadingId, lit, vWorldPos, vLocalPos, N, V, albedo, ao, metallic, roughness, shadow, time, vIsSkinned);
  lit = applyFog(max(lit, vec3(0.0)), vWorldPos);
  float outAlpha = alpha;
  if (uSsrMaskParams.x > 0.5 && uAlphaToCoverage < 0.5 && alpha >= 0.999) {
    float baseGloss = smoothstep(uSsrMaskParams.y, 0.05, roughness);
    float ccGloss = clearcoat * smoothstep(uSsrMaskParams.y, 0.04, ccRough);
    outAlpha = clamp(max(baseGloss, ccGloss), 0.0, 1.0);
  }
  fragColor = vec4(lit, outAlpha);
}
`;
}

const FULLSCREEN_VS = `#version 300 es
precision highp float;
out vec2 vUv;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2(3.0, -1.0),
  vec2(-1.0, 3.0)
);
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const TERRAIN_BAKE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uSrc;
uniform float uMode;
out vec4 fragColor;
void main() {
  vec4 s = texture(uSrc, vUv);
  if (uMode < 0.5) {
    fragColor = vec4(pow(max(s.rgb, vec3(0.0)), vec3(1.0 / 2.2)), s.a);
  } else {
    fragColor = s;
  }
}
`;

const CONTACT_SHADOW_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uDepthTex;
uniform mat4 uWorldViewProj;
uniform mat4 uWorldInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uKeyDir;
uniform vec4 uContactParams;
out vec4 fragColor;

vec3 reconstructWorld(vec2 uv, float depth) {
  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wp = uWorldInvViewProj * clip;
  return wp.xyz / (abs(wp.w) > 1e-5 ? wp.w : 1.0);
}

void main() {
  ivec2 fullSize = textureSize(uDepthTex, 0);
  vec2 fullRes = vec2(fullSize);
  vec2 invRes = 1.0 / fullRes;
  ivec2 pix = clamp(ivec2(gl_FragCoord.xy), ivec2(0), fullSize - ivec2(1));
  float d0 = texelFetch(uDepthTex, pix, 0).r;
  if (d0 >= 0.9995) {
    fragColor = vec4(1.0);
    return;
  }
  vec2 uv0 = (vec2(pix) + 0.5) * invRes;
  vec3 worldPos = reconstructWorld(uv0, d0);
  float camDist = length(uCamPos - worldPos);
  float maxDist = max(uContactParams.w, 1.0);
  float distFade = 1.0 - smoothstep(maxDist * 0.72, maxDist, camDist);
  if (distFade <= 0.001) {
    fragColor = vec4(1.0);
    return;
  }
  ivec2 lTex = ivec2(max(pix.x - 1, 0), pix.y);
  ivec2 rTex = ivec2(min(pix.x + 1, fullSize.x - 1), pix.y);
  ivec2 dTex = ivec2(pix.x, max(pix.y - 1, 0));
  ivec2 uTex = ivec2(pix.x, min(pix.y + 1, fullSize.y - 1));
  float dL = texelFetch(uDepthTex, lTex, 0).r;
  float dR = texelFetch(uDepthTex, rTex, 0).r;
  float dD = texelFetch(uDepthTex, dTex, 0).r;
  float dU = texelFetch(uDepthTex, uTex, 0).r;
  vec3 pL = reconstructWorld((vec2(lTex) + 0.5) * invRes, dL);
  vec3 pR = reconstructWorld((vec2(rTex) + 0.5) * invRes, dR);
  vec3 pD = reconstructWorld((vec2(dTex) + 0.5) * invRes, dD);
  vec3 pU = reconstructWorld((vec2(uTex) + 0.5) * invRes, dU);
  vec3 ddx = abs(dR - d0) < abs(d0 - dL) ? (pR - worldPos) : (worldPos - pL);
  vec3 ddy = abs(dU - d0) < abs(d0 - dD) ? (pU - worldPos) : (worldPos - pD);
  vec3 nCross = cross(ddx, ddy);
  float nLen = length(nCross);
  if (nLen < 1e-6) {
    fragColor = vec4(1.0);
    return;
  }
  vec3 N = nCross / nLen;
  vec3 V = normalize(uCamPos - worldPos);
  if (dot(N, V) < 0.0) N = -N;
  float ndl = dot(N, uKeyDir);
  if (ndl <= 0.02) {
    fragColor = vec4(1.0);
    return;
  }
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 org = worldPos + N * (0.006 + 0.0015 * camDist);
  float rayLength = max(uContactParams.y, 0.01);
  float thickness = max(uContactParams.z, 0.001);
  float occ = 0.0;
  for (int i = 0; i < 8; i++) {
    float t = ((float(i) + 0.35 + 0.65 * jitter) / 8.0) * rayLength;
    vec3 samplePos = org + uKeyDir * t;
    vec4 proj = uWorldViewProj * vec4(samplePos, 1.0);
    if (proj.w <= 1e-4) break;
    vec2 suv = (proj.xy / proj.w) * 0.5 + 0.5;
    if (suv.x <= 0.0 || suv.x >= 1.0 || suv.y <= 0.0 || suv.y >= 1.0) break;
    float sd = textureLod(uDepthTex, suv, 0.0).r;
    if (sd >= 0.9995) continue;
    vec3 hitPos = reconstructWorld(suv, sd);
    float hitDist = length(hitPos - uCamPos);
    float rayDist = length(samplePos - uCamPos);
    float delta = rayDist - hitDist;
    if (delta > 0.008 && delta < thickness) {
      occ = max(occ, 1.0 - smoothstep(0.65 * rayLength, rayLength, t));
    }
  }
  float vis = 1.0 - occ * uContactParams.x * distFade * smoothstep(0.02, 0.15, ndl);
  fragColor = vec4(vec3(vis), 1.0);
}
`;

const VOLUMETRIC_CONE_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uDepthTex;
uniform sampler2D uSpotShadowAtlas;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec4 uSpotPosRange[8];
uniform vec4 uSpotDirInner[8];
uniform vec4 uSpotColOuter[8];
uniform vec4 uSpotVolParams[8];
uniform vec4 uSpotShadowBias;
uniform ivec4 uSpotShadowIdx;
uniform mat4 uSpotShadowVp[4];
uniform int uSpotLightCount;
out vec4 fragColor;

vec3 reconstructWorld(vec2 uv, float depth) {
  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wp = uInvViewProj * clip;
  return wp.xyz / (abs(wp.w) > 1e-5 ? wp.w : 1.0);
}

float spotShadowBiasAt(int tile) {
  if (tile == 0) return uSpotShadowBias.x;
  if (tile == 1) return uSpotShadowBias.y;
  if (tile == 2) return uSpotShadowBias.z;
  return uSpotShadowBias.w;
}

mat4 spotShadowVpAt(int tile) {
  if (tile == 0) return uSpotShadowVp[0];
  if (tile == 1) return uSpotShadowVp[1];
  if (tile == 2) return uSpotShadowVp[2];
  return uSpotShadowVp[3];
}

int spotShadowTileForIndex(int spotIdx) {
  if (uSpotShadowIdx.x == spotIdx) return 0;
  if (uSpotShadowIdx.y == spotIdx) return 1;
  if (uSpotShadowIdx.z == spotIdx) return 2;
  if (uSpotShadowIdx.w == spotIdx) return 3;
  return -1;
}

void main() {
  vec2 uv = vUv;
  float d = texture(uDepthTex, uv).r;
  vec3 worldPos = reconstructWorld(uv, d);
  vec3 toWorld = worldPos - uCamPos;
  vec3 rayDir = length(toWorld) > 1e-4 ? normalize(toWorld) : vec3(0.0, 0.0, -1.0);
  float tMax = (d >= 0.9995) ? 500.0 : length(toWorld);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 scatter = vec3(0.0);
  for (int s = 0; s < 8; s++) {
    if (s >= uSpotLightCount) break;
    vec4 volParams = uSpotVolParams[s];
    if ((int(volParams.z + 0.5) & 2) == 0) continue;
    vec4 posRange = uSpotPosRange[s];
    vec4 dirInner = uSpotDirInner[s];
    vec4 colOuter = uSpotColOuter[s];
    vec3 pos = posRange.xyz;
    float range = max(posRange.w, 0.001);
    vec3 dir = normalize(dirInner.xyz);
    float innerCos = dirInner.w;
    float outerCos = colOuter.w;
    vec3 colInt = colOuter.rgb;
    float volDensity = max(volParams.x, 0.0);
    float volAniso = clamp(volParams.y, -0.85, 0.85);
    if (volDensity <= 0.0001) continue;
    vec3 co = uCamPos - pos;
    float dv = dot(rayDir, dir);
    float cov = dot(co, dir);
    float c2 = outerCos * outerCos;
    float A = dv * dv - c2;
    float B = dv * cov - dot(rayDir, co) * c2;
    float C = cov * cov - dot(co, co) * c2;
    float t0 = 0.05;
    float t1 = tMax;
    float bS = 2.0 * dot(co, rayDir);
    float cS = dot(co, co) - range * range;
    float discS = bS * bS - 4.0 * cS;
    if (discS < 0.0) continue;
    float sqS = sqrt(discS);
    t0 = max(t0, (-bS - sqS) * 0.5);
    t1 = min(t1, (-bS + sqS) * 0.5);
    if (t1 <= t0 + 1e-3) continue;
    if (dv > 1e-6) {
      t0 = max(t0, -cov / dv);
      t1 = min(t1, (range - cov) / dv);
    } else if (dv < -1e-6) {
      t0 = max(t0, (range - cov) / dv);
      t1 = min(t1, -cov / dv);
    } else if (cov < 0.0 || cov > range) {
      continue;
    }
    if (t1 <= t0 + 1e-3) continue;
    if (abs(A) < 1e-6) {
      if (abs(B) < 1e-8) {
        if (C < 0.0) continue;
      } else {
        float r = -C / (2.0 * B);
        if (B > 0.0) t0 = max(t0, r);
        else t1 = min(t1, r);
      }
    } else {
      float disc = B * B - A * C;
      if (disc <= 0.0) {
        if (A < 0.0) continue;
      } else {
        float sq = sqrt(disc);
        float r0 = (-B - sq) / A;
        float r1 = (-B + sq) / A;
        if (r0 > r1) {
          float tmp = r0;
          r0 = r1;
          r1 = tmp;
        }
        if (A > 0.0) {
          if (t1 <= r0 || t0 >= r1) {
          } else if (t0 <= r0 && t1 <= r1) {
            t1 = r0;
          } else if (t0 >= r0 && t1 >= r1) {
            t0 = r1;
          } else if (t0 <= r0 && t1 >= r1) {
            t1 = r0;
          } else {
            continue;
          }
        } else {
          t0 = max(t0, r0);
          t1 = min(t1, r1);
        }
      }
    }
    if (t1 <= t0 + 1e-3) continue;
    float dt = (t1 - t0) / 8.0;
    float g = volAniso;
    float g2 = g * g;
    for (int k = 0; k < 8; k++) {
      float t = t0 + (float(k) + jitter) * dt;
      vec3 P = uCamPos + rayDir * t;
      vec3 toP = P - pos;
      float dist = length(toP);
      vec3 Lprop = toP / max(dist, 1e-4);
      float cone = smoothstep(outerCos, max(innerCos, outerCos + 0.001), dot(Lprop, dir));
      float ratio = dist / range;
      float atten = pow(max(1.0 - ratio * ratio, 0.0), 2.0) / (1.0 + 0.35 * dist * dist);
      float vis = 1.0;
      int tile = spotShadowTileForIndex(s);
      if (tile >= 0) {
        vec4 sp = spotShadowVpAt(tile) * vec4(P, 1.0);
        if (sp.w > 1e-4) {
          vec3 proj = (sp.xyz / sp.w) * 0.5 + 0.5;
          if (proj.x > 0.0 && proj.x < 1.0 && proj.y > 0.0 && proj.y < 1.0 && proj.z > 0.0 && proj.z < 1.0) {
            vec2 tileOrig = vec2(float(tile & 1), float(tile >> 1)) * 0.5;
            vec2 texel = vec2(1.0 / 1024.0);
            vec2 uvMin = tileOrig + texel * 1.5;
            vec2 uvMax = tileOrig + vec2(0.5) - texel * 1.5;
            vec2 suv = clamp(tileOrig + proj.xy * 0.5, uvMin, uvMax);
            float dDepth = texture(uSpotShadowAtlas, suv).r;
            float bias = spotShadowBiasAt(tile);
            vis = (proj.z - bias <= dDepth) ? 1.0 : 0.0;
          }
        }
      }
      float cosScat = dot(Lprop, -rayDir);
      float hg = (1.0 - g2) / (12.5663706 * pow(max(1.0 + g2 - 2.0 * g * cosScat, 0.02), 1.5));
      float phase = mix(0.0795775, hg, 0.75);
      scatter += colInt * (cone * atten * vis * phase * volDensity * dt);
    }
  }
  fragColor = vec4(min(scatter, vec3(6.0)), 0.0);
}
`;

const SSR_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp samplerCube;
in vec2 vUv;
uniform sampler2D uSceneTex;
uniform sampler2D uDepthTex;
uniform samplerCube uEnvMap;
uniform mat4 uWorldViewProj;
uniform mat4 uWorldInvViewProj;
uniform vec3 uCamPos;
uniform float uEnvSpecStrength;
uniform vec4 uSsrParamsA;
uniform vec4 uSsrParamsB;
out vec4 fragColor;

float pow5(float x) {
  float x2 = x * x;
  return x2 * x2 * x;
}

vec3 reconstructWorld(vec2 uv, float depth) {
  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wp = uWorldInvViewProj * clip;
  return wp.xyz / (abs(wp.w) > 1e-5 ? wp.w : 1.0);
}

void main() {
  vec4 baseSample = texture(uSceneTex, vUv);
  vec3 baseHdr = max(baseSample.rgb, vec3(0.0));
  float reflMask = baseSample.a;
  ivec2 fullSize = textureSize(uDepthTex, 0);
  vec2 fullRes = vec2(fullSize);
  vec2 invRes = 1.0 / fullRes;
  ivec2 pix = clamp(ivec2(gl_FragCoord.xy), ivec2(0), fullSize - ivec2(1));
  float d0 = texelFetch(uDepthTex, pix, 0).r;
  if (d0 >= 0.9995) {
    fragColor = vec4(baseHdr, 1.0);
    return;
  }
  vec2 uv0 = (vec2(pix) + 0.5) * invRes;
  vec3 worldPos = reconstructWorld(uv0, d0);
  ivec2 lTex = ivec2(max(pix.x - 1, 0), pix.y);
  ivec2 rTex = ivec2(min(pix.x + 1, fullSize.x - 1), pix.y);
  ivec2 dTex = ivec2(pix.x, max(pix.y - 1, 0));
  ivec2 uTex = ivec2(pix.x, min(pix.y + 1, fullSize.y - 1));
  float dL = texelFetch(uDepthTex, lTex, 0).r;
  float dR = texelFetch(uDepthTex, rTex, 0).r;
  float dD = texelFetch(uDepthTex, dTex, 0).r;
  float dU = texelFetch(uDepthTex, uTex, 0).r;
  vec3 pL = reconstructWorld((vec2(lTex) + 0.5) * invRes, dL);
  vec3 pR = reconstructWorld((vec2(rTex) + 0.5) * invRes, dR);
  vec3 pD = reconstructWorld((vec2(dTex) + 0.5) * invRes, dD);
  vec3 pU = reconstructWorld((vec2(uTex) + 0.5) * invRes, dU);
  vec3 ddx = abs(dR - d0) < abs(d0 - dL) ? (pR - worldPos) : (worldPos - pL);
  vec3 ddy = abs(dU - d0) < abs(d0 - dD) ? (pU - worldPos) : (worldPos - pD);
  vec3 nCross = cross(ddx, ddy);
  float nLen = length(nCross);
  if (nLen < 1e-6) {
    fragColor = vec4(baseHdr, 1.0);
    return;
  }
  vec3 N = nCross / nLen;
  vec3 V = normalize(uCamPos - worldPos);
  if (dot(N, V) < 0.0) N = -N;
  reflMask = max(reflMask, uSsrParamsB.z * smoothstep(0.82, 0.95, N.y));
  if (reflMask <= 0.01) {
    fragColor = vec4(baseHdr, 1.0);
    return;
  }
  vec3 R = reflect(-V, N);
  float facingFade = clamp(1.0 - max(dot(R, V), 0.0) * 1.25, 0.0, 1.0);
  if (facingFade <= 0.01) {
    fragColor = vec4(baseHdr, 1.0);
    return;
  }
  float camDist = length(uCamPos - worldPos);
  float maxDist = max(uSsrParamsA.z, 0.1);
  float thickness = max(uSsrParamsA.w, 0.01);
  int maxSteps = clamp(int(uSsrParamsB.y + 0.5), 8, 48);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float tPrev = 0.0;
  bool hit = false;
  float hitT = 0.0;
  vec2 hitUv = vUv;
  float tLo = 0.0;
  float tHi = 0.0;
  float stepScale = maxDist / pow(float(maxSteps), 1.35);
  for (int i = 1; i <= 48; i++) {
    if (i > maxSteps) break;
    float t = stepScale * pow(max(float(i) - 1.0 + jitter, 0.05), 1.35);
    vec3 sp = worldPos + N * (0.025 + 0.002 * camDist) + R * t;
    vec4 proj = uWorldViewProj * vec4(sp, 1.0);
    if (proj.w <= 1e-4) break;
    vec2 suv = (proj.xy / proj.w) * 0.5 + 0.5;
    if (suv.x <= 0.0 || suv.x >= 1.0 || suv.y <= 0.0 || suv.y >= 1.0) break;
    float sd = textureLod(uDepthTex, suv, 0.0).r;
    if (sd >= 0.9995) {
      tPrev = t;
      continue;
    }
    vec3 hitPos = reconstructWorld(suv, sd);
    float delta = length(sp - uCamPos) - length(hitPos - uCamPos);
    float stepSpan = max(t - tPrev, 0.02);
    float thick = max(thickness * (1.0 + 0.04 * length(sp - uCamPos)), stepSpan * 1.45);
    if (delta > 0.01 && delta < thick) {
      hit = true;
      tHi = t;
      tLo = tPrev;
      hitUv = suv;
      break;
    }
    tPrev = t;
  }
  if (hit) {
    for (int k = 0; k < 5; k++) {
      float tm = 0.5 * (tLo + tHi);
      vec3 sp = worldPos + N * (0.025 + 0.002 * camDist) + R * tm;
      vec4 proj = uWorldViewProj * vec4(sp, 1.0);
      if (proj.w <= 1e-4) break;
      vec2 suv = (proj.xy / proj.w) * 0.5 + 0.5;
      if (suv.x <= 0.0 || suv.x >= 1.0 || suv.y <= 0.0 || suv.y >= 1.0) break;
      float sd = textureLod(uDepthTex, suv, 0.0).r;
      float delta = -1.0;
      if (sd < 0.9995) {
        vec3 hitPos = reconstructWorld(suv, sd);
        delta = length(sp - uCamPos) - length(hitPos - uCamPos);
      }
      if (delta > 0.005) {
        hitUv = suv;
        tHi = tm;
      } else {
        tLo = tm;
      }
    }
    hitT = 0.5 * (tLo + tHi);
  }
  float border = max(uSsrParamsB.x, 0.02);
  float edgeFade = smoothstep(0.0, border, hitUv.x) * smoothstep(0.0, border, 1.0 - hitUv.x) * smoothstep(0.0, border, hitUv.y) * smoothstep(0.0, border, 1.0 - hitUv.y);
  float distFade = 1.0 - smoothstep(maxDist * 0.70, maxDist, hitT);
  float conf = hit ? (edgeFade * distFade) : 0.0;
  vec3 ssrCol = clamp(texture(uSceneTex, hitUv).rgb, vec3(0.0), vec3(16.0));
  vec3 iblEst = textureLod(uEnvMap, R, (1.0 - reflMask) * 3.0).rgb * uEnvSpecStrength;
  vec3 reflCol = mix(iblEst, ssrCol, conf);
  float fres = 0.04 + 0.96 * pow5(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0));
  float w = clamp(fres * reflMask * max(uSsrParamsA.x, 0.0) * facingFade, 0.0, 0.88);
  vec3 outHdr = mix(baseHdr, reflCol, w);
  fragColor = vec4(outHdr, 1.0);
}
`;

const DECAL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 iModel0;
layout(location = 2) in vec4 iModel1;
layout(location = 3) in vec4 iModel2;
layout(location = 4) in vec4 iModel3;
layout(location = 5) in vec4 iInv0;
layout(location = 6) in vec4 iInv1;
layout(location = 7) in vec4 iInv2;
layout(location = 8) in vec4 iInv3;
layout(location = 9) in vec4 iColor;
layout(location = 10) in vec4 iParams;
uniform mat4 uWorldViewProj;
out vec3 vWorldPos;
out vec3 vModelUp;
flat out vec4 vColor;
flat out vec4 vParams;
flat out vec4 vInv0;
flat out vec4 vInv1;
flat out vec4 vInv2;
flat out vec4 vInv3;
void main() {
  mat4 model = mat4(iModel0, iModel1, iModel2, iModel3);
  vec4 wp = model * vec4(aPos, 1.0);
  gl_Position = uWorldViewProj * wp;
  vWorldPos = wp.xyz;
  vModelUp = iModel1.xyz;
  vColor = iColor;
  vParams = iParams;
  vInv0 = iInv0;
  vInv1 = iInv1;
  vInv2 = iInv2;
  vInv3 = iInv3;
}
`;

const DECAL_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec3 vWorldPos;
in vec3 vModelUp;
flat in vec4 vColor;
flat in vec4 vParams;
flat in vec4 vInv0;
flat in vec4 vInv1;
flat in vec4 vInv2;
flat in vec4 vInv3;
uniform sampler2D uDepthTex;
uniform sampler2D uDecalTex;
uniform sampler2D uShadowMap;
uniform sampler2D uShadowMapFar;
uniform mat4 uWorldInvViewProj;
uniform mat4 uLightViewProj;
uniform mat4 uFarLightViewProj;
uniform vec4 uShadowParams;
uniform vec4 uShadowCascade;
uniform vec4 uCamPosTime;
uniform vec4 uKeyDirAmbient;
uniform vec3 uKeyColor;
uniform vec3 uSkyAmbientColor;
uniform vec3 uGroundAmbientColor;
uniform vec4 uFogColorDensity;
uniform vec4 uFogHeightParams;
uniform vec3 uFogHorizonColor;
uniform float uDecalTexPremul;
uniform float uDecalTexSrgb;
uniform float uDecalPassMode;
out vec4 fragColor;

const float INV_PI = 0.31830988618;
const int DECAL_FLAG_MULTIPLY = 1;
const int DECAL_FLAG_EMISSIVE = 2;
const int DECAL_FLAG_WRITE_WETNESS = 4;

vec3 reconstructWorld(vec2 uv, float depth) {
  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wp = uWorldInvViewProj * clip;
  return wp.xyz / (abs(wp.w) > 1e-5 ? wp.w : 1.0);
}

float sampleCascadePcf(sampler2D smap, vec4 shadowPos, float ndl, float baseBias, out float coverage) {
  vec3 proj = shadowPos.xyz / max(shadowPos.w, 1e-5);
  proj = proj * 0.5 + 0.5;
  float edgeX = smoothstep(0.0, 0.06, proj.x) * (1.0 - smoothstep(0.94, 1.0, proj.x));
  float edgeY = smoothstep(0.0, 0.06, proj.y) * (1.0 - smoothstep(0.94, 1.0, proj.y));
  coverage = (proj.z > 0.999 || proj.z < 0.0) ? 0.0 : (edgeX * edgeY);
  if (coverage <= 0.001) return 1.0;
  float slope = clamp(sqrt(max(1.0 - ndl * ndl, 0.0)) / max(ndl, 0.08), 0.0, 6.0);
  float bias = max(baseBias * (0.45 + slope * 0.65), baseBias * 0.36);
  vec2 texel = vec2(1.0 / 2048.0);
  float lit = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float depth = texture(smap, proj.xy + vec2(float(x), float(y)) * texel * 1.20).r;
      lit += (proj.z - bias <= depth) ? 1.0 : 0.0;
    }
  }
  return lit / 9.0;
}

float sampleShadowPcf(vec4 shadowPos, vec3 worldPos, vec3 N, vec3 L) {
  if (uShadowParams.y <= 0.001) return 1.0;
  float ndl = max(dot(N, L), 0.0);
  float ndlFade = smoothstep(0.01, 0.08, ndl);
  if (ndlFade <= 0.001) return 1.0 - uShadowParams.y;
  float covNear = 0.0;
  float litNear = 1.0;
  if (uShadowCascade.z <= 0.5) {
    litNear = sampleCascadePcf(uShadowMap, shadowPos, ndl, uShadowParams.x, covNear);
    if (covNear <= 0.001) return mix(1.0 - uShadowParams.y, 1.0, ndlFade);
    return mix(1.0 - uShadowParams.y, mix(1.0, litNear, uShadowParams.y * covNear), ndlFade);
  }
  float camDist = length(uCamPosTime.xyz - worldPos);
  float splitDist = max(uShadowCascade.x, 1.0);
  float blendW = max(uShadowCascade.y, 0.001);
  float blendT = smoothstep(splitDist - blendW, splitDist, camDist);
  if (blendT < 0.999) {
    litNear = sampleCascadePcf(uShadowMap, shadowPos, ndl, uShadowParams.x, covNear);
  }
  float useFar = max(blendT, 1.0 - covNear);
  float covFar = 0.0;
  float litFar = 1.0;
  if (useFar > 0.001) {
    vec4 farPos = uFarLightViewProj * vec4(worldPos, 1.0);
    litFar = sampleCascadePcf(uShadowMapFar, farPos, ndl, uShadowParams.x * 1.15, covFar);
  }
  float cov = mix(covNear, covFar, useFar);
  float lit = mix(litNear, litFar, useFar);
  if (cov <= 0.001) return mix(1.0 - uShadowParams.y, 1.0, ndlFade);
  return mix(1.0 - uShadowParams.y, mix(1.0, lit, uShadowParams.y * cov), ndlFade);
}

vec3 applyFog(vec3 color, vec3 worldPos) {
  float density = uFogColorDensity.w;
  if (density <= 0.00001) return color;
  float dist = length(uCamPosTime.xyz - worldPos);
  float heightFalloff = uFogHeightParams.y;
  float maxOpacity = clamp(uFogHeightParams.z, 0.0, 1.0);
  float aerialBlend = clamp(uFogHeightParams.w, 0.0, 1.0);
  float hFactor = 1.0;
  if (heightFalloff > 0.00001) {
    float baseY = uFogHeightParams.x;
    float y0 = max(uCamPosTime.y - baseY, 0.0);
    float y1 = max(worldPos.y - baseY, 0.0);
    float dy = y1 - y0;
    if (abs(dy) > 0.001) {
      hFactor = (exp(-heightFalloff * y0) - exp(-heightFalloff * y1)) / (heightFalloff * dy);
    } else {
      hFactor = exp(-heightFalloff * y1);
    }
    hFactor = clamp(hFactor, 0.0, 1.0);
  }
  float heightFog = clamp(1.0 - exp(-density * dist * hFactor), 0.0, maxOpacity);
  float aerialFactor = aerialBlend > 0.00001
    ? clamp((1.0 - exp(-density * dist * 0.45)) * aerialBlend, 0.0, maxOpacity)
    : 0.0;
  float fogFactor = clamp(max(heightFog, aerialFactor), 0.0, maxOpacity);
  float skyMix = fogFactor > 0.0001 ? clamp((aerialFactor / max(fogFactor, 0.0001)) * aerialBlend, 0.0, 1.0) : 0.0;
  vec3 fogCol = mix(uFogColorDensity.rgb, uFogHorizonColor, skyMix);
  return mix(color, fogCol, fogFactor);
}

void main() {
  ivec2 fullSize = textureSize(uDepthTex, 0);
  vec2 fullRes = vec2(fullSize);
  vec2 invRes = 1.0 / fullRes;
  ivec2 pix = clamp(ivec2(gl_FragCoord.xy), ivec2(0), fullSize - ivec2(1));
  float d = texelFetch(uDepthTex, pix, 0).r;
  if (d >= 0.9995) discard;
  vec2 uv0 = (vec2(pix) + 0.5) * invRes;
  vec3 worldPos = reconstructWorld(uv0, d);
  mat4 invModel = mat4(vInv0, vInv1, vInv2, vInv3);
  vec3 lp = (invModel * vec4(worldPos, 1.0)).xyz;
  if (abs(lp.x) > 0.5 || abs(lp.y) > 0.5 || abs(lp.z) > 0.5) discard;
  vec2 duv = lp.xz + 0.5;
  ivec2 lTex = ivec2(max(pix.x - 1, 0), pix.y);
  ivec2 rTex = ivec2(min(pix.x + 1, fullSize.x - 1), pix.y);
  ivec2 dTex = ivec2(pix.x, max(pix.y - 1, 0));
  ivec2 uTex = ivec2(pix.x, min(pix.y + 1, fullSize.y - 1));
  float dL = texelFetch(uDepthTex, lTex, 0).r;
  float dR = texelFetch(uDepthTex, rTex, 0).r;
  float dD = texelFetch(uDepthTex, dTex, 0).r;
  float dU = texelFetch(uDepthTex, uTex, 0).r;
  vec3 pL = reconstructWorld((vec2(lTex) + 0.5) * invRes, dL);
  vec3 pR = reconstructWorld((vec2(rTex) + 0.5) * invRes, dR);
  vec3 pD = reconstructWorld((vec2(dTex) + 0.5) * invRes, dD);
  vec3 pU = reconstructWorld((vec2(uTex) + 0.5) * invRes, dU);
  vec3 ddx = abs(dR - d) < abs(d - dL) ? (pR - worldPos) : (worldPos - pL);
  vec3 ddy = abs(dU - d) < abs(d - dD) ? (pU - worldPos) : (worldPos - pD);
  vec3 nCross = cross(ddx, ddy);
  vec3 decalUp = length(vModelUp) > 1e-5 ? normalize(vModelUp) : vec3(0.0, 1.0, 0.0);
  vec3 N = length(nCross) > 1e-6 ? normalize(nCross) : decalUp;
  vec3 V = normalize(uCamPosTime.xyz - worldPos);
  if (dot(N, V) < 0.0) N = -N;
  int flags = int(floor(vParams.w + 0.5));
  float roughness = clamp(vParams.y, 0.04, 1.0);
  float normalFade = clamp(vParams.z, 0.0, 1.0);
  float angleFade = smoothstep(normalFade * 0.5, max(normalFade, 0.05), dot(N, decalUp));
  float yFade = 1.0 - smoothstep(0.35, 0.5, abs(lp.y));
  vec4 tex = texture(uDecalTex, duv);
  if (uDecalTexPremul > 0.5 && tex.a > 0.001) tex.rgb /= tex.a;
  float alpha = tex.a * vColor.a * angleFade * yFade;
  if (alpha < 0.004) discard;
  if (uDecalPassMode > 0.5) {
    if ((flags & DECAL_FLAG_WRITE_WETNESS) == 0) discard;
    fragColor = vec4(0.0, 0.0, 0.0, clamp(1.0 - roughness, 0.0, 1.0) * alpha);
    return;
  }
  vec3 texRgb = uDecalTexSrgb > 0.5 ? tex.rgb : pow(max(tex.rgb, vec3(0.0)), vec3(2.2));
  vec3 albedo = texRgb * pow(max(vColor.rgb, vec3(0.0)), vec3(2.2));
  if ((flags & DECAL_FLAG_MULTIPLY) != 0) {
    fragColor = vec4(mix(vec3(1.0), albedo, alpha), 1.0);
    return;
  }
  if ((flags & DECAL_FLAG_EMISSIVE) != 0) {
    fragColor = vec4(applyFog(albedo, worldPos), alpha);
    return;
  }
  vec3 keyDir = length(uKeyDirAmbient.xyz) > 0.001
    ? normalize(uKeyDirAmbient.xyz)
    : normalize(vec3(-0.48, 0.78, -0.38));
  float ndl = max(dot(N, keyDir), 0.0);
  vec4 shadowPos = uLightViewProj * vec4(worldPos, 1.0);
  float shadow = sampleShadowPcf(shadowPos, worldPos, N, keyDir);
  float amb = uKeyDirAmbient.w > 0.001 ? uKeyDirAmbient.w : 0.08;
  vec3 hemi = mix(uGroundAmbientColor, uSkyAmbientColor, N.y * 0.5 + 0.5);
  vec3 lit = albedo * (uKeyColor * (ndl * shadow * INV_PI) + hemi * (amb * 6.4));
  lit = applyFog(max(lit, vec3(0.0)), worldPos);
  fragColor = vec4(lit, alpha);
}
`;

const SKYBOX_VS = `#version 300 es
precision highp float;
out vec2 vNdc;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2(3.0, -1.0),
  vec2(-1.0, 3.0)
);
void main() {
  vec2 p = POS[gl_VertexID];
  vNdc = p;
  gl_Position = vec4(p, 1.0, 1.0);
}
`;

const SKYBOX_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
uniform mat4 uInvViewProj;
uniform vec4 uCamPosTime;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyNadir;
uniform vec3 uSkySunDir;
uniform vec4 uSkySunRgbMist;
uniform vec4 uSkyExtA;
uniform vec4 uSkyExtB;
uniform float uSkyUseTex;
uniform sampler2D uSkyTex;
out vec4 fragColor;

const float SKY_PI = 3.14159265359;
float skyHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float skyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = skyHash(i);
  float b = skyHash(i + vec2(1.0, 0.0));
  float c = skyHash(i + vec2(0.0, 1.0));
  float d = skyHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float skyFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * skyNoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}
vec3 skyEquirectUv(vec3 d) {
  vec2 uv = vec2(atan(d.z, d.x) / (2.0 * SKY_PI) + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) / SKY_PI);
  return vec3(uv, 0.0);
}

vec3 skyExtColor(vec3 dir, vec3 zenithLin, vec3 horizonLin, vec3 nadirLin, vec3 sunDir, vec3 sunLin, float mist, float time) {
  float y = clamp(dir.y, -1.0, 1.0);
  float hp = max(uSkyExtA.x, 0.05);
  vec3 col = y >= 0.0
    ? mix(horizonLin, zenithLin, pow(y, hp))
    : mix(horizonLin, nadirLin, pow(-y, 0.65));
  if (uSkyUseTex > 0.5) {
    vec2 uv = skyEquirectUv(dir).xy;
    col = textureLod(uSkyTex, vec2(fract(uv.x), clamp(uv.y, 0.0, 1.0)), 0.0).rgb;
  }
  float density = clamp(uSkyExtA.z, 0.0, 1.0);
  float coverage = clamp(uSkyExtA.y, 0.0, 1.0);
  float cloudSpeed = uSkyExtA.w;
  float cloudScale = max(uSkyExtB.x, 0.05);
  float haze = clamp(uSkyExtB.y, 0.0, 1.0);
  float sunGlow = max(uSkyExtB.z, 0.0);
  if (density > 0.001 && y > 0.0) {
    vec2 cuv = dir.xz / max(y * 0.85 + 0.18, 0.08) * cloudScale * 0.35;
    cuv += vec2(time * cloudSpeed * 0.035, time * cloudSpeed * 0.017);
    float n = skyFbm(cuv);
    float n2 = skyFbm(cuv + normalize(sunDir.xz + vec2(0.0001)) * 0.22);
    float cov = smoothstep(1.0 - coverage * 0.90, 1.0 - coverage * 0.38 + 0.12, n);
    float litCloud = mix(0.62, 1.18, clamp(n2 * 1.1 + max(dot(dir, sunDir), 0.0) * 0.35, 0.0, 1.0));
    vec3 cloudCol = mix(horizonLin * 1.12 + vec3(0.05), sunLin * 1.35, pow(max(dot(dir, sunDir), 0.0), 4.0) * 0.45) * litCloud;
    col = mix(col, cloudCol, cov * density * smoothstep(0.0, 0.07, y));
  }
  if (haze > 0.001) {
    float band = exp(-max(y, 0.0) * 5.5) * (1.0 - smoothstep(0.12, 0.55, y));
    col = mix(col, mix(horizonLin, sunLin, 0.18), band * haze * 0.78);
  }
  if (mist > 0.001) {
    float az = atan(dir.z, dir.x);
    float drift = time * 0.035;
    float w1 = sin((az * 2.4 + drift) * 1.7 + sin((y * 6.5) * 1.3)) * 0.5 + 0.5;
    float w2 = sin((az * 5.2 - drift * 0.7) * 1.7 + sin((y * 11.0 + 1.4) * 1.3)) * 0.5 + 0.5;
    float cloud = smoothstep(0.32, 0.86, w1 * 0.65 + w2 * 0.35);
    float band = exp(-pow((y - 0.06) * 5.2, 2.0));
    col = mix(col, mix(horizonLin, sunLin, 0.25) * 1.12, cloud * band * mist * 0.65);
  }
  float sd = max(dot(dir, sunDir), 0.0);
  float halo = (pow(sd, 10.0) * 0.26 + pow(sd, 96.0) * 0.72) * sunGlow;
  float disc = smoothstep(0.9982, 0.9994, sd) * 2.4 * sunGlow;
  col += sunLin * (halo + disc);
  return max(col, vec3(0.0));
}

void main() {
  vec4 nearP = uInvViewProj * vec4(vNdc, -1.0, 1.0);
  vec4 farP = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 p0 = nearP.xyz / (abs(nearP.w) > 1e-5 ? nearP.w : 1.0);
  vec3 p1 = farP.xyz / (abs(farP.w) > 1e-5 ? farP.w : 1.0);
  vec3 dir = normalize(p1 - p0);
  vec3 zenithLin = pow(max(uSkyZenith, vec3(0.0)), vec3(2.2));
  vec3 horizonLin = pow(max(uSkyHorizon, vec3(0.0)), vec3(2.2));
  vec3 nadirLin = pow(max(uSkyNadir, vec3(0.0)), vec3(2.2));
  vec3 sunLin = pow(max(uSkySunRgbMist.rgb, vec3(0.0)), vec3(2.2));
  vec3 sunDir = length(uSkySunDir) > 0.001 ? normalize(uSkySunDir) : normalize(vec3(-0.4, 0.75, -0.35));
  vec3 col = skyExtColor(dir, zenithLin, horizonLin, nadirLin, sunDir, sunLin, clamp(uSkySunRgbMist.w, 0.0, 1.0), uCamPosTime.w);
  fragColor = vec4(max(col, vec3(0.0)), 0.0);
}`;

const ENV_FACE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform int uFace;
uniform vec3 uEnvZenith;
uniform vec3 uEnvHorizon;
uniform vec3 uEnvNadir;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform float uSkyExtMode;
uniform vec3 uSkyZenithLin;
uniform vec3 uSkyHorizonLin;
uniform vec3 uSkyNadirLin;
uniform vec3 uSkySunDir;
uniform vec3 uSkySunLin;
uniform float uEnvSkyMist;
uniform vec4 uSkyExtA;
uniform vec4 uSkyExtB;
uniform float uSkyUseTex;
uniform float uEnvTime;
uniform sampler2D uSkyTex;
out vec4 fragColor;

const float SKY_PI = 3.14159265359;
float skyHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float skyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = skyHash(i);
  float b = skyHash(i + vec2(1.0, 0.0));
  float c = skyHash(i + vec2(0.0, 1.0));
  float d = skyHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float skyFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * skyNoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return v;
}
vec3 skyEquirectUv(vec3 d) {
  vec2 uv = vec2(atan(d.z, d.x) / (2.0 * SKY_PI) + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) / SKY_PI);
  return vec3(uv, 0.0);
}

vec3 skyExtColor(vec3 dir, vec3 zenithLin, vec3 horizonLin, vec3 nadirLin, vec3 sunDir, vec3 sunLin, float mist, float time) {
  float y = clamp(dir.y, -1.0, 1.0);
  float hp = max(uSkyExtA.x, 0.05);
  vec3 col = y >= 0.0
    ? mix(horizonLin, zenithLin, pow(y, hp))
    : mix(horizonLin, nadirLin, pow(-y, 0.65));
  if (uSkyUseTex > 0.5) {
    vec2 uv = skyEquirectUv(dir).xy;
    col = textureLod(uSkyTex, vec2(fract(uv.x), clamp(uv.y, 0.0, 1.0)), 0.0).rgb;
  }
  float density = clamp(uSkyExtA.z, 0.0, 1.0);
  float coverage = clamp(uSkyExtA.y, 0.0, 1.0);
  float cloudSpeed = uSkyExtA.w;
  float cloudScale = max(uSkyExtB.x, 0.05);
  float haze = clamp(uSkyExtB.y, 0.0, 1.0);
  float sunGlow = max(uSkyExtB.z, 0.0);
  if (density > 0.001 && y > 0.0) {
    vec2 cuv = dir.xz / max(y * 0.85 + 0.18, 0.08) * cloudScale * 0.35;
    cuv += vec2(time * cloudSpeed * 0.035, time * cloudSpeed * 0.017);
    float n = skyFbm(cuv);
    float n2 = skyFbm(cuv + normalize(sunDir.xz + vec2(0.0001)) * 0.22);
    float cov = smoothstep(1.0 - coverage * 0.90, 1.0 - coverage * 0.38 + 0.12, n);
    float litCloud = mix(0.62, 1.18, clamp(n2 * 1.1 + max(dot(dir, sunDir), 0.0) * 0.35, 0.0, 1.0));
    vec3 cloudCol = mix(horizonLin * 1.12 + vec3(0.05), sunLin * 1.35, pow(max(dot(dir, sunDir), 0.0), 4.0) * 0.45) * litCloud;
    col = mix(col, cloudCol, cov * density * smoothstep(0.0, 0.07, y));
  }
  if (haze > 0.001) {
    float band = exp(-max(y, 0.0) * 5.5) * (1.0 - smoothstep(0.12, 0.55, y));
    col = mix(col, mix(horizonLin, sunLin, 0.18), band * haze * 0.78);
  }
  if (mist > 0.001) {
    float az = atan(dir.z, dir.x);
    float drift = time * 0.035;
    float w1 = sin((az * 2.4 + drift) * 1.7 + sin((y * 6.5) * 1.3)) * 0.5 + 0.5;
    float w2 = sin((az * 5.2 - drift * 0.7) * 1.7 + sin((y * 11.0 + 1.4) * 1.3)) * 0.5 + 0.5;
    float cloud = smoothstep(0.32, 0.86, w1 * 0.65 + w2 * 0.35);
    float band = exp(-pow((y - 0.06) * 5.2, 2.0));
    col = mix(col, mix(horizonLin, sunLin, 0.25) * 1.12, cloud * band * mist * 0.65);
  }
  float sd = max(dot(dir, sunDir), 0.0);
  float halo = (pow(sd, 10.0) * 0.26 + pow(sd, 96.0) * 0.72) * sunGlow;
  float disc = smoothstep(0.9982, 0.9994, sd) * 2.4 * sunGlow;
  col += sunLin * (halo + disc);
  return max(col, vec3(0.0));
}

vec3 cubeFaceDir(int face, vec2 p) {
  if (face == 0) return normalize(vec3(1.0, -p.y, -p.x));
  if (face == 1) return normalize(vec3(-1.0, -p.y, p.x));
  if (face == 2) return normalize(vec3(p.x, 1.0, p.y));
  if (face == 3) return normalize(vec3(p.x, -1.0, -p.y));
  if (face == 4) return normalize(vec3(p.x, -p.y, 1.0));
  return normalize(vec3(-p.x, -p.y, -1.0));
}
float envHash(float n) {
  return fract(sin(n * 127.1 + 311.7) * 43758.5453);
}
vec3 envLegacyColor(vec3 d) {
  float y = d.y;
  float az = atan(d.z, d.x);
  vec3 zenith = uEnvZenith * 2.4;
  vec3 horizon = uEnvHorizon * 2.3;
  vec3 nadir = uEnvNadir * 1.9;
  vec3 col = y >= 0.0
    ? mix(horizon, zenith, pow(clamp(y, 0.0, 1.0), 0.55))
    : mix(horizon, nadir, pow(clamp(-y, 0.0, 1.0), 0.52));
  float skyMask = smoothstep(-0.04, 0.14, y);
  float panelA = sin(az * 2.0 + 0.6) * 0.5 + 0.5;
  float panelB = sin(az * 5.0 - 1.1 + y * 3.8) * 0.5 + 0.5;
  float panelC = cos(az * 3.0 + y * 6.0 - 0.8) * 0.5 + 0.5;
  float skylight = smoothstep(0.32, 0.88, panelA * 0.50 + panelB * 0.30 + panelC * 0.20);
  float zenithWindow = smoothstep(0.28, 0.88, y);
  col = mix(col * 0.62, col * 1.75 + horizon * 0.35, skylight * skyMask);
  col += (zenith + horizon * 0.6) * zenithWindow * (0.28 + 0.45 * panelA);
  float sector = floor((az + 3.14159265) * 3.82);
  float bldgH = 0.03 + envHash(sector) * 0.16;
  float bldgH2 = 0.02 + envHash(sector * 2.0 + 13.0) * 0.10;
  float skylineH = max(bldgH, bldgH2);
  float inSkyline = smoothstep(skylineH + 0.025, skylineH - 0.02, y) * smoothstep(-0.08, 0.02, y);
  float bayGap = smoothstep(0.35, 0.72, sin(az * 12.0 + sector * 1.7) * 0.5 + 0.5);
  col = mix(col, nadir * (0.35 + 0.30 * bayGap), inSkyline * 0.82);
  float horizonRim = exp(-pow((y - skylineH) * 18.0, 2.0));
  col += horizon * horizonRim * 0.55;
  float groundMask = smoothstep(0.02, -0.14, y);
  float floorVar = 0.65 + 0.35 * sin(az * 4.0 + y * 9.0) * cos(az * 2.0 - 0.5);
  col = mix(col, nadir * (0.55 + 0.75 * floorVar), groundMask * 0.65);
  vec3 keyDir = length(uKeyDir) > 0.001 ? normalize(uKeyDir) : normalize(vec3(-0.32, 0.72, -0.62));
  float dk = max(dot(d, keyDir), 0.0);
  col += uKeyColor * (pow(dk, 160.0) * 3.6 + pow(dk, 22.0) * 0.72 + pow(dk, 5.0) * 0.16);
  vec3 fillDir = normalize(vec3(-keyDir.x, 0.35, -keyDir.z));
  float df = max(dot(d, fillDir), 0.0);
  col += horizon * pow(df, 8.0) * 0.65;
  return col;
}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  vec3 d = cubeFaceDir(uFace, p);
  vec3 col;
  if (uSkyExtMode > 0.5) {
    vec3 keyDir = length(uSkySunDir) > 0.001 ? normalize(uSkySunDir) : normalize(uKeyDir);
    col = skyExtColor(d, uSkyZenithLin, uSkyHorizonLin, uSkyNadirLin, keyDir, uSkySunLin, uEnvSkyMist, uEnvTime);
  } else {
    col = envLegacyColor(d);
  }
  fragColor = vec4(max(col, vec3(0.0)), 1.0);
}`;

const ENV_PREFILTER_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform samplerCube uEnvSrc;
uniform int uFace;
uniform float uRoughness;
out vec4 fragColor;

const float PI = 3.14159265359;

vec3 cubeFaceDir(int face, vec2 p) {
  if (face == 0) return normalize(vec3(1.0, -p.y, -p.x));
  if (face == 1) return normalize(vec3(-1.0, -p.y, p.x));
  if (face == 2) return normalize(vec3(p.x, 1.0, p.y));
  if (face == 3) return normalize(vec3(p.x, -1.0, -p.y));
  if (face == 4) return normalize(vec3(p.x, -p.y, 1.0));
  return normalize(vec3(-p.x, -p.y, -1.0));
}

float radicalInverseVdC(uint bits) {
  bits = (bits << 16u) | (bits >> 16u);
  bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
  bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
  bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
  bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
  return float(bits) * 2.3283064365386963e-10;
}

vec2 hammersley(uint i, uint n) {
  return vec2(float(i) / float(n), radicalInverseVdC(i));
}

vec3 importanceSampleGgx(vec2 xi, vec3 N, float roughness) {
  float a = roughness * roughness;
  float phi = 2.0 * PI * xi.x;
  float cosTheta = sqrt((1.0 - xi.y) / (1.0 + (a * a - 1.0) * xi.y));
  float sinTheta = sqrt(max(1.0 - cosTheta * cosTheta, 0.0));
  vec3 H = vec3(cos(phi) * sinTheta, sin(phi) * sinTheta, cosTheta);
  vec3 up = abs(N.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangent = normalize(cross(up, N));
  vec3 bitangent = cross(N, tangent);
  return normalize(tangent * H.x + bitangent * H.y + N * H.z);
}

float distributionGgx(float ndh, float roughness) {
  float a = roughness * roughness;
  float a2 = a * a;
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / max(PI * d * d, 1e-6);
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  vec3 N = cubeFaceDir(uFace, p);
  if (uRoughness <= 0.01) {
    fragColor = vec4(textureLod(uEnvSrc, N, 0.0).rgb, 1.0);
    return;
  }
  vec3 V = N;
  const uint SAMPLE_COUNT = 28u;
  float totalWeight = 0.0;
  vec3 prefiltered = vec3(0.0);
  float saTexel = 4.0 * PI / (6.0 * 128.0 * 128.0);
  for (uint i = 0u; i < SAMPLE_COUNT; i++) {
    vec2 xi = hammersley(i, SAMPLE_COUNT);
    vec3 H = importanceSampleGgx(xi, N, uRoughness);
    vec3 L = normalize(2.0 * dot(V, H) * H - V);
    float ndl = max(dot(N, L), 0.0);
    if (ndl > 0.0) {
      float ndh = max(dot(N, H), 0.0);
      float hdv = max(dot(H, V), 0.0);
      float D = distributionGgx(ndh, uRoughness);
      float pdf = max((D * ndh / max(4.0 * hdv, 1e-4)), 1e-4);
      float saSample = 1.0 / (float(SAMPLE_COUNT) * pdf + 1e-4);
      float mipLevel = clamp(0.5 * log2(saSample / saTexel), 0.0, 5.0);
      prefiltered += textureLod(uEnvSrc, L, mipLevel).rgb * ndl;
      totalWeight += ndl;
    }
  }
  fragColor = vec4(prefiltered / max(totalWeight, 1e-4), 1.0);
}
`;

const SSAO_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uDepthTex;
uniform mat4 uInvViewProj;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform vec2 uInvFullRes;
uniform vec4 uSsaoParams;
out vec4 fragColor;

vec3 reconstructWorld(vec2 uv, float depth) {
  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wp = uInvViewProj * clip;
  return wp.xyz / (abs(wp.w) > 1e-5 ? wp.w : 1.0);
}

const vec3 SSAO_KERNEL[12] = vec3[12](
  vec3( 0.14,  0.05, 0.12),
  vec3(-0.16,  0.11, 0.15),
  vec3( 0.08, -0.22, 0.16),
  vec3(-0.26, -0.14, 0.22),
  vec3( 0.34,  0.18, 0.18),
  vec3(-0.12,  0.38, 0.26),
  vec3( 0.42, -0.24, 0.24),
  vec3(-0.46,  0.08, 0.30),
  vec3( 0.20,  0.52, 0.34),
  vec3(-0.32, -0.48, 0.36),
  vec3( 0.62,  0.28, 0.28),
  vec3(-0.56,  0.42, 0.40)
);

void main() {
  ivec2 fullSize = textureSize(uDepthTex, 0);
  vec2 fullRes = vec2(fullSize);
  vec2 invRes = 1.0 / fullRes;
  ivec2 cTex = clamp(ivec2(floor(vUv * fullRes)), ivec2(0), fullSize - ivec2(1));
  vec2 uvC = (vec2(cTex) + 0.5) * invRes;
  float dC = texelFetch(uDepthTex, cTex, 0).r;
  if (dC >= 0.9995) {
    fragColor = vec4(1.0);
    return;
  }
  vec3 pC = reconstructWorld(uvC, dC);
  float camDist = length(uCamPos - pC);
  float distFade = 1.0 - smoothstep(26.0, 46.0, camDist);
  if (distFade <= 0.001) {
    fragColor = vec4(1.0);
    return;
  }
  ivec2 lTex = ivec2(max(cTex.x - 1, 0), cTex.y);
  ivec2 rTex = ivec2(min(cTex.x + 1, fullSize.x - 1), cTex.y);
  ivec2 dTex = ivec2(cTex.x, max(cTex.y - 1, 0));
  ivec2 uTex = ivec2(cTex.x, min(cTex.y + 1, fullSize.y - 1));

  float dL = texelFetch(uDepthTex, lTex, 0).r;
  float dR = texelFetch(uDepthTex, rTex, 0).r;
  float dD = texelFetch(uDepthTex, dTex, 0).r;
  float dU = texelFetch(uDepthTex, uTex, 0).r;

  vec3 pL = reconstructWorld((vec2(lTex) + 0.5) * invRes, dL);
  vec3 pR = reconstructWorld((vec2(rTex) + 0.5) * invRes, dR);
  vec3 pD = reconstructWorld((vec2(dTex) + 0.5) * invRes, dD);
  vec3 pU = reconstructWorld((vec2(uTex) + 0.5) * invRes, dU);

  vec3 ddx = abs(dR - dC) < abs(dC - dL) ? (pR - pC) : (pC - pL);
  vec3 ddy = abs(dU - dC) < abs(dC - dD) ? (pU - pC) : (pC - pD);
  vec3 nCross = cross(ddx, ddy);
  float nLen = length(nCross);
  if (nLen < 1e-6) {
    fragColor = vec4(1.0);
    return;
  }
  vec3 N = nCross / nLen;
  vec3 V = normalize(uCamPos - pC);
  if (dot(N, V) < 0.0) N = -N;

  float strength = uSsaoParams.x;
  float radius = max(uSsaoParams.y, 0.05);
  float bias = max(uSsaoParams.z, 0.002);
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float effBias = min(bias / max(ndotv, 0.2) + 0.002 * camDist, 0.40);
  vec3 sampleOrigin = pC + N * min(0.015 + 0.003 * camDist, radius * 0.15);

  float angle = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float ca = cos(angle);
  float sa = sin(angle);
  vec3 up = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 T0 = normalize(cross(up, N));
  vec3 B0 = cross(N, T0);
  vec3 T = T0 * ca + B0 * sa;
  vec3 B = -T0 * sa + B0 * ca;

  float occ = 0.0;
  for (int i = 0; i < 12; i++) {
    vec3 k = SSAO_KERNEL[i];
    vec3 samplePos = sampleOrigin + (T * k.x + B * k.y + N * k.z) * radius;
    vec4 proj = uViewProj * vec4(samplePos, 1.0);
    if (proj.w <= 1e-4) continue;
    vec2 suv = (proj.xy / proj.w) * 0.5 + 0.5;
    if (suv.x < 0.001 || suv.x > 0.999 || suv.y < 0.001 || suv.y > 0.999) continue;
    ivec2 sTex = clamp(ivec2(floor(suv * fullRes)), ivec2(0), fullSize - ivec2(1));
    if (sTex == cTex) continue;
    float occD = texelFetch(uDepthTex, sTex, 0).r;
    if (occD >= 0.9995) continue;
    vec2 snappedSuv = (vec2(sTex) + 0.5) * invRes;
    vec3 occPos = reconstructWorld(snappedSuv, occD);
    vec3 diff = occPos - sampleOrigin;
    float dist = length(diff);
    if (dist < 1e-4 || dist > radius * 1.45) continue;
    float horizon = dot(N, diff / dist);
    float rangeFade = 1.0 - smoothstep(radius * 0.35, radius * 1.45, dist);
    occ += max(0.0, horizon - effBias) * rangeFade;
  }

  float ao = clamp(1.0 - (occ / 12.0) * strength * 2.4 * distFade, 0.14, 1.0);
  fragColor = vec4(ao, ao, ao, 1.0);
}
`;

const SSAO_BLUR_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uSsaoTex;
uniform sampler2D uDepthTex;
uniform vec2 uDir;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
out vec4 fragColor;

float linearDist(vec2 uv) {
  ivec2 fullSize = textureSize(uDepthTex, 0);
  vec2 fullRes = vec2(fullSize);
  ivec2 tex = clamp(ivec2(floor(uv * fullRes)), ivec2(0), fullSize - ivec2(1));
  float d = texelFetch(uDepthTex, tex, 0).r;
  if (d >= 0.9995) return 1000.0;
  vec2 snappedUv = (vec2(tex) + 0.5) / fullRes;
  vec4 clip = vec4(snappedUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 wp = uInvViewProj * clip;
  vec3 p = wp.xyz / (abs(wp.w) > 1e-5 ? wp.w : 1.0);
  return length(p - uCamPos);
}

void main() {
  float centerAo = texture(uSsaoTex, vUv).r;
  float centerZ = linearDist(vUv);
  if (centerZ > 900.0) {
    fragColor = vec4(1.0);
    return;
  }
  const float W[4] = float[4](0.28, 0.22, 0.11, 0.03);
  float sum = centerAo * W[0];
  float wSum = W[0];
  float zScale = 2.4 / max(centerZ * 0.12, 0.08);
  for (int i = 1; i <= 3; i++) {
    vec2 off = uDir * float(i);
    vec2 uvP = clamp(vUv + off, vec2(0.0), vec2(1.0));
    vec2 uvN = clamp(vUv - off, vec2(0.0), vec2(1.0));
    float wP = W[i] * exp(-abs(linearDist(uvP) - centerZ) * zScale);
    float wN = W[i] * exp(-abs(linearDist(uvN) - centerZ) * zScale);
    sum += texture(uSsaoTex, uvP).r * wP + texture(uSsaoTex, uvN).r * wN;
    wSum += wP + wN;
  }
  float ao = sum / max(wSum, 1e-4);
  fragColor = vec4(ao, ao, ao, 1.0);
}
`;

const BLOOM_DOWN_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexelSize;
uniform float uThreshold;
uniform float uUseKaris;
out vec4 fragColor;

vec3 prefilterColor(vec3 col, float thresh) {
  col = max(col, vec3(0.0));
  float peak = max(col.r, max(col.g, col.b));
  float knee = max(thresh * 0.45, 0.05);
  float soft = clamp(peak - thresh + knee, 0.0, 2.0 * knee);
  soft = (soft * soft) / max(4.0 * knee, 1e-4);
  float contrib = max(soft, peak - thresh) / max(peak, 1e-4);
  return col * contrib;
}

float karisWeight(vec3 c) {
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return 1.0 / (1.0 + max(luma, 0.0));
}

void main() {
  vec2 ts = uTexelSize;
  vec3 a = texture(uTex, vUv + vec2(-2.0,  2.0) * ts).rgb;
  vec3 b = texture(uTex, vUv + vec2( 0.0,  2.0) * ts).rgb;
  vec3 c = texture(uTex, vUv + vec2( 2.0,  2.0) * ts).rgb;
  vec3 d = texture(uTex, vUv + vec2(-1.0,  1.0) * ts).rgb;
  vec3 e = texture(uTex, vUv + vec2( 1.0,  1.0) * ts).rgb;
  vec3 f = texture(uTex, vUv + vec2(-2.0,  0.0) * ts).rgb;
  vec3 g = texture(uTex, vUv).rgb;
  vec3 h = texture(uTex, vUv + vec2( 2.0,  0.0) * ts).rgb;
  vec3 i = texture(uTex, vUv + vec2(-1.0, -1.0) * ts).rgb;
  vec3 j = texture(uTex, vUv + vec2( 1.0, -1.0) * ts).rgb;
  vec3 k = texture(uTex, vUv + vec2(-2.0, -2.0) * ts).rgb;
  vec3 l = texture(uTex, vUv + vec2( 0.0, -2.0) * ts).rgb;
  vec3 m = texture(uTex, vUv + vec2( 2.0, -2.0) * ts).rgb;

  if (uUseKaris > 0.5) {
    vec3 g0 = prefilterColor((d + e + i + j) * 0.25, uThreshold);
    vec3 g1 = prefilterColor((a + b + f + g) * 0.25, uThreshold);
    vec3 g2 = prefilterColor((b + c + g + h) * 0.25, uThreshold);
    vec3 g3 = prefilterColor((f + g + k + l) * 0.25, uThreshold);
    vec3 g4 = prefilterColor((g + h + l + m) * 0.25, uThreshold);
    float w0 = karisWeight(g0) * 0.5;
    float w1 = karisWeight(g1) * 0.125;
    float w2 = karisWeight(g2) * 0.125;
    float w3 = karisWeight(g3) * 0.125;
    float w4 = karisWeight(g4) * 0.125;
    vec3 sum = g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4;
    fragColor = vec4(sum / max(w0 + w1 + w2 + w3 + w4, 1e-5), 1.0);
  } else {
    vec3 sum = g * 0.125;
    sum += (a + c + k + m) * 0.03125;
    sum += (b + f + h + l) * 0.0625;
    sum += (d + e + i + j) * 0.125;
    fragColor = vec4(max(sum, vec3(0.0)), 1.0);
  }
}
`;

const BLOOM_UP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexelSize;
uniform float uWeight;
out vec4 fragColor;

void main() {
  vec2 ts = uTexelSize;
  vec3 a = texture(uTex, vUv + vec2(-1.0,  1.0) * ts).rgb;
  vec3 b = texture(uTex, vUv + vec2( 0.0,  1.0) * ts).rgb;
  vec3 c = texture(uTex, vUv + vec2( 1.0,  1.0) * ts).rgb;
  vec3 d = texture(uTex, vUv + vec2(-1.0,  0.0) * ts).rgb;
  vec3 e = texture(uTex, vUv).rgb;
  vec3 f = texture(uTex, vUv + vec2( 1.0,  0.0) * ts).rgb;
  vec3 g = texture(uTex, vUv + vec2(-1.0, -1.0) * ts).rgb;
  vec3 h = texture(uTex, vUv + vec2( 0.0, -1.0) * ts).rgb;
  vec3 i = texture(uTex, vUv + vec2( 1.0, -1.0) * ts).rgb;
  vec3 sum = e * 4.0 + (b + d + f + h) * 2.0 + (a + c + g + i);
  fragColor = vec4(sum * (uWeight / 16.0), 1.0);
}
`;

const DEFAULT_POST_PROCESS_HOOK = `
vec3 evalPostProcess(vec3 color, vec2 uv, float time, vec2 resolution) {
  return color;
}
`;

function resolvePostProcessHook(postProcessHook) {
  if (typeof postProcessHook === 'string' && postProcessHook.trim()) {
    return /\bevalPostProcess\s*\(/.test(postProcessHook)
      ? postProcessHook
      : `vec3 evalPostProcess(vec3 color, vec2 uv, float time, vec2 resolution) {\n${postProcessHook}\nreturn color;\n}`;
  }
  return DEFAULT_POST_PROCESS_HOOK;
}

function buildPostFs(postProcessHook) {
  const hook = resolvePostProcessHook(postProcessHook);
  return `#version 300 es
#define GOTA_POST_3D 1
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uSceneTex;
uniform sampler2D uBloomTex;
uniform sampler2D uDepthTex;
uniform sampler2D uSsaoTex;
uniform vec2 uInvRes;
uniform vec2 uResolution;
uniform float uTime;
uniform float uExposure;
uniform float uVignette;
uniform vec4 uPostParams;
uniform vec4 uOutlineParams;
uniform vec3 uOutlineColor;
uniform vec4 uPostGrade;
uniform vec4 uPostAnalog;
uniform float uSsaoMode;
uniform int uTonemapMode;
uniform mat4 uInvViewProj;
uniform mat4 uWorldInvViewProj;
uniform mat4 uPrevViewProj;
uniform vec4 uMotionBlurParams;
uniform vec3 uKeyDirView;
uniform vec3 uCamForward;
uniform vec4 uSunScreenPos;
uniform vec4 uCustomParams[4];
out vec4 fragColor;

vec3 tonemapAces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

vec3 agxDefaultContrastApprox(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return + 15.5 * x4 * x2
         - 40.14 * x4 * x
         + 31.96 * x4
         - 6.868 * x2 * x
         + 0.4298 * x2
         + 0.1191 * x
         - 0.00232;
}

vec3 tonemapAgx(vec3 val) {
  const mat3 agxMat = mat3(
    0.842479062253094, 0.0423282422610123, 0.0423756549057051,
    0.0784335999999992, 0.878468636469772, 0.0784336,
    0.0792237451477643, 0.0791661274605434, 0.879142973793104
  );
  const mat3 agxMatInv = mat3(
    1.19687900512017, -0.0528968517574562, -0.0529716355144438,
    -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
    -0.0990297440797205, -0.0989611768448433, 1.15107367264116
  );
  const float minEv = -12.47393;
  const float maxEv = 4.026069;
  val = agxMat * max(val, vec3(1e-6));
  val = clamp(log2(val), minEv, maxEv);
  val = (val - minEv) / (maxEv - minEv);
  val = agxDefaultContrastApprox(val);
  val = agxMatInv * val;
  return clamp(val, 0.0, 1.0);
}

vec3 tonemapPbrNeutral(vec3 color) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return max(color, vec3(0.0));
  const float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return clamp(mix(color, vec3(newPeak), g), 0.0, 1.0);
}

float fastPerceptualLuma(vec3 c, float exposure) {
  float y = max(dot(c, vec3(0.299, 0.587, 0.114)) * exposure, 0.0);
  return sqrt(y / (1.0 + y));
}

float postHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

${hook}

void main() {
  float bloomStr = uPostParams.y;
  float vigStr = uPostParams.z;
  float exposure = uPostParams.w > 0.001 ? uPostParams.w : 1.0;

  vec3 bloom = texture(uBloomTex, vUv).rgb * (bloomStr * 0.52);
  vec3 rgbM = max(texture(uSceneTex, vUv).rgb, vec3(0.0));
  float lM = fastPerceptualLuma(rgbM, exposure);
  float lNW = fastPerceptualLuma(texture(uSceneTex, vUv + vec2(-1.0, -1.0) * uInvRes).rgb, exposure);
  float lNE = fastPerceptualLuma(texture(uSceneTex, vUv + vec2(1.0, -1.0) * uInvRes).rgb, exposure);
  float lSW = fastPerceptualLuma(texture(uSceneTex, vUv + vec2(-1.0, 1.0) * uInvRes).rgb, exposure);
  float lSE = fastPerceptualLuma(texture(uSceneTex, vUv + vec2(1.0, 1.0) * uInvRes).rgb, exposure);

  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));

  vec3 aaHdr = rgbM;
  if (lMax - lMin > max(0.04, lMax * 0.12)) {
    vec2 dir;
    dir.x = -((lNW + lNE) - (lSW + lSE));
    dir.y = ((lNW + lSW) - (lNE + lSE));
    float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
    dir = clamp(dir * rcpDirMin, vec2(-4.0), vec2(4.0)) * uInvRes;
    vec3 rgbA = 0.5 * (
      max(texture(uSceneTex, vUv + dir * (1.0 / 3.0 - 0.5)).rgb, vec3(0.0)) +
      max(texture(uSceneTex, vUv + dir * (2.0 / 3.0 - 0.5)).rgb, vec3(0.0))
    );
    vec3 rgbB = rgbA * 0.5 + 0.25 * (
      max(texture(uSceneTex, vUv + dir * -0.5).rgb, vec3(0.0)) +
      max(texture(uSceneTex, vUv + dir * 0.5).rgb, vec3(0.0))
    );
    float lB = fastPerceptualLuma(rgbB, exposure);
    aaHdr = (lB < lMin || lB > lMax) ? rgbA : rgbB;
  }

  if (uMotionBlurParams.x > 0.001 && uMotionBlurParams.w > 0.5) {
    float dC = texture(uDepthTex, vUv).r;
    bool isSky = dC >= 0.9995;
    vec4 clipC = vec4(vUv * 2.0 - 1.0, (isSky ? 0.9995 : dC) * 2.0 - 1.0, 1.0);
    vec4 wpC = uWorldInvViewProj * clipC;
    wpC.xyz /= (abs(wpC.w) > 1e-5 ? wpC.w : 1.0);
    vec4 prevClip = uPrevViewProj * vec4(wpC.xyz, 1.0);
    vec2 vel = vec2(0.0);
    if (prevClip.w > 1e-4) {
      vec2 prevUv = (prevClip.xy / prevClip.w) * 0.5 + 0.5;
      vel = (vUv - prevUv) * uMotionBlurParams.x;
      if (isSky) vel *= clamp(uMotionBlurParams.z, 0.0, 1.0);
    }
    vec2 velPx = vel * uResolution;
    float pxLen = length(velPx);
    if (pxLen >= 0.5) {
      float clampedPx = min(pxLen, max(uMotionBlurParams.y, 1.0));
      vel *= (clampedPx / pxLen);
      float zC = 1.0 / max(1.0 - dC, 1e-4);
      vec3 acc = rgbM;
      float wSum = 1.0;
      for (int i = 0; i < 8; i++) {
        float t = ((float(i) + 0.5) / 8.0) - 0.5;
        vec2 suv = clamp(vUv + vel * t, vec2(0.0), vec2(1.0));
        float dS = texture(uDepthTex, suv).r;
        float zS = 1.0 / max(1.0 - dS, 1e-4);
        float depthOk = isSky
          ? ((dS >= 0.9995) ? 1.0 : 0.0)
          : clamp(1.0 - abs(zS - zC) / max(zC * 0.25, 1.5), 0.0, 1.0);
        acc += max(texture(uSceneTex, suv).rgb, vec3(0.0)) * depthOk;
        wSum += depthOk;
      }
      aaHdr = acc / max(wSum, 1e-4);
    }
  }

  if (uPostAnalog.y > 0.001) {
    vec2 cDir = (vUv - 0.5) * uPostAnalog.y * uInvRes;
    vec3 hdrR = max(texture(uSceneTex, clamp(vUv + cDir, vec2(0.0), vec2(1.0))).rgb, vec3(0.0));
    vec3 hdrB = max(texture(uSceneTex, clamp(vUv - cDir, vec2(0.0), vec2(1.0))).rgb, vec3(0.0));
    aaHdr = vec3(hdrR.r, aaHdr.g, hdrB.b);
  }

  if (uSsaoMode > 0.5) {
    float vmDepth = texture(uDepthTex, vUv).r;
    if (uSsaoMode < 1.5 || vmDepth >= 0.9999) {
      float aoVal = texture(uSsaoTex, vUv).r;
      float hdrPeak = max(aaHdr.r, max(aaHdr.g, aaHdr.b));
      float emProtect = smoothstep(0.85, 2.2, hdrPeak);
      aaHdr *= mix(aoVal, 1.0, emProtect);
    }
  }

  vec3 hdrTotal = max(aaHdr + bloom, vec3(0.0)) * exposure;
  vec3 finalCol;
  if (uTonemapMode == 1) {
    finalCol = tonemapAgx(hdrTotal);
  } else if (uTonemapMode == 2) {
    finalCol = pow(tonemapPbrNeutral(hdrTotal), vec3(1.0 / 2.2));
  } else {
    finalCol = pow(tonemapAces(hdrTotal), vec3(1.0 / 2.2));
  }
  if (uOutlineParams.x > 0.001) {
    vec2 outlineStep = uInvRes * max(1.0, uResolution.y / 720.0);
    float dC = texture(uDepthTex, vUv).r;
    float dL = texture(uDepthTex, vUv + vec2(-1.0, 0.0) * outlineStep).r;
    float dR = texture(uDepthTex, vUv + vec2(1.0, 0.0) * outlineStep).r;
    float dU = texture(uDepthTex, vUv + vec2(0.0, -1.0) * outlineStep).r;
    float dD = texture(uDepthTex, vUv + vec2(0.0, 1.0) * outlineStep).r;
    float zC = 1.0 / max(1.0 - dC, 1e-4);
    float zL = 1.0 / max(1.0 - dL, 1e-4);
    float zR = 1.0 / max(1.0 - dR, 1e-4);
    float zU = 1.0 / max(1.0 - dU, 1e-4);
    float zD = 1.0 / max(1.0 - dD, 1e-4);
    float minZ = min(zC, min(min(zL, zR), min(zU, zD)));
    float edge = (abs(zL - zC) + abs(zR - zC) + abs(zU - zC) + abs(zD - zC)) / max(minZ, 1.0);
    float thresh = max(uOutlineParams.y, 0.001);
    float ink = smoothstep(thresh * 0.5, thresh * 1.5, edge) * clamp(uOutlineParams.x, 0.0, 1.0);
    finalCol = mix(finalCol, uOutlineColor, ink);
  }
  vec2 d = vUv * 2.0 - 1.0;
  float vig = 1.0 - dot(d * vec2(0.85, 0.92), d * vec2(0.85, 0.92)) * vigStr;
  finalCol *= clamp(vig, 0.35, 1.0);

  if (abs(uPostAnalog.z - 1.0) > 0.0001) {
    float luma = dot(finalCol, vec3(0.2126, 0.7152, 0.0722));
    finalCol = mix(vec3(luma), finalCol, uPostAnalog.z);
  }
  if (abs(uPostGrade.w - 1.0) > 0.0001) {
    finalCol = (finalCol - 0.5) * uPostGrade.w + 0.5;
  }
  finalCol *= uPostGrade.rgb;
  if (uPostAnalog.x > 0.0001) {
    float gn = postHash12(gl_FragCoord.xy + vec2(fract(uPostAnalog.w) * 197.3, fract(uPostAnalog.w * 1.37) * 311.7)) - 0.5;
    finalCol += vec3(gn * uPostAnalog.x);
  }

  finalCol = evalPostProcess(finalCol, vUv, uTime, uResolution);
  fragColor = vec4(clamp(finalCol, vec3(0.0), vec3(1.0)), 1.0);
}
`;
}

const UI2D_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec4 iRect;
layout(location = 1) in vec4 iUvRect;
layout(location = 2) in vec4 iColor;

uniform vec2 uViewport;

out vec2 vUv;
out vec4 vUvRect;
out vec4 vColor;

const vec2 CORNERS[4] = vec2[4](
  vec2(0.0, 0.0),
  vec2(1.0, 0.0),
  vec2(0.0, 1.0),
  vec2(1.0, 1.0)
);

void main() {
  vec2 c = CORNERS[gl_VertexID];
  vec2 px = iRect.xy + c * iRect.zw;
  vec2 ndc = vec2(
    (px.x / uViewport.x) * 2.0 - 1.0,
    1.0 - (px.y / uViewport.y) * 2.0
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
  vUv = mix(iUvRect.xy, iUvRect.zw, c);
  vUvRect = iUvRect;
  vColor = iColor;
}
`;

const UI2D_SPRITE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec4 iGeom;
layout(location = 1) in vec4 iUvRect;
layout(location = 2) in vec4 iColor;
layout(location = 3) in vec4 iXform;

uniform vec2 uViewport;

out vec2 vUv;
out vec4 vUvRect;
out vec4 vColor;

const vec2 CORNERS[4] = vec2[4](
  vec2(0.0, 0.0),
  vec2(1.0, 0.0),
  vec2(0.0, 1.0),
  vec2(1.0, 1.0)
);

void main() {
  vec2 c = CORNERS[gl_VertexID];
  vec2 local = (c - 0.5) * iGeom.zw;
  float ca = cos(iXform.x);
  float sa = sin(iXform.x);
  vec2 rot = vec2(local.x * ca - local.y * sa, local.x * sa + local.y * ca);
  vec2 px = iGeom.xy + rot;
  vec2 ndc = vec2(
    (px.x / uViewport.x) * 2.0 - 1.0,
    1.0 - (px.y / uViewport.y) * 2.0
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
  vUv = mix(iUvRect.xy, iUvRect.zw, c);
  vUvRect = iUvRect;
  vColor = iColor;
}
`;

const UI2D_FS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec4 vUvRect;
in vec4 vColor;

uniform sampler2D uTex;
uniform float uTexMode;
uniform float uTexPremul;
uniform float uMultiply;

out vec4 fragColor;

void main() {
  vec4 outCol;
  if (vUvRect.x < 0.0) {
    outCol = vec4(vColor.rgb * vColor.a, vColor.a);
  } else if (uTexMode > 1.5) {
    float dist = texture(uTex, vUv).r;
    float w = clamp(fwidth(dist) * 0.85, 0.035, 0.14);
    float a = smoothstep(0.5 - w, 0.5 + w, dist);
    if (a < 0.01) discard;
    float fa = vColor.a * a;
    outCol = vec4(vColor.rgb * fa, fa);
  } else if (uTexMode > 0.5) {
    vec4 s = texture(uTex, vUv);
    float fa = vColor.a * s.a;
    vec3 rgb = uTexPremul > 0.5 ? (s.rgb * vColor.rgb * vColor.a) : (s.rgb * vColor.rgb * fa);
    outCol = vec4(rgb, fa);
  } else {
    float mask = texture(uTex, vUv).r;
    float fa = vColor.a * mask;
    outCol = vec4(vColor.rgb * fa, fa);
  }
  if (uMultiply > 0.5) {
    float a = clamp(outCol.a, 0.0, 1.0);
    fragColor = vec4(vec3(1.0 - a) + outCol.rgb, 1.0);
  } else {
    fragColor = outCol;
  }
}
`;

const SPRITE2D_SHADOW_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec4 iPosHopW;
layout(location = 1) in vec4 iHRotPivot;
layout(location = 3) in vec4 iColor;
layout(location = 4) in vec4 iMeta;

uniform mat4 uViewProj2D;

out vec2 vLocal;
out float vAlpha;

const vec2 CORNERS[4] = vec2[4](
  vec2(-1.0, -1.0),
  vec2(1.0, -1.0),
  vec2(-1.0, 1.0),
  vec2(1.0, 1.0)
);

void main() {
  int flags = int(floor(iMeta.w + 0.5));
  if ((flags & 1) == 0 || iColor.a <= 0.001) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vLocal = vec2(2.0);
    vAlpha = 0.0;
    return;
  }
  vec2 c = CORNERS[gl_VertexID];
  float aw = abs(iPosHopW.w);
  float ah = abs(iHRotPivot.x);
  float hop = max(iPosHopW.z, 0.0);
  float shrink = clamp(1.0 - hop * 0.008, 0.45, 1.0);
  float rx = aw * 0.36 * shrink;
  float ry = ah * 0.14 * shrink;
  vec2 foot = vec2(
    iPosHopW.x + (0.5 - iHRotPivot.z) * aw,
    iPosHopW.y + (1.0 - iHRotPivot.w) * ah
  );
  vec2 wp = foot + c * vec2(rx, ry);
  gl_Position = uViewProj2D * vec4(wp, 0.0, 1.0);
  vLocal = c;
  vAlpha = 0.38 * iColor.a * clamp(1.0 - hop * 0.006, 0.35, 1.0);
}
`;

const SPRITE2D_SHADOW_FS = `#version 300 es
precision highp float;

in vec2 vLocal;
in float vAlpha;

out vec4 fragColor;

void main() {
  float d2 = dot(vLocal, vLocal);
  if (d2 >= 1.0 || vAlpha <= 0.001) discard;
  float soft = smoothstep(1.0, 0.12, d2);
  float a = vAlpha * soft;
  fragColor = vec4(vec3(0.04, 0.03, 0.06) * a, a);
}
`;

const SPRITE2D_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec4 iPosHopW;
layout(location = 1) in vec4 iHRotPivot;
layout(location = 2) in vec4 iUvRect;
layout(location = 3) in vec4 iColor;
layout(location = 4) in vec4 iMeta;

uniform mat4 uViewProj2D;
uniform vec2 uViewport2D;

out vec3 vWorldPos;
out vec2 vUv;
out vec4 vColor;
out vec3 vFlashFlagsRot;
out vec2 vFlipSign;

const vec2 CORNERS[4] = vec2[4](
  vec2(0.0, 0.0),
  vec2(1.0, 0.0),
  vec2(0.0, 1.0),
  vec2(1.0, 1.0)
);

void main() {
  vec2 c = CORNERS[gl_VertexID];
  vec2 size = vec2(iPosHopW.w, iHRotPivot.x);
  vec2 pivot = iHRotPivot.zw;
  vec2 local = (c - pivot) * size;
  float rot = iHRotPivot.y;
  vec2 rotated = local;
  if (rot != 0.0) {
    float cr = cos(rot);
    float sr = sin(rot);
    rotated = vec2(local.x * cr - local.y * sr, local.x * sr + local.y * cr);
  }
  int flags = int(floor(iMeta.w + 0.5));
  vec2 basePos = vec2(iPosHopW.x, iPosHopW.y - iPosHopW.z);
  vec2 wp = basePos + rotated;
  vec4 clipPos = uViewProj2D * vec4(wp, 0.0, 1.0);
  if ((flags & 8) != 0) {
    vec2 vp = max(uViewport2D, vec2(1.0));
    vec2 px = (clipPos.xy * 0.5 + 0.5) * vp;
    px = floor(px + 0.5);
    clipPos.xy = (px / vp) * 2.0 - 1.0;
  }
  gl_Position = clipPos;
  vWorldPos = vec3(wp, iPosHopW.z);
  bool flagFlipH = (flags & 16) != 0;
  bool flagFlipV = (flags & 32) != 0;
  bool flagTranspose = (flags & 64) != 0;
  vec2 uvC = flagTranspose ? c.yx : c;
  if (flagFlipH) uvC.x = 1.0 - uvC.x;
  if (flagFlipV) uvC.y = 1.0 - uvC.y;
  vUv = mix(iUvRect.xy, iUvRect.zw, uvC);
  vColor = iColor;
  vFlashFlagsRot = vec3(iMeta.x, iMeta.w, rot);
  float fx = (size.x < 0.0 ? -1.0 : 1.0) * (iUvRect.z < iUvRect.x ? -1.0 : 1.0) * (flagFlipH ? -1.0 : 1.0);
  float fy = (size.y < 0.0 ? -1.0 : 1.0) * (iUvRect.w < iUvRect.y ? -1.0 : 1.0) * (flagFlipV ? -1.0 : 1.0);
  vFlipSign = vec2(fx, fy);
}
`;

const DEFAULT_SPRITE2D_CUSTOM_HOOK = `
vec4 evalCustomSprite2D(vec4 color, vec2 uv, vec3 worldPos, int flags, float flash) {
  return color;
}
`;

function buildSprite2dFs(customHook) {
  let hook = DEFAULT_SPRITE2D_CUSTOM_HOOK;
  if (typeof customHook === 'string' && customHook.trim()) {
    hook = /\bevalCustomSprite2D\s*\(/.test(customHook)
      ? customHook
      : `vec4 evalCustomSprite2D(vec4 color, vec2 uv, vec3 worldPos, int flags, float flash) {\n${customHook}\nreturn color;\n}`;
  }
  return `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec2 vUv;
in vec4 vColor;
in vec3 vFlashFlagsRot;
in vec2 vFlipSign;

uniform sampler2D uTex;
uniform sampler2D uNormalTex;
uniform float uHasTex;
uniform float uHasNormalTex;
uniform float uTexPremul;
uniform float uNormalPremul;
uniform vec4 uAmbient2D;
uniform int uLight2DCount;
uniform vec4 uLight2DPosRad[32];
uniform vec4 uLight2DColInt[32];

out vec4 fragColor;
${hook}
void main() {
  vec4 tex = uHasTex > 0.5 ? texture(uTex, vUv) : vec4(1.0);
  float alpha = tex.a * vColor.a;
  if (alpha < 0.01) discard;
  vec3 premulBase = (uHasTex > 0.5 && uTexPremul > 0.5)
    ? (tex.rgb * vColor.rgb * vColor.a)
    : (tex.rgb * vColor.rgb * alpha);

  int flags = int(floor(vFlashFlagsRot.y + 0.5));
  bool isEmissive = (flags & 2) != 0;
  bool isAdditive = (flags & 4) != 0;

  vec3 col;
  if (isEmissive || isAdditive) {
    col = premulBase;
  } else {
    vec3 N = vec3(0.0, 0.0, 1.0);
    if (uHasNormalTex > 0.5) {
      vec4 nTex = texture(uNormalTex, vUv);
      if (nTex.a > 0.001) {
        vec3 nRgb = uNormalPremul > 0.5 ? (nTex.rgb / nTex.a) : nTex.rgb;
        vec3 nMap = nRgb * 2.0 - 1.0;
        nMap.xy *= vFlipSign;
        if ((flags & 64) != 0) {
          nMap.xy = nMap.yx;
        }
        if (vFlashFlagsRot.z != 0.0) {
          float cr = cos(vFlashFlagsRot.z);
          float sr = sin(vFlashFlagsRot.z);
          nMap.xy = vec2(nMap.x * cr - nMap.y * sr, nMap.x * sr + nMap.y * cr);
        }
        N = length(nMap) > 1e-5 ? normalize(nMap) : vec3(0.0, 0.0, 1.0);
      }
    }
    vec3 lit = uAmbient2D.rgb * uAmbient2D.w;
    for (int i = 0; i < 32; i++) {
      if (i >= uLight2DCount) break;
      vec4 posRad = uLight2DPosRad[i];
      vec4 colInt = uLight2DColInt[i];
      float rad = max(posRad.w, 0.001);
      vec2 dxy = posRad.xy - vWorldPos.xy;
      float d2 = dot(dxy, dxy);
      if (d2 < rad * rad) {
        float d2d = sqrt(d2);
        vec3 toL = vec3(dxy, posRad.z - vWorldPos.z);
        float len3 = length(toL);
        vec3 L = len3 > 1e-4 ? (toL / len3) : vec3(0.0, 0.0, 1.0);
        float ndl = max(dot(N, L), 0.0);
        float ratio = d2d / rad;
        float falloff = max(1.0 - ratio * ratio, 0.0);
        falloff = falloff * falloff;
        lit += colInt.rgb * (colInt.w * ndl * falloff);
      }
    }
    lit = lit / (1.0 + max(lit - vec3(1.0), vec3(0.0)) * 0.45);
    col = premulBase * lit;
  }

  float flash = clamp(vFlashFlagsRot.x, 0.0, 1.0);
  col = mix(col, vec3(alpha), flash);
  fragColor = evalCustomSprite2D(vec4(col, alpha), vUv, vWorldPos, flags, flash);
}
`;
}

function buildPost2dFs(postProcessHook) {
  const hook = resolvePostProcessHook(postProcessHook);
  return `#version 300 es
#define GOTA_POST_2D 1
precision highp float;
in vec2 vUv;
uniform sampler2D uSceneTex;
uniform sampler2D uBloomTex;
uniform vec2 uInvRes;
uniform vec2 uResolution;
uniform float uTime;
uniform float uExposure;
uniform float uVignette;
uniform vec4 uPostParams;
uniform vec4 uPostGrade;
uniform vec4 uPostAnalog;
uniform vec4 uCustomParams[4];
out vec4 fragColor;

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

float postHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

${hook}

void main() {
  float bloomStr = uPostParams.y;
  float vigStr = uPostParams.z;
  float exposure = uPostParams.w > 0.001 ? uPostParams.w : 1.0;

  vec3 bloom = texture(uBloomTex, vUv).rgb * bloomStr;
  vec3 rgb = max(texture(uSceneTex, vUv).rgb, vec3(0.0));

  if (uPostAnalog.y > 0.001) {
    vec2 cDir = (vUv - 0.5) * uPostAnalog.y * uInvRes;
    vec3 hdrR = max(texture(uSceneTex, clamp(vUv + cDir, vec2(0.0), vec2(1.0))).rgb, vec3(0.0));
    vec3 hdrB = max(texture(uSceneTex, clamp(vUv - cDir, vec2(0.0), vec2(1.0))).rgb, vec3(0.0));
    rgb = vec3(hdrR.r, rgb.g, hdrB.b);
  }

  vec3 finalCol = clamp(rgb * exposure + bloom, vec3(0.0), vec3(4.0));
  if (bloomStr > 0.001 && exposure > 1.01) {
    finalCol = pow(aces(finalCol), vec3(1.0 / 2.2));
  } else {
    finalCol = clamp(finalCol, vec3(0.0), vec3(1.0));
  }

  vec2 d = vUv * 2.0 - 1.0;
  float vig = 1.0 - dot(d * vec2(0.85, 0.92), d * vec2(0.85, 0.92)) * vigStr;
  finalCol *= clamp(vig, 0.35, 1.0);

  if (abs(uPostAnalog.z - 1.0) > 0.0001) {
    float luma = dot(finalCol, vec3(0.2126, 0.7152, 0.0722));
    finalCol = mix(vec3(luma), finalCol, uPostAnalog.z);
  }
  if (abs(uPostGrade.w - 1.0) > 0.0001) {
    finalCol = (finalCol - 0.5) * uPostGrade.w + 0.5;
  }
  finalCol *= uPostGrade.rgb;
  if (uPostAnalog.x > 0.0001) {
    float gn = postHash12(gl_FragCoord.xy + vec2(fract(uPostAnalog.w) * 197.3, fract(uPostAnalog.w * 1.37) * 311.7)) - 0.5;
    finalCol += vec3(gn * uPostAnalog.x);
  }

  finalCol = evalPostProcess(finalCol, vUv, uTime, uResolution);
  fragColor = vec4(clamp(finalCol, vec3(0.0), vec3(1.0)), 1.0);
}
`;
}

function compileShader(gl, type, source, label) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile failed (${label}): ${log}`);
  }
  return shader;
}

function linkProgram(gl, vsSrc, fsSrc, name) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc, `${name}:vs`);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc, `${name}:fs`);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link failed (${name}): ${log}`);
  }
  prog.__gotaName = name;
  return prog;
}

function queryShadowUniforms(gl, prog) {
  const pass = {
    prog,
    uLightViewProj: gl.getUniformLocation(prog, 'uLightViewProj'),
    uModel: gl.getUniformLocation(prog, 'uModel'),
    uPartModel: gl.getUniformLocation(prog, 'uPartModel'),
    uBones: gl.getUniformLocation(prog, 'uBones[0]'),
    uMaxPoseRow: gl.getUniformLocation(prog, 'uMaxPoseRow'),
    uAlphaParams: gl.getUniformLocation(prog, 'uAlphaParams'),
    uCamPosTime: gl.getUniformLocation(prog, 'uCamPosTime'),
    uWindParams: gl.getUniformLocation(prog, 'uWindParams'),
    uInstanceExt: gl.getUniformLocation(prog, 'uInstanceExt'),
    uInstanceCull: gl.getUniformLocation(prog, 'uInstanceCull'),
    shadowVersion: -1,
  };
  const bmLoc = gl.getUniformLocation(prog, 'uBaseMap');
  const btLoc = gl.getUniformLocation(prog, 'uBoneTex');
  if (bmLoc !== null || btLoc !== null) {
    gl.useProgram(prog);
    if (bmLoc !== null) gl.uniform1i(bmLoc, 0);
    if (btLoc !== null) gl.uniform1i(btLoc, 7);
    gl.useProgram(null);
  }
  return pass;
}

function invertMat4(out, m) {
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
  const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
  const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
  const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;
  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) {
    out.set(IDENTITY_MAT4);
    return false;
  }
  const inv = 1.0 / det;
  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * inv;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * inv;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * inv;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * inv;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * inv;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * inv;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * inv;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * inv;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * inv;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * inv;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * inv;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * inv;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * inv;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * inv;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * inv;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * inv;
  return true;
}

function queryLitUniforms(gl, prog) {
  const pass = {
    prog,
    uViewProj: gl.getUniformLocation(prog, 'uViewProj'),
    uModel: gl.getUniformLocation(prog, 'uModel'),
    uLightViewProj: gl.getUniformLocation(prog, 'uLightViewProj'),
    uFarLightViewProj: gl.getUniformLocation(prog, 'uFarLightViewProj'),
    uShadowParams: gl.getUniformLocation(prog, 'uShadowParams'),
    uShadowCascade: gl.getUniformLocation(prog, 'uShadowCascade'),
    uTint: gl.getUniformLocation(prog, 'uTint'),
    uEmissiveMat: gl.getUniformLocation(prog, 'uEmissiveMat'),
    uUseVertAlpha: gl.getUniformLocation(prog, 'uUseVertAlpha'),
    uHasWorldTex: gl.getUniformLocation(prog, 'uHasWorldTex'),
    uWorldTexPremul: gl.getUniformLocation(prog, 'uWorldTexPremul'),
    uCamPosTime: gl.getUniformLocation(prog, 'uCamPosTime'),
    uKeyDirAmbient: gl.getUniformLocation(prog, 'uKeyDirAmbient'),
    uKeyColor: gl.getUniformLocation(prog, 'uKeyColor'),
    uSkyAmbientColor: gl.getUniformLocation(prog, 'uSkyAmbientColor'),
    uGroundAmbientColor: gl.getUniformLocation(prog, 'uGroundAmbientColor'),
    uFogColorDensity: gl.getUniformLocation(prog, 'uFogColorDensity'),
    uFogHeightParams: gl.getUniformLocation(prog, 'uFogHeightParams'),
    uFogHorizonColor: gl.getUniformLocation(prog, 'uFogHorizonColor'),
    uEnvZenith: gl.getUniformLocation(prog, 'uEnvZenith'),
    uEnvHorizon: gl.getUniformLocation(prog, 'uEnvHorizon'),
    uEnvNadir: gl.getUniformLocation(prog, 'uEnvNadir'),
    uEnvSpecStrength: gl.getUniformLocation(prog, 'uEnvSpecStrength'),
    uLightCount: gl.getUniformLocation(prog, 'uLightCount'),
    uLightPosRad: gl.getUniformLocation(prog, 'uLightPosRad'),
    uLightColInt: gl.getUniformLocation(prog, 'uLightColInt'),
    uDynLightCount: gl.getUniformLocation(prog, 'uDynLightCount'),
    uDynLightPosRad: gl.getUniformLocation(prog, 'uDynLightPosRad'),
    uDynLightColInt: gl.getUniformLocation(prog, 'uDynLightColInt'),
    uSoftSprite: gl.getUniformLocation(prog, 'uSoftSprite'),
    uMaterialId: gl.getUniformLocation(prog, 'uMaterialId'),
    uMaterialFlags: gl.getUniformLocation(prog, 'uMaterialFlags'),
    uWorldRoughness: gl.getUniformLocation(prog, 'uWorldRoughness'),
    uWorldMetallic: gl.getUniformLocation(prog, 'uWorldMetallic'),
    uInvViewProj: gl.getUniformLocation(prog, 'uInvViewProj'),
    uKeyDirView: gl.getUniformLocation(prog, 'uKeyDirView'),
    uCamForward: gl.getUniformLocation(prog, 'uCamForward'),
    uSunScreenPos: gl.getUniformLocation(prog, 'uSunScreenPos'),
    uCustomParams: gl.getUniformLocation(prog, 'uCustomParams[0]'),
    uWindParams: gl.getUniformLocation(prog, 'uWindParams'),
    uInstanceExt: gl.getUniformLocation(prog, 'uInstanceExt'),
    uInstanceCull: gl.getUniformLocation(prog, 'uInstanceCull'),
    uAlphaToCoverage: gl.getUniformLocation(prog, 'uAlphaToCoverage'),
    uMatClearcoatSss: gl.getUniformLocation(prog, 'uMatClearcoatSss'),
    uLightingQuality: gl.getUniformLocation(prog, 'uLightingQuality'),
    uSsrMaskParams: gl.getUniformLocation(prog, 'uSsrMaskParams'),
    uTerrainUvInvScales: gl.getUniformLocation(prog, 'uTerrainUvInvScales'),
    uTerrainRoughness: gl.getUniformLocation(prog, 'uTerrainRoughness'),
    uTerrainNormalScales: gl.getUniformLocation(prog, 'uTerrainNormalScales'),
    uTerrainTriParams: gl.getUniformLocation(prog, 'uTerrainTriParams'),
    uSpotPosRange: gl.getUniformLocation(prog, 'uSpotPosRange'),
    uSpotDirInner: gl.getUniformLocation(prog, 'uSpotDirInner'),
    uSpotColOuter: gl.getUniformLocation(prog, 'uSpotColOuter'),
    uSpotShadowBias: gl.getUniformLocation(prog, 'uSpotShadowBias'),
    uSpotShadowIdx: gl.getUniformLocation(prog, 'uSpotShadowIdx'),
    uSpotShadowVp: gl.getUniformLocation(prog, 'uSpotShadowVp[0]'),
    uSpotLightCount: gl.getUniformLocation(prog, 'uSpotLightCount'),
    camVersion: -1,
    customVersion: -1,
    envVersion: -1,
    lightVersion: -1,
    dynLightVersion: -1,
    shadowVersion: -1,
    pathVersion: -1,
  };
  const smLoc = gl.getUniformLocation(prog, 'uShadowMap');
  const smFarLoc = gl.getUniformLocation(prog, 'uShadowMapFar');
  const wtLoc = gl.getUniformLocation(prog, 'uWorldTex');
  const envLoc = gl.getUniformLocation(prog, 'uEnvMap');
  const terrainAlbedoLoc = gl.getUniformLocation(prog, 'uTerrainAlbedoArray');
  const terrainNormalLoc = gl.getUniformLocation(prog, 'uTerrainNormalArray');
  const spotShadowLoc = gl.getUniformLocation(prog, 'uSpotShadowAtlas');
  if (smLoc !== null || smFarLoc !== null || wtLoc !== null || envLoc !== null || terrainAlbedoLoc !== null || terrainNormalLoc !== null || spotShadowLoc !== null) {
    gl.useProgram(prog);
    if (smLoc !== null) gl.uniform1i(smLoc, 4);
    if (smFarLoc !== null) gl.uniform1i(smFarLoc, 8);
    if (wtLoc !== null) gl.uniform1i(wtLoc, 0);
    if (envLoc !== null) gl.uniform1i(envLoc, 5);
    if (terrainAlbedoLoc !== null) gl.uniform1i(terrainAlbedoLoc, 10);
    if (terrainNormalLoc !== null) gl.uniform1i(terrainNormalLoc, 11);
    if (spotShadowLoc !== null) gl.uniform1i(spotShadowLoc, 12);
    gl.useProgram(null);
  }
  return pass;
}

function queryGlbUniforms(gl, prog) {
  const base = queryLitUniforms(gl, prog);
  base.uPartModel = gl.getUniformLocation(prog, 'uPartModel');
  base.uBaseColor = gl.getUniformLocation(prog, 'uBaseColor');
  base.uEmissiveFactor = gl.getUniformLocation(prog, 'uEmissiveFactor');
  base.uMatPbr = gl.getUniformLocation(prog, 'uMatPbr');
  base.uNormalInfo = gl.getUniformLocation(prog, 'uNormalInfo');
  base.uOcclusionStrength = gl.getUniformLocation(prog, 'uOcclusionStrength');
  base.uBones = gl.getUniformLocation(prog, 'uBones[0]');
  base.uMaxPoseRow = gl.getUniformLocation(prog, 'uMaxPoseRow');
  gl.useProgram(prog);
  gl.uniform1i(gl.getUniformLocation(prog, 'uBaseMap'), 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'uMrMap'), 1);
  gl.uniform1i(gl.getUniformLocation(prog, 'uEmissiveMap'), 2);
  gl.uniform1i(gl.getUniformLocation(prog, 'uNormalMap'), 3);
  gl.uniform1i(gl.getUniformLocation(prog, 'uShadowMap'), 4);
  const smFarLoc = gl.getUniformLocation(prog, 'uShadowMapFar');
  if (smFarLoc !== null) gl.uniform1i(smFarLoc, 8);
  const occLoc = gl.getUniformLocation(prog, 'uOcclusionMap');
  if (occLoc !== null) gl.uniform1i(occLoc, 6);
  const boneTexLoc = gl.getUniformLocation(prog, 'uBoneTex');
  if (boneTexLoc !== null) gl.uniform1i(boneTexLoc, 7);
  gl.useProgram(null);
  return base;
}

export function createGpuShell(gl, canvas, audio = null, shaders = {}, options = {}) {
  const mode2dDefault = Boolean(options && options.mode2d);
  const hasHdrFbo = Boolean(gl.getExtension('EXT_color_buffer_float'));

  const shadowStatic = queryShadowUniforms(gl, linkProgram(gl, SHADOW_STATIC_VS, SHADOW_FS, 'shadowStatic'));
  const shadowInst = queryShadowUniforms(gl, linkProgram(gl, SHADOW_INST_VS, SHADOW_FS, 'shadowInst'));
  const shadowSkin = queryShadowUniforms(gl, linkProgram(gl, SHADOW_SKIN_VS, SHADOW_FS, 'shadowSkin'));
  const shadowSkinInst = queryShadowUniforms(gl, linkProgram(gl, SHADOW_SKIN_INST_VS, SHADOW_FS, 'shadowSkinInst'));
  const shadowMaskStatic = queryShadowUniforms(gl, linkProgram(gl, SHADOW_MASK_STATIC_VS, SHADOW_MASK_FS, 'shadowMaskStatic'));
  const shadowMaskInst = queryShadowUniforms(gl, linkProgram(gl, SHADOW_MASK_INST_VS, SHADOW_MASK_FS, 'shadowMaskInst'));
  const shadowMaskSkin = queryShadowUniforms(gl, linkProgram(gl, SHADOW_MASK_SKIN_VS, SHADOW_MASK_FS, 'shadowMaskSkin'));
  const shadowMaskSkinInst = queryShadowUniforms(gl, linkProgram(gl, SHADOW_MASK_SKIN_INST_VS, SHADOW_MASK_FS, 'shadowMaskSkinInst'));

  const worldFs = buildWorldFs(shaders.worldCustomFs, shaders.postPbrHook);
  const glbFs = buildGlbFs(shaders.glbPreSampleFs, shaders.glbCustomFs, shaders.postPbrHook);

  const world3d = queryLitUniforms(gl, linkProgram(gl, WORLD3D_VS, worldFs, 'world3d'));
  const worldInst3d = queryLitUniforms(gl, linkProgram(gl, WORLD_INST3D_VS, worldFs, 'worldInst3d'));
  const glb3d = queryGlbUniforms(gl, linkProgram(gl, GLB3D_VS, glbFs, 'glb3d'));
  const glbInst3d = queryGlbUniforms(gl, linkProgram(gl, GLB_INST3D_VS, glbFs, 'glbInst3d'));
  const glbSkin3d = queryGlbUniforms(gl, linkProgram(gl, GLB_SKIN3D_VS, glbFs, 'glbSkin3d'));
  const glbSkinInst3d = queryGlbUniforms(gl, linkProgram(gl, GLB_SKIN_INST3D_VS, glbFs, 'glbSkinInst3d'));

  const skyProg = linkProgram(gl, SKYBOX_VS, SKYBOX_FS, 'skybox');
  const skyPass = {
    prog: skyProg,
    uInvViewProj: gl.getUniformLocation(skyProg, 'uInvViewProj'),
    uCamPosTime: gl.getUniformLocation(skyProg, 'uCamPosTime'),
    uSkyZenith: gl.getUniformLocation(skyProg, 'uSkyZenith'),
    uSkyHorizon: gl.getUniformLocation(skyProg, 'uSkyHorizon'),
    uSkyNadir: gl.getUniformLocation(skyProg, 'uSkyNadir'),
    uSkySunDir: gl.getUniformLocation(skyProg, 'uSkySunDir'),
    uSkySunRgbMist: gl.getUniformLocation(skyProg, 'uSkySunRgbMist'),
    uSkyExtA: gl.getUniformLocation(skyProg, 'uSkyExtA'),
    uSkyExtB: gl.getUniformLocation(skyProg, 'uSkyExtB'),
    uSkyUseTex: gl.getUniformLocation(skyProg, 'uSkyUseTex'),
    uSkyTex: gl.getUniformLocation(skyProg, 'uSkyTex'),
  };
  gl.useProgram(skyProg);
  if (skyPass.uSkyTex !== null) gl.uniform1i(skyPass.uSkyTex, 9);

  const envFaceProg = linkProgram(gl, FULLSCREEN_VS, ENV_FACE_FS, 'envFace');
  const envFacePass = {
    prog: envFaceProg,
    uFace: gl.getUniformLocation(envFaceProg, 'uFace'),
    uEnvZenith: gl.getUniformLocation(envFaceProg, 'uEnvZenith'),
    uEnvHorizon: gl.getUniformLocation(envFaceProg, 'uEnvHorizon'),
    uEnvNadir: gl.getUniformLocation(envFaceProg, 'uEnvNadir'),
    uKeyDir: gl.getUniformLocation(envFaceProg, 'uKeyDir'),
    uKeyColor: gl.getUniformLocation(envFaceProg, 'uKeyColor'),
    uSkyExtMode: gl.getUniformLocation(envFaceProg, 'uSkyExtMode'),
    uSkyZenithLin: gl.getUniformLocation(envFaceProg, 'uSkyZenithLin'),
    uSkyHorizonLin: gl.getUniformLocation(envFaceProg, 'uSkyHorizonLin'),
    uSkyNadirLin: gl.getUniformLocation(envFaceProg, 'uSkyNadirLin'),
    uSkySunDir: gl.getUniformLocation(envFaceProg, 'uSkySunDir'),
    uSkySunLin: gl.getUniformLocation(envFaceProg, 'uSkySunLin'),
    uEnvSkyMist: gl.getUniformLocation(envFaceProg, 'uEnvSkyMist'),
    uSkyExtA: gl.getUniformLocation(envFaceProg, 'uSkyExtA'),
    uSkyExtB: gl.getUniformLocation(envFaceProg, 'uSkyExtB'),
    uSkyUseTex: gl.getUniformLocation(envFaceProg, 'uSkyUseTex'),
    uEnvTime: gl.getUniformLocation(envFaceProg, 'uEnvTime'),
    uSkyTex: gl.getUniformLocation(envFaceProg, 'uSkyTex'),
  };
  gl.useProgram(envFaceProg);
  if (envFacePass.uSkyTex !== null) gl.uniform1i(envFacePass.uSkyTex, 9);

  const envPrefilterProg = linkProgram(gl, FULLSCREEN_VS, ENV_PREFILTER_FS, 'envPrefilter');
  const envPrefilterPass = {
    prog: envPrefilterProg,
    uEnvSrc: gl.getUniformLocation(envPrefilterProg, 'uEnvSrc'),
    uFace: gl.getUniformLocation(envPrefilterProg, 'uFace'),
    uRoughness: gl.getUniformLocation(envPrefilterProg, 'uRoughness'),
  };
  gl.useProgram(envPrefilterProg);
  gl.uniform1i(envPrefilterPass.uEnvSrc, 0);

  const ssaoProg = linkProgram(gl, FULLSCREEN_VS, SSAO_FS, 'ssao');
  const ssaoPass = {
    prog: ssaoProg,
    uDepthTex: gl.getUniformLocation(ssaoProg, 'uDepthTex'),
    uInvViewProj: gl.getUniformLocation(ssaoProg, 'uInvViewProj'),
    uViewProj: gl.getUniformLocation(ssaoProg, 'uViewProj'),
    uCamPos: gl.getUniformLocation(ssaoProg, 'uCamPos'),
    uInvFullRes: gl.getUniformLocation(ssaoProg, 'uInvFullRes'),
    uSsaoParams: gl.getUniformLocation(ssaoProg, 'uSsaoParams'),
  };
  gl.useProgram(ssaoProg);
  gl.uniform1i(ssaoPass.uDepthTex, 0);

  const ssaoBlurProg = linkProgram(gl, FULLSCREEN_VS, SSAO_BLUR_FS, 'ssaoBlur');
  const ssaoBlurPass = {
    prog: ssaoBlurProg,
    uSsaoTex: gl.getUniformLocation(ssaoBlurProg, 'uSsaoTex'),
    uDepthTex: gl.getUniformLocation(ssaoBlurProg, 'uDepthTex'),
    uDir: gl.getUniformLocation(ssaoBlurProg, 'uDir'),
    uInvViewProj: gl.getUniformLocation(ssaoBlurProg, 'uInvViewProj'),
    uCamPos: gl.getUniformLocation(ssaoBlurProg, 'uCamPos'),
  };
  gl.useProgram(ssaoBlurProg);
  gl.uniform1i(ssaoBlurPass.uSsaoTex, 0);
  gl.uniform1i(ssaoBlurPass.uDepthTex, 1);

  const bloomDownProg = linkProgram(gl, FULLSCREEN_VS, BLOOM_DOWN_FS, 'bloomDown');
  const bloomDown = {
    prog: bloomDownProg,
    uTex: gl.getUniformLocation(bloomDownProg, 'uTex'),
    uTexelSize: gl.getUniformLocation(bloomDownProg, 'uTexelSize'),
    uThreshold: gl.getUniformLocation(bloomDownProg, 'uThreshold'),
    uUseKaris: gl.getUniformLocation(bloomDownProg, 'uUseKaris'),
  };
  gl.useProgram(bloomDownProg);
  gl.uniform1i(bloomDown.uTex, 0);

  const bloomUpProg = linkProgram(gl, FULLSCREEN_VS, BLOOM_UP_FS, 'bloomUp');
  const bloomUp = {
    prog: bloomUpProg,
    uTex: gl.getUniformLocation(bloomUpProg, 'uTex'),
    uTexelSize: gl.getUniformLocation(bloomUpProg, 'uTexelSize'),
    uWeight: gl.getUniformLocation(bloomUpProg, 'uWeight'),
  };
  gl.useProgram(bloomUpProg);
  gl.uniform1i(bloomUp.uTex, 0);

  const postProg = linkProgram(gl, FULLSCREEN_VS, buildPostFs(shaders.postProcessFs), 'postComposite');
  const postPass = {
    prog: postProg,
    uSceneTex: gl.getUniformLocation(postProg, 'uSceneTex'),
    uBloomTex: gl.getUniformLocation(postProg, 'uBloomTex'),
    uDepthTex: gl.getUniformLocation(postProg, 'uDepthTex'),
    uSsaoTex: gl.getUniformLocation(postProg, 'uSsaoTex'),
    uInvRes: gl.getUniformLocation(postProg, 'uInvRes'),
    uResolution: gl.getUniformLocation(postProg, 'uResolution'),
    uTime: gl.getUniformLocation(postProg, 'uTime'),
    uExposure: gl.getUniformLocation(postProg, 'uExposure'),
    uVignette: gl.getUniformLocation(postProg, 'uVignette'),
    uPostParams: gl.getUniformLocation(postProg, 'uPostParams'),
    uOutlineParams: gl.getUniformLocation(postProg, 'uOutlineParams'),
    uOutlineColor: gl.getUniformLocation(postProg, 'uOutlineColor'),
    uPostGrade: gl.getUniformLocation(postProg, 'uPostGrade'),
    uPostAnalog: gl.getUniformLocation(postProg, 'uPostAnalog'),
    uSsaoMode: gl.getUniformLocation(postProg, 'uSsaoMode'),
    uTonemapMode: gl.getUniformLocation(postProg, 'uTonemapMode'),
    uInvViewProj: gl.getUniformLocation(postProg, 'uInvViewProj'),
    uWorldInvViewProj: gl.getUniformLocation(postProg, 'uWorldInvViewProj'),
    uPrevViewProj: gl.getUniformLocation(postProg, 'uPrevViewProj'),
    uMotionBlurParams: gl.getUniformLocation(postProg, 'uMotionBlurParams'),
    uKeyDirView: gl.getUniformLocation(postProg, 'uKeyDirView'),
    uCamForward: gl.getUniformLocation(postProg, 'uCamForward'),
    uSunScreenPos: gl.getUniformLocation(postProg, 'uSunScreenPos'),
    uCustomParams: gl.getUniformLocation(postProg, 'uCustomParams[0]'),
  };
  gl.useProgram(postProg);
  gl.uniform1i(postPass.uSceneTex, 0);
  gl.uniform1i(postPass.uBloomTex, 1);
  gl.uniform1i(postPass.uDepthTex, 2);
  if (postPass.uSsaoTex !== null) gl.uniform1i(postPass.uSsaoTex, 3);

  const uiProg = linkProgram(gl, UI2D_VS, UI2D_FS, 'ui2d');
  const ui2d = {
    prog: uiProg,
    uViewport: gl.getUniformLocation(uiProg, 'uViewport'),
    uTex: gl.getUniformLocation(uiProg, 'uTex'),
    uTexMode: gl.getUniformLocation(uiProg, 'uTexMode'),
    uTexPremul: gl.getUniformLocation(uiProg, 'uTexPremul'),
    uMultiply: gl.getUniformLocation(uiProg, 'uMultiply'),
  };
  gl.useProgram(ui2d.prog);
  gl.uniform1i(ui2d.uTex, 0);

  const uiSpriteProg = linkProgram(gl, UI2D_SPRITE_VS, UI2D_FS, 'uiSprites');
  const uiSprites = {
    prog: uiSpriteProg,
    uViewport: gl.getUniformLocation(uiSpriteProg, 'uViewport'),
    uTex: gl.getUniformLocation(uiSpriteProg, 'uTex'),
    uTexMode: gl.getUniformLocation(uiSpriteProg, 'uTexMode'),
    uTexPremul: gl.getUniformLocation(uiSpriteProg, 'uTexPremul'),
    uMultiply: gl.getUniformLocation(uiSpriteProg, 'uMultiply'),
  };
  gl.useProgram(uiSprites.prog);
  gl.uniform1i(uiSprites.uTex, 0);

  const sprite2dShadowProg = linkProgram(gl, SPRITE2D_SHADOW_VS, SPRITE2D_SHADOW_FS, 'sprite2dShadow');
  const sprite2dShadow = {
    prog: sprite2dShadowProg,
    uViewProj2D: gl.getUniformLocation(sprite2dShadowProg, 'uViewProj2D'),
  };

  const sprite2dProg = linkProgram(gl, SPRITE2D_VS, buildSprite2dFs(shaders.sprite2dCustomFs), 'sprite2d');
  const sprite2d = {
    prog: sprite2dProg,
    uViewProj2D: gl.getUniformLocation(sprite2dProg, 'uViewProj2D'),
    uViewport2D: gl.getUniformLocation(sprite2dProg, 'uViewport2D'),
    uTex: gl.getUniformLocation(sprite2dProg, 'uTex'),
    uNormalTex: gl.getUniformLocation(sprite2dProg, 'uNormalTex'),
    uHasTex: gl.getUniformLocation(sprite2dProg, 'uHasTex'),
    uHasNormalTex: gl.getUniformLocation(sprite2dProg, 'uHasNormalTex'),
    uTexPremul: gl.getUniformLocation(sprite2dProg, 'uTexPremul'),
    uNormalPremul: gl.getUniformLocation(sprite2dProg, 'uNormalPremul'),
    uAmbient2D: gl.getUniformLocation(sprite2dProg, 'uAmbient2D'),
    uLight2DCount: gl.getUniformLocation(sprite2dProg, 'uLight2DCount'),
    uLight2DPosRad: gl.getUniformLocation(sprite2dProg, 'uLight2DPosRad'),
    uLight2DColInt: gl.getUniformLocation(sprite2dProg, 'uLight2DColInt'),
  };
  gl.useProgram(sprite2d.prog);
  gl.uniform1i(sprite2d.uTex, 0);
  gl.uniform1i(sprite2d.uNormalTex, 1);

  let post2dPass = null;
  function getPost2dPass() {
    if (post2dPass) return post2dPass;
    const post2dProg = linkProgram(gl, FULLSCREEN_VS, buildPost2dFs(shaders.postProcessFs), 'post2d');
    post2dPass = {
      prog: post2dProg,
      uSceneTex: gl.getUniformLocation(post2dProg, 'uSceneTex'),
      uBloomTex: gl.getUniformLocation(post2dProg, 'uBloomTex'),
      uInvRes: gl.getUniformLocation(post2dProg, 'uInvRes'),
      uResolution: gl.getUniformLocation(post2dProg, 'uResolution'),
      uTime: gl.getUniformLocation(post2dProg, 'uTime'),
      uExposure: gl.getUniformLocation(post2dProg, 'uExposure'),
      uVignette: gl.getUniformLocation(post2dProg, 'uVignette'),
      uPostParams: gl.getUniformLocation(post2dProg, 'uPostParams'),
      uPostGrade: gl.getUniformLocation(post2dProg, 'uPostGrade'),
      uPostAnalog: gl.getUniformLocation(post2dProg, 'uPostAnalog'),
      uCustomParams: gl.getUniformLocation(post2dProg, 'uCustomParams[0]'),
    };
    gl.useProgram(post2dPass.prog);
    gl.uniform1i(post2dPass.uSceneTex, 0);
    gl.uniform1i(post2dPass.uBloomTex, 1);
    gl.useProgram(null);
    return post2dPass;
  }
  gl.useProgram(null);

  const emptyVao = gl.createVertexArray();
  const fallbacks = createFallbackTextures(gl);

  const fallbackTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, fallbackTex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const shadowTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE4);
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);

  const shadowFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const shadowFarDummyTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE8);
  gl.bindTexture(gl.TEXTURE_2D, shadowFarDummyTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1, 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);

  function createTerrainFallbackArray(rgba) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const bytes = new Uint8Array(16);
    for (let l = 0; l < 4; l++) {
      bytes[l * 4] = rgba[0];
      bytes[l * 4 + 1] = rgba[1];
      bytes[l * 4 + 2] = rgba[2];
      bytes[l * 4 + 3] = rgba[3];
    }
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    return tex;
  }

  const terrainFallbackAlbedo = createTerrainFallbackArray([255, 255, 255, 255]);
  const terrainFallbackNormal = createTerrainFallbackArray([128, 128, 255, 255]);

  const spotShadowFallbackTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE12);
  gl.bindTexture(gl.TEXTURE_2D, spotShadowFallbackTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1, 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const spotFallbackFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, spotFallbackFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, spotShadowFallbackTex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.depthMask(true);
  gl.clearDepth(1.0);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(spotFallbackFbo);
  gl.activeTexture(gl.TEXTURE10);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, terrainFallbackAlbedo);
  gl.activeTexture(gl.TEXTURE11);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, terrainFallbackNormal);
  gl.activeTexture(gl.TEXTURE12);
  gl.bindTexture(gl.TEXTURE_2D, spotShadowFallbackTex);
  gl.activeTexture(gl.TEXTURE0);

  let shadowFarTex = null;
  let shadowFarFbo = null;

  function ensureShadowFarFbo() {
    if (shadowFarFbo && shadowFarTex) return;
    shadowFarTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, shadowFarTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
    shadowFarFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFarFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowFarTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  const envFbo = gl.createFramebuffer();
  const envFmt = hasHdrFbo ? gl.RGBA16F : gl.RGBA8;
  const envType = hasHdrFbo ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

  function createEnvCubemap(mips) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
    for (let m = 0; m < mips; m++) {
      const sz = Math.max(1, ENV_CUBE_SIZE >> m);
      for (let f = 0; f < 6; f++) {
        gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, m, envFmt, sz, sz, 0, gl.RGBA, envType, null);
      }
    }
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_BASE_LEVEL, 0);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAX_LEVEL, mips - 1);
    return tex;
  }

  const envSrcCube = createEnvCubemap(8);
  const envPrefilterCube = createEnvCubemap(ENV_CUBE_MIPS);
  gl.activeTexture(gl.TEXTURE5);
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, envPrefilterCube);
  gl.activeTexture(gl.TEXTURE0);

  const lastBakedEnv = new Float32Array(48);
  let envCubeBaked = false;
  let textureVersion = 0;

  const anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
  const maxAniso = anisoExt ? Math.min(8, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1) : 1;
  const maxRbSize = Math.min(
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096,
    gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096,
  );
  let msaaSupportedMax = Math.max(1, gl.getParameter(gl.MAX_SAMPLES) || 1);
  let msaaSamples = 1;
  let rtSamples = 1;
  let msaaFbo = null;
  let msaaColorRb = null;
  let msaaDepthRb = null;
  let msaaDirty = false;
  let rtWidth = 0;
  let rtHeight = 0;
  let ssaoW = 0;
  let ssaoH = 0;
  let fboReady = false;
  let sceneFbo = null;
  let sceneColorTex = null;
  let sceneDepthTex = null;
  let bloomMips = [];
  let ssaoFboA = null;
  let ssaoTexA = null;
  let ssaoFboB = null;
  let ssaoTexB = null;
  let sceneColorOnlyFbo = null;
  let sceneHdrBFbo = null;
  let sceneHdrBTex = null;
  let spotShadowAtlasFbo = null;
  let spotShadowAtlasTex = null;
  let terrainAlbedoArray = null;
  let terrainNormalArray = null;
  let terrainBakeFbo = null;
  let terrainSize = 0;
  let terrainBaked = false;
  let terrainBakedAlbedoPacked = -1;
  let terrainBakedNormalPacked = -1;
  const terrainBakedVersions = new Int32Array(8);
  let terrainAlbedoPacked = 0;
  let terrainNormalPacked = 0;
  let terrainArraysActive = false;
  let decalVao = null;
  let decalCubeVbo = null;
  let decalCubeIbo = null;
  let decalInstVbo = null;
  let decalInstCapFloats = 0;
  const pathAPrograms = [];
  let terrainBakePass = null;
  let contactShadowPass = null;
  let volumetricConePass = null;
  let ssrPass = null;
  let decalPass = null;

  function createColorTarget(w, h, hdr = true) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const fmt = hdr && hasHdrFbo ? gl.RGBA16F : gl.RGBA8;
    const type = hdr && hasHdrFbo ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  function clampMsaa(requested) {
    const n = Math.max(1, Math.floor(requested || 1));
    return Math.min(n, msaaSupportedMax);
  }

  function deleteMsaaTargets() {
    if (msaaFbo) gl.deleteFramebuffer(msaaFbo);
    if (msaaColorRb) gl.deleteRenderbuffer(msaaColorRb);
    if (msaaDepthRb) gl.deleteRenderbuffer(msaaDepthRb);
    msaaFbo = null;
    msaaColorRb = null;
    msaaDepthRb = null;
  }

  function createMsaaTarget(w, h, samples) {
    const fbo = gl.createFramebuffer();
    const colorRb = gl.createRenderbuffer();
    const depthRb = gl.createRenderbuffer();
    const colorFmt = hasHdrFbo ? gl.RGBA16F : gl.RGBA8;
    gl.bindRenderbuffer(gl.RENDERBUFFER, colorRb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, colorFmt, w, h);
    const errC = gl.getError();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    const errD = gl.getError();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colorRb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
    const complete = errC === gl.NO_ERROR
      && errD === gl.NO_ERROR
      && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!complete) {
      for (let g = 0; g < 8; g++) {
        if (gl.getError() === gl.NO_ERROR) break;
      }
      gl.deleteFramebuffer(fbo);
      gl.deleteRenderbuffer(colorRb);
      gl.deleteRenderbuffer(depthRb);
      return false;
    }
    msaaFbo = fbo;
    msaaColorRb = colorRb;
    msaaDepthRb = depthRb;
    return true;
  }

  function resolveMsaaScene() {
    if (msaaSamples <= 1 || !msaaFbo || !sceneFbo || !msaaDirty) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaaFbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneFbo);
    gl.blitFramebuffer(
      0, 0, rtWidth, rtHeight,
      0, 0, rtWidth, rtHeight,
      gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT,
      gl.NEAREST,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    msaaDirty = false;
  }

  function ensureRenderTargets(reqW, reqH) {
    if (reqW <= 0 || reqH <= 0) return;
    const w = Math.max(1, Math.min(reqW, maxRbSize));
    const h = Math.max(1, Math.min(reqH, maxRbSize));
    const wantedSamples = clampMsaa(msaaSamples);
    msaaSamples = wantedSamples;
    if (rtWidth === w && rtHeight === h && rtSamples === wantedSamples && sceneFbo && sceneColorOnlyFbo && fboReady) return;
    hasPrevWorldCam = false;
    prevWorldCamVp.set(IDENTITY_MAT4);
    rtWidth = w;
    rtHeight = h;
    rtSamples = wantedSamples;
    ssaoW = Math.max(1, w >> 1);
    ssaoH = Math.max(1, h >> 1);

    deleteMsaaTargets();
    if (sceneFbo) gl.deleteFramebuffer(sceneFbo);
    if (sceneColorTex) gl.deleteTexture(sceneColorTex);
    if (sceneDepthTex) gl.deleteTexture(sceneDepthTex);
    if (sceneColorOnlyFbo) gl.deleteFramebuffer(sceneColorOnlyFbo);
    if (sceneHdrBFbo) gl.deleteFramebuffer(sceneHdrBFbo);
    if (sceneHdrBTex) gl.deleteTexture(sceneHdrBTex);
    sceneColorOnlyFbo = null;
    sceneHdrBFbo = null;
    sceneHdrBTex = null;
    for (let m = 0; m < bloomMips.length; m++) {
      gl.deleteFramebuffer(bloomMips[m].fbo);
      gl.deleteTexture(bloomMips[m].tex);
    }
    bloomMips = [];
    if (ssaoFboA) gl.deleteFramebuffer(ssaoFboA);
    if (ssaoTexA) gl.deleteTexture(ssaoTexA);
    if (ssaoFboB) gl.deleteFramebuffer(ssaoFboB);
    if (ssaoTexB) gl.deleteTexture(ssaoTexB);

    sceneColorTex = createColorTarget(w, h, true);
    sceneDepthTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneDepthTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    sceneFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneColorTex, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sceneDepthTex, 0);
    const sceneStatus = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    let allComplete = sceneStatus === gl.FRAMEBUFFER_COMPLETE;
    sceneColorOnlyFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneColorOnlyFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneColorTex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) allComplete = false;
    if (wantedSamples > 1) {
      if (!createMsaaTarget(w, h, wantedSamples)) {
        msaaSupportedMax = 1;
        msaaSamples = 1;
        rtSamples = 1;
      }
    }
    let mw = w;
    let mh = h;
    for (let m = 0; m < BLOOM_MIPS; m++) {
      mw = Math.max(1, mw >> 1);
      mh = Math.max(1, mh >> 1);
      const tex = createColorTarget(mw, mh, true);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) allComplete = false;
      bloomMips.push({ fbo, tex, w: mw, h: mh });
    }

    ssaoTexA = createColorTarget(ssaoW, ssaoH, false);
    ssaoFboA = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, ssaoFboA);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ssaoTexA, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) allComplete = false;

    ssaoTexB = createColorTarget(ssaoW, ssaoH, false);
    ssaoFboB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, ssaoFboB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ssaoTexB, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) allComplete = false;

    fboReady = allComplete;
    if (!fboReady) {
      console.warn(`Render target incomplete (scene=${sceneStatus}); falling back to default framebuffer.`);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    stTex0 = null;
  }

  function bindPathAFallbacks() {
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, terrainFallbackAlbedo);
    gl.activeTexture(gl.TEXTURE11);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, terrainFallbackNormal);
    gl.activeTexture(gl.TEXTURE12);
    gl.bindTexture(gl.TEXTURE_2D, spotShadowFallbackTex);
    gl.activeTexture(gl.TEXTURE0);
    terrainArraysActive = false;
  }

  function releaseTerrainResources() {
    if (terrainAlbedoArray) gl.deleteTexture(terrainAlbedoArray);
    if (terrainNormalArray) gl.deleteTexture(terrainNormalArray);
    if (terrainBakeFbo) gl.deleteFramebuffer(terrainBakeFbo);
    terrainAlbedoArray = null;
    terrainNormalArray = null;
    terrainBakeFbo = null;
    terrainSize = 0;
    terrainBaked = false;
    terrainBakedAlbedoPacked = -1;
    terrainBakedNormalPacked = -1;
    terrainBakedVersions.fill(-1);
    terrainArraysActive = false;
  }

  function releaseSpotShadowResources() {
    if (spotShadowAtlasFbo) gl.deleteFramebuffer(spotShadowAtlasFbo);
    if (spotShadowAtlasTex) gl.deleteTexture(spotShadowAtlasTex);
    spotShadowAtlasFbo = null;
    spotShadowAtlasTex = null;
  }

  function releaseDecalResources() {
    if (decalVao) gl.deleteVertexArray(decalVao);
    if (decalCubeVbo) gl.deleteBuffer(decalCubeVbo);
    if (decalCubeIbo) gl.deleteBuffer(decalCubeIbo);
    if (decalInstVbo) gl.deleteBuffer(decalInstVbo);
    decalVao = null;
    decalCubeVbo = null;
    decalCubeIbo = null;
    decalInstVbo = null;
    decalInstCapFloats = 0;
    stVao = null;
  }

  function releasePathAResources() {
    if (sceneHdrBFbo) gl.deleteFramebuffer(sceneHdrBFbo);
    if (sceneHdrBTex) gl.deleteTexture(sceneHdrBTex);
    if (sceneColorOnlyFbo) gl.deleteFramebuffer(sceneColorOnlyFbo);
    sceneHdrBFbo = null;
    sceneHdrBTex = null;
    sceneColorOnlyFbo = null;
    hasPrevWorldCam = false;
    prevWorldCamVp.set(IDENTITY_MAT4);
    releaseTerrainResources();
    releaseSpotShadowResources();
    releaseDecalResources();
  }

  function getTerrainBakePass() {
    if (!terrainBakePass) {
      const prog = linkProgram(gl, FULLSCREEN_VS, TERRAIN_BAKE_FS, 'terrainBake');
      pathAPrograms.push(prog);
      terrainBakePass = {
        prog,
        uSrc: gl.getUniformLocation(prog, 'uSrc'),
        uMode: gl.getUniformLocation(prog, 'uMode'),
      };
      gl.useProgram(prog);
      if (terrainBakePass.uSrc !== null) gl.uniform1i(terrainBakePass.uSrc, 0);
      gl.useProgram(null);
      stProg = null;
    }
    return terrainBakePass;
  }

  function getContactShadowPass() {
    if (!contactShadowPass) {
      const prog = linkProgram(gl, FULLSCREEN_VS, CONTACT_SHADOW_FS, 'contactShadow');
      pathAPrograms.push(prog);
      contactShadowPass = {
        prog,
        uDepthTex: gl.getUniformLocation(prog, 'uDepthTex'),
        uWorldViewProj: gl.getUniformLocation(prog, 'uWorldViewProj'),
        uWorldInvViewProj: gl.getUniformLocation(prog, 'uWorldInvViewProj'),
        uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
        uKeyDir: gl.getUniformLocation(prog, 'uKeyDir'),
        uContactParams: gl.getUniformLocation(prog, 'uContactParams'),
      };
      gl.useProgram(prog);
      if (contactShadowPass.uDepthTex !== null) gl.uniform1i(contactShadowPass.uDepthTex, 0);
      gl.useProgram(null);
      stProg = null;
    }
    return contactShadowPass;
  }

  function getVolumetricConePass() {
    if (!volumetricConePass) {
      const prog = linkProgram(gl, FULLSCREEN_VS, VOLUMETRIC_CONE_FS, 'volumetricCone');
      pathAPrograms.push(prog);
      volumetricConePass = {
        prog,
        uDepthTex: gl.getUniformLocation(prog, 'uDepthTex'),
        uSpotShadowAtlas: gl.getUniformLocation(prog, 'uSpotShadowAtlas'),
        uInvViewProj: gl.getUniformLocation(prog, 'uInvViewProj'),
        uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
        uSpotPosRange: gl.getUniformLocation(prog, 'uSpotPosRange'),
        uSpotDirInner: gl.getUniformLocation(prog, 'uSpotDirInner'),
        uSpotColOuter: gl.getUniformLocation(prog, 'uSpotColOuter'),
        uSpotVolParams: gl.getUniformLocation(prog, 'uSpotVolParams'),
        uSpotShadowBias: gl.getUniformLocation(prog, 'uSpotShadowBias'),
        uSpotShadowIdx: gl.getUniformLocation(prog, 'uSpotShadowIdx'),
        uSpotShadowVp: gl.getUniformLocation(prog, 'uSpotShadowVp[0]'),
        uSpotLightCount: gl.getUniformLocation(prog, 'uSpotLightCount'),
      };
      gl.useProgram(prog);
      if (volumetricConePass.uDepthTex !== null) gl.uniform1i(volumetricConePass.uDepthTex, 0);
      if (volumetricConePass.uSpotShadowAtlas !== null) gl.uniform1i(volumetricConePass.uSpotShadowAtlas, 12);
      gl.useProgram(null);
      stProg = null;
    }
    return volumetricConePass;
  }

  function getSsrPass() {
    if (!ssrPass) {
      const prog = linkProgram(gl, FULLSCREEN_VS, SSR_FS, 'ssr');
      pathAPrograms.push(prog);
      ssrPass = {
        prog,
        uSceneTex: gl.getUniformLocation(prog, 'uSceneTex'),
        uDepthTex: gl.getUniformLocation(prog, 'uDepthTex'),
        uEnvMap: gl.getUniformLocation(prog, 'uEnvMap'),
        uWorldViewProj: gl.getUniformLocation(prog, 'uWorldViewProj'),
        uWorldInvViewProj: gl.getUniformLocation(prog, 'uWorldInvViewProj'),
        uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
        uEnvSpecStrength: gl.getUniformLocation(prog, 'uEnvSpecStrength'),
        uSsrParamsA: gl.getUniformLocation(prog, 'uSsrParamsA'),
        uSsrParamsB: gl.getUniformLocation(prog, 'uSsrParamsB'),
      };
      gl.useProgram(prog);
      if (ssrPass.uSceneTex !== null) gl.uniform1i(ssrPass.uSceneTex, 0);
      if (ssrPass.uDepthTex !== null) gl.uniform1i(ssrPass.uDepthTex, 1);
      if (ssrPass.uEnvMap !== null) gl.uniform1i(ssrPass.uEnvMap, 5);
      gl.useProgram(null);
      stProg = null;
    }
    return ssrPass;
  }

  function getDecalPass() {
    if (!decalPass) {
      const prog = linkProgram(gl, DECAL_VS, DECAL_FS, 'decal');
      pathAPrograms.push(prog);
      decalPass = {
        prog,
        uWorldViewProj: gl.getUniformLocation(prog, 'uWorldViewProj'),
        uWorldInvViewProj: gl.getUniformLocation(prog, 'uWorldInvViewProj'),
        uDepthTex: gl.getUniformLocation(prog, 'uDepthTex'),
        uDecalTex: gl.getUniformLocation(prog, 'uDecalTex'),
        uShadowMap: gl.getUniformLocation(prog, 'uShadowMap'),
        uShadowMapFar: gl.getUniformLocation(prog, 'uShadowMapFar'),
        uLightViewProj: gl.getUniformLocation(prog, 'uLightViewProj'),
        uFarLightViewProj: gl.getUniformLocation(prog, 'uFarLightViewProj'),
        uShadowParams: gl.getUniformLocation(prog, 'uShadowParams'),
        uShadowCascade: gl.getUniformLocation(prog, 'uShadowCascade'),
        uCamPosTime: gl.getUniformLocation(prog, 'uCamPosTime'),
        uKeyDirAmbient: gl.getUniformLocation(prog, 'uKeyDirAmbient'),
        uKeyColor: gl.getUniformLocation(prog, 'uKeyColor'),
        uSkyAmbientColor: gl.getUniformLocation(prog, 'uSkyAmbientColor'),
        uGroundAmbientColor: gl.getUniformLocation(prog, 'uGroundAmbientColor'),
        uFogColorDensity: gl.getUniformLocation(prog, 'uFogColorDensity'),
        uFogHeightParams: gl.getUniformLocation(prog, 'uFogHeightParams'),
        uFogHorizonColor: gl.getUniformLocation(prog, 'uFogHorizonColor'),
        uDecalTexPremul: gl.getUniformLocation(prog, 'uDecalTexPremul'),
        uDecalTexSrgb: gl.getUniformLocation(prog, 'uDecalTexSrgb'),
        uDecalPassMode: gl.getUniformLocation(prog, 'uDecalPassMode'),
      };
      gl.useProgram(prog);
      if (decalPass.uDepthTex !== null) gl.uniform1i(decalPass.uDepthTex, 0);
      if (decalPass.uDecalTex !== null) gl.uniform1i(decalPass.uDecalTex, 1);
      if (decalPass.uShadowMap !== null) gl.uniform1i(decalPass.uShadowMap, 4);
      if (decalPass.uShadowMapFar !== null) gl.uniform1i(decalPass.uShadowMapFar, 8);
      gl.useProgram(null);
      stProg = null;
    }
    return decalPass;
  }

  function nextPow2(value) {
    let p = 1;
    while (p < value) p <<= 1;
    return p;
  }

  function bindTerrainArrays() {
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, terrainAlbedoArray || terrainFallbackAlbedo);
    gl.activeTexture(gl.TEXTURE11);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, terrainNormalArray || terrainFallbackNormal);
    gl.activeTexture(gl.TEXTURE0);
    terrainArraysActive = !!(terrainAlbedoArray && terrainNormalArray);
  }

  function selectTerrainSource(id, fallback) {
    if (id > 0 && id < MAX_TEXTURES) {
      const slot = textures[id];
      if (slot && slot.glTex) return slot.glTex;
    }
    return fallback;
  }

  function ensureTerrainBake() {
    if (terrainTriParams[3] <= 0.5) {
      bindPathAFallbacks();
      return;
    }
    let maxDim = 0;
    let same = terrainBaked
      && terrainAlbedoArray !== null
      && terrainNormalArray !== null
      && terrainBakeFbo !== null
      && terrainBakedAlbedoPacked === terrainAlbedoPacked
      && terrainBakedNormalPacked === terrainNormalPacked;
    for (let i = 0; i < TERRAIN_ARRAY_LAYERS; i++) {
      const aId = terrainAlbedoIds[i];
      const nId = terrainNormalIds[i];
      const aSlot = aId > 0 && aId < MAX_TEXTURES ? textures[aId] : null;
      const nSlot = nId > 0 && nId < MAX_TEXTURES ? textures[nId] : null;
      const aVer = aSlot ? (aSlot.version || 0) : 0;
      const nVer = nSlot ? (nSlot.version || 0) : 0;
      if (terrainBakedVersions[i] !== aVer || terrainBakedVersions[4 + i] !== nVer) same = false;
      if (aSlot && aSlot.width > 0 && aSlot.height > 0) maxDim = Math.max(maxDim, aSlot.width, aSlot.height);
      if (nSlot && nSlot.width > 0 && nSlot.height > 0) maxDim = Math.max(maxDim, nSlot.width, nSlot.height);
    }
    if (same) {
      bindTerrainArrays();
      return;
    }
    const rawS = maxDim > 0 ? nextPow2(maxDim) : 512;
    const S = Math.max(256, Math.min(1024, rawS));
    if (!terrainAlbedoArray || !terrainNormalArray || terrainSize !== S) {
      if (terrainAlbedoArray) gl.deleteTexture(terrainAlbedoArray);
      if (terrainNormalArray) gl.deleteTexture(terrainNormalArray);
      terrainAlbedoArray = null;
      terrainNormalArray = null;
      const levels = 1 + Math.floor(Math.log2(S));
      const makeArray = () => {
        const tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, S, S, TERRAIN_ARRAY_LAYERS);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_BASE_LEVEL, 0);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, levels - 1);
        if (anisoExt && maxAniso > 1) gl.texParameterf(gl.TEXTURE_2D_ARRAY, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
        return tex;
      };
      terrainAlbedoArray = makeArray();
      terrainNormalArray = makeArray();
      terrainSize = S;
      terrainBaked = false;
    }
    if (!terrainBakeFbo) terrainBakeFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, terrainBakeFbo);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, terrainAlbedoArray, 0, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      releaseTerrainResources();
      bindPathAFallbacks();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      stTex0 = null;
      return;
    }
    const bake = getTerrainBakePass();
    setDepthTest(false);
    setDepthWrite(false);
    setBlend(false);
    setCull(false);
    setVao(emptyVao);
    setProg(bake.prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, terrainBakeFbo);
    gl.viewport(0, 0, S, S);
    for (let layer = 0; layer < TERRAIN_ARRAY_LAYERS; layer++) {
      const albedoSrc = selectTerrainSource(terrainAlbedoIds[layer], fallbacks.whiteSrgb);
      const normalSrc = selectTerrainSource(terrainNormalIds[layer], fallbacks.flatNormal);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, terrainAlbedoArray, 0, layer);
      setTex0(albedoSrc);
      if (bake.uMode !== null) gl.uniform1f(bake.uMode, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, terrainNormalArray, 0, layer);
      setTex0(normalSrc);
      if (bake.uMode !== null) gl.uniform1f(bake.uMode, 1.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, terrainAlbedoArray);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, terrainNormalArray);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    terrainBaked = true;
    terrainBakedAlbedoPacked = terrainAlbedoPacked;
    terrainBakedNormalPacked = terrainNormalPacked;
    for (let i = 0; i < TERRAIN_ARRAY_LAYERS; i++) {
      const aId = terrainAlbedoIds[i];
      const nId = terrainNormalIds[i];
      const aSlot = aId > 0 && aId < MAX_TEXTURES ? textures[aId] : null;
      const nSlot = nId > 0 && nId < MAX_TEXTURES ? textures[nId] : null;
      terrainBakedVersions[i] = aSlot ? (aSlot.version || 0) : 0;
      terrainBakedVersions[4 + i] = nSlot ? (nSlot.version || 0) : 0;
    }
    bindTerrainArrays();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    stTex0 = null;
  }

  function ensureSpotShadowAtlas() {
    if (spotShadowAtlasFbo && spotShadowAtlasTex) return true;
    spotShadowAtlasTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE12);
    gl.bindTexture(gl.TEXTURE_2D, spotShadowAtlasTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SPOT_SHADOW_SIZE, SPOT_SHADOW_SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
    spotShadowAtlasFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, spotShadowAtlasFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, spotShadowAtlasTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) {
      releaseSpotShadowResources();
      gl.activeTexture(gl.TEXTURE12);
      gl.bindTexture(gl.TEXTURE_2D, spotShadowFallbackTex);
      gl.activeTexture(gl.TEXTURE0);
      return false;
    }
    return true;
  }

  function updateSpotShadowIdxUniform() {
    for (let t = 0; t < MAX_SPOT_SHADOWS; t++) {
      spotShadowIdxUniform[t] = spotShadowActive[t] && spotShadowSpotIndex[t] >= 0 ? spotShadowSpotIndex[t] : -1;
    }
  }

  function syncPathUniforms(pass) {
    if (pass.pathVersion === pathStateVersion) return;
    pass.pathVersion = pathStateVersion;
    updateSpotShadowIdxUniform();
    if (pass.uLightingQuality !== null) gl.uniform4fv(pass.uLightingQuality, lightingQuality);
    if (pass.uSsrMaskParams !== null) gl.uniform2f(pass.uSsrMaskParams, ssrMaskActive ? 1.0 : 0.0, ssrMaskParams[1]);
    if (pass.uTerrainUvInvScales !== null) gl.uniform4fv(pass.uTerrainUvInvScales, terrainUvInvScales);
    if (pass.uTerrainRoughness !== null) gl.uniform4fv(pass.uTerrainRoughness, terrainRoughnessParams);
    if (pass.uTerrainNormalScales !== null) gl.uniform4fv(pass.uTerrainNormalScales, terrainNormalScales);
    if (pass.uTerrainTriParams !== null) gl.uniform4fv(pass.uTerrainTriParams, terrainTriParams);
    if (pass.uSpotPosRange !== null) gl.uniform4fv(pass.uSpotPosRange, spotPosRange);
    if (pass.uSpotDirInner !== null) gl.uniform4fv(pass.uSpotDirInner, spotDirInner);
    if (pass.uSpotColOuter !== null) gl.uniform4fv(pass.uSpotColOuter, spotColOuter);
    if (pass.uSpotShadowBias !== null) gl.uniform4fv(pass.uSpotShadowBias, spotShadowBias);
    if (pass.uSpotShadowIdx !== null) gl.uniform4iv(pass.uSpotShadowIdx, spotShadowIdxUniform);
    if (pass.uSpotShadowVp !== null) gl.uniformMatrix4fv(pass.uSpotShadowVp, false, spotShadowVp);
    if (pass.uSpotLightCount !== null) gl.uniform1i(pass.uSpotLightCount, spotLightCount);
  }

  function setSsrMaskForDraw(pass, opaque) {
    if (!pass || pass.uSsrMaskParams === null || pass.uSsrMaskParams === undefined) return;
    gl.uniform2f(pass.uSsrMaskParams, ssrMaskActive && opaque ? 1.0 : 0.0, ssrMaskParams[1]);
  }

  function ensureSceneHdrB() {
    if (sceneHdrBFbo && sceneHdrBTex) return true;
    if (rtWidth <= 0 || rtHeight <= 0) return false;
    sceneHdrBTex = createColorTarget(rtWidth, rtHeight, true);
    stTex0 = null;
    sceneHdrBFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneHdrBFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneHdrBTex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) {
      gl.deleteFramebuffer(sceneHdrBFbo);
      gl.deleteTexture(sceneHdrBTex);
      sceneHdrBFbo = null;
      sceneHdrBTex = null;
      return false;
    }
    return true;
  }

  function ensureDecalResources() {
    if (decalVao) return;
    const cube = new Float32Array([
      -0.5, -0.5, -0.5,
       0.5, -0.5, -0.5,
       0.5,  0.5, -0.5,
      -0.5,  0.5, -0.5,
      -0.5, -0.5,  0.5,
       0.5, -0.5,  0.5,
       0.5,  0.5,  0.5,
      -0.5,  0.5,  0.5,
    ]);
    const indices = new Uint16Array([
      1, 2, 6, 1, 6, 5,
      0, 4, 7, 0, 7, 3,
      3, 7, 6, 3, 6, 2,
      0, 1, 5, 0, 5, 4,
      4, 5, 6, 4, 6, 7,
      0, 3, 2, 0, 2, 1,
    ]);
    decalCubeVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, decalCubeVbo);
    gl.bufferData(gl.ARRAY_BUFFER, cube, gl.STATIC_DRAW);
    decalInstVbo = gl.createBuffer();
    decalInstCapFloats = MAX_DECALS * DECAL_STRIDE;
    gl.bindBuffer(gl.ARRAY_BUFFER, decalInstVbo);
    gl.bufferData(gl.ARRAY_BUFFER, decalInstCapFloats * 4, gl.DYNAMIC_DRAW);
    decalVao = gl.createVertexArray();
    setVao(decalVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, decalCubeVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    decalCubeIbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, decalCubeIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, decalInstVbo);
    for (let loc = 1; loc <= 10; loc++) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 160, (loc - 1) * 16);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    stVao = null;
  }

  const instanceVbo = gl.createBuffer();
  let instanceCapFloats = 1024 * 12;
  gl.bindBuffer(gl.ARRAY_BUFFER, instanceVbo);
  gl.bufferData(gl.ARRAY_BUFFER, instanceCapFloats * 4, gl.DYNAMIC_DRAW);
  const instanceExtVbo = gl.createBuffer();
  let instanceExtCapFloats = 1024 * ASSET_INSTANCE_EXT_STRIDE;
  gl.bindBuffer(gl.ARRAY_BUFFER, instanceExtVbo);
  gl.bufferData(gl.ARRAY_BUFFER, instanceExtCapFloats * 4, gl.DYNAMIC_DRAW);
  const cachedInstanceSlots = new Array(MAX_CACHED_INSTANCE_SLOTS).fill(null);

  const skinnedInstVbo = gl.createBuffer();
  let skinnedInstCapFloats = 256 * SKINNED_INSTANCE_STRIDE;
  gl.bindBuffer(gl.ARRAY_BUFFER, skinnedInstVbo);
  gl.bufferData(gl.ARRAY_BUFFER, skinnedInstCapFloats * 4, gl.DYNAMIC_DRAW);

  const boneTex = gl.createTexture();
  let boneTexCapRows = 0;
  let bonePalPad = null;
  let lastBonePalOff = -1;
  let lastBonePoseCount = 0;
  let lastBonePalBones = 0;

  const uiVbo = gl.createBuffer();
  let uiCapFloats = 2048 * 12;
  gl.bindBuffer(gl.ARRAY_BUFFER, uiVbo);
  gl.bufferData(gl.ARRAY_BUFFER, uiCapFloats * 4, gl.DYNAMIC_DRAW);

  const uiVao = gl.createVertexArray();
  gl.bindVertexArray(uiVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, uiVbo);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 48, 0);
  gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 48, 16);
  gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, 32);
  gl.vertexAttribDivisor(2, 1);

  const uiSpriteVbo = gl.createBuffer();
  let uiSpriteCapFloats = 2048 * 16;
  gl.bindBuffer(gl.ARRAY_BUFFER, uiSpriteVbo);
  gl.bufferData(gl.ARRAY_BUFFER, uiSpriteCapFloats * 4, gl.DYNAMIC_DRAW);

  const uiSpriteVao = gl.createVertexArray();
  gl.bindVertexArray(uiSpriteVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, uiSpriteVbo);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 64, 0);
  gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 64, 16);
  gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 64, 32);
  gl.vertexAttribDivisor(2, 1);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 64, 48);
  gl.vertexAttribDivisor(3, 1);

  const sprite2dVbo = gl.createBuffer();
  let sprite2dCapFloats = 2048 * 20;
  gl.bindBuffer(gl.ARRAY_BUFFER, sprite2dVbo);
  gl.bufferData(gl.ARRAY_BUFFER, sprite2dCapFloats * 4, gl.DYNAMIC_DRAW);

  const sprite2dVao = gl.createVertexArray();
  gl.bindVertexArray(sprite2dVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, sprite2dVbo);
  for (let loc = 0; loc < 5; loc++) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 80, loc * 16);
    gl.vertexAttribDivisor(loc, 1);
  }
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  gl.vertexAttrib3f(1, 0, 1, 0);
  gl.vertexAttrib2f(2, 0, 0);
  gl.vertexAttrib4f(3, 1, 1, 1, 1);
  gl.vertexAttrib4f(4, 0, 0, 0, 0);
  gl.vertexAttrib4f(5, 1, 0, 0, 0);
  gl.vertexAttrib4f(9, 0, 0, 0, 0);
  gl.vertexAttrib4f(10, 0, 0, 0, 1);
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

  const meshes = new Array(MAX_MESHES).fill(null);
  const textures = new Array(MAX_TEXTURES).fill(null);
  const assets = new Array(MAX_ASSETS).fill(null);
  const assetLods = new Array(MAX_ASSETS).fill(null);

  const camViewProj = new Float32Array(16);
  const camInvViewProj = new Float32Array(16);
  camInvViewProj.set(IDENTITY_MAT4);
  const worldCamViewProj = new Float32Array(16);
  const worldCamInvViewProj = new Float32Array(16);
  worldCamInvViewProj.set(IDENTITY_MAT4);
  const worldCamPos = new Float32Array(3);
  let hasWorldCam = false;
  const camPosTime = new Float32Array(4);
  const camKeyDirAmbient = new Float32Array(4);
  const camForward = new Float32Array([0, 0, -1]);
  const keyDirView = new Float32Array([0, 0, -1]);
  const sunScreenPos = new Float32Array([0.5, 0.5, 0, 0.78]);
  const customParams = new Float32Array(16);
  const skySunDir = new Float32Array(3);
  let hasSkySunDir = false;
  const windParams = new Float32Array(4);
  let skyExtMode = 0;
  const skyExtA = new Float32Array([0.52, 0, 0, 0]);
  const skyExtB = new Float32Array([1, 0, 1, 0]);
  let skyUseTex = 0;
  let skyTexId = 0;
  let skyMist = 0.0;
  const skyZenithLin = new Float32Array(3);
  const skyHorizonLin = new Float32Array(3);
  const skyNadirLin = new Float32Array(3);
  const skySunLin = new Float32Array(3);
  const skyExtDir = new Float32Array(3);
  let customVersion = 0;
  let camExposure = 1.0;
  let camVersion = 0;
  let camInvVersion = -1;

  const ssaoParams = new Float32Array([0.0, 0.48, 0.025, 0.0]);
  let ssaoCapturedBeforeClear = false;
  let tonemapMode = TONEMAP_ACES;

  const envKeyColor = new Float32Array([1.38, 1.42, 1.50]);
  const envSkyAmbient = new Float32Array([0.072, 0.090, 0.128]);
  const envGroundAmbient = new Float32Array([0.016, 0.019, 0.028]);
  const envFogColorDensity = new Float32Array([0.30, 0.39, 0.52, 0.0]);
  const fogHeightParams = new Float32Array([0.0, 0.0, 1.0, 0.0]);
  const fogHorizonColor = new Float32Array([0.30, 0.39, 0.52]);
  const envZenith = new Float32Array([0.11, 0.13, 0.18]);
  const envHorizon = new Float32Array([0.055, 0.068, 0.095]);
  const envNadir = new Float32Array([0.014, 0.016, 0.022]);
  let envSpecStrength = 1.0;
  let envVersion = 0;
  let hasEnvOverride = false;
  let hasSkyboxEnv = false;

  const postGrade = new Float32Array([1.0, 1.0, 1.0, 1.0]);
  const postAnalog = new Float32Array([0.0, 0.0, 1.0, 0.0]);

  const lightViewProj = new Float32Array(16);
  const farLightViewProj = new Float32Array(16);
  farLightViewProj.set(IDENTITY_MAT4);
  let activeShadowVp = lightViewProj;
  const shadowParams = new Float32Array([0.0014, 0.0, 0.0, 0.0]);
  const shadowCascadeParams = new Float32Array([20.0, 4.0, 0.0, 0.0]);
  let shadowVersion = 0;
  let inShadowPass = false;
  let usingSceneFbo = false;

  const lightPosRad = new Float32Array(MAX_LIGHTS * 4);
  const lightColInt = new Float32Array(MAX_LIGHTS * 4);
  let lightCount = 0;
  let lightVersion = 0;

  const dynLightPosRad = new Float32Array(MAX_LIGHTS * 4);
  const dynLightColInt = new Float32Array(MAX_LIGHTS * 4);
  let dynLightCount = 0;
  let dynLightVersion = 0;

  const lightingQuality = new Float32Array([0.0, 0.35, 0.0, 1.0]);
  const ssrParams = new Float32Array(8);
  const ssrMaskParams = new Float32Array([0.0, 0.45]);
  let ssrMaskActive = false;
  const contactParams = new Float32Array([0.0, 0.32, 0.08, 45.0]);
  const motionBlurParams = new Float32Array([0.0, 20.0, 0.15, 0.0]);
  let motionBlurReset = false;
  const prevWorldCamVp = new Float32Array(16);
  let hasPrevWorldCam = false;
  const spotPosRange = new Float32Array(MAX_SPOT_LIGHTS * 4);
  const spotDirInner = new Float32Array(MAX_SPOT_LIGHTS * 4);
  const spotColOuter = new Float32Array(MAX_SPOT_LIGHTS * 4);
  const spotVolParams = new Float32Array(MAX_SPOT_LIGHTS * 4);
  let spotLightCount = 0;
  let spotVolumetricAny = false;
  const spotShadowVp = new Float32Array(MAX_SPOT_SHADOWS * 16);
  const activeSpotShadowVp = new Float32Array(16);
  const contactKeyDir = new Float32Array(3);
  const spotShadowBias = new Float32Array([0.0018, 0.0018, 0.0018, 0.0018]);
  const spotShadowActive = [false, false, false, false];
  const spotShadowSpotIndex = [-1, -1, -1, -1];
  const spotShadowIdxUniform = new Int32Array([-1, -1, -1, -1]);
  const terrainAlbedoIds = [0, 0, 0, 0];
  const terrainNormalIds = [0, 0, 0, 0];
  const terrainUvInvScales = new Float32Array([0.25, 1 / 6, 0.125, 0.2]);
  const terrainRoughnessParams = new Float32Array([0.55, 0.85, 0.88, 0.90]);
  const terrainNormalScales = new Float32Array([0.9, 0.9, 1.2, 0.7]);
  const terrainTriParams = new Float32Array([0.78, 0.55, 4.0, 0.0]);
  let pathStateVersion = 0;

  const outlineParams = new Float32Array([0.0, 0.25, 0.0, 0.0]);
  const outlineColor = new Float32Array([0.06, 0.05, 0.07]);

  const cam2dViewProj = new Float32Array(IDENTITY_MAT4);
  let hasCam2d = false;
  const ambient2d = new Float32Array([1.0, 1.0, 1.0, 1.0]);
  const post2dParams = new Float32Array([0.0, 0.0, 0.0, 0.0]);
  const light2dPosRad = new Float32Array(MAX_LIGHTS_2D * 4);
  const light2dColInt = new Float32Array(MAX_LIGHTS_2D * 4);
  let light2dCount = 0;
  let frameCounter = 0;

  const boneScratch = new Float32Array(MAX_BONES * 16);
  const identityBones = new Float32Array(MAX_BONES * 16);
  for (let b = 0; b < MAX_BONES; b++) {
    const o = b * 16;
    identityBones[o] = 1;
    identityBones[o + 5] = 1;
    identityBones[o + 10] = 1;
    identityBones[o + 15] = 1;
  }

  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.depthMask(true);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  gl.frontFace(gl.CCW);
  gl.disable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  let stDepthTest = true;
  let stDepthWrite = true;
  let stBlend = false;
  let stBlendMode = 0;
  let stCull = true;
  let stAlphaToCoverage = false;
  let curColorMaskBits = 15;
  let curBlendEquation = gl.FUNC_ADD;
  let stProg = null;
  let stVao = null;
  let stTex0 = fallbackTex;
  let stTex1 = null;
  let stTex2 = null;
  let stTex3 = null;
  let stTex6 = null;
  let stTex9 = null;

  function setDepthTest(enabled) {
    if (stDepthTest !== enabled) {
      stDepthTest = enabled;
      if (enabled) gl.enable(gl.DEPTH_TEST);
      else gl.disable(gl.DEPTH_TEST);
    }
  }

  function setDepthWrite(enabled) {
    if (stDepthWrite !== enabled) {
      stDepthWrite = enabled;
      gl.depthMask(enabled);
    }
  }

  function setBlend(enabled, mode = 0) {
    if (stBlend !== enabled) {
      stBlend = enabled;
      if (enabled) gl.enable(gl.BLEND);
      else gl.disable(gl.BLEND);
    }
    const resolved = typeof mode === 'boolean' ? (mode ? 1 : 0) : mode;
    if (enabled && stBlendMode !== resolved) {
      stBlendMode = resolved;
      if (resolved === 1) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      else if (resolved === 2) gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE);
      else if (resolved === 3) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      else if (resolved === 4) gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      else if (resolved === 5) gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      else if (resolved === 6) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      else if (resolved === 7) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
      else if (resolved === 8) gl.blendFunc(gl.ONE, gl.ONE);
      else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
  }

  function setColorMask(r, g, b, a) {
    const bits = (r ? 1 : 0) | (g ? 2 : 0) | (b ? 4 : 0) | (a ? 8 : 0);
    if (curColorMaskBits !== bits) {
      curColorMaskBits = bits;
      gl.colorMask(r, g, b, a);
    }
  }

  function setBlendEquation(eq) {
    if (curBlendEquation !== eq) {
      curBlendEquation = eq;
      gl.blendEquation(eq);
    }
  }

  function setCull(enabled) {
    if (stCull !== enabled) {
      stCull = enabled;
      if (enabled) gl.enable(gl.CULL_FACE);
      else gl.disable(gl.CULL_FACE);
    }
  }

  function setAlphaToCoverage(enabled) {
    if (stAlphaToCoverage !== enabled) {
      stAlphaToCoverage = enabled;
      if (enabled) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      else gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }
  }

  function setProg(prog) {
    if (stProg !== prog) {
      stProg = prog;
      gl.useProgram(prog);
    }
  }

  function setVao(vao) {
    if (stVao !== vao) {
      stVao = vao;
      gl.bindVertexArray(vao);
    }
  }

  function setTex0(tex) {
    if (stTex0 !== tex) {
      stTex0 = tex;
      gl.bindTexture(gl.TEXTURE_2D, tex);
    }
  }

  function setTexUnit(unit, tex) {
    if (unit === 0) {
      setTex0(tex);
    } else if (unit === 1) {
      if (stTex1 !== tex) {
        stTex1 = tex;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.activeTexture(gl.TEXTURE0);
      }
    } else if (unit === 2) {
      if (stTex2 !== tex) {
        stTex2 = tex;
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.activeTexture(gl.TEXTURE0);
      }
    } else if (unit === 3) {
      if (stTex3 !== tex) {
        stTex3 = tex;
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.activeTexture(gl.TEXTURE0);
      }
    } else if (unit === 6) {
      if (stTex6 !== tex) {
        stTex6 = tex;
        gl.activeTexture(gl.TEXTURE6);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.activeTexture(gl.TEXTURE0);
      }
    } else if (unit === 9) {
      if (stTex9 !== tex) {
        stTex9 = tex;
        gl.activeTexture(gl.TEXTURE9);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.activeTexture(gl.TEXTURE0);
      }
    }
  }

  function ensureEnvCubemap() {
    let kx = camKeyDirAmbient[0];
    let ky = camKeyDirAmbient[1];
    let kz = camKeyDirAmbient[2];
    const kl = Math.hypot(kx, ky, kz);
    if (kl > 0.001) {
      kx /= kl;
      ky /= kl;
      kz /= kl;
    } else {
      kx = -0.32;
      ky = 0.72;
      kz = -0.62;
    }
    const cur = new Float32Array(48);
    cur.set(envZenith, 0);
    cur.set(envHorizon, 3);
    cur.set(envNadir, 6);
    cur[9] = kx;
    cur[10] = ky;
    cur[11] = kz;
    cur.set(envKeyColor, 12);
    cur[15] = skyExtMode;
    cur.set(skyExtA, 16);
    cur.set(skyExtB, 20);
    cur[24] = skyUseTex;
    cur[25] = skyTexId;
    cur.set(skyZenithLin, 26);
    cur.set(skyHorizonLin, 29);
    cur.set(skyNadirLin, 32);
    cur.set(skyExtDir, 35);
    cur.set(skySunLin, 38);
    cur[41] = skyMist;
    cur[42] = textureVersion;
    let dirty = !envCubeBaked;
    if (!dirty) {
      for (let i = 0; i < 48; i++) {
        if (Math.abs(lastBakedEnv[i] - cur[i]) > 1e-4) {
          dirty = true;
          break;
        }
      }
    }
    if (!dirty) return;
    lastBakedEnv.set(cur);
    envCubeBaked = true;

    setDepthTest(false);
    setDepthWrite(false);
    setBlend(false);
    setCull(false);
    setVao(emptyVao);

    const skySlot = skyUseTex > 0.5 && skyTexId > 0 && skyTexId < MAX_TEXTURES ? textures[skyTexId] : null;
    setTexUnit(9, skySlot ? skySlot.glTex : fallbackTex);

    gl.bindFramebuffer(gl.FRAMEBUFFER, envFbo);
    gl.viewport(0, 0, ENV_CUBE_SIZE, ENV_CUBE_SIZE);
    setProg(envFacePass.prog);
    gl.uniform3fv(envFacePass.uEnvZenith, envZenith);
    gl.uniform3fv(envFacePass.uEnvHorizon, envHorizon);
    gl.uniform3fv(envFacePass.uEnvNadir, envNadir);
    gl.uniform3f(envFacePass.uKeyDir, kx, ky, kz);
    gl.uniform3fv(envFacePass.uKeyColor, envKeyColor);
    if (envFacePass.uSkyExtMode !== null) gl.uniform1f(envFacePass.uSkyExtMode, skyExtMode);
    if (envFacePass.uSkyZenithLin !== null) gl.uniform3fv(envFacePass.uSkyZenithLin, skyZenithLin);
    if (envFacePass.uSkyHorizonLin !== null) gl.uniform3fv(envFacePass.uSkyHorizonLin, skyHorizonLin);
    if (envFacePass.uSkyNadirLin !== null) gl.uniform3fv(envFacePass.uSkyNadirLin, skyNadirLin);
    if (envFacePass.uSkySunDir !== null) gl.uniform3fv(envFacePass.uSkySunDir, skyExtDir);
    if (envFacePass.uSkySunLin !== null) gl.uniform3fv(envFacePass.uSkySunLin, skySunLin);
    if (envFacePass.uEnvSkyMist !== null) gl.uniform1f(envFacePass.uEnvSkyMist, skyMist);
    if (envFacePass.uSkyExtA !== null) gl.uniform4fv(envFacePass.uSkyExtA, skyExtA);
    if (envFacePass.uSkyExtB !== null) gl.uniform4fv(envFacePass.uSkyExtB, skyExtB);
    if (envFacePass.uSkyUseTex !== null) gl.uniform1f(envFacePass.uSkyUseTex, skyUseTex);
    if (envFacePass.uEnvTime !== null) gl.uniform1f(envFacePass.uEnvTime, camPosTime[3]);
    for (let f = 0; f < 6; f++) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, envSrcCube, 0);
      gl.uniform1i(envFacePass.uFace, f);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, envSrcCube);
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);

    setProg(envPrefilterPass.prog);
    for (let m = 0; m < ENV_CUBE_MIPS; m++) {
      const sz = Math.max(1, ENV_CUBE_SIZE >> m);
      gl.viewport(0, 0, sz, sz);
      gl.uniform1f(envPrefilterPass.uRoughness, m / (ENV_CUBE_MIPS - 1));
      for (let f = 0; f < 6; f++) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, envPrefilterCube, m);
        gl.uniform1i(envPrefilterPass.uFace, f);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }

    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, envPrefilterCube);
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D, null);
    stTex9 = null;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
    stTex0 = null;
    const restore = usingSceneFbo && sceneFbo
      ? (msaaSamples > 1 && msaaFbo && msaaDirty ? msaaFbo : sceneFbo)
      : null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, restore);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function runSsaoPass() {
    if (!sceneFbo || !ssaoFboA || !ssaoFboB || !hasWorldCam) return;
    resolveMsaaScene();
    setDepthTest(false);
    setDepthWrite(false);
    setBlend(false);
    setCull(false);
    setVao(emptyVao);

    gl.bindFramebuffer(gl.FRAMEBUFFER, ssaoFboA);
    gl.viewport(0, 0, ssaoW, ssaoH);
    setProg(ssaoPass.prog);
    setTexUnit(0, sceneDepthTex);
    gl.uniformMatrix4fv(ssaoPass.uInvViewProj, false, worldCamInvViewProj);
    gl.uniformMatrix4fv(ssaoPass.uViewProj, false, worldCamViewProj);
    gl.uniform3fv(ssaoPass.uCamPos, worldCamPos);
    gl.uniform2f(ssaoPass.uInvFullRes, 1.0 / Math.max(1, rtWidth), 1.0 / Math.max(1, rtHeight));
    gl.uniform4fv(ssaoPass.uSsaoParams, ssaoParams);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    setProg(ssaoBlurPass.prog);
    gl.uniformMatrix4fv(ssaoBlurPass.uInvViewProj, false, worldCamInvViewProj);
    gl.uniform3fv(ssaoBlurPass.uCamPos, worldCamPos);

    gl.bindFramebuffer(gl.FRAMEBUFFER, ssaoFboB);
    setTexUnit(0, ssaoTexA);
    setTexUnit(1, sceneDepthTex);
    gl.uniform2f(ssaoBlurPass.uDir, 1.0 / ssaoW, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, ssaoFboA);
    setTexUnit(0, ssaoTexB);
    setTexUnit(1, sceneDepthTex);
    gl.uniform2f(ssaoBlurPass.uDir, 0.0, 1.0 / ssaoH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    setTexUnit(1, null);
  }

  function applyDrawFlags(flags) {
    const depthTest = (flags & 1) === 0;
    const additive = (flags & 8) !== 0;
    const blend = (flags & 2) !== 0 || additive;
    const cull = (flags & 4) === 0;
    const noDepthWrite = (flags & 32) !== 0;
    setDepthTest(depthTest);
    setDepthWrite(depthTest && !blend && !noDepthWrite);
    setBlend(blend, additive ? 7 : 6);
    setCull(cull);
  }

  function applyPartDrawFlags(flags, mat) {
    const depthTest = (flags & 1) === 0;
    const additive = (flags & 8) !== 0;
    const blend = (flags & 2) !== 0 || additive || mat.alphaMode === 'BLEND';
    const cull = (flags & 4) === 0 && !mat.doubleSided;
    const noDepthWrite = (flags & 32) !== 0;
    setDepthTest(depthTest);
    setDepthWrite(depthTest && !blend && !noDepthWrite);
    setBlend(blend, additive ? 7 : 6);
    setCull(cull);
  }

  function ensureCamInverse() {
    if (camInvVersion !== camVersion) {
      invertMat4(camInvViewProj, camViewProj);
      camInvVersion = camVersion;
    }
    return camInvViewProj;
  }

  function multiplyPoint4(m, x, y, z) {
    return [
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14],
      m[3] * x + m[7] * y + m[11] * z + m[15],
    ];
  }

  function multiplyDir4(m, x, y, z) {
    return [
      m[0] * x + m[4] * y + m[8] * z,
      m[1] * x + m[5] * y + m[9] * z,
      m[2] * x + m[6] * y + m[10] * z,
      m[3] * x + m[7] * y + m[11] * z,
    ];
  }

  function unprojectPoint(inv, x, y, z) {
    const p = multiplyPoint4(inv, x, y, z);
    const iw = Math.abs(p[3]) > 1e-7 ? 1 / p[3] : 1;
    return [p[0] * iw, p[1] * iw, p[2] * iw];
  }

  function sub3(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }

  function normalize3(v, fb) {
    const l = Math.hypot(v[0], v[1], v[2]);
    if (l > 1e-7) return [v[0] / l, v[1] / l, v[2] / l];
    return fb;
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function updateCameraDerived() {
    const inv = ensureCamInverse();
    const pNear = unprojectPoint(inv, 0, 0, -1);
    const pFar = unprojectPoint(inv, 0, 0, 1);
    const fwd = normalize3(sub3(pFar, pNear), [0, 0, -1]);
    const pR = unprojectPoint(inv, 1, 0, 0);
    const pL = unprojectPoint(inv, -1, 0, 0);
    const right = normalize3(sub3(pR, pL), [1, 0, 0]);
    const pU = unprojectPoint(inv, 0, 1, 0);
    const pD = unprojectPoint(inv, 0, -1, 0);
    const up = normalize3(sub3(pU, pD), [0, 1, 0]);
    camForward.set(fwd);
    const key = normalize3([camKeyDirAmbient[0], camKeyDirAmbient[1], camKeyDirAmbient[2]], [-0.48, 0.78, -0.38]);
    keyDirView[0] = dot3(key, right);
    keyDirView[1] = dot3(key, up);
    keyDirView[2] = -dot3(key, fwd);
    const sun = hasSkySunDir
      ? normalize3([skySunDir[0], skySunDir[1], skySunDir[2]], key)
      : key;
    const clip = multiplyDir4(camViewProj, sun[0], sun[1], sun[2]);
    let sx = 0.5;
    let sy = 0.5;
    let sz = 0;
    if (clip[3] > 1e-5) {
      const invw = 1 / clip[3];
      const nx = clip[0] * invw;
      const ny = clip[1] * invw;
      sx = Math.min(1, Math.max(0, nx * 0.5 + 0.5));
      sy = Math.min(1, Math.max(0, ny * 0.5 + 0.5));
      const facing = dot3(sun, fwd);
      if (facing > 0 && nx >= -1 && nx <= 1 && ny >= -1 && ny <= 1) {
        sz = Math.min(1, Math.max(0, facing));
      }
    }
    sunScreenPos[0] = sx;
    sunScreenPos[1] = sy;
    sunScreenPos[2] = sz;
    sunScreenPos[3] = sun[1];
  }

  function syncWorldMaterialUniforms(pass, roughness, metallic, materialId, materialFlags) {
    if (pass.uWorldRoughness !== null) gl.uniform1f(pass.uWorldRoughness, roughness);
    if (pass.uWorldMetallic !== null) gl.uniform1f(pass.uWorldMetallic, metallic);
    if (pass.uMaterialId !== null) gl.uniform1i(pass.uMaterialId, materialId);
    if (pass.uMaterialFlags !== null) gl.uniform1i(pass.uMaterialFlags, materialFlags);
    if (pass.uMatClearcoatSss !== null) gl.uniform4f(pass.uMatClearcoatSss, 0.0, 0.0, 0.0, 0.0);
  }

  function syncLitUniforms(pass) {
    if (pass.camVersion !== camVersion) {
      pass.camVersion = camVersion;
      gl.uniformMatrix4fv(pass.uViewProj, false, camViewProj);
      if (pass.uCamPosTime) gl.uniform4fv(pass.uCamPosTime, camPosTime);
      if (pass.uKeyDirAmbient) gl.uniform4fv(pass.uKeyDirAmbient, camKeyDirAmbient);
      if (pass.uInvViewProj) gl.uniformMatrix4fv(pass.uInvViewProj, false, camInvViewProj);
      if (pass.uKeyDirView) gl.uniform3fv(pass.uKeyDirView, keyDirView);
      if (pass.uCamForward) gl.uniform3fv(pass.uCamForward, camForward);
      if (pass.uSunScreenPos) gl.uniform4fv(pass.uSunScreenPos, sunScreenPos);
    }
    if (pass.customVersion !== customVersion && pass.uCustomParams) {
      pass.customVersion = customVersion;
      gl.uniform4fv(pass.uCustomParams, customParams);
    }
    if (pass.envVersion !== envVersion) {
      pass.envVersion = envVersion;
      if (pass.uKeyColor) gl.uniform3fv(pass.uKeyColor, envKeyColor);
      if (pass.uSkyAmbientColor) gl.uniform3fv(pass.uSkyAmbientColor, envSkyAmbient);
      if (pass.uGroundAmbientColor) gl.uniform3fv(pass.uGroundAmbientColor, envGroundAmbient);
      if (pass.uFogColorDensity) gl.uniform4fv(pass.uFogColorDensity, envFogColorDensity);
      if (pass.uFogHeightParams) gl.uniform4fv(pass.uFogHeightParams, fogHeightParams);
      if (pass.uFogHorizonColor) gl.uniform3fv(pass.uFogHorizonColor, fogHorizonColor);
      if (pass.uEnvZenith) gl.uniform3fv(pass.uEnvZenith, envZenith);
      if (pass.uEnvHorizon) gl.uniform3fv(pass.uEnvHorizon, envHorizon);
      if (pass.uEnvNadir) gl.uniform3fv(pass.uEnvNadir, envNadir);
      if (pass.uEnvSpecStrength) gl.uniform1f(pass.uEnvSpecStrength, envSpecStrength);
    }
    if (pass.lightVersion !== lightVersion && pass.uLightCount) {
      pass.lightVersion = lightVersion;
      gl.uniform1i(pass.uLightCount, lightCount);
      gl.uniform4fv(pass.uLightPosRad, lightPosRad);
      gl.uniform4fv(pass.uLightColInt, lightColInt);
    }
    if (pass.dynLightVersion !== dynLightVersion && pass.uDynLightCount) {
      pass.dynLightVersion = dynLightVersion;
      gl.uniform1i(pass.uDynLightCount, dynLightCount);
      gl.uniform4fv(pass.uDynLightPosRad, dynLightPosRad);
      gl.uniform4fv(pass.uDynLightColInt, dynLightColInt);
    }
    if (pass.uLightViewProj && pass.shadowVersion !== shadowVersion) {
      pass.shadowVersion = shadowVersion;
      gl.uniformMatrix4fv(pass.uLightViewProj, false, lightViewProj);
      if (pass.uShadowParams) gl.uniform4fv(pass.uShadowParams, shadowParams);
      if (pass.uFarLightViewProj) gl.uniformMatrix4fv(pass.uFarLightViewProj, false, farLightViewProj);
      if (pass.uShadowCascade) gl.uniform4fv(pass.uShadowCascade, shadowCascadeParams);
    }
    if (pass.uWindParams) gl.uniform4fv(pass.uWindParams, windParams);
    syncPathUniforms(pass);
  }

  function syncShadowUniforms(pass) {
    if (pass.shadowVersion !== shadowVersion) {
      pass.shadowVersion = shadowVersion;
      gl.uniformMatrix4fv(pass.uLightViewProj, false, activeShadowVp);
    }
    if (pass.uCamPosTime) gl.uniform4fv(pass.uCamPosTime, camPosTime);
    if (pass.uWindParams) gl.uniform4fv(pass.uWindParams, windParams);
  }

  function bindGlbPart(pass, part, flags) {
    const mat = part.material;
    applyPartDrawFlags(flags, mat);
    setTexUnit(0, mat.baseMap);
    setTexUnit(1, mat.mrMap);
    setTexUnit(2, mat.emissiveMap);
    setTexUnit(3, mat.normalMap);
    setTexUnit(6, mat.occlusionMap ?? mat.mrMap);
    gl.uniformMatrix4fv(pass.uPartModel, false, part.nodeMatrix);
    gl.uniform4f(pass.uBaseColor, mat.baseColor[0], mat.baseColor[1], mat.baseColor[2], mat.baseColor[3]);
    gl.uniform3f(pass.uEmissiveFactor, mat.emissive[0], mat.emissive[1], mat.emissive[2]);
    gl.uniform4f(
      pass.uMatPbr,
      mat.metallic,
      mat.roughness,
      mat.transmission > 0.001 ? mat.transmission : 0.0,
      mat.alphaMode === 'MASK' ? mat.alphaCutoff : 0.0,
    );
    gl.uniform2f(pass.uNormalInfo, mat.hasNormalMap ? 1.0 : 0.0, mat.normalScale);
    if (pass.uOcclusionStrength !== null) {
      gl.uniform1f(pass.uOcclusionStrength, mat.occlusionStrength ?? 1.0);
    }
    if (pass.uMaterialId !== null) {
      gl.uniform1i(pass.uMaterialId, mat.materialId ?? 0);
    }
    if (pass.uMaterialFlags !== null) {
      gl.uniform1i(pass.uMaterialFlags, mat.materialFlags ?? 0);
    }
    const a2c = mat.alphaMode === 'MASK' && msaaSamples > 1;
    if (pass.uAlphaToCoverage !== undefined && pass.uAlphaToCoverage !== null) {
      gl.uniform1f(pass.uAlphaToCoverage, a2c ? 1.0 : 0.0);
    }
    if (pass.uMatClearcoatSss !== undefined && pass.uMatClearcoatSss !== null) {
      const cc = Math.min(1, Math.max(0, Number.isFinite(mat.clearcoat) ? mat.clearcoat : 0));
      const ccr = Math.min(1, Math.max(0, Number.isFinite(mat.clearcoat_roughness) ? mat.clearcoat_roughness : 0));
      const sss = Math.min(2, Math.max(0, Number.isFinite(mat.subsurface) ? mat.subsurface : 0));
      gl.uniform4f(pass.uMatClearcoatSss, cc, ccr, sss, 0.0);
    }
    setSsrMaskForDraw(pass, mat.alphaMode !== 'BLEND');
    setAlphaToCoverage(a2c);
  }

  function uploadBonePalette(data, palOff, poseCount, bonesPerPose) {
    if (lastBonePalOff === palOff && lastBonePoseCount === poseCount && lastBonePalBones === bonesPerPose) return;
    lastBonePalOff = palOff;
    lastBonePoseCount = poseCount;
    lastBonePalBones = bonesPerPose;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, boneTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    if (poseCount > boneTexCapRows) {
      boneTexCapRows = Math.max(64, Math.max(poseCount, boneTexCapRows * 2));
      bonePalPad = new Float32Array(boneTexCapRows * 256);
      for (let r = 0; r < boneTexCapRows; r++) {
        bonePalPad.set(identityBones.subarray(0, 256), r * 256);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, BONE_TEX_WIDTH, boneTexCapRows, 0, gl.RGBA, gl.FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 0);
    }
    const wide = bonesPerPose > 16;
    const stride = wide ? 512 : 256;
    const uploadWidth = wide ? BONE_TEX_WIDTH : 64;
    const palFloats = poseCount * stride;
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      uploadWidth,
      poseCount,
      gl.RGBA,
      gl.FLOAT,
      data.subarray(palOff, palOff + palFloats),
    );
    if (!wide) {
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        64,
        0,
        64,
        poseCount,
        gl.RGBA,
        gl.FLOAT,
        bonePalPad.subarray(0, poseCount * 256),
      );
    }
    gl.activeTexture(gl.TEXTURE0);
  }

  function drawPartWithMode(part, instCount, useSkinnedInst, extLayout = false, instBuffer = null) {
    if (useSkinnedInst && instCount > 0) {
      setVao(part.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, skinnedInstVbo);
      for (let loc = 10; loc < 16; loc++) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 96, (loc - 10) * 16);
        gl.vertexAttribDivisor(loc, 1);
      }
      if (part.indexType !== null) {
        gl.drawElementsInstanced(part.mode, part.count, part.indexType, 0, instCount);
      } else {
        gl.drawArraysInstanced(part.mode, 0, part.count, instCount);
      }
      for (let loc = 10; loc < 16; loc++) {
        gl.disableVertexAttribArray(loc);
      }
    } else if (instCount > 0) {
      if (extLayout && instBuffer) {
        setVao(part.instExtVao ?? part.instVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuffer);
        gl.enableVertexAttribArray(6);
        gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 64, 0);
        gl.vertexAttribDivisor(6, 1);
        gl.enableVertexAttribArray(7);
        gl.vertexAttribPointer(7, 4, gl.FLOAT, false, 64, 16);
        gl.vertexAttribDivisor(7, 1);
        gl.enableVertexAttribArray(8);
        gl.vertexAttribPointer(8, 4, gl.FLOAT, false, 64, 32);
        gl.vertexAttribDivisor(8, 1);
        gl.enableVertexAttribArray(10);
        gl.vertexAttribPointer(10, 4, gl.FLOAT, false, 64, 48);
        gl.vertexAttribDivisor(10, 1);
      } else {
        setVao(part.instVao);
      }
      if (part.indexType !== null) {
        gl.drawElementsInstanced(part.mode, part.count, part.indexType, 0, instCount);
      } else {
        gl.drawArraysInstanced(part.mode, 0, part.count, instCount);
      }
    } else {
      setVao(part.vao);
      if (part.indexType !== null) {
        gl.drawElements(part.mode, part.count, part.indexType, 0);
      } else {
        gl.drawArrays(part.mode, 0, part.count);
      }
    }
  }

  function drawGlbParts(
    pass,
    asset,
    partMask,
    flags,
    instCount,
    useSkinnedInst = false,
    extLayout = false,
    instBuffer = null,
    cullMin = 0.0,
    cullMax = 0.0,
  ) {
    if (pass.uInstanceExt !== undefined && pass.uInstanceExt !== null) {
      gl.uniform1f(pass.uInstanceExt, extLayout ? 1.0 : 0.0);
    }
    if (pass.uInstanceCull !== undefined && pass.uInstanceCull !== null) {
      gl.uniform4f(pass.uInstanceCull, cullMin, cullMax, 0.0, 0.0);
    }
    const parts = asset.parts;
    const passes = asset.hasBlend ? 2 : 1;
    for (let p = 0; p < passes; p++) {
      const wantBlend = p === 1;
      for (let k = 0; k < parts.length; k++) {
        const part = parts[k];
        if (asset.hasBlend && (part.material.alphaMode === 'BLEND') !== wantBlend) continue;
        if (part.partIndex < 32 && ((partMask >>> part.partIndex) & 1) === 0) continue;
        if (part.count === 0) continue;
        bindGlbPart(pass, part, flags);
        drawPartWithMode(part, instCount, useSkinnedInst, extLayout, instBuffer);
      }
    }
    setAlphaToCoverage(false);
  }

  function drawShadowParts(
    opaquePass,
    maskPass,
    asset,
    partMask,
    instCount,
    modelMat,
    bones,
    tintAlpha,
    useSkinnedInst = false,
    maxPoseRow = 0,
    extLayout = false,
    instBuffer = null,
    cullMin = 0.0,
    cullMax = 0.0,
  ) {
    setDepthTest(true);
    setDepthWrite(true);
    setBlend(false);
    let opaqueBound = false;
    let maskBound = false;
    const parts = asset.parts;
    for (let k = 0; k < parts.length; k++) {
      const part = parts[k];
      const mat = part.material;
      if (mat.alphaMode === 'BLEND') continue;
      if (part.partIndex < 32 && ((partMask >>> part.partIndex) & 1) === 0) continue;
      if (part.count === 0) continue;
      const isMask = mat.alphaMode === 'MASK';
      const pass = isMask ? maskPass : opaquePass;
      setProg(pass.prog);
      syncShadowUniforms(pass);
      if (pass.uInstanceExt !== undefined && pass.uInstanceExt !== null) {
        gl.uniform1f(pass.uInstanceExt, extLayout ? 1.0 : 0.0);
      }
      if (pass.uInstanceCull !== undefined && pass.uInstanceCull !== null) {
        gl.uniform4f(pass.uInstanceCull, cullMin, cullMax, 0.0, 0.0);
      }
      if (isMask) {
        if (!maskBound) {
          maskBound = true;
          if (modelMat && pass.uModel) gl.uniformMatrix4fv(pass.uModel, false, modelMat);
          if (bones && pass.uBones) gl.uniformMatrix4fv(pass.uBones, false, bones);
          if (pass.uMaxPoseRow !== null) gl.uniform1i(pass.uMaxPoseRow, maxPoseRow);
        }
        setTexUnit(0, mat.baseMap);
        if (pass.uAlphaParams) {
          gl.uniform2f(pass.uAlphaParams, mat.baseColor[3] * tintAlpha, mat.alphaCutoff);
        }
      } else if (!opaqueBound) {
        opaqueBound = true;
        if (modelMat && pass.uModel) gl.uniformMatrix4fv(pass.uModel, false, modelMat);
        if (bones && pass.uBones) gl.uniformMatrix4fv(pass.uBones, false, bones);
        if (pass.uMaxPoseRow !== null) gl.uniform1i(pass.uMaxPoseRow, maxPoseRow);
      }
      setCull(!mat.doubleSided);
      gl.uniformMatrix4fv(pass.uPartModel, false, part.nodeMatrix);
      drawPartWithMode(part, instCount, useSkinnedInst, extLayout, instBuffer);
    }
  }

  function bindSpotShadowAtlasUnit() {
    let anyActive = false;
    for (let t = 0; t < MAX_SPOT_SHADOWS; t++) {
      if (spotShadowActive[t]) anyActive = true;
    }
    gl.activeTexture(gl.TEXTURE12);
    gl.bindTexture(gl.TEXTURE_2D, anyActive && spotShadowAtlasTex ? spotShadowAtlasTex : spotShadowFallbackTex);
    gl.activeTexture(gl.TEXTURE0);
  }

  function runContactShadows() {
    if (contactParams[0] <= 0.001 || !hasWorldCam || !sceneColorOnlyFbo || !sceneDepthTex) return;
    const pass = getContactShadowPass();
    setDepthTest(false);
    setDepthWrite(false);
    setBlend(true, 2);
    setCull(false);
    setVao(emptyVao);
    setProg(pass.prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneColorOnlyFbo);
    gl.viewport(0, 0, rtWidth, rtHeight);
    setTexUnit(0, sceneDepthTex);
    const kx = camKeyDirAmbient[0];
    const ky = camKeyDirAmbient[1];
    const kz = camKeyDirAmbient[2];
    const klen = Math.hypot(kx, ky, kz);
    if (klen > 1e-6) {
      contactKeyDir[0] = kx / klen;
      contactKeyDir[1] = ky / klen;
      contactKeyDir[2] = kz / klen;
    } else {
      contactKeyDir[0] = -0.48;
      contactKeyDir[1] = 0.78;
      contactKeyDir[2] = -0.38;
    }
    gl.uniformMatrix4fv(pass.uWorldViewProj, false, worldCamViewProj);
    gl.uniformMatrix4fv(pass.uWorldInvViewProj, false, worldCamInvViewProj);
    gl.uniform3fv(pass.uCamPos, worldCamPos);
    gl.uniform3fv(pass.uKeyDir, contactKeyDir);
    gl.uniform4fv(pass.uContactParams, contactParams);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function runVolumetricCones() {
    if (!spotVolumetricAny || spotLightCount <= 0 || !hasWorldCam || !sceneColorOnlyFbo || !sceneDepthTex) return;
    const pass = getVolumetricConePass();
    setDepthTest(false);
    setDepthWrite(false);
    setBlend(true, 5);
    setCull(false);
    setVao(emptyVao);
    setProg(pass.prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneColorOnlyFbo);
    gl.viewport(0, 0, rtWidth, rtHeight);
    setTexUnit(0, sceneDepthTex);
    bindSpotShadowAtlasUnit();
    gl.uniformMatrix4fv(pass.uInvViewProj, false, worldCamInvViewProj);
    gl.uniform3fv(pass.uCamPos, worldCamPos);
    updateSpotShadowIdxUniform();
    if (pass.uSpotPosRange !== null) gl.uniform4fv(pass.uSpotPosRange, spotPosRange);
    if (pass.uSpotDirInner !== null) gl.uniform4fv(pass.uSpotDirInner, spotDirInner);
    if (pass.uSpotColOuter !== null) gl.uniform4fv(pass.uSpotColOuter, spotColOuter);
    if (pass.uSpotVolParams !== null) gl.uniform4fv(pass.uSpotVolParams, spotVolParams);
    if (pass.uSpotShadowBias !== null) gl.uniform4fv(pass.uSpotShadowBias, spotShadowBias);
    if (pass.uSpotShadowIdx !== null) gl.uniform4iv(pass.uSpotShadowIdx, spotShadowIdxUniform);
    if (pass.uSpotShadowVp !== null) gl.uniformMatrix4fv(pass.uSpotShadowVp, false, spotShadowVp);
    if (pass.uSpotLightCount !== null) gl.uniform1i(pass.uSpotLightCount, spotLightCount);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function runSsrPass() {
    if (ssrParams[0] <= 0.001 || !hasWorldCam || !sceneFbo || !sceneDepthTex) return false;
    if (!ensureSceneHdrB()) return false;
    const pass = getSsrPass();
    setDepthTest(false);
    setDepthWrite(false);
    setBlend(false);
    setCull(false);
    setVao(emptyVao);
    setProg(pass.prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneHdrBFbo);
    gl.viewport(0, 0, rtWidth, rtHeight);
    setTexUnit(0, sceneColorTex);
    setTexUnit(1, sceneDepthTex);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, envPrefilterCube);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniformMatrix4fv(pass.uWorldViewProj, false, worldCamViewProj);
    gl.uniformMatrix4fv(pass.uWorldInvViewProj, false, worldCamInvViewProj);
    gl.uniform3fv(pass.uCamPos, worldCamPos);
    if (pass.uEnvSpecStrength !== null) gl.uniform1f(pass.uEnvSpecStrength, envSpecStrength);
    if (pass.uSsrParamsA !== null) gl.uniform4f(pass.uSsrParamsA, ssrParams[0], ssrParams[1], ssrParams[2], ssrParams[3]);
    if (pass.uSsrParamsB !== null) gl.uniform4f(pass.uSsrParamsB, ssrParams[4], ssrParams[5], ssrParams[6], 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    setTexUnit(1, null);
    return true;
  }

  function drawDecals(data, count, off) {
    if (inShadowPass || !usingSceneFbo || !sceneFbo || !sceneColorOnlyFbo || !sceneDepthTex) return;
    if (count <= 0 || off + count * DECAL_STRIDE > data.length) return;
    if (msaaDirty) resolveMsaaScene();
    ensureDecalResources();
    const pass = getDecalPass();
    const prevDepthTest = stDepthTest;
    const prevDepthWrite = stDepthWrite;
    const prevBlend = stBlend;
    const prevBlendMode = stBlendMode;
    const prevCull = stCull;
    const prevMaskBits = curColorMaskBits;
    const ssrEnabled = ssrParams[0] > 0.001;
    setDepthTest(false);
    setDepthWrite(false);
    setCull(true);
    gl.cullFace(gl.FRONT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneColorOnlyFbo);
    gl.viewport(0, 0, rtWidth, rtHeight);
    setTexUnit(0, sceneDepthTex);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, shadowCascadeParams[2] > 0.5 && shadowFarTex ? shadowFarTex : shadowFarDummyTex);
    gl.activeTexture(gl.TEXTURE0);
    setVao(decalVao);
    setProg(pass.prog);
    const worldVp = hasWorldCam ? worldCamViewProj : camViewProj;
    const worldInv = hasWorldCam ? worldCamInvViewProj : camInvViewProj;
    if (pass.uWorldViewProj !== null) gl.uniformMatrix4fv(pass.uWorldViewProj, false, worldVp);
    if (pass.uWorldInvViewProj !== null) gl.uniformMatrix4fv(pass.uWorldInvViewProj, false, worldInv);
    if (pass.uLightViewProj !== null) gl.uniformMatrix4fv(pass.uLightViewProj, false, lightViewProj);
    if (pass.uFarLightViewProj !== null) gl.uniformMatrix4fv(pass.uFarLightViewProj, false, farLightViewProj);
    if (pass.uShadowParams !== null) gl.uniform4fv(pass.uShadowParams, shadowParams);
    if (pass.uShadowCascade !== null) gl.uniform4fv(pass.uShadowCascade, shadowCascadeParams);
    if (pass.uCamPosTime !== null) gl.uniform4fv(pass.uCamPosTime, camPosTime);
    if (pass.uKeyDirAmbient !== null) gl.uniform4fv(pass.uKeyDirAmbient, camKeyDirAmbient);
    if (pass.uKeyColor !== null) gl.uniform3fv(pass.uKeyColor, envKeyColor);
    if (pass.uSkyAmbientColor !== null) gl.uniform3fv(pass.uSkyAmbientColor, envSkyAmbient);
    if (pass.uGroundAmbientColor !== null) gl.uniform3fv(pass.uGroundAmbientColor, envGroundAmbient);
    if (pass.uFogColorDensity !== null) gl.uniform4fv(pass.uFogColorDensity, envFogColorDensity);
    if (pass.uFogHeightParams !== null) gl.uniform4fv(pass.uFogHeightParams, fogHeightParams);
    if (pass.uFogHorizonColor !== null) gl.uniform3fv(pass.uFogHorizonColor, fogHorizonColor);
    let runStart = 0;
    while (runStart < count) {
      const base0 = off + runStart * DECAL_STRIDE;
      const texId = Math.round(data[base0 + 36]);
      const flags0 = Math.round(data[base0 + 39]);
      const kind = (flags0 & DECAL_FLAG_MULTIPLY) !== 0 ? 1 : ((flags0 & DECAL_FLAG_EMISSIVE) !== 0 ? 2 : 0);
      let runEnd = runStart + 1;
      let hasWet = (flags0 & DECAL_FLAG_WRITE_WETNESS) !== 0;
      while (runEnd < count) {
        const base = off + runEnd * DECAL_STRIDE;
        const nTex = Math.round(data[base + 36]);
        const nFlags = Math.round(data[base + 39]);
        const nKind = (nFlags & DECAL_FLAG_MULTIPLY) !== 0 ? 1 : ((nFlags & DECAL_FLAG_EMISSIVE) !== 0 ? 2 : 0);
        if (nTex !== texId || nKind !== kind) break;
        if ((nFlags & DECAL_FLAG_WRITE_WETNESS) !== 0) hasWet = true;
        runEnd++;
      }
      const runLen = runEnd - runStart;
      const needed = runLen * DECAL_STRIDE;
      gl.bindBuffer(gl.ARRAY_BUFFER, decalInstVbo);
      if (needed > decalInstCapFloats) {
        decalInstCapFloats = Math.max(needed, decalInstCapFloats * 2);
        gl.bufferData(gl.ARRAY_BUFFER, decalInstCapFloats * 4, gl.DYNAMIC_DRAW);
      }
      const runOff = off + runStart * DECAL_STRIDE;
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, runOff, needed);
      const slot = texId >= 0 && texId < MAX_TEXTURES ? textures[texId] : null;
      const decalTex = slot && slot.glTex ? slot.glTex : fallbacks.whiteSrgb;
      setTexUnit(1, decalTex);
      if (pass.uDecalTexPremul !== null) gl.uniform1f(pass.uDecalTexPremul, slot && slot.premultiplied ? 1.0 : 0.0);
      if (pass.uDecalTexSrgb !== null) gl.uniform1f(pass.uDecalTexSrgb, slot ? (slot.srgb ? 1.0 : 0.0) : 1.0);
      setColorMask(true, true, true, false);
      setBlendEquation(gl.FUNC_ADD);
      const blendMode = kind === 1 ? 2 : (kind === 2 ? 7 : 6);
      setBlend(true, blendMode);
      if (pass.uDecalPassMode !== null) gl.uniform1f(pass.uDecalPassMode, 0.0);
      gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, runLen);
      if (hasWet && ssrEnabled) {
        setColorMask(false, false, false, true);
        setBlendEquation(gl.MAX);
        setBlend(true, 8);
        if (pass.uDecalPassMode !== null) gl.uniform1f(pass.uDecalPassMode, 1.0);
        gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, runLen);
      }
      runStart = runEnd;
    }
    setTexUnit(1, null);
    setColorMask(!!(prevMaskBits & 1), !!(prevMaskBits & 2), !!(prevMaskBits & 4), !!(prevMaskBits & 8));
    setBlendEquation(gl.FUNC_ADD);
    gl.cullFace(gl.BACK);
    setCull(prevCull);
    setDepthTest(prevDepthTest);
    setDepthWrite(prevDepthWrite);
    if (prevBlend) setBlend(true, prevBlendMode >= 0 ? prevBlendMode : 0);
    else setBlend(false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.viewport(0, 0, rtWidth, rtHeight);
  }

  function runPostProcess(threshold, bloomStrength, vignette, exposure) {
    if (!usingSceneFbo || !sceneFbo) return;
    resolveMsaaScene();
    usingSceneFbo = false;
    setDepthTest(false);
    setDepthWrite(false);
    setBlend(false);
    setCull(false);
    setVao(emptyVao);

    if (contactParams[0] > 0.001 && hasWorldCam && sceneColorOnlyFbo && sceneDepthTex) {
      runContactShadows();
    }
    if (spotVolumetricAny && spotLightCount > 0 && hasWorldCam && sceneColorOnlyFbo && sceneDepthTex) {
      runVolumetricCones();
    }
    const ssaoEnabled = ssaoParams[0] > 0.001 && hasWorldCam && ssaoFboA && ssaoFboB;
    if (ssaoEnabled && !ssaoCapturedBeforeClear) {
      runSsaoPass();
    }
    let hdrSrcTex = sceneColorTex;
    if (ssrParams[0] > 0.001 && hasWorldCam && runSsrPass()) {
      hdrSrcTex = sceneHdrBTex;
    }
    setDepthTest(false);
    setDepthWrite(false);
    setBlend(false);
    setCull(false);
    setVao(emptyVao);

    let bloomTex = fallbacks.blackSrgb;
    if (bloomStrength > 0.001 && bloomMips.length === BLOOM_MIPS) {
      setProg(bloomDown.prog);
      for (let m = 0; m < BLOOM_MIPS; m++) {
        const dst = bloomMips[m];
        const srcTex = m === 0 ? hdrSrcTex : bloomMips[m - 1].tex;
        const srcW = m === 0 ? rtWidth : bloomMips[m - 1].w;
        const srcH = m === 0 ? rtHeight : bloomMips[m - 1].h;
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, dst.w, dst.h);
        setTexUnit(0, srcTex);
        gl.uniform2f(bloomDown.uTexelSize, 1.0 / Math.max(1, srcW), 1.0 / Math.max(1, srcH));
        gl.uniform1f(bloomDown.uThreshold, threshold);
        gl.uniform1f(bloomDown.uUseKaris, m === 0 ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      setProg(bloomUp.prog);
      setBlend(true, 1);
      for (let m = BLOOM_MIPS - 1; m > 0; m--) {
        const src = bloomMips[m];
        const dst = bloomMips[m - 1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, dst.w, dst.h);
        setTexUnit(0, src.tex);
        gl.uniform2f(bloomUp.uTexelSize, 1.0 / Math.max(1, src.w), 1.0 / Math.max(1, src.h));
        gl.uniform1f(bloomUp.uWeight, 0.55);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      setBlend(false);
      bloomTex = bloomMips[0].tex;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    setProg(postPass.prog);
    setTexUnit(0, hdrSrcTex);
    setTexUnit(1, bloomTex);
    setTexUnit(2, sceneDepthTex);
    setTexUnit(3, ssaoEnabled ? ssaoTexA : fallbacks.whiteLinear);
    const postExp = exposure > 0.001 ? exposure : 1.0;
    const effExposure = postExp * camExposure;
    const rw = Math.max(1, canvas.width);
    const rh = Math.max(1, canvas.height);
    gl.uniform2f(postPass.uInvRes, 1.0 / rw, 1.0 / rh);
    if (postPass.uResolution) gl.uniform2f(postPass.uResolution, rw, rh);
    if (postPass.uTime) gl.uniform1f(postPass.uTime, camPosTime[3]);
    if (postPass.uExposure) gl.uniform1f(postPass.uExposure, effExposure);
    if (postPass.uVignette) gl.uniform1f(postPass.uVignette, vignette);
    gl.uniform4f(postPass.uPostParams, threshold, bloomStrength, vignette, effExposure);
    gl.uniform4fv(postPass.uOutlineParams, outlineParams);
    gl.uniform3fv(postPass.uOutlineColor, outlineColor);
    if (postPass.uPostGrade) gl.uniform4fv(postPass.uPostGrade, postGrade);
    postAnalog[3] = frameCounter * 0.0166667;
    if (postPass.uPostAnalog) gl.uniform4fv(postPass.uPostAnalog, postAnalog);
    if (postPass.uSsaoMode !== null) {
      gl.uniform1f(postPass.uSsaoMode, ssaoEnabled ? (ssaoCapturedBeforeClear ? 2.0 : 1.0) : 0.0);
    }
    if (postPass.uTonemapMode !== null) {
      gl.uniform1i(postPass.uTonemapMode, tonemapMode);
    }
    if (postPass.uInvViewProj) gl.uniformMatrix4fv(postPass.uInvViewProj, false, camInvViewProj);
    const worldVp = hasWorldCam ? worldCamViewProj : camViewProj;
    const worldInv = hasWorldCam ? worldCamInvViewProj : camInvViewProj;
    if (!hasPrevWorldCam || motionBlurReset) prevWorldCamVp.set(worldVp);
    const mbHasPrev = motionBlurParams[0] > 0.001 && hasPrevWorldCam && !motionBlurReset ? 1.0 : 0.0;
    if (postPass.uWorldInvViewProj) gl.uniformMatrix4fv(postPass.uWorldInvViewProj, false, worldInv);
    if (postPass.uPrevViewProj) gl.uniformMatrix4fv(postPass.uPrevViewProj, false, prevWorldCamVp);
    if (postPass.uMotionBlurParams) gl.uniform4f(postPass.uMotionBlurParams, motionBlurParams[0], motionBlurParams[1], motionBlurParams[2], mbHasPrev);
    if (postPass.uKeyDirView) gl.uniform3fv(postPass.uKeyDirView, keyDirView);
    if (postPass.uCamForward) gl.uniform3fv(postPass.uCamForward, camForward);
    if (postPass.uSunScreenPos) gl.uniform4fv(postPass.uSunScreenPos, sunScreenPos);
    if (postPass.uCustomParams) gl.uniform4fv(postPass.uCustomParams, customParams);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    prevWorldCamVp.set(worldVp);
    hasPrevWorldCam = true;
    setTexUnit(1, null);
    setTexUnit(2, null);
    setTexUnit(3, null);
  }

  function configureMeshVao(mesh, hasUv) {
    const byteStride = hasUv ? 48 : 40;
    const bindGeom = (vao) => {
      setVao(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, byteStride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, byteStride, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, byteStride, 24);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, byteStride, 36);
      if (hasUv) {
        gl.enableVertexAttribArray(4);
        gl.vertexAttribPointer(4, 2, gl.FLOAT, false, byteStride, 40);
      } else {
        gl.disableVertexAttribArray(4);
      }
    };
    bindGeom(mesh.vao);
    bindGeom(mesh.instVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceVbo);
    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 48, 0);
    gl.vertexAttribDivisor(6, 1);
    gl.enableVertexAttribArray(7);
    gl.vertexAttribPointer(7, 4, gl.FLOAT, false, 48, 16);
    gl.vertexAttribDivisor(7, 1);
    gl.enableVertexAttribArray(8);
    gl.vertexAttribPointer(8, 4, gl.FLOAT, false, 48, 32);
    gl.vertexAttribDivisor(8, 1);
    mesh.hasUv = hasUv;
    setVao(null);
  }

  function createMeshSlot(hasUv) {
    const mesh = {
      vbo: gl.createBuffer(),
      ibo: gl.createBuffer(),
      vao: gl.createVertexArray(),
      instVao: gl.createVertexArray(),
      vboCapFloats: 0,
      iboCapIndices: 0,
      idxCount: 0,
      hasUv,
    };
    configureMeshVao(mesh, hasUv);
    return mesh;
  }

  function fixAlphaEdgesPixels(data, w, h) {
    const src = new Uint8ClampedArray(data);
    for (let y = 0; y < h; y++) {
      const y0 = y > 0 ? y - 1 : 0;
      const y1 = y + 1 < h ? y + 1 : h - 1;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (src[idx + 3] !== 0) continue;
        const x0 = x > 0 ? x - 1 : 0;
        const x1 = x + 1 < w ? x + 1 : w - 1;
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let ny = y0; ny <= y1; ny++) {
          for (let nx = x0; nx <= x1; nx++) {
            const ni = (ny * w + nx) * 4;
            if (src[ni + 3] > 0) {
              r += src[ni];
              g += src[ni + 1];
              b += src[ni + 2];
              n++;
            }
          }
        }
        if (n > 0) {
          data[idx] = Math.round(r / n);
          data[idx + 1] = Math.round(g / n);
          data[idx + 2] = Math.round(b / n);
        }
      }
    }
  }

  function setTextureImage(texId, bitmap, format = 2, options = {}) {
    if (texId < 0 || texId >= MAX_TEXTURES || !bitmap) return;
    const premul = format !== 3 && !(options && (options.premultiplyAlpha === false || options.normal === true));
    const texSrgb = options && options.srgb === true;
    const texW = bitmap.width || 0;
    const texH = bitmap.height || 0;
    let slot = textures[texId];
    if (!slot) {
      const glTex = gl.createTexture();
      slot = { glTex, format, premultiplied: premul, width: texW, height: texH, srgb: texSrgb };
      textures[texId] = slot;
    } else {
      slot.format = format;
      slot.premultiplied = premul;
      slot.width = texW;
      slot.height = texH;
      slot.srgb = texSrgb;
    }
    setTex0(slot.glTex);
    textureVersion++;
    slot.version = textureVersion;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (format === 3) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bitmap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return;
    }
    const internalFormat = options && options.srgb === true ? gl.SRGB8_ALPHA8 : gl.RGBA8;
    if (options && options.alphaCoverage === true && typeof document !== 'undefined' && bitmap.width > 0 && bitmap.height > 0) {
      const scratch = document.createElement('canvas');
      scratch.width = bitmap.width;
      scratch.height = bitmap.height;
      const ctx = scratch.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0);
        const imgData = ctx.getImageData(0, 0, scratch.width, scratch.height);
        uploadCoverageMipChain(gl, imgData.data, scratch.width, scratch.height, internalFormat, options.alphaCutoff ?? 0.5);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const wrapCov = options.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapCov);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapCov);
        return;
      }
    }
    const isImageBitmap = typeof ImageBitmap !== 'undefined' && bitmap instanceof ImageBitmap;
    if (premul) {
      if (options && options.alreadyPremultiplied === true) {
        gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      } else if (isImageBitmap && typeof document !== 'undefined' && bitmap.width > 0 && bitmap.height > 0) {
        const scratch = document.createElement('canvas');
        scratch.width = bitmap.width;
        scratch.height = bitmap.height;
        const ctx = scratch.getContext('2d');
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, gl.RGBA, gl.UNSIGNED_BYTE, scratch);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        } else {
          gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
        }
      } else {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      }
    } else if (options && options.fixAlphaEdges !== false && typeof document !== 'undefined' && bitmap.width > 0 && bitmap.height > 0) {
      const scratch = document.createElement('canvas');
      scratch.width = bitmap.width;
      scratch.height = bitmap.height;
      const ctx = scratch.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0);
        const imgData = ctx.getImageData(0, 0, scratch.width, scratch.height);
        fixAlphaEdgesPixels(imgData.data, scratch.width, scratch.height);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          internalFormat,
          scratch.width,
          scratch.height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          imgData.data,
        );
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      }
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    }
    if (options && options.filter === 'nearest') {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    } else {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    const wrap = options && options.wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  }

  function uploadMesh(meshId, vertCount, idxCount, data, vertOff, idx, idxOff, stride = 10) {
    if (meshId >= MAX_MESHES) return;
    const hasUv = stride === 12;
    const vertFloats = vertCount * (hasUv ? 12 : 10);
    if (vertOff + vertFloats > data.length || idxOff + idxCount > idx.length) return;
    let mesh = meshes[meshId];
    if (!mesh) {
      mesh = createMeshSlot(hasUv);
      meshes[meshId] = mesh;
    } else if (mesh.hasUv !== hasUv) {
      configureMeshVao(mesh, hasUv);
    }
    mesh.idxCount = idxCount;
    setVao(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    if (vertFloats > 0) {
      const vertView = data.subarray(vertOff, vertOff + vertFloats);
      if (vertFloats > mesh.vboCapFloats) {
        mesh.vboCapFloats = Math.max(vertFloats, mesh.vboCapFloats * 2);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.vboCapFloats * 4, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertView);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    if (idxCount > 0) {
      const idxView = idx.subarray(idxOff, idxOff + idxCount);
      if (idxCount > mesh.iboCapIndices) {
        mesh.iboCapIndices = Math.max(idxCount, mesh.iboCapIndices * 2);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.iboCapIndices * 4, gl.DYNAMIC_DRAW);
      }
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, idxView);
    }
  }

  function destroyGlResources(res) {
    if (!res) return;
    if (res.vaos) {
      for (let i = 0; i < res.vaos.length; i++) gl.deleteVertexArray(res.vaos[i]);
    }
    if (res.buffers) {
      for (let i = 0; i < res.buffers.length; i++) gl.deleteBuffer(res.buffers[i]);
    }
    if (res.textures) {
      for (let i = 0; i < res.textures.length; i++) gl.deleteTexture(res.textures[i]);
    }
  }

  function resetAssetDrawCaches() {
    stTex0 = null;
    stTex1 = null;
    stTex2 = null;
    stTex3 = null;
    stTex6 = null;
    stVao = null;
  }

  function setAsset(assetId, asset) {
    if (assetId < 0 || assetId >= MAX_ASSETS) return;
    const prev = assets[assetId];
    if (prev && prev !== asset && prev.glResources) destroyGlResources(prev.glResources);
    assets[assetId] = asset;
    resetAssetDrawCaches();
  }

  function disposeLodEntry(entry) {
    if (entry && entry.asset && entry.asset.glResources) destroyGlResources(entry.asset.glResources);
  }

  function setAssetLods(assetId, lodEntries) {
    if (assetId < 0 || assetId >= MAX_ASSETS) {
      if (Array.isArray(lodEntries)) {
        for (let i = 0; i < lodEntries.length; i++) disposeLodEntry(lodEntries[i]);
      }
      return;
    }
    const prev = assetLods[assetId];
    if (prev) {
      for (let i = 0; i < prev.length; i++) disposeLodEntry(prev[i]);
    }
    const next = [];
    if (Array.isArray(lodEntries)) {
      for (let i = 0; i < lodEntries.length; i++) {
        const entry = lodEntries[i];
        if (!entry || typeof entry !== 'object') continue;
        const rawDist = entry.minDist !== undefined ? entry.minDist : entry.min_dist;
        const asset = entry.asset ?? null;
        if (!asset || typeof rawDist !== 'number' || !Number.isFinite(rawDist) || rawDist <= 0 || rawDist >= 1e30) {
          disposeLodEntry(entry);
          continue;
        }
        next.push({ minDist: rawDist, asset });
      }
    }
    next.sort((a, b) => a.minDist - b.minDist);
    if (next.length > MAX_ASSET_LODS) {
      for (let i = MAX_ASSET_LODS; i < next.length; i++) disposeLodEntry(next[i]);
      next.length = MAX_ASSET_LODS;
    }
    assetLods[assetId] = next.length > 0 ? next : null;
    resetAssetDrawCaches();
  }

  function assetHasSkinning(asset) {
    if (!asset || !asset.parts || asset.parts.length === 0) return false;
    for (let i = 0; i < asset.parts.length; i++) {
      if (!asset.parts[i].skinned) return false;
    }
    return true;
  }

  function selectAssetLod(assetId, modelSlice, requireSkinned) {
    const base = assetId >= 0 && assetId < MAX_ASSETS ? assets[assetId] : null;
    if (!base) return null;
    const lods = assetLods[assetId];
    if (!lods || lods.length === 0) return base;
    const dx = modelSlice[12] - camPosTime[0];
    const dz = modelSlice[14] - camPosTime[2];
    const dist = Math.sqrt(dx * dx + dz * dz);
    let chosen = base;
    for (let k = 0; k < lods.length; k++) {
      const entry = lods[k];
      if (!entry || !entry.asset) continue;
      if (dist < entry.minDist) break;
      chosen = entry.asset;
    }
    if (chosen !== base && requireSkinned && !assetHasSkinning(chosen)) return base;
    return chosen;
  }

  function drawInstancedAssetBands(assetId, baseAsset, partMask, flags, count, extLayout, vbo, maxDist) {
    const lods = assetId >= 0 && assetId < MAX_ASSETS ? assetLods[assetId] : null;
    const lodCount = lods ? lods.length : 0;
    if (lodCount === 0) {
      if (inShadowPass) {
        drawShadowParts(shadowInst, shadowMaskInst, baseAsset, partMask, count, null, null, 1.0, false, 0, extLayout, vbo, 0, maxDist);
      } else {
        drawGlbParts(glbInst3d, baseAsset, partMask, flags, count, false, extLayout, vbo, 0, maxDist);
      }
      return;
    }
    for (let tierIdx = 0; tierIdx <= lodCount; tierIdx++) {
      const bandMin = tierIdx === 0 ? 0 : lods[tierIdx - 1].minDist;
      const rawMax = tierIdx === lodCount ? 0 : lods[tierIdx].minDist;
      if (maxDist > 0 && bandMin >= maxDist) continue;
      const bandMax = maxDist > 0 && (rawMax <= 0 || rawMax > maxDist) ? maxDist : rawMax;
      const asset = tierIdx === 0 ? baseAsset : lods[tierIdx - 1].asset;
      if (!asset) continue;
      if (inShadowPass) {
        drawShadowParts(shadowInst, shadowMaskInst, asset, partMask, count, null, null, 1.0, false, 0, extLayout, vbo, bandMin, bandMax);
      } else {
        drawGlbParts(glbInst3d, asset, partMask, flags, count, false, extLayout, vbo, bandMin, bandMax);
      }
    }
  }

  function getAssetCount() {
    let n = 0;
    for (let i = 0; i < MAX_ASSETS; i++) {
      if (assets[i]) n++;
    }
    return n;
  }

  function getTextureCount() {
    let n = 0;
    for (let i = 0; i < MAX_TEXTURES; i++) {
      if (textures[i]) n++;
    }
    return n;
  }

  function runPost2D(threshold = 0.95, bloomStrength = 0.0, vignette = 0.0, exposure = 1.0, fromCommand = false) {
    if (!usingSceneFbo || !sceneFbo) return;
    resolveMsaaScene();
    usingSceneFbo = false;
    setDepthTest(false);
    setDepthWrite(false);
    setBlend(false);
    setCull(false);
    setVao(emptyVao);

    let bloomTex = fallbacks.blackSrgb;
    if (fromCommand && bloomStrength > 0.001 && bloomMips.length === BLOOM_MIPS) {
      setProg(bloomDown.prog);
      for (let m = 0; m < BLOOM_MIPS; m++) {
        const dst = bloomMips[m];
        const srcTex = m === 0 ? sceneColorTex : bloomMips[m - 1].tex;
        const srcW = m === 0 ? rtWidth : bloomMips[m - 1].w;
        const srcH = m === 0 ? rtHeight : bloomMips[m - 1].h;
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, dst.w, dst.h);
        setTexUnit(0, srcTex);
        gl.uniform2f(bloomDown.uTexelSize, 1.0 / Math.max(1, srcW), 1.0 / Math.max(1, srcH));
        gl.uniform1f(bloomDown.uThreshold, threshold);
        gl.uniform1f(bloomDown.uUseKaris, m === 0 ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      setProg(bloomUp.prog);
      setBlend(true, 1);
      for (let m = BLOOM_MIPS - 1; m > 0; m--) {
        const src = bloomMips[m];
        const dst = bloomMips[m - 1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, dst.w, dst.h);
        setTexUnit(0, src.tex);
        gl.uniform2f(bloomUp.uTexelSize, 1.0 / Math.max(1, src.w), 1.0 / Math.max(1, src.h));
        gl.uniform1f(bloomUp.uWeight, 0.55);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      setBlend(false);
      bloomTex = bloomMips[0].tex;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const activePost2d = getPost2dPass();
    setProg(activePost2d.prog);
    setTexUnit(0, sceneColorTex);
    setTexUnit(1, bloomTex);
    const rw = Math.max(1, canvas.width);
    const rh = Math.max(1, canvas.height);
    const timeSec = frameCounter * 0.0166667;
    const vigStr = fromCommand ? vignette : post2dParams[0];
    const postExp = exposure > 0.001 ? exposure : 1.0;
    const effExposure = fromCommand ? postExp * camExposure : 1.0;
    const bloomStr = fromCommand ? bloomStrength : 0.0;
    gl.uniform2f(activePost2d.uInvRes, 1.0 / rw, 1.0 / rh);
    if (activePost2d.uResolution) gl.uniform2f(activePost2d.uResolution, rw, rh);
    if (activePost2d.uTime) gl.uniform1f(activePost2d.uTime, timeSec);
    if (activePost2d.uExposure) gl.uniform1f(activePost2d.uExposure, effExposure);
    if (activePost2d.uVignette) gl.uniform1f(activePost2d.uVignette, vigStr);
    gl.uniform4f(activePost2d.uPostParams, threshold, bloomStr, vigStr, effExposure);
    if (activePost2d.uPostGrade) gl.uniform4fv(activePost2d.uPostGrade, postGrade);
    if (activePost2d.uPostAnalog) {
      if (fromCommand) {
        postAnalog[3] = timeSec;
        gl.uniform4fv(activePost2d.uPostAnalog, postAnalog);
      } else {
        gl.uniform4f(activePost2d.uPostAnalog, post2dParams[1], post2dParams[2], postAnalog[2], timeSec);
      }
    }
    if (activePost2d.uCustomParams) gl.uniform4fv(activePost2d.uCustomParams, customParams);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    setTexUnit(1, null);
  }

  function buildCam2dMatrix(out, cx, cy, zoom, rotRad, vw, vh) {
    const z = Math.max(zoom, 1e-4);
    const hw = Math.max((vw > 0 ? vw : canvas.width) * 0.5, 1e-4);
    const hh = Math.max((vh > 0 ? vh : canvas.height) * 0.5, 1e-4);
    const c = Math.cos(rotRad);
    const s = Math.sin(rotRad);
    const sx = z / hw;
    const sy = -z / hh;
    out[0] = c * sx;
    out[1] = -s * sy;
    out[2] = 0;
    out[3] = 0;
    out[4] = s * sx;
    out[5] = c * sy;
    out[6] = 0;
    out[7] = 0;
    out[8] = 0;
    out[9] = 0;
    out[10] = 1;
    out[11] = 0;
    out[12] = (-cx * c - cy * s) * sx;
    out[13] = (cx * s - cy * c) * sy;
    out[14] = 0;
    out[15] = 1;
  }

  function bindSprite2dBase(startIdx) {
    const baseBytes = startIdx * 80;
    gl.bindBuffer(gl.ARRAY_BUFFER, sprite2dVbo);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 80, baseBytes);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 80, baseBytes + 16);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 80, baseBytes + 32);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 80, baseBytes + 48);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 80, baseBytes + 64);
  }

  function drawSprite2dRuns(data, off, startIdx, endIdx, vpMat) {
    let k = startIdx;
    setProg(sprite2d.prog);
    gl.uniformMatrix4fv(sprite2d.uViewProj2D, false, vpMat);
    gl.uniform2f(sprite2d.uViewport2D, canvas.width, canvas.height);
    gl.uniform4fv(sprite2d.uAmbient2D, ambient2d);
    gl.uniform1i(sprite2d.uLight2DCount, light2dCount);
    if (light2dCount > 0) {
      gl.uniform4fv(sprite2d.uLight2DPosRad, light2dPosRad);
      gl.uniform4fv(sprite2d.uLight2DColInt, light2dColInt);
    }
    while (k < endIdx) {
      const base = off + k * 20;
      const texId = Math.round(data[base + 17]);
      const normId = Math.round(data[base + 18]);
      const flags = Math.round(data[base + 19]);
      const additive = (flags & SPRITE_FLAG_ADDITIVE) !== 0;
      let runEnd = k + 1;
      while (runEnd < endIdx) {
        const nb = off + runEnd * 20;
        const nTex = Math.round(data[nb + 17]);
        const nNorm = Math.round(data[nb + 18]);
        const nAdd = (Math.round(data[nb + 19]) & SPRITE_FLAG_ADDITIVE) !== 0;
        if (nTex !== texId || nNorm !== normId || nAdd !== additive) break;
        runEnd++;
      }
      const slot = texId >= 0 && texId < MAX_TEXTURES ? textures[texId] : null;
      const nSlot = normId >= 0 && normId < MAX_TEXTURES ? textures[normId] : null;
      setBlend(true, additive ? 5 : 4);
      setTexUnit(0, slot ? slot.glTex : fallbackTex);
      setTexUnit(1, nSlot ? nSlot.glTex : fallbackTex);
      gl.uniform1f(sprite2d.uHasTex, slot ? 1.0 : 0.0);
      gl.uniform1f(sprite2d.uHasNormalTex, nSlot ? 1.0 : 0.0);
      gl.uniform1f(sprite2d.uTexPremul, slot && slot.premultiplied ? 1.0 : 0.0);
      gl.uniform1f(sprite2d.uNormalPremul, nSlot && nSlot.premultiplied ? 1.0 : 0.0);
      setVao(sprite2dVao);
      bindSprite2dBase(k);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, runEnd - k);
      k = runEnd;
    }
    setTexUnit(1, null);
  }

  function decodeLightingQuality(data, off) {
    if (off < 0 || off + 4 > data.length) return;
    const num = (v, fb, lo, hi) => {
      if (!Number.isFinite(v)) return fb;
      return Math.min(hi, Math.max(lo, v));
    };
    lightingQuality[0] = num(data[off], 0.0, 0.0, 2.0);
    lightingQuality[1] = num(data[off + 1], 0.35, 0.0, 1.0);
    lightingQuality[2] = num(data[off + 2], 0.0, 0.0, 1.0);
    lightingQuality[3] = num(data[off + 3], 1.0, 0.0, 4.0);
    pathStateVersion++;
  }

  function decodeTerrainSplat(data, albedoPacked, normalPacked, off) {
    if (off < 0 || off + 16 > data.length) return;
    terrainAlbedoPacked = albedoPacked >>> 0;
    terrainNormalPacked = normalPacked >>> 0;
    for (let i = 0; i < TERRAIN_ARRAY_LAYERS; i++) {
      terrainAlbedoIds[i] = (terrainAlbedoPacked >>> (i * 8)) & 0xFF;
      terrainNormalIds[i] = (terrainNormalPacked >>> (i * 8)) & 0xFF;
    }
    const clampNum = (v, fb, lo, hi) => {
      if (!Number.isFinite(v)) return fb;
      return Math.min(hi, Math.max(lo, v));
    };
    for (let i = 0; i < TERRAIN_ARRAY_LAYERS; i++) {
      const uvScale = clampNum(data[off + i], 4.0, 0.001, 256.0);
      terrainUvInvScales[i] = 1.0 / uvScale;
      terrainRoughnessParams[i] = clampNum(data[off + 4 + i], 0.85, 0.08, 1.0);
      terrainNormalScales[i] = clampNum(data[off + 8 + i], 0.9, 0.0, 4.0);
    }
    const nyStart = clampNum(data[off + 12], 0.78, 0.01, 1.0);
    const nyFullRaw = clampNum(data[off + 13], 0.55, 0.0, 1.0);
    terrainTriParams[0] = nyStart;
    terrainTriParams[1] = Math.min(nyFullRaw, nyStart - 0.01);
    terrainTriParams[2] = clampNum(data[off + 14], 4.0, 1.0, 16.0);
    const hc = clampNum(data[off + 15], 0.0, 0.0, 1.0);
    terrainTriParams[3] = 1.0 + hc;
    pathStateVersion++;
  }

  function decodeSpotLights(data, count, off) {
    const c = Math.min(MAX_SPOT_LIGHTS, Math.max(0, count | 0));
    if (off < 0 || off + c * SPOT_LIGHT_STRIDE > data.length) return;
    spotLightCount = c;
    spotVolumetricAny = false;
    spotShadowSpotIndex.fill(-1);
    let tile = 0;
    for (let i = 0; i < c; i++) {
      const s = off + i * SPOT_LIGHT_STRIDE;
      const d = i * 4;
      const range = Math.min(1.0e5, Math.max(0.01, Number.isFinite(data[s + 3]) ? data[s + 3] : 12.0));
      let dx = data[s + 4];
      let dy = data[s + 5];
      let dz = data[s + 6];
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dz)) {
        dx = 0.0; dy = -1.0; dz = 0.0;
      }
      const dl = Math.hypot(dx, dy, dz);
      if (dl > 1e-6) {
        dx /= dl; dy /= dl; dz /= dl;
      } else {
        dx = 0.0; dy = -1.0; dz = 0.0;
      }
      const intensity = Math.min(1.0e5, Math.max(0.0, Number.isFinite(data[s + 7]) ? data[s + 7] : 0.0));
      const cr = Math.min(1.0, Math.max(0.0, Number.isFinite(data[s + 8]) ? data[s + 8] : 1.0));
      const cg = Math.min(1.0, Math.max(0.0, Number.isFinite(data[s + 9]) ? data[s + 9] : 1.0));
      const cb = Math.min(1.0, Math.max(0.0, Number.isFinite(data[s + 10]) ? data[s + 10] : 1.0));
      const outer = Math.min(0.995, Math.max(0.05, Number.isFinite(data[s + 12]) ? data[s + 12] : 0.7660));
      const inner = Math.min(0.9999, Math.max(outer, Number.isFinite(data[s + 11]) ? data[s + 11] : 0.9063));
      const volDensity = Math.min(4.0, Math.max(0.0, Number.isFinite(data[s + 13]) ? data[s + 13] : 0.18));
      const volAniso = Math.min(0.85, Math.max(-0.85, Number.isFinite(data[s + 14]) ? data[s + 14] : 0.65));
      const flags = (Number.isFinite(data[s + 15]) ? Math.round(data[s + 15]) : 0) & 3;
      spotPosRange[d] = Number.isFinite(data[s]) ? data[s] : 0.0;
      spotPosRange[d + 1] = Number.isFinite(data[s + 1]) ? data[s + 1] : 0.0;
      spotPosRange[d + 2] = Number.isFinite(data[s + 2]) ? data[s + 2] : 0.0;
      spotPosRange[d + 3] = range;
      spotDirInner[d] = dx;
      spotDirInner[d + 1] = dy;
      spotDirInner[d + 2] = dz;
      spotDirInner[d + 3] = inner;
      spotColOuter[d] = cr * intensity;
      spotColOuter[d + 1] = cg * intensity;
      spotColOuter[d + 2] = cb * intensity;
      spotColOuter[d + 3] = outer;
      spotVolParams[d] = volDensity;
      spotVolParams[d + 1] = volAniso;
      spotVolParams[d + 2] = flags;
      spotVolParams[d + 3] = 0.0;
      if ((flags & SPOT_VOLUMETRIC) !== 0 && volDensity > 0.0001) spotVolumetricAny = true;
      if ((flags & SPOT_CAST_SHADOW) !== 0 && tile < MAX_SPOT_SHADOWS) {
        spotShadowSpotIndex[tile] = i;
        tile++;
      }
    }
    pathStateVersion++;
  }

  function decodeContactShadows(data, off) {
    if (off < 0 || off + 4 > data.length) return;
    const clampNum = (v, fb, lo, hi) => {
      if (!Number.isFinite(v)) return fb;
      return Math.min(hi, Math.max(lo, v));
    };
    contactParams[0] = clampNum(data[off], 0.65, 0.0, 1.0);
    contactParams[1] = clampNum(data[off + 1], 0.32, 0.01, 4.0);
    contactParams[2] = clampNum(data[off + 2], 0.08, 0.001, 2.0);
    contactParams[3] = clampNum(data[off + 3], 45.0, 1.0, 1000.0);
  }

  function decodeSsr(data, off) {
    if (off < 0 || off + 8 > data.length) return;
    const clampNum = (v, fb, lo, hi) => {
      if (!Number.isFinite(v)) return fb;
      return Math.min(hi, Math.max(lo, v));
    };
    ssrParams[0] = clampNum(data[off], 0.85, 0.0, 1.0);
    ssrParams[1] = clampNum(data[off + 1], 0.45, 0.0, 1.0);
    ssrParams[2] = clampNum(data[off + 2], 35.0, 0.1, 1000.0);
    ssrParams[3] = clampNum(data[off + 3], 0.25, 0.01, 4.0);
    ssrParams[4] = clampNum(data[off + 4], 0.12, 0.02, 0.5);
    ssrParams[5] = clampNum(data[off + 5], 24.0, 8.0, 48.0);
    ssrParams[6] = clampNum(data[off + 6], 0.0, 0.0, 1.0);
    ssrParams[7] = 0.0;
    ssrMaskParams[0] = ssrParams[0] > 0.001 ? 1.0 : 0.0;
    ssrMaskParams[1] = ssrParams[1];
    ssrMaskActive = ssrParams[0] > 0.001;
    pathStateVersion++;
  }

  function decodeMotionBlur(data, off) {
    if (off < 0 || off + 4 > data.length) return;
    const clampNum = (v, fb, lo, hi) => {
      if (!Number.isFinite(v)) return fb;
      return Math.min(hi, Math.max(lo, v));
    };
    motionBlurParams[0] = clampNum(data[off], 0.65, 0.0, 1.0);
    motionBlurParams[1] = clampNum(data[off + 1], 20.0, 1.0, 128.0);
    motionBlurParams[2] = clampNum(data[off + 2], 0.15, 0.0, 1.0);
    motionBlurParams[3] = 0.0;
    motionBlurReset = Number.isFinite(data[off + 3]) && data[off + 3] > 0.5;
  }

  function execute(cmd, written, data, idx) {
    frameCounter++;
    const clampedW = Math.max(1, Math.min(canvas.width, maxRbSize));
    const clampedH = Math.max(1, Math.min(canvas.height, maxRbSize));
    if (rtWidth > 0 && (clampedW !== rtWidth || clampedH !== rtHeight)) {
      releasePathAResources();
    }
    inShadowPass = false;
    usingSceneFbo = false;
    lastBonePalOff = -1;
    lastBonePoseCount = 0;
    lastBonePalBones = 0;
    customParams.fill(0);
    customVersion++;
    hasSkySunDir = false;
    windParams.fill(0);
    msaaSamples = 1;
    msaaDirty = false;
    skyExtMode = 0;
    skyExtA.set(DEFAULT_SKY_EXT_A);
    skyExtB.set(DEFAULT_SKY_EXT_B);
    skyUseTex = 0;
    skyTexId = 0;
    skyMist = 0.0;
    skyZenithLin.fill(0);
    skyHorizonLin.fill(0);
    skyNadirLin.fill(0);
    skySunLin.fill(0);
    skyExtDir.fill(0);
    let used2dPass = mode2dDefault;
    let used3dPass = false;
    hasCam2d = false;
    ambient2d[0] = 1.0;
    ambient2d[1] = 1.0;
    ambient2d[2] = 1.0;
    ambient2d[3] = 1.0;
    post2dParams[0] = 0.0;
    post2dParams[1] = 0.0;
    post2dParams[2] = 0.0;
    post2dParams[3] = 0.0;
    light2dCount = 0;
    let worldTexId = 0;
    let worldRoughness = 0.34;
    let worldMetallic = 0.0;
    let worldMaterialId = 0;
    let worldMaterialFlags = 0;
    if (shadowParams[1] !== 0.0 || shadowCascadeParams[2] !== 0.0) {
      shadowParams[1] = 0.0;
      shadowCascadeParams[2] = 0.0;
      shadowVersion++;
    }
    activeShadowVp = lightViewProj;
    if (dynLightCount !== 0) {
      dynLightCount = 0;
      dynLightVersion++;
    }
    outlineParams[0] = 0.0;
    camExposure = 1.0;
    hasEnvOverride = false;
    hasSkyboxEnv = false;
    envKeyColor[0] = 1.38;
    envKeyColor[1] = 1.42;
    envKeyColor[2] = 1.50;
    envSkyAmbient[0] = 0.072;
    envSkyAmbient[1] = 0.090;
    envSkyAmbient[2] = 0.128;
    envGroundAmbient[0] = 0.016;
    envGroundAmbient[1] = 0.019;
    envGroundAmbient[2] = 0.028;
    envFogColorDensity[0] = 0.30;
    envFogColorDensity[1] = 0.39;
    envFogColorDensity[2] = 0.52;
    envFogColorDensity[3] = 0.0;
    fogHeightParams[0] = 0.0;
    fogHeightParams[1] = 0.0;
    fogHeightParams[2] = 1.0;
    fogHeightParams[3] = 0.0;
    fogHorizonColor[0] = 0.30;
    fogHorizonColor[1] = 0.39;
    fogHorizonColor[2] = 0.52;
    envZenith[0] = 0.11;
    envZenith[1] = 0.13;
    envZenith[2] = 0.18;
    envHorizon[0] = 0.055;
    envHorizon[1] = 0.068;
    envHorizon[2] = 0.095;
    envNadir[0] = 0.014;
    envNadir[1] = 0.016;
    envNadir[2] = 0.022;
    envSpecStrength = 1.0;
    envVersion++;
    postGrade[0] = 1.0;
    postGrade[1] = 1.0;
    postGrade[2] = 1.0;
    postGrade[3] = 1.0;
    postAnalog[0] = 0.0;
    postAnalog[1] = 0.0;
    postAnalog[2] = 1.0;
    postAnalog[3] = 0.0;
    ssaoParams[0] = 0.0;
    ssaoParams[1] = 0.48;
    ssaoParams[2] = 0.025;
    ssaoParams[3] = 0.0;
    ssaoCapturedBeforeClear = false;
    hasWorldCam = false;
    tonemapMode = TONEMAP_ACES;
    lightingQuality.set(DEFAULT_LIGHTING_QUALITY);
    ssrParams.fill(0);
    ssrMaskParams[0] = 0.0;
    ssrMaskParams[1] = 0.45;
    ssrMaskActive = false;
    contactParams.set(DEFAULT_CONTACT_PARAMS);
    motionBlurParams.set(DEFAULT_MOTION_BLUR_PARAMS);
    motionBlurReset = false;
    spotLightCount = 0;
    spotVolumetricAny = false;
    spotPosRange.fill(0);
    spotDirInner.fill(0);
    spotColOuter.fill(0);
    spotVolParams.fill(0);
    spotShadowBias.set(DEFAULT_SPOT_SHADOW_BIAS);
    for (let t = 0; t < MAX_SPOT_SHADOWS; t++) {
      spotShadowActive[t] = false;
      spotShadowSpotIndex[t] = -1;
      spotShadowIdxUniform[t] = -1;
    }
    terrainTriParams[3] = 0.0;
    pathStateVersion++;
    bindPathAFallbacks();

    let foundCamPos = false;
    let scanI = 0;
    while (scanI + 2 <= written) {
      const sOp = cmd[scanI];
      const sArgs = cmd[scanI + 1];
      const sBase = scanI + 2;
      if (sBase + sArgs > written) break;
      if (sOp === CMD_CAMERA && sArgs >= 1 && !foundCamPos) {
        const sOff = cmd[sBase];
        if (sOff + 28 <= data.length) {
          camPosTime.set(data.subarray(sOff + 16, sOff + 20));
          foundCamPos = true;
        }
      } else if (sOp === CMD_LIGHTING_QUALITY && sArgs >= 1) {
        decodeLightingQuality(data, cmd[sBase]);
      } else if (sOp === CMD_TERRAIN_SPLAT && sArgs >= 3) {
        decodeTerrainSplat(data, cmd[sBase], cmd[sBase + 1], cmd[sBase + 2]);
      } else if (sOp === CMD_SPOT_LIGHTS && sArgs >= 2) {
        decodeSpotLights(data, cmd[sBase], cmd[sBase + 1]);
      } else if (sOp === CMD_CONTACT_SHADOWS && sArgs >= 1) {
        decodeContactShadows(data, cmd[sBase]);
      } else if (sOp === CMD_SSR && sArgs >= 1) {
        decodeSsr(data, cmd[sBase]);
      } else if (sOp === CMD_MOTION_BLUR && sArgs >= 1) {
        decodeMotionBlur(data, cmd[sBase]);
      }
      scanI = sBase + sArgs;
    }
    if (terrainTriParams[3] > 0.5) ensureTerrainBake();

    let i = 0;
    while (i + 2 <= written) {
      const op = cmd[i];
      const argCount = cmd[i + 1];
      const args = i + 2;
      if (args + argCount > written) break;

      if (op === CMD_SHADOW_PASS && argCount >= 1) {
        const off = cmd[args];
        if (off + 20 <= data.length) {
          lightViewProj.set(data.subarray(off, off + 16));
          shadowParams.set(data.subarray(off + 16, off + 20));
          activeShadowVp = lightViewProj;
          shadowVersion++;
          inShadowPass = true;
          gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
          gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
          setDepthTest(true);
          setDepthWrite(true);
          setBlend(false);
          setCull(true);
          gl.disable(gl.SCISSOR_TEST);
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(1.8, 2.0);
          gl.clear(gl.DEPTH_BUFFER_BIT);
        }
      } else if (op === CMD_SHADOW_CASCADE_FAR && argCount >= 1) {
        const off = cmd[args];
        if (off + 20 <= data.length) {
          ensureShadowFarFbo();
          farLightViewProj.set(data.subarray(off, off + 16));
          shadowCascadeParams[0] = Math.max(1.0, data[off + 16]);
          shadowCascadeParams[1] = Math.max(0.001, data[off + 17]);
          shadowCascadeParams[2] = 1.0;
          shadowCascadeParams[3] = 0.0;
          activeShadowVp = farLightViewProj;
          shadowVersion++;
          inShadowPass = true;
          gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFarFbo);
          gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
          setDepthTest(true);
          setDepthWrite(true);
          setBlend(false);
          setCull(true);
          gl.disable(gl.SCISSOR_TEST);
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(1.8, 2.0);
          gl.clear(gl.DEPTH_BUFFER_BIT);
        }
      } else if (op === CMD_SPOT_SHADOW_PASS && argCount >= 2) {
        const slot = cmd[args];
        const off = cmd[args + 1];
        if (slot >= 0 && slot < MAX_SPOT_SHADOWS && off + 20 <= data.length && ensureSpotShadowAtlas()) {
          const vpOff = slot * 16;
          for (let k = 0; k < 16; k++) {
            const v = data[off + k];
            spotShadowVp[vpOff + k] = v;
            activeSpotShadowVp[k] = v;
          }
          spotShadowBias[slot] = Math.min(0.1, Math.max(0.0, Number.isFinite(data[off + 16]) ? data[off + 16] : 0.0018));
          spotShadowActive[slot] = true;
          pathStateVersion++;
          activeShadowVp = activeSpotShadowVp;
          shadowVersion++;
          inShadowPass = true;
          const tileX = (slot & 1) * SPOT_SHADOW_TILE;
          const tileY = (slot >> 1) * SPOT_SHADOW_TILE;
          gl.bindFramebuffer(gl.FRAMEBUFFER, spotShadowAtlasFbo);
          gl.viewport(tileX, tileY, SPOT_SHADOW_TILE, SPOT_SHADOW_TILE);
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(tileX, tileY, SPOT_SHADOW_TILE, SPOT_SHADOW_TILE);
          setDepthTest(true);
          setDepthWrite(true);
          setBlend(false);
          setCull(true);
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(1.8, 2.0);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.activeTexture(gl.TEXTURE12);
          gl.bindTexture(gl.TEXTURE_2D, spotShadowAtlasTex);
          gl.activeTexture(gl.TEXTURE0);
        }
      } else if (op === CMD_LIGHTING_QUALITY && argCount >= 1) {
        decodeLightingQuality(data, cmd[args]);
      } else if (op === CMD_TERRAIN_SPLAT && argCount >= 3) {
        decodeTerrainSplat(data, cmd[args], cmd[args + 1], cmd[args + 2]);
      } else if (op === CMD_SPOT_LIGHTS && argCount >= 2) {
        decodeSpotLights(data, cmd[args], cmd[args + 1]);
      } else if (op === CMD_CONTACT_SHADOWS && argCount >= 1) {
        decodeContactShadows(data, cmd[args]);
      } else if (op === CMD_SSR && argCount >= 1) {
        decodeSsr(data, cmd[args]);
      } else if (op === CMD_MOTION_BLUR && argCount >= 1) {
        decodeMotionBlur(data, cmd[args]);
      } else if (op === CMD_DRAW_DECALS && argCount >= 2) {
        drawDecals(data, Math.min(MAX_DECALS, cmd[args]), cmd[args + 1]);
      } else if (op === CMD_FOG_HEIGHT && argCount >= 1) {
        const off = cmd[args];
        if (off + 4 <= data.length) {
          fogHeightParams[0] = data[off];
          fogHeightParams[1] = Math.max(0.0, data[off + 1]);
          fogHeightParams[2] = Math.min(1.0, Math.max(0.0, data[off + 2]));
          fogHeightParams[3] = Math.min(1.0, Math.max(0.0, data[off + 3]));
          envVersion++;
        }
      } else if (op === CMD_WIND && argCount >= 1) {
        const off = cmd[args];
        if (off + 4 <= data.length) {
          windParams[0] = data[off];
          windParams[1] = data[off + 1];
          windParams[2] = data[off + 2];
          windParams[3] = data[off + 3];
        }
      } else if (op === CMD_MSAA && argCount >= 1) {
        msaaSamples = clampMsaa(cmd[args]);
      } else if (op === CMD_CLEAR && argCount >= 1) {
        const off = cmd[args];
        const clearFlags = argCount >= 2 ? cmd[args + 1] : CLEAR_BOTH;
        if (inShadowPass) {
          inShadowPass = false;
          gl.disable(gl.POLYGON_OFFSET_FILL);
          gl.disable(gl.SCISSOR_TEST);
        }
        if ((clearFlags & CLEAR_COLOR) !== 0) {
          ensureRenderTargets(canvas.width, canvas.height);
          if (fboReady && sceneFbo) {
            if (msaaSamples > 1 && msaaFbo) {
              gl.bindFramebuffer(gl.FRAMEBUFFER, msaaFbo);
              msaaDirty = true;
            } else {
              gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
              msaaDirty = false;
            }
            usingSceneFbo = true;
          } else {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            usingSceneFbo = false;
            msaaDirty = false;
          }
          if (!mode2dDefault) {
            gl.activeTexture(gl.TEXTURE4);
            gl.bindTexture(gl.TEXTURE_2D, shadowTex);
            gl.activeTexture(gl.TEXTURE5);
            gl.bindTexture(gl.TEXTURE_CUBE_MAP, envPrefilterCube);
            gl.activeTexture(gl.TEXTURE8);
            gl.bindTexture(gl.TEXTURE_2D, shadowCascadeParams[2] > 0.5 && shadowFarTex ? shadowFarTex : shadowFarDummyTex);
            gl.activeTexture(gl.TEXTURE0);
          }
        } else if ((clearFlags & CLEAR_DEPTH) !== 0 && usingSceneFbo && ssaoParams[0] > 0.001 && !ssaoCapturedBeforeClear && hasWorldCam) {
          runSsaoPass();
          ssaoCapturedBeforeClear = true;
          const ct = msaaSamples > 1 && msaaFbo && msaaDirty ? msaaFbo : sceneFbo;
          gl.bindFramebuffer(gl.FRAMEBUFFER, ct);
          gl.viewport(0, 0, canvas.width, canvas.height);
        }
        let mask = 0;
        if ((clearFlags & CLEAR_COLOR) !== 0 && off + 4 <= data.length) {
          const clearAlpha = ssrMaskActive ? 0.0 : data[off + 3];
          gl.clearColor(data[off], data[off + 1], data[off + 2], clearAlpha);
          mask |= gl.COLOR_BUFFER_BIT;
        }
        if ((clearFlags & CLEAR_DEPTH) !== 0) {
          setDepthWrite(true);
          mask |= gl.DEPTH_BUFFER_BIT;
        }
        if (mask !== 0) {
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.clear(mask);
        }
      } else if (op === CMD_POST_PROCESS && argCount >= 1) {
        const off = cmd[args];
        if (off + 4 <= data.length) {
          if (used2dPass && !used3dPass) {
            runPost2D(data[off], data[off + 1], data[off + 2], data[off + 3], true);
          } else {
            runPostProcess(data[off], data[off + 1], data[off + 2], data[off + 3]);
          }
        }
      } else if (op === CMD_SKYBOX && argCount >= 1) {
        const off = cmd[args];
        if (!inShadowPass && off + 16 <= data.length) {
          used3dPass = true;
          ensureCamInverse();
          skyExtMode = 0;
          skyExtA.set(DEFAULT_SKY_EXT_A);
          skyExtB.set(DEFAULT_SKY_EXT_B);
          skyUseTex = 0;
          skyTexId = 0;
          skyMist = data[off + 15];
          const zR = Math.pow(Math.max(0.0, data[off]), 2.2);
          const zG = Math.pow(Math.max(0.0, data[off + 1]), 2.2);
          const zB = Math.pow(Math.max(0.0, data[off + 2]), 2.2);
          const hR = Math.pow(Math.max(0.0, data[off + 3]), 2.2);
          const hG = Math.pow(Math.max(0.0, data[off + 4]), 2.2);
          const hB = Math.pow(Math.max(0.0, data[off + 5]), 2.2);
          const nR = Math.pow(Math.max(0.0, data[off + 6]), 2.2);
          const nG = Math.pow(Math.max(0.0, data[off + 7]), 2.2);
          const nB = Math.pow(Math.max(0.0, data[off + 8]), 2.2);
          const sR = Math.pow(Math.max(0.0, data[off + 12]), 2.2);
          const sG = Math.pow(Math.max(0.0, data[off + 13]), 2.2);
          const sB = Math.pow(Math.max(0.0, data[off + 14]), 2.2);
          skyZenithLin[0] = zR; skyZenithLin[1] = zG; skyZenithLin[2] = zB;
          skyHorizonLin[0] = hR; skyHorizonLin[1] = hG; skyHorizonLin[2] = hB;
          skyNadirLin[0] = nR; skyNadirLin[1] = nG; skyNadirLin[2] = nB;
          skySunLin[0] = sR; skySunLin[1] = sG; skySunLin[2] = sB;
          skyExtDir[0] = data[off + 9]; skyExtDir[1] = data[off + 10]; skyExtDir[2] = data[off + 11];
          setDepthTest(true);
          setDepthWrite(false);
          setBlend(false);
          setCull(false);
          setProg(skyPass.prog);
          setVao(emptyVao);
          gl.uniformMatrix4fv(skyPass.uInvViewProj, false, camInvViewProj);
          gl.uniform4fv(skyPass.uCamPosTime, camPosTime);
          gl.uniform3f(skyPass.uSkyZenith, data[off], data[off + 1], data[off + 2]);
          gl.uniform3f(skyPass.uSkyHorizon, data[off + 3], data[off + 4], data[off + 5]);
          gl.uniform3f(skyPass.uSkyNadir, data[off + 6], data[off + 7], data[off + 8]);
          gl.uniform3f(skyPass.uSkySunDir, data[off + 9], data[off + 10], data[off + 11]);
          gl.uniform4f(skyPass.uSkySunRgbMist, data[off + 12], data[off + 13], data[off + 14], data[off + 15]);
          if (skyPass.uSkyExtA) gl.uniform4fv(skyPass.uSkyExtA, skyExtA);
          if (skyPass.uSkyExtB) gl.uniform4fv(skyPass.uSkyExtB, skyExtB);
          if (skyPass.uSkyUseTex) gl.uniform1f(skyPass.uSkyUseTex, 0);
          setTexUnit(9, fallbackTex);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          const sdx = data[off + 9];
          const sdy = data[off + 10];
          const sdz = data[off + 11];
          if (sdx * sdx + sdy * sdy + sdz * sdz > 1e-8) {
            skySunDir[0] = sdx;
            skySunDir[1] = sdy;
            skySunDir[2] = sdz;
            hasSkySunDir = true;
            camVersion++;
            updateCameraDerived();
          }
          envZenith[0] = zR * 0.38;
          envZenith[1] = zG * 0.38;
          envZenith[2] = zB * 0.38;
          envHorizon[0] = hR * 0.32;
          envHorizon[1] = hG * 0.32;
          envHorizon[2] = hB * 0.32;
          envNadir[0] = nR * 0.20;
          envNadir[1] = nG * 0.20;
          envNadir[2] = nB * 0.20;
          hasSkyboxEnv = true;
          fogHorizonColor[0] = hR;
          fogHorizonColor[1] = hG;
          fogHorizonColor[2] = hB;
          if (!hasEnvOverride) {
            envFogColorDensity[0] = hR;
            envFogColorDensity[1] = hG;
            envFogColorDensity[2] = hB;
          }
          envVersion++;
        }
      } else if (op === CMD_SKYBOX_EXT && argCount >= 1) {
        const off = cmd[args];
        if (!inShadowPass && off + 24 <= data.length) {
          const finiteOr = (v, fb) => (Number.isFinite(v) ? v : fb);
          const z0 = Math.max(0.0, finiteOr(data[off], 0.0));
          const z1 = Math.max(0.0, finiteOr(data[off + 1], 0.0));
          const z2 = Math.max(0.0, finiteOr(data[off + 2], 0.0));
          const h0 = Math.max(0.0, finiteOr(data[off + 3], 0.0));
          const h1 = Math.max(0.0, finiteOr(data[off + 4], 0.0));
          const h2 = Math.max(0.0, finiteOr(data[off + 5], 0.0));
          const n0 = Math.max(0.0, finiteOr(data[off + 6], 0.0));
          const n1 = Math.max(0.0, finiteOr(data[off + 7], 0.0));
          const n2 = Math.max(0.0, finiteOr(data[off + 8], 0.0));
          const sdx = finiteOr(data[off + 9], 0.0);
          const sdy = finiteOr(data[off + 10], 0.0);
          const sdz = finiteOr(data[off + 11], 0.0);
          const sc0 = Math.max(0.0, finiteOr(data[off + 12], 0.0));
          const sc1 = Math.max(0.0, finiteOr(data[off + 13], 0.0));
          const sc2 = Math.max(0.0, finiteOr(data[off + 14], 0.0));
          const mist = Math.min(1.0, Math.max(0.0, finiteOr(data[off + 15], 0.0)));
          const hp = Math.max(0.05, finiteOr(data[off + 16], 0.52));
          const cCov = Math.min(1.0, Math.max(0.0, finiteOr(data[off + 17], 0.0)));
          const cDen = Math.min(1.0, Math.max(0.0, finiteOr(data[off + 18], 0.0)));
          const cSpd = finiteOr(data[off + 19], 0.0);
          const cScl = Math.max(0.05, finiteOr(data[off + 20], 1.0));
          const haze = Math.min(1.0, Math.max(0.0, finiteOr(data[off + 21], 0.0)));
          const sGlow = Math.max(0.0, finiteOr(data[off + 22], 1.0));
          const rawTid = finiteOr(data[off + 23], 0.0);
          const tid = rawTid >= 1 && rawTid < MAX_TEXTURES ? Math.round(rawTid) : 0;
          used3dPass = true;
          ensureCamInverse();
          skyExtMode = 1;
          skyExtA[0] = hp;
          skyExtA[1] = cCov;
          skyExtA[2] = cDen;
          skyExtA[3] = cSpd;
          skyExtB[0] = cScl;
          skyExtB[1] = haze;
          skyExtB[2] = sGlow;
          skyExtB[3] = 0;
          skyTexId = tid;
          const skySlot = tid > 0 && tid < MAX_TEXTURES ? textures[tid] : null;
          skyUseTex = skySlot ? 1 : 0;
          skyMist = mist;
          const zR = Math.pow(z0, 2.2);
          const zG = Math.pow(z1, 2.2);
          const zB = Math.pow(z2, 2.2);
          const hR = Math.pow(h0, 2.2);
          const hG = Math.pow(h1, 2.2);
          const hB = Math.pow(h2, 2.2);
          const nR = Math.pow(n0, 2.2);
          const nG = Math.pow(n1, 2.2);
          const nB = Math.pow(n2, 2.2);
          const sR = Math.pow(sc0, 2.2);
          const sG = Math.pow(sc1, 2.2);
          const sB = Math.pow(sc2, 2.2);
          skyZenithLin[0] = zR; skyZenithLin[1] = zG; skyZenithLin[2] = zB;
          skyHorizonLin[0] = hR; skyHorizonLin[1] = hG; skyHorizonLin[2] = hB;
          skyNadirLin[0] = nR; skyNadirLin[1] = nG; skyNadirLin[2] = nB;
          skySunLin[0] = sR; skySunLin[1] = sG; skySunLin[2] = sB;
          skyExtDir[0] = sdx; skyExtDir[1] = sdy; skyExtDir[2] = sdz;
          setDepthTest(true);
          setDepthWrite(false);
          setBlend(false);
          setCull(false);
          setProg(skyPass.prog);
          setVao(emptyVao);
          gl.uniformMatrix4fv(skyPass.uInvViewProj, false, camInvViewProj);
          gl.uniform4fv(skyPass.uCamPosTime, camPosTime);
          gl.uniform3f(skyPass.uSkyZenith, z0, z1, z2);
          gl.uniform3f(skyPass.uSkyHorizon, h0, h1, h2);
          gl.uniform3f(skyPass.uSkyNadir, n0, n1, n2);
          gl.uniform3f(skyPass.uSkySunDir, sdx, sdy, sdz);
          gl.uniform4f(skyPass.uSkySunRgbMist, sc0, sc1, sc2, mist);
          if (skyPass.uSkyExtA) gl.uniform4fv(skyPass.uSkyExtA, skyExtA);
          if (skyPass.uSkyExtB) gl.uniform4fv(skyPass.uSkyExtB, skyExtB);
          if (skyPass.uSkyUseTex) gl.uniform1f(skyPass.uSkyUseTex, skyUseTex);
          setTexUnit(9, skySlot ? skySlot.glTex : fallbackTex);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (sdx * sdx + sdy * sdy + sdz * sdz > 1e-8) {
            skySunDir[0] = sdx;
            skySunDir[1] = sdy;
            skySunDir[2] = sdz;
            hasSkySunDir = true;
            camVersion++;
            updateCameraDerived();
          }
          envZenith[0] = zR * 0.38;
          envZenith[1] = zG * 0.38;
          envZenith[2] = zB * 0.38;
          envHorizon[0] = hR * 0.32;
          envHorizon[1] = hG * 0.32;
          envHorizon[2] = hB * 0.32;
          envNadir[0] = nR * 0.20;
          envNadir[1] = nG * 0.20;
          envNadir[2] = nB * 0.20;
          hasSkyboxEnv = true;
          fogHorizonColor[0] = hR;
          fogHorizonColor[1] = hG;
          fogHorizonColor[2] = hB;
          if (!hasEnvOverride) {
            envFogColorDensity[0] = hR;
            envFogColorDensity[1] = hG;
            envFogColorDensity[2] = hB;
          }
          envVersion++;
        }
      } else if (op === CMD_ENVIRONMENT && argCount >= 1) {
        const off = cmd[args];
        if (off + 16 <= data.length) {
          hasEnvOverride = true;
          envKeyColor[0] = Math.max(0.0, data[off]) * 1.40;
          envKeyColor[1] = Math.max(0.0, data[off + 1]) * 1.40;
          envKeyColor[2] = Math.max(0.0, data[off + 2]) * 1.40;
          envSpecStrength = Math.max(0.0, data[off + 3]);
          const saR = Math.max(0.0, data[off + 4]);
          const saG = Math.max(0.0, data[off + 5]);
          const saB = Math.max(0.0, data[off + 6]);
          const gaR = Math.max(0.0, data[off + 8]);
          const gaG = Math.max(0.0, data[off + 9]);
          const gaB = Math.max(0.0, data[off + 10]);
          envSkyAmbient[0] = saR * 0.22;
          envSkyAmbient[1] = saG * 0.22;
          envSkyAmbient[2] = saB * 0.22;
          envGroundAmbient[0] = gaR * 0.22;
          envGroundAmbient[1] = gaG * 0.22;
          envGroundAmbient[2] = gaB * 0.22;
          envFogColorDensity[0] = Math.pow(Math.max(0.0, data[off + 12]), 2.2);
          envFogColorDensity[1] = Math.pow(Math.max(0.0, data[off + 13]), 2.2);
          envFogColorDensity[2] = Math.pow(Math.max(0.0, data[off + 14]), 2.2);
          if (!hasSkyboxEnv) {
            fogHorizonColor[0] = envFogColorDensity[0];
            fogHorizonColor[1] = envFogColorDensity[1];
            fogHorizonColor[2] = envFogColorDensity[2];
            envZenith[0] = saR * 0.28;
            envZenith[1] = saG * 0.28;
            envZenith[2] = saB * 0.28;
            envHorizon[0] = (saR + gaR) * 0.12;
            envHorizon[1] = (saG + gaG) * 0.12;
            envHorizon[2] = (saB + gaB) * 0.12;
            envNadir[0] = gaR * 0.15;
            envNadir[1] = gaG * 0.15;
            envNadir[2] = gaB * 0.15;
          }
          envVersion++;
        }
      } else if (op === CMD_POST_GRADE && argCount >= 1) {
        const off = cmd[args];
        if (off + 8 <= data.length) {
          postAnalog[0] = Math.max(0.0, data[off]);
          postAnalog[1] = Math.max(0.0, data[off + 1]);
          postAnalog[2] = Math.max(0.0, data[off + 2]);
          postGrade[3] = Math.max(0.0, data[off + 3]);
          postGrade[0] = Math.max(0.0, data[off + 4]);
          postGrade[1] = Math.max(0.0, data[off + 5]);
          postGrade[2] = Math.max(0.0, data[off + 6]);
        }
      } else if (op === CMD_SSAO && argCount >= 1) {
        const off = cmd[args];
        if (off + 4 <= data.length) {
          ssaoParams[0] = Math.max(0.0, data[off]);
          ssaoParams[1] = Math.max(0.05, data[off + 1]);
          ssaoParams[2] = Math.max(0.002, data[off + 2]);
          ssaoParams[3] = 0.0;
        }
      } else if (op === CMD_TONEMAP && argCount >= 1) {
        const mode = cmd[args];
        tonemapMode = mode === 1 ? TONEMAP_AGX : mode === 2 ? TONEMAP_PBR_NEUTRAL : TONEMAP_ACES;
      } else if (op === CMD_CUSTOM_UNIFORMS && argCount >= 2) {
        const slot = cmd[args];
        const off = cmd[args + 1];
        if (slot < 4 && off + 4 <= data.length) {
          const base = slot * 4;
          customParams[base] = data[off];
          customParams[base + 1] = data[off + 1];
          customParams[base + 2] = data[off + 2];
          customParams[base + 3] = data[off + 3];
          customVersion++;
        }
      } else if (op === CMD_CAMERA && argCount >= 1) {
        const off = cmd[args];
        if (off + 28 <= data.length) {
          camViewProj.set(data.subarray(off, off + 16));
          camPosTime.set(data.subarray(off + 16, off + 20));
          camKeyDirAmbient.set(data.subarray(off + 20, off + 24));
          if (!hasWorldCam) {
            worldCamViewProj.set(camViewProj);
            invertMat4(worldCamInvViewProj, worldCamViewProj);
            worldCamPos[0] = camPosTime[0];
            worldCamPos[1] = camPosTime[1];
            worldCamPos[2] = camPosTime[2];
            hasWorldCam = true;
          }
          const fogD = data[off + 25];
          const nextFog = Number.isFinite(fogD) && fogD > 0.0 ? fogD : 0.0;
          if (envFogColorDensity[3] !== nextFog) {
            envFogColorDensity[3] = nextFog;
            envVersion++;
          }
          const expV = data[off + 26];
          if (Number.isFinite(expV) && expV > 0.0) {
            camExposure = expV;
          }
          camVersion++;
          updateCameraDerived();
        }
      } else if (op === CMD_LIGHTS && argCount >= 2) {
        const count = Math.min(MAX_LIGHTS, cmd[args]);
        const off = cmd[args + 1];
        if (off + count * 8 <= data.length) {
          lightCount = count;
          for (let k = 0; k < count; k++) {
            const s = off + k * 8;
            const d = k * 4;
            lightPosRad[d] = data[s];
            lightPosRad[d + 1] = data[s + 1];
            lightPosRad[d + 2] = data[s + 2];
            lightPosRad[d + 3] = data[s + 3];
            lightColInt[d] = data[s + 4];
            lightColInt[d + 1] = data[s + 5];
            lightColInt[d + 2] = data[s + 6];
            lightColInt[d + 3] = data[s + 7];
          }
          lightVersion++;
        }
      } else if (op === CMD_POINT_LIGHTS && argCount >= 2) {
        const count = Math.min(MAX_LIGHTS, cmd[args]);
        const off = cmd[args + 1];
        if (off + count * 8 <= data.length) {
          dynLightCount = count;
          for (let k = 0; k < count; k++) {
            const s = off + k * 8;
            const d = k * 4;
            dynLightPosRad[d] = data[s];
            dynLightPosRad[d + 1] = data[s + 1];
            dynLightPosRad[d + 2] = data[s + 2];
            dynLightPosRad[d + 3] = data[s + 3];
            dynLightColInt[d] = data[s + 4];
            dynLightColInt[d + 1] = data[s + 5];
            dynLightColInt[d + 2] = data[s + 6];
            dynLightColInt[d + 3] = data[s + 7];
          }
          dynLightVersion++;
        }
      } else if (op === CMD_OUTLINE_CONFIG && argCount >= 1) {
        const off = cmd[args];
        if (off + 5 <= data.length) {
          outlineParams[0] = data[off];
          outlineParams[1] = data[off + 1];
          outlineColor[0] = data[off + 2];
          outlineColor[1] = data[off + 3];
          outlineColor[2] = data[off + 4];
        }
      } else if (op === CMD_CAMERA_2D && argCount >= 1) {
        const off = cmd[args];
        if (off + 6 <= data.length) {
          buildCam2dMatrix(
            cam2dViewProj,
            data[off],
            data[off + 1],
            data[off + 2],
            data[off + 3],
            data[off + 4],
            data[off + 5],
          );
          hasCam2d = true;
          used2dPass = true;
        }
      } else if (op === CMD_LIGHT2D_AMBIENT && argCount >= 1) {
        const off = cmd[args];
        if (off + 7 <= data.length) {
          ambient2d[0] = data[off];
          ambient2d[1] = data[off + 1];
          ambient2d[2] = data[off + 2];
          ambient2d[3] = data[off + 3];
          post2dParams[0] = data[off + 4];
          post2dParams[1] = data[off + 5];
          post2dParams[2] = data[off + 6];
        }
      } else if (op === CMD_POINT_LIGHTS_2D && argCount >= 2) {
        const count = Math.min(MAX_LIGHTS_2D, cmd[args]);
        const off = cmd[args + 1];
        if (off + count * 8 <= data.length) {
          light2dCount = count;
          for (let k = 0; k < count; k++) {
            const s = off + k * 8;
            const d = k * 4;
            light2dPosRad[d] = data[s];
            light2dPosRad[d + 1] = data[s + 1];
            light2dPosRad[d + 2] = data[s + 2];
            light2dPosRad[d + 3] = data[s + 3];
            light2dColInt[d] = data[s + 4];
            light2dColInt[d + 1] = data[s + 5];
            light2dColInt[d + 2] = data[s + 6];
            light2dColInt[d + 3] = data[s + 7];
          }
        }
      } else if (op === CMD_SPRITE_BATCH && argCount >= 2) {
        const count = cmd[args];
        const off = cmd[args + 1];
        const needed = count * 20;
        if (!inShadowPass && count > 0 && off + needed <= data.length) {
          used2dPass = true;
          gl.bindBuffer(gl.ARRAY_BUFFER, sprite2dVbo);
          if (needed > sprite2dCapFloats) {
            sprite2dCapFloats = Math.max(needed, sprite2dCapFloats * 2);
            gl.bufferData(gl.ARRAY_BUFFER, sprite2dCapFloats * 4, gl.DYNAMIC_DRAW);
          }
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(off, off + needed));
          const vpMat = hasCam2d ? cam2dViewProj : camViewProj;
          setDepthTest(false);
          setDepthWrite(false);
          setCull(false);
          let firstShadow = -1;
          for (let k = 0; k < count; k++) {
            if ((Math.round(data[off + k * 20 + 19]) & SPRITE_FLAG_SHADOW) !== 0) {
              firstShadow = k;
              break;
            }
          }
          if (firstShadow < 0) {
            drawSprite2dRuns(data, off, 0, count, vpMat);
          } else {
            if (firstShadow > 0) {
              drawSprite2dRuns(data, off, 0, firstShadow, vpMat);
            }
            setBlend(true, 4);
            setProg(sprite2dShadow.prog);
            gl.uniformMatrix4fv(sprite2dShadow.uViewProj2D, false, vpMat);
            setVao(sprite2dVao);
            bindSprite2dBase(firstShadow);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count - firstShadow);
            drawSprite2dRuns(data, off, firstShadow, count, vpMat);
          }
        }
      } else if (op === CMD_UPLOAD_MESH && argCount >= 5) {
        const stride = argCount >= 6 ? cmd[args + 5] : 10;
        uploadMesh(cmd[args], cmd[args + 1], cmd[args + 2], data, cmd[args + 3], idx, cmd[args + 4], stride);
      } else if (op === CMD_WORLD_BIND_TEX && argCount >= 1) {
        worldTexId = cmd[args];
      } else if (op === CMD_WORLD_MATERIAL && argCount >= 1) {
        const off = cmd[args];
        if (off + 4 <= data.length) {
          worldRoughness = data[off];
          worldMetallic = data[off + 1];
          worldMaterialId = Math.round(data[off + 2]);
          worldMaterialFlags = Math.round(data[off + 3]);
        }
      } else if (op === CMD_DRAW_MESH && argCount >= 3) {
        const meshId = cmd[args];
        const flags = cmd[args + 1];
        const off = cmd[args + 2];
        const mesh = meshId < MAX_MESHES ? meshes[meshId] : null;
        if (mesh && mesh.idxCount > 0 && off + 24 <= data.length) {
          if (inShadowPass) {
            if ((flags & 2) === 0 && (flags & 8) === 0) {
              setDepthTest(true);
              setDepthWrite(true);
              setBlend(false);
              setCull((flags & 4) === 0);
              setProg(shadowStatic.prog);
              syncShadowUniforms(shadowStatic);
              gl.uniformMatrix4fv(shadowStatic.uModel, false, data.subarray(off, off + 16));
              gl.uniformMatrix4fv(shadowStatic.uPartModel, false, IDENTITY_MAT4);
              setVao(mesh.vao);
              gl.drawElements(gl.TRIANGLES, mesh.idxCount, gl.UNSIGNED_INT, 0);
            }
          } else {
            used3dPass = true;
            ensureEnvCubemap();
            applyDrawFlags(flags);
            setProg(world3d.prog);
            syncLitUniforms(world3d);
            syncWorldMaterialUniforms(world3d, worldRoughness, worldMetallic, worldMaterialId, worldMaterialFlags);
            setSsrMaskForDraw(world3d, (flags & 2) === 0 && (flags & 8) === 0 && (flags & FLAG_SOFT_SPRITE) === 0);
            gl.uniformMatrix4fv(world3d.uModel, false, data.subarray(off, off + 16));
            gl.uniform4f(world3d.uTint, data[off + 16], data[off + 17], data[off + 18], data[off + 19]);
            gl.uniform4f(world3d.uEmissiveMat, data[off + 20], data[off + 21], data[off + 22], data[off + 23]);
            if (world3d.uUseVertAlpha !== null) {
              gl.uniform1f(world3d.uUseVertAlpha, (flags & 16) !== 0 ? 1.0 : 0.0);
            }
            if (world3d.uSoftSprite !== null) {
              gl.uniform1f(world3d.uSoftSprite, (flags & FLAG_SOFT_SPRITE) !== 0 ? 1.0 : 0.0);
            }
            const wSlot = worldTexId > 0 && worldTexId < MAX_TEXTURES ? textures[worldTexId] : null;
            setTex0(wSlot ? wSlot.glTex : fallbackTex);
            if (world3d.uHasWorldTex !== null) {
              gl.uniform1f(world3d.uHasWorldTex, wSlot ? 1.0 : 0.0);
            }
            if (world3d.uWorldTexPremul !== null) {
              gl.uniform1f(world3d.uWorldTexPremul, wSlot && wSlot.premultiplied ? 1.0 : 0.0);
            }
            setVao(mesh.vao);
            gl.drawElements(gl.TRIANGLES, mesh.idxCount, gl.UNSIGNED_INT, 0);
          }
        }
      } else if (op === CMD_DRAW_MESH_INSTANCED && argCount >= 4) {
        const meshId = cmd[args];
        const count = cmd[args + 1];
        const flags = cmd[args + 2];
        const off = cmd[args + 3];
        const mesh = meshId < MAX_MESHES ? meshes[meshId] : null;
        const needed = count * 12;
        if (mesh && mesh.idxCount > 0 && count > 0 && off + needed <= data.length) {
          gl.bindBuffer(gl.ARRAY_BUFFER, instanceVbo);
          if (needed > instanceCapFloats) {
            instanceCapFloats = Math.max(needed, instanceCapFloats * 2);
            gl.bufferData(gl.ARRAY_BUFFER, instanceCapFloats * 4, gl.DYNAMIC_DRAW);
          }
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(off, off + needed));
          if (inShadowPass) {
            if ((flags & 2) === 0 && (flags & 8) === 0) {
              setDepthTest(true);
              setDepthWrite(true);
              setBlend(false);
              setCull((flags & 4) === 0);
              setProg(shadowInst.prog);
              syncShadowUniforms(shadowInst);
              if (shadowInst.uInstanceExt !== undefined && shadowInst.uInstanceExt !== null) {
                gl.uniform1f(shadowInst.uInstanceExt, 0.0);
              }
              if (shadowInst.uInstanceCull !== undefined && shadowInst.uInstanceCull !== null) {
                gl.uniform4f(shadowInst.uInstanceCull, 0.0, 0.0, 0.0, 0.0);
              }
              gl.uniformMatrix4fv(shadowInst.uPartModel, false, IDENTITY_MAT4);
              setVao(mesh.instVao);
              gl.drawElementsInstanced(gl.TRIANGLES, mesh.idxCount, gl.UNSIGNED_INT, 0, count);
            }
          } else {
            used3dPass = true;
            ensureEnvCubemap();
            applyDrawFlags(flags);
            setProg(worldInst3d.prog);
            syncLitUniforms(worldInst3d);
            syncWorldMaterialUniforms(worldInst3d, worldRoughness, worldMetallic, worldMaterialId, worldMaterialFlags);
            setSsrMaskForDraw(worldInst3d, (flags & 2) === 0 && (flags & 8) === 0 && (flags & FLAG_SOFT_SPRITE) === 0);
            if (worldInst3d.uUseVertAlpha !== null) {
              gl.uniform1f(worldInst3d.uUseVertAlpha, (flags & 16) !== 0 ? 1.0 : 0.0);
            }
            if (worldInst3d.uSoftSprite !== null) {
              gl.uniform1f(worldInst3d.uSoftSprite, (flags & FLAG_SOFT_SPRITE) !== 0 ? 1.0 : 0.0);
            }
            const wSlot = worldTexId > 0 && worldTexId < MAX_TEXTURES ? textures[worldTexId] : null;
            setTex0(wSlot ? wSlot.glTex : fallbackTex);
            if (worldInst3d.uHasWorldTex !== null) {
              gl.uniform1f(worldInst3d.uHasWorldTex, wSlot ? 1.0 : 0.0);
            }
            if (worldInst3d.uWorldTexPremul !== null) {
              gl.uniform1f(worldInst3d.uWorldTexPremul, wSlot && wSlot.premultiplied ? 1.0 : 0.0);
            }
            setVao(mesh.instVao);
            gl.drawElementsInstanced(gl.TRIANGLES, mesh.idxCount, gl.UNSIGNED_INT, 0, count);
          }
        }
      } else if (op === CMD_UI_QUADS && argCount >= 3) {
        if (usingSceneFbo) {
          if (used2dPass && !used3dPass) runPost2D();
          else runPostProcess(0.95, 0.35, 0.35, 1.0);
        }
        const texId = cmd[args];
        const count = cmd[args + 1];
        const off = cmd[args + 2];
        const needed = count * 12;
        if (count > 0 && off + needed <= data.length) {
          gl.bindBuffer(gl.ARRAY_BUFFER, uiVbo);
          if (needed > uiCapFloats) {
            uiCapFloats = Math.max(needed, uiCapFloats * 2);
            gl.bufferData(gl.ARRAY_BUFFER, uiCapFloats * 4, gl.DYNAMIC_DRAW);
          }
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(off, off + needed));
          setDepthTest(false);
          setDepthWrite(false);
          setBlend(true, 4);
          setCull(false);
          setProg(ui2d.prog);
          gl.uniform2f(ui2d.uViewport, canvas.width, canvas.height);
          const slot = texId < MAX_TEXTURES ? textures[texId] : null;
          setTex0(slot ? slot.glTex : fallbackTex);
          const mode = !slot ? 0.0 : slot.format === 3 ? 2.0 : slot.format === 2 ? 1.0 : 0.0;
          gl.uniform1f(ui2d.uTexMode, mode);
          gl.uniform1f(ui2d.uTexPremul, slot && slot.premultiplied ? 1.0 : 0.0);
          gl.uniform1f(ui2d.uMultiply, 0.0);
          setVao(uiVao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        }
      } else if (op === CMD_UI_SPRITES && argCount >= 4) {
        if (usingSceneFbo) {
          if (used2dPass && !used3dPass) runPost2D();
          else runPostProcess(0.95, 0.35, 0.35, 1.0);
        }
        const texId = cmd[args];
        const uiFlags = cmd[args + 1];
        const count = cmd[args + 2];
        const off = cmd[args + 3];
        const needed = count * 16;
        if (count > 0 && off + needed <= data.length) {
          gl.bindBuffer(gl.ARRAY_BUFFER, uiSpriteVbo);
          if (needed > uiSpriteCapFloats) {
            uiSpriteCapFloats = Math.max(needed, uiSpriteCapFloats * 2);
            gl.bufferData(gl.ARRAY_BUFFER, uiSpriteCapFloats * 4, gl.DYNAMIC_DRAW);
          }
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(off, off + needed));
          const multiply = (uiFlags & UI_FLAG_MULTIPLY) !== 0;
          setDepthTest(false);
          setDepthWrite(false);
          setBlend(true, multiply ? 2 : 4);
          setCull(false);
          setProg(uiSprites.prog);
          gl.uniform2f(uiSprites.uViewport, canvas.width, canvas.height);
          const slot = texId < MAX_TEXTURES ? textures[texId] : null;
          setTex0(slot ? slot.glTex : fallbackTex);
          const mode = !slot ? 0.0 : slot.format === 3 ? 2.0 : slot.format === 2 ? 1.0 : 0.0;
          gl.uniform1f(uiSprites.uTexMode, mode);
          gl.uniform1f(uiSprites.uTexPremul, slot && slot.premultiplied ? 1.0 : 0.0);
          gl.uniform1f(uiSprites.uMultiply, multiply ? 1.0 : 0.0);
          setVao(uiSpriteVao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        }
      } else if (op === CMD_AUDIO_EVENTS && argCount >= 2) {
        const count = cmd[args];
        const off = cmd[args + 1];
        if (audio && count > 0 && off + count * 5 <= data.length) {
          audio.playEvents(data, count, off, 5);
        }
      } else if (op === CMD_AUDIO_LOOPS && argCount >= 2) {
        const count = cmd[args];
        const off = cmd[args + 1];
        if (audio && typeof audio.updateLoops === 'function') {
          if (count === 0) {
            audio.updateLoops(data, 0, off, 5);
          } else if (off + count * 5 <= data.length) {
            audio.updateLoops(data, count, off, 5);
          }
        }
      } else if (op === CMD_AUDIO_MUTE && argCount >= 1) {
        if (audio && typeof audio.setMuted === 'function') {
          audio.setMuted(cmd[args] !== 0);
        }
      } else if (op === CMD_DRAW_ASSET && argCount >= 6) {
        const assetId = cmd[args];
        const partMask = cmd[args + 1];
        const flags = cmd[args + 2];
        const off = cmd[args + 3];
        const skinOff = cmd[args + 4];
        const boneCount = cmd[args + 5];
        const baseAsset = assetId < MAX_ASSETS ? assets[assetId] : null;
        if (baseAsset && partMask !== 0 && off + 24 <= data.length) {
          const modelSlice = data.subarray(off, off + 16);
          const asset = selectAssetLod(assetId, modelSlice, boneCount > 0);
          if (inShadowPass) {
            const tintAlpha = data[off + 19];
            if (boneCount > 0) {
              const bc = Math.min(MAX_BONES, boneCount);
              if (skinOff + bc * 16 <= data.length) {
                boneScratch.set(identityBones);
                boneScratch.set(data.subarray(skinOff, skinOff + bc * 16), 0);
                drawShadowParts(shadowSkin, shadowMaskSkin, asset, partMask, 0, modelSlice, boneScratch, tintAlpha);
              }
            } else {
              drawShadowParts(shadowStatic, shadowMaskStatic, asset, partMask, 0, modelSlice, null, tintAlpha);
            }
          } else if (boneCount > 0) {
            used3dPass = true;
            ensureEnvCubemap();
            const bc = Math.min(MAX_BONES, boneCount);
            if (skinOff + bc * 16 <= data.length) {
              boneScratch.set(identityBones);
              boneScratch.set(data.subarray(skinOff, skinOff + bc * 16), 0);
              setProg(glbSkin3d.prog);
              syncLitUniforms(glbSkin3d);
              gl.uniformMatrix4fv(glbSkin3d.uModel, false, modelSlice);
              gl.uniform4f(glbSkin3d.uTint, data[off + 16], data[off + 17], data[off + 18], data[off + 19]);
              gl.uniform4f(glbSkin3d.uEmissiveMat, data[off + 20], data[off + 21], data[off + 22], data[off + 23]);
              gl.uniformMatrix4fv(glbSkin3d.uBones, false, boneScratch);
              drawGlbParts(glbSkin3d, asset, partMask, flags, 0);
            }
          } else {
            used3dPass = true;
            ensureEnvCubemap();
            setProg(glb3d.prog);
            syncLitUniforms(glb3d);
            gl.uniformMatrix4fv(glb3d.uModel, false, modelSlice);
            gl.uniform4f(glb3d.uTint, data[off + 16], data[off + 17], data[off + 18], data[off + 19]);
            gl.uniform4f(glb3d.uEmissiveMat, data[off + 20], data[off + 21], data[off + 22], data[off + 23]);
            drawGlbParts(glb3d, asset, partMask, flags, 0);
          }
        }
      } else if (op === CMD_UPLOAD_ASSET_INSTANCES && argCount >= 3) {
        const slot = cmd[args];
        const count = cmd[args + 1];
        const off = cmd[args + 2];
        const needed = count * ASSET_INSTANCE_EXT_STRIDE;
        if (slot >= 0 && slot < MAX_CACHED_INSTANCE_SLOTS) {
          if (count === 0) {
            const entry = cachedInstanceSlots[slot];
            if (entry) entry.count = 0;
          } else if (off + needed <= data.length) {
            let entry = cachedInstanceSlots[slot];
            if (!entry) {
              entry = { vbo: gl.createBuffer(), count: 0 };
              cachedInstanceSlots[slot] = entry;
            }
            gl.bindBuffer(gl.ARRAY_BUFFER, entry.vbo);
            gl.bufferData(gl.ARRAY_BUFFER, data.subarray(off, off + needed), gl.DYNAMIC_DRAW);
            entry.count = count;
          }
        }
      } else if (op === CMD_DRAW_ASSET_INSTANCED && argCount >= 4) {
        const assetId = cmd[args];
        const count = cmd[args + 1];
        const flags = cmd[args + 2];
        const off = cmd[args + 3];
        const baseAsset = assetId < MAX_ASSETS ? assets[assetId] : null;
        const needed = count * 12;
        if (baseAsset && count > 0 && off + needed <= data.length) {
          gl.bindBuffer(gl.ARRAY_BUFFER, instanceVbo);
          if (needed > instanceCapFloats) {
            instanceCapFloats = Math.max(needed, instanceCapFloats * 2);
            gl.bufferData(gl.ARRAY_BUFFER, instanceCapFloats * 4, gl.DYNAMIC_DRAW);
          }
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(off, off + needed));
          if (!inShadowPass) {
            used3dPass = true;
            ensureEnvCubemap();
            setProg(glbInst3d.prog);
            syncLitUniforms(glbInst3d);
          }
          drawInstancedAssetBands(assetId, baseAsset, 0xffffffff, flags, count, false, null, 0);
        }
      } else if (op === CMD_DRAW_ASSET_INSTANCED_EXT && argCount >= 4) {
        const assetId = cmd[args];
        const count = cmd[args + 1];
        const flags = cmd[args + 2];
        const off = cmd[args + 3];
        const partMask = argCount >= 5 ? cmd[args + 4] >>> 0 : 0xffffffff;
        const baseAsset = assetId < MAX_ASSETS ? assets[assetId] : null;
        const needed = count * ASSET_INSTANCE_EXT_STRIDE;
        if (baseAsset && count > 0 && off + needed <= data.length) {
          gl.bindBuffer(gl.ARRAY_BUFFER, instanceExtVbo);
          if (needed > instanceExtCapFloats) {
            instanceExtCapFloats = Math.max(needed, instanceExtCapFloats * 2);
            gl.bufferData(gl.ARRAY_BUFFER, instanceExtCapFloats * 4, gl.DYNAMIC_DRAW);
          }
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(off, off + needed));
          if (!inShadowPass) {
            used3dPass = true;
            ensureEnvCubemap();
            setProg(glbInst3d.prog);
            syncLitUniforms(glbInst3d);
          }
          drawInstancedAssetBands(assetId, baseAsset, partMask, flags, count, true, instanceExtVbo, 0);
        }
      } else if (op === CMD_DRAW_CACHED_INSTANCES && argCount >= 6) {
        const slot = cmd[args];
        const assetId = cmd[args + 1];
        const partMask = cmd[args + 2];
        const flags = cmd[args + 3];
        const lodAssetId = cmd[args + 4];
        const off = cmd[args + 5];
        const entry = slot >= 0 && slot < MAX_CACHED_INSTANCE_SLOTS ? cachedInstanceSlots[slot] : null;
        if (entry && entry.count > 0 && off + 4 <= data.length) {
          const count = entry.count;
          const rawMaxDist = data[off];
          const rawLodDist = data[off + 1];
          const maxDist = Number.isFinite(rawMaxDist) && rawMaxDist > 0 ? rawMaxDist : 0;
          const lodDist = Number.isFinite(rawLodDist) && rawLodDist > 0 ? rawLodDist : 0;
          const useLod = lodAssetId > 0
            && lodAssetId !== assetId
            && lodAssetId < MAX_ASSETS
            && Boolean(assets[lodAssetId])
            && lodDist > 0
            && (maxDist <= 0 || lodDist < maxDist);
          if (!inShadowPass) {
            used3dPass = true;
            ensureEnvCubemap();
          }
          if (useLod) {
            for (let passI = 0; passI < 2; passI++) {
              const curId = passI === 0 ? assetId : lodAssetId;
              const asset = curId >= 0 && curId < MAX_ASSETS ? assets[curId] : null;
              if (!asset) continue;
              const cullMin = passI === 0 ? 0 : lodDist;
              const cullMax = passI === 0 ? lodDist : maxDist;
              if (inShadowPass) {
                drawShadowParts(shadowInst, shadowMaskInst, asset, partMask, count, null, null, 1.0, false, 0, true, entry.vbo, cullMin, cullMax);
              } else {
                setProg(glbInst3d.prog);
                syncLitUniforms(glbInst3d);
                drawGlbParts(glbInst3d, asset, partMask, flags, count, false, true, entry.vbo, cullMin, cullMax);
              }
            }
          } else {
            const baseAsset = assetId >= 0 && assetId < MAX_ASSETS ? assets[assetId] : null;
            if (baseAsset) {
              if (!inShadowPass) {
                setProg(glbInst3d.prog);
                syncLitUniforms(glbInst3d);
              }
              drawInstancedAssetBands(assetId, baseAsset, partMask, flags, count, true, entry.vbo, maxDist);
            }
          }
        }
      } else if (op === CMD_DRAW_SKINNED_INSTANCED && argCount >= 7) {
        const assetId = cmd[args];
        const partMask = cmd[args + 1];
        const flags = cmd[args + 2];
        const instCount = cmd[args + 3];
        const instOff = cmd[args + 4];
        const poseCount = cmd[args + 5];
        const palOff = cmd[args + 6];
        const bpRaw = argCount >= 8 ? cmd[args + 7] : 16;
        const bp = bpRaw > 16 ? 32 : 16;
        const stride = bp === 32 ? 512 : 256;
        const asset = assetId < MAX_ASSETS ? assets[assetId] : null;
        const instFloats = instCount * SKINNED_INSTANCE_STRIDE;
        const palFloats = poseCount * stride;
        if (
          asset &&
          partMask !== 0 &&
          instCount > 0 &&
          poseCount > 0 &&
          instOff + instFloats <= data.length &&
          palOff + palFloats <= data.length
        ) {
          gl.bindBuffer(gl.ARRAY_BUFFER, skinnedInstVbo);
          if (instFloats > skinnedInstCapFloats) {
            skinnedInstCapFloats = Math.max(instFloats, skinnedInstCapFloats * 2);
            gl.bufferData(gl.ARRAY_BUFFER, skinnedInstCapFloats * 4, gl.DYNAMIC_DRAW);
          }
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(instOff, instOff + instFloats));
          uploadBonePalette(data, palOff, poseCount, bp);
          const maxPoseRow = poseCount - 1;
          if (inShadowPass) {
            drawShadowParts(
              shadowSkinInst,
              shadowMaskSkinInst,
              asset,
              partMask,
              instCount,
              null,
              null,
              1.0,
              true,
              maxPoseRow,
            );
          } else {
            used3dPass = true;
            ensureEnvCubemap();
            setProg(glbSkinInst3d.prog);
            syncLitUniforms(glbSkinInst3d);
            if (glbSkinInst3d.uMaxPoseRow !== null) gl.uniform1i(glbSkinInst3d.uMaxPoseRow, maxPoseRow);
            drawGlbParts(glbSkinInst3d, asset, partMask, flags, instCount, true);
          }
        }
      }

      i = args + argCount;
    }

    if (inShadowPass) {
      inShadowPass = false;
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.SCISSOR_TEST);
    }
    if (usingSceneFbo) {
      if (used2dPass && !used3dPass) runPost2D();
      else runPostProcess(0.95, 0.35, 0.35, 1.0);
    }
  }

  function destroy() {
    deleteMsaaTargets();
    releasePathAResources();
    for (let p = 0; p < pathAPrograms.length; p++) gl.deleteProgram(pathAPrograms[p]);
    pathAPrograms.length = 0;
    terrainBakePass = null;
    contactShadowPass = null;
    volumetricConePass = null;
    ssrPass = null;
    decalPass = null;
    for (let s = 0; s < cachedInstanceSlots.length; s++) {
      const entry = cachedInstanceSlots[s];
      if (entry && entry.vbo) gl.deleteBuffer(entry.vbo);
      cachedInstanceSlots[s] = null;
    }
    gl.deleteBuffer(instanceVbo);
    gl.deleteBuffer(instanceExtVbo);
    gl.deleteBuffer(skinnedInstVbo);
    gl.deleteBuffer(uiVbo);
    gl.deleteBuffer(uiSpriteVbo);
    gl.deleteBuffer(sprite2dVbo);
    gl.deleteVertexArray(emptyVao);
    gl.deleteVertexArray(uiVao);
    gl.deleteVertexArray(uiSpriteVao);
    gl.deleteVertexArray(sprite2dVao);
    if (sceneFbo) gl.deleteFramebuffer(sceneFbo);
    if (sceneColorTex) gl.deleteTexture(sceneColorTex);
    if (sceneDepthTex) gl.deleteTexture(sceneDepthTex);
    sceneFbo = null;
    sceneColorTex = null;
    sceneDepthTex = null;
    for (let m = 0; m < bloomMips.length; m++) {
      gl.deleteFramebuffer(bloomMips[m].fbo);
      gl.deleteTexture(bloomMips[m].tex);
    }
    bloomMips = [];
    if (ssaoFboA) gl.deleteFramebuffer(ssaoFboA);
    if (ssaoTexA) gl.deleteTexture(ssaoTexA);
    if (ssaoFboB) gl.deleteFramebuffer(ssaoFboB);
    if (ssaoTexB) gl.deleteTexture(ssaoTexB);
    ssaoFboA = null;
    ssaoTexA = null;
    ssaoFboB = null;
    ssaoTexB = null;
    gl.deleteFramebuffer(shadowFbo);
    gl.deleteTexture(shadowTex);
    gl.deleteTexture(shadowFarDummyTex);
    if (shadowFarFbo) gl.deleteFramebuffer(shadowFarFbo);
    if (shadowFarTex) gl.deleteTexture(shadowFarTex);
    shadowFarFbo = null;
    shadowFarTex = null;
    gl.deleteFramebuffer(envFbo);
    gl.deleteTexture(envSrcCube);
    gl.deleteTexture(envPrefilterCube);
    gl.deleteTexture(boneTex);
    gl.deleteTexture(fallbackTex);
    gl.deleteTexture(terrainFallbackAlbedo);
    gl.deleteTexture(terrainFallbackNormal);
    gl.deleteTexture(spotShadowFallbackTex);
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      if (!m) continue;
      gl.deleteVertexArray(m.vao);
      gl.deleteVertexArray(m.instVao);
      gl.deleteBuffer(m.vbo);
      gl.deleteBuffer(m.ibo);
      meshes[i] = null;
    }
    for (let i = 0; i < textures.length; i++) {
      const t = textures[i];
      if (t && t.glTex) gl.deleteTexture(t.glTex);
      textures[i] = null;
    }
    for (let i = 0; i < assets.length; i++) {
      const prev = assets[i];
      if (prev && prev.glResources) destroyGlResources(prev.glResources);
      assets[i] = null;
    }
    for (let i = 0; i < assetLods.length; i++) {
      const entries = assetLods[i];
      if (entries) {
        for (let k = 0; k < entries.length; k++) {
          const entry = entries[k];
          if (entry && entry.asset && entry.asset.glResources) destroyGlResources(entry.asset.glResources);
        }
      }
      assetLods[i] = null;
    }
  }

  return {
    execute,
    destroy,
    setAsset,
    setAssetLods,
    setTextureImage,
    getAssetCount,
    getTextureCount,
    fallbacks,
    instanceVbo,
  };
}
