import React, { useRef, useState, useEffect, useCallback } from 'react';
import { CalligraphyConfig } from '../types/calligraphy';
import {
  VideoStudioConfig,
  VideoAspectRatio,
  VideoFilterPreset,
  AudioEqPreset,
  TimelineMarker,
  Cutscene,
  SavedCreation,
  AudioTrack,
  VideoTrackLayer,
  VideoLayoutMode,
} from '../types/video';
import { renderVideoFrame, exportTrimmedVideoRecording } from '../utils/videoRenderer';
import { audioMixer } from '../utils/audioMixer';
import { generateVideoThumbnails } from '../utils/thumbnailGenerator';
import { createSampleAudioTrack } from '../utils/sampleAudioGenerator';
import {
  Play,
  Pause,
  RotateCcw,
  Film,
  Download,
  Music,
  Video,
  Volume2,
  VolumeX,
  Scissors,
  Upload,
  Trash2,
  Move,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Sliders,
  Sparkles,
  Check,
  Disc,
  Flag,
  Copy,
  Layers,
  ArrowUp,
  ArrowDown,
  Split,
  Plus,
  Edit2,
  BookmarkCheck,
  Archive,
  FolderHeart,
  Save,
  GripVertical,
  Grid,
  Columns,
  Rows,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  RotateCw,
  Crosshair,
  Lock,
  Unlock,
  RefreshCw,
} from 'lucide-react';

interface VideoEditorProps {
  isActive?: boolean;
  onBusyChange?: (busy: boolean) => void;
  config: CalligraphyConfig;
  onUpdateConfig?: (updates: Partial<CalligraphyConfig>) => void;
}

const DEFAULT_VIDEO_LAYERS: VideoTrackLayer[] = [
  {
    id: 'video_1',
    name: '1번 동영상 (제일 밑 레이어 / 베이스)',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    videoFileName: '1번_콘서트_메인무대.mp4',
    naturalDuration: 15,
    trimStart: 0,
    trimEnd: 10,
    volume: 80,
    muted: false,
    visible: true,
    zIndex: 1, // 제일 밑
    x: 0,
    y: 0,
    scale: 1.0,
    scaleX: 1.0,
    scaleY: 1.0,
    lockAspectRatio: true,
    opacity: 1.0,
    rotation: 0,
  },
  {
    id: 'video_2',
    name: '2번 동영상 (중간 레이어)',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
    videoFileName: '2번_보컬_클로즈업.mp4',
    naturalDuration: 15,
    trimStart: 0,
    trimEnd: 10,
    volume: 75,
    muted: false,
    visible: true,
    zIndex: 2, // 중간
    x: 130,
    y: -75,
    scale: 0.44,
    scaleX: 0.44,
    scaleY: 0.44,
    lockAspectRatio: true,
    opacity: 1.0,
    rotation: 0,
  },
  {
    id: 'video_3',
    name: '3번 동영상 (제일 위 레이어)',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    videoFileName: '3번_조명_관객석.mp4',
    naturalDuration: 15,
    trimStart: 0,
    trimEnd: 10,
    volume: 65,
    muted: false,
    visible: true,
    zIndex: 3, // 제일 위
    x: -130,
    y: 75,
    scale: 0.38,
    scaleX: 0.38,
    scaleY: 0.38,
    lockAspectRatio: true,
    opacity: 1.0,
    rotation: 0,
  },
];

const DEFAULT_AUDIO_TRACKS: AudioTrack[] = [
  {
    id: 'track_1',
    name: '트랙 1 (배경음악)',
    url: '',
    naturalDuration: 15,
    startTime: 0,
    endTime: 10,
    volume: 80,
    muted: false,
    loop: true,
  },
  {
    id: 'track_2',
    name: '트랙 2 (보컬/효과음)',
    url: '',
    naturalDuration: 15,
    startTime: 0,
    endTime: 10,
    volume: 75,
    muted: false,
    loop: true,
  },
  {
    id: 'track_3',
    name: '트랙 3 (비트/앰비언스)',
    url: '',
    naturalDuration: 15,
    startTime: 0,
    endTime: 10,
    volume: 65,
    muted: false,
    loop: true,
  },
];

const DEFAULT_VIDEO_CONFIG: VideoStudioConfig = {
  aspectRatio: 'original',
  fps: 30,
  playbackSpeed: 1.0,
  videoUrl: DEFAULT_VIDEO_LAYERS[0].videoUrl,
  videoFileName: DEFAULT_VIDEO_LAYERS[0].videoFileName,
  videoNaturalDuration: 15,
  trimStart: 0,
  trimEnd: 10,
  videoMuted: false,
  originalVideoVolume: 80,

  // Multi-Video 3 Layers
  videoLayers: DEFAULT_VIDEO_LAYERS,
  activeVideoTrackIndex: 0,
  videoLayoutMode: 'stacked_overlay',

  filter: 'none',
  brightness: 100,
  contrast: 100,
  saturation: 100,
  vignette: 0,
  audioUrl: null,
  audioFileName: null,
  audioNaturalDuration: 0,
  audioStartTime: 0,
  audioEndTime: 10,
  audioLoop: true,
  audioVolume: 80,
  audioMuted: false,
  audioFadeInDuration: 0.5,
  audioFadeOutDuration: 1.0,
  audioEqPreset: 'normal',
  audioSpeed: 1.0,
  audioTracks: DEFAULT_AUDIO_TRACKS,
  activeAudioTrackIndex: 0,
  markers: [],
  cutscenes: [],
  stitchMode: false,
  showCalligraphy: false,
  calligraphyScale: 1.0,
  calligraphyOffsetX: 0,
  calligraphyOffsetY: 0,
  calligraphyRotation: 0,
  calligraphyOpacity: 1.0,
  calligraphyShadow: true,
};

export const VideoEditor: React.FC<VideoEditorProps> = ({ config, isActive = true, onBusyChange }) => {
  const [videoConfig, setVideoConfig] = useState<VideoStudioConfig>(DEFAULT_VIDEO_CONFIG);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0); // relative to playback range
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  // Video Filmstrip Thumbnails
  const [thumbnails, setThumbnails] = useState<{ time: number; dataUrl: string }[]>([]);
  const [isLoadingThumbnails, setIsLoadingThumbnails] = useState(false);

  // Active Bottom Tab & Accordion UI State for Video Editing: 'video_layers' | 'trim' | 'music' | 'style' | 'storage'
  const [activeBottomTab, setActiveBottomTab] = useState<'video_layers' | 'trim' | 'music' | 'style'>('video_layers');
  const [openAccordionIds, setOpenAccordionIds] = useState<string[]>(['trim']);

  const toggleAccordion = (id: string) => {
    setOpenAccordionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const isAccordionOpen = (id: string) => openAccordionIds.includes(id);

  const expandAllAccordions = () => {
    setOpenAccordionIds(['video_layers', 'trim', 'music', 'style', 'storage']);
  };

  const collapseAllAccordions = () => {
    setOpenAccordionIds([]);
  };

  const openAndScrollToAccordion = (id: string) => {
    if (!openAccordionIds.includes(id)) {
      setOpenAccordionIds((prev) => [...prev, id]);
    }
    setTimeout(() => {
      const el = document.getElementById(`accordion-${id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 50);
  };

  // Multi-video 3-layer states ("동영상 3개까지 동시에 편집하고 1번 밑 3번 위 겹치기")
  const currentVideoLayers = videoConfig.videoLayers || DEFAULT_VIDEO_LAYERS;
  const activeVideoTrackIndex = videoConfig.activeVideoTrackIndex ?? 0;
  const activeVideoLayer = currentVideoLayers[activeVideoTrackIndex] || currentVideoLayers[0];

  const multiVideoRefs = useRef<{ [key: string]: HTMLVideoElement | HTMLImageElement | null }>({});
  const layerVideoInputRef = useRef<HTMLInputElement>(null);
  const [targetUploadLayerIndex, setTargetUploadLayerIndex] = useState<number>(0);
  const [selectedLayerSubTab, setSelectedLayerSubTab] = useState<'trim' | 'audio'>('trim');
  // 위치 및 크기 조절 기능 활성화 상태 (버튼을 활성화하기 전에는 나타나지 않음)
  const [isTransformActive, setIsTransformActive] = useState<boolean>(false);
  const [isDraggingCanvasLayer, setIsDraggingCanvasLayer] = useState(false);
  const canvasLayerDragStart = useRef<{ mouseX: number; mouseY: number; layerX: number; layerY: number }>({
    mouseX: 0,
    mouseY: 0,
    layerX: 0,
    layerY: 0,
  });

  // Sample Videos for 1-Click Loading
  const SAMPLE_VIDEOS = [
    {
      name: '콘서트 메인 무대 (샘플 1)',
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      dur: 15,
    },
    {
      name: '보컬 클로즈업 (샘플 2)',
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4',
      dur: 15,
    },
    {
      name: '조명 & 관객석 (샘플 3)',
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
      dur: 15,
    },
  ];

  // Cutscenes list ("한눈에 들어오는 카드형 컷신 목록")
  const cutscenes = videoConfig.cutscenes || [];
  const isStitchMode = Boolean(videoConfig.stitchMode && cutscenes.length > 0);
  const totalStitchDuration = cutscenes.reduce((acc, c) => acc + c.duration, 0);

  // Active playback duration
  const trimDuration = Math.max(0.05, videoConfig.trimEnd - videoConfig.trimStart);
  const activeDuration = isStitchMode ? Math.max(0.1, totalStitchDuration) : trimDuration;

  // Multi-track Audio (Up to 3 tracks: "음악 3개까지 넣고 편집")
  const currentAudioTracks = videoConfig.audioTracks || DEFAULT_AUDIO_TRACKS;
  const activeTrackIndex = videoConfig.activeAudioTrackIndex ?? 0;
  const activeTrack = currentAudioTracks[activeTrackIndex] || currentAudioTracks[0];
  const activeTrackDuration = Math.max(0.1, activeTrack.endTime - activeTrack.startTime);

  // Toast message
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = (msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 8000);
  };

  // Dragging calligraphy state
  const [isDraggingCalligraphy, setIsDraggingCalligraphy] = useState(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; initialX: number; initialY: number }>({
    clientX: 0,
    clientY: 0,
    initialX: 0,
    initialY: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const timelineBarRef = useRef<HTMLDivElement>(null);
  const [activeDragHandle, setActiveDragHandle] = useState<'start' | 'end' | 'playhead' | null>(null);

  // 완성 작품 보관함 상태 (최대 5개 저장/편집/다운로드)
  const [savedCreations, setSavedCreations] = useState<SavedCreation[]>(() => {
    try {
      const stored = localStorage.getItem('user_saved_creations');
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error(e);
    }
    return [];
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null); // legacy fallback
  const audioRefs = useRef<(HTMLAudioElement | null)[]>([null, null, null]);
  const audioTimelineBarRef = useRef<HTMLDivElement>(null);
  const [activeAudioDragHandle, setActiveAudioDragHandle] = useState<'start' | 'end' | 'playhead' | null>(null);
  const trackFileInputRef = useRef<HTMLInputElement>(null);
  const [targetUploadTrackIndex, setTargetUploadTrackIndex] = useState<number>(0);

  const layerTimelineBarRef = useRef<HTMLDivElement>(null);
  const [activeLayerDragHandle, setActiveLayerDragHandle] = useState<'start' | 'end' | 'playhead' | null>(null);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Canvas Resolution & Aspect Ratio Calculation
  const getCanvasDims = useCallback(() => {
    const v = videoRef.current;
    const vW = v?.videoWidth || 1280;
    const vH = v?.videoHeight || 720;

    switch (videoConfig.aspectRatio) {
      case '9:16':
        return { width: 720, height: 1280, ratioClass: 'aspect-[9/16]' };
      case '16:9':
        return { width: 1280, height: 720, ratioClass: 'aspect-[16/9]' };
      case '1:1':
        return { width: 1080, height: 1080, ratioClass: 'aspect-square' };
      case 'original':
      default: {
        const aspect = vW / vH;
        if (aspect < 0.8) return { width: 720, height: 1280, ratioClass: 'aspect-[9/16]' };
        if (aspect > 1.3) return { width: 1280, height: 720, ratioClass: 'aspect-[16/9]' };
        return { width: 1080, height: 1080, ratioClass: 'aspect-square' };
      }
    }
  }, [videoConfig.aspectRatio]);

  const { width: cWidth, height: cHeight, ratioClass } = getCanvasDims();

  // Calculate current active cutscene during stitch mode playback
  const getStitchSceneAtTime = useCallback(
    (timeSec: number) => {
      if (cutscenes.length === 0) return null;
      let acc = 0;
      for (let i = 0; i < cutscenes.length; i++) {
        const sc = cutscenes[i];
        if (timeSec >= acc && timeSec < acc + sc.duration) {
          return { scene: sc, index: i, timeInScene: timeSec - acc };
        }
        acc += sc.duration;
      }
      const last = cutscenes[cutscenes.length - 1];
      return { scene: last, index: cutscenes.length - 1, timeInScene: last.duration };
    },
    [cutscenes]
  );

  const currentStitchInfo = isStitchMode ? getStitchSceneAtTime(currentTime) : null;
  const currentAbsTime = isStitchMode
    ? (currentStitchInfo ? currentStitchInfo.scene.start + currentStitchInfo.timeInScene : videoConfig.trimStart)
    : videoConfig.trimStart + currentTime;

  const currentFrameNumber = Math.round(currentAbsTime * 30);
  const totalVideoFrames = Math.round((videoConfig.videoNaturalDuration || 15) * 30);

  // Helper to get closest representative thumbnail for a timestamp
  const getClosestThumbnail = (sec: number) => {
    if (thumbnails.length === 0) return null;
    let closest = thumbnails[0];
    let minDiff = Math.abs(thumbnails[0].time - sec);
    for (const t of thumbnails) {
      const diff = Math.abs(t.time - sec);
      if (diff < minDiff) {
        minDiff = diff;
        closest = t;
      }
    }
    return closest.dataUrl;
  };

  // Initialize 3 video layer elements & 3 audio elements
  useEffect(() => {
    const v1 = document.createElement('video');
    v1.crossOrigin = 'anonymous';
    v1.playsInline = true;
    v1.preload = 'auto';
    if (DEFAULT_VIDEO_LAYERS[0]?.videoUrl) v1.src = DEFAULT_VIDEO_LAYERS[0].videoUrl;

    const v2 = document.createElement('video');
    v2.crossOrigin = 'anonymous';
    v2.playsInline = true;
    v2.preload = 'auto';
    if (DEFAULT_VIDEO_LAYERS[1]?.videoUrl) v2.src = DEFAULT_VIDEO_LAYERS[1].videoUrl;

    const v3 = document.createElement('video');
    v3.crossOrigin = 'anonymous';
    v3.playsInline = true;
    v3.preload = 'auto';
    if (DEFAULT_VIDEO_LAYERS[2]?.videoUrl) v3.src = DEFAULT_VIDEO_LAYERS[2].videoUrl;

    multiVideoRefs.current = {
      video_1: v1,
      video_2: v2,
      video_3: v3,
    };
    videoRef.current = v1;

    const audios = [
      document.createElement('audio'),
      document.createElement('audio'),
      document.createElement('audio'),
    ];
    audios.forEach((a) => {
      a.crossOrigin = 'anonymous';
      a.preload = 'auto';
    });
    audioRefs.current = audios;
    audioRef.current = audios[0];

    return () => {
      audioMixer.stopAll();
      v1.pause();
      v2.pause();
      v3.pause();
      v1.src = '';
      v2.src = '';
      v3.src = '';
      audios.forEach((a) => {
        a.pause();
        a.src = '';
      });
    };
  }, []);

  // Sync elements with video/image layers
  useEffect(() => {
    const layers = videoConfig.videoLayers || DEFAULT_VIDEO_LAYERS;
    layers.forEach((layer) => {
      let el = multiVideoRefs.current[layer.id];
      if (layer.mediaType === 'image') {
        if (!(el instanceof HTMLImageElement)) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          if (layer.videoUrl) img.src = layer.videoUrl;
          multiVideoRefs.current[layer.id] = img;
        } else if (layer.videoUrl && el.src !== layer.videoUrl) {
          el.src = layer.videoUrl;
        }
      } else {
        if (!(el instanceof HTMLVideoElement)) {
          const v = document.createElement('video');
          v.crossOrigin = 'anonymous';
          v.playsInline = true;
          v.preload = 'auto';
          if (layer.videoUrl) v.src = layer.videoUrl;
          multiVideoRefs.current[layer.id] = v;
          el = v;
        } else if (layer.videoUrl && el.src !== layer.videoUrl) {
          el.src = layer.videoUrl;
        }
        if (el instanceof HTMLVideoElement) {
          el.volume = layer.muted ? 0 : (layer.volume || 80) / 100;
          el.muted = layer.muted;
        }
      }
    });
  }, [videoConfig.videoLayers]);

  // Update specific video layer
  const updateVideoLayer = (index: number, updates: Partial<VideoTrackLayer>) => {
    setVideoConfig((prev) => {
      const layers = [...(prev.videoLayers || DEFAULT_VIDEO_LAYERS)];
      layers[index] = { ...layers[index], ...updates };
      const isLayer0 = index === 0;
      return {
        ...prev,
        videoLayers: layers,
        ...(isLayer0 && {
          videoUrl: layers[0].videoUrl,
          videoFileName: layers[0].videoFileName,
          videoNaturalDuration: layers[0].naturalDuration,
          trimStart: layers[0].trimStart,
          trimEnd: layers[0].trimEnd,
          videoMuted: layers[0].muted,
          originalVideoVolume: layers[0].volume,
        }),
      };
    });
  };

  // Upload video or image for specific layer ("영상 교체/업로드에 이미지 업로드도 되게 추가")
  const handleLayerMediaFile = (file: File, layerIdx: number) => {
    const isImage = file.type.startsWith('image/');
    const url = URL.createObjectURL(file);
    const layer = currentVideoLayers[layerIdx];
    if (!layer) return;

    if (isImage) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        multiVideoRefs.current[layer.id] = img;
        const dur = videoConfig.videoNaturalDuration || 15;
        updateVideoLayer(layerIdx, {
          videoUrl: url,
          videoFileName: file.name,
          mediaType: 'image',
          naturalDuration: dur,
          trimStart: 0,
          trimEnd: dur,
        });
        showToast(`${layerIdx + 1}번에 이미지 '${file.name}' 업로드 완료!`);
      };
      img.src = url;
    } else {
      let v = multiVideoRefs.current[layer.id];
      if (!(v instanceof HTMLVideoElement)) {
        v = document.createElement('video');
        v.crossOrigin = 'anonymous';
        v.playsInline = true;
        v.preload = 'auto';
        multiVideoRefs.current[layer.id] = v;
      }
      v.src = url;
      v.onloadedmetadata = async () => {
        const dur = Math.round(v.duration * 100) / 100 || 15;
        const initialTrimEnd = Math.min(dur, 10);
        updateVideoLayer(layerIdx, {
          videoUrl: url,
          videoFileName: file.name,
          mediaType: 'video',
          naturalDuration: dur,
          trimStart: 0,
          trimEnd: initialTrimEnd,
        });
        v.currentTime = 0;
        if (layerIdx === 0) {
          setVideoConfig((prev) => ({
            ...prev,
            videoUrl: url,
            videoFileName: file.name,
            videoNaturalDuration: dur,
            trimStart: 0,
            trimEnd: initialTrimEnd,
          }));
          try {
            setIsLoadingThumbnails(true);
            const thumbs = await generateVideoThumbnails(url, 12);
            setThumbnails(thumbs);
          } catch {
            // ignore
          } finally {
            setIsLoadingThumbnails(false);
          }
        }
        showToast(`${layerIdx + 1}번에 동영상 '${file.name}' (${dur.toFixed(1)}초) 불러오기 완료!`);
      };
    }
  };

  const handleLayerVideoFile = handleLayerMediaFile;

  // Canvas Free Transform State ("자유 이동 & 자유 변형")
  type TransformAction = 'move' | 'nw' | 'ne' | 'se' | 'sw' | 'rotate' | null;
  const [activeTransformAction, setActiveTransformAction] = useState<TransformAction>(null);
  const transformStateRef = useRef<{
    action: TransformAction;
    startX: number;
    startY: number;
    layerX: number;
    layerY: number;
    scale: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
    lockAspect: boolean;
    centerDomX: number;
    centerDomY: number;
    startDist: number;
    startAngle: number;
    domW: number;
    domH: number;
  }>({
    action: null,
    startX: 0,
    startY: 0,
    layerX: 0,
    layerY: 0,
    scale: 1,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    lockAspect: true,
    centerDomX: 0,
    centerDomY: 0,
    startDist: 1,
    startAngle: 0,
    domW: 100,
    domH: 100,
  });

  const handleTransformPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    action: 'move' | 'nw' | 'ne' | 'se' | 'sw' | 'rotate'
  ) => {
    if (activeBottomTab !== 'video_layers' || !isTransformActive) return;
    e.preventDefault();
    e.stopPropagation();
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const curLayer = (videoConfig.videoLayers || DEFAULT_VIDEO_LAYERS)[activeVideoTrackIndex];
    if (!curLayer) return;

    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
    setActiveTransformAction(action);
    setIsDraggingCanvasLayer(true);

    const centerClientX = rect.left + rect.width * (0.5 + (curLayer.x || 0) / cWidth);
    const centerClientY = rect.top + rect.height * (0.5 + (curLayer.y || 0) / cHeight);

    const startDist = Math.hypot(e.clientX - centerClientX, e.clientY - centerClientY) || 1;
    const startAngle = Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX) * (180 / Math.PI);

    const layerEl = multiVideoRefs.current[curLayer.id] || (activeVideoTrackIndex === 0 ? videoRef.current : null);
    const vW = (layerEl instanceof HTMLVideoElement ? layerEl.videoWidth : (layerEl instanceof HTMLImageElement ? layerEl.naturalWidth : 0)) || cWidth;
    const vH = (layerEl instanceof HTMLVideoElement ? layerEl.videoHeight : (layerEl instanceof HTMLImageElement ? layerEl.naturalHeight : 0)) || cHeight;
    const curVRatio = vW / (vH || 1);

    const curSx = curLayer.scaleX !== undefined ? curLayer.scaleX : (curLayer.scale || 1.0);
    const curSy = curLayer.scaleY !== undefined ? curLayer.scaleY : (curLayer.scale || 1.0);

    const domW = rect.width * curSx;
    const domH = ((rect.width * curSy) / curVRatio) * (rect.height / (rect.width / (cWidth / cHeight)));

    transformStateRef.current = {
      action,
      startX: e.clientX,
      startY: e.clientY,
      layerX: curLayer.x || 0,
      layerY: curLayer.y || 0,
      scale: curLayer.scale || 1.0,
      scaleX: curSx,
      scaleY: curSy,
      rotation: curLayer.rotation || 0,
      lockAspect: curLayer.lockAspectRatio !== false,
      centerDomX: centerClientX,
      centerDomY: centerClientY,
      startDist,
      startAngle,
      domW,
      domH,
    };
  };

  const handleTransformPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = transformStateRef.current;
    if (!s.action || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();

    if (s.action === 'move') {
      const dx = (e.clientX - s.startX) * (cWidth / rect.width);
      const dy = (e.clientY - s.startY) * (cHeight / rect.height);
      const nextX = Math.round(s.layerX + dx);
      const nextY = Math.round(s.layerY + dy);
      updateVideoLayer(activeVideoTrackIndex, { x: nextX, y: nextY });
    } else if (s.action === 'rotate') {
      const curAngle = Math.atan2(e.clientY - s.centerDomY, e.clientX - s.centerDomX) * (180 / Math.PI);
      const deltaAngle = curAngle - s.startAngle;
      let newRot = Math.round(s.rotation + deltaAngle);
      newRot = ((newRot + 180) % 360 + 360) % 360 - 180;
      if (Math.abs(newRot) < 3) newRot = 0;
      else if (Math.abs(newRot - 90) < 3) newRot = 90;
      else if (Math.abs(newRot + 90) < 3) newRot = -90;
      else if (Math.abs(Math.abs(newRot) - 180) < 3) newRot = 180;
      updateVideoLayer(activeVideoTrackIndex, { rotation: newRot });
    } else {
      // Corner handle resize: 'nw' | 'ne' | 'se' | 'sw'
      const curDist = Math.hypot(e.clientX - s.centerDomX, e.clientY - s.centerDomY);
      const distRatio = curDist / (s.startDist || 1);

      if (s.lockAspect) {
        const baseScale = s.scale || 1.0;
        const newScale = Math.max(0.15, Math.min(2.5, Math.round(baseScale * distRatio * 100) / 100));
        updateVideoLayer(activeVideoTrackIndex, {
          scale: newScale,
          scaleX: newScale,
          scaleY: newScale,
        });
      } else {
        const rad = -((s.rotation || 0) * Math.PI) / 180;
        const worldDx = e.clientX - s.centerDomX;
        const worldDy = e.clientY - s.centerDomY;
        const localX = worldDx * Math.cos(rad) - worldDy * Math.sin(rad);
        const localY = worldDx * Math.sin(rad) + worldDy * Math.cos(rad);

        const halfW = (s.domW / 2) / (s.scaleX || 1);
        const halfH = (s.domH / 2) / (s.scaleY || 1);

        const newScaleX = Math.max(0.15, Math.min(2.5, Math.round((Math.abs(localX) / (halfW || 1)) * 100) / 100));
        const newScaleY = Math.max(0.15, Math.min(2.5, Math.round((Math.abs(localY) / (halfH || 1)) * 100) / 100));

        updateVideoLayer(activeVideoTrackIndex, {
          scaleX: newScaleX,
          scaleY: newScaleY,
        });
      }
    }
  };

  const handleTransformPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (transformStateRef.current.action) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
      transformStateRef.current.action = null;
      setActiveTransformAction(null);
      setIsDraggingCanvasLayer(false);
    }
  };

  // Direct Canvas Drag to Move Layer ("영상 움직임 및 크기조절")
  const handleCanvasLayerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeBottomTab !== 'video_layers' || !isTransformActive) return;
    handleTransformPointerDown(e, 'move');
  };
  const handleCanvasLayerPointerMove = handleTransformPointerMove;
  const handleCanvasLayerPointerUp = handleTransformPointerUp;

  // 1-Click sample video loader
  const handleLoadSampleVideo = (layerIdx: number, sampleIdx: number) => {
    const sample = SAMPLE_VIDEOS[sampleIdx];
    if (!sample) return;
    const layer = currentVideoLayers[layerIdx];
    const v = multiVideoRefs.current[layer.id];
    if (v) {
      v.src = sample.url;
    }
    updateVideoLayer(layerIdx, {
      videoUrl: sample.url,
      videoFileName: sample.name,
      naturalDuration: sample.dur,
      trimStart: 0,
      trimEnd: 10,
    });
    showToast(`${layerIdx + 1}번에 '${sample.name}'을 적용했습니다!`);
  };

  // Sync elements with audio mixer (multi-track support up to 3)
  useEffect(() => {
    const tracks = videoConfig.audioTracks || DEFAULT_AUDIO_TRACKS;
    tracks.forEach((track, idx) => {
      const a = audioRefs.current[idx];
      if (a && track.url && a.src !== track.url) {
        a.src = track.url;
      }
    });

    const bindings = tracks
      .map((t, idx) => ({ id: t.id, el: audioRefs.current[idx] }))
      .filter((b): b is { id: string; el: HTMLAudioElement } => Boolean(b.el));

    audioMixer.bindElements(videoRef.current, bindings);
    audioMixer.applyAudioEq(videoConfig.audioEqPreset);
    audioMixer.updateVolumes(
      videoConfig.originalVideoVolume,
      videoConfig.videoMuted,
      videoConfig.audioVolume,
      videoConfig.audioMuted,
      tracks.some((t) => Boolean(t.url)),
      tracks
    );
  }, [
    videoConfig.audioTracks,
    videoConfig.originalVideoVolume,
    videoConfig.videoMuted,
    videoConfig.audioVolume,
    videoConfig.audioMuted,
    videoConfig.audioEqPreset,
  ]);

  useEffect(() => {
    if (!isActive) {
      setIsPlaying(false);
      Object.values(multiVideoRefs.current).forEach(el => { if (el instanceof HTMLVideoElement) el.pause(); });
      audioMixer.pauseMultiSync(videoRef.current, audioRefs.current.filter(Boolean) as HTMLAudioElement[]);
    }
  }, [isActive]);

  useEffect(() => { onBusyChange?.(isExporting); }, [isExporting, onBusyChange]);

  // Handle uploaded video file
  const handleVideoFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const v = videoRef.current;
    if (!v) return;

    v.src = url;
    setIsLoadingThumbnails(true);

    v.onloadedmetadata = async () => {
      const dur = Math.round(v.duration * 100) / 100 || 15;
      const initialTrimEnd = Math.min(dur, 10);
      setVideoConfig((prev) => ({
        ...prev,
        videoUrl: url,
        videoFileName: file.name,
        videoNaturalDuration: dur,
        trimStart: 0,
        trimEnd: initialTrimEnd,
        markers: [],
        cutscenes: [
          {
            id: 'scene_1',
            name: '오프닝 장면',
            start: 0,
            end: initialTrimEnd,
            duration: initialTrimEnd,
          },
        ],
        stitchMode: false,
      }));
      v.currentTime = 0;
      setCurrentTime(0);
      setIsPlaying(false);
      showToast(`동영상 불러오기 완료 (${dur.toFixed(1)}초)`);

      try {
        const thumbs = await generateVideoThumbnails(url, 12);
        setThumbnails(thumbs);
      } catch {
        // ignore
      } finally {
        setIsLoadingThumbnails(false);
      }
    };
  };

  // Update specific audio track
  const updateAudioTrack = (index: number, updates: Partial<AudioTrack>) => {
    setVideoConfig((prev) => {
      const tracks = [...(prev.audioTracks || DEFAULT_AUDIO_TRACKS)];
      tracks[index] = { ...tracks[index], ...updates };
      const isTrack0 = index === 0;
      return {
        ...prev,
        audioTracks: tracks,
        ...(isTrack0 && {
          audioUrl: tracks[0].url || null,
          audioFileName: tracks[0].name,
          audioNaturalDuration: tracks[0].naturalDuration,
          audioStartTime: tracks[0].startTime,
          audioEndTime: tracks[0].endTime,
          audioVolume: tracks[0].volume,
          audioMuted: tracks[0].muted,
        }),
      };
    });
  };

  // Handle inserted audio song file for target track
  const handleAudioFile = (file: File, trackIdx?: number) => {
    const targetIdx = trackIdx ?? videoConfig.activeAudioTrackIndex ?? 0;
    const url = URL.createObjectURL(file);
    const audioTest = document.createElement('audio');
    audioTest.src = url;

    audioTest.onloadedmetadata = () => {
      const dur = Math.round(audioTest.duration * 100) / 100 || 15;
      updateAudioTrack(targetIdx, {
        url,
        name: file.name,
        naturalDuration: dur,
        startTime: 0,
        endTime: Math.min(dur, Math.max(1, videoConfig.trimEnd - videoConfig.trimStart)),
      });
      setIsPlaying(false);
      showToast(`트랙 ${targetIdx + 1}에 "${file.name}" (${dur.toFixed(1)}초) 등록 완료!`);
    };
  };

  // Load synthesized sample music for track
  const handleLoadSampleMusic = async (trackIndex: number) => {
    const sampleTypes: ('melody' | 'beat' | 'ambient')[] = ['melody', 'beat', 'ambient'];
    const type = sampleTypes[trackIndex] || 'melody';
    const sampleNames = [
      '풍류 선율 멜로디 (봉상 테마)',
      '모던 리듬 비트 (팝 드럼)',
      '시네마틱 앰비언스 (현악 패드)',
    ];
    showToast(`${sampleNames[trackIndex]} 생성 중...`);
    try {
      const { url, duration } = await createSampleAudioTrack(type, 15);
      updateAudioTrack(trackIndex, {
        url,
        name: sampleNames[trackIndex],
        naturalDuration: duration,
        startTime: 0,
        endTime: Math.min(duration, Math.max(1, videoConfig.trimEnd - videoConfig.trimStart)),
      });
      showToast(`${sampleNames[trackIndex]}가 트랙 ${trackIndex + 1}에 로드되었습니다!`);
    } catch (e) {
      console.error(e);
      showToast('샘플 음악 생성 실패');
    }
  };

  // Clear specific audio track
  const handleClearTrack = (trackIndex: number) => {
    const audioEl = audioRefs.current[trackIndex];
    if (audioEl) {
      audioEl.pause();
      audioEl.src = '';
    }
    updateAudioTrack(trackIndex, {
      url: '',
      name: `트랙 ${trackIndex + 1}`,
      naturalDuration: 0,
      startTime: 0,
      endTime: 10,
    });
    showToast(`트랙 ${trackIndex + 1}의 음악을 비웠습니다`);
  };

  // Draw current canvas frame
  const drawCurrentFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderVideoFrame(
      ctx,
      canvas.width,
      canvas.height,
      videoRef.current,
      config,
      videoConfig,
      multiVideoRefs.current
    );
  }, [config, videoConfig]);

  // Main playback loop with multi-video & multi-track audio sync
  useEffect(() => {
    let animId: number;

    const checkPlayback = () => {
      const v = videoRef.current;
      const tracks = videoConfig.audioTracks || DEFAULT_AUDIO_TRACKS;
      const layers = videoConfig.videoLayers || DEFAULT_VIDEO_LAYERS;

      if (isPlaying && !isExporting) {
        if (v && v.readyState >= 2) {
          if (isStitchMode && cutscenes.length > 0) {
            const nextTime = currentTime + 1 / 30;

            if (nextTime >= totalStitchDuration) {
              setCurrentTime(0);
              v.currentTime = cutscenes[0].start;
              tracks.forEach((t, idx) => {
                const a = audioRefs.current[idx];
                if (a && t.url) a.currentTime = t.startTime;
              });
              // Reset all video layers
              layers.forEach((l) => {
                const el = multiVideoRefs.current[l.id];
                if (el instanceof HTMLVideoElement && el.readyState >= 2) el.currentTime = l.trimStart;
              });
            } else {
              setCurrentTime(nextTime);
              const info = getStitchSceneAtTime(nextTime);
              if (info) {
                const targetTime = info.scene.start + info.timeInScene;
                if (Math.abs(v.currentTime - targetTime) > 0.08) {
                  v.currentTime = targetTime;
                }
              }
              // Keep other layers in sync
              layers.forEach((l) => {
                const el = multiVideoRefs.current[l.id];
                if (el instanceof HTMLVideoElement && el !== v && el.readyState >= 2) {
                  const layerDur = Math.max(0.1, l.trimEnd - l.trimStart);
                  const layerPos = nextTime % layerDur;
                  const targetTime = l.trimStart + layerPos;
                  if (Math.abs(el.currentTime - targetTime) > 0.1) {
                    el.currentTime = targetTime;
                  }
                }
              });
            }
          } else {
            const absTime = v.currentTime;
            const relTime = absTime - videoConfig.trimStart;

            if (absTime >= videoConfig.trimEnd || v.ended) {
              v.currentTime = videoConfig.trimStart;
              tracks.forEach((t, idx) => {
                const a = audioRefs.current[idx];
                if (a && t.url) a.currentTime = t.startTime;
              });
              layers.forEach((l) => {
                const el = multiVideoRefs.current[l.id];
                if (el instanceof HTMLVideoElement && el.readyState >= 2) el.currentTime = l.trimStart;
              });
              setCurrentTime(0);
            } else {
              const curRel = Math.max(0, relTime);
              setCurrentTime(curRel);
              // Sync layer 2 and layer 3 relative to their own trim start/end
              layers.forEach((l) => {
                const el = multiVideoRefs.current[l.id];
                if (el instanceof HTMLVideoElement && el !== v && el.readyState >= 2) {
                  const layerDur = Math.max(0.1, l.trimEnd - l.trimStart);
                  const layerPos = curRel % layerDur;
                  const targetTime = l.trimStart + layerPos;
                  if (Math.abs(el.currentTime - targetTime) > 0.12) {
                    el.currentTime = targetTime;
                  }
                }
              });
            }
          }
        }
      }

      drawCurrentFrame();
      animId = requestAnimationFrame(checkPlayback);
    };

    animId = requestAnimationFrame(checkPlayback);
    animationFrameRef.current = animId;

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [
    isPlaying,
    isExporting,
    isStitchMode,
    cutscenes,
    totalStitchDuration,
    currentTime,
    videoConfig.trimStart,
    videoConfig.trimEnd,
    videoConfig.audioTracks,
    videoConfig.videoLayers,
    trimDuration,
    drawCurrentFrame,
    getStitchSceneAtTime,
  ]);

  // Toggle play/pause
  const togglePlay = () => {
    const v = videoRef.current;
    const tracks = videoConfig.audioTracks || DEFAULT_AUDIO_TRACKS;
    const layers = videoConfig.videoLayers || DEFAULT_VIDEO_LAYERS;
    const audios = audioRefs.current.filter(Boolean) as HTMLAudioElement[];
    const videoEls = Object.values(multiVideoRefs.current).filter(
      (el): el is HTMLVideoElement => el instanceof HTMLVideoElement
    );

    if (isPlaying) {
      videoEls.forEach((el) => el.pause());
      audioMixer.pauseMultiSync(v, audios);
      setIsPlaying(false);
    } else {
      let startV = videoConfig.trimStart + currentTime;
      if (isStitchMode && cutscenes.length > 0) {
        const info = getStitchSceneAtTime(currentTime);
        startV = info ? info.scene.start + info.timeInScene : cutscenes[0].start;
      }

      const audioItems = tracks
        .map((t, idx) => {
          const el = audioRefs.current[idx];
          if (!el || !t.url) return null;
          const dur = Math.max(0.1, t.endTime - t.startTime);
          const st = t.startTime + (currentTime % dur);
          return { el, startTime: st, speed: videoConfig.audioSpeed || videoConfig.playbackSpeed };
        })
        .filter(Boolean) as { el: HTMLAudioElement; startTime: number; speed?: number }[];

      // Start all 3 video layers simultaneously
      layers.forEach((l) => {
        const el = multiVideoRefs.current[l.id];
        if (el instanceof HTMLVideoElement && el.readyState >= 2) {
          const layerDur = Math.max(0.1, l.trimEnd - l.trimStart);
          const layerPos = currentTime % layerDur;
          el.currentTime = l.trimStart + layerPos;
          el.playbackRate = videoConfig.playbackSpeed;
          el.play().catch(() => {});
        }
      });

      audioMixer.playMultiSync(v, audioItems, startV, videoConfig.playbackSpeed);
      setIsPlaying(true);
    }
  };

  // Seek handler
  const handleSeek = (relSec: number) => {
    const clamped = Math.max(0, Math.min(activeDuration, relSec));
    setCurrentTime(clamped);

    const v = videoRef.current;
    let absV = videoConfig.trimStart + clamped;
    if (isStitchMode && cutscenes.length > 0) {
      const info = getStitchSceneAtTime(clamped);
      if (info) absV = info.scene.start + info.timeInScene;
    }

    // Sync all video layers
    const layers = videoConfig.videoLayers || DEFAULT_VIDEO_LAYERS;
    layers.forEach((l) => {
      const el = multiVideoRefs.current[l.id];
      if (el instanceof HTMLVideoElement && el.readyState >= 2) {
        const layerDur = Math.max(0.1, l.trimEnd - l.trimStart);
        const layerPos = clamped % layerDur;
        el.currentTime = l.trimStart + layerPos;
      }
    });

    const tracks = videoConfig.audioTracks || DEFAULT_AUDIO_TRACKS;
    const audioItems = tracks
      .map((t, idx) => {
        const el = audioRefs.current[idx];
        if (!el || !t.url) return null;
        const dur = Math.max(0.1, t.endTime - t.startTime);
        const tgt = t.startTime + (clamped % dur);
        return { el, targetTime: tgt };
      })
      .filter(Boolean) as { el: HTMLAudioElement; targetTime: number }[];

    audioMixer.seekMultiSync(v, absV, audioItems);
    drawCurrentFrame();
  };

  // Step frame (1 frame at 30fps = 0.0333s)
  const stepFrame = (deltaFrames: number) => {
    const frameStep = deltaFrames * (1 / 30);
    handleSeek(currentTime + frameStep);
  };

  // Direct Numeric Input Handlers
  const handleTrimStartNumericChange = (value: number) => {
    const maxVal = Math.max(0, videoConfig.trimEnd - 0.05);
    const clamped = Math.max(0, Math.min(maxVal, value));
    setVideoConfig((prev) => ({
      ...prev,
      trimStart: Math.round(clamped * 100) / 100,
    }));
    setCurrentTime(0);
  };

  const handleTrimEndNumericChange = (value: number) => {
    const minVal = videoConfig.trimStart + 0.05;
    const maxVal = videoConfig.videoNaturalDuration || 9999;
    const clamped = Math.max(minVal, Math.min(maxVal, value));
    setVideoConfig((prev) => ({
      ...prev,
      trimEnd: Math.round(clamped * 100) / 100,
    }));
    setCurrentTime(0);
  };

  // 1. "자르기" (현재 재생 위치 기준으로 뒤를 잘라냄)
  const handleSplitAtCurrentPlayhead = () => {
    const splitPoint = Math.round(currentAbsTime * 100) / 100;
    if (splitPoint <= videoConfig.trimStart + 0.1 || splitPoint >= videoConfig.trimEnd - 0.1) {
      showToast('자르기를 적용할 위치를 시작점과 종료점 사이로 이동해주세요');
      return;
    }
    setVideoConfig((prev) => ({
      ...prev,
      trimEnd: splitPoint,
    }));
    setCurrentTime(0);
    showToast(`${splitPoint.toFixed(2)}초 지점으로 영상이 잘렸습니다!`);
  };

  // 2. "앞부분 지우기" (현재 위치 이전 부분을 버리고 현재를 시작점으로)
  const handleCutTrimStart = () => {
    const cur = Math.round(currentAbsTime * 100) / 100;
    if (cur < videoConfig.trimEnd - 0.1) {
      handleTrimStartNumericChange(cur);
      showToast(`앞부분을 지우고 ${cur.toFixed(2)}초를 새로운 시작점으로 지정했습니다`);
    }
  };

  // 3. "뒷부분 지우기" (현재 위치 이후 부분을 버리고 현재를 종료점으로)
  const handleCutTrimEnd = () => {
    const cur = Math.round(currentAbsTime * 100) / 100;
    if (cur > videoConfig.trimStart + 0.1) {
      handleTrimEndNumericChange(cur);
      showToast(`뒷부분을 지우고 ${cur.toFixed(2)}초를 새로운 종료점으로 지정했습니다`);
    }
  };

  // 4. "작업 완료" (현재 자른 구간 확정 및 시작 지점으로 이동)
  const handleConfirmTrimSelection = () => {
    handleSeek(0);
    showToast(`자른 구간 (${videoConfig.trimStart.toFixed(2)}초 ~ ${videoConfig.trimEnd.toFixed(2)}초, 길이: ${trimDuration.toFixed(2)}초) 작업이 완료되었습니다!`);
  };

  // Layer Timeline Bar Dual-Handle Pointer Drag ("3개 동영상 레이어 개별 구간 편집")
  const handleLayerTimelinePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    target: 'start' | 'end' | 'playhead',
    layerIndex: number
  ) => {
    const layer = (videoConfig.videoLayers || DEFAULT_VIDEO_LAYERS)[layerIndex];
    if (!layerTimelineBarRef.current || !layer || (layer.naturalDuration || 0) <= 0) return;
    e.preventDefault();
    e.stopPropagation();

    setActiveLayerDragHandle(target);
    const totalDur = layer.naturalDuration || 15;

    const onPointerMove = (ev: PointerEvent) => {
      if (!layerTimelineBarRef.current) return;
      const rect = layerTimelineBarRef.current.getBoundingClientRect();
      const rawPct = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const targetSec = Math.round(rawPct * totalDur * 100) / 100;

      if (target === 'start') {
        const clamped = Math.max(0, Math.min(layer.trimEnd - 0.1, targetSec));
        updateVideoLayer(layerIndex, { trimStart: clamped });
      } else if (target === 'end') {
        const clamped = Math.max(layer.trimStart + 0.1, Math.min(totalDur, targetSec));
        updateVideoLayer(layerIndex, { trimEnd: clamped });
      } else if (target === 'playhead') {
        const rel = targetSec - layer.trimStart;
        handleSeek(rel);
      }
    };

    const onPointerUp = () => {
      setActiveLayerDragHandle(null);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  // Audio Timeline Bar Dual-Handle Pointer Drag
  const handleAudioTimelinePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    target: 'start' | 'end' | 'playhead',
    trackIndex: number
  ) => {
    const track = (videoConfig.audioTracks || DEFAULT_AUDIO_TRACKS)[trackIndex];
    if (!audioTimelineBarRef.current || !track || track.naturalDuration <= 0) return;
    e.preventDefault();
    e.stopPropagation();

    setActiveAudioDragHandle(target);
    const totalDur = track.naturalDuration || 15;

    const onPointerMove = (ev: PointerEvent) => {
      if (!audioTimelineBarRef.current) return;
      const rect = audioTimelineBarRef.current.getBoundingClientRect();
      const rawPct = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const targetSec = Math.round(rawPct * totalDur * 100) / 100;

      if (target === 'start') {
        const clamped = Math.max(0, Math.min(track.endTime - 0.1, targetSec));
        updateAudioTrack(trackIndex, { startTime: clamped });
      } else if (target === 'end') {
        const clamped = Math.max(track.startTime + 0.1, Math.min(totalDur, targetSec));
        updateAudioTrack(trackIndex, { endTime: clamped });
      } else if (target === 'playhead') {
        const rel = targetSec - track.startTime;
        handleSeek(rel);
      }
    };

    const onPointerUp = () => {
      setActiveAudioDragHandle(null);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  // Audio Timeline bar background direct click
  const handleAudioTimelineBarClick = (e: React.MouseEvent<HTMLDivElement>, trackIndex: number) => {
    const track = (videoConfig.audioTracks || DEFAULT_AUDIO_TRACKS)[trackIndex];
    if (!audioTimelineBarRef.current || !track || track.naturalDuration <= 0) return;
    const rect = audioTimelineBarRef.current.getBoundingClientRect();
    const rawPct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = rawPct * track.naturalDuration;
    const relSec = targetSec - track.startTime;
    handleSeek(relSec);
  };

  // Timeline Bar Dual-Handle Pointer Drag ("양옆을 잡고 늘리거나 줄일 수 있는 네모난 핸들" & "재생 위치 세로선")
  const handleTimelinePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    target: 'start' | 'end' | 'playhead'
  ) => {
    if (!timelineBarRef.current || videoConfig.videoNaturalDuration <= 0) return;
    e.preventDefault();
    e.stopPropagation();

    setActiveDragHandle(target);
    const totalDur = videoConfig.videoNaturalDuration || 15;

    const onPointerMove = (ev: PointerEvent) => {
      if (!timelineBarRef.current) return;
      const rect = timelineBarRef.current.getBoundingClientRect();
      const rawPct = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const targetSec = Math.round(rawPct * totalDur * 100) / 100;

      if (target === 'start') {
        const clamped = Math.max(0, Math.min(videoConfig.trimEnd - 0.1, targetSec));
        setVideoConfig((prev) => ({ ...prev, trimStart: clamped }));
        setCurrentTime(0);
      } else if (target === 'end') {
        const clamped = Math.max(videoConfig.trimStart + 0.1, Math.min(totalDur, targetSec));
        setVideoConfig((prev) => ({ ...prev, trimEnd: clamped }));
        setCurrentTime(0);
      } else if (target === 'playhead') {
        const rel = targetSec - videoConfig.trimStart;
        handleSeek(rel);
      }
    };

    const onPointerUp = () => {
      setActiveDragHandle(null);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  // Timeline bar background direct click
  const handleTimelineBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineBarRef.current || videoConfig.videoNaturalDuration <= 0) return;
    const rect = timelineBarRef.current.getBoundingClientRect();
    const rawPct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = rawPct * (videoConfig.videoNaturalDuration || 15);
    const relSec = targetSec - videoConfig.trimStart;
    handleSeek(relSec);
  };

  // 완성한 작품 보관함에 보관하기 (최대 5개)
  const handleSaveToCreations = () => {
    if (!videoConfig.videoUrl) {
      showToast('보관할 동영상이 없습니다. 먼저 영상을 불러와주세요');
      return;
    }

    const canvas = canvasRef.current;
    let thumbUrl: string | undefined = undefined;
    if (canvas) {
      try {
        thumbUrl = canvas.toDataURL('image/jpeg', 0.6);
      } catch {
        thumbUrl = getClosestThumbnail(videoConfig.trimStart) || undefined;
      }
    }

    const duration = Math.max(0.1, videoConfig.trimEnd - videoConfig.trimStart);
    const newCreation: SavedCreation = {
      id: `creation_${Date.now()}`,
      title: `작품 #${savedCreations.length + 1} (${duration.toFixed(1)}초)`,
      videoFileName: videoConfig.videoFileName || '편집 영상',
      videoUrl: videoConfig.videoUrl,
      trimStart: videoConfig.trimStart,
      trimEnd: videoConfig.trimEnd,
      duration,
      thumbnailUrl: thumbUrl,
      createdAt: Date.now(),
      configSnapshot: { ...videoConfig },
    };

    setSavedCreations((prev) => {
      // Keep max 5 items: replace oldest if 5 already exist
      const updated = [newCreation, ...prev.filter((c) => c.id !== newCreation.id)].slice(0, 5);
      try {
        localStorage.setItem('user_saved_creations', JSON.stringify(updated));
      } catch (err) {
        console.error(err);
      }
      return updated;
    });

    showToast(`완성 작품이 보관함에 저장되었습니다! (${Math.min(5, savedCreations.length + 1)}/5개)`);
  };

  // 보관함에서 작품 다시 편집창으로 불러오기
  const handleLoadSavedCreation = (item: SavedCreation) => {
    setVideoConfig({
      ...item.configSnapshot,
      trimStart: item.trimStart,
      trimEnd: item.trimEnd,
    });
    if (videoRef.current && item.videoUrl) {
      videoRef.current.src = item.videoUrl;
    }
    handleSeek(0);
    showToast(`[${item.title}] 작품을 편집창으로 불러왔습니다!`);
  };

  // 보관함 작품 삭제
  const handleDeleteSavedCreation = (id: string) => {
    setSavedCreations((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      try {
        localStorage.setItem('user_saved_creations', JSON.stringify(updated));
      } catch (err) {
        console.error(err);
      }
      return updated;
    });
    showToast('작품이 보관함에서 삭제되었습니다');
  };

  // 보관함 작품 이름 수정
  const handleRenameSavedCreation = (id: string, newTitle: string) => {
    setSavedCreations((prev) => {
      const updated = prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c));
      try {
        localStorage.setItem('user_saved_creations', JSON.stringify(updated));
      } catch (err) {
        console.error(err);
      }
      return updated;
    });
  };

  // 보관함 작품 바로 내보내기 및 다운로드
  const handleDownloadSavedCreation = async (item: SavedCreation) => {
    handleLoadSavedCreation(item);
    showToast(`[${item.title}] 저장을 시작합니다...`);
    setTimeout(() => {
      handleExport();
    }, 300);
  };

  // Add Frame Marker ("프레임 마커 만들어줘")
  const handleAddFrameMarker = () => {
    const newMarker: TimelineMarker = {
      id: `mark_${Date.now()}`,
      time: Math.round(currentAbsTime * 100) / 100,
      type: 'video',
      label: `마커 #${videoConfig.markers.length + 1} (${currentFrameNumber}F)`,
      color: videoConfig.markers.length % 2 === 0 ? 'amber' : 'emerald',
    };

    setVideoConfig((prev) => ({
      ...prev,
      markers: [...prev.markers, newMarker],
    }));

    showToast(`${currentFrameNumber}번 프레임(${currentAbsTime.toFixed(2)}초)에 마커를 등록했습니다`);
  };

  // Export video
  const handleExport = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    audioMixer.pauseSync(videoRef.current, audioRef.current);
    setIsPlaying(false);
    setIsExporting(true);
    setExportProgress(0);

    try {
      const result = await exportTrimmedVideoRecording(
        canvas,
        videoRef.current,
        audioRef.current,
        videoConfig,
        config,
        (percent) => {
          setExportProgress(percent);
        },
        multiVideoRefs.current
      );

      const label = isStitchMode
        ? `이어붙인컷신_${cutscenes.length}개_${totalStitchDuration.toFixed(1)}초`
        : videoConfig.showCalligraphy
        ? (config.soloText || '동영상').slice(0, 10)
        : '자른영상';

      const link = document.createElement('a');
      link.href = result.url;
      link.download = `편집완료_${label}.${result.ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('동영상 내보내기가 완료되어 다운로드되었습니다!');
    } catch (err) {
      console.error('Video export error', err);
      showToast('동영상 내보내기 중 문제가 발생했습니다');
    } finally {
      setIsExporting(false);
    }
  };


  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 100);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  };

  // Representative thumbnails for start and end
  const startThumb = getClosestThumbnail(videoConfig.trimStart);
  const endThumb = getClosestThumbnail(videoConfig.trimEnd);
  const curThumb = getClosestThumbnail(currentAbsTime);

  return (
    <div className="video-studio flex flex-col gap-6 text-stone-200 pb-20 select-none">
      {/* Hidden file inputs */}
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleVideoFile(file);
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleAudioFile(file);
        }}
      />
      <input
        ref={layerVideoInputRef}
        type="file"
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleLayerMediaFile(file, targetUploadLayerIndex);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={trackFileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleAudioFile(file, targetUploadTrackIndex);
            e.target.value = '';
          }
        }}
      />

      {/* Toast Feedback */}
      {toastMessage && (
        <div role="status" className="editor-toast fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 text-amber-300 border border-amber-500/50 px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-md text-sm font-bold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP HEADER: Quick Actions & Modes */}
      <div className="bg-stone-900/95 border border-stone-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <button
            onClick={() => videoInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-100 rounded-xl text-sm font-bold transition-all border border-stone-700 shadow-sm min-h-[44px]"
          >
            <Video className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{videoConfig.videoFileName ? '동영상 교체' : '동영상 불러오기'}</span>
          </button>
          {videoConfig.videoFileName && (
            <div className="flex items-center gap-2 text-xs text-stone-300 bg-stone-950 px-3.5 py-2 rounded-xl border border-stone-800">
              <Film className="w-4 h-4 text-amber-400" />
              <span className="font-semibold truncate max-w-[200px]">{videoConfig.videoFileName}</span>
              <span className="text-amber-400 font-mono font-bold">
                ({videoConfig.videoNaturalDuration.toFixed(1)}초)
              </span>
            </div>
          )}
        </div>

        {/* Center: Calligraphy ON/OFF & Stitch Toggle */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {cutscenes.length > 0 && (
            <button
              onClick={() => {
                setVideoConfig((prev) => ({ ...prev, stitchMode: !prev.stitchMode }));
                showToast(
                  !videoConfig.stitchMode
                    ? `컷신 이어붙이기 재생이 켜졌습니다 (총 ${cutscenes.length}개 컷신)`
                    : '단일 구간 편집으로 돌아왔습니다'
                );
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md active:scale-95 min-h-[44px] ${
                isStitchMode
                  ? 'bg-amber-500 text-stone-950 shadow-amber-500/20'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700 border border-stone-700'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>{isStitchMode ? '컷신 이어붙임 재생 중' : '컷신 이어붙여 재생하기'}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-black/30 font-mono">
                {cutscenes.length}개 ({totalStitchDuration.toFixed(1)}초)
              </span>
            </button>
          )}

          <button
            onClick={() =>
              setVideoConfig((prev) => ({ ...prev, showCalligraphy: !prev.showCalligraphy }))
            }
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md active:scale-95 min-h-[44px] ${
              videoConfig.showCalligraphy
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 hover:bg-amber-500/30'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/50 hover:bg-rose-500/30'
            }`}
          >
            {videoConfig.showCalligraphy ? (
              <>
                <Eye className="w-4 h-4 text-amber-400" />
                <span>글씨 표시 중</span>
              </>
            ) : (
              <>
                <EyeOff className="w-4 h-4 text-rose-400" />
                <span>글씨 없음 (순수 영상)</span>
              </>
            )}
          </button>
        </div>

        {/* Right: Export Button */}
        <div>
          <button
            onClick={handleExport}
            disabled={isExporting}
            className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-stone-950 rounded-xl text-xs sm:text-sm font-extrabold shadow-lg transition-all disabled:opacity-50 min-h-[44px]"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>
              {isExporting
                ? `영상 저장 중 (${exportProgress}%)`
                : isStitchMode
                ? `이어붙인 완성본 저장 (${totalStitchDuration.toFixed(1)}초)`
                : '영상 저장하기'}
            </span>
          </button>
        </div>
      </div>

      {/* SECTION 1 (TOP): 큼직한 비디오 모니터 화면 */}
      <div className="video-monitor flex flex-col items-center gap-3 w-full max-w-4xl mx-auto">
        {/* Aspect Ratio Toolbar */}
        <div className="flex items-center justify-between w-full bg-stone-900 border border-stone-800 rounded-xl px-4 py-2 text-xs">
          <span className="text-stone-400 font-semibold">화면 비율 선택:</span>
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'original', label: '원본 비율' },
                { id: '9:16', label: '9:16 쇼츠/릴스' },
                { id: '16:9', label: '16:9 유튜브' },
                { id: '1:1', label: '1:1 정사각' },
              ] as { id: VideoAspectRatio; label: string }[]
            ).map((ar) => (
              <button
                key={ar.id}
                onClick={() => setVideoConfig((prev) => ({ ...prev, aspectRatio: ar.id }))}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  videoConfig.aspectRatio === ar.id
                    ? 'bg-amber-500 text-stone-950 font-bold shadow'
                    : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                {ar.label}
              </button>
            ))}
          </div>
        </div>

        {/* Video Canvas Container */}
        <div
          ref={containerRef}
          onPointerDown={handleCanvasLayerPointerDown}
          onPointerMove={handleCanvasLayerPointerMove}
          onPointerUp={handleCanvasLayerPointerUp}
          className={`relative w-full ${ratioClass} max-h-[460px] bg-stone-950 border border-stone-800 rounded-3xl overflow-hidden flex items-center justify-center shadow-2xl select-none ${
            isTransformActive ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          <canvas ref={canvasRef} width={cWidth} height={cHeight} className="w-full h-full object-contain pointer-events-none" />

          {/* Interactive Free Transform Bounding Box for Active Layer (버튼 활성화 시에만 표시) */}
          {isTransformActive && (() => {
            const layerEl = multiVideoRefs.current[activeVideoLayer.id] || (activeVideoTrackIndex === 0 ? videoRef.current : null);
            const vW = (layerEl instanceof HTMLVideoElement ? layerEl.videoWidth : (layerEl instanceof HTMLImageElement ? layerEl.naturalWidth : 0)) || cWidth;
            const vH = (layerEl instanceof HTMLVideoElement ? layerEl.videoHeight : (layerEl instanceof HTMLImageElement ? layerEl.naturalHeight : 0)) || cHeight;
            const vRatio = vW / (vH || 1);

            const sx = activeVideoLayer.scaleX !== undefined ? activeVideoLayer.scaleX : (activeVideoLayer.scale || 1.0);
            const sy = activeVideoLayer.scaleY !== undefined ? activeVideoLayer.scaleY : (activeVideoLayer.scale || 1.0);

            const leftPct = 50 + (activeVideoLayer.x / cWidth) * 100;
            const topPct = 50 + (activeVideoLayer.y / cHeight) * 100;
            const widthPct = Math.max(8, sx * 100);
            const heightPct = Math.max(8, ((cWidth * sy) / (vRatio * cHeight)) * 100);

            return (
              <div
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                  transform: `translate(-50%, -50%) rotate(${activeVideoLayer.rotation || 0}deg)`,
                  transformOrigin: 'center center',
                }}
                className="absolute z-25 pointer-events-none select-none"
              >
                {/* Dashed Bounding Box Outline */}
                <div className="absolute inset-0 border-2 border-amber-400 border-dashed rounded-xs shadow-[0_0_15px_rgba(245,158,11,0.4)]" />

                {/* Inner Free Move Drag Area */}
                <div
                  onPointerDown={(e) => handleTransformPointerDown(e, 'move')}
                  onPointerMove={handleTransformPointerMove}
                  onPointerUp={handleTransformPointerUp}
                  className="absolute inset-0 cursor-move pointer-events-auto touch-none bg-amber-400/5 hover:bg-amber-400/15 transition-colors"
                  title="드래그하여 레이어 자유 이동"
                />

                {/* Top Rotation Stalk & Circular Handle */}
                <div className="absolute left-1/2 -top-8 -translate-x-1/2 flex flex-col items-center pointer-events-auto touch-none">
                  <div
                    onPointerDown={(e) => handleTransformPointerDown(e, 'rotate')}
                    onPointerMove={handleTransformPointerMove}
                    onPointerUp={handleTransformPointerUp}
                    className="w-5 h-5 rounded-full bg-amber-400 border-2 border-stone-950 shadow-xl flex items-center justify-center cursor-grab active:cursor-grabbing hover:scale-125 transition-transform"
                    title="드래그하여 360° 자유 회전"
                  >
                    <RotateCw className="w-2.5 h-2.5 text-stone-950" />
                  </div>
                  <div className="w-0.5 h-3 bg-amber-400" />
                </div>

                {/* 4 Corner Resize Handles */}
                {/* NW (좌상단) */}
                <div
                  onPointerDown={(e) => handleTransformPointerDown(e, 'nw')}
                  onPointerMove={handleTransformPointerMove}
                  onPointerUp={handleTransformPointerUp}
                  className="absolute -top-2 -left-2 w-4 h-4 bg-amber-400 border-2 border-stone-950 rounded-xs shadow-md cursor-nwse-resize hover:scale-125 active:scale-110 pointer-events-auto touch-none transition-transform"
                  title="드래그하여 크기 조절"
                />
                {/* NE (우상단) */}
                <div
                  onPointerDown={(e) => handleTransformPointerDown(e, 'ne')}
                  onPointerMove={handleTransformPointerMove}
                  onPointerUp={handleTransformPointerUp}
                  className="absolute -top-2 -right-2 w-4 h-4 bg-amber-400 border-2 border-stone-950 rounded-xs shadow-md cursor-nesw-resize hover:scale-125 active:scale-110 pointer-events-auto touch-none transition-transform"
                  title="드래그하여 크기 조절"
                />
                {/* SE (우하단) */}
                <div
                  onPointerDown={(e) => handleTransformPointerDown(e, 'se')}
                  onPointerMove={handleTransformPointerMove}
                  onPointerUp={handleTransformPointerUp}
                  className="absolute -bottom-2 -right-2 w-4 h-4 bg-amber-400 border-2 border-stone-950 rounded-xs shadow-md cursor-nwse-resize hover:scale-125 active:scale-110 pointer-events-auto touch-none transition-transform"
                  title="드래그하여 크기 조절"
                />
                {/* SW (좌하단) */}
                <div
                  onPointerDown={(e) => handleTransformPointerDown(e, 'sw')}
                  onPointerMove={handleTransformPointerMove}
                  onPointerUp={handleTransformPointerUp}
                  className="absolute -bottom-2 -left-2 w-4 h-4 bg-amber-400 border-2 border-stone-950 rounded-xs shadow-md cursor-nesw-resize hover:scale-125 active:scale-110 pointer-events-auto touch-none transition-transform"
                  title="드래그하여 크기 조절"
                />
              </div>
            );
          })()}

          {/* Floating On-Canvas Drag HUD for Video Layers ("영상 움직임 및 크기조절") */}
          {isTransformActive && (
            <div className="absolute top-3 left-3 bg-stone-950/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-amber-500/50 text-[11px] text-stone-200 flex items-center gap-2 shadow-xl z-20 pointer-events-auto">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span className="font-bold text-amber-300">
                {activeVideoTrackIndex + 1}번 레이어:
              </span>
              <span className="font-mono text-stone-300">
                X: {activeVideoLayer.x}px | Y: {activeVideoLayer.y}px |{' '}
                {activeVideoLayer.lockAspectRatio !== false
                  ? `크기: ${Math.round((activeVideoLayer.scale || 1) * 100)}%`
                  : `가로: ${Math.round((activeVideoLayer.scaleX || activeVideoLayer.scale || 1) * 100)}% / 세로: ${Math.round((activeVideoLayer.scaleY || activeVideoLayer.scale || 1) * 100)}%`}
                {' '}| 각도: {activeVideoLayer.rotation || 0}°
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const nextLock = activeVideoLayer.lockAspectRatio === false ? true : false;
                  updateVideoLayer(activeVideoTrackIndex, { lockAspectRatio: nextLock });
                  showToast(nextLock ? '원본 비율 유지 모드로 전환' : '가로/세로 자유 변형 모드로 전환');
                }}
                className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 border transition-all ${
                  activeVideoLayer.lockAspectRatio !== false
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                    : 'bg-sky-500/20 text-sky-300 border-sky-500/40 hover:bg-sky-500/30'
                }`}
                title="비율 고정 / 자유 변형 토글"
              >
                {activeVideoLayer.lockAspectRatio !== false ? (
                  <>
                    <Lock className="w-2.5 h-2.5 text-amber-400" />
                    <span>비율 고정</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-2.5 h-2.5 text-sky-400" />
                    <span>자유 변형</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Floating Quick Transform Buttons on Canvas ("크기 및 위치 빠른 조절") */}
          {isTransformActive && (
            <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-stone-950/90 backdrop-blur-md p-1.5 rounded-xl border border-stone-800 shadow-xl z-20">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const cur = activeVideoLayer.scale || 1.0;
                  updateVideoLayer(activeVideoTrackIndex, { scale: Math.min(2.0, Math.round((cur + 0.1) * 100) / 100) });
                  showToast(`${activeVideoTrackIndex + 1}번 레이어 10% 확대`);
                }}
                className="px-2 py-1 bg-stone-800 hover:bg-stone-700 active:scale-95 text-amber-300 rounded-lg text-xs font-bold transition-all shadow"
                title="10% 확대"
              >
                + 확대
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const cur = activeVideoLayer.scale || 1.0;
                  updateVideoLayer(activeVideoTrackIndex, { scale: Math.max(0.15, Math.round((cur - 0.1) * 100) / 100) });
                  showToast(`${activeVideoTrackIndex + 1}번 레이어 10% 축소`);
                }}
                className="px-2 py-1 bg-stone-800 hover:bg-stone-700 active:scale-95 text-amber-300 rounded-lg text-xs font-bold transition-all shadow"
                title="10% 축소"
              >
                - 축소
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  updateVideoLayer(activeVideoTrackIndex, { x: 0, y: 0 });
                  showToast(`${activeVideoTrackIndex + 1}번 레이어를 정중앙으로 이동했습니다`);
                }}
                className="px-2 py-1 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 hover:text-white rounded-lg text-xs font-bold transition-all shadow"
                title="정중앙 정렬"
              >
                🎯 중앙
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const newRot = ((activeVideoLayer.rotation || 0) + 90) % 360;
                  updateVideoLayer(activeVideoTrackIndex, { rotation: newRot > 180 ? newRot - 360 : newRot });
                  showToast(`${activeVideoTrackIndex + 1}번 레이어 90° 회전`);
                }}
                className="px-2 py-1 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 hover:text-white rounded-lg text-xs font-bold transition-all shadow"
                title="90도 회전"
              >
                ↺ 90°
              </button>
            </div>
          )}

          {/* Empty Prompt */}
          {!videoConfig.videoUrl && (
            <div
              onClick={() => videoInputRef.current?.click()}
              className="absolute inset-0 bg-stone-950/85 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center cursor-pointer hover:bg-stone-900/80 transition-colors"
            >
              <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-3">
                <Video className="w-8 h-8 text-amber-400" />
              </div>
              <h3 className="text-lg font-bold text-stone-100 mb-1">동영상을 업로드하세요</h3>
              <p className="text-xs text-stone-400 max-w-sm mb-4">
                구간별 썸네일 미리보기와 함께 컷신을 자르고 이어붙일 수 있습니다.
              </p>
              <span className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl shadow">
                동영상 파일 선택 (MP4, MOV, WebM)
              </span>
            </div>
          )}

          {/* Stitch Mode Scene Badge */}
          {isStitchMode && currentStitchInfo && (
            <div className="absolute top-4 left-4 bg-stone-950/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-amber-500/60 text-xs text-amber-300 flex items-center gap-2 shadow-xl z-20">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
              <span className="font-extrabold">{currentStitchInfo.scene.name} 재생 중</span>
              <span className="text-stone-400 font-mono text-[11px]">
                ({currentStitchInfo.index + 1}/{cutscenes.length}번째 컷신)
              </span>
            </div>
          )}

          {/* Export Spinner */}
          {isExporting && (
            <div className="absolute inset-0 bg-stone-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-30">
              <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-3" />
              <h4 className="text-base font-bold text-amber-300 mb-1">
                영상 인코딩 및 믹싱 진행 중 ({exportProgress}%)
              </h4>
              <p className="text-xs text-stone-400 mb-4">
                {isStitchMode ? '컷신들을 순서대로 이어붙이고 있습니다...' : '자른 구간을 인코딩하고 있습니다...'}
              </p>
              <div className="w-64 h-2.5 bg-stone-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-200"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Transport Mini Control Bar with Expandable Transform Controls ("위치 및 크기 조절 버튼 선택한 요소에 배치, 조절바랑 조절 기능은 활성화 전엔 나타나지 않음") */}
        <div className="flex flex-col w-full bg-stone-900 border border-stone-800 rounded-2xl shadow-xl overflow-hidden transition-all">
          {/* Main Transport Row */}
          <div className="flex items-center justify-between w-full px-4 py-2.5 flex-wrap gap-2">
            {/* Left: Playback buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={togglePlay}
                className="w-11 h-11 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-stone-950 font-bold flex items-center justify-center shadow min-h-[44px]"
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
              <button
                onClick={() => handleSeek(0)}
                className="w-10 h-10 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center justify-center transition-colors"
                title="처음으로 되감기"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Middle: Current Timecode & Frame Indicator */}
            <div className="flex items-center gap-3 font-mono">
              <span className="text-base font-bold text-amber-400">{formatSeconds(currentTime)}</span>
              <span className="text-stone-500">/</span>
              <span className="text-xs text-stone-400">{formatSeconds(activeDuration)}</span>
              <span className="bg-stone-950 px-2.5 py-1 rounded-lg border border-stone-800 text-stone-300 text-xs font-bold">
                {currentFrameNumber}프레임
              </span>
            </div>

            {/* Right: Step Frames + [📐 위치 및 크기 조절] Activation Button */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => stepFrame(-1)}
                  className="px-2.5 py-2 bg-stone-800 hover:bg-stone-700 active:scale-95 text-amber-300 rounded-lg text-xs font-mono border border-stone-700 font-bold"
                  title="1프레임 뒤로"
                >
                  -1F
                </button>
                <button
                  onClick={() => stepFrame(1)}
                  className="px-2.5 py-2 bg-stone-800 hover:bg-stone-700 active:scale-95 text-amber-300 rounded-lg text-xs font-mono border border-stone-700 font-bold"
                  title="1프레임 앞으로"
                >
                  +1F
                </button>
              </div>

              {/* 위치 및 크기 조절 활성화 버튼 ("선택한 요소에 배치") */}
              <button
                type="button"
                onClick={() => {
                  const nextState = !isTransformActive;
                  setIsTransformActive(nextState);
                  showToast(
                    nextState
                      ? '위치 및 크기 조절 기능이 켜졌습니다 (화면 바운딩 박스 & 하단 조절바 활성화)'
                      : '조절 기능이 닫혔습니다 (클린 화면)'
                  );
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all shadow-md active:scale-95 border min-h-[40px] ${
                  isTransformActive
                    ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-amber-500/20 ring-2 ring-amber-400/70'
                    : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border-stone-700 hover:border-amber-500/60'
                }`}
                title="위치 및 크기 조절 기능 켜기/끄기"
              >
                <Move className="w-4 h-4 shrink-0" />
                <span>위치 및 크기 조절</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                    isTransformActive ? 'bg-black/30 text-stone-950' : 'bg-stone-950 text-stone-400 border border-stone-800'
                  }`}
                >
                  {isTransformActive ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          {/* 조절바랑 조절 기능: 버튼을 활성화하기 전에는 나타나지 않음 (isTransformActive === true) */}
          {isTransformActive && (
            <div className="border-t border-stone-800 bg-stone-950/95 p-4 flex flex-col gap-4 animate-in fade-in slide-in-from-top-2 duration-200">
              {/* Row 1: Layer Selector & Aspect Lock Toggle & Reset */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/80 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-extrabold text-stone-200 flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-amber-400" />
                    <span>조절 대상:</span>
                  </span>
                  {/* Layer Quick Switcher: 1번, 2번, 3번 */}
                  <div className="flex items-center gap-1.5 bg-stone-900 p-1 rounded-xl border border-stone-800">
                    {currentVideoLayers.map((l, lIdx) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setVideoConfig((prev) => ({ ...prev, activeVideoTrackIndex: lIdx }));
                          showToast(`${lIdx + 1}번 레이어를 조절 대상으로 선택했습니다`);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                          activeVideoTrackIndex === lIdx
                            ? 'bg-amber-500 text-stone-950 shadow'
                            : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
                        }`}
                      >
                        {lIdx + 1}번 {l.mediaType === 'image' ? '🖼️' : '🎬'}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-stone-400 font-mono hidden sm:inline">
                    (X: {activeVideoLayer.x}px, Y: {activeVideoLayer.y}px)
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Lock Aspect Ratio Toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      const nextLock = activeVideoLayer.lockAspectRatio === false ? true : false;
                      updateVideoLayer(activeVideoTrackIndex, { lockAspectRatio: nextLock });
                      showToast(nextLock ? '원본 비율 유지 모드로 전환' : '가로/세로 자유 변형 모드로 전환');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border ${
                      activeVideoLayer.lockAspectRatio !== false
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                        : 'bg-sky-500/20 text-sky-300 border-sky-500/40 hover:bg-sky-500/30'
                    }`}
                  >
                    {activeVideoLayer.lockAspectRatio !== false ? (
                      <>
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        <span>비율 고정</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3.5 h-3.5 text-sky-400" />
                        <span>자유 변형</span>
                      </>
                    )}
                  </button>

                  {/* Reset Button */}
                  <button
                    type="button"
                    onClick={() => {
                      updateVideoLayer(activeVideoTrackIndex, {
                        x: 0,
                        y: 0,
                        scale: 1.0,
                        scaleX: 1.0,
                        scaleY: 1.0,
                        rotation: 0,
                        lockAspectRatio: true,
                      });
                      showToast(`${activeVideoTrackIndex + 1}번 레이어를 정중앙 및 원본 크기로 초기화했습니다`);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-300 rounded-xl text-xs font-bold transition-all border border-stone-800"
                    title="정중앙 및 원본 크기 초기화"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                    <span>정중앙 초기화</span>
                  </button>
                </div>
              </div>

              {/* Row 2: Sliders & Controls Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* 1. 크기 조절바 (Size Sliders & Steppers) */}
                <div className="bg-stone-900/80 p-3.5 rounded-2xl border border-stone-800 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-stone-200 flex items-center gap-1.5">
                      <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>크기 조절바</span>
                    </span>
                    <span className="text-amber-400 font-mono font-bold">
                      {activeVideoLayer.lockAspectRatio !== false
                        ? `${Math.round((activeVideoLayer.scale || 1.0) * 100)}%`
                        : `W: ${Math.round((activeVideoLayer.scaleX || activeVideoLayer.scale || 1.0) * 100)}% / H: ${Math.round((activeVideoLayer.scaleY || activeVideoLayer.scale || 1.0) * 100)}%`}
                    </span>
                  </div>

                  {activeVideoLayer.lockAspectRatio !== false ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          const cur = activeVideoLayer.scale || 1.0;
                          const nextVal = Math.max(0.15, Math.round((cur - 0.05) * 100) / 100);
                          updateVideoLayer(activeVideoTrackIndex, { scale: nextVal, scaleX: nextVal, scaleY: nextVal });
                        }}
                        className="px-2.5 py-1.5 bg-stone-950 hover:bg-stone-800 rounded-lg text-amber-300 font-bold text-xs border border-stone-800 shrink-0"
                      >
                        -5%
                      </button>
                      <input
                        type="range"
                        min={15}
                        max={200}
                        value={Math.round((activeVideoLayer.scale || 1.0) * 100)}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10) / 100;
                          updateVideoLayer(activeVideoTrackIndex, { scale: val, scaleX: val, scaleY: val });
                        }}
                        className="flex-1 h-2 bg-stone-950 rounded-lg accent-amber-500 cursor-pointer"
                      />
                      <button
                        onClick={() => {
                          const cur = activeVideoLayer.scale || 1.0;
                          const nextVal = Math.min(2.0, Math.round((cur + 0.05) * 100) / 100);
                          updateVideoLayer(activeVideoTrackIndex, { scale: nextVal, scaleX: nextVal, scaleY: nextVal });
                        }}
                        className="px-2.5 py-1.5 bg-stone-950 hover:bg-stone-800 rounded-lg text-amber-300 font-bold text-xs border border-stone-800 shrink-0"
                      >
                        +5%
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {/* Scale X */}
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-sky-300 w-12 shrink-0">가로 W:</span>
                        <input
                          type="range"
                          min={15}
                          max={200}
                          value={Math.round((activeVideoLayer.scaleX || activeVideoLayer.scale || 1.0) * 100)}
                          onChange={(e) => updateVideoLayer(activeVideoTrackIndex, { scaleX: parseInt(e.target.value, 10) / 100 })}
                          className="flex-1 h-2 bg-stone-950 rounded-lg accent-sky-400 cursor-pointer"
                        />
                        <span className="text-[11px] font-mono text-sky-400 w-10 text-right">
                          {Math.round((activeVideoLayer.scaleX || activeVideoLayer.scale || 1.0) * 100)}%
                        </span>
                      </div>
                      {/* Scale Y */}
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-sky-300 w-12 shrink-0">세로 H:</span>
                        <input
                          type="range"
                          min={15}
                          max={200}
                          value={Math.round((activeVideoLayer.scaleY || activeVideoLayer.scale || 1.0) * 100)}
                          onChange={(e) => updateVideoLayer(activeVideoTrackIndex, { scaleY: parseInt(e.target.value, 10) / 100 })}
                          className="flex-1 h-2 bg-stone-950 rounded-lg accent-sky-400 cursor-pointer"
                        />
                        <span className="text-[11px] font-mono text-sky-400 w-10 text-right">
                          {Math.round((activeVideoLayer.scaleY || activeVideoLayer.scale || 1.0) * 100)}%
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Size Presets */}
                  <div className="grid grid-cols-4 gap-1 pt-1 border-t border-stone-800/60">
                    {[
                      { label: '25%', val: 0.25 },
                      { label: '50%', val: 0.5 },
                      { label: '75%', val: 0.75 },
                      { label: '100%', val: 1.0 },
                    ].map((p, pIdx) => (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => {
                          updateVideoLayer(activeVideoTrackIndex, { scale: p.val, scaleX: p.val, scaleY: p.val });
                          showToast(`크기를 ${p.label}로 지정했습니다`);
                        }}
                        className={`py-1 rounded text-[11px] font-bold transition-all border ${
                          Math.abs((activeVideoLayer.scale || 1.0) - p.val) < 0.04
                            ? 'bg-amber-500 text-stone-950 border-amber-400'
                            : 'bg-stone-950 text-stone-300 border-stone-800 hover:bg-stone-800'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. 위치 조절바 (Position X & Y Sliders & Steppers) */}
                <div className="bg-stone-900/80 p-3.5 rounded-2xl border border-stone-800 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-stone-200 flex items-center gap-1.5">
                      <Move className="w-3.5 h-3.5 text-amber-400" />
                      <span>위치 조절바</span>
                    </span>
                    <span className="text-amber-400 font-mono font-bold">
                      X: {activeVideoLayer.x}px / Y: {activeVideoLayer.y}px
                    </span>
                  </div>

                  {/* X slider */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-stone-400 w-10 shrink-0">가로 X:</span>
                    <button
                      onClick={() => updateVideoLayer(activeVideoTrackIndex, { x: activeVideoLayer.x - 10 })}
                      className="px-2 py-1 bg-stone-950 hover:bg-stone-800 rounded text-stone-300 font-bold text-[11px] border border-stone-800"
                    >
                      -10
                    </button>
                    <input
                      type="range"
                      min={-350}
                      max={350}
                      value={activeVideoLayer.x}
                      onChange={(e) => updateVideoLayer(activeVideoTrackIndex, { x: parseInt(e.target.value, 10) })}
                      className="flex-1 h-2 bg-stone-950 rounded-lg accent-amber-500 cursor-pointer"
                    />
                    <button
                      onClick={() => updateVideoLayer(activeVideoTrackIndex, { x: activeVideoLayer.x + 10 })}
                      className="px-2 py-1 bg-stone-950 hover:bg-stone-800 rounded text-stone-300 font-bold text-[11px] border border-stone-800"
                    >
                      +10
                    </button>
                  </div>

                  {/* Y slider */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-stone-400 w-10 shrink-0">세로 Y:</span>
                    <button
                      onClick={() => updateVideoLayer(activeVideoTrackIndex, { y: activeVideoLayer.y - 10 })}
                      className="px-2 py-1 bg-stone-950 hover:bg-stone-800 rounded text-stone-300 font-bold text-[11px] border border-stone-800"
                    >
                      -10
                    </button>
                    <input
                      type="range"
                      min={-350}
                      max={350}
                      value={activeVideoLayer.y}
                      onChange={(e) => updateVideoLayer(activeVideoTrackIndex, { y: parseInt(e.target.value, 10) })}
                      className="flex-1 h-2 bg-stone-950 rounded-lg accent-amber-500 cursor-pointer"
                    />
                    <button
                      onClick={() => updateVideoLayer(activeVideoTrackIndex, { y: activeVideoLayer.y + 10 })}
                      className="px-2 py-1 bg-stone-950 hover:bg-stone-800 rounded text-stone-300 font-bold text-[11px] border border-stone-800"
                    >
                      +10
                    </button>
                  </div>

                  <span className="text-[10px] text-amber-400/80 font-medium text-center pt-1 border-t border-stone-800/60">
                    💡 상단 화면을 직접 잡고 끌어서 원하는 곳에 놓아도 바로 이동됩니다!
                  </span>
                </div>

                {/* 3. 9방향 원클릭 정렬 & D-Pad & 회전 */}
                <div className="bg-stone-900/80 p-3.5 rounded-2xl border border-stone-800 flex items-center justify-around gap-3 md:col-span-2 lg:col-span-1">
                  {/* 9-Point Alignment Grid */}
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] font-bold text-stone-400">9방향 정렬</span>
                    <div className="grid grid-cols-3 gap-1 bg-stone-950 p-1.5 rounded-xl border border-stone-800">
                      {[
                        { label: '↖', x: -140, y: -90, title: '좌상단' },
                        { label: '⬆', x: 0, y: -90, title: '상단' },
                        { label: '↗', x: 140, y: -90, title: '우상단' },
                        { label: '⬅', x: -140, y: 0, title: '좌측' },
                        { label: '🎯', x: 0, y: 0, title: '중앙' },
                        { label: '➡', x: 140, y: 0, title: '우측' },
                        { label: '↙', x: -140, y: 90, title: '좌하단' },
                        { label: '⬇', x: 0, y: 90, title: '하단' },
                        { label: '↘', x: 140, y: 90, title: '우하단' },
                      ].map((pos, pIdx) => (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() => {
                            updateVideoLayer(activeVideoTrackIndex, { x: pos.x, y: pos.y });
                            showToast(`${activeVideoTrackIndex + 1}번 레이어를 '${pos.title}'에 배치했습니다`);
                          }}
                          className="w-7 h-7 rounded-lg bg-stone-900 hover:bg-amber-500 hover:text-stone-950 active:scale-95 text-stone-300 font-bold text-xs flex items-center justify-center transition-all border border-stone-800"
                          title={pos.title}
                        >
                          {pos.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* D-Pad Nudge */}
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] font-bold text-stone-400">방향키 (±20px)</span>
                    <div className="flex flex-col items-center gap-1 bg-stone-950 p-1.5 rounded-xl border border-stone-800">
                      <button
                        type="button"
                        onClick={() => updateVideoLayer(activeVideoTrackIndex, { y: activeVideoLayer.y - 20 })}
                        className="w-7 h-6 bg-stone-900 hover:bg-stone-800 active:scale-95 text-amber-400 rounded-md flex items-center justify-center font-bold text-[10px] border border-stone-800"
                        title="위로"
                      >
                        ▲
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateVideoLayer(activeVideoTrackIndex, { x: activeVideoLayer.x - 20 })}
                          className="w-7 h-6 bg-stone-900 hover:bg-stone-800 active:scale-95 text-amber-400 rounded-md flex items-center justify-center font-bold text-[10px] border border-stone-800"
                          title="왼쪽"
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          onClick={() => updateVideoLayer(activeVideoTrackIndex, { x: 0, y: 0 })}
                          className="w-7 h-6 bg-stone-800 hover:bg-amber-500 hover:text-stone-950 active:scale-95 text-stone-300 rounded-md flex items-center justify-center font-bold text-[9px] border border-stone-700"
                          title="중앙 리셋"
                        >
                          🎯
                        </button>
                        <button
                          type="button"
                          onClick={() => updateVideoLayer(activeVideoTrackIndex, { x: activeVideoLayer.x + 20 })}
                          className="w-7 h-6 bg-stone-900 hover:bg-stone-800 active:scale-95 text-amber-400 rounded-md flex items-center justify-center font-bold text-[10px] border border-stone-800"
                          title="오른쪽"
                        >
                          ▶
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateVideoLayer(activeVideoTrackIndex, { y: activeVideoLayer.y + 20 })}
                        className="w-7 h-6 bg-stone-900 hover:bg-stone-800 active:scale-95 text-amber-400 rounded-md flex items-center justify-center font-bold text-[10px] border border-stone-800"
                        title="아래로"
                      >
                        ▼
                      </button>
                    </div>
                  </div>

                  {/* 90° Rotation button */}
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] font-bold text-stone-400">회전</span>
                    <button
                      type="button"
                      onClick={() => {
                        const newRot = ((activeVideoLayer.rotation || 0) + 90) % 360;
                        updateVideoLayer(activeVideoTrackIndex, { rotation: newRot > 180 ? newRot - 360 : newRot });
                        showToast(`${activeVideoTrackIndex + 1}번 레이어 90° 회전`);
                      }}
                      className="w-10 h-10 rounded-xl bg-stone-950 hover:bg-stone-800 active:scale-95 text-stone-200 hover:text-amber-400 border border-stone-800 flex flex-col items-center justify-center shadow"
                      title="90도 회전"
                    >
                      <RotateCw className="w-4 h-4 text-amber-400" />
                      <span className="text-[9px] font-bold mt-0.5">90°</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================================= */}
      {/* SECTION 2 (ACCORDION SUITE): 직관적인 아코디언 편집 스튜디오 */}
      {/* ========================================================================================= */}
      <div className="video-tools flex flex-col gap-4 w-full">
        {/* Accordion Master Bar: Quick Jump, Status & Expand/Collapse All */}
        <div className="bg-stone-900/95 border border-stone-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xl backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-extrabold text-stone-100 flex items-center gap-2">
                  <span>편집 도구</span>
                  <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    원하는 도구를 펼쳐 보세요
                  </span>
                </h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-stone-800 text-amber-400 font-mono font-bold border border-stone-700">
                  {openAccordionIds.length}/5개 패널 열림
                </span>
              </div>
              <p className="text-xs text-stone-400">
                필요한 도구만 열어 조절하세요. 다시 누르면 접을 수 있어요.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Quick Navigation Jump Pills */}
            <div className="hidden md:flex items-center gap-1.5 bg-stone-950 p-1.5 rounded-xl border border-stone-800 text-xs">
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('video_layers')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                  isAccordionOpen('video_layers')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>1. 레이어 ({currentVideoLayers.filter((l) => l.videoUrl && l.visible).length}/3)</span>
              </button>
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('trim')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                  isAccordionOpen('trim')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>2. 자르기 ({trimDuration.toFixed(1)}s)</span>
              </button>
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('music')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                  isAccordionOpen('music')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>3. 음악 ({currentAudioTracks.filter((t) => t.url).length}/3)</span>
              </button>
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('style')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                  isAccordionOpen('style')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>4. 필터</span>
              </button>
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('storage')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                  isAccordionOpen('storage')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                <span>5. 보관함 ({savedCreations.length})</span>
              </button>
            </div>

            {/* Expand / Collapse All Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={expandAllAccordions}
                className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 rounded-xl text-xs font-bold transition-all border border-stone-700 flex items-center gap-1.5 shadow-sm"
                title="모든 아코디언 패널 펼치기"
              >
                <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
                <span>모두 펼치기</span>
              </button>
              <button
                type="button"
                onClick={collapseAllAccordions}
                className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-300 rounded-xl text-xs font-bold transition-all border border-stone-700 flex items-center gap-1.5 shadow-sm"
                title="모든 아코디언 패널 접기"
              >
                <ChevronUp className="w-3.5 h-3.5 text-stone-400" />
                <span>모두 접기</span>
              </button>
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 1: 📹 3개 동영상 & 이미지 레이어 합성 (1번 밑 ~ 3번 위) */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-video_layers"
          className={`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden ${
            isAccordionOpen('video_layers')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('video_layers')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                isAccordionOpen('video_layers')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }`}>
                <Layers className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold text-stone-100">
                    사진·영상 겹쳐 넣기 (최대 3개)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold border border-amber-500/30">
                    {currentVideoLayers.filter((l) => l.videoUrl && l.visible).length}/3 활성
                  </span>
                  <span className="text-[11px] text-stone-400 hidden sm:inline">
                    • 선택: <strong className="text-amber-400">{activeVideoTrackIndex + 1}번 레이어</strong>
                  </span>
                </div>
                <p className="text-xs text-stone-400 line-clamp-1">
                  1번 베이스 위에 2번, 3번 영상을 겹쳐서 동시에 재생하고, 각 레이어별 구간과 오디오를 정밀하게 조절합니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 ${
                isAccordionOpen('video_layers')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('video_layers') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              <div className="flex flex-col gap-6">
            {/* Header / Info & Stacking Visual Order */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-stone-950/80 p-4 rounded-2xl border border-stone-800">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-amber-400" />
                  <h4 className="text-sm sm:text-base font-extrabold text-stone-100">
                    3개 동영상 동시 편집 & 다중 레이어 합성
                  </h4>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                    동시 3개 영상 합성
                  </span>
                </div>
                <p className="text-xs text-stone-400">
                  <span className="text-amber-300 font-bold">1번 영상이 제일 밑(베이스)</span>,{' '}
                  <span className="text-amber-300 font-bold">2번이 중간</span>,{' '}
                  <span className="text-amber-300 font-bold">3번이 제일 위</span>로 겹쳐서 동시에 재생 및 저장됩니다.
                </p>
              </div>

              {/* Stacking Order Visual Badges */}
              <div className="flex items-center gap-2 bg-stone-900 px-3 py-1.5 rounded-xl border border-stone-800 text-xs">
                <span className="text-stone-400 font-medium">레이어 순서:</span>
                <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold">
                  3번 (제일 위 🔺)
                </span>
                <span className="text-stone-600">➔</span>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                  2번 (중간 🔹)
                </span>
                <span className="text-stone-600">➔</span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                  1번 (제일 밑 🔻)
                </span>
              </div>
            </div>

            {/* Layout Mode Presets */}
            <div className="flex flex-col gap-2.5 bg-stone-950/60 p-4 rounded-2xl border border-stone-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-300 flex items-center gap-1.5">
                  <Grid className="w-4 h-4 text-amber-400" />
                  <span>3개 동영상 레이아웃 스타일 선택:</span>
                </span>
                <span className="text-[11px] text-stone-500">
                  현재 모드: <span className="text-amber-400 font-bold font-mono">{videoConfig.videoLayoutMode || 'stacked_overlay'}</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  {
                    id: 'stacked_overlay',
                    name: '스택 오버레이',
                    desc: '1번 베이스 위에 2번, 3번이 레이어로 겹침 (기본)',
                    icon: Layers,
                  },
                  {
                    id: 'pip_corners',
                    name: '코너 PIP',
                    desc: '1번 전체 + 2번 우상단 + 3번 우하단 미니창',
                    icon: Grid,
                  },
                  {
                    id: 'split_vertical',
                    name: '세로 3분할',
                    desc: '상단 1번 / 중단 2번 / 하단 3번 3등분',
                    icon: Rows,
                  },
                  {
                    id: 'split_horizontal',
                    name: '가로 3분할',
                    desc: '좌측 1번 / 중앙 2번 / 우측 3번 3등분',
                    icon: Columns,
                  },
                  {
                    id: 'custom',
                    name: '자유 커스텀',
                    desc: '크기, 위치, 불투명도, 회전 각도 직접 지정',
                    icon: Sliders,
                  },
                ].map((mode) => {
                  const Icon = mode.icon;
                  const isCurrent = (videoConfig.videoLayoutMode || 'stacked_overlay') === mode.id;
                  return (
                    <button
                      key={mode.id}
                      onClick={() =>
                        setVideoConfig((prev) => ({
                          ...prev,
                          videoLayoutMode: mode.id as VideoLayoutMode,
                        }))
                      }
                      className={`flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition-all ${
                        isCurrent
                          ? 'bg-amber-500/20 border-amber-400 ring-2 ring-amber-400 text-stone-100 shadow-lg'
                          : 'bg-stone-900 border-stone-800 hover:border-stone-700 text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-xs">
                        <Icon className={`w-3.5 h-3.5 ${isCurrent ? 'text-amber-400' : 'text-stone-500'}`} />
                        <span>{mode.name}</span>
                      </div>
                      <span className="text-[10px] leading-tight text-stone-500 line-clamp-2">
                        {mode.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Video Layer Track Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {currentVideoLayers.map((layer, idx) => {
                const isSelected = activeVideoTrackIndex === idx;
                const layerDuration = Math.max(0.1, layer.trimEnd - layer.trimStart);
                const layerTag =
                  idx === 0
                    ? { title: '1번 동영상 (제일 밑 레이어 / 베이스)', color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10', order: '제일 밑 (z-index: 1)' }
                    : idx === 1
                    ? { title: '2번 동영상 (중간 레이어)', color: 'text-amber-400 border-amber-500/40 bg-amber-500/10', order: '중간 (z-index: 2)' }
                    : { title: '3번 동영상 (제일 위 레이어)', color: 'text-sky-400 border-sky-500/40 bg-sky-500/10', order: '제일 위 (z-index: 3)' };

                return (
                  <div
                    key={layer.id}
                    onClick={() => setVideoConfig((prev) => ({ ...prev, activeVideoTrackIndex: idx }))}
                    className={`rounded-2xl p-4 border transition-all cursor-pointer flex flex-col gap-3 shadow-lg relative ${
                      isSelected
                        ? 'bg-stone-950 border-amber-400 ring-2 ring-amber-400/80 shadow-amber-500/10'
                        : 'bg-stone-950/70 border-stone-800 hover:border-stone-700'
                    }`}
                  >
                    {/* Header: Track Order & Actions */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] px-2 py-0.5 rounded-lg border font-black ${layerTag.color}`}>
                          {layerTag.order}
                        </span>
                        <span className="text-xs font-bold text-stone-200">
                          {idx + 1}번 트랙
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {/* Visibility Eye Toggle */}
                        <button
                          onClick={() => updateVideoLayer(idx, { visible: !layer.visible })}
                          className={`p-1.5 rounded-lg transition-colors ${
                            layer.visible !== false
                              ? 'bg-stone-800 text-stone-300 hover:text-white'
                              : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          }`}
                          title={layer.visible !== false ? '레이어 숨기기' : '레이어 보이기'}
                        >
                          {layer.visible !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>

                        {/* Mute Toggle */}
                        <button
                          onClick={() => updateVideoLayer(idx, { muted: !layer.muted })}
                          className={`p-1.5 rounded-lg transition-colors ${
                            layer.muted
                              ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                              : 'bg-stone-800 text-stone-300 hover:text-white'
                          }`}
                          title={layer.muted ? '음소거 해제' : '음소거'}
                        >
                          {layer.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {/* File Info */}
                    <div className="flex items-start gap-2.5 bg-stone-900/80 p-2.5 rounded-xl border border-stone-800/80">
                      {layer.mediaType === 'image' ? (
                        <ImageIcon className={`w-4 h-4 mt-0.5 shrink-0 ${isSelected ? 'text-sky-400' : 'text-stone-500'}`} />
                      ) : (
                        <Film className={`w-4 h-4 mt-0.5 shrink-0 ${isSelected ? 'text-amber-400' : 'text-stone-500'}`} />
                      )}
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                            layer.mediaType === 'image' ? 'bg-sky-500/20 text-sky-300' : 'bg-amber-500/20 text-amber-300'
                          }`}>
                            {layer.mediaType === 'image' ? '이미지' : '비디오'}
                          </span>
                          <span className="text-xs font-bold text-stone-200 truncate">
                            {layer.videoFileName || `${idx + 1}번 미디어`}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-mono text-stone-400 mt-1">
                          <span>전체: {(layer.naturalDuration || 15).toFixed(1)}s</span>
                          <span>•</span>
                          <span className="text-amber-400 font-bold">선택: {layerDuration.toFixed(1)}s</span>
                        </div>
                      </div>
                    </div>

                    {/* Layer Quick Buttons */}
                    <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => {
                          setTargetUploadLayerIndex(idx);
                          layerVideoInputRef.current?.click();
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 rounded-lg text-xs font-bold transition-colors border border-stone-700 shadow-sm"
                      >
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
                        <span>영상 / 이미지 업로드</span>
                      </button>

                      <button
                        onClick={() => handleLoadSampleVideo(idx, idx % SAMPLE_VIDEOS.length)}
                        className="px-2.5 py-2 bg-amber-500/15 hover:bg-amber-500/25 active:scale-95 text-amber-300 rounded-lg text-xs font-bold transition-colors border border-amber-500/30"
                        title="샘플 비디오 불러오기"
                      >
                        <span>샘플 {idx + 1}</span>
                      </button>
                    </div>

                    {isSelected && (
                      <div className="text-[10px] text-amber-400 font-black text-center bg-amber-500/10 py-1 rounded-md border border-amber-500/30">
                        ✓ 현재 편집 중인 레이어
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Selected Layer Detailed Trimming & Transform Editor (Focused Element) */}
            <div className="flex flex-col gap-5 bg-stone-950 p-5 rounded-3xl border-2 border-amber-500/40 shadow-2xl">
              {/* Header: Layer Info & Sub-Tabs Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                    <Sliders className="w-4 h-4 text-amber-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-extrabold text-stone-100">
                        선택된 레이어 정밀 편집: <span className="text-amber-400 font-black">{activeVideoLayer.name}</span>
                      </h4>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        activeVideoLayer.mediaType === 'image' ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      }`}>
                        {activeVideoLayer.mediaType === 'image' ? '이미지' : '비디오'}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-400">
                      화면 위에서 위치와 크기를 실시간으로 조절하고 정밀하게 편집하세요.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      updateVideoLayer(activeVideoTrackIndex, {
                        x: activeVideoTrackIndex === 0 ? 0 : activeVideoTrackIndex === 1 ? 130 : -130,
                        y: activeVideoTrackIndex === 0 ? 0 : activeVideoTrackIndex === 1 ? -75 : 75,
                        scale: activeVideoTrackIndex === 0 ? 1.0 : activeVideoTrackIndex === 1 ? 0.44 : 0.38,
                        rotation: 0,
                        opacity: 1.0,
                      });
                      showToast(`${activeVideoTrackIndex + 1}번 레이어 변형을 기본값으로 초기화했습니다`);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-300 hover:text-white rounded-xl text-xs font-bold transition-all border border-stone-700"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>초기화</span>
                  </button>
                </div>
              </div>

              {/* Sub-Tab Selector Buttons */}
              <div className="flex items-center gap-2 bg-stone-900/90 p-1.5 rounded-2xl border border-stone-800 flex-wrap">
                <button
                  onClick={() => setSelectedLayerSubTab('trim')}
                  className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-extrabold transition-all ${
                    selectedLayerSubTab === 'trim'
                      ? 'bg-amber-500 text-stone-950 shadow-md ring-1 ring-amber-400'
                      : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>1. 정밀 구간 자르기</span>
                </button>

                <button
                  onClick={() => setSelectedLayerSubTab('audio')}
                  className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-extrabold transition-all ${
                    selectedLayerSubTab === 'audio'
                      ? 'bg-amber-500 text-stone-950 shadow-md ring-1 ring-amber-400'
                      : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>2. 오디오 & 레이어 설정</span>
                </button>
              </div>

              {/* SUB-TAB 1: ✂️ 정밀 구간 자르기 (Trim Timeline) */}
              {selectedLayerSubTab === 'trim' && (
                <div className="flex flex-col gap-4">
                  {activeVideoLayer.mediaType === 'image' ? (
                    <div className="bg-stone-900/80 border border-stone-800 rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-sky-500/10 border border-sky-500/30 flex items-center justify-center">
                        <ImageIcon className="w-6 h-6 text-sky-400" />
                      </div>
                      <h5 className="text-sm font-bold text-stone-100">
                        🖼️ 정적 이미지 레이어는 전체 동영상 동안 유지됩니다
                      </h5>
                      <p className="text-xs text-stone-400 max-w-md">
                        업로드하신 이미지는 별도의 자르기 없이 동영상 재생 길이(현재: {(videoConfig.videoNaturalDuration || 15).toFixed(1)}초) 동안 화면 위에 스티커나 오버레이 형태로 계속 표시됩니다.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-xs text-stone-300 font-bold">
                        <span className="flex items-center gap-1.5">
                          <Scissors className="w-3.5 h-3.5 text-amber-400" />
                          <span>{activeVideoTrackIndex + 1}번 동영상 타임라인 구간 바 (양옆 네모난 핸들로 조절)</span>
                        </span>
                        <span className="text-[11px] text-stone-400 font-mono">
                          {activeVideoLayer.trimStart.toFixed(2)}s ~ {activeVideoLayer.trimEnd.toFixed(2)}s / 전체 {(activeVideoLayer.naturalDuration || 15).toFixed(1)}s
                        </span>
                      </div>

                      <div
                        ref={layerTimelineBarRef}
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const rawPct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                          const totalDur = activeVideoLayer.naturalDuration || 15;
                          const targetSec = rawPct * totalDur;
                          const rel = targetSec - activeVideoLayer.trimStart;
                          handleSeek(rel);
                        }}
                        className="relative w-full h-16 bg-stone-900 rounded-xl overflow-hidden border border-stone-800 cursor-pointer select-none touch-none shadow-inner"
                      >
                        {/* Background Tick Stripes */}
                        <div className="absolute inset-0 opacity-15 flex justify-between pointer-events-none px-2 items-center">
                          {Array.from({ length: 20 }).map((_, i) => (
                            <div key={i} className="w-0.5 h-6 bg-stone-400 rounded-full" />
                          ))}
                        </div>

                        {/* Left Dimmed Area */}
                        {(activeVideoLayer.naturalDuration || 0) > 0 && (
                          <div
                            style={{
                              width: `${(activeVideoLayer.trimStart / (activeVideoLayer.naturalDuration || 15)) * 100}%`,
                            }}
                            className="absolute top-0 bottom-0 left-0 bg-black/80 backdrop-blur-[1px] pointer-events-none z-10 border-r border-amber-500/40"
                          />
                        )}

                        {/* Right Dimmed Area */}
                        {(activeVideoLayer.naturalDuration || 0) > 0 && (
                          <div
                            style={{
                              left: `${(activeVideoLayer.trimEnd / (activeVideoLayer.naturalDuration || 15)) * 100}%`,
                              width: `${100 - (activeVideoLayer.trimEnd / (activeVideoLayer.naturalDuration || 15)) * 100}%`,
                            }}
                            className="absolute top-0 bottom-0 bg-black/80 backdrop-blur-[1px] pointer-events-none z-10 border-l border-amber-500/40"
                          />
                        )}

                        {/* Active Highlighted Range Bar */}
                        {(activeVideoLayer.naturalDuration || 0) > 0 && (
                          <div
                            style={{
                              left: `${(activeVideoLayer.trimStart / (activeVideoLayer.naturalDuration || 15)) * 100}%`,
                              width: `${((activeVideoLayer.trimEnd - activeVideoLayer.trimStart) / (activeVideoLayer.naturalDuration || 15)) * 100}%`,
                            }}
                            className="absolute top-0 bottom-0 border-t-2 border-b-2 border-amber-400 bg-amber-500/20 pointer-events-none z-15 flex items-center justify-center"
                          >
                            <span className="text-[10px] font-mono font-bold text-amber-300 bg-black/70 px-2 py-0.5 rounded-full border border-amber-400/40">
                              {(activeVideoLayer.trimEnd - activeVideoLayer.trimStart).toFixed(2)}초
                            </span>
                          </div>
                        )}

                        {/* Left Handle (시작) */}
                        {(activeVideoLayer.naturalDuration || 0) > 0 && (
                          <div
                            onPointerDown={(e) => handleLayerTimelinePointerDown(e, 'start', activeVideoTrackIndex)}
                            style={{
                              left: `${(activeVideoLayer.trimStart / (activeVideoLayer.naturalDuration || 15)) * 100}%`,
                            }}
                            className={`absolute top-0 bottom-0 w-6 -ml-3 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 active:scale-105 cursor-ew-resize rounded-l-lg border border-black shadow-xl z-30 flex items-center justify-center touch-none select-none ${
                              activeLayerDragHandle === 'start' ? 'ring-2 ring-amber-400' : ''
                            }`}
                            title="시작 지점 네모난 핸들"
                          >
                            <div className="w-0.5 h-5 bg-black/80 rounded-full" />
                          </div>
                        )}

                        {/* Right Handle (종료) */}
                        {(activeVideoLayer.naturalDuration || 0) > 0 && (
                          <div
                            onPointerDown={(e) => handleLayerTimelinePointerDown(e, 'end', activeVideoTrackIndex)}
                            style={{
                              left: `${(activeVideoLayer.trimEnd / (activeVideoLayer.naturalDuration || 15)) * 100}%`,
                            }}
                            className={`absolute top-0 bottom-0 w-6 -ml-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 active:scale-105 cursor-ew-resize rounded-r-lg border border-black shadow-xl z-30 flex items-center justify-center touch-none select-none ${
                              activeLayerDragHandle === 'end' ? 'ring-2 ring-amber-400' : ''
                            }`}
                            title="종료 지점 네모난 핸들"
                          >
                            <div className="w-0.5 h-5 bg-black/80 rounded-full" />
                          </div>
                        )}

                        {/* Vertical Glowing Playhead Line */}
                        {(activeVideoLayer.naturalDuration || 0) > 0 && (
                          <div
                            style={{
                              left: `${Math.max(
                                0,
                                Math.min(
                                  100,
                                  ((activeVideoLayer.trimStart + (currentTime % Math.max(0.1, activeVideoLayer.trimEnd - activeVideoLayer.trimStart))) /
                                    (activeVideoLayer.naturalDuration || 15)) *
                                    100
                                )
                              )}%`,
                            }}
                            className="absolute top-0 bottom-0 w-1 bg-amber-400 pointer-events-none z-25 shadow-[0_0_12px_#fbbf24]"
                          >
                            <div className="w-3 h-3 bg-amber-400 rotate-45 -ml-1 -mt-1 shadow-md" />
                          </div>
                        )}
                      </div>

                      {/* Direct Numeric Inputs with -0.1s / +0.1s Steppers */}
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-stone-900/90 p-4 rounded-xl border border-stone-800 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-stone-400 font-bold">시작 시간:</span>
                          <button
                            onClick={() => {
                              const newSt = Math.max(0, activeVideoLayer.trimStart - 0.1);
                              updateVideoLayer(activeVideoTrackIndex, { trimStart: Math.round(newSt * 100) / 100 });
                            }}
                            className="px-2 py-1 bg-stone-800 hover:bg-stone-700 rounded text-stone-300 font-bold"
                          >
                            -0.1s
                          </button>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={Math.max(0, activeVideoLayer.trimEnd - 0.1)}
                            value={activeVideoLayer.trimStart}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              const maxVal = Math.max(0, activeVideoLayer.trimEnd - 0.1);
                              updateVideoLayer(activeVideoTrackIndex, { trimStart: Math.max(0, Math.min(maxVal, val)) });
                            }}
                            className="w-24 px-2.5 py-1.5 bg-stone-950 border border-stone-700 rounded-lg text-amber-400 font-mono font-bold focus:outline-none focus:border-amber-500 text-center"
                          />
                          <button
                            onClick={() => {
                              const newSt = Math.min(activeVideoLayer.trimEnd - 0.1, activeVideoLayer.trimStart + 0.1);
                              updateVideoLayer(activeVideoTrackIndex, { trimStart: Math.round(newSt * 100) / 100 });
                            }}
                            className="px-2 py-1 bg-stone-800 hover:bg-stone-700 rounded text-stone-300 font-bold"
                          >
                            +0.1s
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-stone-400 font-bold">종료 시간:</span>
                          <button
                            onClick={() => {
                              const newEnd = Math.max(activeVideoLayer.trimStart + 0.1, activeVideoLayer.trimEnd - 0.1);
                              updateVideoLayer(activeVideoTrackIndex, { trimEnd: Math.round(newEnd * 100) / 100 });
                            }}
                            className="px-2 py-1 bg-stone-800 hover:bg-stone-700 rounded text-stone-300 font-bold"
                          >
                            -0.1s
                          </button>
                          <input
                            type="number"
                            step="0.01"
                            min={activeVideoLayer.trimStart + 0.1}
                            max={activeVideoLayer.naturalDuration || 9999}
                            value={activeVideoLayer.trimEnd}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              const minVal = activeVideoLayer.trimStart + 0.1;
                              const maxVal = activeVideoLayer.naturalDuration || 9999;
                              updateVideoLayer(activeVideoTrackIndex, { trimEnd: Math.max(minVal, Math.min(maxVal, val)) });
                            }}
                            className="w-24 px-2.5 py-1.5 bg-stone-950 border border-stone-700 rounded-lg text-amber-400 font-mono font-bold focus:outline-none focus:border-amber-500 text-center"
                          />
                          <button
                            onClick={() => {
                              const newEnd = Math.min(activeVideoLayer.naturalDuration || 9999, activeVideoLayer.trimEnd + 0.1);
                              updateVideoLayer(activeVideoTrackIndex, { trimEnd: Math.round(newEnd * 100) / 100 });
                            }}
                            className="px-2 py-1 bg-stone-800 hover:bg-stone-700 rounded text-stone-300 font-bold"
                          >
                            +0.1s
                          </button>
                        </div>

                        <div className="text-stone-400">
                          선택 구간: <span className="text-amber-400 font-mono font-black text-sm">{(activeVideoLayer.trimEnd - activeVideoLayer.trimStart).toFixed(2)}초</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* SUB-TAB 3: 🔊 오디오 & 레이어 설정 (Sound & Options) */}
              {selectedLayerSubTab === 'audio' && (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Audio Controls */}
                    <div className="bg-stone-900/70 p-4 rounded-2xl border border-stone-800 flex flex-col gap-3">
                      <div className="flex items-center justify-between border-b border-stone-800/80 pb-2">
                        <span className="text-xs font-bold text-stone-200 flex items-center gap-1.5">
                          <Volume2 className="w-4 h-4 text-amber-400" />
                          <span>트랙 볼륨 & 사운드</span>
                        </span>
                        <span className="text-amber-400 font-mono font-bold text-xs">
                          {activeVideoLayer.muted ? '음소거 중' : `${activeVideoLayer.volume}%`}
                        </span>
                      </div>

                      {activeVideoLayer.mediaType === 'image' ? (
                        <p className="text-xs text-stone-500 py-2">
                          이미지 레이어는 사운드가 없는 정적 미디어입니다.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center gap-3">
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={activeVideoLayer.muted ? 0 : activeVideoLayer.volume}
                              onChange={(e) => updateVideoLayer(activeVideoTrackIndex, { volume: parseInt(e.target.value, 10), muted: false })}
                              className="flex-1 h-2 bg-stone-800 rounded-lg accent-amber-500 cursor-pointer"
                            />
                            <button
                              onClick={() => updateVideoLayer(activeVideoTrackIndex, { muted: !activeVideoLayer.muted })}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                activeVideoLayer.muted ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' : 'bg-stone-800 text-stone-300'
                              }`}
                            >
                              {activeVideoLayer.muted ? '소리 켜기' : '음소거'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Visibility & Stacking Order Info */}
                    <div className="bg-stone-900/70 p-4 rounded-2xl border border-stone-800 flex flex-col gap-3">
                      <div className="flex items-center justify-between border-b border-stone-800/80 pb-2">
                        <span className="text-xs font-bold text-stone-200 flex items-center gap-1.5">
                          <Layers className="w-4 h-4 text-amber-400" />
                          <span>레이어 겹침 순서 (Z-Index)</span>
                        </span>
                        <span className="text-xs font-mono font-bold text-stone-300">
                          z-index: {activeVideoLayer.zIndex}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-1">
                        <span className="text-xs text-stone-400">레이어 화면 표시:</span>
                        <button
                          onClick={() => updateVideoLayer(activeVideoTrackIndex, { visible: !activeVideoLayer.visible })}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            activeVideoLayer.visible !== false
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                          }`}
                        >
                          {activeVideoLayer.visible !== false ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>표시 중 (화면에 보임)</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>숨김 상태 (화면에서 숨김)</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="text-[11px] text-stone-400 bg-stone-950 p-2.5 rounded-xl border border-stone-800/80 leading-relaxed">
                        • <strong>1번 트랙:</strong> 전체 바탕 화면 (제일 밑 레이어)<br />
                        • <strong>2번 트랙:</strong> 1번 위에 겹쳐지는 중간 레이어<br />
                        • <strong>3번 트랙:</strong> 가장 최상단에 올라가는 오버레이 레이어
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Synchronized 3-Layer Timeline Visualizer */}
            <div className="flex flex-col gap-3 bg-stone-950 p-4 rounded-2xl border border-stone-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-stone-200 flex items-center gap-2">
                  <Film className="w-4 h-4 text-amber-400" />
                  <span>3개 동영상 타임라인 동시 동기화 미리보기</span>
                </span>
                <span className="text-stone-400 text-[11px]">
                  (상단: 3번 레이어 / 중앙: 2번 레이어 / 하단: 1번 베이스)
                </span>
              </div>

              <div className="flex flex-col gap-2 bg-stone-900/70 p-3 rounded-xl border border-stone-800 relative">
                {/* 3 Tracks stacked vertically: Track 3 on top, Track 2 in mid, Track 1 on bottom */}
                {[2, 1, 0].map((idx) => {
                  const l = currentVideoLayers[idx];
                  const isCurrent = activeVideoTrackIndex === idx;
                  const trackDur = l.naturalDuration || 15;
                  const startPct = (l.trimStart / trackDur) * 100;
                  const widthPct = ((l.trimEnd - l.trimStart) / trackDur) * 100;

                  return (
                    <div
                      key={l.id}
                      onClick={() => setVideoConfig((prev) => ({ ...prev, activeVideoTrackIndex: idx }))}
                      className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                        isCurrent ? 'bg-stone-800/90 border border-amber-500/50' : 'bg-stone-950/60 hover:bg-stone-800/40'
                      }`}
                    >
                      <span className={`text-[11px] font-bold w-24 shrink-0 font-mono ${
                        idx === 2 ? 'text-sky-300' : idx === 1 ? 'text-amber-300' : 'text-emerald-300'
                      }`}>
                        {idx + 1}번 ({idx === 2 ? '제일 위' : idx === 1 ? '중간' : '제일 밑'})
                      </span>

                      <div className="relative flex-1 h-6 bg-stone-950 rounded-md overflow-hidden border border-stone-800">
                        {/* Trim highlight bar */}
                        <div
                          style={{ left: `${startPct}%`, width: `${widthPct}%` }}
                          className={`absolute top-0 bottom-0 rounded ${
                            idx === 2
                              ? 'bg-sky-500/50 border border-sky-400'
                              : idx === 1
                              ? 'bg-amber-500/50 border border-amber-400'
                              : 'bg-emerald-500/50 border border-emerald-400'
                          }`}
                        />
                      </div>

                      <span className="text-[10px] font-mono text-stone-400 w-16 text-right shrink-0">
                        {(l.trimEnd - l.trimStart).toFixed(1)}s
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 2: ✂️ 동영상 정밀 구간 자르기 & 컷신 이어붙이기 */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-trim"
          className={`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden ${
            isAccordionOpen('trim')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('trim')}
            className="w-full px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3 sm:gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                isAccordionOpen('trim')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }`}>
                <Scissors className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <span className="text-xs sm:text-base font-extrabold text-stone-100">
                    2. 동영상 정밀 구간 자르기 & 컷신 이어붙이기
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] sm:text-[11px] font-mono font-bold border border-amber-500/30">
                    선택 구간: {trimDuration.toFixed(2)}초
                  </span>
                  {cutscenes.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] sm:text-[11px] font-mono font-bold border border-sky-500/30">
                      컷신 {cutscenes.length}개 ({totalStitchDuration.toFixed(1)}초)
                    </span>
                  )}
                  {videoConfig.markers.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] sm:text-[11px] font-mono font-bold border border-emerald-500/30">
                      마커 {videoConfig.markers.length}개
                    </span>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-stone-400 line-clamp-1">
                  타임라인 필름스트립과 양옆 네모 핸들로 구간을 자르고 마커를 찍거나 여러 컷신을 이어붙입니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 ${
                isAccordionOpen('trim')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('trim') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              <div className="flex flex-col gap-6">
            {/* 1. 타임라인 필름스트립 구간 바 & 양옆 네모난 핸들 & 직관적 재생 세로선 바 */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-stone-300 font-bold">
                <span className="flex items-center gap-2">
                  <Film className="w-4 h-4 text-amber-400" />
                  <span>타임라인 구간 바 (양옆 네모난 핸들을 잡고 드래그하여 구간을 늘리거나 줄이세요)</span>
                </span>
                <button
                  onClick={handleAddFrameMarker}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold transition-all shadow"
                >
                  <Flag className="w-3.5 h-3.5 text-amber-400" />
                  <span>현재 위치에 프레임 마커 추가</span>
                </button>
              </div>

              {/* Range Bar (구간 바) with Dual Rectangular Handles & Glowing Vertical Playhead */}
              <div
                ref={timelineBarRef}
                onClick={handleTimelineBarClick}
                className="relative w-full h-28 bg-stone-950 rounded-2xl overflow-hidden border-2 border-stone-800 flex select-none touch-none shadow-2xl cursor-pointer"
              >
                {/* Background Filmstrip Thumbnails */}
                {thumbnails.length > 0 ? (
                  thumbnails.map((t, idx) => (
                    <div
                      key={idx}
                      className="flex-1 h-full border-r border-stone-900/60 last:border-0 relative pointer-events-none"
                    >
                      <img
                        src={t.dataUrl}
                        alt={`frame-${idx}`}
                        className="w-full h-full object-cover opacity-70"
                      />
                      <span className="absolute bottom-1 right-1 text-[9px] font-mono text-white/70 bg-black/75 px-1 py-0.5 rounded">
                        {t.time.toFixed(1)}s
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-sm text-stone-500">
                    동영상을 불러오면 큼직한 프레임 썸네일 구간 바가 표시됩니다
                  </div>
                )}

                {/* Left Dimmed Non-selected Area (0 ~ trimStart) */}
                {videoConfig.videoNaturalDuration > 0 && (
                  <div
                    style={{ width: `${(videoConfig.trimStart / videoConfig.videoNaturalDuration) * 100}%` }}
                    className="absolute top-0 bottom-0 left-0 bg-black/80 backdrop-blur-[2px] pointer-events-none z-10 border-r border-amber-500/50"
                  />
                )}

                {/* Right Dimmed Non-selected Area (trimEnd ~ 100%) */}
                {videoConfig.videoNaturalDuration > 0 && (
                  <div
                    style={{
                      left: `${(videoConfig.trimEnd / videoConfig.videoNaturalDuration) * 100}%`,
                      width: `${100 - (videoConfig.trimEnd / videoConfig.videoNaturalDuration) * 100}%`,
                    }}
                    className="absolute top-0 bottom-0 bg-black/80 backdrop-blur-[2px] pointer-events-none z-10 border-l border-amber-500/50"
                  />
                )}

                {/* Active Highlighted Range Bar (구간 바 본체) */}
                {videoConfig.videoNaturalDuration > 0 && (
                  <div
                    style={{
                      left: `${(videoConfig.trimStart / videoConfig.videoNaturalDuration) * 100}%`,
                      width: `${(trimDuration / videoConfig.videoNaturalDuration) * 100}%`,
                    }}
                    className="absolute top-0 bottom-0 border-t-4 border-b-4 border-amber-400 bg-amber-500/15 pointer-events-none z-15 shadow-[0_0_20px_rgba(251,191,36,0.25)] flex items-center justify-center"
                  >
                    <span className="text-[11px] font-mono font-black text-amber-300 bg-stone-950/85 px-2 py-0.5 rounded-full border border-amber-400/50 shadow">
                      {trimDuration.toFixed(2)}초 선택됨
                    </span>
                  </div>
                )}

                {/* 1. 시작 네모난 핸들 (Left Handle: 드래그하여 시작점 조절) */}
                {videoConfig.videoNaturalDuration > 0 && (
                  <div
                    onPointerDown={(e) => handleTimelinePointerDown(e, 'start')}
                    style={{
                      left: `${(videoConfig.trimStart / videoConfig.videoNaturalDuration) * 100}%`,
                    }}
                    className={`absolute top-0 bottom-0 w-7 -ml-3.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 active:scale-105 cursor-ew-resize rounded-l-xl border-2 border-stone-950 shadow-2xl z-30 flex flex-col items-center justify-center group touch-none select-none transition-transform ${
                      activeDragHandle === 'start' ? 'ring-4 ring-amber-400 scale-105' : ''
                    }`}
                    title="시작 지점 네모난 핸들 (드래그하여 늘리거나 줄이세요)"
                  >
                    {/* Grip lines */}
                    <div className="flex gap-0.5 py-1">
                      <div className="w-0.5 h-7 bg-stone-950/80 rounded-full" />
                      <div className="w-0.5 h-7 bg-stone-950/80 rounded-full" />
                    </div>
                    {/* Badge */}
                    <span className="absolute -top-7 px-2 py-0.5 bg-amber-400 text-stone-950 text-[10px] font-black rounded-md shadow-lg opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                      시작: {videoConfig.trimStart.toFixed(2)}s
                    </span>
                  </div>
                )}

                {/* 2. 종료 네모난 핸들 (Right Handle: 드래그하여 종료점 조절) */}
                {videoConfig.videoNaturalDuration > 0 && (
                  <div
                    onPointerDown={(e) => handleTimelinePointerDown(e, 'end')}
                    style={{
                      left: `${(videoConfig.trimEnd / videoConfig.videoNaturalDuration) * 100}%`,
                    }}
                    className={`absolute top-0 bottom-0 w-7 -ml-3.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 active:scale-105 cursor-ew-resize rounded-r-xl border-2 border-stone-950 shadow-2xl z-30 flex flex-col items-center justify-center group touch-none select-none transition-transform ${
                      activeDragHandle === 'end' ? 'ring-4 ring-amber-400 scale-105' : ''
                    }`}
                    title="종료 지점 네모난 핸들 (드래그하여 늘리거나 줄이세요)"
                  >
                    {/* Grip lines */}
                    <div className="flex gap-0.5 py-1">
                      <div className="w-0.5 h-7 bg-stone-950/80 rounded-full" />
                      <div className="w-0.5 h-7 bg-stone-950/80 rounded-full" />
                    </div>
                    {/* Badge */}
                    <span className="absolute -top-7 px-2 py-0.5 bg-amber-400 text-stone-950 text-[10px] font-black rounded-md shadow-lg opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                      종료: {videoConfig.trimEnd.toFixed(2)}s
                    </span>
                  </div>
                )}

                {/* 3. 재생 위치를 가르키는 세로 선 바 (Intuitive Glowing Vertical Playhead) */}
                {videoConfig.videoNaturalDuration > 0 && (
                  <div
                    onPointerDown={(e) => handleTimelinePointerDown(e, 'playhead')}
                    style={{
                      left: `${(currentAbsTime / videoConfig.videoNaturalDuration) * 100}%`,
                    }}
                    className={`absolute top-0 bottom-0 w-8 -ml-4 z-40 flex flex-col items-center pointer-events-auto cursor-ew-resize group select-none touch-none ${
                      activeDragHandle === 'playhead' ? 'scale-105' : ''
                    }`}
                    title="현재 재생 위치 바 (드래그하여 탐색)"
                  >
                    {/* Top Knob / Pointer Badge */}
                    <div className="w-7 h-6 rounded-md bg-white border-2 border-stone-950 text-stone-950 font-black text-[10px] flex items-center justify-center shadow-[0_2px_12px_rgba(255,255,255,0.9)] -mt-2 group-hover:scale-110 transition-transform">
                      ▼
                    </div>
                    {/* Glowing vertical needle */}
                    <div className="w-1.5 flex-1 bg-white shadow-[0_0_12px_#ffffff,0_0_20px_#fbbf24]" />
                    {/* Bottom Indicator Pill */}
                    <div className="w-3 h-3 rounded-full bg-white border-2 border-stone-950 -mb-1 shadow-[0_0_8px_#ffffff]" />

                    {/* Timecode popover badge */}
                    <div className="absolute -bottom-7 px-2 py-0.5 bg-stone-950 text-white font-mono text-[10px] font-bold rounded border border-stone-700 shadow opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                      {currentAbsTime.toFixed(2)}s ({currentFrameNumber}F)
                    </div>
                  </div>
                )}

                {/* Frame Markers ("프레임 마커") */}
                {videoConfig.markers.map((m) => {
                  const posPct = (m.time / (videoConfig.videoNaturalDuration || 15)) * 100;
                  return (
                    <div
                      key={m.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSeek(m.time - videoConfig.trimStart);
                      }}
                      style={{ left: `${Math.max(2, Math.min(98, posPct))}%` }}
                      className="absolute top-0 bottom-0 flex flex-col items-center cursor-pointer group z-25"
                      title={`${m.label}: ${m.time.toFixed(2)}초`}
                    >
                      <div className="px-1.5 py-0.5 bg-amber-400 text-stone-950 rounded text-[9px] font-black shadow-md border border-stone-950 transform -translate-y-1 group-hover:scale-125 transition-transform">
                        🚩 {Math.round(m.time * 30)}F
                      </div>
                      <div className="w-0.5 flex-1 bg-amber-400" />
                    </div>
                  );
                })}
              </div>

              {/* 2. 시작/종료 초 정밀 숫자 입력 (슬라이더는 제거하고 000초 입력 기능 유지!) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 items-center">
                {/* 시작 000초 입력 */}
                <div className="flex items-center justify-between gap-2 bg-stone-950/90 px-4 py-3 rounded-2xl border border-emerald-500/30 shadow-md">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span>시작:</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={0.01}
                      value={Number(videoConfig.trimStart.toFixed(2))}
                      onChange={(e) => handleTrimStartNumericChange(parseFloat(e.target.value) || 0)}
                      className="w-24 px-2.5 py-1.5 bg-stone-900 border border-emerald-500/50 rounded-xl text-emerald-400 font-mono font-black text-center text-sm shadow-inner focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                    />
                    <span className="text-xs text-stone-400 font-bold">초</span>
                    <button
                      onClick={() => handleTrimStartNumericChange(videoConfig.trimStart - 0.1)}
                      className="px-2 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 rounded-lg font-mono text-xs font-bold transition-colors"
                      title="0.1초 앞으로"
                    >
                      -0.1s
                    </button>
                    <button
                      onClick={() => handleTrimStartNumericChange(videoConfig.trimStart + 0.1)}
                      className="px-2 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 rounded-lg font-mono text-xs font-bold transition-colors"
                      title="0.1초 뒤로"
                    >
                      +0.1s
                    </button>
                  </div>
                </div>

                {/* 중앙: 선택된 구간 길이 정보 배지 */}
                <div className="flex flex-col items-center justify-center bg-stone-950/60 px-4 py-2.5 rounded-2xl border border-stone-800 shadow-inner text-center">
                  <span className="text-[11px] text-stone-400 font-medium">선택된 자른 구간 길이</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg font-black text-amber-400 font-mono">
                      {trimDuration.toFixed(2)}
                    </span>
                    <span className="text-xs font-bold text-stone-300">초</span>
                    <span className="text-[11px] font-mono text-stone-500">
                      ({Math.round(trimDuration * 30)}프레임)
                    </span>
                  </div>
                </div>

                {/* 종료 000초 입력 */}
                <div className="flex items-center justify-between gap-2 bg-stone-950/90 px-4 py-3 rounded-2xl border border-rose-500/30 shadow-md">
                  <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5 shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                    <span>종료:</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step={0.01}
                      value={Number(videoConfig.trimEnd.toFixed(2))}
                      onChange={(e) => handleTrimEndNumericChange(parseFloat(e.target.value) || 0)}
                      className="w-24 px-2.5 py-1.5 bg-stone-900 border border-rose-500/50 rounded-xl text-rose-400 font-mono font-black text-center text-sm shadow-inner focus:outline-none focus:ring-2 focus:ring-rose-500/50"
                    />
                    <span className="text-xs text-stone-400 font-bold">초</span>
                    <button
                      onClick={() => handleTrimEndNumericChange(videoConfig.trimEnd - 0.1)}
                      className="px-2 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 rounded-lg font-mono text-xs font-bold transition-colors"
                      title="0.1초 앞으로"
                    >
                      -0.1s
                    </button>
                    <button
                      onClick={() => handleTrimEndNumericChange(videoConfig.trimEnd + 0.1)}
                      className="px-2 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 rounded-lg font-mono text-xs font-bold transition-colors"
                      title="0.1초 뒤로"
                    >
                      +0.1s
                    </button>
                  </div>
                </div>
              </div>

              {/* ------------------------------------------------------------------ */}
              {/* 1-B. 음악 타임라인 구간 바 (노래 삽입 시 함께 편집 가능한 전용 오디오 구간 바, 최대 3개 트랙) */}
              {/* ------------------------------------------------------------------ */}
              <div className="bg-stone-950 p-4 sm:p-5 rounded-2xl border-2 border-stone-800 space-y-4 shadow-xl">
                {/* Audio Track Selector & Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    <Music className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <span className="text-xs sm:text-sm font-bold text-stone-100 flex items-center gap-1.5">
                        <span>음악 타임라인 구간 바</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          최대 3개 트랙
                        </span>
                      </span>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        영상 타임라인 바로 아래에서 노래를 직접 자르고 양옆 핸들로 구간을 조절하세요
                      </p>
                    </div>
                  </div>

                  {/* 3 Track Tabs ("음악음 3개까지 넣고 편집") */}
                  <div className="flex items-center gap-1 bg-stone-900 p-1 rounded-xl border border-stone-800">
                    {[0, 1, 2].map((idx) => {
                      const track = currentAudioTracks[idx];
                      const isActive = activeTrackIndex === idx;
                      const hasTrackAudio = Boolean(track?.url);
                      return (
                        <button
                          key={idx}
                          onClick={() => setVideoConfig((p) => ({ ...p, activeAudioTrackIndex: idx }))}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            isActive
                              ? 'bg-amber-500 text-stone-950 shadow-sm'
                              : 'text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              hasTrackAudio
                                ? isActive
                                  ? 'bg-stone-950'
                                  : 'bg-emerald-400'
                                : 'bg-stone-600'
                            }`}
                          />
                          <span>트랙 {idx + 1}</span>
                          {hasTrackAudio && (
                            <span className="text-[10px] font-mono opacity-80">
                              ({track.naturalDuration.toFixed(0)}s)
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Track Status & Load Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-stone-200">
                      {activeTrack.name || `트랙 ${activeTrackIndex + 1}`}
                    </span>
                    {activeTrack.url ? (
                      <span className="text-[11px] font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                        {activeTrack.naturalDuration.toFixed(1)}초 음원 로드됨
                      </span>
                    ) : (
                      <span className="text-[11px] text-stone-500 bg-stone-900 px-2 py-0.5 rounded-md">
                        비어있음 (음악을 추가하세요)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setTargetUploadTrackIndex(activeTrackIndex);
                        trackFileInputRef.current?.click();
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs font-semibold transition-colors shadow-sm"
                    >
                      <Upload className="w-3.5 h-3.5 text-amber-400" />
                      <span>{activeTrack.url ? '음원 파일 교체' : '음악 파일 불러오기'}</span>
                    </button>

                    <button
                      onClick={() => handleLoadSampleMusic(activeTrackIndex)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold transition-all shadow-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>샘플 음악 생성</span>
                    </button>

                    {activeTrack.url && (
                      <button
                        onClick={() => handleClearTrack(activeTrackIndex)}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-stone-800 hover:bg-rose-500/20 text-stone-400 hover:text-rose-300 rounded-lg text-xs font-semibold transition-colors"
                        title="트랙 비우기"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>비우기</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* The Visual Audio Timeline Range Bar */}
                {activeTrack.url ? (
                  <>
                    <div
                      ref={audioTimelineBarRef}
                      onClick={(e) => handleAudioTimelineBarClick(e, activeTrackIndex)}
                      className="relative w-full h-20 bg-stone-900/90 rounded-xl overflow-hidden border-2 border-stone-800 flex select-none touch-none shadow-inner cursor-pointer"
                    >
                      {/* Waveform graphic visualization */}
                      <div className="absolute inset-0 flex items-center justify-around px-2 pointer-events-none opacity-40">
                        {Array.from({ length: 48 }).map((_, i) => {
                          const h = Math.abs(Math.sin((i * 18 * Math.PI) / 180)) * 65 + 15;
                          return (
                            <div
                              key={i}
                              style={{ height: `${h}%` }}
                              className="w-1 bg-amber-400/80 rounded-full"
                            />
                          );
                        })}
                      </div>

                      {/* Left Dimmed Area (0 ~ startTime) */}
                      {activeTrack.naturalDuration > 0 && (
                        <div
                          style={{
                            width: `${(activeTrack.startTime / activeTrack.naturalDuration) * 100}%`,
                          }}
                          className="absolute top-0 bottom-0 left-0 bg-black/80 backdrop-blur-[2px] pointer-events-none z-10 border-r border-amber-500/50"
                        />
                      )}

                      {/* Right Dimmed Area (endTime ~ 100%) */}
                      {activeTrack.naturalDuration > 0 && (
                        <div
                          style={{
                            left: `${(activeTrack.endTime / activeTrack.naturalDuration) * 100}%`,
                            width: `${100 - (activeTrack.endTime / activeTrack.naturalDuration) * 100}%`,
                          }}
                          className="absolute top-0 bottom-0 bg-black/80 backdrop-blur-[2px] pointer-events-none z-10 border-l border-amber-500/50"
                        />
                      )}

                      {/* Active Highlighted Range Bar */}
                      {activeTrack.naturalDuration > 0 && (
                        <div
                          style={{
                            left: `${(activeTrack.startTime / activeTrack.naturalDuration) * 100}%`,
                            width: `${
                              ((activeTrack.endTime - activeTrack.startTime) /
                                activeTrack.naturalDuration) *
                              100
                            }%`,
                          }}
                          className="absolute top-0 bottom-0 border-t-2 border-b-2 border-amber-400 bg-amber-500/20 pointer-events-none z-15 flex items-center justify-center shadow-[0_0_15px_rgba(251,191,36,0.2)]"
                        >
                          <span className="text-[10px] font-mono font-bold text-amber-200 bg-stone-950/90 px-2 py-0.5 rounded-full border border-amber-400/40">
                            {(activeTrack.endTime - activeTrack.startTime).toFixed(2)}초 선택됨
                          </span>
                        </div>
                      )}

                      {/* Left Rectangular Handle */}
                      {activeTrack.naturalDuration > 0 && (
                        <div
                          onPointerDown={(e) =>
                            handleAudioTimelinePointerDown(e, 'start', activeTrackIndex)
                          }
                          style={{
                            left: `${(activeTrack.startTime / activeTrack.naturalDuration) * 100}%`,
                          }}
                          className={`absolute top-0 bottom-0 w-6 -ml-3 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 active:scale-105 cursor-ew-resize rounded-l-lg border-2 border-stone-950 shadow-xl z-30 flex flex-col items-center justify-center group touch-none select-none ${
                            activeAudioDragHandle === 'start' ? 'ring-2 ring-amber-400 scale-105' : ''
                          }`}
                          title="음악 시작 지점 네모난 핸들 (드래그하여 조절)"
                        >
                          <div className="flex gap-0.5 py-1">
                            <div className="w-0.5 h-5 bg-stone-950/80 rounded-full" />
                            <div className="w-0.5 h-5 bg-stone-950/80 rounded-full" />
                          </div>
                        </div>
                      )}

                      {/* Right Rectangular Handle */}
                      {activeTrack.naturalDuration > 0 && (
                        <div
                          onPointerDown={(e) =>
                            handleAudioTimelinePointerDown(e, 'end', activeTrackIndex)
                          }
                          style={{
                            left: `${(activeTrack.endTime / activeTrack.naturalDuration) * 100}%`,
                          }}
                          className={`absolute top-0 bottom-0 w-6 -ml-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 active:scale-105 cursor-ew-resize rounded-r-lg border-2 border-stone-950 shadow-xl z-30 flex flex-col items-center justify-center group touch-none select-none ${
                            activeAudioDragHandle === 'end' ? 'ring-2 ring-amber-400 scale-105' : ''
                          }`}
                          title="음악 종료 지점 네모난 핸들 (드래그하여 조절)"
                        >
                          <div className="flex gap-0.5 py-1">
                            <div className="w-0.5 h-5 bg-stone-950/80 rounded-full" />
                            <div className="w-0.5 h-5 bg-stone-950/80 rounded-full" />
                          </div>
                        </div>
                      )}

                      {/* Playhead Indicator in Audio Bar */}
                      {activeTrack.naturalDuration > 0 && (
                        <div
                          style={{
                            left: `${
                              ((activeTrack.startTime +
                                (currentTime %
                                  Math.max(0.1, activeTrack.endTime - activeTrack.startTime))) /
                                activeTrack.naturalDuration) *
                              100
                            }%`,
                          }}
                          className="absolute top-0 bottom-0 w-1 -ml-0.5 bg-white shadow-[0_0_8px_#ffffff] z-35 pointer-events-none"
                        />
                      )}
                    </div>

                    {/* Numeric Inputs & Track Volume for Active Track */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1 items-center">
                      {/* Audio Start Numeric Input */}
                      <div className="flex items-center justify-between gap-1.5 bg-stone-900/80 px-3 py-2 rounded-xl border border-stone-800">
                        <span className="text-[11px] font-bold text-amber-300">음악 시작:</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step={0.01}
                            value={Number(activeTrack.startTime.toFixed(2))}
                            onChange={(e) =>
                              updateAudioTrack(activeTrackIndex, {
                                startTime: Math.max(
                                  0,
                                  Math.min(activeTrack.endTime - 0.1, parseFloat(e.target.value) || 0)
                                ),
                              })
                            }
                            className="w-16 px-1.5 py-1 bg-stone-950 border border-stone-700 rounded-lg text-amber-300 font-mono font-bold text-center text-xs"
                          />
                          <span className="text-[10px] text-stone-400 font-bold">초</span>
                          <button
                            onClick={() =>
                              updateAudioTrack(activeTrackIndex, {
                                startTime: Math.max(0, activeTrack.startTime - 0.1),
                              })
                            }
                            className="px-1.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-[10px] font-mono"
                          >
                            -0.1s
                          </button>
                          <button
                            onClick={() =>
                              updateAudioTrack(activeTrackIndex, {
                                startTime: Math.min(
                                  activeTrack.endTime - 0.1,
                                  activeTrack.startTime + 0.1
                                ),
                              })
                            }
                            className="px-1.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-[10px] font-mono"
                          >
                            +0.1s
                          </button>
                        </div>
                      </div>

                      {/* Audio End Numeric Input */}
                      <div className="flex items-center justify-between gap-1.5 bg-stone-900/80 px-3 py-2 rounded-xl border border-stone-800">
                        <span className="text-[11px] font-bold text-rose-300">음악 종료:</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step={0.01}
                            value={Number(activeTrack.endTime.toFixed(2))}
                            onChange={(e) =>
                              updateAudioTrack(activeTrackIndex, {
                                endTime: Math.max(
                                  activeTrack.startTime + 0.1,
                                  Math.min(
                                    activeTrack.naturalDuration,
                                    parseFloat(e.target.value) || 0
                                  )
                                ),
                              })
                            }
                            className="w-16 px-1.5 py-1 bg-stone-950 border border-stone-700 rounded-lg text-rose-300 font-mono font-bold text-center text-xs"
                          />
                          <span className="text-[10px] text-stone-400 font-bold">초</span>
                          <button
                            onClick={() =>
                              updateAudioTrack(activeTrackIndex, {
                                endTime: Math.max(
                                  activeTrack.startTime + 0.1,
                                  activeTrack.endTime - 0.1
                                ),
                              })
                            }
                            className="px-1.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-[10px] font-mono"
                          >
                            -0.1s
                          </button>
                          <button
                            onClick={() =>
                              updateAudioTrack(activeTrackIndex, {
                                endTime: Math.min(
                                  activeTrack.naturalDuration,
                                  activeTrack.endTime + 0.1
                                ),
                              })
                            }
                            className="px-1.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-[10px] font-mono"
                          >
                            +0.1s
                          </button>
                        </div>
                      </div>

                      {/* Track Volume */}
                      <div className="flex items-center gap-2 bg-stone-900/80 px-3 py-2 rounded-xl border border-stone-800">
                        <span className="text-[11px] text-stone-400 font-bold shrink-0">볼륨:</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={activeTrack.volume}
                          onChange={(e) =>
                            updateAudioTrack(activeTrackIndex, { volume: Number(e.target.value) })
                          }
                          className="w-full accent-amber-500 h-1 bg-stone-800 rounded-lg cursor-pointer"
                        />
                        <span className="text-[11px] font-mono text-amber-400 w-8 text-right font-bold">
                          {activeTrack.volume}%
                        </span>
                      </div>

                      {/* Track Mute & Loop Toggles */}
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() =>
                            updateAudioTrack(activeTrackIndex, { muted: !activeTrack.muted })
                          }
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                            activeTrack.muted
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'bg-stone-800 hover:bg-stone-700 text-stone-200'
                          }`}
                        >
                          {activeTrack.muted ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <span>{activeTrack.muted ? '음소거' : '소리 켬'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="w-full py-6 rounded-xl border border-dashed border-stone-800 flex flex-col items-center justify-center gap-2 text-stone-500 text-xs bg-stone-950/40">
                    <Music className="w-6 h-6 text-stone-600 mb-1" />
                    <span>현재 트랙 {activeTrackIndex + 1}에 로드된 음악이 없습니다.</span>
                    <div className="flex items-center gap-2 mt-1">
                      <button
                        onClick={() => {
                          setTargetUploadTrackIndex(activeTrackIndex);
                          trackFileInputRef.current?.click();
                        }}
                        className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs font-semibold transition-colors"
                      >
                        음악 파일 불러오기
                      </button>
                      <button
                        onClick={() => handleLoadSampleMusic(activeTrackIndex)}
                        className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold transition-colors"
                      >
                        샘플 음악 생성
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Hidden Track File Input for Upload */}
            <input
              ref={trackFileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleAudioFile(f, targetUploadTrackIndex);
                e.target.value = '';
              }}
            />

            {/* 3. 강조된 직관적 핵심 조작 버튼들 */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {/* 자르기 */}
              <button
                onClick={handleSplitAtCurrentPlayhead}
                className="flex items-center justify-center gap-2 px-3.5 py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-stone-950 font-black rounded-2xl shadow-xl transition-all text-xs sm:text-sm min-h-[50px]"
                title="현재 재생 위치를 기준으로 영상 뒷부분을 잘라냅니다"
              >
                <Scissors className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>자르기</span>
              </button>

              {/* 앞부분 지우기 */}
              <button
                onClick={handleCutTrimStart}
                className="flex items-center justify-center gap-2 px-3.5 py-3.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-emerald-300 border-2 border-emerald-500/50 font-extrabold rounded-2xl shadow-md transition-all text-xs sm:text-sm min-h-[50px]"
                title="현재 위치 이전 구간을 삭제하고 현재를 시작점으로 지정"
              >
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>앞부분 지우기</span>
              </button>

              {/* 뒷부분 지우기 */}
              <button
                onClick={handleCutTrimEnd}
                className="flex items-center justify-center gap-2 px-3.5 py-3.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-rose-300 border-2 border-rose-500/50 font-extrabold rounded-2xl shadow-md transition-all text-xs sm:text-sm min-h-[50px]"
                title="현재 위치 이후 구간을 삭제하고 현재를 종료점으로 지정"
              >
                <span>뒷부분 지우기</span>
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              </button>

              {/* 뒷부분 지우기 옆: 작업 완료 ("선택완료를 작업 완료로 변경") */}
              <button
                onClick={handleConfirmTrimSelection}
                className="flex items-center justify-center gap-2 px-3.5 py-3.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-stone-950 font-black rounded-2xl shadow-xl transition-all text-xs sm:text-sm min-h-[50px]"
                title="현재 자른 구간을 확정하고 처음으로 이동"
              >
                <BookmarkCheck className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>작업 완료</span>
              </button>

              {/* 완성 작품 보관함에 저장 (최대 5개) */}
              <button
                onClick={handleSaveToCreations}
                className="flex items-center justify-center gap-2 px-3.5 py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-stone-950 font-black rounded-2xl shadow-xl transition-all text-xs sm:text-sm min-h-[50px] col-span-2 sm:col-span-1"
                title="현재 자른 완성 구간을 하단 보관함(최대 5개)에 보관합니다"
              >
                <Archive className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span>작품 보관 ({savedCreations.length}/5)</span>
              </button>
            </div>
          </div>
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 3: 🎵 노래 삽입 & 멀티 오디오 믹싱 (최대 3개 트랙) */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-music"
          className={`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden ${
            isAccordionOpen('music')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('music')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                isAccordionOpen('music')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }`}>
                <Music className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold text-stone-100">
                    3. 노래 삽입 & 멀티 오디오 믹싱 (최대 3개 트랙)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold border border-amber-500/30">
                    {currentAudioTracks.filter((t) => t.url).length}/3 트랙 음원 로드됨
                  </span>
                  {videoConfig.videoMuted && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[11px] font-bold border border-rose-500/30">
                      원래 소리 음소거
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-400 line-clamp-1">
                  영상 원래 소리와 최대 3개 배경음악/효과음을 자유롭게 믹싱하고 볼륨, 페이드, EQ를 조절합니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 ${
                isAccordionOpen('music')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('music') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 1. 영상 원래 소리 */}
            <div className="bg-stone-950 p-4 rounded-2xl border border-stone-800 flex flex-col gap-3">
              <div className="flex items-center justify-between pb-1 border-b border-stone-800">
                <span className="text-sm font-bold text-sky-400 flex items-center gap-2">
                  <Video className="w-4 h-4" />
                  <span>동영상 원래 소리</span>
                </span>
                <button
                  onClick={() =>
                    setVideoConfig((prev) => ({ ...prev, videoMuted: !prev.videoMuted }))
                  }
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    videoConfig.videoMuted
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {videoConfig.videoMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{videoConfig.videoMuted ? '음소거 됨' : '소리 켬'}</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-stone-400 w-12 font-medium">볼륨</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={videoConfig.videoMuted ? 0 : videoConfig.originalVideoVolume}
                  disabled={videoConfig.videoMuted}
                  onChange={(e) =>
                    setVideoConfig((prev) => ({
                      ...prev,
                      originalVideoVolume: parseInt(e.target.value, 10),
                    }))
                  }
                  className="flex-1 h-3 bg-stone-800 rounded-lg appearance-none cursor-pointer accent-sky-400 disabled:opacity-40"
                />
                <span className="text-xs font-mono text-sky-400 w-12 text-right font-bold">
                  {videoConfig.videoMuted ? '0%' : `${videoConfig.originalVideoVolume}%`}
                </span>
              </div>
            </div>

            {/* 2. 삽입할 3개 멀티 트랙 음악 & 믹싱 */}
            <div className="bg-stone-950 p-4 rounded-2xl border border-stone-800 flex flex-col gap-3 md:col-span-1">
              <div className="flex items-center justify-between pb-1 border-b border-stone-800">
                <span className="text-sm font-bold text-amber-400 flex items-center gap-2">
                  <Disc className="w-4 h-4" />
                  <span>3개 오디오 트랙 믹서</span>
                </span>
                <span className="text-[11px] text-stone-400">동시 재생 믹싱 지원</span>
              </div>

              <div className="space-y-3">
                {currentAudioTracks.map((track, idx) => (
                  <div
                    key={track.id}
                    className={`p-3 rounded-xl border transition-all ${
                      activeTrackIndex === idx
                        ? 'bg-stone-900 border-amber-500/50'
                        : 'bg-stone-900/60 border-stone-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-stone-800/60">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        <span className="text-xs font-bold text-stone-200">
                          트랙 {idx + 1}: {track.name || '비어있음'}
                        </span>
                        {track.url && (
                          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                            {track.naturalDuration.toFixed(1)}s
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateAudioTrack(idx, { muted: !track.muted })}
                          className={`p-1 rounded text-xs font-bold ${
                            track.muted
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-stone-800 text-stone-300 hover:text-white'
                          }`}
                          title="음소거 토글"
                        >
                          {track.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>

                        {track.url && (
                          <button
                            onClick={() => handleClearTrack(idx)}
                            className="p-1 rounded text-stone-400 hover:text-rose-400 hover:bg-stone-800"
                            title="트랙 비우기"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {track.url ? (
                      <div className="pt-2 space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-stone-400 w-10 font-medium">볼륨</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={track.muted ? 0 : track.volume}
                            disabled={track.muted}
                            onChange={(e) =>
                              updateAudioTrack(idx, { volume: parseInt(e.target.value, 10) })
                            }
                            className="flex-1 h-2 bg-stone-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                          />
                          <span className="text-[11px] font-mono text-amber-400 w-10 text-right font-bold">
                            {track.muted ? '0%' : `${track.volume}%`}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-stone-400">
                          <span>
                            구간: {track.startTime.toFixed(1)}s ~ {track.endTime.toFixed(1)}s
                          </span>
                          <span className="font-mono text-amber-300">
                            (길이: {(track.endTime - track.startTime).toFixed(1)}s)
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 pt-2">
                        <button
                          onClick={() => {
                            setTargetUploadTrackIndex(idx);
                            trackFileInputRef.current?.click();
                          }}
                          className="flex-1 py-1.5 px-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Upload className="w-3 h-3 text-amber-400" />
                          <span>음악 파일 올리기</span>
                        </button>
                        <button
                          onClick={() => handleLoadSampleMusic(idx)}
                          className="py-1.5 px-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold transition-all"
                        >
                          ✨ 샘플 생성
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 4: 🎨 영상 보정 & 시네마틱 컬러 필터 */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-style"
          className={`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden ${
            isAccordionOpen('style')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('style')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                isAccordionOpen('style')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }`}>
                <Sliders className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold text-stone-100">
                    4. 영상 보정 & 시네마틱 컬러 필터
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold border border-amber-500/30">
                    필터: {videoConfig.filter === 'none' ? '원본' : videoConfig.filter === 'monochrome' ? '흑백' : videoConfig.filter === 'vintage' ? '빈티지' : videoConfig.filter === 'gold_cinema' ? '골드 시네마' : '쿨 나이트'}
                  </span>
                  <span className="text-[11px] text-stone-400 hidden sm:inline">
                    • 밝기 {videoConfig.brightness}% / 대비 {videoConfig.contrast}%
                  </span>
                </div>
                <p className="text-xs text-stone-400 line-clamp-1">
                  모노크롬, 빈티지, 골드 시네마 등 감성 필터와 밝기/대비/채도 미세 조절을 적용합니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 ${
                isAccordionOpen('style')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('style') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Color Filter Presets */}
            <div className="bg-stone-950 p-4 rounded-2xl border border-stone-800 flex flex-col gap-3">
              <span className="text-sm font-bold text-stone-200">영상 컬러 필터:</span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'none', label: '원본 그대로' },
                    { id: 'monochrome', label: '흑백 필름' },
                    { id: 'vintage', label: '빈티지 감성' },
                    { id: 'gold_cinema', label: '골드 시네마' },
                    { id: 'cool_night', label: '쿨 나이트' },
                  ] as { id: VideoFilterPreset; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setVideoConfig((prev) => ({ ...prev, filter: f.id }))}
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                      videoConfig.filter === f.id
                        ? 'bg-amber-500 text-stone-950 font-black shadow'
                        : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Brightness, Contrast & Vignette */}
            <div className="bg-stone-950 p-4 rounded-2xl border border-stone-800 flex flex-col gap-3">
              <span className="text-sm font-bold text-stone-200">화면 밝기 및 대비:</span>
              <div className="flex items-center gap-3 text-xs">
                <span className="text-stone-400 w-12 font-medium">밝기</span>
                <input
                  type="range"
                  min={50}
                  max={150}
                  value={videoConfig.brightness}
                  onChange={(e) =>
                    setVideoConfig((prev) => ({ ...prev, brightness: parseInt(e.target.value, 10) }))
                  }
                  className="flex-1 h-3 bg-stone-800 rounded-lg accent-amber-500"
                />
                <span className="font-mono text-stone-300 w-10 text-right">{videoConfig.brightness}%</span>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="text-stone-400 w-12 font-medium">대비</span>
                <input
                  type="range"
                  min={50}
                  max={150}
                  value={videoConfig.contrast}
                  onChange={(e) =>
                    setVideoConfig((prev) => ({ ...prev, contrast: parseInt(e.target.value, 10) }))
                  }
                  className="flex-1 h-3 bg-stone-800 rounded-lg accent-amber-500"
                />
                <span className="font-mono text-stone-300 w-10 text-right">{videoConfig.contrast}%</span>
              </div>
            </div>
          </div>
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 5: 📂 완성 작품 보관함 (최대 5개 슬롯 저장 & 내보내기) */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-storage"
          className={`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden ${
            isAccordionOpen('storage')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('storage')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                isAccordionOpen('storage')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }`}>
                <Archive className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold text-stone-100">
                    5. 완성 작품 보관함 (최대 5개 슬롯 저장 & 내보내기)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold border border-amber-500/30">
                    {savedCreations.length} / 5개 보관됨
                  </span>
                </div>
                <p className="text-xs text-stone-400 line-clamp-1">
                  현재 편집한 작품을 슬롯에 안전하게 보관하고 언제든 다시 불러오거나 비디오 파일로 다운로드합니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 ${
                isAccordionOpen('storage')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('storage') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Archive className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-stone-100">
                  완성한 작품 보관함
                </h3>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono font-bold">
                  {savedCreations.length} / 5개 보관됨
                </span>
              </div>
              <p className="text-xs text-stone-400">
                자른 완성 작품을 최대 5개까지 보관해두고, 언제든 다시 불러와 편집하거나 비디오 파일로 저장할 수 있습니다.
              </p>
            </div>
          </div>

          <button
            onClick={handleSaveToCreations}
            disabled={!videoConfig.videoUrl}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-stone-950 font-black rounded-xl text-xs sm:text-sm shadow-md transition-all disabled:opacity-40 min-h-[42px]"
          >
            <Archive className="w-4 h-4 shrink-0" />
            <span>현재 구간을 작품으로 보관하기</span>
          </button>
        </div>

        {/* 5-Slot Storage Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {[0, 1, 2, 3, 4].map((slotIdx) => {
            const item = savedCreations[slotIdx];
            if (item) {
              return (
                <div
                  key={item.id}
                  className="bg-stone-950 rounded-2xl p-3 border border-stone-800 hover:border-amber-500/50 flex flex-col gap-2.5 shadow-lg transition-all group"
                >
                  {/* Thumbnail & Duration */}
                  <div
                    onClick={() => handleLoadSavedCreation(item)}
                    className="relative w-full h-28 bg-stone-900 rounded-xl overflow-hidden cursor-pointer group"
                    title="클릭하여 작업창으로 불러오기"
                  >
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-stone-600">
                        <Film className="w-8 h-8" />
                      </div>
                    )}
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-stone-950/85 text-amber-300 font-bold font-mono text-[10px] border border-amber-500/30">
                      슬롯 #{slotIdx + 1}
                    </span>
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-white font-mono text-xs font-bold">
                      {item.duration.toFixed(1)}초
                    </span>
                  </div>

                  {/* Editable Title */}
                  <div className="flex items-center gap-1.5">
                    <Edit2 className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) => handleRenameSavedCreation(item.id, e.target.value)}
                      className="w-full px-2 py-1 bg-stone-900 border border-stone-800 focus:border-amber-500 rounded-lg text-xs font-bold text-stone-100 focus:outline-none truncate"
                      placeholder="작품 이름"
                    />
                  </div>

                  {/* Time Range Information */}
                  <div className="text-[11px] font-mono text-stone-400 flex items-center justify-between">
                    <span>구간:</span>
                    <span className="text-amber-400 font-bold">
                      {item.trimStart.toFixed(2)}s ~ {item.trimEnd.toFixed(2)}s
                    </span>
                  </div>

                  {/* Action Buttons: [다시 편집], [저장(다운로드)], [삭제] */}
                  <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-stone-800/80">
                    <button
                      onClick={() => handleLoadSavedCreation(item)}
                      className="flex-1 py-1.5 px-2 bg-amber-500/20 hover:bg-amber-500/30 active:scale-95 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1"
                      title="이 작품을 편집창으로 불러오기"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>다시 편집</span>
                    </button>

                    <button
                      onClick={() => handleDownloadSavedCreation(item)}
                      className="py-1.5 px-2 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 rounded-lg text-xs transition-colors flex items-center justify-center"
                      title="비디오 파일로 저장 (다운로드)"
                    >
                      <Download className="w-3.5 h-3.5 text-amber-400" />
                    </button>

                    <button
                      onClick={() => handleDeleteSavedCreation(item.id)}
                      className="py-1.5 px-2 bg-stone-900 hover:bg-rose-950/60 active:scale-95 text-stone-500 hover:text-rose-400 rounded-lg text-xs transition-colors flex items-center justify-center"
                      title="보관함에서 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            }

            // Empty Slot
            return (
              <div
                key={slotIdx}
                onClick={handleSaveToCreations}
                className="bg-stone-950/40 rounded-2xl p-4 border-2 border-dashed border-stone-800 hover:border-amber-500/40 flex flex-col items-center justify-center gap-2.5 text-center min-h-[220px] cursor-pointer transition-colors group"
              >
                <div className="w-10 h-10 rounded-full bg-stone-900 border border-stone-800 flex items-center justify-center text-stone-600 group-hover:text-amber-400 group-hover:border-amber-500/40 transition-colors">
                  <Plus className="w-5 h-5" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-bold text-stone-400 group-hover:text-stone-200">
                    빈 보관 슬롯 #{slotIdx + 1}
                  </span>
                  <span className="text-[11px] text-stone-600">
                    클릭하여 현재 작품 보관
                  </span>
                </div>
              </div>
            );
          })}
        </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
