# Security Policy

## Supported Versions

| Version | Security Updates |
| :--- | :--- |
| `0.2.x` | Supported |
| `< 0.2.0` | Unsupported |

## Reporting a Vulnerability

Please report security vulnerabilities privately through [GitHub Security Advisories](https://github.com/sacenox/gota/security/advisories/new). Do not open public issues or pull requests for undisclosed security bugs.

Include in your report:

- Affected package, tool, or shell file (`pkg/*`, `tools/*`, `web/*`, or `scripts/*`).
- Exact reproduction steps or a minimal proof-of-concept input (for example, a crafted GLB, TTF, WAV, or command buffer).
- Impact assessment (memory safety, out-of-bounds read/write, browser script injection, arbitrary file access in CLI tools).

## Response Timeline

- Maintainers acknowledge private advisory reports within **72 hours**.
- Confirmed vulnerabilities receive a coordinated fix and release advisory before public disclosure.

## Scope

In scope:

- Binary parsers and serializers (`pkg/rig`, `tools/font_gen`, `tools/glb_tools`, `tools/sfx_qa`).
- WASM linear-memory command buffer decoding and WebGL2/Web Audio shell handling (`web/shell.js`, `web/gpu.js`, `web/glb.js`, `web/audio.js`).
- Automation scripts (`scripts/*.sh`) when processing untrusted paths or arguments.
