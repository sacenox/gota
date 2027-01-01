# `gota.audio_out`

Standalone Linux and Windows 11 audio output, WAV decoder, and polyphonic software mixer package in Blood (`0.0.30`) with zero `gota.*` package dependencies and zero link-time third-party audio library dependencies.

## Architecture

- Linux: loads `libpulse-simple.so.0` (native on PipeWire and PulseAudio) and falls back to `libasound.so.2` (ALSA) at runtime via `dlopen` and `dlsym`, invoking audio entry points via Blood `@indirect fn`.
- Windows 11 (`x86_64-pc-windows-msvc`): loads `ole32.dll` at runtime and drives shared-mode event-driven WASAPI (`IMMDeviceEnumerator`, `IAudioClient`, `IAudioRenderClient`).
- A `Null` driver supports deterministic headless tests on both platforms.

Architecture draws inspiration from Godot Engine's `AudioDriver` (`drivers/pulseaudio`, `drivers/alsa`, `drivers/wasapi`) and `so_wrap` runtime loading (`godotengine/godot`, MIT License).

## Public API

- `AudioConfig`, `AudioBackend` (`.Auto`, `.Pulse`, `.Alsa`, `.Wasapi`, `.Null`), `AudioError`
- `decode_wav(bytes, target_sample_rate) -> AudioClip` (PCM8, PCM16, IEEE float32, and mono/stereo IMA-ADPCM `0x0011` with linear resampling) and `load_audio_file(path)` (preserves native sample rate with `.mp3` to sibling `.wav` fallback; use pure `caps: []` `gota.audio.{encode_wav_pcm16, encode_wav_ima_adpcm, encode_wav_ima_adpcm_mono}` to encode WAVs)
- `Mixer`: 32 polyphonic one-shot voices, 8 looping tracks with click-free gain ramps, per-clip resampling to active device rate, constant-power stereo panning, smooth master mute ramp, and soft clipper outputting stereo `f32` or interleaved `i16`
- `AudioDevice`: runtime-loaded PulseAudio / ALSA / WASAPI / Null playback sink
- `run_audio_worker`: `std.tasks.PoolTasks` background thread draining `AudioCmd` over `std.sync.Channel`
