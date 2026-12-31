import { bootGame } from '../../../web/shell.js';

const POST_PROCESS_HOOK = `
vec3 evalPostProcess(vec3 color, vec2 uv, float time, vec2 resolution) {
  float lift = smoothstep(0.0, 0.35, uv.y);
  vec3 graded = mix(color * vec3(0.97, 0.99, 1.02), color, lift);
  return graded;
}
`;

bootGame({
  wasmUrl: 'fps_starter.wasm',
  ffiPrefix: 'fps',
  manifestUrl: 'assets/manifest.json',
  fontUrl: 'textures/font-sdf.png',
  pointerLock: true,
  shaders: { postProcessFs: POST_PROCESS_HOOK },
  debugHooks({ blood, statePtr }) {
    return {
      setParams(fog, exposure, envMode, gradeOn, toOrigin) {
        blood.fps_set_params(statePtr, fog, exposure, envMode >>> 0, gradeOn >>> 0, toOrigin >>> 0);
      },
    };
  },
});
