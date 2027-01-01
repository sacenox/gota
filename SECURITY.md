# Security Policy

## Supported Versions

| Version | Security Updates |
| :--- | :--- |
| `0.12.x` | Supported |
| `< 0.12.0` | Unsupported |

## Reporting a Vulnerability

Please report security vulnerabilities privately through [GitHub Security Advisories](https://github.com/sacenox/gota/security/advisories/new). Do not open public issues or pull requests for undisclosed security bugs.

Include in your report:

- Affected package, tool, or shell file (`pkg/*`, `tools/*`, `web/*`, or `scripts/*`).
- Exact reproduction steps or a minimal proof-of-concept input (for example, a crafted GLB, TTF, PNG, JPEG, WAV, network frame, or command buffer).
- Impact assessment (memory safety, out-of-bounds read/write, browser script injection, network denial of service, arbitrary file access in CLI tools).

## Response Timeline

- Maintainers acknowledge private advisory reports within **72 hours**.
- Confirmed vulnerabilities receive a coordinated fix and release advisory before public disclosure.

## Scope

In scope:

- Binary parsers, codecs, and serializers (`pkg/gltf`, `pkg/net`, `pkg/rig`, `pkg/audio_out`, `pkg/native_host`, `tools/font_gen`, `tools/glb_tools`, `tools/sfx_qa`).
- WASM linear-memory command buffer decoding and WebGL2, Web Audio, and WebRTC/WebSocket shell handling (`web/shell.js`, `web/gpu.js`, `web/glb.js`, `web/audio.js`, `web/net.js`).
- Native desktop host windowing, GL loading, audio output, and LAN TCP/UDP transport (`pkg/window`, `pkg/gl`, `pkg/audio_out`, `pkg/native_host`).
- Automation scripts (`scripts/*.sh`, `scripts/build-windows.ps1`) when processing untrusted paths or arguments.
