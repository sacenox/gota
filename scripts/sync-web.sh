#!/bin/sh
set -eu

if [ "$#" -ne 1 ] || [ "$1" = "-h" ] || [ "$1" = "--help" ]; then
  printf 'Usage: scripts/sync-web.sh <dest-web-dir>\n' >&2
  printf 'Copies web/{audio,glb,gpu,shell}.js into <dest-web-dir> and writes gota-web.json.\n' >&2
  [ "${1:-}" = "-h" ] || [ "${1:-}" = "--help" ] && exit 0
  exit 1
fi

DEST="$1"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMMIT="$(git -C "$REPO_ROOT" rev-parse HEAD 2>/dev/null || printf 'unknown')"

mkdir -p "$DEST"
for file in audio.js glb.js gpu.js shell.js; do
  cp "$REPO_ROOT/web/$file" "$DEST/$file"
done

cat <<EOF > "$DEST/gota-web.json"
{
  "commit": "$COMMIT",
  "files": [
    "audio.js",
    "glb.js",
    "gpu.js",
    "shell.js"
  ]
}
EOF

printf 'Synced web/{audio,glb,gpu,shell}.js (%s) -> %s\n' "$COMMIT" "$DEST"
