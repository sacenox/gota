import { bootGame } from '../../../web/shell.js';

const params = new URLSearchParams(window.location.search);
const viewParam = (params.get('view') || 'auto').toLowerCase();
const initialView = viewParam === 'hero' ? 1 : (viewParam === 'motion' ? 2 : 0);

const albedoTex = url => ({ url, wrap: 'repeat', srgb: true, premultiplyAlpha: false });
const normalTex = url => ({ url, wrap: 'repeat', srgb: false, normal: true, premultiplyAlpha: false });
const decalTex = url => ({ url, wrap: 'clamp', srgb: true, premultiplyAlpha: false });

bootGame({
  wasmUrl: 'path_a_showcase.wasm',
  ffiPrefix: 'path_a',
  manifestUrl: 'assets/manifest.json',
  textures: {
    1: albedoTex('textures/asphalt_albedo.png'),
    2: albedoTex('textures/gravel_albedo.png'),
    3: albedoTex('textures/cliff_albedo.png'),
    4: albedoTex('textures/grass_albedo.png'),
    5: normalTex('textures/asphalt_normal.png'),
    6: normalTex('textures/gravel_normal.png'),
    7: normalTex('textures/cliff_normal.png'),
    8: normalTex('textures/grass_normal.png'),
    9: decalTex('textures/decal_skid.png'),
    10: decalTex('textures/decal_oil.png'),
    11: decalTex('textures/decal_puddle.png'),
  },
  onInit({ blood, statePtr }) {
    if (initialView !== 0 && typeof blood.path_a_set_view === 'function') {
      blood.path_a_set_view(statePtr, initialView >>> 0);
    }
  },
  debugHooks({ blood, statePtr }) {
    return {
      setView(mode) {
        blood.path_a_set_view(statePtr, mode >>> 0);
      },
    };
  },
});
