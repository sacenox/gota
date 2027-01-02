# Native Desktop Host Reference (`pkg/native_host`)

`gota.native_host` executes the binary `CmdWriter` command stream (`cmd`, `data`, `idx`) produced by pure `caps: []` Blood games on Linux and Windows through `gota.window`, `gota.gl`, `gota.gltf`, and `gota.audio_out`.

- Linux: native binaries link only `libc.so.6`, `libm`, and `ld-linux` at build time and load Wayland, X11, EGL, GLES 3.0, PipeWire/PulseAudio, and ALSA shared libraries through `dlopen` at runtime.
- Windows (`x86_64-pc-windows-msvc`): native binaries link only standard Windows `kernel32` at build time and load `user32.dll`, `gdi32.dll`, `opengl32.dll`, and `ole32.dll` at runtime through `LoadLibraryA` and `GetProcAddress`. Zero third-party DLLs or ANGLE binaries ship alongside the `.exe`.

## Dual-Target Workspace Layout

Blood `0.0.30` restricts `std.Unsafe` in `.Git` dependencies, so native launchers vendor `pkg/{window,gl,audio_out,native_host}` under `native/vendor/gota/` while the game simulation package keeps `caps: []` and imports pure runtime packages from git tags.

Sync the four native packages into `native/vendor/gota/`, exclude `*_tests.blood` so external workspace `blood test` runs cleanly without `gota` repo fixtures, rewrite `native_host/package.blood`'s seven pure `caps: []` dependencies (`gota.render`, `gota.gltf`, `gota.math`, `gota.input`, `gota.ui`, `gota.net`, `gota.rig`) to portable `.Git` refs (`--tag`, `--branch`, `--rev`, or `HEAD` rev by default; pass `--local-paths` only inside a shared monorepo workspace), and write `native/vendor/gota/gota-native.json` with `0644` permissions:

```bash
./scripts/sync-native.sh /path/to/my_game --tag v0.13.0
```

Sync the browser shell files (`audio.js`, `glb.js`, `gpu.js`, `net.js`, `shell.js`) with `0644` permissions (`--tag`, `--branch`, or `--rev`):

```bash
./scripts/sync-web.sh /path/to/my_game/web --tag v0.13.0
```

To scaffold a complete external dual-target workspace (`workspace.blood`, `game/`, `native/`, `web/`, `scripts/build.sh`, plus synced vendor packages) in one command:

```bash
./scripts/new-project.sh /path/to/my_game --3d --tag v0.13.0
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

In `native/package.blood`, declare `ffi: Ffi {}`, capabilities `[.Env, .Fs, .Net, .Stdio, .Scheduler]`, and `allow_ffi: true` on `my_game` (when `game/package.blood` declares `ffi: Ffi { symbols: ["game_*"] }`) as well as `gota.window`, `gota.gl`, `gota.audio_out`, and `gota.native_host`:

```blood
Package {
    name: "my_game_native"
    src: "."
    entry: "my_game_native.main"
    caps: [.Env, .Fs, .Net, .Stdio, .Scheduler]
    ffi: Ffi {}
    deps: [
        Dep { name: "my_game", caps: [], allow_ffi: true }
        Dep { name: "gota.render", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.13.0", path: "pkg/render" }, caps: [] }
        Dep { name: "gota.net", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.13.0", path: "pkg/net" }, caps: [] }
        Dep { name: "gota.window", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.gl", caps: [.Env], allow_ffi: true }
        Dep { name: "gota.audio_out", caps: [.Fs, .Scheduler], allow_ffi: true }
        Dep { name: "gota.native_host", caps: [.Env, .Fs, .Net, .Scheduler], allow_ffi: true }
    ]
}
```

Open `std.Unsafe` and the host services inside `main` with `provide { std.Unsafe, std.sys.Host, std.tasks.PoolTasks, gota.window.Dl, gota.window.WindowSys, gota.gl.GlSys, gota.audio_out.AudioSys } { ... }`.

### Building on Linux and Windows

On Linux:

```bash
blood pkg lock && blood check && blood build my_game_native.main --release -o build/my_game_native
```

On Windows (with LLVM and MSVC Build Tools configured per Blood's `docs/windows-bootstrap.md`):

```powershell
blood pkg lock
blood check
blood build my_game_native.main --release -o build\my_game_native.exe
```

To build all five in-repo Windows `.exe` demos (`native_triangle.exe`, `native_2d.exe`, `native_3d.exe`, `native_sandbox.exe`, and `native_coop_lobby.exe`) in one command on Windows:

```powershell
pwsh -NoProfile -File scripts\build-windows.ps1 -OutDir build
```

On Windows systems with NVIDIA, AMD, or Intel GPUs, `gota.gl` loads the system `opengl32.dll` directly. On VMs or CI runners without a hardware OpenGL ICD, either copy Mesa's `opengl32.dll` (and its gallium DLLs) beside the `.exe`, prepend the Mesa directory to `PATH`, or set `GOTA_OPENGL_DLL=C:\path\to\opengl32.dll`; `gota.gl` loads that DLL with `LOAD_WITH_ALTERED_SEARCH_PATH`.

To verify Windows codegen from Linux without linking, emit LLVM IR for `windows-x64`:

```bash
blood build my_game_native.main --target windows-x64 --emit ir -o build/win-ir
```

## Dual-Target `State.new()` and `State.init()` Convention

On WebAssembly, `web/shell.js` allocates zeroed linear memory via `blood_alloc` and invokes `${ffiPrefix}_init(mut s)`. On native desktop targets, small `State` structs live on the stack via `State.new()`, while multi-MB `State` structs allocate zeroed heap memory safely via `StateBox<T: std.Copy + std.Storable>` (`pkg/native_host/state_box.blood`) to avoid Windows 1 MB / Linux 8 MB stack overflows. Annotate `State` with `@repr(C)` and `@derive(Copy)` so `StateBox.alloc_zeroed<my_game.State>()` satisfies the `T: std.Copy + std.Storable` bound:

```blood
@repr(C)
@derive(Copy)
pub struct State { ... }

let state = gota.native_host.StateBox.alloc_zeroed<my_game.State>()
defer state.free()
state.init(|mut s| { s.init() })
let written = state.with_mut(|mut s| {
    my_game.game_step(mut s, dt, w, h, mut cmd, mut data, mut idx)
})
```

`alloc_zeroed_state<T>()` and `free_state(move box)` wrap the same methods. Browser builds call `game_init`, native binaries call `State.new()` or `StateBox.alloc_zeroed<State>()`, and both targets share identical starting state with zero duplicated field lists.

## Renderers (`Renderer2D` and `Renderer3D`) and WGL OpenGL 3.3 Core

Create either renderer on an active `gota.gl.Gl` context and call `destroy(gl)` on shutdown:

| Call | Purpose |
| :--- | :--- |
| `Renderer2D.create(gl, w, h)` / `create_with_shaders(gl, w, h, hooks)` | Compiles 2D sprite, normal-map lighting, shadow pre-pass, bloom, post, and UI pipelines |
| `Renderer3D.create(gl, w, h)` / `create_with_shaders(gl, w, h, hooks)` | Compiles 3D PBR (clearcoat, specular AA, backlit SSS, 4-layer triplanar terrain splat, up to 8 spot lights), instanced GPU skinning (`CMD_DRAW_SKINNED_INSTANCED`, `RGBA32F` `uBoneTex` on unit `7`), 2048px directional shadow cascades, lazy 1024px 2x2 spot shadow atlas, volumetric spot cones, contact shadows, depth-buffer SSR, projected world decals, `MASK` cutout shadow, skybox, bloom, camera motion blur, outline, post, and UI pipelines |
| `r.resize(gl, w, h)` | Rebuilds scene and half-resolution bloom FBOs and releases lazy full-res SSR targets when framebuffer dimensions change |
| `r.upload_texture_png(gl, tex_id, bytes, opts)` | Decodes PNG or baseline JPEG via `decode_image`; honors `opts.clamp` (`true` default -> `CLAMP_TO_EDGE`, `false` -> `REPEAT`) and `opts.mipmaps` (`false` default; auto-enabled with anisotropic filtering on non-nearest repeat textures) across `Rgba8`, `SdfR8`, and `MaskR8`; `TextureOptions { normal: true }` disables premultiplication and enables `fix_alpha_edges_rgba` automatically, while SDF fonts use `TextureOptions { format: .SdfR8, premultiply_alpha: false }` |
| `r3d.load_manifest_dir(gl, base_dir, manifest_rel)` | Loads GLB assets and optional `"lods"` chains (up to `MAX_ASSET_LODS = 4`) from `manifest.json` (`id` `0..127`; `0` works independently of texture slot `0`) atomically, cleaning up staged GPU resources on error and honoring explicit `doubleSided` fields |
| `r3d.set_asset_lods(gl, asset_id, move lods)` | Installs sorted `Vec<AssetLodGpu>` distance tiers on `Renderer3D`, disposing replaced or out-of-range LOD GPU resources; drives automatic horizontal-XZ LOD switching across `CMD_DRAW_ASSET`, `CMD_DRAW_ASSET_INSTANCED`, `CMD_DRAW_ASSET_INSTANCED_EXT`, and `CMD_DRAW_CACHED_INSTANCES` while keeping explicit `lod_asset_id` override precedence |
| `upload_ktx2_texture(gl, bytes, force_software)` | Decodes embedded `image/ktx2` (`BC1_UNORM`, `BC1_SRGB`, `BC3_UNORM`, `BC3_SRGB`, `BC5_UNORM`) and uploads directly via `gota.gl.Gl.compressed_tex_image_2d` when S3TC/S3TC_SRGB/RGTC support exists, falling back to pure-Blood `gota.gltf.decode_bcn_level_rgba`; `shaders_3d.blood` reconstructs BC5 normal Z automatically in `perturbNormal` |
| `r3d.load_manifest_dir_with(gl, base_dir, manifest_rel, default_ds)` | Same manifest loader with a fallback `DoubleSidedMode` (`.Off`, `.Gltf`, `.Always`) matching `bootGame({ assetOptions })` |
| `r3d.load_manifest_dir_host(gl, base_dir, manifest_rel, default_ds = .Off)` | Wraps `load_manifest_dir_with` IO, glTF, and host errors into `HostUtilError` via `wrap_manifest_error` |
| `parse_asset_manifest_full` / `load_manifest_rigs` | Parses `{ assets, rigs, skipped }`, validates expected asset IDs (`validate_manifest_expected_ids`, `summarize_manifest_load`), and loads `.grig` entries into `Vec<LoadedManifestRig>` (`{ id, path, rig }`) while deduplicating paths and rejecting duplicate rig IDs |
| `r.execute(gl, cmd, cmd_len, data, data_len, [idx,] target_fbo)` | Runs the command stream into swapchain `0` or an offscreen FBO (`data_len` accepts the full backing buffer length `data.len()`) |
| `r.execute_with_audio(..., audio_tx)` | Runs graphics and dispatches `CMD_AUDIO_EVENTS`, `CMD_AUDIO_LOOPS`, and `CMD_AUDIO_MUTE` to `gota.audio_out` |

On Windows, `gota.gl.GlContext.create` initializes WGL through `opengl32.dll`, upgrades the context to OpenGL 3.3 Core via `wglCreateContextAttribsARB`, controls vsync via `wglSwapIntervalEXT`, and supports `NativeSurface.Headless` via a hidden Win32 window for offscreen FBO rendering. Inside `Gl.compile_shader`, desktop GL contexts automatically run `translate_glsl_es300_to_330_core` (`#version 300 es` to `#version 330 core`, stripping `precision highp/mediump/lowp ...;` lines while preserving line counts), so all engine shaders and custom `ShaderHooks` compile unchanged on Windows WGL.

## Shared `shaders/*.glsl` Hooks and Headless Validation

Store custom GLSL ES 3.00 hooks once in `shaders/` and load the same files on WebAssembly, Linux, and Windows:

| File | Native field (`ShaderHooks`) | Browser key (`bootGame`) |
| :--- | :--- | :--- |
| `world_custom.glsl` | `world_custom_fs` | `worldCustomFs` |
| `glb_pre_sample.glsl` | `glb_pre_sample_fs` | `glbPreSampleFs` |
| `glb_custom.glsl` | `glb_custom_fs` | `glbCustomFs` |
| `post_pbr.glsl` | `post_pbr_hook` | `postPbrHook` |
| `post_process.glsl` | `post_process_fs` | `postProcessFs` |
| `sprite2d_custom.glsl` | `sprite2d_custom_fs` | `sprite2dCustomFs` |

On native, call `ShaderHooks.load_dir(std.path.join(web_dir, "shaders"))?`; missing files default to empty strings. In `web/main.js`, pass `shadersDir: 'shaders'` (or explicit `shaderUrls`) to `bootGame`.

Verify custom GLSL inside `blood test` without opening a window, or validate directly on an existing active GL context without creating a temporary headless context:

```blood
let hooks = gota.native_host.ShaderHooks.load_dir("web/shaders")?
gota.native_host.validate_shader_hooks_3d(hooks)?
gota.native_host.validate_shader_hooks_2d(hooks)?
gota.native_host.validate_shader_hooks_3d_current_ctx(ctx.gl, hooks)?
gota.native_host.validate_shader_hooks_2d_current_ctx(ctx.gl, hooks)?
```

`load_and_validate_shader_hooks_{2d,3d}_current_ctx(dir, gl)` combine directory loading and active-context validation into `Result<ShaderHooks, str>`, and `parse_shader_validate_cli` / `run_shader_validate_cli(args)` provide a ready-made CLI validator (`<shaders-dir> [--2d|--3d|--all]`) that reuses a single headless context.

Both `validate_shader_hooks_3d` (which compiles world, instanced world, static/instanced/skinned/skinned-instanced GLB, and post shaders) and `validate_shader_hooks_2d` save and restore any active Linux EGL or Windows WGL context via `GlContext.save_current()` and `SavedGlContext.restore(...)` without terminating a shared EGL display, so calling them while a window or offscreen renderer context remains active leaves the caller's context intact (`GlContext.make_current()` also rebinds any context explicitly).

## Window Decorations, Display Modes, Input, and HiDPI

`gota.window` supports `DisplayMode { Windowed, Borderless, Fullscreen }` across Wayland, X11, Win32, and Headless:

- Set `WindowDesc { display_mode: .Windowed, .. }` on open (defaults to `.Windowed`).
- Query or toggle modes at runtime with `win.display_mode()` and `win.set_display_mode(mode)`.
- Wayland: binds `zxdg_decoration_manager_v1` and requests `SERVER_SIDE` decorations for `.Windowed`, `CLIENT_SIDE` for `.Borderless`, and `xdg_toplevel.set_fullscreen` / `unset_fullscreen` for `.Fullscreen`. Binds `wl_output.scale`, `wl_surface.preferred_buffer_scale`, and optional `wp_fractional_scale_v1` + `wp_viewporter` for HiDPI scaling.
- X11: uses standard WM borders for `.Windowed`, `_MOTIF_WM_HINTS` borderless (`flags = 2, decorations = 0`) for `.Borderless`, and `_NET_WM_STATE_FULLSCREEN` client messages for `.Fullscreen`.
- Win32: uses `WS_OVERLAPPEDWINDOW` for `.Windowed`, `WS_POPUP` for `.Borderless`, and monitor-rect `WS_POPUP` (`GetMonitorInfoW`) for `.Fullscreen`. Enables `DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2` with `WM_DPICHANGED`, `WM_INPUT` raw relative mouse capture (`RegisterRawInputDevices` + `ClipCursor` + `ShowCursor`), `IDC_ARROW`/`IDC_HAND`/`IDC_SIZEALL` cursors, and UTF-16 clipboard access.

`InputBridge` maps `gota.window.Event` slices into `gota.input.InputState` and `gota.ui.UiPointer`:

- Call `bridge.begin_frame()` before `bridge.apply_events(events.view_of())`.
- Call `bridge.sync_into(mut state.input)` before `state.step(...)` to copy held state and drain one-frame look deltas and queued edges without risking stuck inputs; call `bridge.commit_from(state.input)` if syncing timer state back to `bridge.input`.
- `apply_events` ignores `MOD_ALT | MOD_SUPER` chords on game scancodes (matching `web/shell.js`), maps shifted digit keysyms (`!@#$%^&*()`) back to `KEY_0..KEY_9`, forwards printable ASCII keys into `InputState.on_ascii_key` (clearing both shifted and unshifted keys cleanly on `KeyUp` even while Ctrl/Alt/Super stay held), clears all held buttons on focus loss, and populates `UiPointer.{right_down, right_pressed, right_released, middle_down, middle_pressed, middle_released}` alongside `InputBridge.{right_*, middle_*}`.
- On X11, `X11State.open` calls `XkbSetDetectableAutoRepeat` when available so held keys do not emit synthetic `KeyUp`/`KeyDown` bounce pairs.
- `keysym_to_ascii(keycode, mods) -> u8` converts printable and numpad keysyms into ASCII (`32..126`), returning `0` for non-printable keys or Ctrl/Alt/Super chords.

## Audio (`gota.audio_out`)

Run `gota.audio_out.run_audio_worker(cfg, rx)` on a background `std.tasks` task and send `AudioCmd.LoadClip` messages over a channel sink. On Linux, `.Auto` selects PulseAudio/PipeWire then ALSA; on Windows, `.Auto` selects shared-mode event-driven WASAPI via `ole32.dll` (`IAudioClient` + `IAudioRenderClient`); both fall back cleanly to `.Null`.

- `decode_wav(bytes, target_sample_rate)` decodes PCM8, PCM16, IEEE float32, and IMA-ADPCM (`0x0011`, mono and stereo, ~4:1 smaller than PCM16) and resamples cleanly to `target_sample_rate`.
- `Mixer` implements per-voice 1-pole lowpass filtering (`cutoff_hz` from 5-float audio events/loops, `Mixer.set_loop_cutoff`, `Mixer.loop_cutoff`), click-free priority voice stealing with short crossfades, and dirty-checked loop updates.
- For offline WAV synthesis and compression, use pure `caps: []` `gota.audio.{encode_wav_pcm16, encode_wav_ima_adpcm, encode_wav_ima_adpcm_mono}` (with `align_ima_adpcm_loop_frames` / `align_ima_adpcm_loop_sample_rate` for click-free 505-frame block-aligned loops); generated IMA-ADPCM WAVs decode identically in `web/audio.js` and `gota.audio_out.decode_wav`.
- `load_audio_file(path)` decodes `.wav` files directly at their native sample rate (the `Mixer` resamples to the active device rate at playback) and falls back automatically to a sibling `.wav` when handed a `.mp3` path.

## Recommended Launcher Pattern & Utilities (`host_util.blood`)

Use `pkg/native_host/host_util.blood` as the primary launcher pattern (see `examples/native_2d/main.blood` and `scripts/new-project.sh`) to eliminate linear `Channel` scope errors and multi-arm `catch` matrices:

- `parse_host_cli(args)` wraps `HostCli.parse(args)` (`--display`, `--windowed`, `--borderless`, `--fullscreen`, `--mode`, `--audio`, `--width`, `--height`, `--frames`, `--dump-png`, `--dump-every`, `--frames-dir`, `--stats-json`, `--assets`, `--vsync`, `--no-vsync`, `--host`, `--join`, `+connect_lobby`, `--port`, `--name`, `--help`) into a single `HostUtilError`, automatically disabling vsync when `--frames` runs without an explicit vsync flag. Pair `--dump-every K`, `--frames-dir DIR`, and `--stats-json PATH` with `should_dump_frame(cli, frame_idx)`, `format_frame_stats_json(frame_idx, elapsed_ms, fps, w, h)`, and `format_frame_stats_json_ext(..., assets_loaded, audio_clips, audio_frames_mixed)` for deterministic native sequence capture and JSON frame telemetry.
- `validate_buffer_caps(host_cmd, host_data, host_idx, game_cmd, game_data, game_idx)` and `validate_host_buffer_caps(host: HostBufferCaps, game: HostBufferCaps)` verify at boot that native backing vectors meet or exceed `game_cmd_capacity()`, `game_data_capacity()`, and `game_idx_capacity()`. Call `validate_shader_hooks_3d_current_ctx` / `validate_shader_hooks_2d_current_ctx` alongside buffer validation on boot to surface GLSL hook errors immediately.
- `parse_host_cli_ext(args) -> HostCliExt` (and `HostCli.parse_ext(args)`) parses the same standard host flags while collecting unknown game-specific flags (and anything after `--`) into `ext.extra_args`. Read custom options with `extra_flag_value(ext.extra_args.view_of(), "--shot") -> Option<str>` (supports `--flag VALUE` and `--flag=VALUE`) and `has_extra_flag(ext.extra_args.view_of(), "--debug") -> bool`.
- `preload_wav_cues(base_dir, rel_paths) -> Vec<PreloadedClip>` decodes 1-indexed audio cues BEFORE opening the linear `Channel`, and non-failing `send_preloaded_cues(tx, move clips)` posts them inside `Channel.with_receiver` without requiring `?` inside the linear channel closure.
- `format_window_error`, `format_gl_error`, `format_audio_error`, `format_host_error`, `format_gltf_error`, and `wrap_manifest_error` format every native error variant into a single concise string so `run_app` collapses errors into `HostUtilError` and `main()` needs only two `catch` arms.
- Inside `Channel.with_receiver`, wrap fallible loop steps (`ctx.resize_surface`, `dump_framebuffer_png`, `ctx.swap_buffers`) with `match (try ...)` into `Option<...>` variables and re-fail after `Channel.release(move ch)`.
- `resolve_asset_dir(marker_rel, candidates)` returns the first candidate directory containing `marker_rel`, falling back to `GOTA_ASSET_DIR`.
- `dump_framebuffer_png(gl, fbo, width, height, out_path)` reads RGBA pixels via `glReadPixels(GL_RGBA, GL_UNSIGNED_BYTE)`, flips rows top-down, creates parent directories, and writes a `0644` PNG. Both native PNG dumps and `web/shell.js` `readPixelsPng()` encode display-referred sRGB bytes from `postComposite` without an extra transfer curve, so web-vs-native parity QA compares renderer output rather than browser compositor color management (use `scripts/shots.sh --readback` for the web readback path).
- `xdg_state_path(app_name, file_name)` resolves `%LOCALAPPDATA%\<app_name>\<file_name>` on Windows (falling back to `%APPDATA%` or `%USERPROFILE%\AppData\Local`) and `$XDG_STATE_HOME/<app_name>/<file_name>` (or `$HOME/.local/state/<app_name>/<file_name>`) on Linux, creating the directory.

## Native Networking (`NetTransport`) and Clipboard

- `NetTransport.new_lan(LanConfig)` implements `gota.net`'s `NetInbox`/`NetOutbox` contract over non-blocking Blood `std.sys.Net` TCP (reliable) and UDP (unreliable) sockets with compact `GOTA-XXXXXXXXXX` room codes, `HOST:PORT` parsing, heartbeat RTT measurement, and clean host-disconnect detection.
- `transport.flush_with_window(outbox, mut win)` routes `CopyToClipboard` and `RequestClipboard` through `Window.set_clipboard` / `Window.get_clipboard` (Win32 `CF_UNICODETEXT` on Windows, X11 `CLIPBOARD` selection via `libX11.so.6`, or in-memory buffer on Headless/Wayland).
- See [docs/api-net.md](api-net.md) for the complete multiplayer bus, wire codecs, loopback harness, and Steam Lobbies / Steam Networking Sockets integration seam.
