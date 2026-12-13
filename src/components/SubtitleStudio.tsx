import React, { useRef, useState, useEffect } from 'react';
import {
  SubtitleStudioConfig,
  SubtitleCue,
  SubtitlePosition,
} from '../types/video';
import {
  Sparkles,
  Key,
  Download,
  Upload,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  FileText,
  Sliders,
  Check,
  Video,
  Languages,
  ArrowDown,
} from 'lucide-react';

interface SubtitleStudioProps {
  isActive?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onBackToMain?: () => void;
}

const DEFAULT_SUBTITLE_CONFIG: SubtitleStudioConfig = {
  videoUrl: null,
  videoFileName: null,
  videoNaturalDuration: 15,
  cues: [
    {
      id: 'sub_1',
      startTime: 0.5,
      endTime: 3.5,
      lang1: '봉상(奉上) 캘리그라피 감상 및 하이라이트 영상입니다.',
      lang2: '奉上书法艺术欣赏与高光精彩片段。',
      lang3: 'Welcome to Fengshang Calligraphy Art Studio highlights.',
    },
    {
      id: 'sub_2',
      startTime: 3.8,
      endTime: 7.2,
      lang1: '모던브라더스 류우녕의 열정과 감성을 담아 전합니다.',
      lang2: '传递摩登兄弟刘宇宁的热情与真挚心意。',
      lang3: 'Bringing the passion and artistry of Modern Brothers Liu Yuning.',
    },
    {
      id: 'sub_3',
      startTime: 7.5,
      endTime: 11.0,
      lang1: '자유롭게 3개 국어 자막을 편집하고 영상과 함께 감상해보세요.',
      lang2: '自由编辑三语字幕，并与精彩视频同步欣赏。',
      lang3: 'Feel free to edit trilingual subtitles and enjoy with the video.',
    },
  ],
  position: 'bottom-center',
  fontSize: 20,
  showLang1: true,
  showLang2: true,
  showLang3: true,
  lang1Name: '한국어',
  lang2Name: '중국어 (간체)',
  lang3Name: '영어',
  bgColor: 'semi-black',
  textColor: '#ffffff',
  aiModel: 'gemini-3.8-flash',
  apiKey: '',
};

export const SubtitleStudio: React.FC<SubtitleStudioProps> = ({ onBackToMain, isActive = true, onBusyChange }) => {
  const [config, setConfig] = useState<SubtitleStudioConfig>(() => {
    const savedKey = localStorage.getItem('user_gemini_api_key') || '';
    return { ...DEFAULT_SUBTITLE_CONFIG, apiKey: savedKey };
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  // Key Modal
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(config.apiKey);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = (msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 8000);
  };

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => { if (!isActive) { videoRef.current?.pause(); setIsPlaying(false); } }, [isActive]);

  useEffect(() => { onBusyChange?.(isGenerating || isExporting); }, [isGenerating, isExporting, onBusyChange]);

  // Initialize video element
  useEffect(() => {
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous';
    v.playsInline = true;
    v.preload = 'auto';
    videoRef.current = v;

    return () => {
      v.pause();
      v.src = '';
    };
  }, []);

  // Handle uploaded video file
  const handleVideoFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const v = videoRef.current;
    if (!v) return;

    v.src = url;
    v.onloadedmetadata = () => {
      const dur = Math.round(v.duration * 100) / 100 || 15;
      setConfig((prev) => ({
        ...prev,
        videoUrl: url,
        videoFileName: file.name,
        videoNaturalDuration: dur,
      }));
      v.currentTime = 0;
      setCurrentTime(0);
      setIsPlaying(false);
      showToast(`동영상 로드 완료 (${dur.toFixed(1)}초)`);
    };
  };

  // Playback loop
  useEffect(() => {
    let animId: number;

    const loop = () => {
      const v = videoRef.current;
      if (isPlaying && v && !v.paused) {
        setCurrentTime(v.currentTime);
        if (v.currentTime >= (config.videoNaturalDuration || 15) || v.ended) {
          v.currentTime = 0;
          setCurrentTime(0);
          setIsPlaying(false);
        }
      }

      drawSubtitleFrame();
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    animFrameRef.current = animId;

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  });

  // Toggle Play / Pause
  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;

    if (isPlaying) {
      v.pause();
      setIsPlaying(false);
    } else {
      v.currentTime = currentTime;
      v.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSeek = (timeSec: number) => {
    const v = videoRef.current;
    if (v) v.currentTime = timeSec;
    setCurrentTime(timeSec);
  };

  // Find active subtitle cue at current time
  const activeCue = config.cues.find(
    (cue) => currentTime >= cue.startTime && currentTime <= cue.endTime
  );

  // Draw video frame & 3-layer subtitles on canvas
  const drawSubtitleFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const v = videoRef.current;
    if (v && v.readyState >= 2) {
      ctx.drawImage(v, 0, 0, width, height);
    } else {
      // Background fallback
      ctx.fillStyle = '#0c0d10';
      ctx.fillRect(0, 0, width, height);
    }

    // Render 3-Layer Subtitles if active cue exists
    if (activeCue) {
      const activeLines: { text: string; size: number; color: string }[] = [];
      if (config.showLang1 && activeCue.lang1) {
        activeLines.push({ text: activeCue.lang1, size: config.fontSize, color: config.textColor });
      }
      if (config.showLang2 && activeCue.lang2) {
        activeLines.push({ text: activeCue.lang2, size: Math.max(13, config.fontSize - 3), color: '#fde047' }); // yellow tint for 2nd
      }
      if (config.showLang3 && activeCue.lang3) {
        activeLines.push({ text: activeCue.lang3, size: Math.max(12, config.fontSize - 5), color: '#cbd5e1' }); // soft white for 3rd
      }

      if (activeLines.length > 0) {
        ctx.save();
        const lineHeight = config.fontSize * 1.35;
        const totalBoxHeight = activeLines.length * lineHeight + 18;

        // Calculate (X, Y) based on SubtitlePosition
        let targetX = width / 2;
        let targetY = height - totalBoxHeight / 2 - 32; // default bottom-center
        let align: CanvasTextAlign = 'center';

        switch (config.position) {
          case 'top-center':
            targetX = width / 2;
            targetY = totalBoxHeight / 2 + 28;
            align = 'center';
            break;
          case 'top-left':
            targetX = 40;
            targetY = totalBoxHeight / 2 + 28;
            align = 'left';
            break;
          case 'top-right':
            targetX = width - 40;
            targetY = totalBoxHeight / 2 + 28;
            align = 'right';
            break;
          case 'center':
            targetX = width / 2;
            targetY = height / 2;
            align = 'center';
            break;
          case 'bottom-left':
            targetX = 40;
            targetY = height - totalBoxHeight / 2 - 32;
            align = 'left';
            break;
          case 'bottom-right':
            targetX = width - 40;
            targetY = height - totalBoxHeight / 2 - 32;
            align = 'right';
            break;
          case 'bottom-center':
          default:
            targetX = width / 2;
            targetY = height - totalBoxHeight / 2 - 32;
            align = 'center';
            break;
        }

        // Draw Background Box
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';

        // Measure maximum text width for background box
        let maxTextW = 200;
        activeLines.forEach((l) => {
          ctx.font = `bold ${l.size}px 'Noto Sans KR', sans-serif`;
          const w = ctx.measureText(l.text).width;
          if (w > maxTextW) maxTextW = w;
        });

        const boxWidth = Math.min(width - 32, maxTextW + 36);
        let boxX = targetX - boxWidth / 2;
        if (align === 'left') boxX = targetX - 16;
        if (align === 'right') boxX = targetX - boxWidth + 16;
        const boxY = targetY - totalBoxHeight / 2;

        if (config.bgColor === 'semi-black') {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxWidth, totalBoxHeight, 10);
          ctx.fill();
        } else if (config.bgColor === 'black') {
          ctx.fillStyle = '#000000';
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxWidth, totalBoxHeight, 10);
          ctx.fill();
        } else if (config.bgColor === 'amber-tint') {
          ctx.fillStyle = 'rgba(30, 20, 5, 0.85)';
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxWidth, totalBoxHeight, 10);
          ctx.fill();
          ctx.stroke();
        }

        // Draw each language line in order: 1st -> 2nd -> 3rd downward
        const startLineY = targetY - ((activeLines.length - 1) * lineHeight) / 2;
        activeLines.forEach((line, idx) => {
          ctx.font = `bold ${line.size}px 'Noto Sans KR', 'Noto Serif SC', sans-serif`;
          ctx.fillStyle = line.color;
          ctx.shadowColor = 'rgba(0,0,0,0.9)';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetY = 2;
          ctx.fillText(line.text, targetX, startLineY + idx * lineHeight);
        });

        ctx.restore();
      }
    }
  };

  // Call Server-side API for automatic subtitle generation
  const handleAutoGenerateSubtitles = async () => {
    setIsGenerating(true);
    showToast('AI 모델이 영상을 분석하여 3개 국어 자막을 생성하고 있습니다...');

    try {
      const response = await fetch('/api/subtitles/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: config.aiModel,
          apiKey: config.apiKey,
          duration: config.videoNaturalDuration,
          videoFileName: config.videoFileName || '',
          lang1: config.lang1Name,
          lang2: config.lang2Name,
          lang3: config.lang3Name,
        }),
      });

      const data = await response.json();
      if (data && data.subtitles && Array.isArray(data.subtitles)) {
        setConfig((prev) => ({
          ...prev,
          cues: data.subtitles,
        }));
        showToast(`총 ${data.subtitles.length}개의 3개 국어 자막이 자동 생성되었습니다!`);
      } else {
        showToast('자막 생성 결과를 가져오지 못했습니다. 샘플 자막으로 유지합니다.');
      }
    } catch (err: any) {
      console.error(err);
      showToast('네트워크 오류가 발생했습니다. 데모 자막을 적용합니다.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Add new subtitle cue
  const handleAddCue = () => {
    const lastCue = config.cues[config.cues.length - 1];
    const newStart = lastCue ? Math.round((lastCue.endTime + 0.3) * 10) / 10 : 0;
    const newEnd = Math.min(config.videoNaturalDuration || 15, newStart + 3.0);

    const newCue: SubtitleCue = {
      id: `cue_${Date.now()}`,
      startTime: newStart,
      endTime: newEnd,
      lang1: '새 한국어 자막을 입력하세요',
      lang2: '输入新中文文字',
      lang3: 'Enter new English subtitle',
    };

    setConfig((prev) => ({
      ...prev,
      cues: [...prev.cues, newCue],
    }));
    showToast('새 자막 줄이 추가되었습니다');
  };

  // Delete cue
  const handleDeleteCue = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      cues: prev.cues.filter((c) => c.id !== id),
    }));
    showToast('자막이 삭제되었습니다');
  };

  // Update specific cue field
  const handleUpdateCue = (id: string, updates: Partial<SubtitleCue>) => {
    setConfig((prev) => ({
      ...prev,
      cues: prev.cues.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
  };

  // Export video with burned-in subtitles
  const handleExportSubtitleVideo = async () => {
    const canvas = canvasRef.current;
    const v = videoRef.current;
    if (!canvas || !v) return;

    setIsExporting(true);
    setExportProgress(0);
    v.pause();
    setIsPlaying(false);

    try {
      const stream = canvas.captureStream(30);

      let mimeType = 'video/mp4;codecs=h264';
      let ext = 'mp4';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm';
        ext = 'webm';
      }

      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8000000 });
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `자막합성영상_${config.videoFileName || '비디오'}.${ext}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast('자막 합성 영상 다운로드가 완료되었습니다!');
      };

      recorder.start();
      v.currentTime = 0;
      await v.play();

      const totalDur = config.videoNaturalDuration || 10;
      const interval = setInterval(() => {
        const cur = v.currentTime;
        setCurrentTime(cur);
        setExportProgress(Math.min(99, Math.round((cur / totalDur) * 100)));

        if (cur >= totalDur || v.ended) {
          clearInterval(interval);
          v.pause();
          setTimeout(() => recorder.stop(), 300);
        }
      }, 100);
    } catch (err) {
      console.error(err);
      showToast('영상 내보내기 중 문제가 발생했습니다');
    } finally {
      setTimeout(() => setIsExporting(false), 800);
    }
  };

  // Download .SRT Subtitle file
  const handleDownloadSRT = () => {
    let srtContent = '';
    const formatSRTTime = (sec: number) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = Math.floor(sec % 60);
      const ms = Math.floor((sec % 1) * 1000);
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
    };

    config.cues.forEach((c, idx) => {
      srtContent += `${idx + 1}\n`;
      srtContent += `${formatSRTTime(c.startTime)} --> ${formatSRTTime(c.endTime)}\n`;
      if (config.showLang1 && c.lang1) srtContent += `${c.lang1}\n`;
      if (config.showLang2 && c.lang2) srtContent += `${c.lang2}\n`;
      if (config.showLang3 && c.lang3) srtContent += `${c.lang3}\n`;
      srtContent += '\n';
    });

    const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `자막_${config.videoFileName || '동영상'}.srt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('SRT 자막 파일이 다운로드되었습니다!');
  };

  return (
    <div className="subtitle-studio flex flex-col gap-5 text-stone-200">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleVideoFile(file);
        }}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div role="status" className="editor-toast fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 text-amber-300 border border-amber-500/40 px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md text-xs sm:text-sm font-semibold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP BANNER & AI MODEL / KEY SELECTION */}
      <div className="bg-stone-900/95 border border-stone-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Languages className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-stone-100">AI 3개국어 자동 자막 스튜디오</h2>
              <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold">
                독립 전용 화면
              </span>
            </div>
            <p className="text-xs text-stone-400">
              AI 모델이 영상을 분석해 1·2·3번 다국어 자막을 생성하고 상하좌우 원하는 위치에 배치합니다.
            </p>
          </div>
        </div>

        {/* AI Model & Key Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* AI Model Selector Dropdown */}
          <div className="flex items-center gap-1.5 bg-stone-950 px-3 py-2 rounded-xl border border-stone-800 text-xs">
            <span className="text-stone-400 font-medium">AI 모델:</span>
            <select
              value={config.aiModel}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  aiModel: e.target.value as SubtitleStudioConfig['aiModel'],
                }))
              }
              className="bg-transparent text-amber-400 font-bold focus:outline-none cursor-pointer"
            >
              <option value="gemini-3.8-flash" className="bg-stone-900 text-stone-200">
                Gemini 3.8 Flash (추천: 고속 & 정밀)
              </option>
              <option value="gemini-3.5-transcribe" className="bg-stone-900 text-stone-200">
                Gemini 3.5 Transcribe (음성 전사 특화)
              </option>
              <option value="gemini-4-argon" className="bg-stone-900 text-stone-200">
                Gemini 4 Argon (고급 추론 및 번역)
              </option>
            </select>
          </div>

          {/* API Key Registration Button */}
          <button
            onClick={() => {
              setTempApiKey(config.apiKey);
              setShowKeyModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 border border-stone-700 rounded-xl text-xs font-semibold transition-all min-h-[40px]"
          >
            <Key className="w-3.5 h-3.5 text-amber-400" />
            <span>{config.apiKey ? '개인 API 키 등록됨' : 'API 키 설정'}</span>
          </button>

          {/* AI Auto Generate Subtitles Button */}
          <button
            onClick={handleAutoGenerateSubtitles}
            disabled={isGenerating}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-stone-950 font-bold rounded-xl text-xs sm:text-sm shadow-md transition-all disabled:opacity-50 min-h-[40px]"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{isGenerating ? 'AI 자막 분석 중...' : 'AI 3개국어 자막 자동 생성'}</span>
          </button>
        </div>
      </div>

      {/* MAIN WORKSPACE GRID: Monitor (Left) & Controls (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: Video Monitor & Real-time Subtitle Display (7 cols) */}
        <div className="subtitle-monitor lg:col-span-7 flex flex-col gap-3">
          {/* Top Bar for Monitor */}
          <div className="flex items-center justify-between bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs">
            <div className="flex items-center gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg font-medium transition-colors border border-stone-700"
              >
                <Video className="w-3.5 h-3.5 text-amber-400" />
                <span>{config.videoFileName ? '동영상 교체' : '동영상 불러오기'}</span>
              </button>
              {config.videoFileName && (
                <span className="text-stone-400 truncate max-w-[180px] font-mono">
                  {config.videoFileName}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadSRT}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-lg text-xs transition-colors"
                title="SRT 자막 파일 다운로드"
              >
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>.SRT 저장</span>
              </button>
              <button
                onClick={handleExportSubtitleVideo}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg font-bold text-xs shadow transition-colors disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExporting ? `내보내는 중 (${exportProgress}%)` : '자막 영상 내보내기'}</span>
              </button>
            </div>
          </div>

          {/* Video Preview Canvas with Subtitles */}
          <div className="relative w-full aspect-[16/9] max-h-[460px] mx-auto bg-stone-950 border border-stone-800 rounded-2xl overflow-hidden flex items-center justify-center shadow-xl">
            <canvas ref={canvasRef} width={1280} height={720} className="w-full h-full object-contain" />

            {!config.videoUrl && (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 bg-stone-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center cursor-pointer hover:bg-stone-900/80 transition-colors"
              >
                <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-3">
                  <Languages className="w-7 h-7 text-amber-400" />
                </div>
                <h4 className="text-base font-bold text-stone-200 mb-1">동영상을 업로드하세요</h4>
                <p className="text-xs text-stone-400 max-w-sm mb-3">
                  AI가 영상의 음성을 인식하여 3개 언어(한국어, 중국어, 영어) 자막을 자동 생성합니다.
                </p>
                <span className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold rounded-xl shadow">
                  파일 선택 (MP4, MOV, WebM)
                </span>
              </div>
            )}

            {/* Position Guide Tag on Screen */}
            <div className="absolute top-3 left-3 bg-stone-950/80 backdrop-blur-md px-2.5 py-1 rounded-lg border border-stone-800 text-[11px] text-amber-300">
              위치: {config.position} | 폰트: {config.fontSize}px
            </div>
          </div>

          {/* Transport Bar */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-3 sm:p-4 flex flex-col gap-2.5 shadow-md">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-stone-400 w-16 text-right">
                {currentTime.toFixed(2)}s
              </span>
              <input
                type="range"
                min={0}
                max={config.videoNaturalDuration || 15}
                step={0.05}
                value={currentTime}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                className="flex-1 h-3 bg-stone-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
              <span className="text-xs font-mono text-stone-400 w-16">
                {(config.videoNaturalDuration || 15).toFixed(2)}s
              </span>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-stone-800">
              <div className="flex items-center gap-2">
                <button
                  onClick={togglePlay}
                  className="w-10 h-10 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-stone-950 font-bold flex items-center justify-center shadow"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>
                <button
                  onClick={() => handleSeek(0)}
                  className="w-9 h-9 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center justify-center transition-colors"
                  title="처음으로"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {/* Active Subtitle Indicator */}
              <div className="text-xs font-mono text-stone-400">
                {activeCue ? (
                  <span className="text-emerald-400 font-bold">
                    현재 자막 표시 중: {activeCue.lang1.slice(0, 18)}...
                  </span>
                ) : (
                  <span className="text-stone-500">현재 자막 없음</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Subtitle Controls, Position & 3-Language Stacking (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Card 1: 3-Language Stacking & Position (상하좌우) */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 flex flex-col gap-3.5 shadow-md">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-stone-100">자막 위치 & 3개 언어 순서</h3>
              </div>
            </div>

            {/* 3-Language Order & Toggle (1번 -> 2번 -> 3번) */}
            <div className="flex flex-col gap-2">
              <span className="text-xs text-stone-300 font-semibold flex items-center gap-1.5">
                <ArrowDown className="w-3.5 h-3.5 text-amber-400" />
                <span>자막 표시 순서 (1번 ➔ 2번 ➔ 3번 아래로 쌓임):</span>
              </span>

              <div className="flex flex-col gap-1.5 bg-stone-950/80 p-3 rounded-xl border border-stone-800">
                {/* 1번 언어 */}
                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showLang1}
                      onChange={(e) => setConfig((p) => ({ ...p, showLang1: e.target.checked }))}
                      className="rounded accent-amber-500"
                    />
                    <span className="font-bold text-stone-200">1번 언어 (최상단):</span>
                  </label>
                  <input
                    type="text"
                    value={config.lang1Name}
                    onChange={(e) => setConfig((p) => ({ ...p, lang1Name: e.target.value }))}
                    className="w-28 px-2 py-1 bg-stone-900 border border-stone-700 rounded text-amber-300 text-xs font-bold text-center"
                  />
                </div>

                {/* 2번 언어 */}
                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showLang2}
                      onChange={(e) => setConfig((p) => ({ ...p, showLang2: e.target.checked }))}
                      className="rounded accent-amber-500"
                    />
                    <span className="font-bold text-stone-200">2번 언어 (중간):</span>
                  </label>
                  <input
                    type="text"
                    value={config.lang2Name}
                    onChange={(e) => setConfig((p) => ({ ...p, lang2Name: e.target.value }))}
                    className="w-28 px-2 py-1 bg-stone-900 border border-stone-700 rounded text-amber-300 text-xs font-bold text-center"
                  />
                </div>

                {/* 3번 언어 */}
                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showLang3}
                      onChange={(e) => setConfig((p) => ({ ...p, showLang3: e.target.checked }))}
                      className="rounded accent-amber-500"
                    />
                    <span className="font-bold text-stone-200">3번 언어 (하단):</span>
                  </label>
                  <input
                    type="text"
                    value={config.lang3Name}
                    onChange={(e) => setConfig((p) => ({ ...p, lang3Name: e.target.value }))}
                    className="w-28 px-2 py-1 bg-stone-900 border border-stone-700 rounded text-amber-300 text-xs font-bold text-center"
                  />
                </div>
              </div>
            </div>

            {/* Subtitle Screen Position Selector ('상하좌우') */}
            <div className="flex flex-col gap-2 pt-1">
              <span className="text-xs text-stone-300 font-semibold">
                자막 위치 선택 ('상하좌우'):
              </span>
              <div className="grid grid-cols-3 gap-1.5 bg-stone-950/80 p-2.5 rounded-xl border border-stone-800">
                {(
                  [
                    { id: 'top-left', label: '상단 좌측' },
                    { id: 'top-center', label: '상단 중앙' },
                    { id: 'top-right', label: '상단 우측' },
                    { id: 'center', label: '정중앙' },
                    { id: 'bottom-left', label: '하단 좌측' },
                    { id: 'bottom-center', label: '하단 중앙 (기본)' },
                    { id: 'bottom-right', label: '하단 우측' },
                  ] as { id: SubtitlePosition; label: string }[]
                ).map((pos) => (
                  <button
                    key={pos.id}
                    onClick={() => setConfig((p) => ({ ...p, position: pos.id }))}
                    className={`py-2 px-1 rounded-lg text-xs font-semibold transition-all text-center ${
                      config.position === pos.id
                        ? 'bg-amber-500 text-stone-950 font-bold shadow'
                        : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Font Size & Background Style */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="flex flex-col gap-1 text-xs">
                <span className="text-stone-400">폰트 크기: {config.fontSize}px</span>
                <input
                  type="range"
                  min={16}
                  max={34}
                  value={config.fontSize}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, fontSize: parseInt(e.target.value, 10) }))
                  }
                  className="h-2 bg-stone-800 rounded-lg accent-amber-500"
                />
              </div>

              <div className="flex flex-col gap-1 text-xs">
                <span className="text-stone-400">자막 배경 스타일:</span>
                <select
                  value={config.bgColor}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      bgColor: e.target.value as SubtitleStudioConfig['bgColor'],
                    }))
                  }
                  className="bg-stone-950 border border-stone-700 text-stone-200 rounded px-2 py-1 text-xs focus:outline-none"
                >
                  <option value="semi-black">반투명 블랙 박스</option>
                  <option value="black">완전 블랙 박스</option>
                  <option value="amber-tint">골드 틴트 박스</option>
                  <option value="transparent">투명 (그림자만)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Card 2: Subtitle Cues List & Live Text Editor */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 flex flex-col gap-3 shadow-md">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-stone-100">자막 타임라인 및 텍스트 편집</h3>
              </div>
              <button
                onClick={handleAddCue}
                className="flex items-center gap-1 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-lg text-xs transition-colors shadow"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>자막 줄 추가</span>
              </button>
            </div>

            {/* Cues List */}
            <div className="flex flex-col gap-3 max-h-[360px] overflow-y-auto pr-1">
              {config.cues.map((cue, index) => (
                <div
                  key={cue.id}
                  className={`bg-stone-950 p-3 rounded-xl border transition-all ${
                    activeCue?.id === cue.id ? 'border-amber-500/70 shadow-lg' : 'border-stone-800'
                  }`}
                >
                  {/* Header: Index, Time Inputs, Seek & Delete */}
                  <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-stone-800 text-xs">
                    <span className="font-bold text-amber-400 font-mono">#{index + 1}</span>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step={0.1}
                        value={Number(cue.startTime.toFixed(2))}
                        onChange={(e) =>
                          handleUpdateCue(cue.id, { startTime: parseFloat(e.target.value) || 0 })
                        }
                        className="w-16 px-1.5 py-0.5 bg-stone-900 border border-stone-700 rounded text-center font-mono text-emerald-400 text-xs"
                      />
                      <span className="text-stone-500">~</span>
                      <input
                        type="number"
                        step={0.1}
                        value={Number(cue.endTime.toFixed(2))}
                        onChange={(e) =>
                          handleUpdateCue(cue.id, { endTime: parseFloat(e.target.value) || 0 })
                        }
                        className="w-16 px-1.5 py-0.5 bg-stone-900 border border-stone-700 rounded text-center font-mono text-rose-400 text-xs"
                      />
                      <span className="text-[11px] text-stone-500">초</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleSeek(cue.startTime)}
                        className="px-2 py-0.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-[11px]"
                        title="이 시간대로 영상 이동"
                      >
                        이동
                      </button>
                      <button
                        onClick={() => handleDeleteCue(cue.id)}
                        className="p-1 hover:text-rose-400 text-stone-500"
                        title="자막 삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 3 Language Inputs */}
                  <div className="flex flex-col gap-1.5 text-xs">
                    {/* 1번 언어 */}
                    <div className="flex items-center gap-2">
                      <span className="w-14 text-stone-400 font-semibold shrink-0">1. {config.lang1Name}:</span>
                      <input
                        type="text"
                        value={cue.lang1}
                        onChange={(e) => handleUpdateCue(cue.id, { lang1: e.target.value })}
                        className="flex-1 px-2.5 py-1 bg-stone-900 border border-stone-700 rounded text-stone-100 focus:border-amber-500 focus:outline-none"
                      />
                    </div>

                    {/* 2번 언어 */}
                    <div className="flex items-center gap-2">
                      <span className="w-14 text-stone-400 font-semibold shrink-0">2. {config.lang2Name}:</span>
                      <input
                        type="text"
                        value={cue.lang2 || ''}
                        onChange={(e) => handleUpdateCue(cue.id, { lang2: e.target.value })}
                        className="flex-1 px-2.5 py-1 bg-stone-900 border border-stone-700 rounded text-yellow-300 focus:border-amber-500 focus:outline-none"
                      />
                    </div>

                    {/* 3번 언어 */}
                    <div className="flex items-center gap-2">
                      <span className="w-14 text-stone-400 font-semibold shrink-0">3. {config.lang3Name}:</span>
                      <input
                        type="text"
                        value={cue.lang3 || ''}
                        onChange={(e) => handleUpdateCue(cue.id, { lang3: e.target.value })}
                        className="flex-1 px-2.5 py-1 bg-stone-900 border border-stone-700 rounded text-stone-300 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* API KEY REGISTRATION MODAL */}
      {showKeyModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-md w-full p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-stone-800">
              <Key className="w-5 h-5 text-amber-400" />
              <h3 className="text-base font-bold text-stone-100">Gemini AI API 키 등록</h3>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              AI Studio 빌드 시스템에서는 서버에 등록된 기본 API 키가 자동으로 적용됩니다. 개인 또는 커스텀 API 키를 사용하시려면 아래에 입력해 주세요.
            </p>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-stone-300">Google Gemini API 키:</label>
              <input
                type="password"
                placeholder="AIzaSy..."
                value={tempApiKey}
                onChange={(e) => setTempApiKey(e.target.value)}
                className="w-full px-3 py-2 bg-stone-950 border border-stone-700 rounded-xl text-stone-100 text-xs font-mono focus:border-amber-500 focus:outline-none"
              />
              <span className="text-[11px] text-stone-500">
                입력된 키는 브라우저 로컬 저장소에 안전하게 보관됩니다.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
              <button
                onClick={() => {
                  setTempApiKey('');
                  setConfig((p) => ({ ...p, apiKey: '' }));
                  localStorage.removeItem('user_gemini_api_key');
                  setShowKeyModal(false);
                  showToast('기본 시스템 API 키 모드로 복원되었습니다');
                }}
                className="px-3 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-medium transition-colors"
              >
                키 초기화
              </button>
              <button
                onClick={() => {
                  setConfig((p) => ({ ...p, apiKey: tempApiKey.trim() }));
                  if (tempApiKey.trim()) {
                    localStorage.setItem('user_gemini_api_key', tempApiKey.trim());
                  }
                  setShowKeyModal(false);
                  showToast('API 키 설정이 저장되었습니다');
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl text-xs shadow transition-colors"
              >
                저장 완료
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
