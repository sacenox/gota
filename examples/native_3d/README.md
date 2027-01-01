# `examples/native_3d`

Native Linux and Windows 11 3D FPS app running `examples/fps_starter`'s exact pure `caps: []` `gota_fps_starter` scene through `gota.native_host` (`Renderer3D`), `gota.window`, `gota.gl`, `gota.gltf`, and `gota.audio_out`.

## Build & Run

Linux:

```bash
blood build gota_native_3d.main --release -o build/native_3d
./build/native_3d --display wayland --audio auto --width 1920 --height 1080 --frames 120 --dump-png build/native-3d.png
./build/native_3d --display x11 --audio null --width 1920 --height 1080 --frames 120
./build/native_3d --display headless --audio null --width 1920 --height 1080 --frames 60
```

Windows 11:

```powershell
pwsh -NoProfile -File scripts\build-windows.ps1 -OutDir build
.\build\native_3d.exe --display win32 --audio wasapi --width 1920 --height 1080 --frames 120 --dump-png build\native-3d-win32.png
```

## Controls

- `WASD`: move
- Click or `Tab`: capture/release pointer for FPS mouse look
- `E`: toggle overcast / sunset skybox and environment
- `F`: toggle exponential fog
- `G`: toggle color grading
- `O`: toggle half-res SSAO ground contact shadows
- `M`: cycle tonemapper (ACES, Blender AgX, Khronos PBR Neutral)
- `T`: teleport between origin and `x = 20` point lights
- `1` / `2` / `3`: set camera exposure (`0.35`, `1.0`, `2.6`)
- `R`: reset state
- `ESC`: release captured pointer, or quit when visible
