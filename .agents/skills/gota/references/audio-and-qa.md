# Audio Synthesis, `gota.sfx_qa`, Visual QA, and Anti-Slop Release Gate

Keep audio scheduling in pure `caps: []` Blood (`gota.audio`), synthesize and compress WAVs in Blood (`gota.sfx_qa`, `gota.audio`), and verify every build with live visual and frame-time measurements.

## Runtime Audio (`gota.audio` + `web/audio.js` + `gota.audio_out`)

Cue IDs start at 1 (`0` means silence). Embed `@repr(C)` `SoundQueue` and `LoopBank` directly in `State`:

- `SoundQueue` (`MAX_SOUND_EVENTS = 32`, `MAX_SOUND_CUES = 64`): configure per-cue cooldown and jitter with `configure(cue_id, min_interval, pitch_jitter, gain_jitter)`, advance timers with `advance(dt)`, queue cues via `push`, `push_world`, or `push_3d` (with distance lowpass filtering via `air_absorption_cutoff` and `spatialize_3d_filtered`), combine queues via `merge_into`, and mute via `toggle_mute` / `set_muted`.
- `LoopBank` (`MAX_LOOP_VOICES = 8`): drive continuous engine hums, wind, or music beds via `set_slot`, `set_cue`, `stop_cue`, `set_muted`, and dirty-checking (`revision`, `is_dirty`). Both `SoundQueue` and `LoopBank` emit 5-float records carrying per-voice lowpass `cutoff_hz`.
- Command emission: emit `w.emit_audio_mute(mut cmd, muted)`, `w.emit_sound_queue(mut cmd, mut data, mut q)`, and `w.emit_loop_bank(mut cmd, mut data, bank)`. `[M]` mute works immediately across both browser Web Audio and native backends with zero JS glue.
- Browser loading: pass 1-indexed `audioCues: [null, 'audio/click.wav', ...]` to `bootGame`. `web/audio.js` pre-decodes cues upfront via `OfflineAudioContext` (with a built-in mono/stereo IMA-ADPCM `0x0011` decoder) and unlocks `AudioContext` on the first real DOM `keydown` or `pointerdown`. Synthetic `window.__gota.key()` or `scancode()` calls do not satisfy browser autoplay policy.
- Native loading: decode cues before entering `Channel.with_receiver` via `gota.native_host.preload_wav_cues(base_dir, rel_paths)?`, then start `gota.audio_out.run_audio_worker(cfg, rx)` on `std.tasks.PoolTasks` and dispatch them via non-failing `gota.native_host.send_preloaded_cues(tx, move clips)`. `.Auto` picks PipeWire/PulseAudio then ALSA on Linux, WASAPI on Windows, and `.Null` headless.

```blood
s.sfx.advance(dt)
if fired {
    s.sfx.push_3d(1u32, muzzle_pos, cam.position, cam_right, cam.forward, 2.0, 40.0, 0.9, 1.0)
}
s.loops.set_slot(0u64, 2u32, engine_gain, engine_pitch, 0.0)
w.emit_audio_mute(mut cmd, s.muted)
let _ = w.emit_sound_queue(mut cmd, mut data, mut s.sfx)
let _ = w.emit_loop_bank(mut cmd, mut data, s.loops)
```

## Pure-Blood WAV Synthesis, IMA-ADPCM, and `gota.sfx_qa`

Never rely on Python `scipy`/`numpy` scripts to build or check SFX. Write deterministic Blood generators using `gota.sfx_qa.AudioBuf`, `gota.sfx_qa.finalize_oneshot(mut buf, target_peak_db)` (DC removal, cosine fade-in/out, tanh soft-limiter, peak normalization), and `gota.sfx_qa.encode_wav_i16`.

### ~4:1 IMA-ADPCM Compression

For larger SFX banks or looping beds, encode WAVs with pure `caps: []` `gota.audio` helpers (no `gota.audio_out` or `.Scheduler` needed in offline generator tools). Pass stereo-interleaved L/R pairs to `encode_wav_ima_adpcm(sample_rate, stereo_samples, stereo)`, or pass plain 1-channel mono `[f32]` samples directly to `encode_wav_ima_adpcm_mono(sample_rate, mono_samples)`:

```blood
let wav_bytes = gota.audio.encode_wav_ima_adpcm(48000u32, interleaved_stereo.view_of(), true)
let mono_bytes = gota.audio.encode_wav_ima_adpcm_mono(48000u32, mono_samples.view_of())
std.sys.Fs.write("web/audio/ambience.wav", wav_bytes)?
```

IMA-ADPCM (`0x0011`) shrinks files roughly 4:1 versus PCM16. For click-free looping beds, align frame counts to `IMA_ADPCM_BLOCK_FRAMES` (`505`) via `align_ima_adpcm_loop_frames`, `align_ima_adpcm_loop_sample_rate`, `validate_ima_adpcm_loop_frames`, `encode_wav_ima_adpcm_loop`, or strict non-resampling `encode_wav_ima_adpcm_loop_exact` / `encode_wav_ima_adpcm_mono_loop_exact` to prevent zero-pad wrap clicks. `web/audio.js` decodes mono and stereo IMA-ADPCM directly in JavaScript across Chromium, Firefox, and Safari, and `gota.audio_out.decode_wav` decodes the same format natively on Linux and Windows 11. `gota.audio_out.load_audio_file(path)` decodes `.wav` directly and falls back automatically from a `.mp3` path to a sibling `.wav`.

### Mandatory `gota.sfx_qa` Check

Run `gota.sfx_qa` directly against shipped PCM16, PCM24, IEEE float32, or IMA-ADPCM (`0x0011`) WAVs (pass `--loop` for looping beds, `--loop-prefix <prefix>` for mixed banks where filenames starting with `<prefix>` check as loops, `--dir <wav_dir>` to scan a directory, or `--cues <manifest.json>` supporting sparse `null` slots, explicit `id` jumps, and per-cue `loop: true | false`):

```bash
blood run gota.sfx_qa.main -- synth-click web/audio/click.wav --rate 44100
blood run gota.sfx_qa.main -- check web/audio/sfx_*.wav
blood run gota.sfx_qa.main -- check --loop web/audio/loop_*.wav
blood run gota.sfx_qa.main -- check --cues web/audio/cues.json --loop-prefix loop_
```

`check` enforces strict pass criteria per file:

- `0` non-finite samples (`NaN` / `Inf`) and `0` clipped samples (`|s| >= 0.995`)
- `0` clicks: one-shots require `|first| <= 0.05` and `|last| <= 0.05`; `--loop` checks cyclic wrap seam `|last - first| <= 0.05` per channel; internal checks catch isolated spikes and abrupt splice steps without penalizing loud clean transients
- DC offset `< 0.02` and peak `<= -0.2 dBFS`

## Optional Procedural Audio: anomalyco/blood-sound

When a game needs procedural SFX, music beds, or ITU loudness QA without adding `blood-sound` to Gota itself, pull [`anomalyco/blood-sound`](https://github.com/anomalyco/blood-sound) as an optional `.Git` dependency in the game workspace. Both packages compile as pure Blood (`caps: []`, MIT, Blood `0.0.30`):

- `sounds` (`path: "pkg/sounds"`): 197 procedural SFX and foley presets, drum kits, synths, and `Piece`/`Score`/`CueSheet`/MIDI rendering.
- `sounds.verify` (`path: "pkg/sounds/verify"`): ITU-R BS.1770-4 LUFS metering, 4x true peak, cyclic loop-seam click detection, and 1440x900 PNG waveform/spectrogram contact sheets.

Pin an immutable commit `rev` in the offline audio generator's `package.blood` because `blood-sound` remains pre-`1.0` (run `blood pkg lock` after updating):

```blood
deps: [
    Dep { name: "sounds",        source: .Git { url: "https://github.com/anomalyco/blood-sound.git", rev: "6aa9c7143fa824753802e5dc3336aed1a1f29d91", path: "pkg/sounds" }, caps: [] }
    Dep { name: "sounds.verify", source: .Git { url: "https://github.com/anomalyco/blood-sound.git", rev: "6aa9c7143fa824753802e5dc3336aed1a1f29d91", path: "pkg/sounds/verify" }, caps: [] }
]
```

Use an offline workflow: synthesize WAVs inside a native tool package (`tools/gen_audio/`), inspect loops/music beds with `sounds.verify.analyze_qa_loop`, render 1440x900 PNG contact sheets via `render_single_sheet`, compress 4:1 via `gota.audio.encode_wav_ima_adpcm` or `encode_wav_ima_adpcm_mono`, and play them at runtime through `gota.audio`, `gota.audio_out`, and `web/audio.js`. For short one-shots, pass a wide LUFS tolerance (`100.0`) to `sounds.verify.analyze_qa(buf, -18.0, 100.0, -1.0, 0.02)` so peak, true peak, clicks, and DC offset still gate cleanly. `blood-sound` includes no Linux/Windows output driver or IMA-ADPCM codec.

```blood
let qa = sounds.verify.analyze_qa_loop(buf, -18.0, 2.0, -1.0, 0.02)
let canvas = sounds.verify.render_single_sheet(buf, sounds.verify.SingleSheetSpec {
    title: "Ambient Loop", subtitle: "48kHz stereo",
    lufs: qa.integrated_lufs, true_peak_dbtp: qa.true_peak_dbtp, lra_lu: qa.lra_lu, corr: qa.stereo_correlation, clicks: qa.click_count,
})
std.sys.Fs.write("build/ambient_sheet.png", canvas.to_png())?
```

### WASM Size and Notice Guardrails

- Never call `Piece.render` or `catalog_render` inside a browser WASM or native game binary; those entry points pull ~20 MB of fitted tables into the executable.
- Direct foley and DSP primitives strip cleanly under `--release --opt 3 --lto full`.
- Redistributed builds embedding `blood-sound` fitted tables or impulse responses must carry `blood-sound`'s `THIRD-PARTY-NOTICES.md`.

## Live Visual Verification & Profiling

Never declare a rendering or gameplay task done without inspecting real rendered frames and measuring live frame times.

### Browser Screenshots (`scripts/shots.sh`)

```bash
./scripts/shots.sh examples/sandbox/web/ build/shot.png
./scripts/shots.sh --dir /path/to/my_game/web --port 4195 --frames 10 --readback --query "shot=0" build/shot.png
WIDTH=1920 HEIGHT=1080 ./scripts/shots.sh web/ build/shot-1080p.png
```

`shots.sh` serves the workspace (appending optional `--frames N` and `--query <qs>` with any leading `?` stripped), waits for `window.__gota.ready`, saves a PNG, and prints `problem`, `webgl_error`, console errors, `qa:` telemetry (`window.__gota.qa`), and `live_fps`. Pass `--readback` to capture `window.__gota.readPixelsPng()` (canonical WebGL2 `readPixels` sRGB PNG) instead of a Chromium compositor screenshot; that path matches native `dump_framebuffer_png` color transfer for parity QA. Open every output PNG directly at high resolution and inspect it for:

- Zero WebGL errors (`webgl_error: 0`) and zero console errors.
- Clean alpha cutouts (no dark/green halos around sprites, foliage, or UI).
- Optically centered SDF text with crisp strokes (no hairline drop-outs).
- Proper lighting, exposure, fog, shadows, and camera framing.

### Native Headless Screenshots

Verify native Linux and Windows renderers identically without a desktop display:

```bash
./build/my_game_native --display headless --audio null --width 1280 --height 720 --frames 10 --dump-png build/native-shot.png
./build/my_game_native --display headless --audio null --frames 30 --dump-every 10 --frames-dir build/seq --stats-json build/stats.json
```

Open `build/native-shot.png` at high resolution and compare against the browser capture for visual parity.

### GPU/CPU Profiling (`scripts/bench.sh`)

```bash
./scripts/bench.sh --dir ./web --res 1920x1080,1280x720 --browser chromium --frames 30 --out build/bench.json
./scripts/bench.sh --url http://127.0.0.1:4190/examples/sandbox/web/ --shots build/bench-shots --gpu swiftshader
```

Verify sustained `>= 60 FPS` at `1920x1080` on real GPU hardware (use `--gpu swiftshader` only to smoke-test headless environments without a hardware GPU).

## Pre-Push Anti-Slop Visual, README, and SEO Checklist

Run this checklist before pushing or cutting a release:

1. Build & tests pass: `blood check`, `blood lint`, `blood test`, `node --check web/*.js`, `bash -n scripts/*.sh`.
2. Live visual sign-off: browser and native PNGs inspected at high resolution with zero console/WebGL errors, zero alpha halos, and 60 FPS at 1080p.
3. Authentic README media: embed only real in-engine gameplay captures (`assets/showcase-*.png`); never present concept art or offline renders as live screenshots.
4. Web SEO & metadata: verify `web/index.html` sets `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:image`, and `<link rel="icon">`.
5. File hygiene: verify `0644` permissions on web/asset/doc files, zero comments in `.blood`/`.js`/`.sh`, and factual human engineering prose free of hype buzzwords.
