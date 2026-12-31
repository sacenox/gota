import { bootGame } from '../../../web/shell.js';

bootGame({
  wasmUrl: 'coop_lobby.wasm',
  ffiPrefix: 'coop',
  fontUrl: '../../sandbox/web/textures/font-sdf.png',
  net: { mode: 'broadcast' },
});
