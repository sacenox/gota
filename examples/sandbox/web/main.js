import { bootGame } from '../../../web/shell.js';

const DROP_SHADER_HOOK = `
bool evalCustomWorldShading(int shadingId, vec3 worldPos, vec3 localPos, vec3 N, vec3 V, vec4 color, vec3 emissive, float time, out vec4 result) {
  if (shadingId != 16) {
    result = vec4(0.0);
    return false;
  }
  vec3 keyDir = length(uKeyDirAmbient.xyz) > 0.001
    ? normalize(uKeyDirAmbient.xyz)
    : normalize(vec3(-0.56, 0.82, 0.42));
  vec3 H = normalize(keyDir + V);
  float ndl = max(dot(N, keyDir), 0.0);
  float ndv = max(dot(N, V), 0.0);
  float ndh = max(dot(N, H), 0.0);
  float fres = pow(1.0 - ndv, 3.2);
  float specSharp = pow(ndh, 210.0) * 2.6;
  float specBroad = pow(ndh, 32.0) * 0.22;
  float coreGlow = smoothstep(0.0, 0.9, 1.0 - abs(localPos.y - 0.56) * 0.95) * (0.38 + 0.62 * (1.0 - fres));
  float pulse = 0.93 + 0.07 * sin(time * 2.8);
  vec3 deepBlood = vec3(0.032, 0.001, 0.003);
  vec3 arterial = vec3(0.58, 0.009, 0.014);
  vec3 hotCore = vec3(0.95, 0.032, 0.028);
  vec3 body = mix(deepBlood, arterial, 0.24 + 0.76 * ndl);
  body += hotCore * coreGlow * 0.28 * pulse;
  body += vec3(1.0, 0.90, 0.86) * (specSharp + specBroad);
  body += vec3(0.75, 0.04, 0.07) * fres * 0.42;
  body += emissive;
  result = vec4(body, color.a);
  return true;
}
`;

bootGame({
  wasmUrl: 'sandbox.wasm',
  ffiPrefix: 'sandbox',
  fontUrl: 'textures/font-sdf.png',
  audioCues: [null, 'audio/click.wav'],
  shaders: { worldCustomFs: DROP_SHADER_HOOK },
});
