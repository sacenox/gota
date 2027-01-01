import { bootGame } from '../../../web/shell.js';

bootGame({
  wasmUrl: 'sandbox.wasm',
  ffiPrefix: 'sandbox',
  fontUrl: 'textures/font-sdf.png',
  audioCues: [null, 'audio/click.wav'],
  shaders: { world_custom: 'shaders/world_custom.glsl' },
});
