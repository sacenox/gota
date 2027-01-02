#!/bin/sh
set -eu

usage() {
  printf 'Usage: scripts/new-project.sh <dest-dir> [--2d|--3d] [--tag vX.Y.Z | --branch <name> | --rev <sha>]\n' >&2
  printf 'Scaffolds a dual-target (WASM + native Linux/Windows 11) Gota game workspace.\n' >&2
}

DEST=""
MODE="3d"
TAG=""
BRANCH=""
REV=""

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    --2d)
      MODE="2d"
      shift
      ;;
    --3d)
      MODE="3d"
      shift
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
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

RAW_NAME="$(basename "$DEST" | tr '[:upper:]' '[:lower:]' | sed 's/[^a-z0-9_]/_/g; s/^_*//; s/_*$//')"
if [ -z "$RAW_NAME" ]; then
  RAW_NAME="my_game"
fi
case "$RAW_NAME" in
  [0-9]*) PROJ_NAME="game_${RAW_NAME}" ;;
  *) PROJ_NAME="$RAW_NAME" ;;
esac

GOTA_GIT_URL="${GOTA_GIT_URL:-https://github.com/sacenox/gota.git}"
DEP_MODE=""
DEP_REF=""
if [ -n "$TAG" ]; then
  DEP_MODE="git_tag"
  DEP_REF="$TAG"
elif [ -n "$BRANCH" ]; then
  DEP_MODE="git_branch"
  DEP_REF="$BRANCH"
elif [ -n "$REV" ]; then
  DEP_MODE="git_rev"
  if git -C "$REPO_ROOT" rev-parse --verify "$REV^{commit}" >/dev/null 2>&1; then
    DEP_REF="$(git -C "$REPO_ROOT" rev-parse "$REV^{commit}")"
  else
    DEP_REF="$REV"
  fi
else
  EXACT_TAG="$(git -C "$REPO_ROOT" describe --tags --exact-match 2>/dev/null || printf '')"
  if [ -n "$EXACT_TAG" ]; then
    DEP_MODE="git_tag"
    DEP_REF="$EXACT_TAG"
  else
    DEP_MODE="git_rev"
    DEP_REF="$(git -C "$REPO_ROOT" rev-parse HEAD)"
  fi
fi

emit_dep() {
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
  esac
}

mkdir -p "$DEST/game" "$DEST/native" "$DEST/web" "$DEST/scripts"

if [ -n "$TAG" ]; then
  "$SCRIPT_DIR/sync-web.sh" "$DEST/web" --tag "$TAG"
  "$SCRIPT_DIR/sync-native.sh" "$DEST" --tag "$TAG"
elif [ -n "$BRANCH" ]; then
  "$SCRIPT_DIR/sync-web.sh" "$DEST/web" --branch "$BRANCH"
  "$SCRIPT_DIR/sync-native.sh" "$DEST" --branch "$BRANCH"
elif [ -n "$REV" ]; then
  "$SCRIPT_DIR/sync-web.sh" "$DEST/web" --rev "$REV"
  "$SCRIPT_DIR/sync-native.sh" "$DEST" --rev "$REV"
else
  "$SCRIPT_DIR/sync-web.sh" "$DEST/web"
  "$SCRIPT_DIR/sync-native.sh" "$DEST"
fi

cat <<'EOF' > "$DEST/workspace.blood"
Workspace {
    members: [
        "game"
        "native/vendor/gota/window"
        "native/vendor/gota/gl"
        "native/vendor/gota/audio_out"
        "native/vendor/gota/native_host"
        "native"
    ]
}
EOF

{
  cat <<EOF
Package {
    name: "$PROJ_NAME"
    src: "."
    entry: "$PROJ_NAME"
    caps: []
    ffi: Ffi { symbols: ["game_*"] }
    deps: [
EOF
  emit_dep "gota.math" "math"
  emit_dep "gota.render" "render"
  emit_dep "gota.input" "input"
  emit_dep "gota.ui" "ui"
  emit_dep "gota.audio" "audio"
  emit_dep "gota.font" "font"
  if [ "$MODE" = "2d" ]; then
    emit_dep "gota.sprite" "sprite"
  else
    emit_dep "gota.camera" "camera"
    emit_dep "gota.physics" "physics"
    emit_dep "gota.nav" "nav"
    emit_dep "gota.rig" "rig"
    emit_dep "gota.gltf" "gltf"
    emit_dep "gota.world" "world"
  fi
  cat <<'EOF'
    ]
}
EOF
} > "$DEST/game/package.blood"

{
  cat <<EOF
Package {
    name: "${PROJ_NAME}_native"
    src: "."
    entry: "${PROJ_NAME}_native.main"
    caps: [.Env, .Fs, .Net, .Scheduler, .Stdio]
    ffi: Ffi {}
    deps: [
        Dep { name: "$PROJ_NAME", caps: [], allow_ffi: true }
        Dep { name: "gota.window", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.gl", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.audio_out", caps: [.Fs, .Scheduler], allow_ffi: true }
        Dep { name: "gota.native_host", caps: [.Env, .Fs, .Net, .Scheduler], allow_ffi: true }
EOF
  emit_dep "gota.render" "render"
  emit_dep "gota.input" "input"
  emit_dep "gota.ui" "ui"
  emit_dep "gota.audio" "audio"
  emit_dep "gota.font" "font"
  if [ "$MODE" = "3d" ]; then
    emit_dep "gota.camera" "camera"
    emit_dep "gota.physics" "physics"
    emit_dep "gota.nav" "nav"
    emit_dep "gota.rig" "rig"
    emit_dep "gota.gltf" "gltf"
    emit_dep "gota.world" "world"
  fi
  cat <<'EOF'
    ]
}
EOF
} > "$DEST/native/package.blood"

if [ "$MODE" = "2d" ]; then
  cat <<EOF > "$DEST/game/main.blood"
namespace $PROJ_NAME

@repr(C)
pub struct State {
    pub input: gota.input.InputState
    pub pointer: gota.ui.UiPointer
    pub player_x: f32
    pub player_y: f32
    pub pulse: f32
    pub elapsed: f32
    pub width: u32
    pub height: u32
    pub uploaded: u32
}

pub fn State.new() -> State {
    let s = State {
        input: gota.input.EMPTY_INPUT_STATE
        pointer: gota.ui.EMPTY_UI_POINTER
        player_x: 0.0
        player_y: 0.0
        pulse: 0.0
        elapsed: 0.0
        width: 1280
        height: 720
        uploaded: 0
    }
    s.init()
    s
}

pub fn State.init(mut s: State) {
    s.input = gota.input.EMPTY_INPUT_STATE
    s.pointer = gota.ui.EMPTY_UI_POINTER
    s.player_x = 0.0
    s.player_y = 0.0
    s.pulse = 0.0
    s.elapsed = 0.0
    s.width = 1280
    s.height = 720
    s.uploaded = 0
}

pub fn State.step(
    mut s: State,
    dt: f32,
    width: u32,
    height: u32,
    mut cmd: [u32],
    mut data: [f32],
    mut _idx: [u32],
) -> u32 {
    s.width = if width > 0 { width } else { 1280 }
    s.height = if height > 0 { height } else { 720 }
    s.elapsed += dt

    let (mx, my) = s.input.move_axes()
    s.player_x = gota.math.clampf(s.player_x + mx * 240.0 * dt, -320.0, 320.0)
    s.player_y = gota.math.clampf(s.player_y + my * 240.0 * dt, -180.0, 180.0)
    if s.input.consume_jump_pressed() {
        s.pulse = 1.0
    }
    s.pulse = gota.math.maxf(0.0, s.pulse - dt * 2.5)
    s.pointer.pressed = false
    s.pointer.released = false

    let fw = s.width.to_f32()
    let fh = s.height.to_f32()
    let w = gota.render.CmdWriter.new()
    w.emit_clear(mut cmd, mut data, 0.06, 0.08, 0.12, 1.0)
    w.emit_camera_2d(mut cmd, mut data, s.player_x * 0.25, s.player_y * 0.25, 1.0, 0.0, fw, fh)
    w.emit_light2d_ambient(mut cmd, mut data, 0.72, 0.76, 0.84, 1.0, 0.16, 0.02, 0.0)
    w.emit_post_process(mut cmd, mut data, 0.85, 0.35, 0.18, 1.0)

    let ui_off = w.data_len.to_u32()
    let qcount: u32 = 0
    let cx = fw * 0.5 + s.player_x
    let cy = fh * 0.5 - s.player_y
    let half = 28.0 + s.pulse * 12.0
    qcount += w.push_solid_quad(mut data, cx - half, cy - half, half * 2.0, half * 2.0, 0.95, 0.48, 0.22, 1.0)
    qcount += w.push_solid_quad(mut data, 24.0, 24.0, 220.0, 18.0, 0.14, 0.18, 0.26, 0.92)
    qcount += w.push_solid_quad(mut data, 28.0, 28.0, 212.0 * (0.4 + 0.6 * s.pulse), 10.0, 0.28, 0.78, 0.62, 1.0)
    w.emit_ui_quads(mut cmd, 0, qcount, ui_off)
    w.cmd_len.to_u32()
}

@export("game_state_bytes")
pub fn game_state_bytes() -> u32 { std.mem.size_of<State>().to_u32() }

@export("game_cmd_capacity")
pub fn game_cmd_capacity() -> u32 { gota.render.CMD_CAPACITY }

@export("game_data_capacity")
pub fn game_data_capacity() -> u32 { gota.render.DATA_CAPACITY }

@export("game_idx_capacity")
pub fn game_idx_capacity() -> u32 { gota.render.IDX_CAPACITY }

@export("game_init")
pub fn game_init(mut s: State) { s.init() }

@export("game_reset_gpu_uploads")
pub fn game_reset_gpu_uploads(mut s: State) { s.uploaded = 0 }

@export("game_input_scancode")
pub fn game_input_scancode(mut s: State, mask: u32, down: u32) { s.input.on_scancode(mask, down != 0) }

@export("game_input_pointer")
pub fn game_input_pointer(mut s: State, kind: u32, x: f32, y: f32, button: u32, _wheel: f32) {
    s.pointer.x = x
    s.pointer.y = y
    if button == 0 {
        if kind == 2 {
            s.pointer.down = true
            s.pointer.pressed = true
        } else if kind == 3 {
            s.pointer.down = false
            s.pointer.released = true
        }
    }
}

@export("game_input_gamepad")
pub fn game_input_gamepad(mut s: State, lx: f32, ly: f32, rx: f32, ry: f32, lt: f32, rt: f32, buttons: u32, connected: u32) {
    s.input.on_gamepad(lx, ly, rx, ry, lt, rt, buttons, connected != 0)
}

@export("game_step")
pub fn game_step(mut s: State, dt: f32, w: u32, h: u32, mut cmd: [u32], mut data: [f32], mut idx: [u32]) -> u32 {
    s.step(dt, w, h, mut cmd, mut data, mut idx)
}
EOF

  cat <<EOF > "$DEST/game/main_tests.blood"
namespace $PROJ_NAME

test "2d starter steps input and emits render commands" {
    let s = State.new()
    s.input.on_scancode(gota.input.KEY_D, true)
    s.input.on_scancode(gota.input.KEY_SPACE, true)
    let cmd = [0u32; 1024]
    let data = [0.0f32; 4096]
    let idx = [0u32; 64]
    let written = s.step(1.0 / 60.0, 1280, 720, mut cmd, mut data, mut idx)
    assert written > 0
    assert s.player_x > 0.0
    assert s.pulse > 0.5
}
EOF

  cat <<EOF > "$DEST/native/main.blood"
namespace ${PROJ_NAME}_native

priv fn run_app(cli: gota.native_host.HostCli) -> u8 needs {
    std.Unsafe,
    std.sys.Env,
    std.sys.Fs,
    std.tasks.Tasks,
    gota.window.Dl,
    gota.window.WindowSys,
    gota.gl.GlSys,
    gota.audio_out.AudioSys,
} fails {
    gota.native_host.HostUtilError,
    std.sys.IoError,
} {
    let win = try {
        gota.window.Window.open(gota.window.WindowDesc {
            title: "$PROJ_NAME"
            width: cli.width
            height: cli.height
            resizable: true
            vsync: cli.vsync
            backend: cli.display
            display_mode: cli.display_mode
        })?
    } catch {
        e => fail gota.native_host.HostUtilError { message: gota.native_host.format_window_error(e) }
    }
    defer win.close()

    let ctx = try {
        gota.gl.GlContext.create(win.native_surface(), win.fb_width(), win.fb_height(), cli.vsync)?
    } catch {
        e => fail gota.native_host.HostUtilError { message: gota.native_host.format_gl_error(e) }
    }
    defer ctx.destroy()

    let r2d = try {
        gota.native_host.Renderer2D.create(ctx.gl, win.fb_width(), win.fb_height())?
    } catch {
        e => fail gota.native_host.HostUtilError { message: gota.native_host.format_gl_error(e) }
    }
    defer r2d.destroy(ctx.gl)

    let asset_dir = if cli.asset_dir.len() > 0u64 {
        cli.asset_dir.clone()
    } else {
        let found: Option<str> = try gota.native_host.resolve_asset_dir("index.html", ["web", "../web"])
        match move found {
            .Some(dir) => dir
            .None => "web"
        }
    }
    let empty_cues: [str; 0] = []
    let clips = gota.native_host.preload_wav_cues(asset_dir, empty_cues)?

    let offscreen_fbo: u32 = 0u32
    let offscreen_tex: u32 = 0u32
    if !ctx.has_surface() {
        offscreen_fbo = ctx.gl.create_framebuffer()
        offscreen_tex = ctx.gl.create_texture()
        ctx.gl.bind_texture(gota.gl.GL_TEXTURE_2D, offscreen_tex)
        ctx.gl.tex_image_2d(gota.gl.GL_TEXTURE_2D, 0, gota.gl.GL_RGBA8.to_i32(), win.fb_width().to_i32(), win.fb_height().to_i32(), 0, gota.gl.GL_RGBA, gota.gl.GL_UNSIGNED_BYTE, .None)
        ctx.gl.bind_framebuffer(gota.gl.GL_FRAMEBUFFER, offscreen_fbo)
        ctx.gl.framebuffer_texture_2d(gota.gl.GL_FRAMEBUFFER, gota.gl.GL_COLOR_ATTACHMENT0, gota.gl.GL_TEXTURE_2D, offscreen_tex, 0)
    }

    let ch = std.sync.Channel.unbounded<gota.audio_out.AudioCmd>()
    let tx = ch.sink()
    let cmd = Vec.filled<u32>(gota.render.CMD_CAPACITY.to_u64(), 0u32)
    let data = Vec.filled<f32>(gota.render.DATA_CAPACITY.to_u64(), 0.0f32)
    let idx = Vec.filled<u32>(gota.render.IDX_CAPACITY.to_u64(), 0u32)
    let events: Vec<gota.window.Event> = []
    let bridge = gota.native_host.InputBridge.new(win.fb_width(), win.fb_height())
    let state = ${PROJ_NAME}.State.new()
    let rendered: u64 = 0u64
    let last_ns = std.perf.now_ns()
    let audio_cfg = gota.audio_out.AudioConfig {
        app_name: "$PROJ_NAME"
        stream_name: "game"
        backend: cli.audio
    }
    let loop_err: Option<gota.gl.GlError> = .None
    let io_err: Option<std.sys.IoError> = .None

    std.sync.Channel.with_receiver(ch) { rx =>
        scope {
            let worker = fork { gota.audio_out.run_audio_worker(audio_cfg, rx) }
            let _ = gota.native_host.send_preloaded_cues(tx, move clips)

            while !win.should_close() {
                events.clear()
                win.poll_events(mut events)
                bridge.begin_frame()
                bridge.apply_events(events.view_of())
                if bridge.close_requested || bridge.input.pause_queued {
                    win.request_close()
                    break
                }
                if bridge.resized {
                    match (try ctx.resize_surface(bridge.fb_width, bridge.fb_height)) {
                        .Err(e) => { loop_err = .Some(move e); break }
                        .Ok(_) => { r2d.resize(ctx.gl, bridge.fb_width, bridge.fb_height) }
                    }
                }
                let now_ns = std.perf.now_ns()
                let dt: f32 = if cli.frames > 0u64 {
                    0.0166667f32
                } else {
                    std.f32.clamp(((now_ns - last_ns).to_f64() / 1_000_000_000.0).to_f32(), 0.001f32, 0.05f32)
                }
                last_ns = now_ns

                bridge.sync_into(mut state.input)
                state.pointer = bridge.pointer
                let written = state.step(
                    dt,
                    r2d.width,
                    r2d.height,
                    mut cmd.slice_mut(0u64, cmd.len()),
                    mut data.slice_mut(0u64, data.len()),
                    mut idx.slice_mut(0u64, idx.len()),
                )
                r2d.execute_with_audio(ctx.gl, cmd.view_of(), written.to_u64(), data.view_of(), data.len(), offscreen_fbo, tx)

                rendered += 1u64
                let is_final = cli.frames > 0u64 && rendered >= cli.frames
                if is_final && cli.dump_png.len() > 0u64 {
                    ctx.gl.finish()
                    match (try gota.native_host.dump_framebuffer_png(ctx.gl, offscreen_fbo, r2d.width, r2d.height, cli.dump_png)) {
                        .Err(e) => { io_err = .Some(move e); break }
                        .Ok(_) => {}
                    }
                }
                match (try ctx.swap_buffers()) {
                    .Err(e) => { loop_err = .Some(move e); break }
                    .Ok(_) => {}
                }
                if is_final { break }
            }

            let _ = tx.send(gota.audio_out.AudioCmd.Stop)
            std.sync.Sink.close(tx)
            let _ = std.tasks.Task.join_ok(move worker)
        }
    }
    std.sync.Sink.release(move tx)
    std.sync.Channel.release(move ch)

    if offscreen_fbo != 0u32 {
        ctx.gl.delete_framebuffer(offscreen_fbo)
        ctx.gl.delete_texture(offscreen_tex)
    }
    match move loop_err {
        .Some(e) => fail gota.native_host.HostUtilError { message: gota.native_host.format_gl_error(e) }
        .None => {}
    }
    match move io_err {
        .Some(e) => fail e
        .None => {}
    }
    try {
        ctx.gl.check_error("shutdown")?
    } catch {
        e => fail gota.native_host.HostUtilError { message: gota.native_host.format_gl_error(e) }
    }
    0u8
}

pub fn main() -> u8 {
    provide { std.sys.Host, std.Unsafe, std.tasks.PoolTasks, gota.window.Dl, gota.window.WindowSys, gota.gl.GlSys, gota.audio_out.AudioSys } {
        let args = std.os.args()
        let cli = try { gota.native_host.parse_host_cli(args.view_of())? } catch {
            gota.native_host.HostUtilError { message } => {
                std.sys.Stdio.eprintln("$PROJ_NAME: \$message")
                return 2u8
            }
        }
        if cli.show_help {
            return try {
                std.sys.Stdio.write_out(gota.native_host.HostCli.usage("${PROJ_NAME}_native"))?
                0u8
            } catch {
                std.sys.IoError { .. } => 1u8
            }
        }
        try {
            run_app(cli)?
        } catch {
            gota.native_host.HostUtilError { message } => {
                std.sys.Stdio.eprintln("$PROJ_NAME: \$message")
                1u8
            }
            std.sys.IoError { path, kind } => {
                std.sys.Stdio.eprintln("$PROJ_NAME: IO error '\$path': \$kind")
                1u8
            }
        }
    }
}
EOF
else
  cat <<EOF > "$DEST/game/main.blood"
namespace $PROJ_NAME

priv const MESH_FLOOR: u32 = 1
priv const MESH_WALL: u32 = 2
priv const MESH_PLINTH: u32 = 3

@repr(C)
pub struct State {
    pub cam: gota.camera.FpsCamera
    pub input: gota.input.InputState
    pub player_pos: gota.math.Vec3
    pub player_vel: gota.math.Vec3
    pub elapsed: f32
    pub width: u32
    pub height: u32
    pub uploaded: u32
}

pub fn State.new() -> State {
    let s = State {
        cam: gota.camera.EMPTY_FPS_CAMERA
        input: gota.input.EMPTY_INPUT_STATE
        player_pos: gota.math.ZERO
        player_vel: gota.math.ZERO
        elapsed: 0.0
        width: 1280
        height: 720
        uploaded: 0
    }
    s.init()
    s
}

pub fn State.init(mut s: State) {
    let cfg = gota.camera.DEFAULT_FPS_CAMERA_CONFIG
    s.player_pos = gota.math.vec3(0.0, 1.65, 5.5)
    s.player_vel = gota.math.ZERO
    s.cam = gota.camera.FpsCamera.new(s.player_pos, 0.0, cfg)
    s.cam.pitch = -0.10
    s.input = gota.input.EMPTY_INPUT_STATE
    s.elapsed = 0.0
    s.width = 1280
    s.height = 720
    s.uploaded = 0
}

priv fn push_box(
    mut mb: gota.render.MeshBuilder,
    mut w: gota.render.CmdWriter,
    mut data: [f32],
    mut idx: [u32],
    x0: f32, y0: f32, z0: f32,
    x1: f32, y1: f32, z1: f32,
    cr: f32, cg: f32, cb: f32,
) {
    let s = gota.render.SHADING_PBR
    let p0 = gota.math.vec3(x0, y0, z0)
    let p1 = gota.math.vec3(x1, y0, z0)
    let p2 = gota.math.vec3(x1, y0, z1)
    let p3 = gota.math.vec3(x0, y0, z1)
    let q0 = gota.math.vec3(x0, y1, z0)
    let q1 = gota.math.vec3(x1, y1, z0)
    let q2 = gota.math.vec3(x1, y1, z1)
    let q3 = gota.math.vec3(x0, y1, z1)
    mb.quad(mut w, mut data, mut idx, p1, p0, q0, q1, gota.math.vec3(0.0, 0.0, -1.0), cr, cg, cb, s)
    mb.quad(mut w, mut data, mut idx, p3, p2, q2, q3, gota.math.vec3(0.0, 0.0, 1.0), cr, cg, cb, s)
    mb.quad(mut w, mut data, mut idx, p0, p3, q3, q0, gota.math.vec3(-1.0, 0.0, 0.0), cr, cg, cb, s)
    mb.quad(mut w, mut data, mut idx, p2, p1, q1, q2, gota.math.vec3(1.0, 0.0, 0.0), cr, cg, cb, s)
    mb.quad(mut w, mut data, mut idx, q0, q3, q2, q1, gota.math.vec3(0.0, 1.0, 0.0), cr, cg, cb, s)
}

priv fn upload_meshes(mut w: gota.render.CmdWriter, mut cmd: [u32], mut data: [f32], mut idx: [u32]) {
    let mb_floor = gota.render.MeshBuilder.begin(w)
    mb_floor.quad(
        mut w, mut data, mut idx,
        gota.math.vec3(-8.0, 0.0, -8.0),
        gota.math.vec3(-8.0, 0.0, 8.0),
        gota.math.vec3(8.0, 0.0, 8.0),
        gota.math.vec3(8.0, 0.0, -8.0),
        gota.math.vec3(0.0, 1.0, 0.0),
        0.52, 0.54, 0.58,
        gota.render.SHADING_PBR,
    )
    mb_floor.finish(mut w, mut cmd, MESH_FLOOR)

    let mb_wall = gota.render.MeshBuilder.begin(w)
    push_box(mut mb_wall, mut w, mut data, mut idx, -0.25, 0.0, -8.0, 0.25, 3.6, 8.0, 0.62, 0.58, 0.54)
    mb_wall.finish(mut w, mut cmd, MESH_WALL)

    let mb_plinth = gota.render.MeshBuilder.begin(w)
    push_box(mut mb_plinth, mut w, mut data, mut idx, -0.8, 0.0, -0.8, 0.8, 1.2, 0.8, 0.78, 0.52, 0.28)
    mb_plinth.finish(mut w, mut cmd, MESH_PLINTH)
}

pub fn State.step(
    mut s: State,
    dt: f32,
    width: u32,
    height: u32,
    mut cmd: [u32],
    mut data: [f32],
    mut idx: [u32],
) -> u32 {
    s.width = if width > 0 { width } else { 1280 }
    s.height = if height > 0 { height } else { 720 }
    s.elapsed += dt

    let cfg = gota.camera.DEFAULT_FPS_CAMERA_CONFIG
    let (look_dx, look_dy) = s.input.consume_look()
    s.cam.look(look_dx, look_dy, cfg)
    let (mx, mz) = s.input.move_axes()
    let sy = gota.math.sinf(s.cam.yaw)
    let cy = gota.math.cosf(s.cam.yaw)
    let fwd = gota.math.vec3(sy, 0.0, -cy)
    let right = gota.math.vec3(cy, 0.0, sy)
    let mv = fwd.scale(mz).add(right.scale(mx))
    let mlen = mv.len()
    s.player_vel = if mlen > 0.001 { mv.scale(5.0 / mlen) } else { gota.math.ZERO }
    s.player_pos = s.player_pos.add(s.player_vel.scale(dt))
    if s.input.consume_jump_pressed() {
        s.player_pos.y = 1.65
    }
    s.cam.step(s.player_pos, s.player_vel, true, cfg, dt)

    let fw = s.width.to_f32()
    let fh = s.height.to_f32()
    let aspect = fw / gota.math.maxf(fh, 1.0)
    let world_cam = s.cam.pose(aspect, 0.05, 160.0)
    let key_dir = gota.math.vec3(-0.35, 0.72, -0.60).normalize()

    let w = gota.render.CmdWriter.new()
    if s.uploaded == 0 {
        upload_meshes(mut w, mut cmd, mut data, mut idx)
        s.uploaded = 1
    }

    let light_vp = gota.camera.make_shadow_view(gota.math.vec3(0.0, 0.5, 0.0), key_dir, 9.0, 9.0, 16.0, 1.0, 36.0, 2048.0)
    w.emit_shadow_pass(mut cmd, mut data, light_vp, 0.0012, 0.80)
    w.emit_draw_mesh(mut cmd, mut data, MESH_PLINTH, 0, gota.math.IDENTITY_MAT4, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)

    w.emit_clear(mut cmd, mut data, 0.12, 0.14, 0.18, 1.0)
    w.emit_camera(mut cmd, mut data, world_cam.view_proj, world_cam.position, s.elapsed, key_dir, 0.28, 0.012, 1.0)
    w.emit_skybox(mut cmd, mut data, gota.math.vec3(0.18, 0.22, 0.36), gota.math.vec3(0.84, 0.52, 0.36), gota.math.vec3(0.16, 0.14, 0.14), key_dir, gota.math.vec3(1.0, 0.78, 0.52), 0.45)
    w.emit_environment(mut cmd, mut data, gota.math.vec3(0.90, 0.64, 0.46), gota.math.vec3(0.52, 0.38, 0.36), gota.math.vec3(0.18, 0.14, 0.14), gota.math.vec3(0.70, 0.48, 0.36), 1.20)
    w.emit_draw_mesh(mut cmd, mut data, MESH_FLOOR, 0, gota.math.IDENTITY_MAT4, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)
    w.emit_draw_mesh(mut cmd, mut data, MESH_WALL, 0, gota.math.mat4_translation(-4.8, 0.0, 0.0), 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)
    w.emit_draw_mesh(mut cmd, mut data, MESH_WALL, 0, gota.math.mat4_translation(4.8, 0.0, 0.0), 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)
    w.emit_draw_mesh(mut cmd, mut data, MESH_PLINTH, 0, gota.math.IDENTITY_MAT4, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)
    w.emit_ssao_default(mut cmd, mut data)
    w.emit_tonemap(mut cmd, gota.render.TONEMAP_AGX)
    w.emit_post_process(mut cmd, mut data, 0.85, 0.42, 0.20, 1.05)

    let ui_off = w.data_len.to_u32()
    let qcount = w.push_solid_quad(mut data, fw * 0.5 - 2.0, fh * 0.5 - 2.0, 4.0, 4.0, 1.0, 1.0, 1.0, 0.85)
    w.emit_ui_quads(mut cmd, 0, qcount, ui_off)
    w.cmd_len.to_u32()
}

@export("game_state_bytes")
pub fn game_state_bytes() -> u32 { std.mem.size_of<State>().to_u32() }

@export("game_cmd_capacity")
pub fn game_cmd_capacity() -> u32 { gota.render.CMD_CAPACITY }

@export("game_data_capacity")
pub fn game_data_capacity() -> u32 { gota.render.DATA_CAPACITY }

@export("game_idx_capacity")
pub fn game_idx_capacity() -> u32 { gota.render.IDX_CAPACITY }

@export("game_init")
pub fn game_init(mut s: State) { s.init() }

@export("game_reset_gpu_uploads")
pub fn game_reset_gpu_uploads(mut s: State) { s.uploaded = 0 }

@export("game_input_scancode")
pub fn game_input_scancode(mut s: State, mask: u32, down: u32) { s.input.on_scancode(mask, down != 0) }

@export("game_input_look")
pub fn game_input_look(mut s: State, dx: f32, dy: f32) { s.input.on_look(dx, dy) }

@export("game_input_pointer_lock")
pub fn game_input_pointer_lock(mut s: State, locked: u32) { s.input.pointer_locked = locked != 0 }

@export("game_input_gamepad")
pub fn game_input_gamepad(mut s: State, lx: f32, ly: f32, rx: f32, ry: f32, lt: f32, rt: f32, buttons: u32, connected: u32) {
    s.input.on_gamepad(lx, ly, rx, ry, lt, rt, buttons, connected != 0)
}

@export("game_wants_pointer_lock")
pub fn game_wants_pointer_lock(_s: State) -> u32 { 1 }

@export("game_step")
pub fn game_step(mut s: State, dt: f32, w: u32, h: u32, mut cmd: [u32], mut data: [f32], mut idx: [u32]) -> u32 {
    s.step(dt, w, h, mut cmd, mut data, mut idx)
}
EOF

  cat <<EOF > "$DEST/game/main_tests.blood"
namespace $PROJ_NAME

test "3d starter uploads meshes and emits ssao, tonemap, and shadow passes" {
    let s = State.new()
    let cmd = [0u32; 2048]
    let data = [0.0f32; 16384]
    let idx = [0u32; 2048]
    let written = s.step(1.0 / 60.0, 1280, 720, mut cmd, mut data, mut idx)
    assert written > 0
    assert s.uploaded == 1
}
EOF

  cat <<EOF > "$DEST/native/main.blood"
namespace ${PROJ_NAME}_native

priv fn run_app(cli: gota.native_host.HostCli) -> u8 needs {
    std.Unsafe,
    std.sys.Env,
    std.sys.Fs,
    std.tasks.Tasks,
    gota.window.Dl,
    gota.window.WindowSys,
    gota.gl.GlSys,
    gota.audio_out.AudioSys,
} fails {
    gota.native_host.HostUtilError,
    std.sys.IoError,
} {
    let win = try {
        gota.window.Window.open(gota.window.WindowDesc {
            title: "$PROJ_NAME"
            width: cli.width
            height: cli.height
            resizable: true
            vsync: cli.vsync
            backend: cli.display
            display_mode: cli.display_mode
        })?
    } catch {
        e => fail gota.native_host.HostUtilError { message: gota.native_host.format_window_error(e) }
    }
    defer win.close()

    let ctx = try {
        gota.gl.GlContext.create(win.native_surface(), win.fb_width(), win.fb_height(), cli.vsync)?
    } catch {
        e => fail gota.native_host.HostUtilError { message: gota.native_host.format_gl_error(e) }
    }
    defer ctx.destroy()

    let r3d = try {
        gota.native_host.Renderer3D.create(ctx.gl, win.fb_width(), win.fb_height())?
    } catch {
        e => fail gota.native_host.HostUtilError { message: gota.native_host.format_gl_error(e) }
    }
    defer r3d.destroy(ctx.gl)

    let asset_dir = if cli.asset_dir.len() > 0u64 {
        cli.asset_dir.clone()
    } else {
        let found: Option<str> = try gota.native_host.resolve_asset_dir("index.html", ["web", "../web"])
        match move found {
            .Some(dir) => dir
            .None => "web"
        }
    }
    let empty_cues: [str; 0] = []
    let clips = gota.native_host.preload_wav_cues(asset_dir, empty_cues)?

    let offscreen_fbo: u32 = 0u32
    let offscreen_tex: u32 = 0u32
    if !ctx.has_surface() {
        offscreen_fbo = ctx.gl.create_framebuffer()
        offscreen_tex = ctx.gl.create_texture()
        ctx.gl.bind_texture(gota.gl.GL_TEXTURE_2D, offscreen_tex)
        ctx.gl.tex_image_2d(gota.gl.GL_TEXTURE_2D, 0, gota.gl.GL_RGBA8.to_i32(), win.fb_width().to_i32(), win.fb_height().to_i32(), 0, gota.gl.GL_RGBA, gota.gl.GL_UNSIGNED_BYTE, .None)
        ctx.gl.bind_framebuffer(gota.gl.GL_FRAMEBUFFER, offscreen_fbo)
        ctx.gl.framebuffer_texture_2d(gota.gl.GL_FRAMEBUFFER, gota.gl.GL_COLOR_ATTACHMENT0, gota.gl.GL_TEXTURE_2D, offscreen_tex, 0)
    }

    let ch = std.sync.Channel.unbounded<gota.audio_out.AudioCmd>()
    let tx = ch.sink()
    let cmd = Vec.filled<u32>(gota.render.CMD_CAPACITY.to_u64(), 0u32)
    let data = Vec.filled<f32>(gota.render.DATA_CAPACITY.to_u64(), 0.0f32)
    let idx = Vec.filled<u32>(gota.render.IDX_CAPACITY.to_u64(), 0u32)
    let events: Vec<gota.window.Event> = []
    let bridge = gota.native_host.InputBridge.new(win.fb_width(), win.fb_height())
    let state = ${PROJ_NAME}.State.new()
    let rendered: u64 = 0u64
    let last_ns = std.perf.now_ns()
    let audio_cfg = gota.audio_out.AudioConfig {
        app_name: "$PROJ_NAME"
        stream_name: "game"
        backend: cli.audio
    }
    let loop_err: Option<gota.gl.GlError> = .None
    let io_err: Option<std.sys.IoError> = .None

    std.sync.Channel.with_receiver(ch) { rx =>
        scope {
            let worker = fork { gota.audio_out.run_audio_worker(audio_cfg, rx) }
            let _ = gota.native_host.send_preloaded_cues(tx, move clips)

            while !win.should_close() {
                events.clear()
                win.poll_events(mut events)
                bridge.begin_frame()
                bridge.apply_events(events.view_of())
                if bridge.close_requested || bridge.input.pause_queued {
                    win.request_close()
                    break
                }
                if bridge.resized {
                    match (try ctx.resize_surface(bridge.fb_width, bridge.fb_height)) {
                        .Err(e) => { loop_err = .Some(move e); break }
                        .Ok(_) => { r3d.resize(ctx.gl, bridge.fb_width, bridge.fb_height) }
                    }
                }
                let now_ns = std.perf.now_ns()
                let dt: f32 = if cli.frames > 0u64 {
                    0.0166667f32
                } else {
                    std.f32.clamp(((now_ns - last_ns).to_f64() / 1_000_000_000.0).to_f32(), 0.001f32, 0.05f32)
                }
                last_ns = now_ns

                bridge.sync_into(mut state.input)
                let written = state.step(
                    dt,
                    r3d.width,
                    r3d.height,
                    mut cmd.slice_mut(0u64, cmd.len()),
                    mut data.slice_mut(0u64, data.len()),
                    mut idx.slice_mut(0u64, idx.len()),
                )
                r3d.execute_with_audio(ctx.gl, cmd.view_of(), written.to_u64(), data.view_of(), data.len(), idx.view_of(), offscreen_fbo, tx)

                rendered += 1u64
                let is_final = cli.frames > 0u64 && rendered >= cli.frames
                if is_final && cli.dump_png.len() > 0u64 {
                    ctx.gl.finish()
                    match (try gota.native_host.dump_framebuffer_png(ctx.gl, offscreen_fbo, r3d.width, r3d.height, cli.dump_png)) {
                        .Err(e) => { io_err = .Some(move e); break }
                        .Ok(_) => {}
                    }
                }
                match (try ctx.swap_buffers()) {
                    .Err(e) => { loop_err = .Some(move e); break }
                    .Ok(_) => {}
                }
                if is_final { break }
            }

            let _ = tx.send(gota.audio_out.AudioCmd.Stop)
            std.sync.Sink.close(tx)
            let _ = std.tasks.Task.join_ok(move worker)
        }
    }
    std.sync.Sink.release(move tx)
    std.sync.Channel.release(move ch)

    if offscreen_fbo != 0u32 {
        ctx.gl.delete_framebuffer(offscreen_fbo)
        ctx.gl.delete_texture(offscreen_tex)
    }
    match move loop_err {
        .Some(e) => fail gota.native_host.HostUtilError { message: gota.native_host.format_gl_error(e) }
        .None => {}
    }
    match move io_err {
        .Some(e) => fail e
        .None => {}
    }
    try {
        ctx.gl.check_error("shutdown")?
    } catch {
        e => fail gota.native_host.HostUtilError { message: gota.native_host.format_gl_error(e) }
    }
    0u8
}

pub fn main() -> u8 {
    provide { std.sys.Host, std.Unsafe, std.tasks.PoolTasks, gota.window.Dl, gota.window.WindowSys, gota.gl.GlSys, gota.audio_out.AudioSys } {
        let args = std.os.args()
        let cli = try { gota.native_host.parse_host_cli(args.view_of())? } catch {
            gota.native_host.HostUtilError { message } => {
                std.sys.Stdio.eprintln("$PROJ_NAME: \$message")
                return 2u8
            }
        }
        if cli.show_help {
            return try {
                std.sys.Stdio.write_out(gota.native_host.HostCli.usage("${PROJ_NAME}_native"))?
                0u8
            } catch {
                std.sys.IoError { .. } => 1u8
            }
        }
        try {
            run_app(cli)?
        } catch {
            gota.native_host.HostUtilError { message } => {
                std.sys.Stdio.eprintln("$PROJ_NAME: \$message")
                1u8
            }
            std.sys.IoError { path, kind } => {
                std.sys.Stdio.eprintln("$PROJ_NAME: IO error '\$path': \$kind")
                1u8
            }
        }
    }
}
EOF
fi

cat <<EOF > "$DEST/web/index.html"
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>$PROJ_NAME</title>
  <meta name="description" content="$PROJ_NAME built with Blood and Gota.">
  <meta property="og:title" content="$PROJ_NAME">
  <meta property="og:description" content="$PROJ_NAME built with Blood and Gota.">
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='M32 4C32 4 52 25 52 38C52 50 43 58 32 58C21 58 12 50 12 38C12 25 32 4 32 4Z' fill='%23c9121e'/%3E%3C/svg%3E">
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0e121a; }
    #view { display: block; width: 100%; height: 100%; }
    #problem, noscript p { position: fixed; inset: 16px; color: #f6f7fb; font: 14px/1.5 monospace; }
  </style>
</head>
<body>
  <canvas id="view"></canvas>
  <p id="problem" role="alert" hidden></p>
  <noscript><p>$PROJ_NAME requires JavaScript and WebGL2.</p></noscript>
  <script type="module" src="main.js"></script>
</body>
</html>
EOF

if [ "$MODE" = "2d" ]; then
  cat <<EOF > "$DEST/web/main.js"
import { bootGame } from './shell.js';

bootGame({
  wasmUrl: '${PROJ_NAME}.wasm',
  ffiPrefix: 'game',
  mode2d: true,
});
EOF
else
  cat <<EOF > "$DEST/web/main.js"
import { bootGame } from './shell.js';

bootGame({
  wasmUrl: '${PROJ_NAME}.wasm',
  ffiPrefix: 'game',
});
EOF
fi

cat <<EOF > "$DEST/scripts/build.sh"
#!/bin/sh
set -eu
mkdir -p build
blood build $PROJ_NAME --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o "web/${PROJ_NAME}.wasm"
chmod 0644 "web/${PROJ_NAME}.wasm"
blood build "${PROJ_NAME}_native.main" --release -o "build/${PROJ_NAME}_native"
EOF

chmod 0644 "$DEST/workspace.blood" "$DEST/game/package.blood" "$DEST/game/main.blood" "$DEST/game/main_tests.blood" "$DEST/native/package.blood" "$DEST/native/main.blood" "$DEST/web/index.html" "$DEST/web/main.js"
chmod 0755 "$DEST/scripts/build.sh"

printf 'Scaffolded %s (%s) -> %s\n' "$PROJ_NAME" "$MODE" "$DEST"
printf 'Next: cd %s && blood pkg lock && blood check && blood test && ./scripts/build.sh\n' "$DEST"
if [ "$MODE" = "3d" ]; then
  printf 'Asset tools (run from a gota checkout): cd %s && blood run gota.glb_tools.main -- <subcommand> ...\n' "$REPO_ROOT"
fi
