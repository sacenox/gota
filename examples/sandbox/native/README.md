# Gota Native Sandbox (`gota_native_sandbox`)

Native desktop launcher running `examples/sandbox/game` (`gota_sandbox`, `caps: []`) with its custom `world_custom_fs` droplet shader hook, SDF font atlas, and click audio cue on Wayland, X11, or headless EGL.

## Build and Run

```sh
blood build gota_native_sandbox.main --release -o build/native_sandbox
./build/native_sandbox
./build/native_sandbox --display headless --audio null --frames 60 --dump-png build/native-sandbox.png
```

## Controls

- Left-drag: orbit camera
- Right-drag: pan camera
- Mouse wheel: zoom camera
- Click or `Space`: pulse droplet and play click cue
- Arrow keys: step orbit camera
- `R`: reset camera
- `M`: toggle audio mute
- `Esc`: quit
