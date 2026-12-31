# `examples/native_triangle`

Native Linux EGL 1.5 + OpenGL ES 3.0 visual verification app for `gota.window` and `gota.gl`.

Renders an animated, faceted crimson crystal triangle using verbatim `#version 300 es` shaders across Wayland, X11, and Headless EGL backends without link-time display or GPU `.so` dependencies.

## Build and Run

```sh
blood build gota_native_triangle --release -o build/native_triangle
./build/native_triangle --display headless --frames 60 --dump-png build/native-phase1-headless.png
./build/native_triangle --display x11 --frames 120 --dump-png build/native-phase1-x11.png
./build/native_triangle --display wayland --frames 120 --dump-png build/native-phase1-wayland.png
```

## Controls

- `ESC`: quit
- `Tab`: toggle `.Captured` FPS pointer lock and tilt the crystal with relative mouse motion
- Window resize: dynamically resizes the EGL surface and GL viewport
