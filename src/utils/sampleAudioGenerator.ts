/**
 * Generates playable synthesized WAV audio blobs for instant testing of multi-track audio features
 */

function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;

  const dataLength = buffer.length * blockAlign;
  const bufferLength = 44 + dataLength;

  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);

  /* RIFF identifier */
  writeString(view, 0, 'RIFF');
  /* RIFF chunk length */
  view.setUint32(4, 36 + dataLength, true);
  /* RIFF type */
  writeString(view, 8, 'WAVE');
  /* format chunk identifier */
  writeString(view, 12, 'fmt ');
  /* format chunk length */
  view.setUint32(16, 16, true);
  /* sample format (raw) */
  view.setUint16(20, format, true);
  /* channel count */
  view.setUint16(22, numChannels, true);
  /* sample rate */
  view.setUint32(24, sampleRate, true);
  /* byte rate (sample rate * block align) */
  view.setUint32(28, sampleRate * blockAlign, true);
  /* block align (channel count * bytes per sample) */
  view.setUint16(32, blockAlign, true);
  /* bits per sample */
  view.setUint16(34, bitDepth, true);
  /* data chunk identifier */
  writeString(view, 36, 'data');
  /* data chunk length */
  view.setUint32(40, dataLength, true);

  // Write interleaved PCM samples
  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let channel = 0; channel < numChannels; channel++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]));
      const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, intSample, true);
      offset += 2;
    }
  }

  return new Blob([view], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

export async function createSampleAudioTrack(type: 'melody' | 'beat' | 'ambient', durationSec = 15): Promise<{ url: string; duration: number }> {
  const sampleRate = 44100;
  const numFrames = sampleRate * durationSec;
  const offlineCtx = new OfflineAudioContext(2, numFrames, sampleRate);

  if (type === 'melody') {
    // Asian Flute / Guzheng pentatonic melody (D, F, G, A, C)
    const notes = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 659.25];
    for (let t = 0; t < durationSec; t += 0.5) {
      const osc = offlineCtx.createOscillator();
      const gain = offlineCtx.createGain();
      osc.type = 'sine';
      const noteIdx = Math.floor((Math.sin(t * 1.5) + 1) * 3) % notes.length;
      osc.frequency.setValueAtTime(notes[noteIdx], t);

      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.35, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

      osc.connect(gain);
      gain.connect(offlineCtx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    }
  } else if (type === 'beat') {
    // Upbeat percussion beat
    for (let t = 0; t < durationSec; t += 0.5) {
      // Kick on 0, 1, 2...
      const kickOsc = offlineCtx.createOscillator();
      const kickGain = offlineCtx.createGain();
      kickOsc.frequency.setValueAtTime(140, t);
      kickOsc.frequency.exponentialRampToValueAtTime(35, t + 0.15);
      kickGain.gain.setValueAtTime(0.6, t);
      kickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

      kickOsc.connect(kickGain);
      kickGain.connect(offlineCtx.destination);
      kickOsc.start(t);
      kickOsc.stop(t + 0.2);

      // Hi-hat on t + 0.25
      const hatOsc = offlineCtx.createOscillator();
      const hatGain = offlineCtx.createGain();
      hatOsc.type = 'triangle';
      hatOsc.frequency.setValueAtTime(8000, t + 0.25);
      hatGain.gain.setValueAtTime(0.2, t + 0.25);
      hatGain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

      hatOsc.connect(hatGain);
      hatGain.connect(offlineCtx.destination);
      hatOsc.start(t + 0.25);
      hatOsc.stop(t + 0.33);
    }
  } else {
    // Cinematic Ambient Pad
    const chords = [220, 261.63, 329.63, 440];
    chords.forEach((freq, idx) => {
      const osc = offlineCtx.createOscillator();
      const gain = offlineCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq + idx * 0.5, 0);

      const filter = offlineCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(450, 0);

      gain.gain.setValueAtTime(0.18, 0);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(offlineCtx.destination);
      osc.start(0);
      osc.stop(durationSec);
    });
  }

  const renderedBuffer = await offlineCtx.startRendering();
  const wavBlob = audioBufferToWav(renderedBuffer);
  const url = URL.createObjectURL(wavBlob);
  return { url, duration: durationSec };
}
