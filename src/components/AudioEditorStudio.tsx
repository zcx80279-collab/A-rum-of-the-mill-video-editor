import React, { useRef, useState, useEffect } from 'react';
import {
  encodeAudioBufferToWav,
  sliceAudioBuffer,
  cutOutAudioBuffer,
  concatenateAudioBuffers,
} from '../utils/audioEncoder';
import {
  Play,
  Pause,
  RotateCcw,
  Scissors,
  BookmarkPlus,
  Trash2,
  Combine,
  Download,
  Upload,
  Music,
  Check,
  Film,
  Volume2,
  Info,
  Clock,
  Sparkles,
} from 'lucide-react';

export interface StoredAudioClip {
  id: string;
  name: string;
  buffer: AudioBuffer;
  blobUrl: string;
  duration: number;
  createdAt: number;
}

interface AudioEditorStudioProps {
  isActive?: boolean;
  onSendToVideoStudio?: (audioUrl: string, audioName: string) => void;
  onBackToMain?: () => void;
}

export const AudioEditorStudio: React.FC<AudioEditorStudioProps> = ({
  onSendToVideoStudio,
  onBackToMain,
  isActive = true,
}) => {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const timelineCanvasRef = useRef<HTMLCanvasElement>(null);
  const timelineContainerRef = useRef<HTMLDivElement>(null);

  // Active loaded audio buffer & state
  const [activeBuffer, setActiveBuffer] = useState<AudioBuffer | null>(null);
  const [audioName, setAudioName] = useState<string>('샘플 멜로디 트랙.mp3');
  const [duration, setDuration] = useState<number>(0);

  // Timeline selection: Start & End times in seconds
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playMode, setPlayMode] = useState<'all' | 'selection'>('selection');

  // Playback nodes
  const activeSourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackStartTimeRef = useRef<number>(0);
  const playbackOffsetRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);

  // Stored Clips Vault (Maximum 3 slots as requested!)
  const [storedClips, setStoredClips] = useState<StoredAudioClip[]>([]);
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Interactive timeline dragging state
  const [dragMode, setDragMode] = useState<'start' | 'end' | 'playhead' | null>(null);

  const getAudioContext = (): AudioContext => {
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 8000);
  };

  // Generate pleasant synthesized audio for instant testing if no file uploaded
  useEffect(() => {
    const ctx = getAudioContext();
    const sampleRate = ctx.sampleRate;
    const dur = 14; // 14 seconds demo track
    const buf = ctx.createBuffer(2, sampleRate * dur, sampleRate);
    const left = buf.getChannelData(0);
    const right = buf.getChannelData(1);

    // Create a beautiful musical chord progression (Guzheng / Piano ambient acoustic)
    const freqs = [220, 261.63, 329.63, 392, 440, 523.25, 659.25];
    for (let i = 0; i < buf.length; i++) {
      const t = i / sampleRate;
      const noteIdx = Math.floor(t * 1.5) % freqs.length;
      const baseFreq = freqs[noteIdx];
      const env = Math.exp(-((t * 1.5) % 1) * 3);
      const s = Math.sin(2 * Math.PI * baseFreq * t) * 0.25 * env + Math.sin(2 * Math.PI * (baseFreq * 2) * t) * 0.1 * env;
      left[i] = s;
      right[i] = s * 0.95;
    }

    setActiveBuffer(buf);
    setDuration(dur);
    setStartTime(1.5);
    setEndTime(8.5);
  }, []);

  // Update duration & selection bounds when buffer changes
  useEffect(() => {
    if (activeBuffer) {
      const d = activeBuffer.duration;
      setDuration(d);
      setStartTime(0);
      setEndTime(d);
      setCurrentTime(0);
    }
  }, [activeBuffer]);

  // Draw timeline waveform
  useEffect(() => {
    const canvas = timelineCanvasRef.current;
    if (!canvas || !activeBuffer) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const channelData = activeBuffer.getChannelData(0);
    const step = Math.ceil(channelData.length / w);
    const amp = h / 2;

    // Draw background grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Draw waveform bars
    ctx.fillStyle = '#44403c';
    for (let i = 0; i < w; i++) {
      let min = 1.0;
      let max = -1.0;
      for (let j = 0; j < step; j++) {
        const datum = channelData[i * step + j];
        if (datum < min) min = datum;
        if (datum > max) max = datum;
      }
      ctx.fillRect(i, (1 + min) * amp, 1, Math.max(2, (max - min) * amp));
    }

    // Draw selected active region highlight
    if (duration > 0) {
      const startX = (startTime / duration) * w;
      const endX = (endTime / duration) * w;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
      ctx.fillRect(startX, 0, Math.max(2, endX - startX), h);

      // Highlight waveform in active region
      ctx.fillStyle = '#fbbf24';
      for (let i = Math.floor(startX); i <= Math.ceil(endX); i++) {
        let min = 1.0;
        let max = -1.0;
        for (let j = 0; j < step; j++) {
          const datum = channelData[i * step + j];
          if (datum < min) min = datum;
          if (datum > max) max = datum;
        }
        ctx.fillRect(i, (1 + min) * amp, 1, Math.max(2, (max - min) * amp));
      }
    }
  }, [activeBuffer, duration, startTime, endTime]);

  // Audio Playback Controls
  const stopPlayback = () => {
    if (activeSourceNodeRef.current) {
      try {
        activeSourceNodeRef.current.stop();
        activeSourceNodeRef.current.disconnect();
      } catch {
        // already stopped
      }
      activeSourceNodeRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setIsPlaying(false);
  };

  const startPlayback = (mode: 'all' | 'selection', startPos?: number) => {
    if (!activeBuffer) return;
    stopPlayback();
    const ctx = getAudioContext();

    const start = startPos !== undefined ? startPos : mode === 'selection' ? startTime : 0;
    const playDuration = mode === 'selection' ? Math.max(0.1, endTime - start) : Math.max(0.1, duration - start);

    const source = ctx.createBufferSource();
    source.buffer = activeBuffer;
    source.connect(ctx.destination);

    playbackStartTimeRef.current = ctx.currentTime;
    playbackOffsetRef.current = start;

    source.start(0, start, playDuration);
    activeSourceNodeRef.current = source;
    setIsPlaying(true);
    setPlayMode(mode);

    source.onended = () => {
      stopPlayback();
      setCurrentTime(mode === 'selection' ? endTime : duration);
    };

    // Tracking playhead animation
    const updatePlayhead = () => {
      if (!activeSourceNodeRef.current) return;
      const elapsed = ctx.currentTime - playbackStartTimeRef.current;
      const cur = playbackOffsetRef.current + elapsed;
      setCurrentTime(cur);

      if (cur < (mode === 'selection' ? endTime : duration)) {
        animationFrameRef.current = requestAnimationFrame(updatePlayhead);
      } else {
        stopPlayback();
      }
    };
    animationFrameRef.current = requestAnimationFrame(updatePlayhead);
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback('selection');
    }
  };

  // Upload Audio File
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ctx = getAudioContext();
    const reader = new FileReader();

    reader.onload = async (evt) => {
      const arrayBuffer = evt.target?.result as ArrayBuffer;
      if (arrayBuffer) {
        try {
          const decoded = await ctx.decodeAudioData(arrayBuffer);
          setActiveBuffer(decoded);
          setAudioName(file.name);
          stopPlayback();
          showNotice(`음악 파일 '${file.name}'을 성공적으로 불러왔습니다.`);
        } catch (err) {
          console.error('Audio decode error:', err);
          showNotice('오디오 파일 형식을 디코딩할 수 없습니다.');
        }
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  // 1. 자르기 후 보관 (Cut & Store into Vault - Max 3 slots!)
  const handleCutAndStore = () => {
    if (!activeBuffer) return;
    if (storedClips.length >= 3) {
      showNotice('보관함이 꽉 찼습니다! (최대 3개). 기존 보관 음악을 삭제 후 다시 시도해주세요.');
      return;
    }
    const ctx = getAudioContext();
    const sliced = sliceAudioBuffer(ctx, activeBuffer, startTime, endTime);
    const wavBlob = encodeAudioBufferToWav(sliced);
    const blobUrl = URL.createObjectURL(wavBlob);

    const newClip: StoredAudioClip = {
      id: `clip_${Date.now()}`,
      name: `${audioName.replace(/\.[^/.]+$/, '')} (구간 ${startTime.toFixed(1)}s~${endTime.toFixed(1)}s)`,
      buffer: sliced,
      blobUrl,
      duration: sliced.duration,
      createdAt: Date.now(),
    };

    setStoredClips((prev) => [...prev, newClip]);
    showNotice(`선택 구간이 보관함(슬롯 ${storedClips.length + 1}/3)에 저장되었습니다!`);
  };

  // 2. 선택한 부분 빼고 삭제 (Keep Selection Only)
  const handleDeleteOutside = () => {
    if (!activeBuffer) return;
    stopPlayback();
    const ctx = getAudioContext();
    const sliced = sliceAudioBuffer(ctx, activeBuffer, startTime, endTime);
    setActiveBuffer(sliced);
    setStartTime(0);
    setEndTime(sliced.duration);
    setCurrentTime(0);
    showNotice('선택한 구간만 남기고 앞뒤 부분을 모두 삭제했습니다.');
  };

  // 3. 선택한 부분 만 삭제 (Delete Selected Region / Cut Out)
  const handleDeleteSelected = () => {
    if (!activeBuffer) return;
    stopPlayback();
    const ctx = getAudioContext();
    const cut = cutOutAudioBuffer(ctx, activeBuffer, startTime, endTime);
    setActiveBuffer(cut);
    setStartTime(0);
    setEndTime(cut.duration);
    setCurrentTime(0);
    showNotice(`선택 구간(${startTime.toFixed(1)}s ~ ${endTime.toFixed(1)}s)을 삭제하고 앞뒤를 이어붙였습니다.`);
  };

  // 4. 잘라 보관한 음악 선택해 이어붙이기 (Merge Selected Stored Clips)
  const handleMergeStoredClips = () => {
    if (selectedClipIds.length < 2) {
      showNotice('이어붙이려면 보관함에서 최소 2개 이상의 음악을 선택해주세요.');
      return;
    }
    stopPlayback();
    const ctx = getAudioContext();
    const clipsToMerge = selectedClipIds
      .map((id) => storedClips.find((c) => c.id === id))
      .filter((c): c is StoredAudioClip => Boolean(c));

    if (clipsToMerge.length === 0) return;

    const mergedBuffer = concatenateAudioBuffers(
      ctx,
      clipsToMerge.map((c) => c.buffer)
    );
    setActiveBuffer(mergedBuffer);
    setAudioName(`합성_음악_${clipsToMerge.length}개_클립.wav`);
    setStartTime(0);
    setEndTime(mergedBuffer.duration);
    setCurrentTime(0);
    showNotice(`선택한 ${clipsToMerge.length}개의 보관 클립을 순서대로 이어붙였습니다!`);
  };

  // Delete clip from vault
  const handleDeleteStoredClip = (id: string) => {
    setStoredClips((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target?.blobUrl) URL.revokeObjectURL(target.blobUrl);
      return prev.filter((c) => c.id !== id);
    });
    setSelectedClipIds((prev) => prev.filter((i) => i !== id));
  };

  // Download Current Audio
  const handleDownloadActiveAudio = () => {
    if (!activeBuffer) return;
    const wavBlob = encodeAudioBufferToWav(activeBuffer);
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `편집완료_${audioName.replace(/\.[^/.]+$/, '')}_${Date.now()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotice('편집된 오디오(WAV)가 다운로드되었습니다.');
  };

  // Timeline Mouse / Touch handlers for dragging Start/End handles and playhead
  const handleTimelinePointerDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineContainerRef.current || duration === 0) return;
    const rect = timelineContainerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickTime = Math.max(0, Math.min(duration, (clickX / rect.width) * duration));

    // Determine nearest handle
    const startX = (startTime / duration) * rect.width;
    const endX = (endTime / duration) * rect.width;

    if (Math.abs(clickX - startX) < 18) {
      setDragMode('start');
    } else if (Math.abs(clickX - endX) < 18) {
      setDragMode('end');
    } else {
      // Seek playhead
      setCurrentTime(clickTime);
      setDragMode('playhead');
      if (isPlaying) {
        startPlayback(playMode, clickTime);
      }
    }
  };

  useEffect(() => {
    if (!dragMode) return;

    const handlePointerMove = (e: MouseEvent) => {
      if (!timelineContainerRef.current || duration === 0) return;
      const rect = timelineContainerRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const t = Math.max(0, Math.min(duration, (x / rect.width) * duration));

      if (dragMode === 'start') {
        setStartTime(Math.min(t, endTime - 0.2));
      } else if (dragMode === 'end') {
        setEndTime(Math.max(t, startTime + 0.2));
      } else if (dragMode === 'playhead') {
        setCurrentTime(t);
      }
    };

    const handlePointerUp = () => setDragMode(null);

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);

    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
    };
  }, [dragMode, duration, startTime, endTime]);

  const formatSeconds = (sec: number) => {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const rem = (s % 60).toFixed(1);
    return `${m < 10 ? '0' : ''}${m}:${Number(rem) < 10 ? '0' : ''}${rem}s`;
  };

  const startPercent = duration > 0 ? (startTime / duration) * 100 : 0;
  const endPercent = duration > 0 ? (endTime / duration) * 100 : 100;
  const playheadPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  useEffect(() => { if (!isActive) stopPlayback(); }, [isActive]);

  return (
    <div className="w-full audio-studio bg-stone-900/90 border border-stone-800 rounded-2xl p-5 sm:p-7 backdrop-blur-md space-y-6 shadow-2xl">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* TOP HEADER & NOTICE */}
      <div className="audio-head flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Music className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-stone-100 flex items-center gap-2">
              <span>음악을 듣고 필요한 부분을 골라 주세요</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                오디오 전용
              </span>
            </h2>
            <p className="text-xs text-stone-400">
              구간 자르기, 보관함 저장(최대 3개), 선택 영역 삭제, 선택 영역 빼고 삭제 및 보관 클립 이어붙이기를 지원합니다.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-bold transition-all shadow-sm"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            <span>음악 파일 불러오기</span>
          </button>

          <button
            onClick={handleDownloadActiveAudio}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-all shadow-md active:scale-95"
          >
            <Download className="w-3.5 h-3.5" />
            <span>편집된 음악(WAV) 저장</span>
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className="audio-note p-3 bg-amber-500/15 border border-amber-500/40 rounded-xl text-xs font-bold text-amber-300 flex items-center gap-2 animate-in fade-in">
          <Info className="w-4 h-4 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* TRACK INFO & PLAYBACK CONTROLS */}
      <div className="audio-track p-4 rounded-xl bg-stone-950/80 border border-stone-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={togglePlay}
            className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold transition-all shadow-md ${
              isPlaying
                ? 'bg-amber-500 text-stone-950 scale-105'
                : 'bg-stone-800 hover:bg-stone-700 text-amber-400 border border-stone-700'
            }`}
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
          </button>

          <div>
            <div className="text-xs font-bold text-stone-100 flex items-center gap-2">
              <span className="truncate max-w-[260px] sm:max-w-md">{audioName}</span>
              <span className="text-[10px] text-stone-400 font-mono">({formatSeconds(duration)})</span>
            </div>
            <div className="text-[11px] text-amber-400 font-mono mt-0.5 flex items-center gap-2">
              <span>재생: {formatSeconds(currentTime)}</span>
              <span className="text-stone-600">|</span>
              <span>선택 구간: {formatSeconds(startTime)} ~ {formatSeconds(endTime)} ({formatSeconds(endTime - startTime)})</span>
            </div>
          </div>
        </div>

        {/* Play Mode Switches */}
        <div className="flex items-center gap-1.5 bg-stone-900 border border-stone-800 p-1 rounded-xl text-xs">
          <button
            onClick={() => {
              if (isPlaying) stopPlayback();
              startPlayback('selection');
            }}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              playMode === 'selection' && isPlaying
                ? 'bg-amber-500 text-stone-950'
                : 'text-stone-300 hover:text-stone-100'
            }`}
          >
            선택 구간만 재생
          </button>
          <button
            onClick={() => {
              if (isPlaying) stopPlayback();
              startPlayback('all', 0);
            }}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              playMode === 'all' && isPlaying ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-stone-100'
            }`}
          >
            전체 곡 재생
          </button>
          <button
            onClick={stopPlayback}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-200"
            title="재생 정지"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* TIMELINE WITH DUAL-HANDLE RANGE BAR & PLAYHEAD */}
      {/* ============================================================== */}
      <div className="audio-timeline space-y-3">
        <div className="flex items-center justify-between text-xs text-stone-400">
          <span className="font-semibold text-stone-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            오디오 파형 타임라인 (양끝 핸들을 마우스로 드래그하여 구간 지정)
          </span>
          <span className="text-stone-500 font-mono">00:00.0 ~ {formatSeconds(duration)}</span>
        </div>

        <div
          ref={timelineContainerRef}
          onMouseDown={handleTimelinePointerDown}
          className="relative w-full h-24 bg-stone-950 rounded-xl border border-stone-800 overflow-hidden cursor-pointer select-none group"
        >
          {/* Waveform Canvas */}
          <canvas
            ref={timelineCanvasRef}
            width={1200}
            height={96}
            className="w-full h-full object-cover pointer-events-none"
          />

          {/* Left / Start Handle */}
          <div
            style={{ left: `${startPercent}%` }}
            className="absolute top-0 bottom-0 w-2.5 bg-amber-500 cursor-ew-resize flex items-center justify-center -translate-x-1/2 z-20 group/handle hover:w-3.5 transition-all shadow-[0_0_10px_rgba(245,158,11,0.5)]"
          >
            <div className="w-1 h-5 bg-stone-950 rounded-full" />
            <span className="opacity-0 group-hover/handle:opacity-100 absolute -top-6 px-1.5 py-0.5 rounded bg-stone-950 text-[10px] text-amber-300 font-mono border border-amber-500 whitespace-nowrap">
              시작 {startTime.toFixed(1)}s
            </span>
          </div>

          {/* Right / End Handle */}
          <div
            style={{ left: `${endPercent}%` }}
            className="absolute top-0 bottom-0 w-2.5 bg-amber-500 cursor-ew-resize flex items-center justify-center -translate-x-1/2 z-20 group/handle hover:w-3.5 transition-all shadow-[0_0_10px_rgba(245,158,11,0.5)]"
          >
            <div className="w-1 h-5 bg-stone-950 rounded-full" />
            <span className="opacity-0 group-hover/handle:opacity-100 absolute -top-6 px-1.5 py-0.5 rounded bg-stone-950 text-[10px] text-amber-300 font-mono border border-amber-500 whitespace-nowrap">
              종료 {endTime.toFixed(1)}s
            </span>
          </div>

          {/* Vertical Playhead Bar */}
          <div
            style={{ left: `${playheadPercent}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-rose-500 pointer-events-none z-30 shadow-[0_0_8px_#f43f5e]"
          >
            <div className="w-2.5 h-2.5 bg-rose-500 rounded-full -translate-x-1/2 -top-1 absolute" />
          </div>
        </div>

        {/* Direct Numeric Input Row for Start 000초 and End 000초 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3 bg-stone-950/70 border border-stone-800 rounded-xl flex items-center justify-between">
            <span className="text-xs text-stone-400 font-semibold">시작 구간 (초 입력):</span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                max={Math.max(0, endTime - 0.1)}
                step={0.1}
                value={Number(startTime.toFixed(2))}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setStartTime(Math.max(0, Math.min(val, endTime - 0.1)));
                }}
                className="w-24 px-2 py-1 bg-stone-900 border border-stone-700 rounded-lg text-xs font-mono font-bold text-amber-300 text-center focus:border-amber-500 outline-none"
              />
              <span className="text-xs text-stone-400 font-mono">초</span>
            </div>
          </div>

          <div className="p-3 bg-stone-950/70 border border-stone-800 rounded-xl flex items-center justify-between">
            <span className="text-xs text-stone-400 font-semibold">종료 구간 (초 입력):</span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={startTime + 0.1}
                max={duration}
                step={0.1}
                value={Number(endTime.toFixed(2))}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || duration;
                  setEndTime(Math.max(startTime + 0.1, Math.min(val, duration)));
                }}
                className="w-24 px-2 py-1 bg-stone-900 border border-stone-700 rounded-lg text-xs font-mono font-bold text-amber-300 text-center focus:border-amber-500 outline-none"
              />
              <span className="text-xs text-stone-400 font-mono">초</span>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4 CORE EDITING ACTION BUTTONS (As explicitly requested!) */}
      {/* ============================================================== */}
      <div className="audio-actions p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
        <span className="text-xs font-bold text-stone-200 block">오디오 편집 작업 실행</span>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Action 1: 자르기 후 보관 (Cut & Store) */}
          <button
            onClick={handleCutAndStore}
            className="flex items-center justify-center gap-2 p-3 rounded-xl bg-stone-900 hover:bg-amber-500 hover:text-stone-950 border border-amber-500/40 text-amber-300 text-xs font-bold transition-all shadow-sm group"
          >
            <BookmarkPlus className="w-4 h-4 group-hover:scale-110 transition-transform" />
            <span>자르기 후 보관함 저장</span>
          </button>

          {/* Action 2: 선택한 부분 빼고 삭제 (Keep Selection) */}
          <button
            onClick={handleDeleteOutside}
            className="flex items-center justify-center gap-2 p-3 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 text-xs font-bold transition-all shadow-sm"
          >
            <Scissors className="w-4 h-4 text-amber-400" />
            <span>선택한 부분 빼고 삭제</span>
          </button>

          {/* Action 3: 선택한 부분 만 삭제 (Cut Out) */}
          <button
            onClick={handleDeleteSelected}
            className="flex items-center justify-center gap-2 p-3 rounded-xl bg-stone-900 hover:bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-bold transition-all shadow-sm"
          >
            <Trash2 className="w-4 h-4 text-rose-400" />
            <span>선택한 부분 만 삭제</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* STORED CLIPS VAULT (최대 3개 보관 & 선택해 이어붙이기) */}
      {/* ============================================================== */}
      <div className="audio-vault p-5 rounded-xl bg-stone-950/90 border border-stone-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/80 pb-3">
          <div>
            <h3 className="text-sm font-bold text-stone-100 flex items-center gap-2">
              <span>잘라 보관한 음악 보관함</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-stone-950">
                {storedClips.length} / 3개
              </span>
            </h3>
            <p className="text-xs text-stone-400 mt-0.5">
              자른 음악 조각을 최대 3개까지 보관하고, 원하는 클립을 체크해 순서대로 이어붙일 수 있습니다.
            </p>
          </div>

          {/* Concatenate Button */}
          <button
            onClick={handleMergeStoredClips}
            disabled={selectedClipIds.length < 2}
            className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-40 disabled:pointer-events-none text-stone-950 rounded-xl text-xs font-black shadow-md transition-all active:scale-95"
          >
            <Combine className="w-4 h-4" />
            <span>선택한 음악 이어붙이기 ({selectedClipIds.length}개)</span>
          </button>
        </div>

        {/* 3 Dedicated Slots */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[0, 1, 2].map((slotIdx) => {
            const clip = storedClips[slotIdx];
            const isSelected = clip ? selectedClipIds.includes(clip.id) : false;

            if (!clip) {
              return (
                <div
                  key={`empty_slot_${slotIdx}`}
                  className="p-5 rounded-xl border border-dashed border-stone-800 bg-stone-900/20 flex flex-col items-center justify-center text-center space-y-1.5 min-h-[120px]"
                >
                  <div className="w-8 h-8 rounded-full bg-stone-900 border border-stone-800 text-stone-500 flex items-center justify-center text-xs font-bold">
                    {slotIdx + 1}
                  </div>
                  <span className="text-xs text-stone-500 font-semibold">빈 보관 슬롯 {slotIdx + 1}</span>
                  <span className="text-[10px] text-stone-600">'자르기 후 보관함 저장' 클릭 시 저장</span>
                </div>
              );
            }

            return (
              <div
                key={clip.id}
                className={`p-3.5 rounded-xl border flex flex-col justify-between transition-all ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/10 ring-1 ring-amber-400/50 shadow-md'
                    : 'border-stone-800 bg-stone-900/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          setSelectedClipIds((prev) =>
                            prev.includes(clip.id) ? prev.filter((id) => id !== clip.id) : [...prev, clip.id]
                          );
                        }}
                        className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                      />
                      <span className="text-xs font-bold text-amber-300">슬롯 {slotIdx + 1}</span>
                    </label>

                    <button
                      onClick={() => handleDeleteStoredClip(clip.id)}
                      className="p-1 rounded text-stone-500 hover:text-rose-400 transition-colors"
                      title="보관 클립 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-xs font-bold text-stone-200 truncate">{clip.name}</div>
                  <div className="text-[11px] font-mono text-stone-400 mt-1">길이: {formatSeconds(clip.duration)}</div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-stone-800 flex items-center justify-between gap-2">
                  {/* Clip Audio Preview Player */}
                  <audio src={clip.blobUrl} controls className="h-7 w-full max-w-[180px] accent-amber-500 text-xs" />

                  {/* Load to Editor */}
                  <button
                    onClick={() => {
                      setActiveBuffer(clip.buffer);
                      setAudioName(clip.name);
                      setStartTime(0);
                      setEndTime(clip.duration);
                      showNotice(`보관함 슬롯 ${slotIdx + 1} 음악을 메인 편집창으로 불러왔습니다.`);
                    }}
                    className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-amber-300 shrink-0"
                    title="이 클립을 편집창으로 불러오기"
                  >
                    <Upload className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
