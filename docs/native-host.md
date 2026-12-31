# Native Linux Host Reference (`pkg/native_host`)

`gota.native_host` executes the binary `CmdWriter` command stream (`cmd`, `data`, `idx`) produced by pure `caps: []` Blood games on Linux through `gota.window`, `gota.gl`, `gota.gltf`, and `gota.audio_out`. Native binaries link only `libc.so.6` and `ld-linux` at build time and load Wayland, X11, EGL, GLES 3.0, PipeWire/PulseAudio, and ALSA shared libraries through `dlopen` at runtime.

## Dual-Target Workspace Layout

Blood `0.0.29` restricts `std.Unsafe` in `.Git` dependencies, so native launchers vendor `pkg/{window,gl,audio_out,native_host}` under `native/vendor/gota/` while the game simulation package keeps `caps: []` and imports pure runtime packages from git tags.

Sync the four native packages into `native/vendor/gota/`, rewrite `native_host/package.blood`'s six pure `caps: []` dependencies to match `--tag` (or local paths when omitted), and write `native/vendor/gota/gota-native.json` with `0644` permissions:

```bash
./scripts/sync-native.sh /path/to/my_game --tag v0.9.0
```

Sync the browser shell files (`audio.js`, `glb.js`, `gpu.js`, `net.js`, `shell.js`) with `0644` permissions:

```bash
./scripts/sync-web.sh /path/to/my_game/web --tag v0.9.0
```

Configure the game root `workspace.blood` to cover the pure simulation package, the vendored native host packages, and the native desktop binary:

```blood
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
```

In `native/package.blood`, declare `ffi: Ffi {}`, capabilities `[.Env, .Fs, .Net, .Stdio, .Scheduler]`, and `allow_ffi: true` on `gota.window`, `gota.gl`, `gota.audio_out`, and `gota.native_host`:

```blood
Package {
    name: "my_game_native"
    src: "."
    entry: "my_game_native.main"
    caps: [.Env, .Fs, .Net, .Stdio, .Scheduler]
    ffi: Ffi {}
    deps: [
        Dep { name: "my_game", caps: [] }
        Dep { name: "gota.render", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.9.0", path: "pkg/render" }, caps: [] }
        Dep { name: "gota.net", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.9.0", path: "pkg/net" }, caps: [] }
        Dep { name: "gota.window", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.gl", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.audio_out", caps: [.Fs, .Scheduler], allow_ffi: true }
        Dep { name: "gota.native_host", caps: [.Env, .Fs, .Net, .Scheduler], allow_ffi: true }
    ]
}
```

Run `blood pkg lock && blood check && blood build my_game_native.main --release -o build/my_game_native`. Open `std.Unsafe` and the host services inside `main` with `provide { std.Unsafe, std.sys.Host, std.tasks.PoolTasks, gota.window.Dl, gota.window.WindowSys, gota.gl.GlSys, gota.audio_out.AudioSys } { ... }`.

## Dual-Target `State.new()` and `State.init()` Convention

On WebAssembly, `web/shell.js` allocates zeroed linear memory via `blood_alloc` and invokes `${ffiPrefix}_init(mut s)`. On Linux, a native launcher constructs `State` on the stack before calling `init`.

Provide both methods on your game `State` struct inside `game/`:

```blood
@repr(C)
pub struct State {
    pub elapsed: f32
    pub uploaded: u32
}

pub fn State.new() -> State {
    let s = State {
        elapsed: 0.0
        uploaded: 0
    }
    s.init()
    s
}

pub fn State.init(mut s: State) {
    s.elapsed = 0.0
    s.uploaded = 0
}

@export("game_init")
pub fn game_init(mut s: State) {
    s.init()
}
```

Browser builds call `game_init`, native binaries call `State.new()`, and both targets share identical starting state with zero duplicated field lists.

## Renderers (`Renderer2D` and `Renderer3D`)

Create either renderer on an active `gota.gl.Gl` context and call `destroy(gl)` on shutdown:

| Call | Purpose |
| :--- | :--- |
| `Renderer2D.create(gl, w, h)` / `create_with_shaders(gl, w, h, hooks)` | Compiles 2D sprite, normal-map lighting, shadow pre-pass, bloom, post, and UI pipelines |
| `Renderer3D.create(gl, w, h)` / `create_with_shaders(gl, w, h, hooks)` | Compiles 3D PBR, 2048px directional shadow, `MASK` cutout shadow, skybox, bloom, outline, post, and UI pipelines |
| `r.resize(gl, w, h)` | Rebuilds scene and half-resolution bloom FBOs when framebuffer dimensions change |
| `r.upload_texture_png(gl, tex_id, bytes, opts)` | Decodes PNG or baseline JPEG via `decode_image`, applies premultiplied alpha or `fix_alpha_edges_rgba` for straight alpha and normal maps |
| `r3d.load_manifest_dir(gl, base_dir, manifest_rel)` | Loads GLB assets from `manifest.json` (`id >= 0`), honoring explicit `doubleSided` fields |
| `r3d.load_manifest_dir_with(gl, base_dir, manifest_rel, default_ds)` | Same manifest loader with a fallback `DoubleSidedMode` (`.Off`, `.Gltf`, `.Always`) matching `bootGame({ assetOptions })` |
| `r.execute(gl, cmd, cmd_len, data, data_len, [idx,] target_fbo)` | Runs the command stream into swapchain `0` or an offscreen FBO |
| `r.execute_with_audio(..., audio_tx)` | Runs graphics and dispatches `CMD_AUDIO_EVENTS`, `CMD_AUDIO_LOOPS`, and `CMD_AUDIO_MUTE` to `gota.audio_out` |

## Shared `shaders/*.glsl` Hooks and Headless Validation

Store custom GLSL ES 3.00 hooks once in `shaders/` and load the same files on both targets:

| File | Native field (`ShaderHooks`) | Browser key (`bootGame`) |
| :--- | :--- | :--- |
| `world_custom.glsl` | `world_custom_fs` | `worldCustomFs` |
| `glb_pre_sample.glsl` | `glb_pre_sample_fs` | `glbPreSampleFs` |
| `glb_custom.glsl` | `glb_custom_fs` | `glbCustomFs` |
| `post_pbr.glsl` | `post_pbr_hook` | `postPbrHook` |
| `post_process.glsl` | `post_process_fs` | `postProcessFs` |
| `sprite2d_custom.glsl` | `sprite2d_custom_fs` | `sprite2dCustomFs` |

On native, call `ShaderHooks.load_dir(std.path.join(web_dir, "shaders"))?`; missing files default to empty strings. In `web/main.js`, pass `shadersDir: 'shaders'` (or explicit `shaderUrls`) to `bootGame`.

Verify custom GLSL inside `blood test` without opening a window:

```blood
let hooks = gota.native_host.ShaderHooks.load_dir("web/shaders")?
gota.native_host.validate_shader_hooks_3d(hooks)?
gota.native_host.validate_shader_hooks_2d(hooks)?
```

## Input (`InputBridge`) and HiDPI Windows

`InputBridge` maps `gota.window.Event` slices into `gota.input.InputState` and `gota.ui.UiPointer`:

- Call `bridge.begin_frame()` before `bridge.apply_events(events.view_of())`.
- `apply_events` ignores `MOD_CTRL | MOD_ALT | MOD_SUPER` chords on game scancodes (matching `web/shell.js`), clears all held buttons on focus loss, and tracks `right_down` / `right_pressed` / `right_released` alongside `middle_down` / `middle_pressed` / `middle_released`.
- `keysym_to_ascii(keycode, mods) -> u8` converts X11/XKB printable and numpad keysyms into ASCII (`32..126`), returning `0` for non-printable keys or Ctrl/Alt/Super chords.
- On Wayland, `gota.window.Window` binds `wl_output.scale`, `wl_surface.preferred_buffer_scale`, and optional `wp_fractional_scale_v1` + `wp_viewporter`, keeping `Window.scale()`, `Window.fb_width()`, `Window.fb_height()`, and pointer coordinates aligned with physical framebuffer pixels.

## Audio (`gota.audio_out`)

Run `gota.audio_out.run_audio_worker(cfg, rx)` on a background `std.tasks` task and send `AudioCmd.LoadClip` messages over a channel sink.

- `decode_wav(bytes, target_sample_rate)` decodes PCM8, PCM16, IEEE float32, and IMA-ADPCM (`0x0011`, mono and stereo, ~4:1 smaller than PCM16) and resamples cleanly to `target_sample_rate`.
- `encode_wav_ima_adpcm(sample_rate, stereo_samples, stereo)` encodes IMA-ADPCM WAV files that play natively in both browsers and `gota.audio_out`.
- `load_audio_file(path)` decodes `.wav` files directly at `DEFAULT_SAMPLE_RATE` (`48000`) and automatically falls back to a sibling `.wav` when handed a `.mp3` path.

## Opt-In Launcher Utilities (`host_util.blood`)

`pkg/native_host/host_util.blood` removes repeated native runner boilerplate:

- `HostCli.parse(args)` parses `--display`, `--audio`, `--width`, `--height`, `--frames`, `--dump-png`, `--assets`, `--vsync`, `--no-vsync`, `--host`, `--join <CODE>`, `+connect_lobby <CODE>`, `--port <N>`, `--name <NAME>`, and `--help`, automatically disabling vsync when `--frames` runs without an explicit vsync flag.
- `resolve_asset_dir(marker_rel, candidates)` returns the first candidate directory containing `marker_rel`, falling back to `GOTA_ASSET_DIR`.
- `load_wav_cues(base_dir, rel_paths, tx)` loads 1-indexed audio cue paths via `load_audio_file` (skipping empty strings) and posts `AudioCmd.LoadClip` to `tx`.
- `dump_framebuffer_png(gl, fbo, width, height, out_path)` reads RGBA pixels, flips rows top-down, creates parent directories, and writes a `0644` PNG.
- `xdg_state_path(app_name, file_name)` resolves `$XDG_STATE_HOME/<app_name>/<file_name>` (or `$HOME/.local/state/<app_name>/<file_name>`) and creates the directory.

## Native Networking (`NetTransport`) and Clipboard

- `NetTransport.new_lan(LanConfig)` implements `gota.net`'s `NetInbox`/`NetOutbox` contract over non-blocking Blood `std.sys.Net` TCP (reliable) and UDP (unreliable) sockets with compact `GOTA-XXXXXXXXXX` room codes, `HOST:PORT` parsing, heartbeat RTT measurement, and clean host-disconnect detection.
- `transport.flush_with_window(outbox, mut win)` routes `CopyToClipboard` and `RequestClipboard` through `Window.set_clipboard` / `Window.get_clipboard` (X11 `CLIPBOARD` selection via `libX11.so.6` or in-memory buffer on Headless/Wayland).
- See [docs/api-net.md](api-net.md) for the complete multiplayer bus, wire codecs, loopback harness, and Steam Lobbies / Steam Networking Sockets integration seam.
