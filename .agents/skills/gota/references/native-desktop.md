# Native Desktop Builds (Linux & Windows 11) and Shared Shaders

`gota.native_host` executes the exact `CmdWriter` stream produced by pure `caps: []` Blood games on Linux (Wayland, X11, Headless) and Windows 11 (`x86_64-pc-windows-msvc`) with zero third-party link-time dependencies.

## Vendoring Native Packages (`scripts/sync-native.sh` & `scripts/new-project.sh`)

Blood `0.0.30` forbids `std.Unsafe` inside `.Git` dependencies. External game workspaces keep pure `caps: []` packages (`gota.math`, `gota.render`, `gota.net`, etc.) on `.Git` refs and vendor the four FFI host packages (`window`, `gl`, `audio_out`, `native_host`) locally under `native/vendor/gota/`. Start fresh projects with `./scripts/new-project.sh <dest> [--2d|--3d] --tag v0.13.0`, or sync existing projects:

```bash
./scripts/sync-native.sh /path/to/my_game --tag v0.13.0
./scripts/sync-web.sh /path/to/my_game/web --tag v0.13.0
```

Both sync scripts accept `--tag <vX.Y.Z>`, `--branch <name>`, or `--rev <sha>`. When syncing from an untagged local checkout, `sync-native.sh` emits portable `.Git { rev: "<HEAD>" }` dependencies by default (pass `--local-paths` only inside a shared monorepo workspace). Run `blood pkg lock` inside your game repo after updating `.Git` dependencies.

`sync-native.sh` copies `pkg/{window,gl,audio_out,native_host}` with `0644` permissions, removes `*_tests.blood`/`*_spec.blood`/`tests.blood`, rewrites `native_host/package.blood`'s seven pure `caps: []` dependencies (`render`, `gltf`, `math`, `input`, `ui`, `net`, `rig`) to match the chosen git ref, and stamps `native/vendor/gota/gota-native.json`.

## Workspace & Package Manifests

Root `workspace.blood`:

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

Native runner `native/package.blood`:

```blood
Package {
    name: "my_game_native"
    src: "."
    entry: "my_game_native.main"
    caps: [.Env, .Fs, .Net, .Scheduler, .Stdio]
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

Provide host services once inside `main`:

```blood
provide {
    std.Unsafe, std.sys.Host, std.tasks.PoolTasks,
    gota.window.Dl, gota.window.WindowSys, gota.gl.GlSys, gota.audio_out.AudioSys,
} { ... }
```

## Recommended Launcher Pattern (`HostCli` + `preload_wav_cues` + `format_*_error`)

Linux binaries link only `libc.so.6`, `libm`, and `ld-linux`, loading Wayland, X11, EGL 1.5, GLES 3.0, PipeWire/PulseAudio, and ALSA via `dlopen`. Follow this primary launcher pattern (modeled in `examples/native_2d/main.blood` and `scripts/new-project.sh`) to avoid linear `Channel` scope errors and verbose `catch` matrices:

1. Parse arguments via `parse_host_cli(args.view_of())?` (wraps `HostCli.parse` into a single `HostUtilError`, covering `--display`, `--windowed`/`--borderless`/`--fullscreen`/`--mode`, `--audio`, `--width`, `--height`, `--frames`, `--dump-png`, `--dump-every`, `--frames-dir`, `--stats-json`, `--assets`, `--vsync`/`--no-vsync`, `--host`, `--join`, `+connect_lobby`, `--port`, `--name`). Use `should_dump_frame(cli, frame_idx)`, `format_frame_stats_json(...)`, and `format_frame_stats_json_ext(..., assets_loaded, audio_clips, audio_frames_mixed)` for deterministic native sequence capture. When a game accepts custom flags alongside host flags, call `parse_host_cli_ext(args.view_of())?` and inspect `ext.extra_args` via `extra_flag_value(ext.extra_args.view_of(), "--shot")` and `has_extra_flag(ext.extra_args.view_of(), "--debug")`.
2. Heap-allocate multi-MB `@repr(C)` `@derive(Copy)` `State` structs via `StateBox.alloc_zeroed<State>()` (`T: std.Copy + std.Storable`, `defer state.free()`, `state.init(|mut s| { s.init() })`, `state.with_mut(|mut s| { ... })`) to prevent Windows 1 MB / Linux 8 MB stack overflows. Validate host backing vector capacities against game exports via `validate_buffer_caps` / `validate_host_buffer_caps`, load manifest assets with `r3d.load_manifest_dir_host(ctx.gl, asset_dir, "assets/manifest.json")` and `.grig` rigs via `parse_asset_manifest_full` + `load_manifest_rigs`, and validate custom `ShaderHooks` on boot using `validate_shader_hooks_{2d,3d}_current_ctx(ctx.gl, hooks)?`.
3. Decode audio clips before opening the linear audio channel: call `let clips = preload_wav_cues(asset_dir, cue_paths)?`, then open `std.sync.Channel.with_receiver(ch) { rx => scope { let worker = fork { ... }; let _ = send_preloaded_cues(tx, move clips); ... } }` so no `?` executes inside the linear channel closure.
4. Convert `WindowError`, `GlError`, `AudioError`, `HostError`, and `GltfError` with `format_window_error`, `format_gl_error`, `format_audio_error`, `format_host_error`, `format_gltf_error`, and `wrap_manifest_error` into `HostUtilError`, leaving only two `catch` arms in `main()`.
5. Inside the frame loop, call `bridge.begin_frame()`, `bridge.apply_events(events.view_of())`, and `bridge.sync_into(mut state.input)` (automatically drains one-frame look deltas, queued edges, generic ASCII presses, and `UiPointer` left/right/middle buttons; call `bridge.commit_from(state.input)` if syncing timers back). Wrap `ctx.resize_surface`, `dump_framebuffer_png`, and `ctx.swap_buffers` with `match (try ...)` inside the channel closure and re-fail stored errors after `Channel.release(move ch)`.
6. Execute commands via `r3d.execute_with_audio(ctx.gl, cmd.view_of(), written.to_u64(), data.view_of(), data.len(), idx.view_of(), target_fbo, tx)` (or `r2d.execute_with_audio` without `idx`); `data_len` accepts the full backing buffer length `data.len()`.
7. Native texture uploads (`upload_texture_png` / `upload_texture_pixels`): `TextureOptions { format: .Rgba8, nearest: false, clamp: true, srgb: false, normal: false, premultiply_alpha: true, fix_alpha_edges: false, flip_y: false, mipmaps: false }`. `clamp` defaults to `true` (`CLAMP_TO_EDGE`); set `clamp: false` explicitly for tiling terrain, road, or ocean textures (repeat non-nearest uploads enable mipmaps + anisotropic filtering automatically). Setting `normal: true` disables alpha premultiplication and enables `fix_alpha_edges` automatically; SDF fonts use `format: .SdfR8, premultiply_alpha: false`.
8. Display modes (`win.set_display_mode`), `resolve_asset_dir`, `dump_framebuffer_png`, and `xdg_state_path` (`$XDG_STATE_HOME` on Linux, `%LOCALAPPDATA%` on Windows) work identically across Wayland, X11, Win32, and Headless.

## Windows 11 (`Win32` / `WGL` / `WASAPI`)

Windows binaries link only `kernel32` and runtime-load `user32.dll`, `gdi32.dll`, `opengl32.dll`, and `ole32.dll` (zero third-party DLLs or ANGLE binaries).

- WGL OpenGL 3.3 Core: `GlContext.create` upgrades to 3.3 Core via `wglCreateContextAttribsARB`, controls vsync via `wglSwapIntervalEXT`, enables cubemap edge filtering (`GL_TEXTURE_CUBE_MAP_SEAMLESS`), queries up to 8x anisotropic filtering (`Gl.query_max_anisotropy`), and supports `NativeSurface.Headless` via a hidden Win32 window.
- Automatic shader translation: `Gl.compile_shader` runs `translate_glsl_es300_to_330_core` on desktop GL, rewriting `#version 300 es` to `#version 330 core` and stripping `precision` qualifiers while preserving line numbers. Engine shaders and custom `ShaderHooks` compile unchanged.
- OpenGL ICD lookup: hardware NVIDIA/AMD/Intel machines load system `opengl32.dll` directly. On headless VMs or CI runners without a hardware ICD, drop Mesa `opengl32.dll` next to the `.exe`, add its directory to `PATH`, or set `GOTA_OPENGL_DLL=C:\path\to\opengl32.dll` (`LoadLibraryExA` with `LOAD_WITH_ALTERED_SEARCH_PATH`).
- Win32 windowing and audio: supports `DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2`, `WM_INPUT` raw mouse capture, UTF-16 clipboard, and shared-mode event-driven WASAPI (`--audio wasapi` or `auto`).

### Build & Cross-Check Commands

```bash
blood pkg lock && blood check && blood build my_game_native.main --release -o build/my_game_native
blood build my_game_native.main --target windows-x64 --emit ir -o build/win-ir
```

On Windows PowerShell (with LLVM and MSVC Build Tools configured; run `scripts\build-windows.ps1` inside a `gota` checkout to build all six built-in Windows demos):

```powershell
blood pkg lock
blood check
blood build my_game_native.main --release -o build\my_game_native.exe
pwsh -NoProfile -File scripts\build-windows.ps1 -OutDir build
```

Use `std.path.parent` (never hardcoded `"/"` splits) when constructing output paths in cross-platform tools and launchers.

## Shared `shaders/*.glsl` & Headless Validation

Author custom GLSL ES 3.00 snippets once under `web/shaders/` and load them on WebAssembly, Linux, and Windows:

| File | Native / Browser Key | GLSL Entry Signature |
| :--- | :--- | :--- |
| `world_custom.glsl` | `world_custom_fs` / `worldCustomFs` | `bool evalCustomWorldShading(int shadingId, vec3 worldPos, vec3 localPos, vec3 N, vec3 V, vec4 color, vec3 emissive, float time, out vec4 result)` |
| `glb_pre_sample.glsl` | `glb_pre_sample_fs` / `glbPreSampleFs` | `bool evalGlbPreSample(int shadingId, vec3 worldPos, vec3 localPos, vec3 N, vec2 uv, vec4 color, vec3 emissive, float time, float isSkinned, out vec4 result)` |
| `glb_custom.glsl` | `glb_custom_fs` / `glbCustomFs` | `bool evalCustomGlbShading(int shadingId, vec3 worldPos, vec3 localPos, vec3 N, vec3 V, vec3 albedo, float alpha, vec3 emissive, float ao, float metallic, float roughness, float time, float isSkinned, out vec4 result)` |
| `post_pbr.glsl` | `post_pbr_hook` / `postPbrHook` | `vec3 evalPostPbr(int shadingId, vec3 lit, vec3 worldPos, vec3 localPos, vec3 N, vec3 V, vec3 albedo, float ao, float metallic, float roughness, float shadow, float time, float isSkinned)` |
| `post_process.glsl` | `post_process_fs` / `postProcessFs` | `vec3 evalPostProcess(vec3 color, vec2 uv, float time, vec2 resolution)` |
| `sprite2d_custom.glsl` | `sprite2d_custom_fs` / `sprite2dCustomFs` | `vec4 evalCustomSprite2D(vec4 color, vec2 uv, vec3 worldPos, int flags, float flash)` |

Load on browser with zero `404` requests via `bootGame({ shaders: { post_process: 'shaders/post_process.glsl' } })`, `bootGame({ shadersDir: 'shaders', shaderFiles: ['post_process.glsl'] })`, or `bootGame({ manifestUrl: 'assets/manifest.json', shadersDir: 'shaders' })` with a `manifest.json` generated by `glb_tools gen-manifest`. Load on native with `ShaderHooks.load_dir(dir)?` passed to `Renderer3D.create_with_shaders` or `Renderer2D.create_with_shaders`.

Validate custom GLSL inside `blood test` without opening a window, or reuse an active context directly via `validate_shader_hooks_{2d,3d}_current_ctx(ctx.gl, hooks)` / `load_and_validate_shader_hooks_{2d,3d}_current_ctx(dir, ctx.gl)` (`validate_shader_hooks_{2d,3d}` save and restore any active EGL/WGL context via `GlContext.save_current()` / `SavedGlContext.restore()`):

```blood
let hooks = gota.native_host.ShaderHooks.load_dir("web/shaders")?
gota.native_host.validate_shader_hooks_3d(hooks)?
gota.native_host.validate_shader_hooks_2d(hooks)?
```

Shared `post_process.glsl` hooks can gate 3D-only uniforms (`uDepthTex`, `uSsaoTex`, `uInvViewProj`, `uKeyDirView`, `uCamForward`, `uSunScreenPos`) with `#ifdef GOTA_POST_3D` and 2D-specific code with `#ifdef GOTA_POST_2D`; both targets expose `uSceneTex`, `uBloomTex`, `uInvRes`, `uResolution`, `uTime`, `uExposure`, `uVignette`, `uPostParams`, `uPostGrade`, `uPostAnalog`, and `uCustomParams[4]`.
