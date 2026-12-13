export type VideoAspectRatio = 'original' | '9:16' | '16:9' | '1:1';

export type VideoFilterPreset = 'none' | 'monochrome' | 'vintage' | 'gold_cinema' | 'cool_night';

export type AudioEqPreset = 'normal' | 'vocal_boost' | 'bass_boost' | 'warm_mellow';

export type VideoLayoutMode =
  | 'stacked_overlay' // 1번 전체 배경 위에 2번, 3번이 레이어로 겹쳐짐 (기본)
  | 'pip_corners'     // 1번 전체 + 2번 우상단 + 3번 우하단 PIP
  | 'split_vertical'  // 1번 상단, 2번 중단, 3번 하단 3분할
  | 'split_horizontal'// 1번 좌측, 2번 중앙, 3번 우측 3분할
  | 'custom';         // 레이어별 자유 크기/위치/불투명도

export interface VideoTrackLayer {
  id: string; // 'video_1', 'video_2', 'video_3'
  name: string; // '1번 동영상 (제일 밑)', '2번 동영상 (중간)', '3번 동영상 (제일 위)'
  videoUrl: string | null;
  videoFileName: string | null;
  mediaType?: 'video' | 'image'; // 비디오 또는 정적 이미지 지원 ("영상 교체/업로드에 이미지 업로드도 되게 추가")
  naturalDuration: number;
  trimStart: number;
  trimEnd: number;
  volume: number; // 0 to 100
  muted: boolean;
  visible: boolean;
  // Layer Positioning & Dimensions
  zIndex: number; // 1 = 제일 밑, 2 = 중간, 3 = 제일 위
  x: number; // px offset from center (-400 to 400)
  y: number; // px offset from center (-400 to 400)
  scale: number; // 0.15 to 2.0 (overall uniform scale)
  scaleX?: number; // 0.15 to 2.0 (independent horizontal scale)
  scaleY?: number; // 0.15 to 2.0 (independent vertical scale)
  lockAspectRatio?: boolean; // true = keep aspect ratio (default), false = free transform
  opacity: number; // 0.1 to 1.0
  rotation: number; // -180 to 180
  border?: boolean; // add subtle border around overlay
}

export interface TimelineMarker {
  id: string;
  time: number; // timestamp in seconds
  type: 'video' | 'audio';
  label: string; // e.g. "컷 후보 1", "하이라이트", "비트"
  color: 'amber' | 'emerald' | 'rose' | 'sky' | 'purple';
}

export interface AudioTrack {
  id: string;
  name: string;
  url: string;
  naturalDuration: number; // song total length in seconds
  startTime: number; // song start offset in seconds
  endTime: number; // song end offset in seconds
  volume: number; // 0 to 100
  muted: boolean;
  loop?: boolean;
}

export interface Cutscene {
  id: string;
  name: string;
  start: number; // in seconds
  end: number; // in seconds
  duration: number; // in seconds
  thumbnailUrl?: string;
}

export interface SavedClipSegment {
  id: string;
  name: string;
  trimStart: number;
  trimEnd: number;
  duration: number;
  thumbnailUrl?: string;
  type: 'video' | 'audio';
  audioStartTime?: number;
  audioEndTime?: number;
  createdAt: number;
}

export interface SavedCreation {
  id: string;
  title: string;
  videoFileName: string;
  videoUrl: string;
  trimStart: number;
  trimEnd: number;
  duration: number;
  thumbnailUrl?: string;
  createdAt: number;
  configSnapshot: VideoStudioConfig;
}

export interface VideoStudioConfig {
  aspectRatio: VideoAspectRatio;
  fps: number; // 30
  playbackSpeed: number; // 0.5, 0.75, 1.0, 1.25, 1.5, 2.0
  
  // Custom Video File & Frame-Level Trimming ("동영상 자르기 프레임 단위")
  videoUrl: string | null;
  videoFileName: string | null;
  videoNaturalDuration: number; // total video length in seconds
  trimStart: number; // in seconds (precision: 0.001s / frame)
  trimEnd: number; // in seconds (precision: 0.001s / frame)
  videoMuted: boolean; // mute original video audio
  originalVideoVolume: number; // 0 to 100

  // Multi-Video Layering (Up to 3 videos: 1번 제일 밑, 3번 제일 위 레이어 겹침)
  videoLayers?: VideoTrackLayer[];
  activeVideoTrackIndex?: number;
  videoLayoutMode?: VideoLayoutMode;
  
  // Video Adjustments & Color FX
  filter: VideoFilterPreset;
  brightness: number; // 50 to 150 (default 100)
  contrast: number; // 50 to 150 (default 100)
  saturation: number; // 0 to 180 (default 100)
  vignette: number; // 0 to 80 (default 0)
  
  // Inserted Music & Audio Editing ("음악 넣기, 믹싱, 음악 수정기능")
  audioUrl: string | null;
  audioFileName: string | null;
  audioNaturalDuration: number; // total song length in seconds
  audioStartTime: number; // song start offset in seconds
  audioEndTime?: number; // optional custom audio trim end in seconds
  audioLoop?: boolean; // loop audio segment
  audioVolume: number; // 0 to 100 (default 80)
  audioMuted: boolean;
  audioFadeInDuration: number; // 0s to 3s
  audioFadeOutDuration: number; // 0s to 3s
  audioEqPreset: AudioEqPreset; // EQ sound filter
  audioSpeed: number; // 0.8, 1.0, 1.2, 1.5

  // Multi-Track Audio (Up to 3 audio tracks: "음악 3개까지 넣고 편집")
  audioTracks?: AudioTrack[];
  activeAudioTrackIndex?: number;

  // Temporary Markers & Cut Points ("영상 및 노래 자르는 지점 임시 표시")
  markers: TimelineMarker[];

  // Cutscenes for splitting and joining ("컷신 자르고 이어 붙이는 기능")
  cutscenes?: Cutscene[];
  stitchMode?: boolean; // true = play and export all stitched cutscenes in sequence
  
  // Calligraphy Overlay & Mouse Drag Positioning ("동영상의 캘리그라피 마우스로 위치 조정" & "영상에 캘리 그라피 없에기 기능")
  showCalligraphy: boolean; // true: overlay text/stamp, false: pure clean video
  calligraphyScale: number; // 0.4 to 2.2
  calligraphyOffsetX: number; // px offset from center (mouse draggable)
  calligraphyOffsetY: number; // px offset from center (mouse draggable)
  calligraphyRotation: number; // degrees (-90 to 90)
  calligraphyOpacity: number; // 0.2 to 1.0
  calligraphyShadow: boolean;
}

// -------------------------------------------------------------
// AI 자동 자막 스튜디오 타입 정의 ("AI모델 선택, 키 등록, 3개 국어 자막, 위치")
// -------------------------------------------------------------
export type SubtitlePosition =
  | 'bottom-center' // 하단 중앙 (기본)
  | 'bottom-left'   // 하단 좌측
  | 'bottom-right'  // 하단 우측
  | 'top-center'    // 상단 중앙
  | 'top-left'      // 상단 좌측
  | 'top-right'     // 상단 우측
  | 'center';       // 정중앙

export interface SubtitleCue {
  id: string;
  startTime: number; // in seconds
  endTime: number;   // in seconds
  lang1: string;     // 1번 언어 (예: 한국어 - 메인)
  lang2?: string;    // 2번 언어 (예: 중국어 - 번역 1)
  lang3?: string;    // 3번 언어 (예: 영어 - 번역 2)
}

export interface SubtitleStudioConfig {
  videoUrl: string | null;
  videoFileName: string | null;
  videoNaturalDuration: number;
  cues: SubtitleCue[];
  position: SubtitlePosition;
  fontSize: number; // 16 ~ 34
  showLang1: boolean;
  showLang2: boolean;
  showLang3: boolean;
  lang1Name: string; // e.g. '한국어'
  lang2Name: string; // e.g. '중국어 (간체)'
  lang3Name: string; // e.g. '영어'
  bgColor: 'semi-black' | 'black' | 'transparent' | 'amber-tint';
  textColor: string; // '#ffffff', '#fde047', '#38bdf8', etc.
  aiModel: 'gemini-3.8-flash' | 'gemini-3.5-transcribe' | 'gemini-4-argon';
  apiKey: string; // optional custom api key
}

