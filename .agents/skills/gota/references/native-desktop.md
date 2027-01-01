# Native Desktop Builds (Linux & Windows 11) and Shared Shaders

`gota.native_host` executes the exact `CmdWriter` stream produced by pure `caps: []` Blood games on Linux (Wayland, X11, Headless) and Windows 11 (`x86_64-pc-windows-msvc`) with zero third-party link-time dependencies.

## Vendoring Native Packages (`scripts/sync-native.sh`)

Blood `0.0.29` forbids `std.Unsafe` inside `.Git` dependencies. External game workspaces keep pure `caps: []` packages (`gota.math`, `gota.render`, `gota.net`, etc.) on `.Git` tags and vendor the four FFI host packages (`window`, `gl`, `audio_out`, `native_host`) locally under `native/vendor/gota/`:

```bash
./scripts/sync-native.sh /path/to/my_game --tag v0.10.0
./scripts/sync-web.sh /path/to/my_game/web --tag v0.10.0
```

`sync-native.sh` handles four critical steps automatically:

1. Copies `pkg/{window,gl,audio_out,native_host}` into `<dest>/native/vendor/gota/` with `0644` file permissions.
2. Deletes `*_tests.blood`, `*_spec.blood`, and `tests.blood` inside the vendored copy so external `blood test` runs cleanly without `gota` repo test fixtures.
3. Rewrites `native/vendor/gota/native_host/package.blood` so its six pure `caps: []` dependencies point at `--tag` (or local `.Path` when omitting `--tag`).
4. Stamps `native/vendor/gota/gota-native.json` with the synced version and commit.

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
        Dep { name: "my_game", caps: [] }
        Dep { name: "gota.render", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.10.0", path: "pkg/render" }, caps: [] }
        Dep { name: "gota.net", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.10.0", path: "pkg/net" }, caps: [] }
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

## Linux Runtime Stack, Display Modes, and `HostCli`

Linux binaries link only `libc.so.6`, `libm`, and `ld-linux`, loading Wayland, X11, EGL 1.5, GLES 3.0, PipeWire/PulseAudio, and ALSA at runtime via `dlopen`.

- Display modes: set `WindowDesc { display_mode: .Windowed, .. }` (`.Windowed`, `.Borderless`, `.Fullscreen`) and toggle live via `win.set_display_mode(mode)`. Wayland handles `zxdg_decoration_manager_v1` and HiDPI fractional scaling (`win.fb_width()`, `win.fb_height()`, `win.scale()`); X11 handles `_MOTIF_WM_HINTS` and `_NET_WM_STATE_FULLSCREEN`.
- `HostCli.parse(args)` supports `--display auto|wayland|x11|win32|headless`, `--windowed`, `--borderless`, `--fullscreen`, `--mode windowed|borderless|fullscreen`, `--audio auto|pulse|alsa|wasapi|null`, `--width`, `--height`, `--frames`, `--dump-png`, `--assets`, `--vsync`, `--no-vsync`, `--host`, `--join <CODE>`, `+connect_lobby <CODE>`, `--port <N>`, and `--name <NAME>`.
- `InputBridge`: call `bridge.begin_frame()` then `bridge.apply_events(events.view_of())` to populate `gota.input.InputState` and `gota.ui.UiPointer` with Ctrl/Alt/Super scancode guards, right/middle buttons, and `keysym_to_ascii(keycode, mods)`.
- Render loop skeleton: open with `Window.open(desc)?`, create GL via `GlContext.create(win.native_surface(), fb_w, fb_h, win.vsync())?`, build `Renderer3D.create_with_shaders(ctx.gl, fb_w, fb_h, hooks)?` (or `Renderer2D`), then each frame call `win.poll_events(mut evs)`, `state.step(...)`, `r3d.execute_with_audio(ctx.gl, cmd, cmd_len, data, data_len, idx, idx_len, target_fbo, audio_tx)`, and `ctx.swap_buffers()?`.
- Helpers in `host_util.blood`: `resolve_asset_dir`, `load_wav_cues`, `dump_framebuffer_png`, and `xdg_state_path` (`$XDG_STATE_HOME` on Linux, `%LOCALAPPDATA%` on Windows).

## Windows 11 (`Win32` / `WGL` / `WASAPI`)

Windows binaries link only `kernel32` and runtime-load `user32.dll`, `gdi32.dll`, `opengl32.dll`, and `ole32.dll` (zero third-party DLLs or ANGLE binaries).

- WGL OpenGL 3.3 Core: `GlContext.create` upgrades to 3.3 Core via `wglCreateContextAttribsARB`, controls vsync via `wglSwapIntervalEXT`, enables seamless cubemap filtering (`GL_TEXTURE_CUBE_MAP_SEAMLESS`), queries up to 8x anisotropic filtering (`Gl.query_max_anisotropy`), and supports `NativeSurface.Headless` via a hidden Win32 window.
- Automatic shader translation: `Gl.compile_shader` runs `translate_glsl_es300_to_330_core` on desktop GL, rewriting `#version 300 es` to `#version 330 core` and stripping `precision` qualifiers while preserving line numbers. Engine shaders and custom `ShaderHooks` compile unchanged.
- OpenGL ICD lookup: hardware NVIDIA/AMD/Intel machines load system `opengl32.dll` directly. On headless VMs or CI runners without a hardware ICD, drop Mesa `opengl32.dll` next to the `.exe`, add its directory to `PATH`, or set `GOTA_OPENGL_DLL=C:\path\to\opengl32.dll` (`LoadLibraryExA` with `LOAD_WITH_ALTERED_SEARCH_PATH`).
- Win32 windowing and audio: supports `DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2`, `WM_INPUT` raw mouse capture, UTF-16 clipboard, and shared-mode event-driven WASAPI (`--audio wasapi` or `auto`).

### Build & Cross-Check Commands

```bash
blood pkg lock && blood check && blood build my_game_native.main --release -o build/my_game_native
blood build my_game_native.main --target windows-x64 --emit ir -o build/win-ir
```

On Windows PowerShell (with LLVM and MSVC Build Tools configured; run `scripts\build-windows.ps1` inside a `gota` checkout to build all five built-in Windows demos):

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

Load on browser with `bootGame({ shadersDir: 'shaders' })` (parallel fetch, skips `404`) and on native with `ShaderHooks.load_dir(dir)?` passed to `Renderer3D.create_with_shaders` or `Renderer2D.create_with_shaders`.

Validate custom GLSL inside `blood test` without opening a window:

```blood
let hooks = gota.native_host.ShaderHooks.load_dir("web/shaders")?
gota.native_host.validate_shader_hooks_3d(hooks)?
gota.native_host.validate_shader_hooks_2d(hooks)?
```
