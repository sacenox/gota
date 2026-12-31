# `gota.gl`

Standalone EGL 1.5 and OpenGL ES 3.0 loader in Blood (`0.0.28`) with zero link-time GPU library dependencies.

## Architecture

`gota.gl` loads `libEGL.so.1`, `libGLESv2.so.2`, and `libwayland-egl.so.1` strictly at runtime via `dlopen`, resolves GLES 3.0 entry points via `eglGetProcAddress` with `dlsym` fallback, and invokes them through Blood `@indirect fn`.

Architecture draws inspiration from Godot Engine's unified `EGLManager` (`drivers/egl/egl_manager.{h,cpp}`) and runtime `so_wrap` design (`godotengine/godot`, MIT License).

## Public API

- `GlContext.create(target: gota.window.NativeSurface, width, height, vsync)`: creates an EGL 1.5 + GLES 3.0 context on Wayland (`EGL_PLATFORM_WAYLAND_KHR`), X11 (`EGL_PLATFORM_X11_KHR`), or Headless (`EGL_PLATFORM_SURFACELESS_MESA`)
- `GlContext`: `egl_vendor`, `egl_version`, `has_surface`, `set_vsync`, `resize_surface`, `swap_buffers`, `destroy`
- `Gl`: 90+ dynamic GLES 3.0 entry points covering shaders, programs, uniforms, buffers, vertex arrays, textures, framebuffers, renderbuffers, state control, instanced draw calls, and pixel readback
- Helpers: `compile_shader`, `link_program`, `get_gl_string`, `renderer_info`, `read_pixels_rgba`, `check_error`
- `GlError`: structured failure variants for missing libraries, missing symbols, EGL errors, shader/program logs, incomplete framebuffers, and GL runtime errors
