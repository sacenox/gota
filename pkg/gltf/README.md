# `gota.gltf`

Standalone pure `caps: []` binary glTF 2.0 (`.glb`) parser, writer (`GlbWriter`), PNG codec, and image-helper library in Blood (`0.0.30`) with zero host or engine dependencies.

## Capabilities

- Strictly `caps: []` so WASM games, native hosts, and CLI tools share one parser, writer, and PNG codec.
- Parses GLB 2.0 headers, JSON chunks via `std.json.Cursor`, and BIN chunks (`parse_glb`).
- Extracts geometry attributes (`POSITION`, `NORMAL`, `TANGENT`, `TEXCOORD_0`, `COLOR_0`, `JOINTS_0`, `WEIGHTS_0`, `indices`), `POSITION` `min`/`max` bounds (with exact computed fallback), morph target `POSITION`/`NORMAL` deltas (`MorphTarget`), node hierarchies with TRS and explicit `matrix` world transforms, skins (`joints`, `inverseBindMatrices`), PBR materials (`OPAQUE`, `MASK`, `BLEND`, `doubleSided`, `extras.gotaMaterialFlags`, `KHR_materials_transmission`, `KHR_materials_emissive_strength`), and embedded PNG/JPEG image slices.
- Serializes spec-compliant `.glb` binaries via `GlbWriter` (`finish_glb_checked` rejects zero-primitive meshes and nodes) with full PBR textures, `SamplerSpec`, `compute_tangents`, skins, and TRS animations.
- Encodes and decodes RGBA/grayscale PNGs (`encode_rgba_png`, `decode_rgba_png`) and provides `fix_alpha_edges_rgba_ex`, `derive_normal_map_sobel`, `pack_orm_map`, and `resize_rgba_bilinear`.
