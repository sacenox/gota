#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
blood build gota_sandbox --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o examples/sandbox/web/sandbox.wasm
blood build gota_fps_starter --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o examples/fps_starter/web/fps_starter.wasm
blood build gota_coop_lobby --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o examples/coop_lobby/web/coop_lobby.wasm
chmod 0644 examples/sandbox/web/sandbox.wasm examples/fps_starter/web/fps_starter.wasm examples/coop_lobby/web/coop_lobby.wasm
