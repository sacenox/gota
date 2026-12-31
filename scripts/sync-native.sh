#!/bin/sh
set -eu

usage() {
  printf 'Usage: scripts/sync-native.sh <dest> [--tag vX.Y.Z]\n' >&2
  printf 'Copies pkg/{window,gl,audio_out,native_host} into <dest>/native/vendor/gota/ and writes gota-native.json.\n' >&2
}

DEST=""
TAG=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --tag)
      if [ "$#" -lt 2 ]; then
        usage
        exit 1
      fi
      TAG="$2"
      shift 2
      ;;
    --tag=*)
      TAG="${1#--tag=}"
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

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." 2>/dev/null && pwd || printf '')"
TMP_DIR=""
cleanup() {
  if [ -n "$TMP_DIR" ] && [ -d "$TMP_DIR" ]; then
    rm -rf "$TMP_DIR"
  fi
}
trap cleanup EXIT

SRC_PKG_DIR=""
COMMIT="unknown"
VERSION_STAMP="local"

if [ -n "$TAG" ]; then
  VERSION_STAMP="$TAG"
  TMP_DIR="$(mktemp -d)"
  if [ -n "$REPO_ROOT" ] && git -C "$REPO_ROOT" rev-parse --verify "refs/tags/$TAG^{commit}" >/dev/null 2>&1; then
    COMMIT="$(git -C "$REPO_ROOT" rev-parse "refs/tags/$TAG^{commit}")"
    git -C "$REPO_ROOT" archive "$TAG" pkg/window pkg/gl pkg/audio_out pkg/native_host | tar -x -C "$TMP_DIR"
    SRC_PKG_DIR="$TMP_DIR/pkg"
  else
    TARBALL_URL="https://github.com/sacenox/gota/archive/refs/tags/${TAG}.tar.gz"
    curl -fsSL "$TARBALL_URL" | tar -xz -C "$TMP_DIR"
    TOP_DIR="$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
    if [ -z "$TOP_DIR" ] || [ ! -d "$TOP_DIR/pkg/native_host" ]; then
      printf 'Downloaded archive for %s misses pkg/native_host.\n' "$TAG" >&2
      exit 1
    fi
    SRC_PKG_DIR="$TOP_DIR/pkg"
    COMMIT="$TAG"
  fi
else
  if [ -z "$REPO_ROOT" ] || [ ! -d "$REPO_ROOT/pkg/native_host" ]; then
    printf 'Local gota checkout unavailable; pass --tag vX.Y.Z to fetch a release.\n' >&2
    exit 1
  fi
  SRC_PKG_DIR="$REPO_ROOT/pkg"
  COMMIT="$(git -C "$REPO_ROOT" rev-parse HEAD 2>/dev/null || printf 'unknown')"
  VERSION_STAMP="$(git -C "$REPO_ROOT" describe --tags --exact-match 2>/dev/null || printf 'local')"
fi

VENDOR_DIR="$DEST/native/vendor/gota"
mkdir -p "$VENDOR_DIR"

for pkg in window gl audio_out native_host; do
  if [ ! -d "$SRC_PKG_DIR/$pkg" ]; then
    printf 'Source package directory missing: %s/%s\n' "$SRC_PKG_DIR" "$pkg" >&2
    exit 1
  fi
  rm -rf "$VENDOR_DIR/$pkg"
  cp -R "$SRC_PKG_DIR/$pkg" "$VENDOR_DIR/$pkg"
  find "$VENDOR_DIR/$pkg" -type f \( -name '*_tests.blood' -o -name '*_spec.blood' -o -name 'tests.blood' \) -delete
done

find "$VENDOR_DIR" -type d -exec chmod 0755 {} +
find "$VENDOR_DIR" -type f -exec chmod 0644 {} +

PURE_DEPS_SRC=""
if [ -n "$TAG" ]; then
  PURE_DEPS_SRC="git_tag"
elif [ "$VERSION_STAMP" != "local" ]; then
  PURE_DEPS_SRC="git_tag"
  TAG="$VERSION_STAMP"
else
  PURE_DEPS_SRC="local_path"
fi

if [ "$PURE_DEPS_SRC" = "git_tag" ]; then
  cat <<EOF > "$VENDOR_DIR/native_host/package.blood"
Package {
    name: "gota.native_host"
    src: "."
    caps: [.Env, .Fs, .Net, .Scheduler]
    test_caps: [.Env, .Fs, .Net, .Scheduler]
    ffi: Ffi {}
    deps: [
        Dep { name: "gota.window", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.gl", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.audio_out", caps: [.Fs, .Scheduler], allow_ffi: true }
        Dep { name: "gota.render", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "$TAG", path: "pkg/render" }, caps: [] }
        Dep { name: "gota.gltf", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "$TAG", path: "pkg/gltf" }, caps: [] }
        Dep { name: "gota.math", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "$TAG", path: "pkg/math" }, caps: [] }
        Dep { name: "gota.input", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "$TAG", path: "pkg/input" }, caps: [] }
        Dep { name: "gota.ui", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "$TAG", path: "pkg/ui" }, caps: [] }
        Dep { name: "gota.net", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "$TAG", path: "pkg/net" }, caps: [] }
    ]
}
EOF
else
  cat <<EOF > "$VENDOR_DIR/native_host/package.blood"
Package {
    name: "gota.native_host"
    src: "."
    caps: [.Env, .Fs, .Net, .Scheduler]
    test_caps: [.Env, .Fs, .Net, .Scheduler]
    ffi: Ffi {}
    deps: [
        Dep { name: "gota.window", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.gl", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.audio_out", caps: [.Fs, .Scheduler], allow_ffi: true }
        Dep { name: "gota.render", source: .Path { path: "$SRC_PKG_DIR/render" }, caps: [] }
        Dep { name: "gota.gltf", source: .Path { path: "$SRC_PKG_DIR/gltf" }, caps: [] }
        Dep { name: "gota.math", source: .Path { path: "$SRC_PKG_DIR/math" }, caps: [] }
        Dep { name: "gota.input", source: .Path { path: "$SRC_PKG_DIR/input" }, caps: [] }
        Dep { name: "gota.ui", source: .Path { path: "$SRC_PKG_DIR/ui" }, caps: [] }
        Dep { name: "gota.net", source: .Path { path: "$SRC_PKG_DIR/net" }, caps: [] }
    ]
}
EOF
fi
chmod 0644 "$VENDOR_DIR/native_host/package.blood"

cat <<EOF > "$VENDOR_DIR/gota-native.json"
{
  "version": "$VERSION_STAMP",
  "commit": "$COMMIT",
  "packages": [
    "window",
    "gl",
    "audio_out",
    "native_host"
  ]
}
EOF
chmod 0644 "$VENDOR_DIR/gota-native.json"

printf 'Synced pkg/{window,gl,audio_out,native_host} (%s, %s) -> %s\n' "$VERSION_STAMP" "$COMMIT" "$VENDOR_DIR"
