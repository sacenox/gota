# `gota.gl`

Standalone Linux EGL 1.5 + OpenGL ES 3.0 and Windows 11 WGL OpenGL 3.3 Core loader in Blood (`0.0.30`) with zero link-time third-party GPU library dependencies.

## Architecture

- Linux: loads `libEGL.so.1`, `libGLESv2.so.2`, and `libwayland-egl.so.1` at runtime via `dlopen`, resolves GLES 3.0 entry points via `eglGetProcAddress` with `dlsym` fallback, and invokes them through Blood `@indirect fn`.
- Windows 11 (`x86_64-pc-windows-msvc`): loads `opengl32.dll` (honoring `GOTA_OPENGL_DLL`, exe-local Mesa, and non-`System32` `PATH` DLLs for VM/CI runs), creates an OpenGL 3.3 Core context via `wglCreateContextAttribsARB`, controls vsync via `wglSwapIntervalEXT`, supports `NativeSurface.Headless` via a hidden Win32 window, and translates `#version 300 es` shaders to `#version 330 core` automatically inside `Gl.compile_shader`.

Architecture draws inspiration from Godot Engine's unified `EGLManager` (`drivers/egl/egl_manager.{h,cpp}`) and runtime `so_wrap` design (`godotengine/godot`, MIT License).

## Public API

- `GlContext.create(target: gota.window.NativeSurface, width, height, vsync)`: creates an EGL 1.5 + GLES 3.0 context on Wayland, X11, or Headless Linux, or a WGL OpenGL 3.3 Core context on Win32 or Headless Windows 11
- `GlContext`: `egl_vendor`, `egl_version`, `has_surface`, `set_vsync`, `resize_surface`, `swap_buffers`, `destroy`
- `Gl`: 100+ dynamic GL entry points covering shaders, programs, uniforms, buffers, vertex arrays, 2D/3D/cubemap and compressed textures (`compressed_tex_image_2d`, `tex_storage_3d`, `tex_sub_image_3d`, `tex_image_2d_rgba32f`, `GL_TEXTURE_CUBE_MAP_SEAMLESS`, `query_max_anisotropy`), sampler objects, framebuffers (`copy_tex_sub_image_2d`, `blit_framebuffer`, `invalidate_framebuffer`), renderbuffers, state control (`color_mask`), instanced draw calls, and pixel readback
- Helpers: `compile_shader`, `link_program`, `translate_glsl_es300_to_330_core`, `get_gl_string`, `renderer_info`, `read_pixels_rgba`, `check_error`, `has_extension`, `supports_s3tc`, `supports_s3tc_srgb`, `supports_rgtc`, `query_max_anisotropy`
- `GlError`: structured failure variants for missing libraries, missing symbols, EGL/WGL errors, shader/program logs, incomplete framebuffers, and GL runtime errors
