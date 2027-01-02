const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;

const COMPONENT_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function identityMat4() {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ]);
}

function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const c4 = c * 4;
    const b0 = b[c4];
    const b1 = b[c4 + 1];
    const b2 = b[c4 + 2];
    const b3 = b[c4 + 3];
    out[c4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

export function composeTrs(t, q, s, out = new Float32Array(16)) {
  const [x, y, z, w] = q;
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  const [sx, sy, sz] = s;
  out[0] = (1 - (yy + zz)) * sx;
  out[1] = (xy + wz) * sx;
  out[2] = (xz - wy) * sx;
  out[3] = 0;
  out[4] = (xy - wz) * sy;
  out[5] = (1 - (xx + zz)) * sy;
  out[6] = (yz + wx) * sy;
  out[7] = 0;
  out[8] = (xz + wy) * sz;
  out[9] = (yz - wx) * sz;
  out[10] = (1 - (xx + yy)) * sz;
  out[11] = 0;
  out[12] = t[0];
  out[13] = t[1];
  out[14] = t[2];
  out[15] = 1;
  return out;
}

function nodeLocalMatrix(node) {
  if (node.matrix) return new Float32Array(node.matrix);
  const t = node.translation ?? [0, 0, 0];
  const r = node.rotation ?? [0, 0, 0, 1];
  const s = node.scale ?? [1, 1, 1];
  return composeTrs(t, r, s);
}

function createSolidTexture(gl, rgba, srgb) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return tex;
}

export function createFallbackTextures(gl) {
  return {
    whiteSrgb: createSolidTexture(gl, [255, 255, 255, 255], true),
    whiteLinear: createSolidTexture(gl, [255, 255, 255, 255], false),
    flatNormal: createSolidTexture(gl, [128, 128, 255, 255], false),
    blackSrgb: createSolidTexture(gl, [0, 0, 0, 255], true),
  };
}

function cutoffByte(cutoff) {
  const c = Math.min(1, Math.max(0, cutoff));
  return Math.min(255, Math.max(0, Math.round(c * 255)));
}

function alphaCoverageBytes(data, cutoff) {
  const n = (data.length / 4) | 0;
  if (n === 0) return 0;
  const cut = cutoffByte(cutoff);
  let count = 0;
  for (let i = 0; i < n; i++) {
    if (data[i * 4 + 3] >= cut) count++;
  }
  return count / n;
}

function rescaleAlphaCoverage(data, cutoff, targetCoverage) {
  const n = (data.length / 4) | 0;
  if (n === 0) return;
  const cut = cutoffByte(cutoff);
  const target = Math.min(1, Math.max(0, targetCoverage));
  const targetCount = Math.round(target * n);
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) hist[data[i * 4 + 3]]++;
  let acc = 0;
  let threshold = 0;
  let found = false;
  for (let a = 255; a >= 0; a--) {
    const next = acc + hist[a];
    if (next >= targetCount) {
      threshold = a;
      found = true;
      break;
    }
    acc = next;
  }
  if (!found) threshold = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4 + 3;
    const v = data[o];
    let mapped;
    if (v < threshold) {
      mapped = threshold <= 0 ? 0 : Math.round((v * cut) / threshold);
    } else {
      const span = 255 - threshold;
      mapped = span <= 0 ? 255 : cut + Math.round(((v - threshold) * (255 - cut)) / span);
    }
    data[o] = mapped < 0 ? 0 : mapped > 255 ? 255 : mapped;
  }
}

function downsampleRgbaHalf(src, w, h) {
  const nw = Math.max(1, w >> 1);
  const nh = Math.max(1, h >> 1);
  const out = new Uint8Array(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    const y0 = Math.min(y * 2, h - 1);
    const y1 = Math.min(y * 2 + 1, h - 1);
    for (let x = 0; x < nw; x++) {
      const x0 = Math.min(x * 2, w - 1);
      const x1 = Math.min(x * 2 + 1, w - 1);
      const i00 = (y0 * w + x0) * 4;
      const i10 = (y0 * w + x1) * 4;
      const i01 = (y1 * w + x0) * 4;
      const i11 = (y1 * w + x1) * 4;
      const d = (y * nw + x) * 4;
      for (let c = 0; c < 4; c++) {
        out[d + c] = (src[i00 + c] + src[i10 + c] + src[i01 + c] + src[i11 + c] + 2) >> 2;
      }
    }
  }
  return { data: out, w: nw, h: nh };
}

export function uploadCoverageMipChain(gl, rgba, width, height, internalFormat, cutoff) {
  let w = width;
  let h = height;
  let cur = new Uint8Array(rgba);
  const targetCoverage = alphaCoverageBytes(cur, cutoff);
  let level = 0;
  for (;;) {
    if (level > 0) {
      const next = downsampleRgbaHalf(cur, w, h);
      cur = next.data;
      w = next.w;
      h = next.h;
      rescaleAlphaCoverage(cur, cutoff, targetCoverage);
    }
    gl.texImage2D(gl.TEXTURE_2D, level, internalFormat, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, cur);
    if (w <= 1 && h <= 1) break;
    level++;
  }
}

function setCoverageTexParams(gl, maxAniso, anisoExt) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  if (anisoExt && maxAniso > 1) {
    gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
  }
}

function uploadBitmap(gl, bitmap, srgb, maxAniso, anisoExt, maskCutoff = 0) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  if (maskCutoff > 0 && typeof document !== 'undefined' && bitmap.width > 0 && bitmap.height > 0) {
    const scratch = document.createElement('canvas');
    scratch.width = bitmap.width;
    scratch.height = bitmap.height;
    const ctx = scratch.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(bitmap, 0, 0);
      const imgData = ctx.getImageData(0, 0, scratch.width, scratch.height);
      const fmt = srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8;
      uploadCoverageMipChain(gl, imgData.data, scratch.width, scratch.height, fmt, maskCutoff);
      setCoverageTexParams(gl, maxAniso, anisoExt);
      return tex;
    }
  }
  const levels = 1 + Math.floor(Math.log2(Math.max(1, bitmap.width, bitmap.height)));
  gl.texStorage2D(gl.TEXTURE_2D, levels, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, bitmap.width, bitmap.height);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  gl.generateMipmap(gl.TEXTURE_2D);
  setCoverageTexParams(gl, maxAniso, anisoExt);
  return tex;
}

const KTX2_IDENTIFIER = [0xAB, 0x4B, 0x54, 0x58, 0x20, 0x32, 0x30, 0xBB, 0x0D, 0x0A, 0x1A, 0x0A];
const KTX2_HEADER_BYTES = 80;
const KTX2_LEVEL_ENTRY_BYTES = 24;
const KTX2_MAX_DIM = 16384;
const KTX2_MAX_LEVEL_BYTES = 67108864;
const BCN_MAX_RGBA_BYTES = 268435456;

const KTX2_FORMATS = Object.freeze({
  131: Object.freeze({ vkFormat: 131, name: 'BC1_UNORM', kind: 1, srgb: false, blockBytes: 8 }),
  132: Object.freeze({ vkFormat: 132, name: 'BC1_SRGB', kind: 1, srgb: true, blockBytes: 8 }),
  137: Object.freeze({ vkFormat: 137, name: 'BC3_UNORM', kind: 3, srgb: false, blockBytes: 16 }),
  138: Object.freeze({ vkFormat: 138, name: 'BC3_SRGB', kind: 3, srgb: true, blockBytes: 16 }),
  141: Object.freeze({ vkFormat: 141, name: 'BC5_UNORM', kind: 5, srgb: false, blockBytes: 16 }),
});

function asByteView(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) return Uint8Array.from(input);
  throw new Error('Expected binary bytes.');
}

export function isKtx2Bytes(input) {
  let bytes;
  try {
    bytes = asByteView(input);
  } catch {
    return false;
  }
  if (bytes.byteLength < 12) return false;
  for (let i = 0; i < 12; i++) {
    if (bytes[i] !== KTX2_IDENTIFIER[i]) return false;
  }
  return true;
}

function normalizeBcnKind(format) {
  if (typeof format === 'number') {
    const info = KTX2_FORMATS[format];
    return info ? info.kind : 0;
  }
  if (typeof format === 'string') {
    const upper = format.toUpperCase().replace(/[-\s]/g, '_');
    if (upper.includes('BC1')) return 1;
    if (upper.includes('BC3')) return 3;
    if (upper.includes('BC5')) return 5;
    const n = Number(format);
    if (Number.isInteger(n) && KTX2_FORMATS[n]) return KTX2_FORMATS[n].kind;
    return 0;
  }
  if (format && typeof format === 'object') {
    if (format.kind === 1 || format.kind === 3 || format.kind === 5) return format.kind;
    if (typeof format.vkFormat === 'number' && KTX2_FORMATS[format.vkFormat]) {
      return KTX2_FORMATS[format.vkFormat].kind;
    }
    if (typeof format.name === 'string') return normalizeBcnKind(format.name);
  }
  return 0;
}

function bcnBlockBytes(format, kind) {
  if (format && typeof format === 'object' && typeof format.blockBytes === 'number') return format.blockBytes;
  if (typeof format === 'number' && KTX2_FORMATS[format]) return KTX2_FORMATS[format].blockBytes;
  if (kind === 1) return 8;
  if (kind === 3 || kind === 5) return 16;
  return 0;
}

export function bcnLevelByteSize(format, width, height) {
  const kind = normalizeBcnKind(format);
  const blockBytes = bcnBlockBytes(format, kind);
  if (!kind || !blockBytes) return 0;
  if (!Number.isInteger(width) || !Number.isInteger(height)) return 0;
  if (width <= 0 || height <= 0 || width > KTX2_MAX_DIM || height > KTX2_MAX_DIM) return 0;
  const blocksX = Math.floor((width + 3) / 4);
  const blocksY = Math.floor((height + 3) / 4);
  const total = blocksX * blocksY * blockBytes;
  return Number.isSafeInteger(total) ? total : 0;
}

function readU64Safe(view, offset) {
  const lo = view.getUint32(offset, true);
  const hi = view.getUint32(offset + 4, true);
  if (hi > 0x1fffff) return -1;
  return hi * 0x100000000 + lo;
}

export function parseKtx2(input) {
  const bytes = asByteView(input);
  if (!isKtx2Bytes(bytes)) throw new Error('KTX2 identifier mismatch.');
  if (bytes.byteLength < KTX2_HEADER_BYTES) throw new Error('KTX2 header truncated.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const vkFormat = view.getUint32(12, true);
  const info = KTX2_FORMATS[vkFormat];
  if (!info) throw new Error(`Unsupported KTX2 vkFormat ${vkFormat}.`);
  const typeSize = view.getUint32(16, true);
  if (typeSize !== 1) throw new Error('KTX2 block-compressed textures require typeSize == 1.');
  const width = view.getUint32(20, true);
  const height = view.getUint32(24, true);
  const pixelDepth = view.getUint32(28, true);
  const layerCount = view.getUint32(32, true);
  const faceCount = view.getUint32(36, true);
  const levelCount = view.getUint32(40, true);
  const supercompressionScheme = view.getUint32(44, true);
  if (width === 0 || height === 0 || width > KTX2_MAX_DIM || height > KTX2_MAX_DIM) {
    throw new Error('KTX2 base dimensions out of range.');
  }
  if (pixelDepth !== 0 || layerCount !== 0 || faceCount !== 1) {
    throw new Error('KTX2 unsupported depth, layers, or faces.');
  }
  let maxLevels = 1;
  let m = Math.max(width, height);
  while (m > 1) {
    m = m >> 1;
    maxLevels++;
  }
  if (levelCount === 0 || levelCount > maxLevels) throw new Error('KTX2 invalid mip level count.');
  if (supercompressionScheme !== 0 && supercompressionScheme !== 3) {
    throw new Error('KTX2 unsupported supercompression scheme.');
  }
  const tableBytes = KTX2_HEADER_BYTES + KTX2_LEVEL_ENTRY_BYTES * levelCount;
  if (bytes.byteLength < tableBytes) throw new Error('KTX2 level index truncated.');
  const starts = [];
  const ends = [];
  const mips = [];
  for (let i = 0; i < levelCount; i++) {
    const entry = KTX2_HEADER_BYTES + KTX2_LEVEL_ENTRY_BYTES * i;
    const byteOffset = readU64Safe(view, entry);
    const byteLength = readU64Safe(view, entry + 8);
    const uncompressedByteLength = readU64Safe(view, entry + 16);
    if (byteOffset < 0 || byteLength < 0 || uncompressedByteLength < 0) {
      throw new Error('KTX2 level index integer overflow.');
    }
    if (byteOffset < tableBytes) throw new Error('KTX2 level payload overlaps header or level index.');
    if (
      byteLength === 0
      || byteOffset > bytes.byteLength
      || byteLength > bytes.byteLength - byteOffset
    ) {
      throw new Error('KTX2 level payload exceeds input bounds.');
    }
    const byteEnd = byteOffset + byteLength;
    for (let p = 0; p < starts.length; p++) {
      if (byteOffset < ends[p] && starts[p] < byteEnd) throw new Error('KTX2 level byte ranges overlap.');
    }
    starts.push(byteOffset);
    ends.push(byteEnd);
    const mw = Math.max(1, width >> i);
    const mh = Math.max(1, height >> i);
    const expected = bcnLevelByteSize(info, mw, mh);
    if (expected === 0 || expected > KTX2_MAX_LEVEL_BYTES) {
      throw new Error('KTX2 mip level byte size exceeds cap.');
    }
    if (supercompressionScheme === 3) {
      if (uncompressedByteLength !== expected) throw new Error('KTX2 uncompressed length mismatch.');
    } else if (byteLength !== expected || uncompressedByteLength !== expected) {
      throw new Error('KTX2 uncompressed length mismatch.');
    }
    mips.push({
      width: mw,
      height: mh,
      byteOffset,
      byteLength,
      uncompressedByteLength,
      data: bytes.subarray(byteOffset, byteEnd),
    });
  }
  return {
    vkFormat,
    format: info.name,
    formatInfo: info,
    formatName: info.name,
    width,
    height,
    levelCount,
    supercompressionScheme,
    mips,
  };
}

export async function inflateZlib(input, maxBytes = KTX2_MAX_LEVEL_BYTES) {
  const bytes = asByteView(input);
  if (typeof DecompressionStream !== 'function') {
    throw new Error('KTX2 inflate failed: DecompressionStream is unavailable.');
  }
  const limit = Number.isFinite(maxBytes) && maxBytes > 0
    ? Math.min(Math.floor(maxBytes), KTX2_MAX_LEVEL_BYTES)
    : KTX2_MAX_LEVEL_BYTES;
  let reader = null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    reader = stream.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel().catch(() => {});
        throw new Error(`inflated payload exceeds ${limit} byte cap.`);
      }
      chunks.push(value);
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      out.set(chunks[i], offset);
      offset += chunks[i].byteLength;
    }
    return out;
  } catch (err) {
    if (reader) await reader.cancel().catch(() => {});
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.startsWith('KTX2 inflate failed:')) throw err;
    throw new Error(`KTX2 inflate failed: ${msg}`);
  }
}

export async function decodeKtx2(input) {
  const parsed = parseKtx2(input);
  const mips = [];
  for (let i = 0; i < parsed.mips.length; i++) {
    const mip = parsed.mips[i];
    let data = mip.data;
    if (parsed.supercompressionScheme === 3) {
      data = await inflateZlib(mip.data, mip.uncompressedByteLength);
      if (data.byteLength !== mip.uncompressedByteLength) {
        throw new Error('KTX2 inflated length mismatch.');
      }
    }
    mips.push({ width: mip.width, height: mip.height, data });
  }
  return {
    vkFormat: parsed.vkFormat,
    format: parsed.format,
    formatInfo: parsed.formatInfo,
    formatName: parsed.formatName,
    width: parsed.width,
    height: parsed.height,
    mips,
  };
}

function r565(c) {
  const v = (c >>> 11) & 31;
  return (v << 3) | (v >> 2);
}

function g565(c) {
  const v = (c >>> 5) & 63;
  return (v << 2) | (v >> 4);
}

function b565(c) {
  const v = c & 31;
  return (v << 3) | (v >> 2);
}

function decodeBc1Into(blocks, off, out) {
  const c0 = blocks[off] | (blocks[off + 1] << 8);
  const c1 = blocks[off + 2] | (blocks[off + 3] << 8);
  const idxBits = (
    blocks[off + 4]
    | (blocks[off + 5] << 8)
    | (blocks[off + 6] << 16)
    | (blocks[off + 7] << 24)
  ) >>> 0;
  const r0 = r565(c0);
  const g0 = g565(c0);
  const b0 = b565(c0);
  const r1 = r565(c1);
  const g1 = g565(c1);
  const b1 = b565(c1);
  let r2;
  let g2;
  let b2;
  let r3;
  let g3;
  let b3;
  let a3;
  if (c0 > c1) {
    r2 = Math.floor((2 * r0 + r1) / 3);
    g2 = Math.floor((2 * g0 + g1) / 3);
    b2 = Math.floor((2 * b0 + b1) / 3);
    r3 = Math.floor((r0 + 2 * r1) / 3);
    g3 = Math.floor((g0 + 2 * g1) / 3);
    b3 = Math.floor((b0 + 2 * b1) / 3);
    a3 = 255;
  } else {
    r2 = Math.floor((r0 + r1) / 2);
    g2 = Math.floor((g0 + g1) / 2);
    b2 = Math.floor((b0 + b1) / 2);
    r3 = 0;
    g3 = 0;
    b3 = 0;
    a3 = 0;
  }
  for (let i = 0; i < 16; i++) {
    const idx = (idxBits >>> (i * 2)) & 3;
    const o = i * 4;
    if (idx === 0) {
      out[o] = r0;
      out[o + 1] = g0;
      out[o + 2] = b0;
      out[o + 3] = 255;
    } else if (idx === 1) {
      out[o] = r1;
      out[o + 1] = g1;
      out[o + 2] = b1;
      out[o + 3] = 255;
    } else if (idx === 2) {
      out[o] = r2;
      out[o + 1] = g2;
      out[o + 2] = b2;
      out[o + 3] = 255;
    } else {
      out[o] = r3;
      out[o + 1] = g3;
      out[o + 2] = b3;
      out[o + 3] = a3;
    }
  }
}

function decodeBc4Into(blocks, off, out, pal) {
  const a0 = blocks[off];
  const a1 = blocks[off + 1];
  pal[0] = a0;
  pal[1] = a1;
  if (a0 > a1) {
    for (let k = 2; k < 8; k++) {
      pal[k] = Math.floor(((8 - k) * a0 + (k - 1) * a1) / 7);
    }
  } else {
    for (let k = 2; k < 6; k++) {
      pal[k] = Math.floor(((6 - k) * a0 + (k - 1) * a1) / 5);
    }
    pal[6] = 0;
    pal[7] = 255;
  }
  let bits = 0;
  let mult = 1;
  for (let j = 0; j < 6; j++) {
    bits += blocks[off + 2 + j] * mult;
    mult *= 256;
  }
  let div = 1;
  for (let i = 0; i < 16; i++) {
    const idx = Math.floor(bits / div) % 8;
    out[i] = pal[idx];
    div *= 8;
  }
}

function putBcnPixel(out, width, height, x, y, r, g, b, a) {
  if (x >= width || y >= height) return;
  const o = (y * width + x) * 4;
  out[o] = r;
  out[o + 1] = g;
  out[o + 2] = b;
  out[o + 3] = a;
}

export function decodeBcnLevelRgba(format, width, height, blocks) {
  const kind = normalizeBcnKind(format);
  const blockBytes = bcnBlockBytes(format, kind);
  if (!kind || !blockBytes) return new Uint8Array(0);
  if (!Number.isInteger(width) || !Number.isInteger(height)) return new Uint8Array(0);
  if (width <= 0 || height <= 0 || width > KTX2_MAX_DIM || height > KTX2_MAX_DIM) return new Uint8Array(0);
  const rgbaBytes = width * height * 4;
  if (!Number.isSafeInteger(rgbaBytes) || rgbaBytes <= 0 || rgbaBytes > BCN_MAX_RGBA_BYTES) return new Uint8Array(0);
  const need = bcnLevelByteSize(format, width, height);
  if (need === 0) return new Uint8Array(0);
  const src = asByteView(blocks);
  if (src.byteLength < need) return new Uint8Array(0);
  const out = new Uint8Array(rgbaBytes);
  const blocksX = Math.floor((width + 3) / 4);
  const blocksY = Math.floor((height + 3) / 4);
  const pix = new Uint8Array(64);
  const av = new Uint8Array(16);
  const gv = new Uint8Array(16);
  const pal = new Int32Array(8);
  for (let by = 0; by < blocksY; by++) {
    for (let bx = 0; bx < blocksX; bx++) {
      const off = (by * blocksX + bx) * blockBytes;
      if (kind === 1) {
        decodeBc1Into(src, off, pix);
        for (let ty = 0; ty < 4; ty++) {
          for (let tx = 0; tx < 4; tx++) {
            const o = (ty * 4 + tx) * 4;
            putBcnPixel(out, width, height, bx * 4 + tx, by * 4 + ty, pix[o], pix[o + 1], pix[o + 2], pix[o + 3]);
          }
        }
      } else if (kind === 3) {
        decodeBc4Into(src, off, av, pal);
        decodeBc1Into(src, off + 8, pix);
        for (let ty = 0; ty < 4; ty++) {
          for (let tx = 0; tx < 4; tx++) {
            const i = ty * 4 + tx;
            const o = i * 4;
            putBcnPixel(out, width, height, bx * 4 + tx, by * 4 + ty, pix[o], pix[o + 1], pix[o + 2], av[i]);
          }
        }
      } else {
        decodeBc4Into(src, off, av, pal);
        decodeBc4Into(src, off + 8, gv, pal);
        for (let ty = 0; ty < 4; ty++) {
          for (let tx = 0; tx < 4; tx++) {
            const i = ty * 4 + tx;
            const nx = Math.fround(Math.fround(av[i] / 127.5) - 1.0);
            const ny = Math.fround(Math.fround(gv[i] / 127.5) - 1.0);
            const nz2 = Math.fround(
              Math.fround(Math.fround(1.0 - Math.fround(nx * nx)) - Math.fround(ny * ny)),
            );
            const nz = nz2 > 0 ? Math.fround(Math.sqrt(nz2)) : 0.0;
            const t1 = Math.fround(nz * 0.5);
            const t2 = Math.fround(t1 + 0.5);
            const t3 = Math.fround(t2 * 255.0);
            const rounded = Math.round(t3);
            const blue = rounded < 0 ? 0 : rounded > 255 ? 255 : rounded;
            putBcnPixel(out, width, height, bx * 4 + tx, by * 4 + ty, av[i], gv[i], blue, 255);
          }
        }
      }
    }
  }
  return out;
}

export function unpackBcnLevel(format, width, height, blocks) {
  return decodeBcnLevelRgba(format, width, height, blocks);
}

function resolveCompressedGlFormat(info, caps) {
  if (!info) return 0;
  if (info.vkFormat === 131) {
    return caps.s3tc ? (caps.s3tc.COMPRESSED_RGB_S3TC_DXT1_EXT || 0x83F0) : 0;
  }
  if (info.vkFormat === 132) {
    return caps.s3tcSrgb ? (caps.s3tcSrgb.COMPRESSED_SRGB_S3TC_DXT1_EXT || 0x8C4C) : 0;
  }
  if (info.vkFormat === 137) {
    return caps.s3tc ? (caps.s3tc.COMPRESSED_RGBA_S3TC_DXT5_EXT || 0x83F3) : 0;
  }
  if (info.vkFormat === 138) {
    return caps.s3tcSrgb ? (caps.s3tcSrgb.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT || 0x8C4F) : 0;
  }
  if (info.vkFormat === 141) {
    return caps.rgtc ? (caps.rgtc.COMPRESSED_RED_GREEN_RGTC2_EXT || 0x8DBD) : 0;
  }
  return 0;
}

function uploadKtx2Texture(gl, ktx, maxAniso, anisoExt, caps) {
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const info = ktx.formatInfo || KTX2_FORMATS[ktx.vkFormat];
  const glFmt = resolveCompressedGlFormat(info, caps);
  const mips = ktx.mips;
  try {
    if (glFmt !== 0) {
      for (let i = 0; i < mips.length; i++) {
        const mip = mips[i];
        gl.compressedTexImage2D(gl.TEXTURE_2D, i, glFmt, mip.width, mip.height, 0, mip.data);
      }
    } else {
      const internalFormat = info.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8;
      for (let i = 0; i < mips.length; i++) {
        const mip = mips[i];
        const rgba = decodeBcnLevelRgba(info, mip.width, mip.height, mip.data);
        gl.texImage2D(gl.TEXTURE_2D, i, internalFormat, mip.width, mip.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      }
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, mips.length - 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips.length > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (anisoExt && maxAniso > 1) {
      gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
    }
    return tex;
  } catch (err) {
    gl.deleteTexture(tex);
    throw err;
  }
}

function accessorBytes(gltf, bin, index) {
  const acc = gltf.accessors[index];
  const view = gltf.bufferViews[acc.bufferView];
  const count = TYPE_COUNT[acc.type];
  const size = COMPONENT_SIZE[acc.componentType];
  const stride = view.byteStride ?? count * size;
  const start = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const byteLen = acc.count > 0 ? (acc.count - 1) * stride + count * size : 0;
  return {
    acc,
    stride,
    count,
    size,
    bytes: new Uint8Array(bin.buffer, bin.byteOffset + start, byteLen),
  };
}

function createAttrBuffer(gl, gltf, bin, index, loc, forcedNormalized) {
  const { acc, stride, count, size, bytes } = accessorBytes(gltf, bin, index);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
  const packedStride = stride === count * size ? 0 : stride;
  const normalized = forcedNormalized !== undefined ? forcedNormalized : Boolean(acc.normalized);
  return {
    loc,
    buffer,
    components: count,
    type: acc.componentType,
    normalized,
    stride: packedStride,
  };
}

function bindVaoAttributes(gl, vao, indexBuffer, attrs, instanceVbo, instanceExt = false) {
  gl.bindVertexArray(vao);
  if (indexBuffer) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  for (let i = 0; i < attrs.length; i++) {
    const a = attrs[i];
    gl.bindBuffer(gl.ARRAY_BUFFER, a.buffer);
    gl.enableVertexAttribArray(a.loc);
    gl.vertexAttribPointer(a.loc, a.components, a.type, a.normalized, a.stride, 0);
  }
  if (instanceVbo) {
    const stride = instanceExt ? 64 : 48;
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceVbo);
    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 4, gl.FLOAT, false, stride, 0);
    gl.vertexAttribDivisor(6, 1);
    gl.enableVertexAttribArray(7);
    gl.vertexAttribPointer(7, 4, gl.FLOAT, false, stride, 16);
    gl.vertexAttribDivisor(7, 1);
    gl.enableVertexAttribArray(8);
    gl.vertexAttribPointer(8, 4, gl.FLOAT, false, stride, 32);
    gl.vertexAttribDivisor(8, 1);
    if (instanceExt) {
      gl.enableVertexAttribArray(10);
      gl.vertexAttribPointer(10, 4, gl.FLOAT, false, 64, 48);
      gl.vertexAttribDivisor(10, 1);
    }
  }
}

function computePositionBounds(posInfo) {
  const acc = posInfo.acc;
  if (Array.isArray(acc.min) && acc.min.length >= 3 && Array.isArray(acc.max) && acc.max.length >= 3) {
    const localMin = [acc.min[0], acc.min[1], acc.min[2]];
    const localMax = [acc.max[0], acc.max[1], acc.max[2]];
    return {
      localMin,
      localMax,
      localCenter: [
        (localMin[0] + localMax[0]) * 0.5,
        (localMin[1] + localMax[1]) * 0.5,
        (localMin[2] + localMax[2]) * 0.5,
      ],
    };
  }
  const view = new DataView(posInfo.bytes.buffer, posInfo.bytes.byteOffset, posInfo.bytes.byteLength);
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < acc.count; i++) {
    const o = i * posInfo.stride;
    const x = view.getFloat32(o, true);
    const y = view.getFloat32(o + 4, true);
    const z = view.getFloat32(o + 8, true);
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  if (!Number.isFinite(minX)) {
    return { localMin: [0, 0, 0], localMax: [0, 0, 0], localCenter: [0, 0, 0] };
  }
  return {
    localMin: [minX, minY, minZ],
    localMax: [maxX, maxY, maxZ],
    localCenter: [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5],
  };
}

const GRIG_MAGIC = 0x47495247;
const GRIG_VERSION = 1;

export async function loadGrig(url, options = false) {
  let buffer = typeof options === 'object' && options !== null && options.buffer instanceof ArrayBuffer
    ? options.buffer
    : null;
  if (!buffer) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Loading rig ${url} failed with status ${response.status}.`);
    buffer = await response.arrayBuffer();
  }
  if (!(buffer instanceof ArrayBuffer)) throw new Error(`${url} holds invalid rig bytes.`);
  const bytes = new Uint8Array(buffer);
  if (bytes.byteLength < 16) throw new Error(`${url} holds invalid GRIG header.`);
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== GRIG_MAGIC) throw new Error(`${url} holds invalid GRIG magic.`);
  const version = view.getUint32(4, true);
  if (version !== GRIG_VERSION) throw new Error(`${url} uses unsupported GRIG version ${version}.`);
  return bytes;
}

function readClampedFiniteNumber(value, min, max) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, value));
}

function readSubsurface(extras) {
  const canon = readClampedFiniteNumber(extras.gotaSubsurface, 0, 2);
  if (canon !== null) return canon;
  const legacy = readClampedFiniteNumber(extras.gota_subsurface, 0, 2);
  return legacy !== null ? legacy : 0;
}

export async function loadGlb(gl, url, fallbacks, instanceVbo, options = false) {
  const doubleSidedMode = typeof options === 'object' && options !== null
    ? (options.doubleSided ?? false)
    : options;
  let buffer = typeof options === 'object' && options !== null && options.buffer instanceof ArrayBuffer
    ? options.buffer
    : null;
  if (!buffer) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Loading ${url} failed with status ${response.status}.`);
    buffer = await response.arrayBuffer();
  }
  const header = new DataView(buffer);
  if (buffer.byteLength < 12 || header.getUint32(0, true) !== GLB_MAGIC) {
    throw new Error(`${url} holds invalid GLB magic.`);
  }

  let gltf = null;
  let bin = null;
  let offset = 12;
  while (offset + 8 <= buffer.byteLength) {
    const length = header.getUint32(offset, true);
    const kind = header.getUint32(offset + 4, true);
    const slice = new Uint8Array(buffer, offset + 8, length);
    if (kind === JSON_CHUNK) gltf = JSON.parse(new TextDecoder().decode(slice));
    else if (kind === BIN_CHUNK) bin = slice;
    offset += 8 + length;
  }
  if (!gltf || !bin) throw new Error(`${url} misses a JSON or BIN chunk.`);

  const srgbImages = new Set();
  const gltfTextures = gltf.textures ?? [];
  for (const mat of gltf.materials ?? []) {
    const baseIdx = mat.pbrMetallicRoughness?.baseColorTexture?.index;
    const emIdx = mat.emissiveTexture?.index;
    if (baseIdx !== undefined && gltfTextures[baseIdx]?.source !== undefined) {
      srgbImages.add(gltfTextures[baseIdx].source);
    }
    if (emIdx !== undefined && gltfTextures[emIdx]?.source !== undefined) {
      srgbImages.add(gltfTextures[emIdx].source);
    }
  }

  const maskCutoffByImage = new Map();
  for (const mat of gltf.materials ?? []) {
    if (mat.alphaMode !== 'MASK') continue;
    const baseRef = mat.pbrMetallicRoughness?.baseColorTexture?.index;
    if (baseRef === undefined) continue;
    const source = gltfTextures[baseRef]?.source;
    if (source !== undefined) maskCutoffByImage.set(source, mat.alphaCutoff ?? 0.5);
  }

  const anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
  const maxAniso = anisoExt ? Math.min(8, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
  const compressedCaps = {
    s3tc: gl.getExtension('WEBGL_compressed_texture_s3tc'),
    s3tcSrgb: gl.getExtension('WEBGL_compressed_texture_s3tc_srgb'),
    rgtc: gl.getExtension('EXT_texture_compression_rgtc'),
  };

  const textures = await Promise.all((gltf.images ?? []).map(async (img, index) => {
    if (img.bufferView === undefined) return null;
    const view = gltf.bufferViews[img.bufferView];
    const start = view.byteOffset ?? 0;
    const slice = bin.subarray(start, start + view.byteLength);
    if (img.mimeType === 'image/ktx2' || isKtx2Bytes(slice)) {
      const ktx = await decodeKtx2(slice);
      return uploadKtx2Texture(gl, ktx, maxAniso, anisoExt, compressedCaps);
    }
    const bitmap = await createImageBitmap(new Blob([slice], { type: img.mimeType ?? 'image/png' }), {
      imageOrientation: 'none',
      colorSpaceConversion: 'none',
    });
    try {
      const cutoff = maskCutoffByImage.get(index) ?? 0;
      return uploadBitmap(gl, bitmap, srgbImages.has(index), maxAniso, anisoExt, cutoff);
    } finally {
      bitmap.close();
    }
  }));

  const texAt = ref => {
    if (ref === undefined) return null;
    const src = gltfTextures[ref.index]?.source;
    return src !== undefined ? (textures[src] ?? null) : null;
  };

  const materials = (gltf.materials ?? []).map((mat, materialId) => {
    const pbr = mat.pbrMetallicRoughness ?? {};
    const extras = mat.extras && typeof mat.extras === 'object' && !Array.isArray(mat.extras) ? mat.extras : {};
    const extensions = mat.extensions && typeof mat.extensions === 'object' && !Array.isArray(mat.extensions) ? mat.extensions : {};
    const rawFlags = Number(extras.gotaMaterialFlags ?? extras.gota_material_flags ?? 0);
    const materialFlags = Number.isFinite(rawFlags) ? (rawFlags >>> 0) : 0;
    const emissiveExt = extensions.KHR_materials_emissive_strength;
    const emissiveStrength = (emissiveExt && typeof emissiveExt === 'object' && !Array.isArray(emissiveExt) ? emissiveExt.emissiveStrength : undefined) ?? 1.0;
    const emissiveFactor = mat.emissiveFactor ?? [0, 0, 0];
    const transmissionExt = extensions.KHR_materials_transmission;
    const transmission = (transmissionExt && typeof transmissionExt === 'object' && !Array.isArray(transmissionExt) ? transmissionExt.transmissionFactor : undefined) ?? 0.0;
    const clearcoatRaw = extensions.KHR_materials_clearcoat;
    const clearcoatExt = clearcoatRaw && typeof clearcoatRaw === 'object' && !Array.isArray(clearcoatRaw) ? clearcoatRaw : null;
    const clearcoat = readClampedFiniteNumber(clearcoatExt?.clearcoatFactor, 0, 1) ?? 0;
    const clearcoatRoughness = readClampedFiniteNumber(clearcoatExt?.clearcoatRoughnessFactor, 0, 1) ?? 0;
    const subsurface = readSubsurface(extras);
    const normalTex = texAt(mat.normalTexture);
    const mrTex = texAt(pbr.metallicRoughnessTexture) ?? fallbacks.whiteLinear;
    const occTex = texAt(mat.occlusionTexture);
    const occlusionStrength = occTex !== null ? (mat.occlusionTexture?.strength ?? 1.0) : 1.0;
    const doubleSided = doubleSidedMode === true
      ? true
      : doubleSidedMode === 'gltf'
        ? Boolean(mat.doubleSided)
        : Boolean(mat.doubleSided && (transmission > 0.001 || mat.alphaMode === 'BLEND'));
    return {
      name: mat.name ?? '',
      materialId,
      materialFlags,
      baseColor: pbr.baseColorFactor ?? [1, 1, 1, 1],
      metallic: pbr.metallicFactor ?? 1.0,
      roughness: pbr.roughnessFactor ?? 1.0,
      emissive: emissiveFactor.map(v => v * emissiveStrength),
      alphaMode: transmission > 0.001 ? 'BLEND' : (mat.alphaMode ?? 'OPAQUE'),
      alphaCutoff: mat.alphaCutoff ?? 0.5,
      transmission,
      clearcoat,
      clearcoat_roughness: clearcoatRoughness,
      subsurface,
      doubleSided,
      normalScale: mat.normalTexture?.scale ?? 1.0,
      hasNormalMap: normalTex !== null,
      occlusionStrength,
      baseMap: texAt(pbr.baseColorTexture) ?? fallbacks.whiteSrgb,
      mrMap: mrTex,
      occlusionMap: occTex ?? mrTex,
      normalMap: normalTex ?? fallbacks.flatNormal,
      emissiveMap: texAt(mat.emissiveTexture) ?? (emissiveFactor.some(v => v > 0) ? fallbacks.whiteSrgb : fallbacks.blackSrgb),
    };
  });

  const defaultMaterial = {
    name: 'default',
    materialId: 0,
    materialFlags: 0,
    baseColor: [0.8, 0.8, 0.8, 1],
    metallic: 0.0,
    roughness: 0.7,
    emissive: [0, 0, 0],
    alphaMode: 'OPAQUE',
    alphaCutoff: 0.5,
    transmission: 0.0,
    clearcoat: 0.0,
    clearcoat_roughness: 0.0,
    subsurface: 0.0,
    doubleSided: doubleSidedMode === true,
    normalScale: 1.0,
    hasNormalMap: false,
    occlusionStrength: 1.0,
    baseMap: fallbacks.whiteSrgb,
    mrMap: fallbacks.whiteLinear,
    occlusionMap: fallbacks.whiteLinear,
    normalMap: fallbacks.flatNormal,
    emissiveMap: fallbacks.blackSrgb,
  };

  const nodes = gltf.nodes ?? [];
  const parts = [];
  const ownedBuffers = [];
  const ownedVaos = [];
  const ownedTextures = textures.filter(t => t !== null);
  let triCount = 0;
  let hasBlend = false;

  gl.bindVertexArray(null);

  function addNodePrimitives(node, worldMat) {
    if (node.mesh === undefined) return;
    const mesh = gltf.meshes[node.mesh];
    if (!mesh) return;
    const isSkinnedNode = node.skin !== undefined;
    const partMat = isSkinnedNode ? identityMat4() : worldMat;

    for (const prim of mesh.primitives ?? []) {
      if (prim.attributes?.POSITION === undefined) continue;
      const attrs = [];
      const posInfo = accessorBytes(gltf, bin, prim.attributes.POSITION);
      attrs.push(createAttrBuffer(gl, gltf, bin, prim.attributes.POSITION, 0, false));
      if (prim.attributes.NORMAL !== undefined) {
        attrs.push(createAttrBuffer(gl, gltf, bin, prim.attributes.NORMAL, 1, false));
      }
      if (prim.attributes.TEXCOORD_0 !== undefined) {
        const uvAcc = gltf.accessors[prim.attributes.TEXCOORD_0];
        attrs.push(createAttrBuffer(gl, gltf, bin, prim.attributes.TEXCOORD_0, 2, uvAcc.componentType !== 5126));
      }
      if (prim.attributes.COLOR_0 !== undefined) {
        const colAcc = gltf.accessors[prim.attributes.COLOR_0];
        attrs.push(createAttrBuffer(gl, gltf, bin, prim.attributes.COLOR_0, 3, colAcc.componentType !== 5126));
      }
      if (prim.attributes.JOINTS_0 !== undefined) {
        attrs.push(createAttrBuffer(gl, gltf, bin, prim.attributes.JOINTS_0, 4, false));
      }
      if (prim.attributes.WEIGHTS_0 !== undefined) {
        const wAcc = gltf.accessors[prim.attributes.WEIGHTS_0];
        attrs.push(createAttrBuffer(gl, gltf, bin, prim.attributes.WEIGHTS_0, 5, wAcc.componentType !== 5126));
      }
      const hasTangent = prim.attributes.TANGENT !== undefined;
      if (hasTangent) {
        attrs.push(createAttrBuffer(gl, gltf, bin, prim.attributes.TANGENT, 9, false));
      }
      const bounds = computePositionBounds(posInfo);
      for (const a of attrs) ownedBuffers.push(a.buffer);

      let indexType = null;
      let indexBuffer = null;
      let count = posInfo.acc.count;
      if (prim.indices !== undefined) {
        const idxInfo = accessorBytes(gltf, bin, prim.indices);
        indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxInfo.bytes, gl.STATIC_DRAW);
        indexType = idxInfo.acc.componentType;
        count = idxInfo.acc.count;
        ownedBuffers.push(indexBuffer);
      }

      const vao = gl.createVertexArray();
      bindVaoAttributes(gl, vao, indexBuffer, attrs, null);
      ownedVaos.push(vao);

      const instVao = gl.createVertexArray();
      bindVaoAttributes(gl, instVao, indexBuffer, attrs, instanceVbo, false);
      ownedVaos.push(instVao);
      const instExtVao = gl.createVertexArray();
      bindVaoAttributes(gl, instExtVao, indexBuffer, attrs, instanceVbo, true);
      ownedVaos.push(instExtVao);

      gl.bindVertexArray(null);

      const material = prim.material !== undefined ? (materials[prim.material] ?? defaultMaterial) : defaultMaterial;
      if (material.alphaMode === 'BLEND') hasBlend = true;
      const mode = prim.mode ?? gl.TRIANGLES;
      if (mode === gl.TRIANGLES) triCount += Math.floor(count / 3);

      parts.push({
        partIndex: parts.length,
        name: node.name ?? '',
        vao,
        instVao,
        instExtVao,
        count,
        indexType,
        mode,
        nodeMatrix: partMat,
        restTranslation: node.translation ? node.translation.slice() : [0, 0, 0],
        restRotation: node.rotation ? node.rotation.slice() : [0, 0, 0, 1],
        restScale: node.scale ? node.scale.slice() : [1, 1, 1],
        localMin: bounds.localMin,
        localMax: bounds.localMax,
        localCenter: bounds.localCenter,
        hasTangent,
        skinned: isSkinnedNode && prim.attributes.JOINTS_0 !== undefined && prim.attributes.WEIGHTS_0 !== undefined,
        material,
      });
    }
  }

  function walkNode(nodeIdx, parentMat) {
    const node = nodes[nodeIdx];
    if (!node) return;
    const worldMat = mulMat4(parentMat, nodeLocalMatrix(node));
    addNodePrimitives(node, worldMat);
    for (const childIdx of node.children ?? []) {
      walkNode(childIdx, worldMat);
    }
  }

  const rootMat = identityMat4();
  const sceneIdx = gltf.scene ?? 0;
  const sceneRoots = gltf.scenes?.[sceneIdx]?.nodes;
  if (sceneRoots && sceneRoots.length > 0) {
    for (const rootIdx of sceneRoots) {
      walkNode(rootIdx, rootMat);
    }
  } else {
    const childSet = new Set();
    for (const node of nodes) {
      for (const c of node.children ?? []) childSet.add(c);
    }
    for (let i = 0; i < nodes.length; i++) {
      if (!childSet.has(i)) walkNode(i, rootMat);
    }
  }

  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  const jointNames = (gltf.skins?.[0]?.joints ?? []).map(j => nodes[j]?.name ?? '');

  return {
    parts,
    jointNames,
    triCount,
    hasBlend,
    glResources: {
      buffers: ownedBuffers,
      vaos: ownedVaos,
      textures: ownedTextures,
    },
  };
}
