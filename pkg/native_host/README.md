# `gota.native_host`

Native Linux 2D, UI, post-process, and audio `CmdWriter` executor for `gota` games.

## Architecture

`gota.native_host` executes the exact binary command stream (`cmd_buf`, `data_buf`) produced by pure `caps: []` `gota` packages (`gota.render`, `gota.sprite`, `gota.camera`, `gota.font`, `gota.ui`, `gota.audio`) on top of `gota.window`, `gota.gl`, and `gota.audio_out`.

## Supported Opcodes

- `CMD_CLEAR`, `CMD_CAMERA_2D`, `CMD_LIGHT2D_AMBIENT`, `CMD_POINT_LIGHTS_2D`
- `CMD_SPRITE_BATCH` (premultiplied color, straight-alpha normal maps, `FLIP_H`/`FLIP_V`/`TRANSPOSE` normal flipping, ground shadow pre-pass, emissive/additive blending, pixel snap)
- `CMD_POST_PROCESS` (half-resolution bloom extract + blur + composite), `CMD_POST_GRADE`, and `POST_2D` vignette/grain/chromatic split
- `CMD_UI_QUADS`, `CMD_UI_SPRITES` (SDF fonts, textured RGBA, 9-slice, `UI_FLAG_MULTIPLY`)
- `CMD_AUDIO_EVENTS`, `CMD_AUDIO_LOOPS`, `CMD_AUDIO_MUTE` routed to `gota.audio_out`

## Modules

- `png.blood`: pure-Blood PNG decoder (`std.compress.deflate.inflate_zlib`), RGBA PNG encoder, CPU premultiplied alpha, and row flip helpers
- `shaders.blood`: verbatim `#version 300 es` shaders matching `web/gpu.js`
- `executor.blood`: `Renderer2D` FBO/bloom/sprite/UI pipeline and audio command dispatcher
- `input_bridge.blood`: `InputBridge` mapping `gota.window.Event` into `gota.input.InputState` and `gota.ui.UiPointer`
