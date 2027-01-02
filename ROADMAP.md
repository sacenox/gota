# Gota Roadmap

Gota builds a modular 2D and 3D game engine in Blood (`wasm32-unknown-unknown` and native Linux and Windows 11). Runtime packages under `pkg/*` declare `caps: []` with zero frame-loop heap allocation, while `web/*.js` stays a thin zero-dependency WebGL2, Web Audio, and networking shell.

## Shipped (`v0.1.0` through `v0.13.0`)

`v0.13.0` targets Blood `0.0.30` and ships:

- 15 pure `caps: []` runtime packages (`math`, `render`, `sprite`, `font`, `ui`, `rig`, `camera`, `audio`, `physics`, `vfx`, `input`, `gltf`, `net`, `nav`, `world`), including `gota.world` 3D Catmull-Rom splines, heightfield stamping with barycentric chord clearance, profile extrusion, organic Surface Nets SDF sculpting, and geotropic scatter; pure-Blood `GlbWriter`, baseline JPEG, BC1/BC3/BC5, KTX 2.0 (ZLIB), and Garland-Heckbert QEM mesh simplification (`gota.gltf`); multi-level 3D NavMesh pathfinding (`0.5 m` min cell) and `NavObstacle` crowd avoidance (`gota.nav`); auto-duration looping clips and `.grig` binaries (`gota.rig`); fail-loud BVH collision sizing (`gota.physics`); additive HDR emissive VFX (`gota.vfx`); checked screen projection and sphere/capsule rays (`gota.math`); pure-Blood PCM16 and mono/stereo IMA-ADPCM (`0x0011`) WAV encoders; physical `KEY_0..KEY_9` and `KEY_CTRL` scancodes; and sub-frame `InputState.pressed_mask` tap latching.
- 4 standalone runtime-loaded native desktop packages (`window`, `gl`, `audio_out`, `native_host`) covering Linux (Wayland HiDPI, X11, EGL 1.5, GLES 3.0, PipeWire/PulseAudio, ALSA) and Windows 11 (Win32, WGL OpenGL 3.3 Core with automatic GLSL ES 3.00 to 330 Core translation, WASAPI, Winsock2 TCP/UDP, `scripts/build-windows.ps1`), with zero third-party link-time dependencies, S3TC/RGTC compressed texture upload with software fallback, custom flag parsing (`parse_host_cli_ext`), and context-preserving `validate_shader_hooks_{2d,3d}`.
- WebGL2 and native PBR rendering parity: 128px 5-mip GGX-prefiltered procedural IBL cubemaps, Lagarde/de Rousiers specular AO, Tokuyoshi-Kaplanyan specular AA, `KHR_materials_clearcoat` dual-lobe clearcoat BRDF, backlit foliage SSS (`extras.gotaSubsurface`, `CMD_LIGHTING_QUALITY`), 4-layer `GL_TEXTURE_2D_ARRAY` triplanar terrain splatting (`CMD_TERRAIN_SPLAT`, `MAT_FLAG_TERRAIN_SPLAT`), 32 dynamic 3D point lights with `select_nearest_point_lights`, up to 8 spot lights (`CMD_SPOT_LIGHTS`) with a lazy 1024px 2x2 shadow atlas (`CMD_SPOT_SHADOW_PASS`) and volumetric cones, screen-space contact shadows (`CMD_CONTACT_SHADOWS`), depth-buffer SSR (`CMD_SSR`), camera-velocity motion blur (`CMD_MOTION_BLUR`), up to 128 projected world OBB decals with SSR wetness alpha (`CMD_DRAW_DECALS`), opt-in 2-cascade outdoor directional shadows (`CMD_SHADOW_CASCADE_FAR`), opt-in height/aerial fog (`CMD_FOG_HEIGHT`), instanced procedural meshes (`CMD_DRAW_MESH_INSTANCED`), instanced GPU skinning (`CMD_DRAW_SKINNED_INSTANCED`, `RGBA32F` `uBoneTex` bone palette in PBR and shadow passes), opt-in half-res depth SSAO (`CMD_SSAO`), glTF `TANGENT` attributes with up to 8x anisotropic filtering, KTX2-BC1/BC3/BC5 GPU-compressed textures with BC5 normal Z reconstruction, automatic multi-LOD manifest dispatch (`"lods"`, up to 4 tiers), 5-mip Jimenez progressive bloom, selectable ACES / Blender AgX / Khronos PBR Neutral tonemapping (`CMD_TONEMAP`), `bootGame` `onProgress`, and zero-404 single-source `shaders/*.glsl` loading.
- Invite-based 2 to 4 player co-op networking across WebRTC/WebSocket/BroadcastChannel (`web/net.js`) and native TCP/UDP sockets (`NetTransport`) with `DeltaMask256`, unified `1400 B` unreliable MTU parity, and zero-alloc snapshot chunking (`NetChunkAssembler`, `send_chunked`), plus `DisplayMode` (`Windowed`, `Borderless`, `Fullscreen`) and clipboard access.
- Native CLI tools (`font_gen --strict`, `glb_tools` normalize/lod/pure-Blood `optimize-textures` `jpeg-png` & `ktx2-bcn`/pivots/manifests/shader-discovery/part-bitmasks/collision/rig/nav, `sfx_qa` multi-codec + `--loop`), browser IMA-ADPCM decoding (`web/audio.js`), dual-target workspace scaffolding (`scripts/new-project.sh`), vendor sync (`sync-web.sh`, `sync-native.sh`), and screenshot/profiling scripts (`shots.sh --dir/--port/--query`, `bench.sh`).
- Runnable WebGL2 and native examples (`sandbox`, `fps_starter`, `coop_lobby`, `path_a_showcase`, `native_triangle`, `native_2d`, `native_3d`) and five live showcase games shipping across Web, Linux, and Windows 11: Fibrin, Hemorush, Shudama, Yendor, and Droplets.

See [CHANGELOG.md](CHANGELOG.md) for full release notes across `v0.1.0` through `v0.13.0`.

## Upcoming Rendering & Scale Milestones

Next rendering and platform milestones lift current GPU ceilings across `web/gpu.js` and `pkg/native_host`:

| Initiative | Scope | Target Outcome |
| :--- | :--- | :--- |
| Clustered lighting | `pkg/render`, `web/gpu.js`, `pkg/native_host` | Clustered light culling beyond 32 3D / 32 2D point lights |
| Instanced morph targets | `pkg/render`, `pkg/rig`, `web/gpu.js`, `pkg/native_host` | Extend instanced GPU skinning with per-instance morph target weights packed into `RGBA32F` textures |
| CPU frustum and AABB culling | `pkg/math`, `pkg/render` | Extract six frustum planes from `CameraOutput`, cull GLB local bounds before encoding draw commands, and expose counters |
| Steam Lobbies & Sockets backend | `pkg/native_host` | Implement a `SteamTransport` peer behind `gota.net`'s existing `NetInbox`/`NetOutbox` boundary without altering `caps: []` game code |

## Planned `caps: []` Packages & Extensions

- `gota.physics` extensions: oriented boxes, convex hulls, and multi-body contact graphs on top of existing 2D grid/CCD and 3D BVH/sphere/capsule solvers.
- `gota.audio` extensions: HRTF pan profiles, voice priority culling, Doppler pitch shifts, and looping ambient zones.
- `gota.vfx` slice pools and `InputState.max_frame_delta` spike capping.

## Tooling & Examples

- Additional runnable examples in `examples/`: 2D web starter, physics testbed, instanced skinning benchmark, and spatial audio demo.
- `tools/glb_tools` QA checks: triangle-budget linter and UV/normal validator.

## Proposing Work

Check open issues labeled [`roadmap`](https://github.com/sacenox/gota/labels/roadmap) or [`package`](https://github.com/sacenox/gota/labels/package), open a [New Package proposal](.github/ISSUE_TEMPLATE/new_package.yml), or start a thread in [GitHub Discussions](https://github.com/sacenox/gota/discussions). Follow [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) so new packages ship with `caps: []`, unit tests, and verified browser and native output.
