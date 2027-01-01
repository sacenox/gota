# Networking & Co-op Lobby Reference (`pkg/net`, `web/net.js`, `pkg/native_host`)

`gota.net` provides a pure `caps: []` Blood multiplayer boundary for 2 to 4 player invite-based co-op sessions (up to 8 peers per room) with zero socket, OS, or heap-churn assumptions. Pure simulation code reads `NetInbox` and writes `NetOutbox` identically across browser WebAssembly (`web/net.js`), native Linux and Windows 11 sockets (`pkg/native_host/net_transport.blood`), headless `LoopbackNet` unit tests, and future Steam Lobbies / Steam Networking Sockets backends.

## Transport-Agnostic Binary Bus (`pkg/net/bus.blood`)

Both `NetInbox` and `NetOutbox` use `@repr(C)` fixed-capacity buffers so any game can embed them directly inside an exported `@repr(C)` WASM `State` struct. Every write checks bounds and sets `overflowed: bool` rather than silently truncating.

### `NetInbox` (Host to Game)

| Field / Method | Type | Purpose |
| :--- | :--- | :--- |
| `inbox.state()` | `LobbyState` | `Idle`, `Creating`, `Hosting`, `Joining`, `Connected`, `Error` |
| `local_peer_id`, `host_peer_id`, `is_host` | `u32`, `u32`, `bool` | Local peer identity and host authority flag |
| `room_code`, `invite_url`, `startup_invite` | `FixedBytes64`, `FixedBytes192` | Shareable room code, deep-link URL, and boot invite (`?join=CODE`, `--join`, `+connect_lobby`) |
| `lobby_open`, `player_count`, `max_players`, `lobby_meta` | `bool`, `u8`, `u8`, `FixedBytes128` | Lightweight lobby status and custom metadata bytes |
| `inbox.event(i)` (`0..event_count`) | `NetEvent` | `PeerJoined`, `PeerLeft { peer_id, reason }`, `HostDisconnected`, `LobbyMetaUpdated`, `ClipboardText`, `ErrorRaised` |
| `packets[0..packet_count]` + `read_packet(pkt, mut dst)` | `PacketIn` | Incoming packets tagged with `from_peer` and `Channel` (`Reliable` or `Unreliable`) |
| `peer_stats[0..peer_stat_count]` + `peer_rtt_ms(peer_id)` | `PeerStats` | Per-peer `connected`, `is_host`, `rtt_ms`, and `loss_pct_x10` metrics |
| `consume_startup_invite()` | `FixedBytes192` | Reads and clears the one-shot startup invite |
| `encode_wire(mut out)` / `decode_wire(src, len)` | `(u32, bool)` / `bool` | Versioned (`NET_WIRE_VERSION = 1`) little-endian wire framing for WASM FFI |

### `NetOutbox` (Game to Host)

| Method | Effect |
| :--- | :--- |
| `host_lobby(max_players, display_name, meta)` | Creates a 2..8 player lobby as host |
| `join_lobby(code_or_url, display_name)` | Joins an existing room by code or invite URL |
| `leave_lobby()` | Disconnects from the current room (notifying clients if host) |
| `set_lobby_meta(open, player_count, meta)` | Updates lobby joinability and metadata bytes (host only) |
| `open_invite_overlay()` | Triggers platform invite UI (copies invite link on browser/LAN; maps to Steam Overlay later) |
| `send_packet(target, channel, payload, len)` | Sends payload to `PeerTarget.Peer { id }`, `.Broadcast`, or `.Host` over `.Reliable` or `.Unreliable` |
| `send_packet_checked(target, channel, payload, len) -> bool` | Enforces `max_payload_for_channel(channel)` (`1400 B` unreliable, `16384 B` reliable) and outbox capacity, returning `false` and setting `overflowed` on violation |
| `send_chunked(target, msg_id, payload, len) -> u32` | Splits a payload up to `16384 B` into `<= 1400 B` unreliable datagrams with a 9-byte `NetChunkHeader`, returning chunk count (`0` and `overflowed = true` on error) |
| `copy_to_clipboard(text)` / `request_clipboard()` | Writes host clipboard or requests a `ClipboardText` inbox event on the next frame |

## Unified Payload MTU Parity (`1400 B` / `16384 B` & `413` Error)

All three transports (`LoopbackNet`, native `NetTransport`, and browser `web/net.js`) enforce identical packet ceilings defined in `pkg/net/bus.blood`:

- `NET_MAX_UNRELIABLE_BYTES = 1400` (`Channel.Unreliable` datagram cap; avoids IPv4/IPv6 UDP fragmentation across LAN and WebRTC DataChannels).
- `NET_MAX_RELIABLE_BYTES = 16384` (`Channel.Reliable` cap matching `PACKET_BUF_CAP`).
- `max_payload_for_channel(channel: Channel) -> u32` returns the channel cap.
- `NET_ERR_PAYLOAD_TOO_LARGE = 413`: when a game sends an oversized packet, every transport drops it without truncating, increments its oversized counter (`LoopbackNet.dropped_oversized`, `NetTransport.dropped_oversized()`, `netShell.droppedOversized()`), and queues `NetEvent.ErrorRaised { code: 413, detail }`. `web/net.js` also logs one console warning per channel.

## Zero-Alloc Codecs, 256-Entity Deltas & Snapshot Chunking (`codec.blood`, `snapshot.blood`, `chunk.blood`)

- `ByteWriter` and `ByteReader`: little-endian `u8`, `u16`, `i16`, `u32`, `i32`, `u64`, `f32`, `bool`, raw bytes, length-prefixed bytes, and bounded strings with an `overflowed` guard.
- `BitWriter` and `BitReader`: packed 1..32-bit unsigned (`write_bits`/`read_bits`), 2..32-bit signed (`write_signed`/`read_signed`), `write_bool`/`read_bool`, and `align_byte`.
- Quantized transforms: `pack_vec3_quant` / `unpack_vec3_quant` (6 bytes, bounded min/max to `u16` per axis), `pack_quat_smallest3` / `unpack_quat_smallest3` (4-byte 2+3x10-bit unit quaternion), `pack_quat_smallest3_hi` / `unpack_quat_smallest3_hi` (6-byte 2+3x15-bit unit quaternion), and `pack_yaw_pitch` / `unpack_yaw_pitch` (4-byte FPS aim angles).
- 64-entity and 256-entity delta snapshots: `SnapshotHeader` (tick, seq, ack, ack_bits, baseline_tick, flags, entity_count), `DeltaMask` (64-entity dirty bitmask with `set_checked(id) -> bool` returning `false` when `id >= 64` and `diff_bytes`), `DeltaMask256` (`DELTA_MASK_256_MAX = 256`, `words: [u64; 4]`, `new`, `empty`, `all`, `set`, `clear`, `get`, `is_set`, `is_empty`, `count`, `union`, `diff_bytes`, sparse `write`/`read` encoding 1 active-word byte plus only non-zero `u64` words), `AckTracker` (wrapping 16-bit sequence + 32-bit ack history), `SnapshotRing` (32-slot fixed history ring), `encode_delta_snapshot` / `encode_resync_snapshot` / `apply_delta_snapshot`, and `encode_delta_snapshot_256` / `encode_resync_snapshot_256` / `apply_delta_snapshot_256`.
- Zero-alloc snapshot chunking (`pkg/net/chunk.blood`): `NET_CHUNK_MAGIC` (`0xC7`), `NET_CHUNK_HEADER_BYTES` (`9`), `NET_CHUNK_MAX_PAYLOAD_BYTES` (`1391`), `NET_CHUNK_MAX_TOTAL_BYTES` (`16384`), `NET_CHUNK_MAX_COUNT` (`32`), `NetChunkHeader`, `write_chunk_header`, `read_chunk_header`, `chunk_count_for(total_len, max_datagram_bytes) -> u32`, `encode_chunk`, `NetOutbox.send_chunked(target, msg_id, payload, payload_len) -> u32`, and `NetChunkAssembler` (`new`, `reset`, `clear`, `push_chunk(datagram, datagram_len) -> Option<u32>`, `read_message(mut dst) -> u32`, plus `completed_messages`, `dropped_incomplete`, `stale_chunks`, `invalid_chunks` counters). `NetChunkAssembler` handles out-of-order and duplicate chunks, drops incomplete frames when a newer `msg_id` arrives (wrapping 16-bit `seq_newer`), and rejects stale or malformed datagrams with zero heap allocation.

## Deterministic Loopback Simulator (`pkg/net/loopback.blood`)

`LoopbackNet` simulates up to 8 peers inside `blood test` (`caps: []`) with deterministic PRNG latency, jitter, unreliable packet drop (`drop_pct_x10`), unreliable reordering (`reorder_pct_x10`), FIFO reliable delivery, clipboard handoff, startup invites, and host disconnect:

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

## Room-Code UI & Clipboard (`pkg/ui`, `pkg/window`)

- `gota.ui.TextInputState` (`@repr(C)` fixed `[u8; 64]`, `TextInputState.for_room_code()`, `handle_key`, `paste_str`, `paste_bytes`, `render_text_input`) renders a focusable ASCII room-code field with blinking caret in three lines of game code.
- `gota.window.Window.get_clipboard()` and `Window.set_clipboard(text)` support native Win32 `CF_UNICODETEXT` on Windows 11, native X11 `CLIPBOARD` selection via runtime-loaded `libX11.so.6` on Linux, and deterministic in-memory buffers on Headless and Wayland with zero link-time OS display dependencies.

## Browser Transport (`web/net.js` + `web/shell.js`)

Export four optional WASM symbols (`${ffiPrefix}_net_in_capacity`, `${ffiPrefix}_net_out_capacity`, `${ffiPrefix}_net_apply`, `${ffiPrefix}_net_drain`) and pass `net` to `bootGame`:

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

Three browser modes share the identical wire protocol:

| Mode | Config | Transport |
| :--- | :--- | :--- |
| `broadcast` | `net: { mode: 'broadcast' }` (default when no server URL passes) | Same-browser `BroadcastChannel` for instant multi-tab local co-op testing |
| `webrtc` | `net: { signalingUrl, iceServers? }` | `RTCPeerConnection` with ordered `'reliable'` and unordered `maxRetransmits: 0` `'unreliable'` DataChannels plus WebSocket fallback |
| `ws` | `net: { mode: 'ws', relayUrl }` | Direct WebSocket room-relay fallback |

At boot, `web/net.js` parses `?join=CODE` from `window.location.search` into `NetInbox.startup_invite` and wires `CopyToClipboard` / `RequestClipboard` through `navigator.clipboard` with in-memory fallback.

## Native Linux & Windows 11 LAN Transport (`pkg/native_host/net_transport.blood`)

`gota.native_host.NetTransport.new_lan(LanConfig)` runs purely on Blood `std.sys.Net` (zero C libraries; POSIX sockets on Linux and Winsock2 on Windows 11):

- Host binds non-blocking TCP + UDP sockets and produces both a compact base32 room code (`GOTA-XXXXXXXXXX` via `encode_lan_code`) and a direct `IP:PORT` endpoint. `decode_lan_code` accepts `GOTA-...`, `gota://join/...`, `?join=...`, or `HOST:PORT`.
- Reliable messages and lobby control travel over length-framed TCP; unreliable datagrams travel over UDP with automatic endpoint discovery; periodic ping/pong frames measure real per-peer `rtt_ms`.
- `HostCli.parse` recognizes `--host`, `--join <CODE>`, `+connect_lobby <CODE>`, `--port <N>`, and `--name <NAME>`, exposing `cli.startup_invite()`.

## Steam Lobbies & Steam Networking Sockets Drop-In Seam

Because pure game code communicates exclusively through `NetInbox` and `NetOutbox`, integrating Steamworks later requires zero changes inside `game/`:

| `gota.net` Surface | Steamworks Native Implementation |
| :--- | :--- |
| `HostLobby` / `JoinLobby` / `LeaveLobby` / `SetLobbyMeta` | `ISteamMatchmaking::CreateLobby`, `JoinLobby`, `LeaveLobby`, `SetLobbyData` / `SetLobbyJoinable` |
| `startup_invite` (`+connect_lobby <id>`) | Already parsed by `HostCli.parse` into `cli.startup_invite()` |
| `OpenInviteOverlay` | `ISteamFriends::ActivateGameOverlayInviteDialog(steamIDLobby)` |
| `SendPacket` (`Reliable` / `Unreliable`) | `ISteamNetworkingSockets::SendMessageToConnection` (`k_nSteamNetworkingSend_Reliable` / `k_nSteamNetworkingSend_UnreliableNoDelay`) |
| `PeerStats` (`rtt_ms`, `loss_pct_x10`) | `ISteamNetworkingSockets::GetQuickConnectionStatus` |

Implement a sibling `SteamTransport` inside `pkg/native_host` exposing the same `poll(mut inbox)`, `flush_with_window(outbox, mut win)`, and `close(move t)` calls and select it behind `NetTransport` without altering a single line of `caps: []` simulation code.

## Runnable Reference Example

See `examples/coop_lobby/` for a complete 2 to 4 player Hub starter sharing one `caps: []` Blood package across WebGL2 (`examples/coop_lobby/web/`) and native Linux and Windows 11 (`examples/coop_lobby/native/`).
