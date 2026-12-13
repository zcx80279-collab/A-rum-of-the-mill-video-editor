import { CharImageBgMode, CharImageColorMode } from '../utils/imageProcessor';

export type CalligraphyLayout = 'horizontal' | 'vertical_scroll' | 'poster' | 'framed' | 'mobile';

export type CalligraphyFont =
  | 'nanum_brush'
  | 'nanum_pen'
  | 'gowun_batang'
  | 'dokdo'
  | 'gaegu'
  | 'song_myung'
  | 'black_han_sans'
  | 'noto_serif_kr'
  | 'mashan'
  | 'zhimang'
  | 'longcang'
  | 'xiaowei'
  | 'serif';

export type InkType = 'black' | 'white' | 'gold' | 'silver' | 'vermilion' | 'cyan' | 'custom';

export type PaperType = 'transparent' | 'xuan' | 'hanji' | 'obsidian' | 'crimson' | 'night' | 'mist';

export interface SealItem {
  id: string;
  name: string;
  text: string;
  shape: 'square' | 'circle' | 'oval';
  carveType: 'yin' | 'yang'; // yin: white text on red; yang: red text on white
  size: number;
}

export interface SavedCalligraphyWork {
  id: string;
  name: string;
  soloText: string;
  soloOrientation: 'horizontal' | 'vertical';
  isTraditional: boolean;
  font: CalligraphyFont;
  ink: InkType;
  scale: number;
  textRotation: number;
  letterSpacing: number;
  showSeals: boolean;
  customCharImageProcessed?: string | null;
}

export interface ImageLayer {
  id: string;
  name: string;
  src: string;
  x: number; // offset px from center
  y: number; // offset px from center
  width: number;
  height: number;
  scale: number;
  rotation: number; // degrees -180 to 180
  flipX: boolean;
  flipY: boolean;
  opacity: number; // 0 to 1
  visible: boolean;
  brightness?: number; // default 100
  contrast?: number; // default 100
  saturation?: number; // default 100
  blur?: number; // default 0
}

export interface DrawingPoint {
  x: number;
  y: number;
}

export interface DrawingStroke {
  id: string;
  points: DrawingPoint[];
  color: string;
  size: number;
  opacity: number;
  isEraser: boolean;
}

export type CanvasAspectPreset = 'original' | '1:1' | '4:3' | '16:9' | '9:16' | '3:4' | 'custom';

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CalligraphyConfig {
  displayMode: 'combined' | 'solo';
  soloText: string;
  soloOrientation: 'horizontal' | 'vertical';
  titleHanja: string;
  titleHangul: string;
  nameHanja: string;
  nameHangul: string;
  isTraditional: boolean;
  showHangul: boolean;
  showPinyin: boolean;
  pinyinText: string;
  subDedication: string;
  font: CalligraphyFont;
  ink: InkType;
  paper: PaperType;
  layout: CalligraphyLayout;
  showSeals: boolean;
  activeSeals: string[];
  inkBleed: boolean;
  goldDust: boolean;
  borderOrnament: boolean;

  // Dedicated Calligraphy Layer Toggle ("캘리그라피 메뉴를 따로 만들어서 그걸 눌러 캘리그라피를 생성 할시에만 등장")
  hasCalligraphy?: boolean;

  // Text Calligraphy Transform & Position
  showTextLayer?: boolean;
  scale: number; // 0.3 to 2.5
  textOffsetX?: number; // px offset from center
  textOffsetY?: number; // px offset from center
  textRotation?: number; // degrees (-180 to 180)
  letterSpacing?: number; // em (0 to 0.5)
  textOpacity?: number; // 0.1 to 1
  textShadow?: boolean;

  // Imported Character / Calligraphy Image Layer ("원하는 글자 이미지 불러오기")
  customCharImageRaw?: string | null;
  customCharImageProcessed?: string | null;
  charImgBgMode?: CharImageBgMode;
  charImgThreshold?: number;
  charImgColorMode?: CharImageColorMode;
  charImgContrast?: number;
  charImgInvert?: boolean;
  charImgOffsetX?: number;
  charImgOffsetY?: number;
  charImgScale?: number;
  charImgRotation?: number;
  charImgOpacity?: number;

  // Custom Color Selection & User Presets ("원하는 색 선택해서 프리셋으로 만들기")
  customColor?: string; // hex code e.g. '#FFD700'
  customColorPresets?: string[]; // array of hex codes saved by user

  // Text Background: Transparent or Custom Photo ("글자 배경은 투명 아님 원하는 이미지")
  bgType?: 'transparent' | 'image';

  // Base Photo Editing & Adjustments
  bgImage?: string | null;
  bgBrightness?: number; // 30 to 180, default 100
  bgContrast?: number; // 50 to 180, default 100
  bgSaturation?: number; // 0 to 200, default 100
  bgBlur?: number; // 0 to 20, default 0
  bgDarkOverlay?: number; // 0 to 85, default 0
  bgScale?: number; // 0.5 to 2.5, default 1
  bgFlipX?: boolean;
  bgFlipY?: boolean;
  photoFilter?: 'none' | 'monochrome' | 'vintage' | 'warm' | 'cool' | 'cinematic';
  photoRotation?: number; // -180 to 180 or 0, 90, 180, 270
  photoAspectRatio?: 'original' | '1:1' | '16:9' | '9:16' | '4:5';

  // Canvas Dimension Adjustments (원본 크기 포함)
  canvasPreset?: CanvasAspectPreset;
  canvasWidth?: number; // default 1080
  canvasHeight?: number; // default 1080
  canvasOriginalWidth?: number;
  canvasOriginalHeight?: number;

  // Multiple Image Layers & Compositing ("이미지 여러개 불러와 수정및 합성 기능 추가")
  imageLayers?: ImageLayer[];
  selectedLayerId?: string | null;

  // Drawing & Eraser Stuffs ("간단한 지우개나 그리기")
  drawingStrokes?: DrawingStroke[];
  isDrawingMode?: boolean;
  drawingTool?: 'brush' | 'eraser';
  brushColor?: string;
  brushSize?: number;
  brushOpacity?: number;
  eraserSize?: number;

  // Crop State ("자르기")
  isCropping?: boolean;
  cropRect?: CropRect | null;

  // Active Tool Mode
  activePhotoTool?: 'transform' | 'crop' | 'draw' | 'layers' | 'calligraphy';

  // Draggable Seal Offset
  sealOffsetX?: number;
  sealOffsetY?: number;
}

export interface PresetStyle {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  config: Partial<CalligraphyConfig>;
  badge: string;
}

