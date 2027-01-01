# `examples/native_triangle`

Native Linux (EGL 1.5 + OpenGL ES 3.0) and Windows 11 (WGL OpenGL 3.3 Core) visual verification app for `gota.window` and `gota.gl`.

Renders an animated, faceted crimson crystal triangle using shared `#version 300 es` shaders across Wayland, X11, Win32, and Headless backends without third-party link-time display or GPU dependencies.

## Build and Run

Linux:

```sh
blood build gota_native_triangle.main --release -o build/native_triangle
./build/native_triangle --display headless --frames 60 --dump-png build/native-triangle-headless.png
./build/native_triangle --display x11 --frames 120 --dump-png build/native-triangle-x11.png
./build/native_triangle --display wayland --frames 120 --dump-png build/native-triangle-wayland.png
```

Windows 11:

```powershell
pwsh -NoProfile -File scripts\build-windows.ps1 -OutDir build
.\build\native_triangle.exe --display win32 --frames 120 --dump-png build\native-triangle-win32.png
```

## Controls

- `ESC`: quit
- `Tab`: toggle `.Captured` FPS pointer lock and tilt the crystal with relative mouse motion
- Window resize: dynamically resizes the surface and GL viewport
