#!/bin/sh
set -eu

usage() {
  printf 'Usage: scripts/sync-native.sh <dest> [--tag vX.Y.Z | --branch <name> | --rev <sha>] [--local-paths]\n' >&2
  printf 'Copies pkg/{window,gl,audio_out,native_host} into <dest>/native/vendor/gota/ and writes gota-native.json.\n' >&2
}

DEST=""
TAG=""
BRANCH=""
REV=""
LOCAL_PATHS=0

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
    --local-paths)
      LOCAL_PATHS=1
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
if [ "$LOCAL_PATHS" -eq 1 ] && [ "$REF_COUNT" -gt 0 ]; then
  printf 'Do not combine --local-paths with --tag, --branch, or --rev.\n' >&2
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
DEP_MODE=""
DEP_REF=""

if [ -n "$TAG" ]; then
  VERSION_STAMP="$TAG"
  DEP_MODE="git_tag"
  DEP_REF="$TAG"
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
elif [ -n "$BRANCH" ]; then
  VERSION_STAMP="branch:$BRANCH"
  DEP_MODE="git_branch"
  DEP_REF="$BRANCH"
  TMP_DIR="$(mktemp -d)"
  GIT_REF=""
  if [ -n "$REPO_ROOT" ] && git -C "$REPO_ROOT" rev-parse --verify "refs/heads/$BRANCH^{commit}" >/dev/null 2>&1; then
    GIT_REF="refs/heads/$BRANCH"
  elif [ -n "$REPO_ROOT" ] && git -C "$REPO_ROOT" rev-parse --verify "refs/remotes/origin/$BRANCH^{commit}" >/dev/null 2>&1; then
    GIT_REF="refs/remotes/origin/$BRANCH"
  fi
  if [ -n "$GIT_REF" ]; then
    COMMIT="$(git -C "$REPO_ROOT" rev-parse "$GIT_REF^{commit}")"
    git -C "$REPO_ROOT" archive "$COMMIT" pkg/window pkg/gl pkg/audio_out pkg/native_host | tar -x -C "$TMP_DIR"
    SRC_PKG_DIR="$TMP_DIR/pkg"
  else
    TARBALL_URL="https://github.com/sacenox/gota/archive/refs/heads/${BRANCH}.tar.gz"
    curl -fsSL "$TARBALL_URL" | tar -xz -C "$TMP_DIR"
    TOP_DIR="$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
    if [ -z "$TOP_DIR" ] || [ ! -d "$TOP_DIR/pkg/native_host" ]; then
      printf 'Downloaded archive for branch %s misses pkg/native_host.\n' "$BRANCH" >&2
      exit 1
    fi
    SRC_PKG_DIR="$TOP_DIR/pkg"
    COMMIT="$BRANCH"
  fi
elif [ -n "$REV" ]; then
  TMP_DIR="$(mktemp -d)"
  DEP_MODE="git_rev"
  if [ -n "$REPO_ROOT" ] && git -C "$REPO_ROOT" rev-parse --verify "$REV^{commit}" >/dev/null 2>&1; then
    COMMIT="$(git -C "$REPO_ROOT" rev-parse "$REV^{commit}")"
    DEP_REF="$COMMIT"
    VERSION_STAMP="rev:$COMMIT"
    git -C "$REPO_ROOT" archive "$COMMIT" pkg/window pkg/gl pkg/audio_out pkg/native_host | tar -x -C "$TMP_DIR"
    SRC_PKG_DIR="$TMP_DIR/pkg"
  else
    TARBALL_URL="https://github.com/sacenox/gota/archive/${REV}.tar.gz"
    curl -fsSL "$TARBALL_URL" | tar -xz -C "$TMP_DIR"
    TOP_DIR="$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"
    if [ -z "$TOP_DIR" ] || [ ! -d "$TOP_DIR/pkg/native_host" ]; then
      printf 'Downloaded archive for rev %s misses pkg/native_host.\n' "$REV" >&2
      exit 1
    fi
    SRC_PKG_DIR="$TOP_DIR/pkg"
    COMMIT="$REV"
    DEP_REF="$REV"
    VERSION_STAMP="rev:$REV"
  fi
else
  if [ -z "$REPO_ROOT" ] || [ ! -d "$REPO_ROOT/pkg/native_host" ]; then
    printf 'Local gota checkout unavailable; pass --tag, --branch, or --rev to fetch.\n' >&2
    exit 1
  fi
  SRC_PKG_DIR="$REPO_ROOT/pkg"
  COMMIT="$(git -C "$REPO_ROOT" rev-parse HEAD 2>/dev/null || printf 'unknown')"
  EXACT_TAG="$(git -C "$REPO_ROOT" describe --tags --exact-match 2>/dev/null || printf '')"
  if [ "$LOCAL_PATHS" -eq 1 ]; then
    DEP_MODE="local_path"
    VERSION_STAMP="${EXACT_TAG:-local}"
  elif [ -n "$EXACT_TAG" ]; then
    DEP_MODE="git_tag"
    DEP_REF="$EXACT_TAG"
    VERSION_STAMP="$EXACT_TAG"
  elif [ "$COMMIT" != "unknown" ]; then
    DEP_MODE="git_rev"
    DEP_REF="$COMMIT"
    VERSION_STAMP="rev:$COMMIT"
  else
    printf 'Cannot determine git HEAD SHA for portable .Git deps; pass --tag, --branch, --rev, or --local-paths.\n' >&2
    exit 1
  fi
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

GOTA_GIT_URL="${GOTA_GIT_URL:-https://github.com/sacenox/gota.git}"

emit_pure_dep() {
  dep_name="$1"
  sub_path="$2"
  case "$DEP_MODE" in
    git_tag)
      printf '        Dep { name: "%s", source: .Git { url: "%s", tag: "%s", path: "pkg/%s" }, caps: [] }\n' "$dep_name" "$GOTA_GIT_URL" "$DEP_REF" "$sub_path"
      ;;
    git_branch)
      printf '        Dep { name: "%s", source: .Git { url: "%s", branch: "%s", path: "pkg/%s" }, caps: [] }\n' "$dep_name" "$GOTA_GIT_URL" "$DEP_REF" "$sub_path"
      ;;
    git_rev)
      printf '        Dep { name: "%s", source: .Git { url: "%s", rev: "%s", path: "pkg/%s" }, caps: [] }\n' "$dep_name" "$GOTA_GIT_URL" "$DEP_REF" "$sub_path"
      ;;
    local_path)
      printf '        Dep { name: "%s", source: .Path { path: "%s/%s" }, caps: [] }\n' "$dep_name" "$SRC_PKG_DIR" "$sub_path"
      ;;
  esac
}

if grep -q '"gota.audio"' "$VENDOR_DIR/audio_out/package.blood" 2>/dev/null; then
  {
    cat <<'EOF'
Package {
    name: "gota.audio_out"
    src: "."
    caps: [.Fs, .Scheduler]
    test_caps: [.Env, .Fs, .Scheduler]
    deps: [
EOF
    emit_pure_dep "gota.audio" "audio"
    cat <<'EOF'
    ]
    ffi: Ffi {
        symbols: [
            "dlopen"
            "dlsym"
            "dlclose"
            "dlerror"
            "LoadLibraryA"
            "GetProcAddress"
            "FreeLibrary"
            "GetLastError"
            "@indirect"
        ]
        windows: Link {
            libs: ["kernel32"]
        }
    }
}
EOF
  } > "$VENDOR_DIR/audio_out/package.blood"
  chmod 0644 "$VENDOR_DIR/audio_out/package.blood"
fi

{
  cat <<'EOF'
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
EOF
  emit_pure_dep "gota.render" "render"
  emit_pure_dep "gota.gltf" "gltf"
  emit_pure_dep "gota.math" "math"
  emit_pure_dep "gota.input" "input"
  emit_pure_dep "gota.ui" "ui"
  emit_pure_dep "gota.net" "net"
  cat <<'EOF'
    ]
}
EOF
} > "$VENDOR_DIR/native_host/package.blood"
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
