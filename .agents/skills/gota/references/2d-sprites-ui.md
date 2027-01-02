# 2D Sprites, Alpha Hygiene, SDF Fonts, and `gota.ui`

Build all 2D worlds, sprite animations, tilemaps, and HUDs inside pure `caps: []` Blood using `gota.sprite`, `gota.font`, and `gota.ui`. Never build HTML/CSS DOM gameplay overlays or Python PIL atlas scripts.

## Sprite Sheet Alpha Hygiene

Cutout halos ruin 2D art under bilinear filtering and mipmapping. Follow this pipeline strictly when rendering or generating 2D sprite sheets:

1. Author sprites on a pure `#FFFFFF` white background at `2048x2048` atlas resolution with smooth analytical anti-aliasing, then extract smooth continuous alpha from the white matte in Blood (recovering unmatted foreground RGB and continuous coverage `a` from distance to `#FFFFFF`) before saving transparent RGBA PNGs.
2. Never use `#00FF00` chroma-green backgrounds and never apply binary alpha erosion. Chroma keys leave green/cyan outlines on subpixel edges, and binary erosion destroys thin ink lines.
3. Keep default premultiplied alpha uploads for color sprite atlases and UI sheets. Both `web/gpu.js` (`createImageBitmap({ premultiplyAlpha: 'premultiply' })`) and `Renderer2D.upload_texture_png` composite premultiplied RGBA with `ONE, ONE_MINUS_SRC_ALPHA`, preventing dark or colored edge fringes across mip levels.
4. For tangent-space 2D normal atlases, set `normal: true` in `bootGame({ textures })` (or `premultiply_alpha: false, fix_alpha_edges: true` on native). That keeps straight-alpha XYZ channels intact and runs `fixAlphaEdgesPixels` / `fix_alpha_edges_rgba` to bleed opaque neighbor colors into transparent pixels.

```js
bootGame({
  wasmUrl: 'my_2d_game.wasm',
  ffiPrefix: 'game',
  mode2d: true,
  fontUrl: 'textures/font-sdf.png',
  textures: [
    { id: 1, url: 'textures/sprites.png' },
    { id: 2, url: 'textures/sprites-normal.png', normal: true },
    { id: 3, url: 'textures/tiles.png', filter: 'nearest', wrap: 'clamp' },
  ],
});
```

Texture slot `0` stays reserved for untextured solid quads and the R8 SDF font atlas. User textures occupy slots `1..31`.

## 2D World Pass (`gota.camera.Camera2D` + `gota.sprite`)

Pass `mode2d: true` in `bootGame` so 3D shadow maps skip binding on `CMD_CLEAR` and 2D post-processing activates when no 3D draw commands emit.

- Camera setup: `Camera2D.new(x, y, cfg)` supports exponential follow, bounded aim look-ahead, trauma shake (`add_trauma`), directional kick (`push`), `zoom_punch`, and `pixel_snap`. Emit via `cam.emit(mut w, mut cmd, mut data, virtual_w, virtual_h)`.
- Coordinate spaces: `emit_camera_2d(cx, cy, zoom, rot, vw, vh)` places `(cx, cy)` at the viewport center with `+X` right and `+Y` down, whereas `gota.ui` and `emit_ui_quads` use top-left `(0, 0)` framebuffer pixel coordinates (`+X` right, `+Y` down). At `zoom == 1.0`, `rot == 0.0`, `vw == fb_w`, `vh == fb_h`, world `(wx, wy)` maps to `ui_x = wx - cx + fb_w * 0.5`, `ui_y = wy - cy + fb_h * 0.5`.
- Drift-free aiming: map physical canvas pointer coordinates into virtual 2D viewports with `cam.screen_to_world_virtual(sx, sy, vp_w, vp_h, virt_w, virt_h)`.
- 2.5D lighting: emit `emit_light2d_ambient(mut cmd, mut data, r, g, b, intensity, vignette, grain, chromatic_split)` and `emit_point_lights_2d(mut cmd, mut data, lights, count)` (up to `32` `PointLight2D` entries with `z_height` and normal-atlas `dot(N, L)`).

### `SpriteBatch`, `Tilemap2D`, `Anim2D`, and `DecalRing2D`

| Type | Capacity & Key Operations |
| :--- | :--- |
| `SpriteBatch` | `MAX_SPRITES = 2048`. Call `clear`, `push(item)`, `sort`, `flush(mut w, mut cmd, mut data)`. Use `sort_key_layer_y(layer, y)` and `SpriteItem.with_flip(flip_h, flip_v)` |
| `Tilemap2D` | `MAX_TILEMAP_CELLS = 4096`. Call `reset` (in-place, avoids stack copy), `set`, `emit_visible`. Pack orientation via `tile_pack` (`TILE_FLIP_H/V`, `TILE_ROT_90/180/270`), autotile with `autotile_mask4`/`autotile_mask8` and `autotile4_shape_xform`, and prevent tile bleeding with `TileAtlasDesc.uv_inset` (`half_texel_inset`) |
| `Anim2D` | `Anim2D.new(frame_count, fps, mode)` with `ANIM_LOOP`, `ANIM_ONESHOT`, or `ANIM_PINGPONG`; advance with `step(dt)` and read `uv_rect(cols, rows, first_cell)` |
| `DecalRing2D` | `MAX_DECALS_2D = 256` persistent ground marks; `push` and `emit(mut batch, sort_key)` |

Useful sprite flags: `SPRITE_FLAG_SHADOW` (drawn in a dedicated ground-contact pre-pass so projectile shadows never overlap characters), `SPRITE_FLAG_EMISSIVE` (skip 2D lighting), `SPRITE_FLAG_ADDITIVE` (glow), `SPRITE_FLAG_PIXEL_SNAP` (framebuffer pixel snap), and `SPRITE_FLAG_FLIP_H/V/TRANSPOSE` (transforms tangent-space normals accurately).

### 2D Physics (`gota.physics`)

Use `TileGrid2D` (`TILE_EMPTY`, `TILE_SOLID`, `TILE_HALF_WALL`, `TILE_CHASM`, `TILE_SLIP`, `TILE_HAZARD`), axis-separated `move_and_slide_aabb`, `raycast_grid_2d`, `sweep_circle_vs_grid` anti-tunneling CCD, `SpatialHash2D` (`clear`/`reset`/`insert`/`query_circle`), and `HitstopClock`.

## SDF Fonts (`gota.font_gen` + `gota.font`)

Generate R8 SDF font atlases and Blood metric tables with `gota.font_gen` (run from a `gota` checkout, passing external game paths). Default flags (`--cell 48 --em 34 --spread 2.5`) pass `--strict` out of the box on standard bold system fonts:

```bash
blood run gota.font_gen.main -- --ttf assets/font.ttf --out-png web/textures/font-sdf.png --out-blood game/font_data.blood --namespace my_game --const FONT_ATLAS --strict
```

- `--strict` prints the exact failing glyph codepoints, worst peak value (threshold `180`), and a concrete `--cell`/`--em`/`--spread` suggestion to stderr before exiting non-zero.
- Both output files write with `0644` permissions.
- Center labels optically inside boxes with `atlas.text_y_centered(rect_y, rect_h, size_px)` (uses measured `cap_height_ratio` rather than raw em-box height) and measure width via `text_width_str` / `text_width_bytes`.
- Emit straight text with `emit_text` + `emit_ui_quads(mut cmd, gota.font.FONT_TEX_ID, count, off)` and rotated text with `emit_text_rot` + `emit_ui_sprites(mut cmd, gota.font.FONT_TEX_ID, gota.render.UI_FLAG_NONE, count, off)`.

## Immediate-Mode UI (`gota.ui`) & Input Contracts

Compose HUDs and menus directly in Blood using pixel-space `UiRect` combinators (`inset`, `inset_xy`, `split_top`, `split_bottom`, `split_left`, `split_right`, `grid_cell`, `align_center`, `contains`):

- Interactive widgets: `draw_button` (`hovered`, `held`, `clicked`), `draw_slider`, `draw_slider_captured` (pass persistent `@repr(C)` `UiDragState` for off-rect slider dragging), and `draw_toggle` (uses `UiTheme.toggle_off_text`; `ToggleResult.value` returns the next value, `!value` when `changed == true`).
- Pointer edges: `UiPointer.{pressed, released, right_pressed, right_released, middle_pressed, middle_released}` represent one-frame edges; the game owns and clears them at the end of `step` (or calls `InputBridge.begin_frame()` on native).
- Jump consumption: `InputState.consume_jump()` requires `step_timers(dt, grounded)` to arm coyote time; call `InputState.consume_jump_pressed()` for direct jump-press consumption without coyote timers.
- Compound HUD batching: `draw_banner_toast`, `draw_segmented_bar`, `draw_minimap_grid`, `draw_button`, `draw_slider`, and `draw_toggle` emit `CMD_UI_QUADS` internally. Finish and emit any open manual `push_solid_quad` / `emit_text` batch before calling a compound widget, or call compound widgets before opening a manual batch.
- Same-frame widget hit ordering: `gota.ui` draw calls execute after `SpriteBatch.flush` so UI overlays render above the world. When clicking a button or slider must affect same-frame 2D lights, sprites, or VFX, compute the `UiRect` layout early and pre-check `rect.contains(ptr.x, ptr.y)` with `ptr.pressed` before emitting world passes, then draw the widget in the UI pass.
- Text entry without DOM inputs: embed `@repr(C)` `gota.ui.TextInputState` (`TextInputState.new()` or `TextInputState.for_room_code()`), feed keyboard events to `handle_key`, paste clipboard text via `paste_str` / `paste_bytes`, check `take_submitted()`, and draw with `render_text_input`.
- Ink-on-paper multiply blending: pass `gota.render.UI_FLAG_MULTIPLY` (`1`) to `emit_ui_sprites` for fringe-free dark overlays over bright textured backgrounds.

## Minimal 2D Frame & HUD Pattern

With `mode2d: true`, emit `emit_clear`, `Camera2D.emit`, lighting, and `SpriteBatch.flush`, then emit `gota.ui` / `gota.font` calls (the first `emit_ui_quads` or `emit_ui_sprites` auto-triggers 2D post-composite):

```blood
w.emit_clear(mut cmd, mut data, 0.08, 0.10, 0.14, 1.0)
s.cam.emit(mut w, mut cmd, mut data, 640.0, 360.0)
w.emit_light2d_ambient(mut cmd, mut data, 0.85, 0.88, 0.95, 0.8, 0.15, 0.02, 0.0)
s.batch.clear()
let hero = gota.sprite.EMPTY_SPRITE_ITEM
hero.x = s.px
hero.y = s.py
hero.w = 32.0
hero.h = 32.0
hero.tex_id = 1
hero.flags = gota.render.SPRITE_FLAG_SHADOW | gota.render.SPRITE_FLAG_PIXEL_SNAP
hero.sort_key = gota.sprite.sort_key_layer_y(1, s.py)
let _ = s.batch.push(hero.with_flip(s.facing_left, false))
s.batch.sort()
let _ = s.batch.flush(mut w, mut cmd, mut data)

let hud_rect = gota.ui.rect(20.0, 20.0, 220.0, 44.0)
let btn = gota.ui.draw_button(mut w, mut cmd, mut data, FONT_ATLAS, hud_rect, "PLAY", 18.0, ptr, gota.ui.DEFAULT_UI_THEME)
let ty = FONT_ATLAS.text_y_centered(hud_rect.y, hud_rect.h, 18.0)
let q_off = w.data_len
let q_cnt = gota.font.emit_text(FONT_ATLAS, mut w, mut data, "SCORE 120", 260.0, ty, gota.font.TextStyle.with_shadow(18.0, 1.0, 1.0, 1.0, 1.0))
w.emit_ui_quads(mut cmd, gota.font.FONT_TEX_ID, q_cnt, q_off)
```

Keep `SpriteBatch`, `Tilemap2D`, `Camera2D`, `UiDragState`, and `TextInputState` directly inside `@repr(C)` `State` so every frame runs with zero heap allocations.
