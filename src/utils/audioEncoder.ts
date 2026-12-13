/**
 * Utilities for client-side audio slicing, concatenating, and encoding to WAV format
 */

/**
 * Encodes an AudioBuffer to a standard 16-bit PCM WAV Blob
 */
export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;

  let result: Float32Array;
  if (numChannels === 2) {
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    result = new Float32Array(left.length + right.length);
    for (let i = 0; i < left.length; i++) {
      result[i * 2] = left[i];
      result[i * 2 + 1] = right[i];
    }
  } else {
    result = buffer.getChannelData(0);
  }

  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataByteCount = result.length * bytesPerSample;
  const bufferLength = 44 + dataByteCount;
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);

  // Write WAV Header
  function writeString(offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataByteCount, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // SubChunk1Size (16 for PCM)
  view.setUint16(20, format, true); // AudioFormat
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true); // ByteRate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataByteCount, true);

  // Write PCM Samples
  let offset = 44;
  for (let i = 0; i < result.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, result[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

/**
 * Slices an AudioBuffer from startTime to endTime (seconds)
 */
export function sliceAudioBuffer(
  ctx: AudioContext | BaseAudioContext,
  buffer: AudioBuffer,
  startTime: number,
  endTime: number
): AudioBuffer {
  const sampleRate = buffer.sampleRate;
  const startOffset = Math.max(0, Math.floor(startTime * sampleRate));
  const endOffset = Math.min(buffer.length, Math.floor(endTime * sampleRate));
  const frameCount = Math.max(1, endOffset - startOffset);

  const newBuffer = ctx.createBuffer(buffer.numberOfChannels, frameCount, sampleRate);

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const sourceData = buffer.getChannelData(channel);
    const targetData = newBuffer.getChannelData(channel);
    const slice = sourceData.subarray(startOffset, endOffset);
    targetData.set(slice);
  }

  return newBuffer;
}

/**
 * Cuts out [startTime, endTime] and joins [0, startTime] + [endTime, duration]
 */
export function cutOutAudioBuffer(
  ctx: AudioContext | BaseAudioContext,
  buffer: AudioBuffer,
  startTime: number,
  endTime: number
): AudioBuffer {
  const sampleRate = buffer.sampleRate;
  const startOffset = Math.max(0, Math.floor(startTime * sampleRate));
  const endOffset = Math.min(buffer.length, Math.floor(endTime * sampleRate));

  const part1Length = startOffset;
  const part2Length = Math.max(0, buffer.length - endOffset);
  const totalLength = Math.max(1, part1Length + part2Length);

  const newBuffer = ctx.createBuffer(buffer.numberOfChannels, totalLength, sampleRate);

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const sourceData = buffer.getChannelData(channel);
    const targetData = newBuffer.getChannelData(channel);

    if (part1Length > 0) {
      targetData.set(sourceData.subarray(0, part1Length), 0);
    }
    if (part2Length > 0) {
      targetData.set(sourceData.subarray(endOffset, buffer.length), part1Length);
    }
  }

  return newBuffer;
}

/**
 * Concatenates multiple AudioBuffers sequentially in order
 */
export function concatenateAudioBuffers(
  ctx: AudioContext | BaseAudioContext,
  buffers: AudioBuffer[]
): AudioBuffer {
  if (buffers.length === 0) {
    return ctx.createBuffer(2, ctx.sampleRate, ctx.sampleRate);
  }
  if (buffers.length === 1) {
    return buffers[0];
  }

  const sampleRate = buffers[0].sampleRate;
  const numChannels = Math.max(...buffers.map((b) => b.numberOfChannels));
  const totalLength = buffers.reduce((sum, b) => sum + b.length, 0);

  const result = ctx.createBuffer(numChannels, totalLength, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const outputData = result.getChannelData(channel);
    let offset = 0;

    for (const buf of buffers) {
      // If buffer is mono and output is stereo, copy mono channel to both
      const channelIndex = channel < buf.numberOfChannels ? channel : 0;
      const inputData = buf.getChannelData(channelIndex);
      outputData.set(inputData, offset);
      offset += buf.length;
    }
  }

  return result;
}
