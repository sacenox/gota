# `bootGame` Browser Shell Reference (`web/shell.js`)

`web/shell.js` provides a single zero-dependency entry point (`bootGame(config)`) that instantiates a Blood WASM module, allocates command buffers in linear memory, loads fonts/textures/GLBs in parallel, forwards DOM/Pointer Lock/Gamepad input, and drives the `requestAnimationFrame` WebGL2 + Web Audio loop.

## `bootGame(config)` Options

```js
import { bootGame } from './shell.js';

const api = await bootGame({
  wasmUrl: 'game.wasm',
  ffiPrefix: 'game',
  manifestUrl: 'assets/manifest.json',
  fontUrl: 'textures/font-sdf.png',
  textures: [
    { id: 1, url: 'textures/ui.png' },
    { id: 2, url: 'textures/tiles.png', filter: 'nearest', wrap: 'clamp' },
    { id: 3, url: 'textures/tiles-normal.png', normal: true },
  ],
  audioCues: [null, 'audio/click.wav'],
  audioOptions: { masterGain: 0.72, debounceMs: 0, autoPreload: true },
  shaders: {
    world_custom: 'shaders/world_custom.glsl',
    post_process: 'shaders/post_process.glsl',
  },
  shadersDir: 'shaders',
  shaderFiles: ['world_custom.glsl'],
  shaderUrls: null,
  mode2d: false,
  pointerLock: false,
  wantsPointerLock: null,
  net: null,
  assetOptions: null,
  onInit: null,
  onRig: null,
  onProgress: null,
  onFrame: null,
  persistence: null,
  debugHooks: null,
  canvasId: 'view',
  problemId: 'problem',
  globalName: '__gota',
});
```

| Option | Default | Description |
| :--- | :--- | :--- |
| `wasmUrl` | *(required)* | URL of the compiled Blood `.wasm` module |
| `ffiPrefix` | `'game'` | Prefix for exported WASM symbols (`${ffiPrefix}_init`, `${ffiPrefix}_step`, etc.) |
| `manifestUrl` | `null` | JSON array of `{ id, path, doubleSided?, rig?, lods? }` GLB entries, or an object `{ assets: [...], rigs?: [{ id, path }], shaders?: [...] }` produced by `glb_tools gen-manifest`, loaded via `web/glb.js` (`loadGlb` and `loadGrig`) |
| `fontUrl` | `null` | R8 SDF font atlas PNG bound to `texId = 0` |
| `textures` | `null` | Array of `{ id, url, filter?, wrap?, srgb?, premultiplyAlpha?, normal?, fixAlphaEdges? }` or `{ [id]: url \| config }` for `texId = 1..31`. `wrap` defaults to `'clamp'` (`CLAMP_TO_EDGE`); set `wrap: 'repeat'` explicitly for tiling terrain, road, or ocean textures |
| `audioCues` | `[]` | 1-indexed array of WAV/audio URLs (`audioCues[0] = null`; cue ID `1` maps to `audioCues[1]`) |
| `audioOptions` | `{}` | Forwarded to `createAudioShell`: `{ masterGain?: number, debounceMs?: number, autoPreload?: boolean }` |
| `shaders` | `{}` | Map of inline GLSL ES 3.00 snippets or `.glsl` file URLs accepting either canonical snake_case (`world_custom`, `glb_pre_sample`, `glb_custom`, `post_pbr`, `post_process`, `sprite2d_custom`) or camelCase (`worldCustomFs`, `glbPreSampleFs`, `glbCustomFs`, `postPbrHook`, `postProcessFs`, `sprite2dCustomFs`) keys; fetches only declared URLs with zero `404` requests. See [docs/shaders.md](shaders.md) |
| `shadersDir` | `null` | Base directory for shared `.glsl` hook files (`world_custom.glsl`, `glb_pre_sample.glsl`, `glb_custom.glsl`, `post_pbr.glsl`, `post_process.glsl`, `sprite2d_custom.glsl`). Pairs with `shaderFiles` or `manifest.shaders` from `glb_tools gen-manifest` for zero `404` requests; probes all 6 filenames only when none of `shaders`, `shaderFiles`, `shaderUrls`, or `manifest.shaders` appear |
| `shaderFiles` | `null` | Optional array of shader hook filenames (such as `['post_process.glsl']`) resolved relative to `shadersDir`; fetches only those files with zero `404` requests and fails boot on non-2xx responses |
| `shaderUrls` | `null` | Optional map of hook keys (snake_case or camelCase) to URLs fetched in parallel; fails boot on non-2xx responses |
| `mode2d` | `false` | Skips 3D shadow texture binding on `CMD_CLEAR` and selects 2D post-processing when no 3D commands run |
| `pointerLock` | `false` | Requests Pointer Lock on canvas click; queries `${ffiPrefix}_wants_pointer_lock(statePtr)` or `gota_wants_pointer_lock(statePtr)` when exported and releases Pointer Lock after `step` when it returns `0`. The shell skips `setPointerCapture` while requesting or holding Pointer Lock, swallows the capture `pointerdown` click before lock activates, recaptures automatically when `wants_pointer_lock` transitions from `0` to `1` during transient user activation, dispatches synthetic pointer-up releases on unlock, `Esc`, or window blur, and retries rejected requests on the next user gesture |
| `wantsPointerLock` | `null` | Optional `(blood, statePtr) => boolean` override taking priority over `pointerLock` |
| `net` | `null` | Optional `web/net.js` config (`{ mode: 'broadcast' \| 'webrtc' \| 'ws', signalingUrl?, relayUrl?, iceServers?, onInviteOverlay? }`) bridging `NetInbox`/`NetOutbox` when net exports exist; pass `false` to disable. See [docs/api-net.md](api-net.md) |
| `assetOptions` | `null` | Optional `(manifestEntry) => { doubleSided: 'gltf' \| true \| false }` passed to `loadGlb` |
| `onInit` | `null` | Callback `({ blood, statePtr, canvas })` invoked immediately after `${ffiPrefix}_init` and `persistence.load` |
| `onRig` | `null` | Optional callback `({ id, path, bytes })` invoked for each `.grig` binary declared in `manifest.rigs` or `entry.rig` after `loadGrig` validates header length (`>= 16`), `GRIG` magic, and version `1` |
| `onProgress` | `null` | Optional callback `({ stage, loaded, total, bytesLoaded, bytesTotal, ratio, label })` firing monotonically across `'wasm'`, `'shaders'`, `'font'`, `'assets'`, `'audio'`, and `'ready'` (`ratio` clamped to `[0, 1]`, ending at `1`) using streaming `response.body.getReader()` byte counts when available |
| `onFrame` | `null` | Callback `({ dt, blood, statePtr, gpu, audio, canvas })` invoked after each GPU frame execution |
| `persistence` | `null` | `{ load?(blood, statePtr), isDirty?(blood, statePtr) => bool, save?(blood, statePtr) }` |
| `debugHooks` | `null` | `({ blood, statePtr, gpu, audio, canvas }) => object` merged onto `window[globalName]` |
| `canvasId` / `problemId` | `'view'` / `'problem'` | DOM element IDs for the WebGL2 `<canvas>` and error alert element |
| `globalName` | `'__gota'` | Global window handle exposing `{ ready, assetsLoaded, texturesLoaded, rigsLoaded, qa, audioStats(), key, char, scancode, look, gamepad, pointer, requestPointerLock }` (`audioStats()` runs as a function, not a property) |

## WASM FFI Exports

### Required Exports

- `${ffiPrefix}_state_bytes() -> u32`
- `${ffiPrefix}_cmd_capacity() -> u32`, `${ffiPrefix}_data_capacity() -> u32`, `${ffiPrefix}_idx_capacity() -> u32`
- `${ffiPrefix}_init(state_ptr)`
- `${ffiPrefix}_step(state_ptr, dt, width, height, cmd_ptr, cmd_cap, data_ptr, data_cap, idx_ptr, idx_cap) -> u32`

### Optional Exports

- `${ffiPrefix}_reset_gpu_uploads(state_ptr)`: called automatically after `webglcontextrestored` so Blood re-uploads procedural meshes on the next frame.
- `${ffiPrefix}_input_key(state_ptr, key_code, mods, down, repeat)`: printable ASCII (`32..126`) + arrows (`256..259`), Enter (`260`), Escape (`261`), Tab (`262`), Backspace (`263`).
- `${ffiPrefix}_input_char(state_ptr, ascii_code, down)`: printable ASCII (`32..126`) non-repeat press (`down = 1`) and release (`down = 0`) forwarding into `InputState.on_ascii_key(ascii_code, down != 0)`; tracks held chars by physical `e.code` so shifted punctuation releases cleanly even if Shift releases first, and clears all held chars on `window.blur`.
- `${ffiPrefix}_input_scancode(state_ptr, mask, down)`: physical `e.code` bitmask matching `gota.input.KEY_*` (including `ControlLeft`/`ControlRight` mapped to `KEY_CTRL = 1 << 27`); `window.blur` clears all bits (`0xffffffff, 0`). `ControlLeft`/`ControlRight` always forward to `fnInputScancode`; while Pointer Lock holds the canvas, Ctrl+game keys forward and call `preventDefault()` while preserving DevTools (`Ctrl+Shift+I/J/C/K`), and when unlocked, browser shortcuts (`Ctrl+R/L/T/W/N/I/J/K/P/F/H/U`) pass through to the browser.
- `${ffiPrefix}_input_pointer(state_ptr, kind, x, y, button, wheel)`: `kind`: `1` move, `2` down, `3` up, `4` wheel; coordinates match framebuffer pixels (`canvas.width x canvas.height`).
- `${ffiPrefix}_input_look(state_ptr, dx, dy)`: raw `movementX`/`movementY` deltas while Pointer Lock stays active.
- `${ffiPrefix}_input_pointer_lock(state_ptr, locked)`: `1` locked, `0` unlocked.
- `${ffiPrefix}_input_gamepad(state_ptr, lx, ly, rx, ry, lt, rt, buttons, connected)`: polled each frame from `navigator.getGamepads()`.
- `${ffiPrefix}_wants_pointer_lock(state_ptr) -> u32` (or `gota_wants_pointer_lock`): controls dynamic Pointer Lock acquisition and automatic `document.exitPointerLock()` release.
- `${ffiPrefix}_net_in_capacity() -> u32`, `${ffiPrefix}_net_out_capacity() -> u32`, `${ffiPrefix}_net_apply(state_ptr, in_ptr, in_len)`, `${ffiPrefix}_net_drain(state_ptr, out_ptr, out_cap) -> u32`: optional multiplayer binary bus bridged to `web/net.js` (`?join=CODE` startup invite, clipboard, WebRTC DataChannels, WebSocket relay, and `BroadcastChannel` local tabs). See [docs/api-net.md](api-net.md).

## Dual-Target `State.new()` and `State.init()` Convention

Games targeting both WebAssembly (`web/shell.js`) and native Linux or Windows 11 (`pkg/native_host`) define both `State.new() -> State` and `State.init(mut s: State)`. `${ffiPrefix}_init(mut s)` calls `s.init()` on zeroed WASM linear memory, while the native launcher constructs `State` on the stack with `State.new()`. See [docs/native-host.md](native-host.md) for the complete dual-target layout.

## Startup Query Parameters (`onInit`) & Native Custom CLI Flags

Forward browser URL query parameters into custom WASM exports inside `onInit({ blood, statePtr })` (pairs cleanly with `./scripts/shots.sh --query "view=plaza"`):

```js
import { bootGame } from './shell.js';

const VIEWS = { overview: 0, gate: 1, plaza: 2, hall: 3 };

bootGame({
  wasmUrl: 'game.wasm',
  ffiPrefix: 'game',
  onInit({ blood, statePtr }) {
    const params = new URLSearchParams(window.location.search);
    const viewName = params.get('view');
    if (viewName && Object.hasOwn(VIEWS, viewName) && blood.game_set_view) {
      blood.game_set_view(statePtr, VIEWS[viewName]);
    }
  },
});
```

On native desktop targets (`gota.native_host`), `parse_host_cli` stays strict and rejects unknown flags. Games needing custom startup flags (`--view plaza --shot 2 --debug`) alongside standard host flags (`--display headless --frames 30`) call `parse_host_cli_ext`, `extra_flag_value`, and `has_extra_flag`:

```blood
let ext = gota.native_host.parse_host_cli_ext(args.view_of())?
let cli = ext.cli
let extra = ext.extra_args.view_of()
let view = gota.native_host.extra_flag_value(extra, "--view")
let debug = gota.native_host.has_extra_flag(extra, "--debug")
```

## KTX2-BCn Textures & Automatic Multi-LOD (`web/glb.js`, `web/gpu.js`, `web/shell.js`)

- Manifest `"lods"`: any asset entry in `manifest.json` may declare up to `4` reduced LOD tiers (`"lods": [{ "path": "assets/pine_lod1.glb", "minDist": 45.0 }, ...]`). `bootGame` includes every LOD file in `onProgress`, fetches base and LOD GLBs in parallel via `Promise.allSettled` (disposing sibling GL resources on any partial failure), and installs them via `gpu.setAssetLods(id, lods)`.
- Automatic distance LOD selection: `web/gpu.js` selects LOD tiers by horizontal XZ camera distance across `CMD_DRAW_ASSET` (requiring both `JOINTS_0` and `WEIGHTS_0` on skinned LODs), `CMD_DRAW_ASSET_INSTANCED`, `CMD_DRAW_ASSET_INSTANCED_EXT`, and `CMD_DRAW_CACHED_INSTANCES` (with zero per-frame allocations in instanced band dispatch). Explicit `lod_asset_id` overrides in `CMD_DRAW_CACHED_INSTANCES` take precedence over manifest `"lods"`.
- KTX2-BCn GPU textures: `web/glb.js` detects embedded `image/ktx2` payloads (`BC1_UNORM`, `BC1_SRGB`, `BC3_UNORM`, `BC3_SRGB`, `BC5_UNORM`), inflates ZLIB-supercompressed mip levels with a bounded `ReadableStream` reader (`DecompressionStream('deflate')`), uploads directly through `gl.compressedTexImage2D` when `WEBGL_compressed_texture_s3tc`, `WEBGL_compressed_texture_s3tc_srgb`, or `EXT_texture_compression_rgtc` exist, and falls back to a pure-JS BC1/BC3/BC5 decoder otherwise. `web/gpu.js` reconstructs tangent-space normal Z automatically for two-channel BC5 normal maps in `perturbNormal`.

## Loading Progress (`onProgress`)

Pass `onProgress(progress)` to drive a lightweight page loader during multi-MB WASM and GLB downloads without adding DOM overlays inside `web/shell.js`:

```js
bootGame({
  wasmUrl: 'game.wasm',
  manifestUrl: 'assets/manifest.json',
  fontUrl: 'textures/font-sdf.png',
  onProgress({ stage, loaded, total, bytesLoaded, bytesTotal, ratio, label }) {
    bar.style.width = `${Math.round(ratio * 100)}%`;
    statusEl.textContent = `${stage}: ${label} (${loaded}/${total})`;
    if (stage === 'ready') loaderEl.hidden = true;
  },
});
```

- `ratio` stays finite, clamped to `[0, 1]`, and monotonically non-decreasing, finishing with `{ stage: 'ready', loaded: 1, total: 1, ratio: 1, label: 'ready' }`.
- `web/shell.js` streams `fetch()` responses with `response.body.getReader()` when available so multi-MB `.wasm` and `.glb` downloads emit incremental `bytesLoaded` / `bytesTotal` updates, falling back cleanly when `Content-Length` omits a size or arrives chunked.

## QA Telemetry (`window.__gota.qa`)

`bootGame` exposes read-only QA telemetry on `window[globalName].qa` with snapshot getters:

- `requests`: array of `{ url, status, ok }` entries recorded for every `fetch()` during boot and runtime, including failed and non-2xx responses.
- `progress`: array of `{ stage, ratio, bytesLoaded, bytesTotal }` samples from the monotonic progress tracker.
- `audio`: current `audioStats()` snapshot with `state`, `decodedCount`, `totalCues`, `playedCount`, `activeLoops`, `muted`, and `failedCues`.
- `consoleErrors`: array of messages captured from `console.error`.
- `pageErrors`: array of messages captured from window `error` and `unhandledrejection` events.

Canonical capture readback lives on the game handle: `window[globalName].readPixels()` returns `{ width, height, data: Uint8Array }` read directly from the default framebuffer with `gl.readPixels` (bottom-up RGBA8), and `window[globalName].readPixelsPng()` returns a flipped `data:image/png;base64,...` URL carrying the same display-referred sRGB bytes as native `dump_framebuffer_png`. The WebGL2 context requests `preserveDrawingBuffer: true` and `colorSpace: 'srgb'` for deterministic capture; `scripts/shots.sh --readback` uses this path while default `scripts/shots.sh` keeps Chromium compositor screenshots.

Each getter returns a frozen snapshot. `scripts/shots.sh` prints a `qa:` JSON summary with request failures, progress monotonicity, audio stats, and error counts.

## Deterministic Frame Advance

Append `?frames=N` to the page URL to run exactly `N` fixed `1/60` second simulation steps after boot and stop before the first `requestAnimationFrame` callback. Append `?time=T` to run fixed `1/60` second steps covering `T` seconds instead. Both modes keep rendering deterministic for screenshots and match `scripts/shots.sh --frames N`, which appends `frames=N` to the served URL.

## Lifecycle & Context Loss

- Framebuffer resize runs every frame, synchronizing `canvas.width` and `canvas.height` to `Math.round(clientWidth * min(devicePixelRatio, 2))`.
- On `webglcontextlost`, `bootGame` pauses stepping and displays a recovery message in `#problem`. On `webglcontextrestored`, `bootGame` rebuilds `createGpuShell` with the resolved shader hooks, reloads `fontUrl`, `textures`, and `manifestUrl` in parallel, calls `${ffiPrefix}_reset_gpu_uploads`, and resumes stepping cleanly.
- The first `keydown` or `pointerdown` unlocks `AudioContext`, while `OfflineAudioContext` pre-decodes all `audioCues` upfront during boot.
