#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
CALLER_PWD="$(pwd)"

PORT="${PORT:-4190}"
GLOBAL_NAME="${GLOBAL_NAME:-__gota}"
WIDTH="${WIDTH:-1280}"
HEIGHT="${HEIGHT:-720}"
SERVE_DIR=""
OUT_FILE=""
QUERY=""
FRAMES=""
READBACK="${READBACK:-0}"
POSITIONAL=()

usage() {
  cat <<'EOF'
Usage:
  scripts/shots.sh [--query <qs>] [--frames <n>] [--port <port>] [--out <out-png>] [url-path] [out-png]
  scripts/shots.sh --dir <web-dir> [--query <qs>] [--frames <n>] [--port <port>] [--out <out-png>] [out-png]

Options:
  --dir <web-dir>   Serve <web-dir> directly as web root and open /
  --port <port>     Listen on 127.0.0.1:<port> (default: 4190 or $PORT)
  --query <qs>      Append optional query string to the served URL (leading ? stripped)
  --frames <n>      Append frames=<n> for deterministic fixed-dt shell advance
  --out <out-png>   Output PNG path
  --readback        Capture canonical WebGL2 readPixels sRGB PNG instead of compositor screenshot
  -h, --help        Show this help message
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --dir)
      [ "$#" -ge 2 ] || { echo "error: --dir requires a directory argument" >&2; exit 2; }
      SERVE_DIR="$2"
      shift 2
      ;;
    --port)
      [ "$#" -ge 2 ] || { echo "error: --port requires a port argument" >&2; exit 2; }
      PORT="$2"
      shift 2
      ;;
    --query)
      [ "$#" -ge 2 ] || { echo "error: --query requires a query string argument" >&2; exit 2; }
      QUERY="$2"
      shift 2
      ;;
    --query=*)
      QUERY="${1#--query=}"
      shift
      ;;
    --frames)
      [ "$#" -ge 2 ] || { echo "error: --frames requires a frame count argument" >&2; exit 2; }
      FRAMES="$2"
      shift 2
      ;;
    --frames=*)
      FRAMES="${1#--frames=}"
      shift
      ;;
    --out)
      [ "$#" -ge 2 ] || { echo "error: --out requires an output file path" >&2; exit 2; }
      OUT_FILE="$2"
      shift 2
      ;;
    --readback)
      READBACK=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    --)
      shift
      while [ "$#" -gt 0 ]; do
        POSITIONAL+=("$1")
        shift
      done
      ;;
    -*)
      echo "error: unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
    *)
      POSITIONAL+=("$1")
      shift
      ;;
  esac
done

case "$PORT" in
  ''|*[!0-9]*)
    echo "error: invalid port '$PORT' (expected 1..65535)" >&2
    exit 2
    ;;
esac
if [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
  echo "error: invalid port '$PORT' (expected 1..65535)" >&2
  exit 2
fi

if [ -n "$FRAMES" ]; then
  case "$FRAMES" in
    *[!0-9]*)
      echo "error: invalid --frames '$FRAMES' (expected non-negative integer)" >&2
      exit 2
      ;;
  esac
fi

if [ -n "$SERVE_DIR" ]; then
  if [ ! -d "$SERVE_DIR" ]; then
    echo "error: directory not found: $SERVE_DIR" >&2
    exit 1
  fi
  SERVE_ROOT="$(cd "$SERVE_DIR" && pwd)"
  TARGET_URL="http://127.0.0.1:${PORT}/"
  if [ -z "$OUT_FILE" ]; then
    if [ "${#POSITIONAL[@]}" -ge 1 ]; then
      OUT_FILE="${POSITIONAL[0]}"
    else
      OUT_FILE="${REPO_ROOT}/build/gota-shot.png"
    fi
  fi
else
  URL_PATH="examples/sandbox/web/"
  if [ "${#POSITIONAL[@]}" -ge 1 ]; then
    URL_PATH="${POSITIONAL[0]}"
  fi
  if [ -z "$OUT_FILE" ]; then
    if [ "${#POSITIONAL[@]}" -ge 2 ]; then
      OUT_FILE="${POSITIONAL[1]}"
    else
      OUT_FILE="${REPO_ROOT}/build/gota-sandbox.png"
    fi
  fi
  if [ -d "$URL_PATH" ] && [ "${URL_PATH#/}" != "$URL_PATH" ]; then
    SERVE_ROOT="$(cd "$URL_PATH" && pwd)"
    TARGET_URL="http://127.0.0.1:${PORT}/"
  else
    SERVE_ROOT="$REPO_ROOT"
    URL_PATH="${URL_PATH#/}"
    TARGET_URL="http://127.0.0.1:${PORT}/${URL_PATH}"
  fi
fi

if [ -n "$FRAMES" ]; then
  QUERY="${QUERY#\?}"
  if [ -n "$QUERY" ]; then
    QUERY="${QUERY}&frames=${FRAMES}"
  else
    QUERY="frames=${FRAMES}"
  fi
fi

if [ -n "$QUERY" ]; then
  QUERY="${QUERY#\?}"
  if [ -n "$QUERY" ]; then
    case "$TARGET_URL" in
      *\?*) TARGET_URL="${TARGET_URL}&${QUERY}" ;;
      *) TARGET_URL="${TARGET_URL}?${QUERY}" ;;
    esac
  fi
fi

case "$OUT_FILE" in
  /*) ;;
  *) OUT_FILE="${CALLER_PWD}/${OUT_FILE}" ;;
esac

mkdir -p "$(dirname "$OUT_FILE")"

if (exec 3<>/dev/tcp/127.0.0.1/"$PORT") 2>/dev/null; then
  echo "error: port ${PORT} is already bound on 127.0.0.1; pass --port <free-port> or stop the process using port ${PORT}" >&2
  exit 1
fi

AB_SESSION="gota-shots$$"
SERVE_PID=""
CADDY_LOG="$(mktemp)"

tab() {
  timeout 30 agent-browser --session "$AB_SESSION" --args --use-angle=vulkan,--enable-features=Vulkan,--ignore-gpu-blocklist,--enable-gpu "$@"
}

cleanup() {
  tab close >/dev/null 2>&1 || true
  if [ -n "$SERVE_PID" ]; then
    kill "$SERVE_PID" 2>/dev/null || true
    wait "$SERVE_PID" 2>/dev/null || true
  fi
  rm -f "$CADDY_LOG"
}
trap cleanup EXIT INT TERM

caddy file-server --root "$SERVE_ROOT" --listen "127.0.0.1:${PORT}" >"$CADDY_LOG" 2>&1 &
SERVE_PID=$!

READY=0
i=0
while [ "$i" -lt 40 ]; do
  if ! kill -0 "$SERVE_PID" 2>/dev/null; then
    echo "error: failed to bind caddy file-server on 127.0.0.1:${PORT} for ${SERVE_ROOT}" >&2
    cat "$CADDY_LOG" >&2
    exit 1
  fi
  if curl -sf "$TARGET_URL" >/dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 0.1
  i=$((i + 1))
done

if [ "$READY" -ne 1 ]; then
  echo "error: timed out waiting for ${TARGET_URL} (serving ${SERVE_ROOT})" >&2
  cat "$CADDY_LOG" >&2
  exit 1
fi

tab set viewport "$WIDTH" "$HEIGHT" >/dev/null
tab open "$TARGET_URL" >/dev/null

tab eval "new Promise((resolve, reject) => {
  const deadline = performance.now() + 20000;
  function poll() {
    const prob = document.getElementById('problem');
    if (prob && prob.textContent && prob.textContent.trim()) {
      reject(new Error(prob.textContent.trim()));
      return;
    }
    const handle = window['${GLOBAL_NAME}'];
    if (handle && handle.ready) {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve('ready')));
      return;
    }
    if (performance.now() > deadline) {
      reject(new Error('Timed out waiting for ${GLOBAL_NAME}.ready'));
      return;
    }
    setTimeout(poll, 80);
  }
  poll();
})" >/dev/null

tab eval 'new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 250))))' >/dev/null
if [ "$READBACK" = "1" ]; then
  DATA_URL="$(tab eval "window['${GLOBAL_NAME}'].readPixelsPng()" | tr -d '\r\n' | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")"
  BASE64="${DATA_URL#data:image/png;base64,}"
  printf '%s' "$BASE64" | base64 -d > "$OUT_FILE"
  echo "readback: $OUT_FILE"
else
  tab screenshot "$OUT_FILE" >/dev/null
  echo "screenshot: $OUT_FILE"
fi
if [ -n "$FRAMES" ]; then
  echo "frames: $FRAMES"
fi
echo "problem: $(tab eval 'document.getElementById("problem")?.textContent || "ok"')"
echo "webgl_error: $(tab eval 'document.getElementById("view")?.getContext("webgl2")?.getError()')"
tab errors
QA_JS="(function(){var qa=(window['${GLOBAL_NAME}']||{}).qa;if(!qa)return '{}';var reqs=qa.requests||[];var prog=qa.progress||[];var monotonic=true;var last=-1;for(var i=0;i<prog.length;i++){var r=prog[i].ratio;if(typeof r!=='number'||r<last-1e-9)monotonic=false;if(typeof r==='number'&&r>last)last=r;}var failed=reqs.filter(function(r){return !r.ok;});return JSON.stringify({requests:reqs.length,requestsFailed:failed,progressSamples:prog.length,progressMonotonic:monotonic,progressStages:Array.from(new Set(prog.map(function(p){return p.stage;}))),audio:qa.audio||null,consoleErrors:(qa.consoleErrors||[]).length,pageErrors:(qa.pageErrors||[]).length});})()"
echo "qa: $(tab eval "$QA_JS")"
echo "live_fps: $(tab eval 'new Promise(done => { let frames = 0; const start = performance.now(); const count = () => { frames++; performance.now() - start < 1500 ? requestAnimationFrame(count) : done((frames / 1.5).toFixed(1)); }; count(); })')"
