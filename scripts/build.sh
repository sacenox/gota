#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
blood build gota_sandbox --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o examples/sandbox/web/sandbox.wasm
blood build gota_fps_starter --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o examples/fps_starter/web/fps_starter.wasm
chmod 0644 examples/sandbox/web/sandbox.wasm examples/fps_starter/web/fps_starter.wasm
