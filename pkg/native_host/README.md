# `gota.native_host`

Native Linux and Windows 11 2D, 3D PBR, UI, post-process, networking, and audio `CmdWriter` executor for `gota` games.

## Architecture

`gota.native_host` executes the exact binary command stream (`cmd_buf`, `data_buf`, `idx_buf`) emitted by pure `caps: []` `gota` packages (`gota.render`, `gota.sprite`, `gota.camera`, `gota.font`, `gota.ui`, `gota.audio`, `gota.net`) on top of `gota.window`, `gota.gl`, `gota.gltf`, and `gota.audio_out`. On Windows 11, `gota.gl` translates `#version 300 es` shaders to `#version 330 core` automatically for WGL OpenGL 3.3 Core.

## Supported Opcodes

- 2D: `CMD_CLEAR`, `CMD_CAMERA_2D`, `CMD_LIGHT2D_AMBIENT`, `CMD_POINT_LIGHTS_2D`, `CMD_SPRITE_BATCH` (premultiplied color, straight-alpha normal maps, `FLIP_H`/`FLIP_V`/`TRANSPOSE` normal flipping, ground shadows, emissive/additive blending, pixel snap)
- 3D: `CMD_SHADOW_PASS` (2048px shadow map + `MASK` cutout shadows), `CMD_CLEAR_DEPTH`, `CMD_CAMERA` (exponential fog + combined exposure), `CMD_SKYBOX`, `CMD_ENVIRONMENT` (128px 5-mip GGX-prefiltered procedural IBL cubemap + Lagarde/de Rousiers specular AO), `CMD_LIGHTS`, `CMD_POINT_LIGHTS`, `CMD_SSAO` (half-res horizon occlusion + bilateral blur), `CMD_OUTLINE_CONFIG`, `CMD_UPLOAD_MESH`, `CMD_WORLD_BIND_TEX`, `CMD_DRAW_MESH`, `CMD_DRAW_ASSET` (static, skinned, exported `TANGENT` + 8x anisotropy, `OPAQUE`, `MASK`, `BLEND`, `KHR_materials_transmission`), `CMD_DRAW_ASSET_INSTANCED`
- Post & UI: `CMD_TONEMAP` (ACES, Blender AgX, Khronos PBR Neutral), `CMD_POST_PROCESS` (5-mip Jimenez progressive bloom pyramid + FXAA + selected tonemapper + Sobel outlines), `CMD_POST_GRADE`, `CMD_UI_QUADS`, `CMD_UI_SPRITES` (SDF fonts, textured RGBA, 9-slice, `UI_FLAG_MULTIPLY`)
- Audio: `CMD_AUDIO_EVENTS`, `CMD_AUDIO_LOOPS`, `CMD_AUDIO_MUTE` routed to `gota.audio_out`

## Modules

- `png.blood`: pure-Blood PNG decoder (`std.compress.deflate.inflate_zlib`), RGBA PNG encoder, CPU premultiplied alpha, `fix_alpha_edges_rgba`, and row flip helpers
- `jpeg.blood`: pure-Blood baseline 8-bit JPEG (`SOF0`) decoder (`decode_jpeg`, supporting 4:4:4, 4:2:2, 4:2:0 YCbCr, grayscale, DRI restart intervals, Huffman, dequantization, integer IDCT, RGBA8 output) and unified `decode_image` PNG/JPEG header dispatcher
- `shaders.blood`: shared `#version 300 es` 2D, bloom, and UI shaders matching `web/gpu.js`
- `shaders_3d.blood`: shared `#version 300 es` 3D PBR, IBL prefilter, SSAO, 5-mip bloom, shadow, cutout shadow, skybox, and composite shaders matching `web/gpu.js`
- `shader_hooks.blood`: `ShaderHooks` struct (`world_custom_fs`, `glb_pre_sample_fs`, `glb_custom_fs`, `post_pbr_hook`, `post_process_fs`, `sprite2d_custom_fs`), `ShaderHooks.load_dir`, and headless GLSL validation (`validate_shader_hooks_3d` / `validate_shader_hooks_2d`)
- `assets.blood`: GLB 2.0 GPU uploader (`gota.gltf` -> GLES 3.0 / WGL 3.3 Core VAOs, `TANGENT`, and mipmapped anisotropic textures) and `manifest.json` loader
- `executor.blood`: `Renderer2D` (`create` / `create_with_shaders`) FBO/bloom/sprite/UI pipeline and audio command dispatcher
- `renderer_3d.blood`: `Renderer3D` (`create` / `create_with_shaders`) 3D shadow/IBL/SSAO/PBR/skybox/bloom/post/UI pipeline
- `input_bridge.blood`: `InputBridge` (`sync_into`, `commit_from`, `keysym_to_ascii`) mapping `gota.window.Event` into `gota.input.InputState` (including `pressed_mask`) and `gota.ui.UiPointer`
- `host_util.blood`: `HostCli` / `parse_host_cli` (including `DisplayMode` and networking flags), `preload_wav_cues` / `send_preloaded_cues`, `format_*_error`, `resolve_asset_dir`, `dump_framebuffer_png`, and cross-platform `xdg_state_path` (`$XDG_STATE_HOME` / `%LOCALAPPDATA%`)
- `net_transport.blood`: pure-Blood `NetTransport` implementing `gota.net` `NetInbox`/`NetOutbox` over non-blocking POSIX/Winsock2 TCP + UDP sockets with `GOTA-XXXXXXXXXX` room codes, RTT heartbeats, and clipboard routing
