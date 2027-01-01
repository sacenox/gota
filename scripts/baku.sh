#!/bin/sh
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
if [ -n "${BAKU_BIN:-}" ]; then
  BA_BIN="$BAKU_BIN"
elif [ -x "$here/../../Baku/target/release/ba" ]; then
  BA_BIN="$here/../../Baku/target/release/ba"
else
  BA_BIN="$(command -v ba)"
fi

if [ -z "${BLOOD:-}" ]; then
  req_ver="$("$BA_BIN" --help 2>&1 | sed -n 's/.*Blood \([0-9][0-9]*\.[0-9][0-9]*\.[0-9][0-9]*\).*/\1/p' | head -n 1 || true)"
  if [ -n "$req_ver" ] && [ -x "$HOME/.blood/toolchains/v${req_ver}/blood" ]; then
    BLOOD="$HOME/.blood/toolchains/v${req_ver}/blood"
  elif [ -x "$HOME/.blood/toolchains/v0.0.28/blood" ]; then
    BLOOD="$HOME/.blood/toolchains/v0.0.28/blood"
  elif [ -x "$HOME/.blood/toolchains/v0.0.30/blood" ]; then
    BLOOD="$HOME/.blood/toolchains/v0.0.30/blood"
  else
    BLOOD="$(command -v blood)"
  fi
fi
export BLOOD
exec "$BA_BIN" "$@"
