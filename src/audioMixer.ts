import { AudioEqPreset, AudioTrack } from '../types/video';

interface AudioTrackNode {
  trackId: string;
  element: HTMLAudioElement;
  sourceNode?: MediaElementAudioSourceNode;
  gainNode?: GainNode;
  filterNode?: BiquadFilterNode;
}

export class AudioMixer {
  private ctx: AudioContext | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private videoGainNode: GainNode | null = null;
  private destinationNode: MediaStreamAudioDestinationNode | null = null;
  private trackNodes: Map<string, AudioTrackNode> = new Map();
  private isPlaying = false;

  public init() {
    if (!this.ctx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioContextClass();
      this.destinationNode = this.ctx.createMediaStreamDestination();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public getMixedStream(): MediaStream | null {
    return this.destinationNode ? this.destinationNode.stream : null;
  }

  public bindElements(
    videoEl: HTMLVideoElement | null,
    audioElements: { id: string; el: HTMLAudioElement }[] | (HTMLAudioElement | null)
  ) {
    this.init();
    if (!this.ctx || !this.destinationNode) return;

    // Connect video audio track
    if (videoEl && videoEl !== this.videoEl) {
      this.videoEl = videoEl;
      try {
        const source = this.ctx.createMediaElementSource(videoEl);
        this.videoGainNode = this.ctx.createGain();
        source.connect(this.videoGainNode);
        this.videoGainNode.connect(this.ctx.destination);
        this.videoGainNode.connect(this.destinationNode);
      } catch {
        // Element already connected
      }
    }

    // Support both single element (backwards compat) and multi-track array
    const trackList: { id: string; el: HTMLAudioElement }[] = [];
    if (Array.isArray(audioElements)) {
      audioElements.forEach((item, index) => {
        if (item && 'id' in item && 'el' in item && item.el) {
          trackList.push(item);
        } else if (item && item instanceof HTMLAudioElement) {
          trackList.push({ id: `track_${index}`, el: item });
        }
      });
    } else if (audioElements instanceof HTMLAudioElement) {
      trackList.push({ id: 'primary_audio', el: audioElements });
    }

    // Connect each audio element to graph
    trackList.forEach(({ id, el }) => {
      let node = this.trackNodes.get(id);
      if (!node || node.element !== el) {
        try {
          const source = this.ctx!.createMediaElementSource(el);
          const filterNode = this.ctx!.createBiquadFilter();
          const gainNode = this.ctx!.createGain();

          source.connect(filterNode);
          filterNode.connect(gainNode);
          gainNode.connect(this.ctx!.destination);
          gainNode.connect(this.destinationNode!);

          node = {
            trackId: id,
            element: el,
            sourceNode: source,
            gainNode,
            filterNode,
          };
          this.trackNodes.set(id, node);
        } catch {
          // Element might be re-attached or already connected
          if (node) node.element = el;
        }
      }
    });
  }

  public applyAudioEq(preset: AudioEqPreset, trackId?: string) {
    if (!this.ctx) return;
    const targetNodes = trackId
      ? [this.trackNodes.get(trackId)].filter(Boolean)
      : Array.from(this.trackNodes.values());

    targetNodes.forEach((node) => {
      if (!node?.filterNode) return;
      const filter = node.filterNode;

      switch (preset) {
        case 'vocal_boost':
          filter.type = 'peaking';
          filter.frequency.setValueAtTime(2500, this.ctx!.currentTime);
          filter.gain.setValueAtTime(4.5, this.ctx!.currentTime);
          filter.Q.setValueAtTime(1.0, this.ctx!.currentTime);
          break;
        case 'bass_boost':
          filter.type = 'lowshelf';
          filter.frequency.setValueAtTime(220, this.ctx!.currentTime);
          filter.gain.setValueAtTime(5.5, this.ctx!.currentTime);
          break;
        case 'warm_mellow':
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(3200, this.ctx!.currentTime);
          filter.gain.setValueAtTime(0, this.ctx!.currentTime);
          break;
        case 'normal':
        default:
          filter.type = 'allpass';
          filter.frequency.setValueAtTime(1000, this.ctx!.currentTime);
          filter.gain.setValueAtTime(0, this.ctx!.currentTime);
          break;
      }
    });
  }

  public updateVolumes(
    videoVolume: number,
    videoMuted: boolean,
    audioVolume: number,
    audioMuted: boolean,
    hasAudio: boolean,
    tracks?: AudioTrack[]
  ) {
    if (this.videoGainNode && this.ctx) {
      const v = videoMuted ? 0 : Math.max(0, Math.min(1, videoVolume / 100));
      this.videoGainNode.gain.setValueAtTime(v, this.ctx.currentTime);
    }

    if (!this.ctx) return;

    if (tracks && tracks.length > 0) {
      tracks.forEach((track) => {
        const node = this.trackNodes.get(track.id);
        if (node && node.gainNode) {
          const vol = track.muted ? 0 : Math.max(0, Math.min(1, track.volume / 100));
          node.gainNode.gain.setValueAtTime(vol, this.ctx!.currentTime);
        }
      });
    } else {
      // Legacy single track
      this.trackNodes.forEach((node) => {
        if (node.gainNode && this.ctx) {
          const a = !hasAudio || audioMuted ? 0 : Math.max(0, Math.min(1, audioVolume / 100));
          node.gainNode.gain.setValueAtTime(a, this.ctx.currentTime);
        }
      });
    }
  }

  public applyFade(
    relTime: number,
    totalDuration: number,
    baseVolume: number,
    fadeInSec: number,
    fadeOutSec: number,
    trackId?: string
  ) {
    if (!this.ctx) return;
    let multiplier = 1;

    // Fade In
    if (fadeInSec > 0 && relTime < fadeInSec) {
      multiplier = Math.max(0.01, relTime / fadeInSec);
    }

    // Fade Out
    if (fadeOutSec > 0 && relTime > totalDuration - fadeOutSec) {
      const remain = totalDuration - relTime;
      multiplier = Math.max(0.01, remain / fadeOutSec);
    }

    const finalVol = Math.max(0, Math.min(1, (baseVolume / 100) * multiplier));
    const targetNodes = trackId
      ? [this.trackNodes.get(trackId)].filter(Boolean)
      : Array.from(this.trackNodes.values());

    targetNodes.forEach((node) => {
      if (node && node.gainNode && this.ctx) {
        node.gainNode.gain.setValueAtTime(finalVol, this.ctx.currentTime);
      }
    });
  }

  public playMultiSync(
    videoEl: HTMLVideoElement | null,
    audioItems: { el: HTMLAudioElement; startTime: number; speed?: number }[],
    videoCurrentTime: number,
    videoSpeed: number
  ) {
    this.init();
    this.isPlaying = true;

    if (videoEl) {
      videoEl.playbackRate = videoSpeed;
      videoEl.currentTime = videoCurrentTime;
      videoEl.play().catch(() => {});
    }

    audioItems.forEach(({ el, startTime, speed }) => {
      if (el) {
        el.playbackRate = speed ?? 1.0;
        el.currentTime = Math.max(0, startTime);
        el.play().catch(() => {});
      }
    });
  }

  public pauseMultiSync(videoEl: HTMLVideoElement | null, audioEls: HTMLAudioElement[]) {
    this.isPlaying = false;
    if (videoEl) videoEl.pause();
    audioEls.forEach((el) => {
      if (el) el.pause();
    });
  }

  public seekMultiSync(
    videoEl: HTMLVideoElement | null,
    videoTargetTime: number,
    audioItems: { el: HTMLAudioElement; targetTime: number }[]
  ) {
    if (videoEl) videoEl.currentTime = videoTargetTime;
    audioItems.forEach(({ el, targetTime }) => {
      if (el) el.currentTime = Math.max(0, targetTime);
    });
  }

  // Backwards compatibility methods
  public playSync(
    videoEl: HTMLVideoElement | null,
    audioEl: HTMLAudioElement | null,
    videoCurrentTime: number,
    audioStartTime: number,
    videoSpeed: number,
    audioSpeed: number
  ) {
    this.playMultiSync(
      videoEl,
      audioEl ? [{ el: audioEl, startTime: audioStartTime, speed: audioSpeed }] : [],
      videoCurrentTime,
      videoSpeed
    );
  }

  public pauseSync(videoEl: HTMLVideoElement | null, audioEl: HTMLAudioElement | null) {
    this.pauseMultiSync(videoEl, audioEl ? [audioEl] : []);
  }

  public seekSync(
    videoEl: HTMLVideoElement | null,
    audioEl: HTMLAudioElement | null,
    videoTargetTime: number,
    audioTargetTime: number
  ) {
    this.seekMultiSync(
      videoEl,
      videoTargetTime,
      audioEl ? [{ el: audioEl, targetTime: audioTargetTime }] : []
    );
  }

  public stopAll() {
    this.isPlaying = false;
    if (this.videoEl) this.videoEl.pause();
    this.trackNodes.forEach((node) => {
      if (node.element) node.element.pause();
    });
  }
}

export const audioMixer = new AudioMixer();
