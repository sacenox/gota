# `gota.gltf`

Standalone pure `caps: []` binary glTF 2.0 (`.glb`) parser in Blood (`0.0.30`) with zero host or engine dependencies.

## Capabilities

- Strictly `caps: []` so WASM games, native hosts, and CLI tools share one parser.
- Parses GLB 2.0 headers, JSON chunks via `std.json.Cursor`, and BIN chunks.
- Extracts geometry attributes (`POSITION`, `NORMAL`, `TANGENT`, `TEXCOORD_0`, `COLOR_0`, `JOINTS_0`, `WEIGHTS_0`, `indices`), `POSITION` `min`/`max` bounds (with exact computed fallback), morph target `POSITION`/`NORMAL` deltas (`MorphTarget`), node hierarchies with TRS and explicit `matrix` world transforms, skins (`joints`, `inverseBindMatrices`), PBR materials (`OPAQUE`, `MASK`, `BLEND`, `doubleSided`, `KHR_materials_transmission`, `KHR_materials_emissive_strength`), and embedded PNG/JPEG image slices.
