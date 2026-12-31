# Multiplayer Networking & Co-op Lobbies (`gota.net`)

Keep all multiplayer protocol, room-state handling, snapshot delta packing, and join-in-progress resync inside pure `caps: []` Blood via `gota.net`. The identical game code runs on `web/net.js` (browser), `NetTransport` (native Linux/Windows LAN), `LoopbackNet` (`blood test`), and future Steamworks backends.

## Pure Binary Bus (`NetInbox` & `NetOutbox`)

Embed `@repr(C)` `NetInbox` and `NetOutbox` inside `State` (`MAX_PEERS = 8`, `NET_WIRE_VERSION = 1`, `NET_WIRE_IN_CAP = 24576`, `NET_WIRE_OUT_CAP = 24576`). Every buffer write checks bounds and sets `overflowed: bool` instead of truncating silently.

| Surface | Key Fields & Methods |
| :--- | :--- |
| `NetInbox` (Host -> Game) | `state()` (`LobbyState`: `Idle`, `Creating`, `Hosting`, `Joining`, `Connected`, `Error`), `local_peer_id`, `host_peer_id`, `is_host`, `room_code`, `invite_url`, `consume_startup_invite()`, `event(i)` (`PeerJoined`, `PeerLeft`, `HostDisconnected`, `LobbyMetaUpdated`, `ClipboardText`, `ErrorRaised`), `packets[0..packet_count]` + `read_packet(pkt, mut dst)`, `peer_rtt_ms(peer_id)` |
| `NetOutbox` (Game -> Host) | `host_lobby(max_players, display_name, meta)`, `join_lobby(code_or_url, display_name)`, `leave_lobby()`, `set_lobby_meta(open, player_count, meta)`, `open_invite_overlay()`, `send_packet(target, channel, payload, len)`, `copy_to_clipboard(text)`, `request_clipboard()` |

Targets use `PeerTarget.Peer { id }`, `.Broadcast`, or `.Host`. Channels use `Channel.Reliable` (lobby state, cosmetics, chat, full resync) or `Channel.Unreliable` (high-rate movement and input snapshots).

## Zero-Alloc Codecs & Snapshot Resync

Serialize packets into fixed stack byte arrays (`[u8; 256]`) with zero heap allocation:

- `ByteWriter` / `ByteReader`: little-endian `u8`, `u16`, `i16`, `u32`, `i32`, `u64`, `f32`, `bool`, raw/length-prefixed bytes, bounded strings, and `overflowed` guard.
- `BitWriter` / `BitReader`: packed 1..32-bit unsigned (`write_bits`/`read_bits`), 2..32-bit signed (`write_signed`/`read_signed`), `write_bool`/`read_bool`, `align_byte`.
- Quantized transforms: `pack_vec3_quant` / `unpack_vec3_quant` (6 bytes over bounded min/max), `pack_quat_smallest3` (4 bytes, 2+3x10-bit), `pack_quat_smallest3_hi` (6 bytes, 2+3x15-bit), and `pack_yaw_pitch` (4 bytes).
- Delta and join-in-progress snapshots: `SnapshotHeader`, `DeltaMask` (64-entity dirty bitmask + `diff_bytes`), `AckTracker` (wrapping 16-bit seq + 32-bit ack history), `SnapshotRing` (32-slot history), `encode_delta_snapshot`, `encode_resync_snapshot` (full keyframe on `PeerJoined`), and `apply_delta_snapshot`.

## Mandatory `LoopbackNet` `blood test`

Never mock network callbacks or skip packet loss testing. Drive multiple real `State` instances through deterministic `gota.net.LoopbackNet` inside `blood test`:

```blood
let cfg = gota.net.LoopbackConfig {
    latency_ms: 15u32
    jitter_ms: 8u32
    drop_pct_x10: 100u16
    reorder_pct_x10: 100u16
    seed: 4242u64
}
let sim = gota.net.LoopbackNet.new(cfg)
```

Cover these five behaviors in every multiplayer test suite:

1. Hosting a room and reading a generated room code / invite URL.
2. Joining via typed room code and via one-shot `startup_invite` (`?join=CODE` / `--join`).
3. Reliable state sync (cosmetics, ready flags, loadout) delivered FIFO with zero loss.
4. Unreliable quantized transform replication converging under `>= 10%` drop (`drop_pct_x10: 100`) and reordering.
5. Late joiner receiving `encode_resync_snapshot` and all clients handling `HostDisconnected` cleanly.

## Browser Shell (`web/net.js` + `web/shell.js`)

Export four optional WASM symbols bridging linear memory (`encode_wire` / `decode_wire`):

```blood
@export("game_net_in_capacity")
pub fn game_net_in_capacity() -> u32 { gota.net.NET_WIRE_IN_CAP }
@export("game_net_out_capacity")
pub fn game_net_out_capacity() -> u32 { gota.net.NET_WIRE_OUT_CAP }
@export("game_net_apply")
pub fn game_net_apply(mut s: State, in_buf: [u8]) {
    let _ = s.net_in.decode_wire(in_buf, in_buf.len)
}
@export("game_net_drain")
pub fn game_net_drain(mut s: State, mut out_buf: [u8]) -> u32 {
    let (n, _) = s.net_out.encode_wire(mut out_buf)
    s.net_out.clear()
    n
}
```

Pass `net` to `bootGame`:

```js
bootGame({
  wasmUrl: 'coop_lobby.wasm',
  ffiPrefix: 'coop',
  net: {
    mode: 'webrtc',
    signalingUrl: 'wss://signal.example.com',
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  },
});
```

| Mode | Config | Behavior |
| :--- | :--- | :--- |
| `broadcast` | `net: { mode: 'broadcast' }` | Same-browser `BroadcastChannel` for instant multi-tab local co-op testing |
| `webrtc` | `net: { mode: 'webrtc', signalingUrl, iceServers? }` | Ordered `'reliable'` and unordered (`maxRetransmits: 0`) `'unreliable'` DataChannels with WebSocket fallback |
| `ws` | `net: { mode: 'ws', relayUrl }` | Direct WebSocket room-relay fallback |

At boot, `web/net.js` parses `?join=CODE` from `window.location.search` into `NetInbox.startup_invite` and wires clipboard commands through `navigator.clipboard` with in-memory fallback. `broadcast` mode runs completely server-free in one browser; `webrtc` and `ws` modes connect to an external WebSocket signaling or room-relay endpoint (not bundled inside `gota`).

## Native Desktop LAN (`NetTransport.new_lan`) & Room-Code UI

On Linux and Windows native launchers, `gota.native_host.NetTransport.new_lan(LanConfig)` runs on Blood `std.sys.Net` with zero C dependencies:

- Frame loop: call `transport.poll(mut inbox)` before `state.step(...)`, `transport.flush_with_window(outbox, mut win)` after `step`, and `defer gota.native_host.NetTransport.close(move transport)` on exit.

- Transport: length-framed non-blocking TCP carries reliable packets and lobby control; UDP carries unreliable datagrams with automatic endpoint discovery and heartbeat RTT (`peer_rtt_ms`).
- Room codes: host emits compact base32 `GOTA-XXXXXXXXXX` codes via `encode_lan_code`; `decode_lan_code` accepts `GOTA-...`, `gota://join/...`, `?join=...`, and `HOST:PORT`.
- CLI startup invites: `HostCli.parse` handles `--host`, `--join <CODE>`, `+connect_lobby <CODE>`, `--port <N>`, and `--name <NAME>`; pass `cli.startup_invite()` to `transport.set_startup_invite(...)`.
- Clipboard & UI: flush outbox commands via `transport.flush_with_window(outbox, mut win)` so `CopyToClipboard` and `RequestClipboard` route to Win32 `CF_UNICODETEXT` or X11 `CLIPBOARD` (with Headless/Wayland memory buffer). Build in-game join boxes with `gota.ui.TextInputState.for_room_code()` and `render_text_input`.

## Steamworks Integration Seam

Because `game/` speaks only `NetInbox` and `NetOutbox`, shipping Steam Lobbies and Steam Networking Sockets requires zero changes in `caps: []` simulation code:

- `HostLobby` / `JoinLobby` / `LeaveLobby` / `SetLobbyMeta` -> `ISteamMatchmaking`
- `startup_invite` (`+connect_lobby <id>`) -> already parsed by `HostCli.parse`
- `OpenInviteOverlay` -> `ISteamFriends::ActivateGameOverlayInviteDialog`
- `SendPacket` + `PeerStats` -> `ISteamNetworkingSockets` (`SendMessageToConnection`, `GetQuickConnectionStatus`)
