# `examples/native_2d`

Native Linux and Windows 11 2D showcase exercising pure `caps: []` `gota` packages (`gota.render`, `gota.sprite`, `gota.camera`, `gota.font`, `gota.ui`, `gota.audio`) through `gota.native_host`, `gota.window`, `gota.gl`, and `gota.audio_out`.

Renders a normal-mapped tiled dungeon arena with `FLIP_H`/`FLIP_V`/`TRANSPOSE` normal flipping, hopping sprites with ground shadows, five dynamic colored 2D point lights, half-resolution bloom and post-grading, textured 9-slice UI panels, SDF text, and synthesized WAV audio mixed on a background `PoolTasks` thread.

## Build and Run

Linux:

```sh
blood build gota_native_2d.main --release -o build/native_2d
./build/native_2d --display wayland --audio auto --frames 120 --dump-png build/native-2d.png
./build/native_2d --display x11 --audio null --frames 120
./build/native_2d --display headless --audio null --frames 60
```

Windows 11:

```powershell
pwsh -NoProfile -File scripts\build-windows.ps1 -OutDir build
.\build\native_2d.exe --display win32 --audio wasapi --frames 120 --dump-png build\native-2d-win32.png
```

## Controls

- `WASD` / arrow keys: move the sentinel sprite
- `Space`: trigger crystal chime SFX
- `M`: toggle audio mute
- `ESC`: quit
