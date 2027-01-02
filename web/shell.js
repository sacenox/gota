import { createGpuShell } from './gpu.js';
import { loadGlb, loadGrig } from './glb.js';
import { createAudioShell } from './audio.js';
import { createNetShell } from './net.js';

const QA_FETCH_RECORDERS = new Set();
const QA_CONSOLE_RECORDERS = new Set();
let qaFetchInstalled = false;
let qaConsoleInstalled = false;

function installQaFetch() {
  if (qaFetchInstalled || typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  qaFetchInstalled = true;
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function(input, init) {
    const url = typeof input === 'string'
      ? input
      : (input && typeof input.url === 'string' ? input.url : String(input));
    let result;
    try {
      result = nativeFetch(input, init);
    } catch (err) {
      for (const rec of QA_FETCH_RECORDERS) rec(url, 0, false);
      throw err;
    }
    return Promise.resolve(result).then(
      resp => {
        for (const rec of QA_FETCH_RECORDERS) rec(url, resp.status, Boolean(resp.ok));
        return resp;
      },
      err => {
        for (const rec of QA_FETCH_RECORDERS) rec(url, 0, false);
        throw err;
      },
    );
  };
}

function installQaConsole() {
  if (qaConsoleInstalled || typeof console === 'undefined' || typeof console.error !== 'function') return;
  qaConsoleInstalled = true;
  const nativeError = console.error.bind(console);
  console.error = function(...args) {
    const parts = [];
    for (const arg of args) {
      if (arg instanceof Error) {
        parts.push(arg.message);
      } else if (typeof arg === 'string') {
        parts.push(arg);
      } else {
        try {
          parts.push(JSON.stringify(arg));
        } catch {
          parts.push(String(arg));
        }
      }
    }
    const message = parts.join(' ');
    for (const rec of QA_CONSOLE_RECORDERS) rec(message);
    nativeError(...args);
  };
}

const SPECIAL_KEYS = {
  ArrowUp: 256,
  ArrowDown: 257,
  ArrowLeft: 258,
  ArrowRight: 259,
  Enter: 260,
  Escape: 261,
  Tab: 262,
  Backspace: 263,
};

const SCANCODE_BITS = {
  KeyW: 1 << 0,
  KeyA: 1 << 1,
  KeyS: 1 << 2,
  KeyD: 1 << 3,
  ArrowUp: 1 << 4,
  ArrowDown: 1 << 5,
  ArrowLeft: 1 << 6,
  ArrowRight: 1 << 7,
  Space: 1 << 8,
  ShiftLeft: 1 << 9,
  ShiftRight: 1 << 9,
  KeyE: 1 << 10,
  KeyR: 1 << 11,
  KeyQ: 1 << 12,
  Tab: 1 << 13,
  Escape: 1 << 14,
  Enter: 1 << 15,
  KeyM: 1 << 16,
  Digit1: 1 << 17,
  Digit2: 1 << 18,
  Digit3: 1 << 19,
  Digit4: 1 << 20,
  Digit5: 1 << 21,
  Digit6: 1 << 22,
  Digit7: 1 << 23,
  Digit8: 1 << 24,
  Digit9: 1 << 25,
  Digit0: 1 << 26,
  ControlLeft: 1 << 27,
  ControlRight: 1 << 27,
};

const BROWSER_CTRL_CODES = new Set([
  'KeyR',
  'KeyL',
  'KeyT',
  'KeyW',
  'KeyN',
  'KeyI',
  'KeyJ',
  'KeyK',
  'KeyP',
  'KeyF',
  'KeyH',
  'KeyU',
]);

const DEVTOOLS_CTRL_SHIFT_CODES = new Set([
  'KeyI',
  'KeyJ',
  'KeyC',
  'KeyK',
]);

const PREVENT_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  ' ',
  'Tab',
  '/',
  "'",
  'Backspace',
]);

function mapKeyCode(key) {
  if (key.length === 1) {
    const c = key.charCodeAt(0);
    if (c >= 32 && c <= 126) return c;
    return 0;
  }
  return SPECIAL_KEYS[key] || 0;
}

const SHIFTED_DIGITS = '!@#$%^&*()';

function mapEventAscii(e) {
  const direct = mapKeyCode(e.key || '');
  if (direct) return direct;
  const code = e.code || '';
  if (code.length === 4 && code.startsWith('Key')) {
    const upper = code.charCodeAt(3);
    if (upper >= 65 && upper <= 90) {
      return e.shiftKey ? upper : upper + 32;
    }
  }
  if (code.length === 6 && code.startsWith('Digit')) {
    const digit = code.charCodeAt(5);
    if (digit >= 48 && digit <= 57) {
      return e.shiftKey ? SHIFTED_DIGITS.charCodeAt((digit - 48 + 9) % 10) : digit;
    }
  }
  return 0;
}

function keyMods(e) {
  return (e.shiftKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.altKey ? 4 : 0);
}

function normalizeTextures(textures) {
  if (!textures) return [];
  if (Array.isArray(textures)) return textures;
  if (typeof textures === 'object') {
    return Object.entries(textures).map(([key, val]) => {
      const id = Number(key);
      return typeof val === 'string' ? { id, url: val } : { id, ...val };
    });
  }
  return [];
}

const SHADER_HOOKS = [
  { key: 'worldCustomFs', alias: 'world_custom', file: 'world_custom.glsl' },
  { key: 'glbPreSampleFs', alias: 'glb_pre_sample', file: 'glb_pre_sample.glsl' },
  { key: 'glbCustomFs', alias: 'glb_custom', file: 'glb_custom.glsl' },
  { key: 'postPbrHook', alias: 'post_pbr', file: 'post_pbr.glsl' },
  { key: 'postProcessFs', alias: 'post_process', file: 'post_process.glsl' },
  { key: 'sprite2dCustomFs', alias: 'sprite2d_custom', file: 'sprite2d_custom.glsl' },
];

const SHADER_HOOK_BY_KEY = new Map();
const SHADER_HOOK_BY_FILE = new Map();
for (const hook of SHADER_HOOKS) {
  SHADER_HOOK_BY_KEY.set(hook.key, hook);
  SHADER_HOOK_BY_KEY.set(hook.alias, hook);
  SHADER_HOOK_BY_FILE.set(hook.file, hook);
}

const STAGE_WEIGHTS = {
  wasm: 30,
  shaders: 5,
  font: 10,
  assets: 45,
  audio: 10,
};

async function readResponseBytes(response, onBytes) {
  if (!onBytes) return response.arrayBuffer();
  const rawLen = response.headers?.get('content-length');
  const parsedLen = rawLen !== null && rawLen !== undefined ? Number(rawLen) : 0;
  const contentLen = Number.isFinite(parsedLen) && parsedLen > 0 ? parsedLen : 0;
  if (!response.body || typeof response.body.getReader !== 'function') {
    const buf = await response.arrayBuffer();
    const size = buf.byteLength;
    onBytes(size, Math.max(contentLen, size));
    return buf;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  onBytes(0, contentLen);
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value && value.byteLength > 0) {
      chunks.push(value);
      loaded += value.byteLength;
      onBytes(loaded, contentLen >= loaded ? contentLen : 0);
    }
  }
  const out = new Uint8Array(loaded);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    out.set(chunks[i], offset);
    offset += chunks[i].byteLength;
  }
  return out.buffer;
}

function createProgressTracker(onProgress, activeStages, onSample) {
  const userEmit = typeof onProgress === 'function' ? onProgress : null;
  const emit = sample => {
    if (typeof onSample === 'function') {
      onSample({
        stage: sample.stage,
        ratio: sample.ratio,
        bytesLoaded: sample.bytesLoaded,
        bytesTotal: sample.bytesTotal,
      });
    }
    if (userEmit) userEmit(sample);
  };
  const stages = new Map();
  let totalWeight = 0;
  for (const name of activeStages) {
    const weight = STAGE_WEIGHTS[name] || 0;
    if (weight <= 0 || stages.has(name)) continue;
    stages.set(name, {
      weight,
      total: 1,
      items: [],
      doneCount: 0,
      frac: 0,
      bytesLoaded: 0,
      bytesTotal: 0,
      finished: false,
    });
    totalWeight += weight;
  }
  if (totalWeight <= 0) {
    stages.set('wasm', {
      weight: 100,
      total: 1,
      items: [],
      doneCount: 0,
      frac: 0,
      bytesLoaded: 0,
      bytesTotal: 0,
      finished: false,
    });
    totalWeight = 100;
  }

  let maxRatio = 0;

  function computeRatio() {
    let weighted = 0;
    for (const st of stages.values()) {
      weighted += st.weight * st.frac;
    }
    const raw = (weighted / totalWeight) * 0.99;
    const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(0.99, raw)) : 0;
    if (clamped > maxRatio) maxRatio = clamped;
    return maxRatio;
  }

  function recomputeStage(st) {
    if (st.total <= 0) {
      st.frac = st.finished ? 1 : 0;
      st.doneCount = 0;
      st.bytesLoaded = 0;
      st.bytesTotal = 0;
      return;
    }
    let done = 0;
    let sumFrac = 0;
    let bytesLoaded = 0;
    let bytesTotal = 0;
    let allTotalsKnown = true;
    for (let i = 0; i < st.total; i++) {
      const it = st.items[i];
      if (!it) {
        allTotalsKnown = false;
        continue;
      }
      bytesLoaded += it.bytesLoaded;
      if (it.bytesTotal > 0) {
        bytesTotal += it.bytesTotal;
      } else if (it.done) {
        bytesTotal += it.bytesLoaded;
      } else {
        allTotalsKnown = false;
      }
      if (it.done) {
        done++;
        sumFrac += 1;
      } else if (it.bytesTotal > 0) {
        sumFrac += Math.max(0, Math.min(0.99, it.bytesLoaded / it.bytesTotal));
      } else if (it.bytesLoaded > 0) {
        sumFrac += 0.95 * (1 - 1 / (1 + it.bytesLoaded / 65536));
      }
    }
    st.doneCount = done;
    st.bytesLoaded = bytesLoaded;
    st.bytesTotal = allTotalsKnown
      ? Math.max(bytesTotal, bytesLoaded)
      : (bytesTotal >= bytesLoaded ? bytesTotal : 0);
    const frac = Math.max(0, Math.min(1, sumFrac / st.total));
    if (frac > st.frac) st.frac = frac;
  }

  function notify(stage, label) {
    const st = stages.get(stage);
    if (!st) return;
    emit({
      stage,
      loaded: st.doneCount,
      total: st.total,
      bytesLoaded: st.bytesLoaded,
      bytesTotal: st.bytesTotal,
      ratio: computeRatio(),
      label: label || stage,
    });
  }

  function beginStage(stage, total, label) {
    const st = stages.get(stage);
    if (!st) return;
    st.total = Math.max(0, total | 0);
    st.items = new Array(st.total);
    for (let i = 0; i < st.total; i++) {
      st.items[i] = { bytesLoaded: 0, bytesTotal: 0, done: false };
    }
    if (st.total === 0) {
      st.finished = true;
      st.frac = 1;
    } else {
      recomputeStage(st);
      notify(stage, label);
    }
  }

  function updateItem(stage, index, bytesLoaded, bytesTotal, done, label) {
    const st = stages.get(stage);
    if (!st || index < 0 || index >= st.total) return;
    const it = st.items[index];
    const safeLoaded = Number.isFinite(bytesLoaded) && bytesLoaded > 0 ? Math.floor(bytesLoaded) : 0;
    const safeTotal = Number.isFinite(bytesTotal) && bytesTotal > 0 ? Math.floor(bytesTotal) : 0;
    if (safeLoaded > it.bytesLoaded) it.bytesLoaded = safeLoaded;
    if (done) {
      it.done = true;
      it.bytesTotal = Math.max(safeTotal, it.bytesLoaded);
    } else {
      it.bytesTotal = safeTotal >= it.bytesLoaded ? safeTotal : 0;
    }
    recomputeStage(st);
    notify(stage, label);
  }

  function finishReady() {
    let totalBytes = 0;
    for (const st of stages.values()) {
      totalBytes += st.bytesLoaded;
    }
    maxRatio = 1;
    emit({
      stage: 'ready',
      loaded: 1,
      total: 1,
      bytesLoaded: totalBytes,
      bytesTotal: totalBytes,
      ratio: 1,
      label: 'ready',
    });
  }

  return { active: Boolean(userEmit), beginStage, updateItem, finishReady };
}

function normalizeShaderKey(rawKey) {
  const hook = SHADER_HOOK_BY_KEY.get(rawKey);
  if (hook) return hook.key;
  const byFile = SHADER_HOOK_BY_FILE.get(rawKey);
  if (byFile) return byFile.key;
  return null;
}

function isShaderUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length === 0 || /[\r\n{};]/.test(trimmed)) return false;
  return /\.glsl(?:[?#].*)?$/i.test(trimmed);
}

function joinShaderPath(base, entry) {
  const trimmed = entry.trim();
  if (!base || /^(?:https?:)?\/\//i.test(trimmed) || trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return trimmed;
  }
  if (trimmed.startsWith(`${base}/`)) return trimmed;
  return `${base}/${trimmed}`;
}

function resolveShaderFileEntry(entry, base) {
  if (typeof entry !== 'string' || entry.trim().length === 0) {
    throw new Error('Shader file entry requires a non-empty string.');
  }
  const trimmed = entry.trim();
  const clean = trimmed.split(/[?#]/)[0];
  const slashIdx = clean.lastIndexOf('/');
  const fileName = slashIdx >= 0 ? clean.slice(slashIdx + 1) : clean;
  const byFile = SHADER_HOOK_BY_FILE.get(fileName);
  if (byFile) {
    return { key: byFile.key, url: joinShaderPath(base, trimmed) };
  }
  const byKey = SHADER_HOOK_BY_KEY.get(clean);
  if (byKey) {
    return { key: byKey.key, url: joinShaderPath(base, byKey.file) };
  }
  throw new Error(`Unknown shader hook file "${entry}".`);
}

function planShaders(shaders, shadersDir, shaderUrls, shaderFiles, manifestShaders) {
  const base = typeof shadersDir === 'string' && shadersDir.length > 0 ? shadersDir.replace(/\/+$/, '') : '';
  const inline = {};
  const toFetch = [];
  const claimed = new Set();

  if (shaders && typeof shaders === 'object') {
    for (const [rawKey, val] of Object.entries(shaders)) {
      if (val === null || val === undefined || val === '') continue;
      const key = normalizeShaderKey(rawKey);
      if (!key) throw new Error(`Unknown shader hook key "${rawKey}".`);
      claimed.add(key);
      if (isShaderUrl(val)) {
        const trimmed = val.trim();
        const url = !trimmed.includes('/') && base ? `${base}/${trimmed}` : trimmed;
        toFetch.push({ key, url, optional: false });
      } else if (typeof val === 'string') {
        inline[key] = val;
      } else {
        throw new Error(`Shader hook "${rawKey}" requires a GLSL string or .glsl URL.`);
      }
    }
  }

  if (shaderUrls && typeof shaderUrls === 'object') {
    for (const [rawKey, url] of Object.entries(shaderUrls)) {
      if (!url) continue;
      const key = normalizeShaderKey(rawKey);
      if (!key) throw new Error(`Unknown shader hook key "${rawKey}".`);
      if (claimed.has(key)) continue;
      claimed.add(key);
      toFetch.push({ key, url: String(url).trim(), optional: false });
    }
  }

  if (Array.isArray(shaderFiles)) {
    for (const entry of shaderFiles) {
      const { key, url } = resolveShaderFileEntry(entry, base);
      if (claimed.has(key)) continue;
      claimed.add(key);
      toFetch.push({ key, url, optional: false });
    }
  }

  const hasExplicit = claimed.size > 0 || Array.isArray(shaderFiles);
  if (!hasExplicit && base.length > 0) {
    if (Array.isArray(manifestShaders)) {
      for (const entry of manifestShaders) {
        const { key, url } = resolveShaderFileEntry(entry, base);
        if (claimed.has(key)) continue;
        claimed.add(key);
        toFetch.push({ key, url, optional: false });
      }
    } else if (manifestShaders && typeof manifestShaders === 'object') {
      for (const [rawKey, val] of Object.entries(manifestShaders)) {
        if (!val) continue;
        const key = normalizeShaderKey(rawKey);
        if (!key) throw new Error(`Unknown manifest shader hook key "${rawKey}".`);
        if (claimed.has(key)) continue;
        claimed.add(key);
        toFetch.push({ key, url: joinShaderPath(base, String(val)), optional: false });
      }
    } else {
      for (const hook of SHADER_HOOKS) {
        if (claimed.has(hook.key)) continue;
        toFetch.push({ key: hook.key, url: `${base}/${hook.file}`, optional: true });
      }
    }
  }

  return { inline, toFetch };
}

async function resolveShaders(plan, tracker) {
  const out = { ...plan.inline };
  const list = plan.toFetch;
  if (list.length === 0) {
    tracker.beginStage('shaders', 0, 'shaders');
    return out;
  }
  tracker.beginStage('shaders', list.length, list[0].url);
  const decoder = new TextDecoder();
  await Promise.all(list.map(async (item, index) => {
    const resp = await fetch(item.url);
    if (!resp.ok) {
      if (item.optional && resp.status === 404) {
        tracker.updateItem('shaders', index, 0, 0, true, item.url);
        return;
      }
      throw new Error(`Loading ${item.url} failed (${resp.status}).`);
    }
    const buf = await readResponseBytes(resp, tracker.active ? (loaded, total) => {
      tracker.updateItem('shaders', index, loaded, total, false, item.url);
    } : null);
    out[item.key] = decoder.decode(buf);
    tracker.updateItem('shaders', index, buf.byteLength, buf.byteLength, true, item.url);
  }));
  return out;
}

function collectManifestRigs(assets, rawRigs) {
  const rigs = [];
  const seenPaths = new Set();
  const seenIds = new Set();
  const addRig = (id, path) => {
    if (typeof path !== 'string' || path.length === 0) return;
    if (!Number.isInteger(id) || id < 0) return;
    if (seenPaths.has(path)) return;
    if (seenIds.has(id)) {
      throw new Error(`Duplicate rig id ${id} in manifest.json.`);
    }
    seenIds.add(id);
    seenPaths.add(path);
    rigs.push({ id, path });
  };
  if (Array.isArray(rawRigs)) {
    for (const entry of rawRigs) {
      if (entry && typeof entry === 'object') {
        addRig(Number(entry.id), entry.path);
      }
    }
  }
  if (Array.isArray(assets)) {
    for (const entry of assets) {
      if (entry && typeof entry === 'object' && typeof entry.rig === 'string' && entry.rig.length > 0) {
        addRig(Number(entry.id), entry.rig);
      }
    }
  }
  return rigs;
}

const MAX_ASSET_LODS = 4;

function parseManifestLods(entry) {
  if (!entry || !Array.isArray(entry.lods)) return [];
  const lods = [];
  for (const item of entry.lods) {
    if (!item || typeof item !== 'object') continue;
    const rawDist = item.minDist !== undefined ? item.minDist : item.min_dist;
    const path = item.path;
    if (typeof rawDist !== 'number' || !Number.isFinite(rawDist) || rawDist <= 0 || rawDist >= 1e30) continue;
    if (typeof path !== 'string' || path.length === 0) continue;
    lods.push({ path, minDist: rawDist });
  }
  lods.sort((a, b) => a.minDist - b.minDist);
  if (lods.length > MAX_ASSET_LODS) lods.length = MAX_ASSET_LODS;
  return lods;
}

function disposeGlAsset(gl, asset) {
  const res = asset && asset.glResources;
  if (!res) return;
  for (let i = 0; i < res.vaos.length; i++) gl.deleteVertexArray(res.vaos[i]);
  for (let i = 0; i < res.buffers.length; i++) gl.deleteBuffer(res.buffers[i]);
  for (let i = 0; i < res.textures.length; i++) gl.deleteTexture(res.textures[i]);
}

function parseManifestData(raw) {
  if (Array.isArray(raw)) {
    return { assets: raw, rigs: collectManifestRigs(raw, null), shaders: null };
  }
  if (raw && typeof raw === 'object') {
    const assets = Array.isArray(raw.assets) ? raw.assets : [];
    const rigs = collectManifestRigs(assets, raw.rigs);
    let shaders = null;
    if (Array.isArray(raw.shaders)) {
      shaders = raw.shaders;
    } else if (raw.shaders && typeof raw.shaders === 'object') {
      shaders = raw.shaders;
    }
    return { assets, rigs, shaders };
  }
  throw new Error('Invalid manifest.json format.');
}

async function fetchManifest(manifestUrl) {
  const resp = await fetch(manifestUrl);
  if (!resp.ok) throw new Error(`Loading ${manifestUrl} failed (${resp.status}).`);
  return parseManifestData(await resp.json());
}

export async function bootGame(config) {
  const {
    wasmUrl,
    ffiPrefix = 'game',
    manifestUrl = null,
    fontUrl = null,
    textures = null,
    audioCues = [],
    audioOptions = {},
    shaders = {},
    shadersDir = null,
    shaderUrls = null,
    shaderFiles = null,
    mode2d = false,
    pointerLock = false,
    wantsPointerLock = null,
    net = null,
    onInit = null,
    onRig = null,
    onProgress = null,
    assetOptions = null,
    onFrame = null,
    persistence = null,
    debugHooks = null,
    canvasId = 'view',
    problemId = 'problem',
    globalName = '__gota',
  } = config || {};

  if (!wasmUrl) throw new Error('bootGame requires wasmUrl.');

  const canvas = document.getElementById(canvasId);
  const problemEl = document.getElementById(problemId);
  if (!canvas) throw new Error(`Canvas element #${canvasId} not found.`);

  const qaRequests = [];
  const qaProgress = [];
  const qaConsoleErrors = [];
  const qaPageErrors = [];
  let qaCleanedUp = false;
  installQaFetch();
  installQaConsole();
  const qaFetchRecorder = (url, status, ok) => {
    qaRequests.push({ url, status, ok });
  };
  const qaConsoleRecorder = message => {
    qaConsoleErrors.push(String(message));
  };
  const onWindowError = event => {
    const msg = event?.message
      || (event?.error && event.error.message)
      || 'window error';
    qaPageErrors.push(String(msg));
  };
  const onUnhandledRejection = event => {
    const reason = event?.reason;
    const msg = reason instanceof Error ? reason.message : String(reason);
    qaPageErrors.push(msg);
  };
  QA_FETCH_RECORDERS.add(qaFetchRecorder);
  QA_CONSOLE_RECORDERS.add(qaConsoleRecorder);
  if (typeof window !== 'undefined') {
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);
  }

  function cleanupQa() {
    if (qaCleanedUp) return;
    qaCleanedUp = true;
    QA_FETCH_RECORDERS.delete(qaFetchRecorder);
    QA_CONSOLE_RECORDERS.delete(qaConsoleRecorder);
    if (typeof window !== 'undefined') {
      window.removeEventListener('error', onWindowError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    }
  }

  function fail(err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (problemEl) {
      problemEl.textContent = msg;
      problemEl.hidden = false;
    }
    console.error(err);
  }

  function clearProblem() {
    if (problemEl) {
      problemEl.textContent = '';
      problemEl.hidden = true;
    }
  }

  try {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true, colorSpace: 'srgb', powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 context unavailable.');

    const textureEntries = normalizeTextures(textures);
    const activeAudioCues = Array.isArray(audioCues) ? audioCues.filter(Boolean) : [];
    const preloadAudio = audioOptions?.autoPreload !== false && activeAudioCues.length > 0;
    const mayFetchShaders = Boolean(
      (typeof shadersDir === 'string' && shadersDir.length > 0)
      || (shaderUrls && Object.keys(shaderUrls).length > 0)
      || (Array.isArray(shaderFiles) && shaderFiles.length > 0)
      || (shaders && Object.values(shaders).some(isShaderUrl)),
    );
    const activeStages = ['wasm'];
    if (mayFetchShaders) activeStages.push('shaders');
    if (fontUrl) activeStages.push('font');
    if (manifestUrl || textureEntries.length > 0) activeStages.push('assets');
    if (preloadAudio) activeStages.push('audio');
    const tracker = createProgressTracker(onProgress, activeStages, sample => {
      qaProgress.push(sample);
    });

    tracker.beginStage('wasm', 1, wasmUrl);
    const resp = await fetch(wasmUrl);
    if (!resp.ok) throw new Error(`Loading ${wasmUrl} failed (${resp.status}).`);
    const wasmBytes = await readResponseBytes(resp, tracker.active ? (loaded, total) => {
      tracker.updateItem('wasm', 0, loaded, total, false, wasmUrl);
    } : null);
    const { instance } = await WebAssembly.instantiate(wasmBytes, {});
    tracker.updateItem('wasm', 0, wasmBytes.byteLength, wasmBytes.byteLength, true, wasmUrl);
    const blood = instance.exports;
    blood.__wasm_call_ctors?.();

    const fn = name => {
      const full = `${ffiPrefix}_${name}`;
      if (typeof blood[full] !== 'function') {
        throw new Error(`WASM module misses required export ${full}.`);
      }
      return blood[full];
    };

    const optFn = name => {
      const full = `${ffiPrefix}_${name}`;
      return typeof blood[full] === 'function' ? blood[full] : null;
    };

    const fnStateBytes = fn('state_bytes');
    const fnCmdCap = fn('cmd_capacity');
    const fnDataCap = fn('data_capacity');
    const fnIdxCap = fn('idx_capacity');
    const fnInit = fn('init');
    const fnStep = fn('step');
    const fnResetGpu = optFn('reset_gpu_uploads');
    const fnInputKey = optFn('input_key');
    const fnInputChar = optFn('input_char');
    const fnInputPointer = optFn('input_pointer');
    const fnInputScancode = optFn('input_scancode');
    const fnInputLook = optFn('input_look');
    const fnInputPointerLock = optFn('input_pointer_lock');
    const fnInputGamepad = optFn('input_gamepad');
    const fnWantsPointerLock = optFn('wants_pointer_lock');
    const fnNetInCap = optFn('net_in_capacity');
    const fnNetOutCap = optFn('net_out_capacity');
    const fnNetApply = optFn('net_apply');
    const fnNetDrain = optFn('net_drain');

    function shouldLockPointer() {
      if (typeof wantsPointerLock === 'function') {
        return Boolean(wantsPointerLock(blood, statePtr));
      }
      if (!pointerLock) return false;
      if (typeof blood.gota_wants_pointer_lock === 'function') {
        return Boolean(blood.gota_wants_pointer_lock(statePtr));
      }
      if (fnWantsPointerLock) {
        return Boolean(fnWantsPointerLock(statePtr));
      }
      return true;
    }

    const stateBytes = fnStateBytes() >>> 0;
    const cmdCap = fnCmdCap() >>> 0;
    const dataCap = fnDataCap() >>> 0;
    const idxCap = fnIdxCap() >>> 0;

    const statePtr = blood.blood_alloc(stateBytes, 16) >>> 0;
    const cmdPtr = blood.blood_alloc(cmdCap * 4, 16) >>> 0;
    const dataPtr = blood.blood_alloc(dataCap * 4, 16) >>> 0;
    const idxPtr = blood.blood_alloc(idxCap * 4, 16) >>> 0;
    if (!statePtr || !cmdPtr || !dataPtr || !idxPtr) {
      throw new Error('Allocating WASM buffers failed.');
    }

    const hasNetExports = Boolean(fnNetApply && fnNetDrain);
    const netEnabled = net !== false && (Boolean(net) || hasNetExports);
    const netShell = netEnabled && hasNetExports ? createNetShell(typeof net === 'object' ? net : {}) : null;
    const netInCap = netShell ? (fnNetInCap ? fnNetInCap() >>> 0 : 24576) : 0;
    const netOutCap = netShell ? (fnNetOutCap ? fnNetOutCap() >>> 0 : 24576) : 0;
    const netInPtr = netShell ? (blood.blood_alloc(netInCap, 16) >>> 0) : 0;
    const netOutPtr = netShell ? (blood.blood_alloc(netOutCap, 16) >>> 0) : 0;
    if (netShell && (!netInPtr || !netOutPtr)) {
      throw new Error('Allocating WASM network buffers failed.');
    }

    fnInit(statePtr);

    if (persistence && typeof persistence.load === 'function') {
      try {
        persistence.load(blood, statePtr);
      } catch {}
    }

    onInit?.({ blood, statePtr, canvas });

    const manifestData = manifestUrl ? await fetchManifest(manifestUrl) : null;
    const shaderPlan = planShaders(shaders, shadersDir, shaderUrls, shaderFiles, manifestData?.shaders ?? null);
    const resolvedShaders = await resolveShaders(shaderPlan, tracker);

    if (preloadAudio) {
      tracker.beginStage('audio', activeAudioCues.length, activeAudioCues[0]);
    }
    const audioOpts = preloadAudio
      ? {
        ...audioOptions,
        autoPreload: false,
        ...(tracker.active ? {
          onProgress: ({ index, path, bytesLoaded, bytesTotal, done }) => {
            tracker.updateItem('audio', index, bytesLoaded, bytesTotal, done, path);
          },
        } : {}),
      }
      : audioOptions;
    const audio = createAudioShell(audioCues, audioOpts);
    let gpu = createGpuShell(gl, canvas, audio, resolvedShaders, { mode2d });
    let contextLost = false;
    let rigsLoadedCount = 0;

    async function loadAllAssets(targetGpu, cachedManifest, trackProgress, loadRigs) {
      const tasks = [];
      if (fontUrl) {
        if (trackProgress) tracker.beginStage('font', 1, fontUrl);
        tasks.push((async () => {
          const fontResp = await fetch(fontUrl);
          if (!fontResp.ok) throw new Error(`Loading ${fontUrl} failed (${fontResp.status}).`);
          const fontBuf = await readResponseBytes(fontResp, trackProgress && tracker.active ? (loaded, total) => {
            tracker.updateItem('font', 0, loaded, total, false, fontUrl);
          } : null);
          const fontBlob = new Blob([fontBuf], { type: fontResp.headers?.get('content-type') || 'image/png' });
          const fontBitmap = await createImageBitmap(fontBlob, {
            imageOrientation: 'none',
            colorSpaceConversion: 'none',
          });
          targetGpu.setTextureImage(0, fontBitmap, 3);
          fontBitmap.close();
          if (trackProgress) {
            tracker.updateItem('font', 0, fontBuf.byteLength, fontBuf.byteLength, true, fontUrl);
          }
        })());
      }

      const activeManifest = manifestUrl ? (cachedManifest || await fetchManifest(manifestUrl)) : null;
      const manifestAssets = activeManifest ? activeManifest.assets : [];
      const manifestRigs = loadRigs && activeManifest && Array.isArray(activeManifest.rigs) ? activeManifest.rigs : [];
      const manifestAssetLods = manifestAssets.map(entry => parseManifestLods(entry));
      const assetItemOffsets = new Array(manifestAssets.length);
      let manifestAssetItems = 0;
      for (let i = 0; i < manifestAssets.length; i++) {
        assetItemOffsets[i] = manifestAssetItems;
        manifestAssetItems += 1 + manifestAssetLods[i].length;
      }
      const totalAssetItems = textureEntries.length + manifestAssetItems + manifestRigs.length;
      if (trackProgress && (manifestUrl || textureEntries.length > 0)) {
        const firstLabel = textureEntries[0]?.url || manifestAssets[0]?.path || manifestRigs[0]?.path || manifestUrl || 'assets';
        tracker.beginStage('assets', totalAssetItems, firstLabel);
      }

      if (textureEntries.length > 0) {
        tasks.push((async () => {
          const failures = [];
          await Promise.all(textureEntries.map(async (entry, texIdx) => {
            try {
              const id = Number(entry?.id);
              const url = entry?.url;
              if (!Number.isInteger(id) || id < 1 || id >= 32) {
                throw new Error(`Invalid texture id ${entry?.id} (expected integer 1..31).`);
              }
              if (typeof url !== 'string' || url.length === 0) {
                throw new Error(`Texture ${id} requires a non-empty url.`);
              }
              const texResp = await fetch(url);
              if (!texResp.ok) throw new Error(`HTTP ${texResp.status}`);
              const texBuf = await readResponseBytes(texResp, trackProgress && tracker.active ? (loaded, total) => {
                tracker.updateItem('assets', texIdx, loaded, total, false, url);
              } : null);
              const premul = entry.premultiplyAlpha !== false && !entry.normal;
              const texBlob = new Blob([texBuf], { type: texResp.headers?.get('content-type') || 'image/png' });
              const bitmap = await createImageBitmap(texBlob, {
                imageOrientation: 'none',
                colorSpaceConversion: 'none',
                premultiplyAlpha: premul ? 'premultiply' : 'none',
              });
              targetGpu.setTextureImage(id, bitmap, 2, {
                filter: entry.filter,
                wrap: entry.wrap,
                srgb: entry.srgb,
                normal: entry.normal,
                premultiplyAlpha: premul,
                alreadyPremultiplied: premul,
                fixAlphaEdges: entry.fixAlphaEdges,
              });
              bitmap.close();
              if (trackProgress) {
                tracker.updateItem('assets', texIdx, texBuf.byteLength, texBuf.byteLength, true, url);
              }
            } catch (err) {
              failures.push(`${entry?.url ?? entry?.id}: ${err instanceof Error ? err.message : String(err)}`);
            }
          }));
          if (failures.length > 0) {
            throw new Error(`Failed to load ${failures.length} texture(s): ${failures[0]}`);
          }
        })());
      }

      if (manifestAssets.length > 0) {
        const assetBaseIdx = textureEntries.length;
        tasks.push((async () => {
          const failures = [];
          await Promise.all(manifestAssets.map(async (entry, idx) => {
            const baseItemIndex = assetBaseIdx + assetItemOffsets[idx];
            const lods = manifestAssetLods[idx];
            const activeTrack = trackProgress && tracker.active;
            try {
              const rawOpts = typeof assetOptions === 'function'
                ? assetOptions(entry)
                : { doubleSided: entry.doubleSided ?? false };
              const sharedOpts = typeof rawOpts === 'object' && rawOpts !== null
                ? { ...rawOpts }
                : { doubleSided: rawOpts };
              const loadOne = async (path, itemIndex) => {
                const resp = await fetch(path);
                if (!resp.ok) throw new Error(`${path}: HTTP ${resp.status}`);
                const buf = await readResponseBytes(resp, activeTrack ? (loaded, total) => {
                  tracker.updateItem('assets', itemIndex, loaded, total, false, path);
                } : null);
                const opts = { ...sharedOpts, buffer: buf };
                const asset = await loadGlb(
                  gl,
                  path,
                  targetGpu.fallbacks,
                  targetGpu.instanceVbo,
                  opts,
                );
                if (trackProgress) {
                  tracker.updateItem('assets', itemIndex, buf.byteLength, buf.byteLength, true, path);
                }
                return asset;
              };
              const paths = [entry.path, ...lods.map(lod => lod.path)];
              const lodTasks = lods.map((lod, lodIdx) => loadOne(lod.path, baseItemIndex + 1 + lodIdx));
              const settled = await Promise.allSettled([
                loadOne(entry.path, baseItemIndex),
                ...lodTasks,
              ]);
              let firstErr = null;
              for (let s = 0; s < settled.length; s++) {
                if (settled[s].status === 'rejected') {
                  const reason = settled[s].reason;
                  const msg = reason instanceof Error ? reason.message : String(reason);
                  firstErr = msg.startsWith(`${paths[s]}:`) ? msg : `${paths[s]}: ${msg}`;
                  break;
                }
              }
              if (firstErr !== null) {
                for (let s = 0; s < settled.length; s++) {
                  if (settled[s].status === 'fulfilled') disposeGlAsset(gl, settled[s].value);
                }
                failures.push(firstErr);
                return;
              }
              const loadedLods = [];
              for (let k = 0; k < lods.length; k++) {
                const lodAsset = settled[k + 1].value;
                if (lodAsset) loadedLods.push({ minDist: lods[k].minDist, asset: lodAsset });
              }
              targetGpu.setAsset(entry.id, settled[0].value);
              targetGpu.setAssetLods(entry.id, loadedLods);
            } catch (err) {
              failures.push(`${entry.path}: ${err instanceof Error ? err.message : String(err)}`);
            }
          }));
          if (failures.length > 0) {
            throw new Error(`Failed to load ${failures.length} asset(s): ${failures[0]}`);
          }
        })());
      }

      if (manifestRigs.length > 0) {
        const rigBaseIdx = textureEntries.length + manifestAssetItems;
        tasks.push((async () => {
          const failures = [];
          const loadedRigs = new Array(manifestRigs.length);
          await Promise.all(manifestRigs.map(async (entry, idx) => {
            const itemIndex = rigBaseIdx + idx;
            try {
              const rigResp = await fetch(entry.path);
              if (!rigResp.ok) throw new Error(`HTTP ${rigResp.status}`);
              const buf = await readResponseBytes(rigResp, trackProgress && tracker.active ? (loaded, total) => {
                tracker.updateItem('assets', itemIndex, loaded, total, false, entry.path);
              } : null);
              const bytes = await loadGrig(entry.path, { buffer: buf });
              loadedRigs[idx] = { id: entry.id, path: entry.path, bytes };
              if (trackProgress) {
                tracker.updateItem('assets', itemIndex, buf.byteLength, buf.byteLength, true, entry.path);
              }
            } catch (err) {
              failures.push(`${entry.path}: ${err instanceof Error ? err.message : String(err)}`);
            }
          }));
          if (failures.length > 0) {
            throw new Error(`Failed to load ${failures.length} rig(s): ${failures[0]}`);
          }
          rigsLoadedCount = loadedRigs.length;
          if (typeof onRig === 'function') {
            for (let i = 0; i < loadedRigs.length; i++) {
              onRig(loadedRigs[i]);
            }
          }
        })());
      }

      if (trackProgress && preloadAudio) {
        tasks.push(audio.preload().then(() => {
          if (!tracker.active) {
            for (let i = 0; i < activeAudioCues.length; i++) {
              tracker.updateItem('audio', i, 0, 0, true, activeAudioCues[i]);
            }
          }
        }));
      }

      await Promise.all(tasks);
    }

    await loadAllAssets(gpu, manifestData, true, true);

    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      contextLost = true;
      fail('WebGL2 graphics context lost. Attempting recovery...');
    });

    canvas.addEventListener('webglcontextrestored', async () => {
      try {
        gpu = createGpuShell(gl, canvas, audio, resolvedShaders, { mode2d });
        await loadAllAssets(gpu, null, false, false);
        fnResetGpu?.(statePtr);
        if (window[globalName]) {
          window[globalName].assetsLoaded = gpu.getAssetCount();
          window[globalName].texturesLoaded = gpu.getTextureCount();
          window[globalName].rigsLoaded = rigsLoadedCount;
        }
        contextLost = false;
        clearProblem();
      } catch (err) {
        fail(err);
      }
    });

    let memBuf = null;
    let memLen = 0;
    let cmdView = null;
    let dataView = null;
    let idxView = null;
    let netInView = null;
    let netOutView = null;

    function syncViews() {
      const buf = blood.memory.buffer;
      if (buf !== memBuf || buf.byteLength !== memLen) {
        memBuf = buf;
        memLen = buf.byteLength;
        cmdView = new Uint32Array(buf, cmdPtr, cmdCap);
        dataView = new Float32Array(buf, dataPtr, dataCap);
        idxView = new Uint32Array(buf, idxPtr, idxCap);
        if (netShell) {
          netInView = new Uint8Array(buf, netInPtr, netInCap);
          netOutView = new Uint8Array(buf, netOutPtr, netOutCap);
        }
      }
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }

    function pointerCoords(e) {
      const rect = canvas.getBoundingClientRect();
      const rw = rect.width || 1;
      const rh = rect.height || 1;
      return [
        (e.clientX - rect.left) * (canvas.width / rw),
        (e.clientY - rect.top) * (canvas.height / rh),
      ];
    }

    const pointerLockMode = pointerLock || typeof wantsPointerLock === 'function';
    const heldPointers = new Map();
    let lockRequestPending = false;
    let swallowPointerUpKey = null;
    let previousWantsPointerLock = shouldLockPointer();

    function pointerLockHeld() {
      return document.pointerLockElement === canvas;
    }

    function pointerKey(e) {
      return `${e.pointerId}:${e.button || 0}`;
    }

    function requestPointerLock() {
      if (lockRequestPending || pointerLockHeld()) return;
      const request = canvas.requestPointerLock;
      if (typeof request !== 'function') return;
      lockRequestPending = true;
      let result;
      try {
        result = request.call(canvas);
      } catch {
        lockRequestPending = false;
        previousWantsPointerLock = false;
        return;
      }
      if (result && typeof result.then === 'function') {
        result.then(() => {
          lockRequestPending = false;
        }, () => {
          lockRequestPending = false;
          previousWantsPointerLock = false;
        });
      } else {
        lockRequestPending = false;
      }
    }

    function releaseHeldPointers() {
      if (heldPointers.size === 0) return;
      const held = Array.from(heldPointers.values());
      heldPointers.clear();
      for (const item of held) {
        fnInputPointer?.(statePtr, 3, item.x, item.y, item.button, 0);
      }
    }

    function syncPointerLockWants() {
      const wants = shouldLockPointer();
      if (!wants) {
        previousWantsPointerLock = false;
        return;
      }
      if (previousWantsPointerLock) return;
      if (pointerLockHeld() || lockRequestPending) {
        previousWantsPointerLock = true;
        return;
      }
      const activation = typeof navigator !== 'undefined' && navigator.userActivation
        ? navigator.userActivation.isActive
        : true;
      if (!activation) return;
      previousWantsPointerLock = true;
      requestPointerLock();
    }

    const heldCharByCode = new Map();

    window.addEventListener('keydown', e => {
      audio.unlock();
      if (e.altKey || e.metaKey) return;
      if (e.code === 'Escape' && pointerLockHeld()) releaseHeldPointers();
      const scanBit = SCANCODE_BITS[e.code] || 0;
      if (e.ctrlKey) {
        if (e.shiftKey && DEVTOOLS_CTRL_SHIFT_CODES.has(e.code)) return;
        const locked = pointerLockHeld();
        const isCtrlKey = e.code === 'ControlLeft' || e.code === 'ControlRight';
        if (!isCtrlKey && !locked && BROWSER_CTRL_CODES.has(e.code)) return;
        if (scanBit && !e.repeat) {
          if (!isCtrlKey && (locked || PREVENT_KEYS.has(e.key) || e.code === 'Space')) {
            e.preventDefault();
          }
          fnInputScancode?.(statePtr, scanBit, 1);
        }
        syncPointerLockWants();
        return;
      }
      if (scanBit) {
        if (PREVENT_KEYS.has(e.key) || e.code === 'Space') e.preventDefault();
        if (!e.repeat) fnInputScancode?.(statePtr, scanBit, 1);
      }
      const code = mapEventAscii(e);
      if (code) {
        if (PREVENT_KEYS.has(e.key)) e.preventDefault();
        fnInputKey?.(statePtr, code, keyMods(e), 1, e.repeat ? 1 : 0);
        if (!e.repeat && code >= 32 && code <= 126) {
          const prev = heldCharByCode.get(e.code);
          if (prev !== undefined && prev !== code) {
            fnInputChar?.(statePtr, prev, 0);
          }
          heldCharByCode.set(e.code, code);
          fnInputChar?.(statePtr, code, 1);
        }
      }
      syncPointerLockWants();
    });

    window.addEventListener('keyup', e => {
      const scanBit = SCANCODE_BITS[e.code] || 0;
      if (scanBit) {
        fnInputScancode?.(statePtr, scanBit, 0);
      }
      const heldChar = heldCharByCode.get(e.code);
      if (heldChar !== undefined) {
        heldCharByCode.delete(e.code);
        fnInputChar?.(statePtr, heldChar, 0);
      }
      const code = mapEventAscii(e);
      if (code) {
        fnInputKey?.(statePtr, code, keyMods(e), 0, 0);
        if (code >= 32 && code <= 126 && code !== heldChar) {
          fnInputChar?.(statePtr, code, 0);
        }
      }
      syncPointerLockWants();
    });

    window.addEventListener('blur', () => {
      fnInputScancode?.(statePtr, 0xffffffff, 0);
      for (const code of heldCharByCode.values()) {
        fnInputKey?.(statePtr, code, 0, 0, 0);
        fnInputChar?.(statePtr, code, 0);
      }
      heldCharByCode.clear();
      releaseHeldPointers();
      lockRequestPending = false;
      previousWantsPointerLock = false;
    });

    document.addEventListener('pointerlockchange', () => {
      const locked = pointerLockHeld();
      if (locked) {
        lockRequestPending = false;
      } else {
        lockRequestPending = false;
        swallowPointerUpKey = null;
        releaseHeldPointers();
      }
      fnInputPointerLock?.(statePtr, locked ? 1 : 0);
    });

    document.addEventListener('pointerlockerror', () => {
      lockRequestPending = false;
      previousWantsPointerLock = false;
    });

    canvas.addEventListener('pointermove', e => {
      if (pointerLockHeld()) {
        fnInputLook?.(statePtr, e.movementX || 0, e.movementY || 0);
        return;
      }
      const [x, y] = pointerCoords(e);
      fnInputPointer?.(statePtr, 1, x, y, e.button || 0, 0);
    });

    canvas.addEventListener('pointerdown', e => {
      audio.unlock();
      const wants = shouldLockPointer();
      if (wants && !pointerLockHeld()) {
        swallowPointerUpKey = pointerKey(e);
        previousWantsPointerLock = true;
        requestPointerLock();
        return;
      }
      if (!pointerLockMode) {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {}
      }
      const [x, y] = pointerCoords(e);
      const key = pointerKey(e);
      heldPointers.set(key, { x, y, button: e.button || 0 });
      fnInputPointer?.(statePtr, 2, x, y, e.button || 0, 0);
      syncPointerLockWants();
    });

    canvas.addEventListener('pointerup', e => {
      const [x, y] = pointerCoords(e);
      const key = pointerKey(e);
      const swallowed = swallowPointerUpKey === key;
      if (swallowed) swallowPointerUpKey = null;
      heldPointers.delete(key);
      if (!swallowed) fnInputPointer?.(statePtr, 3, x, y, e.button || 0, 0);
      syncPointerLockWants();
    });

    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const [x, y] = pointerCoords(e);
      fnInputPointer?.(statePtr, 4, x, y, 0, e.deltaY || 0);
    }, { passive: false });

    canvas.addEventListener('contextmenu', e => e.preventDefault());

    let hadGamepad = false;
    function pollGamepad() {
      if (!fnInputGamepad || typeof navigator.getGamepads !== 'function') return;
      const pads = navigator.getGamepads();
      let gp = null;
      if (pads) {
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected) {
            gp = pads[i];
            break;
          }
        }
      }
      if (!gp) {
        if (hadGamepad) {
          hadGamepad = false;
          fnInputGamepad(statePtr, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        return;
      }
      hadGamepad = true;
      const ax = gp.axes || [];
      const bt = gp.buttons || [];
      const lx = ax[0] || 0;
      const ly = ax[1] || 0;
      const rx = ax[2] || 0;
      const ry = ax[3] || 0;
      const lt = bt[6]?.value || 0;
      const rt = bt[7]?.value || 0;
      const mask =
        (bt[0]?.pressed ? 1 : 0) |
        ((bt[2]?.pressed || bt[5]?.pressed) ? 2 : 0) |
        (bt[3]?.pressed ? 4 : 0) |
        (bt[9]?.pressed ? 8 : 0);
      fnInputGamepad(statePtr, lx, ly, rx, ry, lt, rt, mask >>> 0, 1);
    }

    const qa = {
      get requests() {
        return Object.freeze(qaRequests.map(item => Object.freeze({ ...item })));
      },
      get progress() {
        return Object.freeze(qaProgress.map(item => Object.freeze({ ...item })));
      },
      get audio() {
        const snapshot = audio.stats();
        return Object.freeze({
          ...snapshot,
          failedCues: Object.freeze(Array.from(snapshot.failedCues || [])),
        });
      },
      get consoleErrors() {
        return Object.freeze(qaConsoleErrors.slice());
      },
      get pageErrors() {
        return Object.freeze(qaPageErrors.slice());
      },
    };
    Object.freeze(qa);

    const api = {
      ready: true,
      assetsLoaded: gpu.getAssetCount(),
      texturesLoaded: gpu.getTextureCount(),
      rigsLoaded: rigsLoadedCount,
      qa,
      audioStats: () => audio.stats(),
      key(code, mods = 0, down = 1, repeat = 0) {
        fnInputKey?.(statePtr, code >>> 0, mods >>> 0, down ? 1 : 0, repeat ? 1 : 0);
      },
      scancode(mask, down = 1) {
        fnInputScancode?.(statePtr, mask >>> 0, down ? 1 : 0);
      },
      char(code, down = 1) {
        fnInputChar?.(statePtr, code >>> 0, down ? 1 : 0);
      },
      look(dx, dy) {
        fnInputLook?.(statePtr, dx, dy);
      },
      gamepad(lx, ly, rx, ry, lt, rt, buttons, connected = 1) {
        fnInputGamepad?.(statePtr, lx, ly, rx, ry, lt, rt, buttons >>> 0, connected ? 1 : 0);
      },
      pointer(kind, x, y, button = 0, wheel = 0) {
        fnInputPointer?.(statePtr, kind >>> 0, x, y, button >>> 0, wheel);
      },
      readPixels() {
        const w = canvas.width;
        const h = canvas.height;
        const raw = new Uint8Array(w * h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
        return { width: w, height: h, data: raw };
      },
      readPixelsPng() {
        const w = canvas.width;
        const h = canvas.height;
        const raw = new Uint8Array(w * h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw);
        const flipped = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) {
          const src = (h - 1 - y) * w * 4;
          const dst = y * w * 4;
          flipped.set(raw.subarray(src, src + w * 4), dst);
        }
        const out = document.createElement('canvas');
        out.width = w;
        out.height = h;
        const ctx = out.getContext('2d');
        ctx.putImageData(new ImageData(flipped, w, h), 0, 0);
        return out.toDataURL('image/png');
      },
      requestPointerLock() {
        requestPointerLock();
      },
      dispose() {
        disposed = true;
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        cleanupQa();
        netShell?.close();
      },
      net: netShell ? {
        mode: netShell.mode,
        state: () => netShell.state(),
        roomCode: () => netShell.roomCode(),
        inviteUrl: () => netShell.inviteUrl(),
        peers: () => netShell.peers(),
        close: () => netShell.close(),
      } : null,
    };
    if (typeof debugHooks === 'function') {
      Object.assign(api, debugHooks({ blood, statePtr, gpu, audio, canvas }) || {});
    }
    window[globalName] = api;
    tracker.finishReady();

    const fixedDt = 1 / 60;
    const searchParams = new URLSearchParams(window.location.search);
    const framesParam = searchParams.get('frames');
    const timeParam = searchParams.get('time');
    let deterministic = false;
    let deterministicFrames = 0;
    if (framesParam !== null && framesParam.trim() !== '') {
      const value = Number(framesParam);
      if (Number.isFinite(value) && value >= 0) {
        deterministic = true;
        deterministicFrames = Math.floor(value);
      }
    } else if (timeParam !== null && timeParam.trim() !== '') {
      const value = Number(timeParam);
      if (Number.isFinite(value) && value > 0) {
        deterministic = true;
        deterministicFrames = Math.max(1, Math.ceil(value * 60));
      }
    }

    let lastTime = performance.now();
    let rafId = null;
    let disposed = false;

    function stepFrame(dt) {
      if (!contextLost) {
        resize();
        pollGamepad();
        if (netShell) {
          syncViews();
          const inLen = netShell.writeInboxWire(netInView);
          fnNetApply(statePtr, netInPtr, inLen);
        }
        const written = Math.min(
          cmdCap,
          fnStep(
            statePtr,
            dt,
            canvas.width,
            canvas.height,
            cmdPtr,
            cmdCap,
            dataPtr,
            dataCap,
            idxPtr,
            idxCap,
          ) >>> 0,
        );
        if (netShell) {
          const outLen = Math.min(netOutCap, fnNetDrain(statePtr, netOutPtr, netOutCap) >>> 0);
          syncViews();
          if (outLen > 0) netShell.consumeOutboxWire(netOutView, outLen);
        }
        if (pointerLockHeld() && !shouldLockPointer()) {
          try {
            document.exitPointerLock?.();
          } catch {}
        }
        syncPointerLockWants();
        if (persistence && typeof persistence.isDirty === 'function' && persistence.isDirty(blood, statePtr)) {
          try {
            persistence.save?.(blood, statePtr);
          } catch {}
        }
        syncViews();
        gpu.execute(cmdView, written, dataView, idxView);
        onFrame?.({ dt, blood, statePtr, gpu, audio, canvas });
      }
    }

    function frame(now) {
      if (disposed) return;
      const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      stepFrame(dt);
      if (!disposed) rafId = requestAnimationFrame(frame);
    }

    if (deterministic) {
      for (let i = 0; i < deterministicFrames; i++) {
        stepFrame(fixedDt);
      }
    } else {
      rafId = requestAnimationFrame(frame);
    }
    return api;
  } catch (err) {
    fail(err);
    cleanupQa();
    throw err;
  }
}
