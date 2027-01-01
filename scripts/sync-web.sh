#!/bin/sh
set -eu

usage() {
  printf 'Usage: scripts/sync-web.sh <dest-web-dir> [--tag vX.Y.Z | --branch <name> | --rev <sha>]\n' >&2
  printf 'Copies web/{audio,glb,gpu,net,shell}.js into <dest-web-dir> and writes gota-web.json.\n' >&2
}

DEST=""
TAG=""
BRANCH=""
REV=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --tag)
      if [ "$#" -lt 2 ]; then usage; exit 1; fi
      TAG="$2"
      shift 2
      ;;
    --tag=*)
      TAG="${1#--tag=}"
      shift
      ;;
    --branch)
      if [ "$#" -lt 2 ]; then usage; exit 1; fi
      BRANCH="$2"
      shift 2
      ;;
    --branch=*)
      BRANCH="${1#--branch=}"
      shift
      ;;
    --rev)
      if [ "$#" -lt 2 ]; then usage; exit 1; fi
      REV="$2"
      shift 2
      ;;
    --rev=*)
      REV="${1#--rev=}"
      shift
      ;;
    -*)
      printf 'Unknown option: %s\n' "$1" >&2
      usage
      exit 1
      ;;
    *)
      if [ -n "$DEST" ]; then
        usage
        exit 1
      fi
      DEST="$1"
      shift
      ;;
  esac
done

if [ -z "$DEST" ]; then
  usage
  exit 1
fi

REF_COUNT=0
if [ -n "$TAG" ]; then REF_COUNT=$((REF_COUNT + 1)); fi
if [ -n "$BRANCH" ]; then REF_COUNT=$((REF_COUNT + 1)); fi
if [ -n "$REV" ]; then REF_COUNT=$((REF_COUNT + 1)); fi
if [ "$REF_COUNT" -gt 1 ]; then
  printf 'Pass at most one of --tag, --branch, or --rev.\n' >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." 2>/dev/null && pwd || printf '')"
TMP_DIR=""
cleanup() {
  if [ -n "$TMP_DIR" ] && [ -d "$TMP_DIR" ]; then
    rm -rf "$TMP_DIR"
  fi
}
trap cleanup EXIT

SRC_WEB_DIR=""
COMMIT="unknown"
VERSION_STAMP="local"

if [ -n "$TAG" ]; then
  VERSION_STAMP="$TAG"
  TMP_DIR="$(mktemp -d)"
  if [ -n "$REPO_ROOT" ] && git -C "$REPO_ROOT" rev-parse --verify "refs/tags/$TAG^{commit}" >/dev/null 2>&1; then
    COMMIT="$(git -C "$REPO_ROOT" rev-parse "refs/tags/$TAG^{commit}")"
    git -C "$REPO_ROOT" archive "$TAG" web/audio.js web/glb.js web/gpu.js web/net.js web/shell.js | tar -x -C "$TMP_DIR"
    SRC_WEB_DIR="$TMP_DIR/web"
  else
    TARBALL_URL="https://github.com/sacenox/gota/archive/refs/tags/${TAG}.tar.gz"
    curl -fsSL "$TARBALL_URL" | tar -xz -C "$TMP_DIR"
    TOP_DIR="$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
    if [ -z "$TOP_DIR" ] || [ ! -f "$TOP_DIR/web/shell.js" ]; then
      printf 'Downloaded archive for %s misses web/shell.js.\n' "$TAG" >&2
      exit 1
    fi
    SRC_WEB_DIR="$TOP_DIR/web"
    COMMIT="$TAG"
  fi
elif [ -n "$BRANCH" ]; then
  VERSION_STAMP="branch:$BRANCH"
  TMP_DIR="$(mktemp -d)"
  GIT_REF=""
  if [ -n "$REPO_ROOT" ] && git -C "$REPO_ROOT" rev-parse --verify "refs/heads/$BRANCH^{commit}" >/dev/null 2>&1; then
    GIT_REF="refs/heads/$BRANCH"
  elif [ -n "$REPO_ROOT" ] && git -C "$REPO_ROOT" rev-parse --verify "refs/remotes/origin/$BRANCH^{commit}" >/dev/null 2>&1; then
    GIT_REF="refs/remotes/origin/$BRANCH"
  fi
  if [ -n "$GIT_REF" ]; then
    COMMIT="$(git -C "$REPO_ROOT" rev-parse "$GIT_REF^{commit}")"
    git -C "$REPO_ROOT" archive "$COMMIT" web/audio.js web/glb.js web/gpu.js web/net.js web/shell.js | tar -x -C "$TMP_DIR"
    SRC_WEB_DIR="$TMP_DIR/web"
  else
    TARBALL_URL="https://github.com/sacenox/gota/archive/refs/heads/${BRANCH}.tar.gz"
    curl -fsSL "$TARBALL_URL" | tar -xz -C "$TMP_DIR"
    TOP_DIR="$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
    if [ -z "$TOP_DIR" ] || [ ! -f "$TOP_DIR/web/shell.js" ]; then
      printf 'Downloaded archive for branch %s misses web/shell.js.\n' "$BRANCH" >&2
      exit 1
    fi
    SRC_WEB_DIR="$TOP_DIR/web"
    COMMIT="$BRANCH"
  fi
elif [ -n "$REV" ]; then
  TMP_DIR="$(mktemp -d)"
  if [ -n "$REPO_ROOT" ] && git -C "$REPO_ROOT" rev-parse --verify "$REV^{commit}" >/dev/null 2>&1; then
    COMMIT="$(git -C "$REPO_ROOT" rev-parse "$REV^{commit}")"
    VERSION_STAMP="rev:$COMMIT"
    git -C "$REPO_ROOT" archive "$COMMIT" web/audio.js web/glb.js web/gpu.js web/net.js web/shell.js | tar -x -C "$TMP_DIR"
    SRC_WEB_DIR="$TMP_DIR/web"
  else
    TARBALL_URL="https://github.com/sacenox/gota/archive/${REV}.tar.gz"
    curl -fsSL "$TARBALL_URL" | tar -xz -C "$TMP_DIR"
    TOP_DIR="$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
    if [ -z "$TOP_DIR" ] || [ ! -f "$TOP_DIR/web/shell.js" ]; then
      printf 'Downloaded archive for rev %s misses web/shell.js.\n' "$REV" >&2
      exit 1
    fi
    SRC_WEB_DIR="$TOP_DIR/web"
    COMMIT="$REV"
    VERSION_STAMP="rev:$REV"
  fi
else
  if [ -z "$REPO_ROOT" ] || [ ! -f "$REPO_ROOT/web/shell.js" ]; then
    printf 'Local gota checkout unavailable; pass --tag, --branch, or --rev to fetch.\n' >&2
    exit 1
  fi
  SRC_WEB_DIR="$REPO_ROOT/web"
  COMMIT="$(git -C "$REPO_ROOT" rev-parse HEAD 2>/dev/null || printf 'unknown')"
  VERSION_STAMP="$(git -C "$REPO_ROOT" describe --tags --exact-match 2>/dev/null || printf 'rev:%s' "$COMMIT")"
fi

mkdir -p "$DEST"
for file in audio.js glb.js gpu.js net.js shell.js; do
  cp "$SRC_WEB_DIR/$file" "$DEST/$file"
  chmod 0644 "$DEST/$file"
done

cat <<EOF > "$DEST/gota-web.json"
{
  "version": "$VERSION_STAMP",
  "commit": "$COMMIT",
  "files": [
    "audio.js",
    "glb.js",
    "gpu.js",
    "net.js",
    "shell.js"
  ]
}
EOF
chmod 0644 "$DEST/gota-web.json"

printf 'Synced web/{audio,glb,gpu,net,shell}.js (%s, %s) -> %s\n' "$VERSION_STAMP" "$COMMIT" "$DEST"
