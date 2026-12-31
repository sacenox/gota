#!/bin/sh
set -eu

CALLER_PWD="$(pwd)"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NODE_BIN="$(command -v node 2>/dev/null || true)"

if [ -z "$NODE_BIN" ]; then
  printf 'bench.sh: node not found in PATH. Install Node.js 22+ to run benchmarks.\n' >&2
  exit 1
fi

TMP_SCRIPT="$(mktemp "${TMPDIR:-/tmp}/gota-bench-runner.XXXXXX.mjs")"
cleanup_script() {
  rm -f "$TMP_SCRIPT"
}
trap cleanup_script EXIT INT TERM

cat <<'EOF' > "$TMP_SCRIPT"
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const REPO_ROOT = process.argv[2];
const CALLER_PWD = process.argv[3];
const RAW_ARGS = process.argv.slice(4);
const GLOBAL_NAME = process.env.GLOBAL_NAME || '__gota';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

function printHelp() {
  process.stdout.write(`Usage: scripts/bench.sh [options]

Portable WebGL2 GPU/CPU pass-timing benchmark harness for Gota apps.

Options:
  --dir <web-dir>         Directory to serve locally (default: examples/sandbox/web)
  --url <url>             Benchmark an already-running URL (skips local server)
  --port <port>           Local server port (default: 0, auto-assigns a free port)
  --query <qs>            Optional query string appended to target URL (e.g. ?shot=0)
  --res <WxH[,WxH...]>    Comma-separated resolutions (default: 1920x1080,1280x720)
  --browser <mode>        Browser selection: chromium | firefox | both
                          (default: both when available, otherwise whichever exists)
  --chromium-bin <path>   Explicit Chromium/Chrome binary (default: auto-detect PATH)
  --firefox-bin <path>    Explicit Firefox binary (default: auto-detect PATH)
  --gpu <mode>            GPU selection: auto | default | intel | nvidia | amd | swiftshader
                          (default: auto; uses host GPU without machine-specific overrides)
  --frames <n>            Sampled frames per resolution (default: 30)
  --warmup <n>            Warmup frames before sampling (default: 10)
  --shots <dir>           Optional directory to save PNG screenshots per run
  --out <json-path>       Optional path to write JSON benchmark report
  -h, --help              Show this help message

Examples:
  ./scripts/bench.sh
  ./scripts/bench.sh --browser chromium --res 1280x720 --frames 30
  ./scripts/bench.sh --dir ./web --query "?shot=0" --gpu swiftshader --out build/bench.json
  ./scripts/bench.sh --url http://127.0.0.1:4190/examples/sandbox/web/ --shots build/shots
`);
}

function fail(msg) {
  process.stderr.write(`bench.sh: ${msg}\n`);
  process.exit(1);
}

function parsePositiveInt(raw, flag) {
  if (!/^[0-9]+$/.test(raw)) fail(`${flag} expects a positive integer, got '${raw}'.`);
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0) fail(`${flag} expects a positive integer, got '${raw}'.`);
  return n;
}

function parsePort(raw) {
  if (!/^[0-9]+$/.test(raw)) fail(`--port expects an integer in 0..65535, got '${raw}'.`);
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 0 || n > 65535) fail(`--port expects an integer in 0..65535, got '${raw}'.`);
  return n;
}

function parseResolutions(raw) {
  const parts = raw.split(',').map(s => s.trim()).filter(Boolean);
  if (!parts.length) fail('--res requires at least one WxH entry.');
  return parts.map(item => {
    const m = /^([0-9]+)x([0-9]+)$/i.exec(item);
    if (!m) fail(`invalid resolution '${item}' in --res (expected WxH, e.g. 1920x1080).`);
    const width = Number(m[1]);
    const height = Number(m[2]);
    if (width <= 0 || height <= 0) fail(`resolution '${item}' requires positive width and height.`);
    return { id: `${width}x${height}`, width, height };
  });
}

function parseArgs(argv) {
  const opts = {
    dir: null,
    url: null,
    port: 0,
    query: '',
    resolutions: parseResolutions('1920x1080,1280x720'),
    browser: null,
    chromiumBin: null,
    firefoxBin: null,
    gpu: 'auto',
    frames: 30,
    warmup: 10,
    shotsDir: null,
    outPath: null,
  };

  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i];
    if (raw === '-h' || raw === '--help') {
      printHelp();
      process.exit(0);
    }
    const eqIdx = raw.indexOf('=');
    const flag = eqIdx === -1 ? raw : raw.slice(0, eqIdx);
    const readVal = () => {
      if (eqIdx !== -1) return raw.slice(eqIdx + 1);
      if (i + 1 >= argv.length) fail(`${flag} requires a value. Run bench.sh --help.`);
      i++;
      return argv[i];
    };

    switch (flag) {
      case '--dir':
        opts.dir = readVal();
        break;
      case '--url':
        opts.url = readVal();
        break;
      case '--port':
        opts.port = parsePort(readVal());
        break;
      case '--query':
        opts.query = readVal();
        break;
      case '--res':
        opts.resolutions = parseResolutions(readVal());
        break;
      case '--browser': {
        const v = readVal();
        if (!['chromium', 'firefox', 'both'].includes(v)) {
          fail(`--browser expects chromium, firefox, or both, got '${v}'.`);
        }
        opts.browser = v;
        break;
      }
      case '--chromium-bin':
        opts.chromiumBin = readVal();
        break;
      case '--firefox-bin':
        opts.firefoxBin = readVal();
        break;
      case '--gpu': {
        const v = readVal();
        if (!['auto', 'default', 'intel', 'nvidia', 'amd', 'swiftshader'].includes(v)) {
          fail(`--gpu expects auto, default, intel, nvidia, amd, or swiftshader, got '${v}'.`);
        }
        opts.gpu = v;
        break;
      }
      case '--frames':
        opts.frames = parsePositiveInt(readVal(), '--frames');
        break;
      case '--warmup':
        opts.warmup = parsePositiveInt(readVal(), '--warmup');
        break;
      case '--shots':
        opts.shotsDir = readVal();
        break;
      case '--out':
        opts.outPath = readVal();
        break;
      default:
        fail(`unknown option '${raw}'. Run bench.sh --help.`);
    }
  }

  if (opts.dir && opts.url) {
    fail('pass either --dir or --url, not both.');
  }
  return opts;
}

function isExecutable(filePath) {
  try {
    fs.accessSync(filePath, fs.constants.X_OK);
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function findExecutable(candidates) {
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const name of candidates) {
    if (name.includes('/') || name.includes(path.sep)) {
      if (isExecutable(name)) return name;
      continue;
    }
    for (const dir of pathDirs) {
      const full = path.join(dir, name);
      if (isExecutable(full)) return full;
    }
  }
  return null;
}

function resolveExplicitBin(binArg, label) {
  const resolved = binArg.includes('/') || binArg.includes(path.sep)
    ? path.resolve(CALLER_PWD, binArg)
    : findExecutable([binArg]);
  if (!resolved || !isExecutable(resolved)) {
    fail(`${label} binary '${binArg}' not found or not executable.`);
  }
  return resolved;
}

function findMatchingFiles(dirs, pattern) {
  const matches = [];
  for (const dir of dirs) {
    try {
      const entries = fs.readdirSync(dir).sort();
      for (const entry of entries) {
        if (pattern.test(entry)) {
          matches.push(path.join(dir, entry));
        }
      }
    } catch {}
  }
  return matches;
}

function discoverDrmPciId(vendorHex) {
  if (process.platform !== 'linux') return null;
  try {
    const cards = fs.readdirSync('/sys/class/drm').filter(e => /^card[0-9]+$/.test(e)).sort();
    for (const card of cards) {
      const vendorPath = `/sys/class/drm/${card}/device/vendor`;
      if (!fs.existsSync(vendorPath)) continue;
      const vendor = fs.readFileSync(vendorPath, 'utf8').trim().toLowerCase();
      if (vendor === vendorHex) {
        const realDev = fs.realpathSync(`/sys/class/drm/${card}/device`);
        const pciAddr = path.basename(realDev);
        return `pci-${pciAddr.replace(/[:.]/g, '_')}`;
      }
    }
  } catch {}
  return null;
}

function resolveGpuConfig(mode) {
  const icdDirs = ['/usr/share/vulkan/icd.d', '/etc/vulkan/icd.d', '/usr/local/share/vulkan/icd.d'];
  const eglDirs = ['/usr/share/glvnd/egl_vendor.d', '/etc/glvnd/egl_vendor.d'];

  if (mode === 'auto' || mode === 'default') {
    return {
      chromiumArgs: ['--ignore-gpu-blocklist', '--enable-gpu'],
      chromiumEnv: {},
      firefoxEnv: process.platform === 'linux' ? { MOZ_ENABLE_WAYLAND: '0' } : {},
    };
  }

  if (mode === 'swiftshader') {
    return {
      chromiumArgs: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      chromiumEnv: {},
      firefoxEnv: {
        ...(process.platform === 'linux' ? { MOZ_ENABLE_WAYLAND: '0' } : {}),
        LIBGL_ALWAYS_SOFTWARE: '1',
      },
    };
  }

  const vendorSpecs = {
    intel: {
      icdRe: /^intel.*icd.*\.json$/i,
      eglRe: /mesa.*\.json$/i,
      pciVendor: '0x8086',
      glxVendor: 'mesa',
      nvOffload: false,
    },
    amd: {
      icdRe: /^(radeon|amd).*icd.*\.json$/i,
      eglRe: /mesa.*\.json$/i,
      pciVendor: '0x1002',
      glxVendor: 'mesa',
      nvOffload: false,
    },
    nvidia: {
      icdRe: /^nvidia.*icd.*\.json$/i,
      eglRe: /nvidia.*\.json$/i,
      pciVendor: '0x10de',
      glxVendor: 'nvidia',
      nvOffload: true,
    },
  };

  const spec = vendorSpecs[mode];
  const icds = findMatchingFiles(icdDirs, spec.icdRe);
  const egls = findMatchingFiles(eglDirs, spec.eglRe);
  const pciId = discoverDrmPciId(spec.pciVendor);

  const chromiumEnv = {};
  const firefoxEnv = process.platform === 'linux' ? { MOZ_ENABLE_WAYLAND: '0' } : {};
  const chromiumArgs = ['--ignore-gpu-blocklist', '--enable-gpu'];

  if (icds.length > 0) {
    const icdList = icds.join(path.delimiter);
    chromiumEnv.VK_DRIVER_FILES = icdList;
    chromiumEnv.VK_ICD_FILENAMES = icdList;
    firefoxEnv.VK_DRIVER_FILES = icdList;
    firefoxEnv.VK_ICD_FILENAMES = icdList;
    chromiumArgs.unshift('--use-angle=vulkan', '--enable-features=Vulkan');
  }
  if (egls.length > 0) {
    firefoxEnv.__EGL_VENDOR_LIBRARY_FILENAMES = egls[0];
  }
  if (pciId && !spec.nvOffload) {
    firefoxEnv.DRI_PRIME = pciId;
  }
  if (spec.glxVendor && process.platform === 'linux') {
    firefoxEnv.__GLX_VENDOR_LIBRARY_NAME = spec.glxVendor;
  }
  if (spec.nvOffload && process.platform === 'linux') {
    chromiumEnv.__NV_PRIME_RENDER_OFFLOAD = '1';
    chromiumEnv.__GLX_VENDOR_LIBRARY_NAME = 'nvidia';
    firefoxEnv.__NV_PRIME_RENDER_OFFLOAD = '1';
  }

  return { chromiumArgs, chromiumEnv, firefoxEnv };
}

function appendQuery(baseUrl, query) {
  if (!query) return baseUrl;
  const clean = query.startsWith('?') ? query.slice(1) : query;
  if (!clean) return baseUrl;
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}${clean}`;
}

function resolveServeTarget(dirArg) {
  const targetDir = dirArg
    ? path.resolve(CALLER_PWD, dirArg)
    : path.join(REPO_ROOT, 'examples', 'sandbox', 'web');

  if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
    fail(`--dir target '${targetDir}' does not exist or is not a directory.`);
  }

  const relFromRepo = path.relative(REPO_ROOT, targetDir);
  if (relFromRepo && !relFromRepo.startsWith('..') && !path.isAbsolute(relFromRepo)) {
    const urlPath = '/' + relFromRepo.split(path.sep).join('/') + '/';
    return { serveRoot: REPO_ROOT, urlPath };
  }
  return { serveRoot: targetDir, urlPath: '/' };
}

async function startStaticServer(serveRoot, port) {
  const rootResolved = path.resolve(serveRoot);
  const server = http.createServer((req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      let pathname = decodeURIComponent(reqUrl.pathname);
      if (pathname.endsWith('/')) pathname += 'index.html';
      const rel = pathname.replace(/^\/+/, '');
      const fullPath = path.resolve(rootResolved, rel);
      if (!fullPath.startsWith(rootResolved + path.sep) && fullPath !== rootResolved) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      let target = fullPath;
      if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
        target = path.join(target, 'index.html');
      }
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(target).pipe(res);
    } catch {
      res.writeHead(500);
      res.end('Internal Server Error');
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  const boundPort = server.address().port;
  return { server, port: boundPort };
}

async function findFreePort() {
  const s = net.createServer();
  await new Promise((resolve, reject) => {
    s.once('error', reject);
    s.listen(0, '127.0.0.1', resolve);
  });
  const port = s.address().port;
  await new Promise(resolve => s.close(resolve));
  return port;
}

async function connectWebSocket(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = null;
  while (Date.now() < deadline) {
    try {
      const ws = new WebSocket(url);
      await new Promise((resolve, reject) => {
        ws.onopen = resolve;
        ws.onerror = () => reject(new Error(`WebSocket connect failed for ${url}`));
      });
      return ws;
    } catch (err) {
      lastErr = err;
      await new Promise(r => setTimeout(r, 150));
    }
  }
  throw lastErr || new Error(`Timed out connecting to ${url}`);
}

function createRpcClient(ws, formatError) {
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = e => {
    const msg = JSON.parse(String(e.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      const errMsg = formatError(msg);
      if (errMsg) reject(new Error(errMsg));
      else resolve(msg.result);
    }
  };
  ws.onclose = () => {
    for (const { reject } of pending.values()) {
      reject(new Error('Browser debugging socket closed unexpectedly.'));
    }
    pending.clear();
  };
  return (method, params = {}) => {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  };
}

function buildWaitReadyExpr(globalName) {
  return `new Promise((resolve, reject) => {
    const deadline = performance.now() + 25000;
    function check() {
      const prob = document.getElementById('problem');
      if (prob && prob.textContent && prob.textContent.trim()) {
        reject(new Error('App error: ' + prob.textContent.trim()));
        return;
      }
      const handle = window[${JSON.stringify(globalName)}];
      if (handle && handle.ready) {
        resolve('ready');
        return;
      }
      if (performance.now() > deadline) {
        reject(new Error('Timed out waiting for app initialization (window.' + ${JSON.stringify(globalName)} + '.ready)'));
        return;
      }
      setTimeout(check, 100);
    }
    check();
  })`;
}

function buildChromiumMeasureExpr(cfg) {
  return `(async () => {
    const cfg = ${JSON.stringify(cfg)};
    const canvas = document.getElementById('view') || document.querySelector('canvas');
    if (!canvas) throw new Error('Canvas element unavailable');
    const gl = canvas.getContext('webgl2');
    if (!gl) throw new Error('WebGL2 context unavailable');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const tq = gl.getExtension('EXT_disjoint_timer_query_webgl2');

    const progNames = new Map();
    let nextAnonProg = 1;
    const origUseProgram = gl.useProgram.bind(gl);
    const origDrawElements = gl.drawElements.bind(gl);
    const origDrawElementsInst = gl.drawElementsInstanced.bind(gl);
    const origDrawArrays = gl.drawArrays.bind(gl);
    const origDrawArraysInst = gl.drawArraysInstanced.bind(gl);
    const origBlit = gl.blitFramebuffer.bind(gl);
    const origRaf = window.requestAnimationFrame.bind(window);

    function classifyProgram(prog) {
      if (!prog) return 'none';
      if (progNames.has(prog)) return progNames.get(prog);
      const name = prog.__gotaName || ('prog' + nextAnonProg++);
      progNames.set(prog, name);
      return name;
    }

    let activePassFilter = null;
    let curProg = 'none';
    let inQuery = false;
    let frameDraws = 0;
    let frameTris = 0;
    let frameBlits = 0;
    let progDraws = {};
    let progTris = {};
    let recording = false;
    let currentQueries = [];
    let onFrameHook = null;

    gl.useProgram = function(p) {
      curProg = classifyProgram(p);
      return origUseProgram(p);
    };

    function recordDraw(tris) {
      if (!recording) return;
      frameDraws++;
      frameTris += tris;
      progDraws[curProg] = (progDraws[curProg] || 0) + 1;
      progTris[curProg] = (progTris[curProg] || 0) + tris;
    }

    function runWithFilter(passName, fn) {
      if (recording && activePassFilter === passName && tq && !inQuery) {
        const q = gl.createQuery();
        gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
        inQuery = true;
        const r = fn();
        gl.endQuery(tq.TIME_ELAPSED_EXT);
        inQuery = false;
        currentQueries.push(q);
        return r;
      }
      return fn();
    }

    gl.drawElements = function(m, c, t, o) {
      recordDraw(c / 3);
      return runWithFilter(curProg, () => origDrawElements(m, c, t, o));
    };
    gl.drawElementsInstanced = function(m, c, t, o, n) {
      recordDraw((c / 3) * n);
      return runWithFilter(curProg, () => origDrawElementsInst(m, c, t, o, n));
    };
    gl.drawArrays = function(m, f, c) {
      recordDraw(c / 3);
      return runWithFilter(curProg, () => origDrawArrays(m, f, c));
    };
    gl.drawArraysInstanced = function(m, f, c, n) {
      recordDraw((c / 3) * n);
      return runWithFilter(curProg, () => origDrawArraysInst(m, f, c, n));
    };
    gl.blitFramebuffer = function(...args) {
      if (recording) frameBlits++;
      return runWithFilter('blit', () => origBlit(...args));
    };

    window.requestAnimationFrame = function(cb) {
      return origRaf(now => {
        if (onFrameHook) onFrameHook(now, cb);
        else cb(now);
      });
    };

    function captureFrames(count, filter) {
      return new Promise((resolve, reject) => {
        activePassFilter = filter;
        const cpu = [];
        const intervals = [];
        const pending = [];
        let lastNow = 0;
        let captured = 0;
        let idleFrames = 0;
        let lastDrawSummary = null;
        let doneSending = false;
        let extraWait = 0;

        onFrameHook = (now, cb) => {
          if (!doneSending) {
            recording = true;
            frameDraws = 0;
            frameTris = 0;
            frameBlits = 0;
            progDraws = {};
            progTris = {};
            currentQueries = [];
            let wholeQ = null;
            if (filter === null && tq) {
              wholeQ = gl.createQuery();
              gl.beginQuery(tq.TIME_ELAPSED_EXT, wholeQ);
            }
            const t0 = performance.now();
            cb(now);
            const t1 = performance.now();
            if (wholeQ) {
              gl.endQuery(tq.TIME_ELAPSED_EXT);
              currentQueries.push(wholeQ);
            }
            recording = false;
            if (frameDraws > 0) {
              idleFrames = 0;
              if (lastNow > 0) intervals.push(now - lastNow);
              lastNow = now;
              cpu.push(t1 - t0);
              pending.push(currentQueries);
              lastDrawSummary = {
                draws: frameDraws,
                tris: Math.round(frameTris),
                blits: frameBlits,
                progDraws: { ...progDraws },
                progTris: Object.fromEntries(Object.entries(progTris).map(([k, v]) => [k, Math.round(v)])),
              };
              captured++;
              if (captured >= count) doneSending = true;
            } else {
              for (const q of currentQueries) gl.deleteQuery(q);
              idleFrames++;
              if (idleFrames > 120) {
                onFrameHook = null;
                for (const qs of pending) for (const q of qs) gl.deleteQuery(q);
                reject(new Error('No WebGL draw calls observed during ' + cfg.id));
              }
            }
          } else {
            cb(now);
            extraWait++;
            const allReady = pending.every(qs => qs.every(q => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)));
            if (allReady || extraWait > 40) {
              onFrameHook = null;
              const gpu = [];
              const disjoint = tq ? gl.getParameter(tq.GPU_DISJOINT_EXT) : false;
              for (const qs of pending) {
                let sumNs = 0;
                let ok = qs.length > 0;
                for (const q of qs) {
                  if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
                    sumNs += gl.getQueryParameter(q, gl.QUERY_RESULT);
                  } else {
                    ok = false;
                  }
                  gl.deleteQuery(q);
                }
                if (ok && !disjoint) gpu.push(sumNs / 1e6);
              }
              resolve({ cpu, intervals, gpu, lastDrawSummary });
            }
          }
        };
      });
    }

    function avg(arr) { return arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : null; }
    function pct(arr, p) {
      if (!arr.length) return null;
      const s = arr.slice().sort((a, b) => a - b);
      return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2);
    }

    try {
      await captureFrames(cfg.warmup, null);
      const whole = await captureFrames(cfg.frames, null);
      const passes = {};
      if (cfg.wantPasses && tq) {
        const passFrames = Math.max(1, Math.min(cfg.frames, 10));
        const passList = Object.keys(whole.lastDrawSummary?.progDraws || {});
        if ((whole.lastDrawSummary?.blits || 0) > 0) passList.push('blit');
        for (const pass of passList) {
          const r = await captureFrames(passFrames, pass);
          if (r.gpu.length) passes[pass] = pct(r.gpu, 0.5);
        }
      }
      const sortedPasses = Object.fromEntries(Object.entries(passes).sort((a, b) => b[1] - a[1]));
      const gpuP50 = pct(whole.gpu, 0.5);
      return JSON.stringify({
        id: cfg.id,
        label: cfg.label,
        renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        resolution: canvas.width + 'x' + canvas.height,
        gpuMs: { mean: avg(whole.gpu), p50: gpuP50, p95: pct(whole.gpu, 0.95) },
        cpuMs: { mean: avg(whole.cpu), p50: pct(whole.cpu, 0.5), p95: pct(whole.cpu, 0.95) },
        frameMs: { mean: avg(whole.intervals), p50: pct(whole.intervals, 0.5), p95: pct(whole.intervals, 0.95) },
        equivMaxFps: gpuP50 ? +(1000 / gpuP50).toFixed(1) : null,
        passesMs: sortedPasses,
        drawStats: whole.lastDrawSummary,
      });
    } finally {
      onFrameHook = null;
      gl.useProgram = origUseProgram;
      gl.drawElements = origDrawElements;
      gl.drawElementsInstanced = origDrawElementsInst;
      gl.drawArrays = origDrawArrays;
      gl.drawArraysInstanced = origDrawArraysInst;
      gl.blitFramebuffer = origBlit;
      window.requestAnimationFrame = origRaf;
    }
  })()`;
}

async function runChromium(ctx) {
  const port = await findFreePort();
  const profileDir = path.join(ctx.tmpDir, 'cr-profile');
  fs.mkdirSync(profileDir, { recursive: true });

  const args = [
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--autoplay-policy=no-user-gesture-required',
    `--user-data-dir=${profileDir}`,
    `--remote-debugging-port=${port}`,
    ...ctx.gpuConfig.chromiumArgs,
    'about:blank',
  ];

  const proc = spawn(ctx.chromiumBin, args, {
    env: { ...process.env, ...ctx.gpuConfig.chromiumEnv },
    stdio: 'ignore',
  });
  ctx.children.add(proc);

  try {
    let wsUrl = null;
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        if (res.ok) {
          const targets = await res.json();
          const page = targets.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
          if (page) {
            wsUrl = page.webSocketDebuggerUrl;
            break;
          }
        }
      } catch {}
      await new Promise(r => setTimeout(r, 150));
    }
    if (!wsUrl) throw new Error(`Timed out waiting for Chromium CDP on port ${port}.`);

    const ws = await connectWebSocket(wsUrl, 15000);
    const send = createRpcClient(ws, msg => (msg.error ? `${msg.error.code}: ${msg.error.message}` : null));

    const evalPromise = async expression => {
      const res = await send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (res.exceptionDetails) {
        const desc = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Evaluation failed';
        throw new Error(desc);
      }
      return res.result?.value;
    };

    await send('Page.enable');
    await send('Runtime.enable');

    const results = [];
    for (let i = 0; i < ctx.opts.resolutions.length; i++) {
      const r = ctx.opts.resolutions[i];
      await send('Emulation.setDeviceMetricsOverride', {
        width: r.width,
        height: r.height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await send('Page.navigate', { url: ctx.targetUrl });
      await evalPromise(buildWaitReadyExpr(GLOBAL_NAME));
      await evalPromise('new Promise(r => setTimeout(r, 350))');

      if (ctx.shotsDir) {
        const shot = await send('Page.captureScreenshot', { format: 'png' });
        const shotPath = path.join(ctx.shotsDir, `chromium-${r.width}x${r.height}.png`);
        fs.writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));
        ctx.screenshots.push(shotPath);
      }

      const raw = await evalPromise(buildChromiumMeasureExpr({
        id: r.id,
        label: 'Scene',
        wantPasses: i === 0,
        frames: ctx.opts.frames,
        warmup: ctx.opts.warmup,
      }));
      results.push(JSON.parse(raw));
    }

    ws.close();
    return results;
  } finally {
    proc.kill('SIGTERM');
    await new Promise(resolve => {
      const timer = setTimeout(() => {
        proc.kill('SIGKILL');
        resolve();
      }, 2000);
      proc.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    ctx.children.delete(proc);
  }
}

async function runFirefox(ctx) {
  const port = await findFreePort();
  const profileDir = path.join(ctx.tmpDir, 'ff-profile');
  fs.mkdirSync(profileDir, { recursive: true });

  const proc = spawn(
    ctx.firefoxBin,
    ['--headless', '--no-remote', '--profile', profileDir, '--remote-debugging-port', String(port), 'about:blank'],
    {
      env: { ...process.env, ...ctx.gpuConfig.firefoxEnv },
      stdio: 'ignore',
    },
  );
  ctx.children.add(proc);

  try {
    const ws = await connectWebSocket(`ws://127.0.0.1:${port}/session`, 20000);
    const send = createRpcClient(ws, msg => (msg.type === 'error' ? `${msg.error}: ${msg.message}` : null));

    await send('session.new', { capabilities: {} });
    const tree = await send('browsingContext.getTree', {});
    const browsingCtx = tree.contexts[0].context;

    const results = [];
    for (const r of ctx.opts.resolutions) {
      await send('browsingContext.setViewport', {
        context: browsingCtx,
        viewport: { width: r.width, height: r.height },
        devicePixelRatio: 1,
      });
      await send('browsingContext.navigate', {
        context: browsingCtx,
        url: ctx.targetUrl,
        wait: 'complete',
      });

      const cfg = {
        id: r.id,
        label: 'Scene',
        frames: ctx.opts.frames,
        warmup: ctx.opts.warmup,
      };
      const expr = `(() => new Promise((resolve, reject) => {
        const cfg = ${JSON.stringify(cfg)};
        const deadline = performance.now() + 25000;
        function waitReady() {
          const prob = document.getElementById('problem');
          if (prob && prob.textContent && prob.textContent.trim()) {
            reject(new Error('App error: ' + prob.textContent.trim()));
            return;
          }
          const handle = window[${JSON.stringify(GLOBAL_NAME)}];
          if (handle && handle.ready) {
            setTimeout(startBench, 350);
            return;
          }
          if (performance.now() > deadline) {
            reject(new Error('Timed out waiting for app in Firefox'));
            return;
          }
          setTimeout(waitReady, 100);
        }
        function startBench() {
          const c = document.getElementById('view') || document.querySelector('canvas');
          if (!c) { reject(new Error('Canvas unavailable in Firefox')); return; }
          const gl = c.getContext('webgl2');
          if (!gl) { reject(new Error('WebGL2 unavailable in Firefox')); return; }
          const dbg = gl.getExtension('WEBGL_debug_renderer_info');
          const renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
          const origDE = gl.drawElements.bind(gl);
          const origDEI = gl.drawElementsInstanced.bind(gl);
          const origDA = gl.drawArrays.bind(gl);
          const origDAI = gl.drawArraysInstanced.bind(gl);
          let drawsSinceLast = 0;
          gl.drawElements = function(...a) { drawsSinceLast++; return origDE(...a); };
          gl.drawElementsInstanced = function(...a) { drawsSinceLast++; return origDEI(...a); };
          gl.drawArrays = function(...a) { drawsSinceLast++; return origDA(...a); };
          gl.drawArraysInstanced = function(...a) { drawsSinceLast++; return origDAI(...a); };

          const times = [];
          let warmup = 0;
          let idle = 0;
          let last = 0;

          function restore() {
            gl.drawElements = origDE;
            gl.drawElementsInstanced = origDEI;
            gl.drawArrays = origDA;
            gl.drawArraysInstanced = origDAI;
          }

          function step(now) {
            const drew = drawsSinceLast > 0;
            drawsSinceLast = 0;
            if (warmup < cfg.warmup) {
              if (drew) {
                warmup++;
                idle = 0;
              } else {
                idle++;
                if (idle > 120) {
                  restore();
                  reject(new Error('No WebGL draws in Firefox for ' + cfg.id));
                  return;
                }
              }
              if (warmup === cfg.warmup) {
                last = now;
              }
              requestAnimationFrame(step);
              return;
            }
            if (drew) {
              if (last > 0) times.push(now - last);
              last = now;
              idle = 0;
            } else {
              idle++;
              if (idle > 120) {
                restore();
                reject(new Error('WebGL draws stalled in Firefox for ' + cfg.id));
                return;
              }
            }
            if (times.length < cfg.frames) {
              requestAnimationFrame(step);
              return;
            }
            restore();
            const s = times.slice().sort((a, b) => a - b);
            const mean = +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(2);
            const p50 = +s[Math.floor(s.length * 0.5)].toFixed(2);
            const p95 = +s[Math.min(s.length - 1, Math.floor(s.length * 0.95))].toFixed(2);
            resolve(JSON.stringify({
              id: cfg.id,
              label: cfg.label,
              renderer,
              resolution: c.width + 'x' + c.height,
              fps: +(1000 / mean).toFixed(1),
              frameMs: { mean, p50, p95 },
              samples: times.length,
            }));
          }
          requestAnimationFrame(step);
        }
        waitReady();
      }))()`;

      const res = await send('script.evaluate', {
        expression: expr,
        target: { context: browsingCtx },
        awaitPromise: true,
      });
      if (res.type === 'exception') {
        throw new Error(`Firefox exception on ${r.id}: ${res.exceptionDetails?.text || JSON.stringify(res)}`);
      }
      if (ctx.shotsDir) {
        const shot = await send('browsingContext.captureScreenshot', { context: browsingCtx });
        const shotPath = path.join(ctx.shotsDir, `firefox-${r.width}x${r.height}.png`);
        fs.writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));
        ctx.screenshots.push(shotPath);
      }
      results.push(JSON.parse(res.result.value));
    }

    await send('session.end', {});
    ws.close();
    return results;
  } finally {
    proc.kill('SIGTERM');
    await new Promise(resolve => {
      const timer = setTimeout(() => {
        proc.kill('SIGKILL');
        resolve();
      }, 2000);
      proc.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    ctx.children.delete(proc);
  }
}

function formatReport({ opts, targetUrl, crRows, ffRows, screenshots }) {
  const padR = (s, n) => String(s).padEnd(n, ' ');
  const padL = (s, n) => String(s).padStart(n, ' ');
  const fmtMs = v => (v === null || v === undefined) ? '-' : v.toFixed(2);
  const fmtNum = v => (v === null || v === undefined) ? '-' : v.toLocaleString('en-US');

  const crRenderer = crRows[0]?.renderer || null;
  const ffRenderer = ffRows[0]?.renderer || null;
  const crById = new Map(crRows.map(r => [r.id, r]));
  const ffById = new Map(ffRows.map(r => [r.id, r]));

  console.log(`Gota Benchmark  gpu=${opts.gpu}  frames=${opts.frames}  warmup=${opts.warmup}  url=${targetUrl}`);
  if (crRenderer) console.log(`Chromium renderer: ${crRenderer}`);
  if (ffRenderer) console.log(`Firefox  renderer: ${ffRenderer}`);
  console.log('');

  const hasCr = crRows.length > 0;
  const hasFf = ffRows.length > 0;

  const headerParts = [padR('Scene', 12), padR('Res', 10)];
  if (hasCr) {
    headerParts.push(
      padL('Cr GPU p50/p95', 16),
      padL('Cr CPU p50', 11),
      padL('Cr ~FPS', 8),
      padL('Draws', 6),
      padL('Tris', 9),
    );
  }
  if (hasFf) {
    headerParts.push(padL('FF ms p50/p95', 15), padL('FF FPS', 7));
  }
  const header = headerParts.join('  ');
  console.log(header);
  console.log('-'.repeat(header.length));

  for (const res of opts.resolutions) {
    const cr = crById.get(res.id);
    const ff = ffById.get(res.id);
    const cols = [padR('Scene', 12), padR((cr || ff)?.resolution || res.id, 10)];
    if (hasCr) {
      const crGpu = cr ? `${fmtMs(cr.gpuMs.p50)}/${fmtMs(cr.gpuMs.p95)}ms` : '-';
      const crCpu = cr ? `${fmtMs(cr.cpuMs.p50)}ms` : '-';
      const crFps = cr && cr.equivMaxFps !== null ? cr.equivMaxFps.toFixed(1) : '-';
      cols.push(
        padL(crGpu, 16),
        padL(crCpu, 11),
        padL(crFps, 8),
        padL(fmtNum(cr?.drawStats?.draws), 6),
        padL(fmtNum(cr?.drawStats?.tris), 9),
      );
    }
    if (hasFf) {
      const ffMs = ff ? `${fmtMs(ff.frameMs.p50)}/${fmtMs(ff.frameMs.p95)}ms` : '-';
      const ffFps = ff ? ff.fps.toFixed(1) : '-';
      cols.push(padL(ffMs, 15), padL(ffFps, 7));
    }
    console.log(cols.join('  '));
  }

  const crWithPasses = crRows.filter(r => Object.keys(r.passesMs || {}).length > 0);
  if (crWithPasses.length > 0) {
    console.log('');
    console.log('Per-pass GPU breakdown (Chromium, p50 ms):');
    for (const cr of crWithPasses) {
      const total = cr.gpuMs.p50 || 0;
      console.log(`  ${cr.label} (${cr.resolution})  whole=${fmtMs(total)}ms  draws=${fmtNum(cr.drawStats?.draws)}  tris=${fmtNum(cr.drawStats?.tris)}`);
      for (const [name, ms] of Object.entries(cr.passesMs)) {
        const share = total > 0 ? `${((ms / total) * 100).toFixed(1)}%` : '-';
        const d = name === 'blit' ? (cr.drawStats?.blits || 0) : (cr.drawStats?.progDraws?.[name] || 0);
        const t = name === 'blit' ? 0 : (cr.drawStats?.progTris?.[name] || 0);
        console.log(`    ${padR(name, 16)} ${padL(fmtMs(ms) + 'ms', 9)} ${padL(share, 6)}  draws=${padL(d, 3)}  tris=${padL(fmtNum(t), 9)}`);
      }
    }
  }

  if (screenshots.length > 0) {
    console.log('');
    console.log('Screenshots:');
    for (const shot of screenshots) {
      console.log(`  ${shot}`);
    }
  }
}

async function main() {
  const opts = parseArgs(RAW_ARGS);

  const detectedChromium = opts.chromiumBin
    ? resolveExplicitBin(opts.chromiumBin, 'Chromium')
    : findExecutable([
        'chromium',
        'chromium-browser',
        'google-chrome',
        'google-chrome-stable',
        'chrome',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Chromium.app/Contents/MacOS/Chromium',
      ]);

  const detectedFirefox = opts.firefoxBin
    ? resolveExplicitBin(opts.firefoxBin, 'Firefox')
    : findExecutable([
        'firefox',
        'firefox-esr',
        '/Applications/Firefox.app/Contents/MacOS/firefox',
      ]);

  let browserMode = opts.browser;
  if (!browserMode) {
    if (detectedChromium && detectedFirefox) browserMode = 'both';
    else if (detectedChromium) browserMode = 'chromium';
    else if (detectedFirefox) browserMode = 'firefox';
    else fail('no Chromium or Firefox binary found in PATH. Pass --chromium-bin or --firefox-bin.');
  }

  const wantChromium = browserMode === 'chromium' || browserMode === 'both';
  const wantFirefox = browserMode === 'firefox' || browserMode === 'both';

  if (wantChromium && !detectedChromium) {
    fail('Chromium not found in PATH. Install chromium/google-chrome or pass --chromium-bin <path>.');
  }
  if (wantFirefox && !detectedFirefox) {
    fail('Firefox not found in PATH. Install firefox or pass --firefox-bin <path>.');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gota-bench-'));
  const children = new Set();
  let httpServer = null;

  const cleanup = () => {
    for (const child of children) {
      try { child.kill('SIGKILL'); } catch {}
    }
    if (httpServer) {
      try { httpServer.close(); } catch {}
    }
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  };

  process.on('SIGINT', () => { cleanup(); process.exit(130); });
  process.on('SIGTERM', () => { cleanup(); process.exit(143); });

  try {
    let targetUrl;
    if (opts.url) {
      targetUrl = appendQuery(opts.url, opts.query);
    } else {
      const { serveRoot, urlPath } = resolveServeTarget(opts.dir);
      const started = await startStaticServer(serveRoot, opts.port);
      httpServer = started.server;
      targetUrl = appendQuery(`http://127.0.0.1:${started.port}${urlPath}`, opts.query);
    }

    const shotsDir = opts.shotsDir ? path.resolve(CALLER_PWD, opts.shotsDir) : null;
    if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });

    const outPath = opts.outPath ? path.resolve(CALLER_PWD, opts.outPath) : null;
    const gpuConfig = resolveGpuConfig(opts.gpu);
    const screenshots = [];

    const ctx = {
      opts,
      targetUrl,
      tmpDir,
      children,
      gpuConfig,
      shotsDir,
      screenshots,
      chromiumBin: detectedChromium,
      firefoxBin: detectedFirefox,
    };

    const crRows = wantChromium ? await runChromium(ctx) : [];
    const ffRows = wantFirefox ? await runFirefox(ctx) : [];

    formatReport({ opts, targetUrl, crRows, ffRows, screenshots });

    if (outPath) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      const report = {
        timestamp: new Date().toISOString(),
        url: targetUrl,
        gpu: opts.gpu,
        browser: browserMode,
        frames: opts.frames,
        warmup: opts.warmup,
        resolutions: opts.resolutions.map(r => r.id),
        chromium: wantChromium ? { bin: detectedChromium, renderer: crRows[0]?.renderer || null, results: crRows } : null,
        firefox: wantFirefox ? { bin: detectedFirefox, renderer: ffRows[0]?.renderer || null, results: ffRows } : null,
        screenshots,
      };
      fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
      console.log('');
      console.log(`JSON report: ${outPath}`);
    }
  } finally {
    cleanup();
  }
}

main().catch(err => {
  process.stderr.write(`bench.sh: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
EOF

"$NODE_BIN" "$TMP_SCRIPT" "$REPO_ROOT" "$CALLER_PWD" "$@"
