# Quickstart: Minimal 3D Cube from Scratch

Create a game directory with `package.blood` and `my_game.blood`:

```blood
Package {
    name: "my_game"
    src: "."
    entry: "my_game"
    caps: []
    ffi: Ffi { symbols: ["game_*"] }
    deps: [
        Dep { name: "gota.math",   source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.12.0", path: "pkg/math" } }
        Dep { name: "gota.render", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.12.0", path: "pkg/render" } }
        Dep { name: "gota.camera", source: .Git { url: "https://github.com/sacenox/gota.git", tag: "v0.12.0", path: "pkg/camera" } }
    ]
}
```

```blood
namespace my_game

@repr(C)
pub struct State {
    pub cam: gota.camera.OrbitCamera
    pub elapsed: f32
    pub uploaded: u32
}

priv fn upload_cube(mut w: gota.render.CmdWriter, mut cmd: [u32], mut data: [f32], mut idx: [u32]) {
    let mb = gota.render.MeshBuilder.begin(w)
    let p0 = gota.math.vec3(-0.7, 0.0, -0.7)
    let p1 = gota.math.vec3(0.7, 0.0, -0.7)
    let p2 = gota.math.vec3(0.7, 0.0, 0.7)
    let p3 = gota.math.vec3(-0.7, 0.0, 0.7)
    let q0 = gota.math.vec3(-0.7, 1.4, -0.7)
    let q1 = gota.math.vec3(0.7, 1.4, -0.7)
    let q2 = gota.math.vec3(0.7, 1.4, 0.7)
    let q3 = gota.math.vec3(-0.7, 1.4, 0.7)
    let s = gota.render.SHADING_PBR
    mb.quad(mut w, mut data, mut idx, p1, p0, q0, q1, gota.math.vec3(0.0, 0.0, -1.0), 0.85, 0.14, 0.18, s)
    mb.quad(mut w, mut data, mut idx, p3, p2, q2, q3, gota.math.vec3(0.0, 0.0, 1.0), 0.85, 0.14, 0.18, s)
    mb.quad(mut w, mut data, mut idx, p0, p3, q3, q0, gota.math.vec3(-1.0, 0.0, 0.0), 0.72, 0.12, 0.16, s)
    mb.quad(mut w, mut data, mut idx, p2, p1, q1, q2, gota.math.vec3(1.0, 0.0, 0.0), 0.72, 0.12, 0.16, s)
    mb.quad(mut w, mut data, mut idx, q0, q3, q2, q1, gota.math.vec3(0.0, 1.0, 0.0), 0.94, 0.22, 0.24, s)
    mb.finish(mut w, mut cmd, 1)
}

@export("game_state_bytes")
pub fn state_bytes() -> u32 { std.mem.size_of<State>().to_u32() }
@export("game_cmd_capacity")
pub fn cmd_capacity() -> u32 { gota.render.CMD_CAPACITY }
@export("game_data_capacity")
pub fn data_capacity() -> u32 { gota.render.DATA_CAPACITY }
@export("game_idx_capacity")
pub fn idx_capacity() -> u32 { gota.render.IDX_CAPACITY }

@export("game_init")
pub fn init(mut s: State) {
    s.cam = gota.camera.OrbitCamera.new(gota.camera.default_orbit_config(gota.math.vec3(0.0, 0.7, 0.0), 6.5))
    s.elapsed = 0.0
    s.uploaded = 0
}

@export("game_reset_gpu_uploads")
pub fn reset_gpu_uploads(mut s: State) { s.uploaded = 0 }

@export("game_step")
pub fn step(mut s: State, dt: f32, width: u32, height: u32, mut cmd: [u32], mut data: [f32], mut idx: [u32]) -> u32 {
    s.elapsed += dt
    let _ = s.cam.step(dt, 0.0, 0.0, 0.0)
    let aspect = width.to_f32() / gota.math.maxf(height.to_f32(), 1.0)
    let cam = s.cam.compute(aspect)
    let key = gota.math.vec3(0.5, 0.8, 0.6).normalize()
    let w = gota.render.CmdWriter.new()
    if s.uploaded == 0 {
        upload_cube(mut w, mut cmd, mut data, mut idx)
        s.uploaded = 1
    }
    w.emit_clear(mut cmd, mut data, 0.04, 0.05, 0.08, 1.0)
    w.emit_camera(mut cmd, mut data, cam.view_proj, cam.position, s.elapsed, key, 0.22, 0.0, 1.0)
    w.emit_skybox(mut cmd, mut data, gota.math.vec3(0.10, 0.18, 0.34), gota.math.vec3(0.55, 0.66, 0.78), gota.math.vec3(0.08, 0.09, 0.12), key, gota.math.vec3(1.0, 0.92, 0.78), 0.35)
    let model = gota.math.mat4_rotation_y(s.elapsed * 0.9)
    w.emit_draw_mesh(mut cmd, mut data, 1, 0, model, 1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, gota.render.SHADING_PBR)
    w.emit_post_process(mut cmd, mut data, 0.95, 0.2, 0.15, 1.0)
    w.cmd_len.to_u32()
}
```

Add `web/main.js` with:

```js
import { bootGame } from './shell.js';

bootGame({ wasmUrl: 'my_game.wasm', ffiPrefix: 'game' });
```

Add `web/index.html`, fetch the `v0.12.0` shell files, compile, and serve:

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>My Gota Game</title>
<meta name="description" content="Minimal 3D cube built with Blood and Gota.">
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='M32 4C32 4 52 25 52 38C52 50 43 58 32 58C21 58 12 50 12 38C12 25 32 4 32 4Z' fill='%23c9121e'/%3E%3C/svg%3E">
<style>html,body,canvas{margin:0;width:100%;height:100%;display:block;overflow:hidden;background:#0c0e14}</style>
<canvas id="view"></canvas>
<p id="problem" role="alert" hidden></p>
<noscript><p>This game requires JavaScript and WebGL2.</p></noscript>
<script type="module" src="main.js"></script>
</html>
```

```bash
for f in audio.js glb.js gpu.js net.js shell.js; do curl -fsSL "https://raw.githubusercontent.com/sacenox/gota/v0.12.0/web/$f" -o "web/$f"; done
blood pkg lock && blood check
blood build my_game --release --opt 3 --lto full --emit cdylib --target wasm32-unknown-unknown -o web/my_game.wasm
python3 -m http.server 4190 --directory web
```

For a full dual-target WebAssembly + native Linux and Windows 11 workspace, run `scripts/new-project.sh <dest> --3d --tag v0.12.0` and read [docs/native-host.md](native-host.md).
