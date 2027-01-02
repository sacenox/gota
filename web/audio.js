const DEFAULT_MASTER_GAIN = 0.72;
const MAX_ONESHOT_VOICES = 32;
const DEFAULT_CUTOFF_HZ = 20000;
const MIN_CUTOFF_HZ = 20;
const STEAL_FADE_SEC = 0.006;

const IMA_INDEX_TABLE = new Int8Array([
  -1, -1, -1, -1, 2, 4, 6, 8,
  -1, -1, -1, -1, 2, 4, 6, 8,
]);

const IMA_STEP_TABLE = new Int16Array([
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17,
  19, 21, 23, 25, 28, 31, 34, 37, 41, 45,
  50, 55, 60, 66, 73, 80, 88, 97, 107, 118,
  130, 143, 157, 173, 190, 209, 230, 253, 279, 307,
  337, 371, 408, 449, 494, 544, 598, 658, 724, 796,
  876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066,
  2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358,
  5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899,
  15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
]);

function tagEq(bytes, off, a, b, c, d) {
  return bytes[off] === a && bytes[off + 1] === b && bytes[off + 2] === c && bytes[off + 3] === d;
}

function parseWavHeader(arrayBuffer) {
  if (!arrayBuffer || arrayBuffer.byteLength < 44) return null;
  const bytes = new Uint8Array(arrayBuffer);
  if (!tagEq(bytes, 0, 82, 73, 70, 70) || !tagEq(bytes, 8, 87, 65, 86, 69)) return null;
  const view = new DataView(arrayBuffer);
  let formatTag = 0;
  let channels = 0;
  let sampleRate = 0;
  let blockAlign = 0;
  let bitsPerSample = 0;
  let samplesPerBlock = 0;
  let hasFmt = false;
  let factSamples = 0;
  let dataOff = 0;
  let dataLen = 0;
  let hasData = false;
  let off = 12;
  while (off + 8 <= bytes.length) {
    const chunkSz = view.getUint32(off + 4, true);
    const body = off + 8;
    if (body + chunkSz > bytes.length) break;
    if (tagEq(bytes, off, 102, 109, 116, 32)) {
      if (chunkSz < 16) return null;
      formatTag = view.getUint16(body, true);
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      blockAlign = view.getUint16(body + 12, true);
      bitsPerSample = view.getUint16(body + 14, true);
      if (chunkSz >= 20 && view.getUint16(body + 16, true) >= 2) {
        samplesPerBlock = view.getUint16(body + 18, true);
      }
      hasFmt = true;
    } else if (tagEq(bytes, off, 102, 97, 99, 116)) {
      if (chunkSz >= 4) factSamples = view.getUint32(body, true);
    } else if (tagEq(bytes, off, 100, 97, 116, 97)) {
      dataOff = body;
      dataLen = chunkSz;
      hasData = true;
    }
    off = body + chunkSz + (chunkSz & 1);
  }
  if (!hasFmt || !hasData) return null;
  return { formatTag, channels, sampleRate, blockAlign, bitsPerSample, samplesPerBlock, factSamples, dataOff, dataLen };
}

function decodeImaNibble(code, state) {
  const c = code & 0x0f;
  const step = IMA_STEP_TABLE[state.idx];
  let diff = step >> 3;
  if (c & 1) diff += step >> 2;
  if (c & 2) diff += step >> 1;
  if (c & 4) diff += step;
  let pred = state.pred + ((c & 8) ? -diff : diff);
  if (pred > 32767) pred = 32767;
  else if (pred < -32768) pred = -32768;
  let idx = state.idx + IMA_INDEX_TABLE[c];
  if (idx > 88) idx = 88;
  else if (idx < 0) idx = 0;
  state.pred = pred;
  state.idx = idx;
  return pred / 32768.0;
}

function decodeImaAdpcmWav(decoder, arrayBuffer, wav) {
  const { channels, sampleRate, blockAlign, bitsPerSample, samplesPerBlock, factSamples, dataOff, dataLen } = wav;
  if (channels !== 1 && channels !== 2) throw new Error(`IMA-ADPCM WAV unsupported channels: ${channels}`);
  if (sampleRate === 0) throw new Error('IMA-ADPCM WAV sampleRate equals zero');
  if (bitsPerSample !== 4) throw new Error(`IMA-ADPCM WAV expected 4 bitsPerSample, got ${bitsPerSample}`);
  const hdrBytes = channels * 4;
  if (blockAlign < hdrBytes) throw new Error(`IMA-ADPCM WAV blockAlign ${blockAlign} smaller than header ${hdrBytes}`);
  const derivedSpb = Math.floor(((blockAlign - hdrBytes) * 2) / channels) + 1;
  const spb = samplesPerBlock > 0 ? samplesPerBlock : derivedSpb;
  const numBlocks = Math.ceil(dataLen / blockAlign);
  const maxFrames = numBlocks * spb;
  if (maxFrames === 0) throw new Error('IMA-ADPCM WAV has zero frames');

  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);
  const ch0 = new Float32Array(maxFrames);
  const ch1 = channels === 2 ? new Float32Array(maxFrames) : null;
  const dataEnd = dataOff + dataLen;
  let blkOff = dataOff;
  let written = 0;
  const stL = { pred: 0, idx: 0 };
  const stR = { pred: 0, idx: 0 };
  const leftBlk = new Float32Array(8);
  const rightBlk = new Float32Array(8);

  while (blkOff + hdrBytes <= dataEnd) {
    const blkEnd = Math.min(blkOff + blockAlign, dataEnd);
    if (channels === 1) {
      stL.pred = view.getInt16(blkOff, true);
      stL.idx = Math.min(88, Math.max(0, bytes[blkOff + 2]));
      ch0[written++] = stL.pred / 32768.0;
      let emitted = 1;
      let p = blkOff + 4;
      while (p < blkEnd && emitted < spb) {
        const b = bytes[p++];
        ch0[written++] = decodeImaNibble(b & 0x0f, stL);
        emitted++;
        if (emitted < spb) {
          ch0[written++] = decodeImaNibble((b >> 4) & 0x0f, stL);
          emitted++;
        }
      }
    } else {
      stL.pred = view.getInt16(blkOff, true);
      stL.idx = Math.min(88, Math.max(0, bytes[blkOff + 2]));
      stR.pred = view.getInt16(blkOff + 4, true);
      stR.idx = Math.min(88, Math.max(0, bytes[blkOff + 6]));
      ch0[written] = stL.pred / 32768.0;
      ch1[written] = stR.pred / 32768.0;
      written++;
      let emitted = 1;
      let p = blkOff + 8;
      while (p + 8 <= blkEnd && emitted < spb) {
        for (let j = 0; j < 4; j++) {
          const bl = bytes[p + j];
          leftBlk[j * 2] = decodeImaNibble(bl & 0x0f, stL);
          leftBlk[j * 2 + 1] = decodeImaNibble((bl >> 4) & 0x0f, stL);
        }
        for (let j = 0; j < 4; j++) {
          const br = bytes[p + 4 + j];
          rightBlk[j * 2] = decodeImaNibble(br & 0x0f, stR);
          rightBlk[j * 2 + 1] = decodeImaNibble((br >> 4) & 0x0f, stR);
        }
        p += 8;
        for (let k = 0; k < 8 && emitted < spb; k++) {
          ch0[written] = leftBlk[k];
          ch1[written] = rightBlk[k];
          written++;
          emitted++;
        }
      }
    }
    blkOff += blockAlign;
  }

  const totalFrames = (factSamples > 0 && factSamples < written) ? factSamples : written;
  if (totalFrames === 0) throw new Error('IMA-ADPCM WAV decoded zero frames');
  const audioBuf = decoder.createBuffer(channels, totalFrames, sampleRate);
  audioBuf.getChannelData(0).set(ch0.subarray(0, totalFrames));
  if (ch1) audioBuf.getChannelData(1).set(ch1.subarray(0, totalFrames));
  return audioBuf;
}

async function readAudioResponse(resp, onBytes) {
  if (!onBytes) return resp.arrayBuffer();
  const rawLen = resp.headers?.get('content-length');
  const parsedLen = rawLen !== null && rawLen !== undefined ? Number(rawLen) : 0;
  const contentLen = Number.isFinite(parsedLen) && parsedLen > 0 ? parsedLen : 0;
  if (!resp.body || typeof resp.body.getReader !== 'function') {
    const buf = await resp.arrayBuffer();
    const size = buf.byteLength;
    onBytes(size, Math.max(contentLen, size));
    return buf;
  }
  const reader = resp.body.getReader();
  const chunks = [];
  let loaded = 0;
  onBytes(0, contentLen);
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value && value.byteLength > 0) {
      chunks.push(value);
      loaded += value.byteLength;
      onBytes(loaded, contentLen >= loaded ? contentLen : 0);
    }
  }
  const out = new Uint8Array(loaded);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    out.set(chunks[i], offset);
    offset += chunks[i].byteLength;
  }
  return out.buffer;
}

export function createAudioShell(cueFiles = [], options = {}) {
  const cues = Array.isArray(cueFiles) ? cueFiles.slice() : [];
  const masterLevel = typeof options.masterGain === 'number' ? options.masterGain : DEFAULT_MASTER_GAIN;
  const debounceMs = typeof options.debounceMs === 'number' ? Math.max(0, options.debounceMs) : 0;
  const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
  let ctx = null;
  let masterGain = null;
  let unlocked = false;
  let preloadPromise = null;
  let muted = false;
  let decodedCount = 0;
  let playedCount = 0;
  const buffers = new Array(cues.length).fill(null);
  const failedCues = new Set();
  const lastPlayed = new Float64Array(cues.length);
  const activeLoops = new Map();
  const activeVoices = new Set();

  function normalizeCutoff(hz) {
    const n = typeof hz === 'number' && Number.isFinite(hz) ? hz : DEFAULT_CUTOFF_HZ;
    return Math.max(MIN_CUTOFF_HZ, Math.min(DEFAULT_CUTOFF_HZ, n));
  }

  function needsFilter(hz) {
    return hz < DEFAULT_CUTOFF_HZ - 0.5;
  }

  function valueChanged(a, b) {
    return Math.abs(a - b) > 0.0001;
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC({ latencyHint: 'interactive' });
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.08;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : masterLevel;

      masterGain.connect(comp);
      comp.connect(ctx.destination);
    } catch {
      ctx = null;
      masterGain = null;
    }
    return ctx;
  }

  function createDecodeContext() {
    if (ctx) return ctx;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (OAC) {
      try {
        return new OAC(1, 1, 44100);
      } catch {}
    }
    return ensureContext();
  }

  function preload() {
    if (preloadPromise) return preloadPromise;
    const activeEntries = [];
    for (let id = 0; id < cues.length; id++) {
      if (cues[id]) activeEntries.push({ id, path: cues[id] });
    }
    if (activeEntries.length === 0) return Promise.resolve();
    const decoder = createDecodeContext();
    if (!decoder) {
      if (onProgress) {
        for (let idx = 0; idx < activeEntries.length; idx++) {
          onProgress({ index: idx, path: activeEntries[idx].path, bytesLoaded: 0, bytesTotal: 0, done: true });
        }
      }
      return Promise.resolve();
    }
    preloadPromise = Promise.all(activeEntries.map(async ({ id, path }, index) => {
      let lastLoaded = 0;
      let lastTotal = 0;
      try {
        const resp = await fetch(path);
        if (!resp.ok) {
          console.warn(`[gota.audio] Failed to fetch cue ${path}: HTTP ${resp.status}`);
          failedCues.add(path);
          return;
        }
        const arr = await readAudioResponse(resp, onProgress ? (loaded, total) => {
          lastLoaded = loaded;
          lastTotal = total;
          onProgress({ index, path, bytesLoaded: loaded, bytesTotal: total, done: false });
        } : null);
        lastLoaded = arr.byteLength;
        lastTotal = Math.max(lastTotal, lastLoaded);
        const wav = parseWavHeader(arr);
        if (wav && wav.formatTag === 0x0011) {
          buffers[id] = decodeImaAdpcmWav(decoder, arr, wav);
        } else {
          buffers[id] = await decoder.decodeAudioData(arr);
        }
        decodedCount++;
      } catch (err) {
        console.warn(`[gota.audio] Failed to decode cue ${path}:`, err);
        failedCues.add(path);
      } finally {
        if (onProgress) {
          onProgress({ index, path, bytesLoaded: lastLoaded, bytesTotal: Math.max(lastTotal, lastLoaded), done: true });
        }
      }
    }));
    return preloadPromise;
  }

  if (options.autoPreload !== false && cues.length > 0) {
    preload();
  }

  function unlock() {
    const ac = ensureContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    unlocked = true;
    if (!preloadPromise) preload();
  }

  function stopLoopVoice(id, voice) {
    if (!voice) return;
    if (voice.stopTimer) {
      clearTimeout(voice.stopTimer);
      voice.stopTimer = null;
    }
    try {
      voice.src.stop();
    } catch {}
    try {
      voice.src.disconnect();
      voice.gain.disconnect();
      voice.filter?.disconnect();
      voice.panner?.disconnect();
    } catch {}
    activeLoops.delete(id);
  }

  function fadeOutLoop(id, voice) {
    if (!voice || voice.stopping) return;
    voice.stopping = true;
    voice.gainTarget = 0;
    if (ctx) {
      voice.gain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.025);
    }
    voice.stopTimer = setTimeout(() => {
      if (voice.stopping) stopLoopVoice(id, voice);
    }, 140);
  }

  function setMuted(nextMuted) {
    const next = Boolean(nextMuted);
    if (next === muted) return;
    muted = next;
    if (!ctx || !masterGain) return;
    masterGain.gain.setTargetAtTime(muted ? 0 : masterLevel, ctx.currentTime, 0.02);
    if (muted) {
      for (const [id, voice] of activeLoops.entries()) {
        fadeOutLoop(id, voice);
      }
    }
  }

  function play(id, vol = 0.8, pitch = 1.0, pan = 0.0, cutoff = DEFAULT_CUTOFF_HZ) {
    if (muted || !unlocked || !ctx || !masterGain) return;
    const idx = Math.round(id);
    if (idx <= 0 || idx >= buffers.length) return;
    const buf = buffers[idx];
    if (!buf) return;
    const gainVal = Math.max(0.0, Math.min(1.5, typeof vol === 'number' && Number.isFinite(vol) ? vol : 0.8));
    if (gainVal <= 0.0) return;
    if (debounceMs > 0) {
      const now = performance.now();
      if (now - lastPlayed[idx] < debounceMs) return;
      lastPlayed[idx] = now;
    }
    const cutoffVal = normalizeCutoff(cutoff);
    let victim = null;
    if (activeVoices.size >= MAX_ONESHOT_VOICES) {
      for (const voice of activeVoices) {
        if (!victim) {
          victim = voice;
          continue;
        }
        if (voice.gainVal < victim.gainVal - 0.000001 ||
            (Math.abs(voice.gainVal - victim.gainVal) <= 0.000001 && voice.startedAt < victim.startedAt)) {
          victim = voice;
        }
      }
    }
    if (victim) {
      activeVoices.delete(victim);
      victim.stopping = true;
      const now = ctx.currentTime;
      try {
        victim.gain.gain.cancelScheduledValues(now);
        victim.gain.gain.setValueAtTime(victim.gain.gain.value, now);
        victim.gain.gain.linearRampToValueAtTime(0.0, now + STEAL_FADE_SEC);
      } catch {}
      setTimeout(() => {
        try {
          victim.src.stop();
        } catch {}
        try {
          victim.src.disconnect();
          victim.gain.disconnect();
          victim.filter?.disconnect();
          victim.panner?.disconnect();
        } catch {}
      }, Math.ceil(STEAL_FADE_SEC * 1000) + 8);
    }
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const rateVal = typeof pitch === 'number' && Number.isFinite(pitch) ? pitch : 1.0;
      src.playbackRate.value = Math.max(0.5, Math.min(2.0, rateVal));

      const gain = ctx.createGain();
      if (victim) {
        gain.gain.setValueAtTime(0.0, now);
        gain.gain.linearRampToValueAtTime(gainVal, now + STEAL_FADE_SEC);
      } else {
        gain.gain.value = gainVal;
      }

      let filter = null;
      src.connect(gain);
      let tail = gain;
      if (needsFilter(cutoffVal)) {
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cutoffVal;
        filter.Q.value = 0.5;
        gain.connect(filter);
        tail = filter;
      }
      let panner = null;
      if (ctx.createStereoPanner) {
        panner = ctx.createStereoPanner();
        const panVal = typeof pan === 'number' && Number.isFinite(pan) ? pan : 0.0;
        panner.pan.value = Math.max(-1.0, Math.min(1.0, panVal));
        tail.connect(panner);
        panner.connect(masterGain);
      } else {
        tail.connect(masterGain);
      }
      const voice = { src, gain, filter, panner, gainVal, cutoff: cutoffVal, startedAt: now, stopping: false };
      activeVoices.add(voice);
      src.onended = () => {
        activeVoices.delete(voice);
        try {
          src.disconnect();
          gain.disconnect();
          filter?.disconnect();
          panner?.disconnect();
        } catch {}
      };
      src.start();
      playedCount++;
    } catch {}
  }

  function playEvents(float32Array, count, offset = 0, stride = 4) {
    if (!float32Array || count <= 0) return;
    const width = stride >= 5 ? stride : 4;
    const limit = Math.min(count, Math.floor((float32Array.length - offset) / width));
    for (let k = 0; k < limit; k++) {
      const s = offset + k * width;
      const cutoff = width >= 5 ? float32Array[s + 4] : DEFAULT_CUTOFF_HZ;
      play(float32Array[s], float32Array[s + 1], float32Array[s + 2], float32Array[s + 3], cutoff);
    }
  }

  function applyLoopCutoff(voice, cutoffVal, now) {
    if (needsFilter(cutoffVal)) {
      if (!voice.filter) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cutoffVal;
        filter.Q.value = 0.5;
        try { voice.gain.disconnect(); } catch {}
        voice.gain.connect(filter);
        if (voice.panner) filter.connect(voice.panner);
        else filter.connect(masterGain);
        voice.filter = filter;
      } else {
        voice.filter.frequency.setTargetAtTime(cutoffVal, now, 0.025);
      }
    } else if (voice.filter) {
      const filter = voice.filter;
      try { voice.gain.disconnect(); } catch {}
      if (voice.panner) voice.gain.connect(voice.panner);
      else voice.gain.connect(masterGain);
      try { filter.disconnect(); } catch {}
      voice.filter = null;
    }
  }

  function updateLoops(float32Array, count, offset = 0, stride = 4) {
    const seen = new Set();
    if (!muted && unlocked && ctx && masterGain && float32Array && count > 0) {
      const width = stride >= 5 ? stride : 4;
      const limit = Math.min(count, Math.floor((float32Array.length - offset) / width));
      const now = ctx.currentTime;
      for (let k = 0; k < limit; k++) {
        const s = offset + k * width;
        const idx = Math.round(float32Array[s]);
        const rawGain = float32Array[s + 1];
        const rawPitch = float32Array[s + 2];
        const rawPan = float32Array[s + 3];
        const rawCutoff = width >= 5 ? float32Array[s + 4] : DEFAULT_CUTOFF_HZ;
        if (idx <= 0 || idx >= buffers.length) continue;
        const buf = buffers[idx];
        if (!buf) continue;
        const gainVal = Math.max(0.0, Math.min(1.5, Number.isFinite(rawGain) ? rawGain : 0.0));
        if (gainVal <= 0.001) continue;
        const rateVal = Math.max(0.25, Math.min(4.0, Number.isFinite(rawPitch) ? rawPitch : 1.0));
        const panVal = Math.max(-1.0, Math.min(1.0, Number.isFinite(rawPan) ? rawPan : 0.0));
        const cutoffVal = normalizeCutoff(rawCutoff);
        seen.add(idx);

        let voice = activeLoops.get(idx);
        if (!voice) {
          try {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.loop = true;
            src.playbackRate.value = rateVal;

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.setTargetAtTime(gainVal, now, 0.025);

            let filter = null;
            src.connect(gain);
            let tail = gain;
            if (needsFilter(cutoffVal)) {
              filter = ctx.createBiquadFilter();
              filter.type = 'lowpass';
              filter.frequency.value = cutoffVal;
              filter.Q.value = 0.5;
              gain.connect(filter);
              tail = filter;
            }
            let panner = null;
            if (ctx.createStereoPanner) {
              panner = ctx.createStereoPanner();
              panner.pan.value = panVal;
              tail.connect(panner);
              panner.connect(masterGain);
            } else {
              tail.connect(masterGain);
            }
            src.start();
            voice = {
              src, gain, panner, filter,
              gainTarget: gainVal,
              pitchTarget: rateVal,
              panTarget: panVal,
              cutoffTarget: cutoffVal,
              stopping: false,
              stopTimer: null,
            };
            activeLoops.set(idx, voice);
          } catch {}
        } else {
          if (voice.stopping) {
            voice.stopping = false;
            if (voice.stopTimer) {
              clearTimeout(voice.stopTimer);
              voice.stopTimer = null;
            }
          }
          if (valueChanged(voice.gainTarget, gainVal)) {
            voice.gainTarget = gainVal;
            voice.gain.gain.setTargetAtTime(gainVal, now, 0.025);
          }
          if (valueChanged(voice.pitchTarget, rateVal)) {
            voice.pitchTarget = rateVal;
            voice.src.playbackRate.setTargetAtTime(rateVal, now, 0.025);
          }
          if (voice.panner && valueChanged(voice.panTarget, panVal)) {
            voice.panTarget = panVal;
            voice.panner.pan.setTargetAtTime(panVal, now, 0.025);
          }
          if (valueChanged(voice.cutoffTarget, cutoffVal)) {
            voice.cutoffTarget = cutoffVal;
            applyLoopCutoff(voice, cutoffVal, now);
          }
        }
      }
    }
    for (const [id, voice] of activeLoops.entries()) {
      if (!seen.has(id)) {
        fadeOutLoop(id, voice);
      }
    }
  }

  function getFailedCues() {
    return Array.from(failedCues);
  }

  function stats() {
    let totalCues = 0;
    for (let i = 0; i < cues.length; i++) {
      if (cues[i]) totalCues++;
    }
    return {
      state: ctx ? ctx.state : 'uninitialized',
      decodedCount,
      totalCues,
      playedCount,
      activeLoops: activeLoops.size,
      activeVoices: activeVoices.size,
      muted,
      failedCues: getFailedCues(),
    };
  }

  function getBuffer(id) {
    const idx = Math.round(id);
    return idx >= 0 && idx < buffers.length ? buffers[idx] : null;
  }

  return { unlock, preload, setMuted, play, playEvents, updateLoops, getFailedCues, getBuffer, stats };
}
