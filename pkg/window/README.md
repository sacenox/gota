# `gota.window`

Standalone native Linux and Windows 11 window, display mode, clipboard, and input package in Blood (`0.0.30`) with zero link-time third-party display dependencies.

## Architecture

- Linux: loads `libX11.so.6`, `libXi.so.6`, `libwayland-client.so.0`, `libwayland-egl.so.1`, and `libxkbcommon.so.0` at runtime through `dlopen` and `dlsym`, invoking resolved entry points through Blood `@indirect fn`.
- Windows 11 (`x86_64-pc-windows-msvc`): links only `kernel32` at build time and loads `user32.dll` and `gdi32.dll` at runtime through `LoadLibraryA` and `GetProcAddress`, supporting Per-Monitor-V2 DPI scaling, `WM_INPUT` raw mouse capture, `DisplayMode` transitions, cursor shapes, and UTF-16 clipboard access.

Architecture draws inspiration from Godot Engine's `DisplayServer` and `so_wrap` runtime loader design (`godotengine/godot`, MIT License).

## Public API

- `WindowDesc { title, width, height, resizable, vsync, backend, display_mode }`
- `DisplayBackend`: `.Auto`, `.Wayland`, `.X11`, `.Win32`, `.Headless` (`BLOOD_DISPLAY` overrides `.Auto`; on Linux `.Auto` checks `WAYLAND_DISPLAY`, then `DISPLAY`, then `.Headless`; on Windows `.Auto` selects `.Win32`)
- `DisplayMode`: `.Windowed`, `.Borderless`, `.Fullscreen` (`win.display_mode()`, `win.set_display_mode(mode)`)
- `MouseMode`: `.Visible`, `.Hidden`, `.Captured`
- `CursorShape`: `.Default`, `.Pointer`, `.Grabbing`
- `NativeSurface`: `.Wayland { display, surface, egl_window }`, `.X11 { display, window }`, `.Win32 { hwnd, hdc }`, `.Headless`
- `Event`: `Resize`, `CloseRequested`, `KeyDown`, `KeyUp`, `MouseMove`, `MouseDelta`, `MouseButton`, `MouseWheel`, `Focus`
- `Window`: `open`, `poll_events`, `native_surface`, `backend`, `display_mode`, `set_display_mode`, `width`, `height`, `fb_width`, `fb_height`, `scale`, `vsync`, `mouse_mode`, `set_mouse_mode`, `cursor_shape`, `set_cursor_shape`, `get_clipboard`, `set_clipboard`, `set_title`, `should_close`, `request_close`, `close`
- `DynLib` and `Dl`: runtime shared-library loader and symbol resolver
- `WindowError`: structured failure variants for missing libraries, missing symbols, display connection failures, window creation failures, unsupported backends, and invalid state
