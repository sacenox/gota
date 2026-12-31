#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p build

PORT="${PORT:-4190}"
URL_PATH="${1:-examples/sandbox/web/}"
OUT_FILE="${2:-build/gota-sandbox.png}"
GLOBAL_NAME="${GLOBAL_NAME:-__gota}"
WIDTH="${WIDTH:-1280}"
HEIGHT="${HEIGHT:-720}"
BASE_URL="http://127.0.0.1:${PORT}"
AB_SESSION="gota-shots$$"
SERVE_PID=""

if ! curl -sf "${BASE_URL}/${URL_PATH}" >/dev/null 2>&1; then
  caddy file-server --root . --listen "127.0.0.1:${PORT}" >/dev/null 2>&1 &
  SERVE_PID=$!
  i=0
  while [ "$i" -lt 40 ]; do
    if curl -sf "${BASE_URL}/${URL_PATH}" >/dev/null 2>&1; then
      break
    fi
    sleep 0.1
    i=$((i + 1))
  done
fi

tab() {
  timeout 30 agent-browser --session "$AB_SESSION" --args --use-angle=vulkan,--enable-features=Vulkan,--ignore-gpu-blocklist,--enable-gpu "$@"
}

cleanup() {
  tab close >/dev/null 2>&1 || true
  if [ -n "$SERVE_PID" ]; then
    kill "$SERVE_PID" 2>/dev/null || true
    wait "$SERVE_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

tab set viewport "$WIDTH" "$HEIGHT" >/dev/null
tab open "${BASE_URL}/${URL_PATH}" >/dev/null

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
tab screenshot "$OUT_FILE" >/dev/null
echo "screenshot: $OUT_FILE"
echo "problem: $(tab eval 'document.getElementById("problem")?.textContent || "ok"')"
echo "webgl_error: $(tab eval 'document.getElementById("view")?.getContext("webgl2")?.getError()')"
tab errors
echo "live_fps: $(tab eval 'new Promise(done => { let frames = 0; const start = performance.now(); const count = () => { frames++; performance.now() - start < 1500 ? requestAnimationFrame(count) : done((frames / 1.5).toFixed(1)); }; count(); })')"
