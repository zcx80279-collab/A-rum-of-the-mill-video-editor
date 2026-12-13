import React, { useRef, useState, useEffect } from 'react';
import {
  CalligraphyConfig,
  CalligraphyFont,
  InkType,
  CanvasAspectPreset,
  ImageLayer,
} from '../types/calligraphy';
import { FONT_OPTIONS, INK_OPTIONS, AVAILABLE_SEALS } from '../data/presets';
import {
  Image,
  Upload,
  Trash2,
  Sliders,
  Type,
  Palette,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Sparkles,
  Plus,
  Check,
  Eye,
  EyeOff,
  Crop,
  Layers,
  Edit3,
  Eraser,
  Undo2,
  Redo2,
  Maximize2,
  Copy,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';

interface StudioControlsProps {
  uploadInputRef?: React.RefObject<HTMLInputElement | null>;
  config: CalligraphyConfig;
  onChange: (updates: Partial<CalligraphyConfig>) => void;
}

const DEFAULT_COLOR_PRESETS = [
  '#F59E0B', // 황실 금박
  '#FFFFFF', // 순백 백묵
  '#1C1917', // 송연 농묵
  '#EF4444', // 주홍 진사
  '#06B6D4', // 비색 청록
  '#CBD5E1', // 백은 실버
  '#F43F5E', // 로즈 핑크
  '#A855F7', // 라벤더 보라
  '#10B981', // 에메랄드 그린
];

type StudioTab = 'photo' | 'canvas_size' | 'crop' | 'draw' | 'layers' | 'calligraphy';

export const StudioControls: React.FC<StudioControlsProps> = ({ config, onChange, uploadInputRef }) => {
  const internalPhotoInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = uploadInputRef || internalPhotoInputRef;
  const addLayerInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<StudioTab>('photo');

  // Custom Color Presets (persisted in localStorage)
  const [customPresets, setCustomPresets] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('user_calligraphy_color_presets_v1');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_COLOR_PRESETS;
  });

  const [activeColor, setActiveColor] = useState<string>(config.customColor || '#F59E0B');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('user_calligraphy_color_presets_v1', JSON.stringify(customPresets));
    } catch {
      // ignore
    }
  }, [customPresets]);

  const handleAddCustomColorPreset = () => {
    const hex = activeColor.toUpperCase();
    if (!customPresets.includes(hex)) {
      const updated = [hex, ...customPresets].slice(0, 16);
      setCustomPresets(updated);
      setSaveSuccessMsg(`${hex} 색상이 프리셋에 저장되었습니다!`);
      setTimeout(() => setSaveSuccessMsg(null), 2000);
    } else {
      setSaveSuccessMsg(`이미 저장된 색상입니다.`);
      setTimeout(() => setSaveSuccessMsg(null), 1500);
    }
  };

  const handleRemoveColorPreset = (hexToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = customPresets.filter((c) => c.toUpperCase() !== hexToRemove.toUpperCase());
    setCustomPresets(updated);
  };

  const handlePickColor = (hex: string) => {
    setActiveColor(hex);
    onChange({
      ink: 'custom',
      customColor: hex,
    });
  };

  // Base Photo Upload Handler
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        const img = new window.Image();
        img.onload = () => {
          onChange({
            bgImage: result,
            bgType: 'image',
            paper: 'transparent',
            canvasOriginalWidth: img.naturalWidth || 1920,
            canvasOriginalHeight: img.naturalHeight || 1080,
            bgBrightness: 100,
            bgContrast: 100,
            bgSaturation: 100,
            bgBlur: 0,
            photoRotation: 0,
            bgFlipX: false,
            bgFlipY: false,
          });
        };
        img.src = result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Add Multi-image Layer Upload Handler
  const handleAddLayerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        const img = new window.Image();
        img.onload = () => {
          const newId = `layer_${Date.now()}`;
          const newLayer: ImageLayer = {
            id: newId,
            name: `이미지 ${(config.imageLayers?.length || 0) + 1}`,
            src: result,
            x: 0,
            y: 0,
            width: Math.min(img.naturalWidth || 320, 480),
            height: Math.min(img.naturalHeight || 320, 480),
            scale: 1,
            rotation: 0,
            flipX: false,
            flipY: false,
            opacity: 1,
            visible: true,
          };
          onChange({
            imageLayers: [...(config.imageLayers || []), newLayer],
            selectedLayerId: newId,
          });
        };
        img.src = result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Canvas Aspect Presets
  const applyCanvasPreset = (preset: CanvasAspectPreset) => {
    let w = 1080;
    let h = 1080;
    if (preset === 'original') {
      w = config.canvasOriginalWidth || 1920;
      h = config.canvasOriginalHeight || 1080;
    } else if (preset === '1:1') {
      w = 1080;
      h = 1080;
    } else if (preset === '4:3') {
      w = 1440;
      h = 1080;
    } else if (preset === '16:9') {
      w = 1920;
      h = 1080;
    } else if (preset === '9:16') {
      w = 1080;
      h = 1920;
    } else if (preset === '3:4') {
      w = 1080;
      h = 1440;
    }
    onChange({
      canvasPreset: preset,
      canvasWidth: w,
      canvasHeight: h,
    });
  };

  // Layer ordering & actions
  const moveLayer = (id: string, direction: 'up' | 'down') => {
    const layers = [...(config.imageLayers || [])];
    const index = layers.findIndex((l) => l.id === id);
    if (index === -1) return;
    const targetIndex = direction === 'up' ? index + 1 : index - 1;
    if (targetIndex < 0 || targetIndex >= layers.length) return;
    const [removed] = layers.splice(index, 1);
    layers.splice(targetIndex, 0, removed);
    onChange({ imageLayers: layers });
  };

  const duplicateLayer = (layer: ImageLayer) => {
    const clone: ImageLayer = {
      ...layer,
      id: `layer_${Date.now()}`,
      name: `${layer.name} (복사본)`,
      x: (layer.x || 0) + 20,
      y: (layer.y || 0) + 20,
    };
    onChange({
      imageLayers: [...(config.imageLayers || []), clone],
      selectedLayerId: clone.id,
    });
  };

  const deleteLayer = (id: string) => {
    const updated = (config.imageLayers || []).filter((l) => l.id !== id);
    onChange({
      imageLayers: updated,
      selectedLayerId: config.selectedLayerId === id ? null : config.selectedLayerId,
    });
  };

  const isTransparentBg = config.bgType === 'transparent' || (!config.bgImage && config.paper === 'transparent');

  return (
    <div className="w-full bg-stone-900/85 border border-stone-800 rounded-2xl p-4 sm:p-6 backdrop-blur-md space-y-6 shadow-xl">
      {/* Hidden inputs */}
      <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
      <input ref={addLayerInputRef} type="file" accept="image/*" className="hidden" onChange={handleAddLayerUpload} />

      {/* ============================================================== */}
      {/* CATEGORY TAB BAR */}
      {/* ============================================================== */}
      <div className="photo-tool-tabs grid grid-cols-2 gap-2 pb-4 border-b border-stone-800">
        {[
          { id: 'photo', label: '사진 조절', icon: Image },
          { id: 'canvas_size', label: '사진 틀 크기', icon: Maximize2 },
          { id: 'crop', label: '자르기', icon: Crop },
          { id: 'draw', label: '그리기 · 지우개', icon: Edit3 },
          {
            id: 'layers',
            label: `사진 겹치기 (${(config.imageLayers?.length || 0) + (config.hasCalligraphy ? 1 : 0) + (config.bgImage ? 1 : 0)})`,
            icon: Layers,
          },
          {
            id: 'calligraphy',
            label: config.hasCalligraphy ? '글씨 꾸미기 ✓' : '글씨 넣기',
            icon: Type,
            badge: config.hasCalligraphy ? 'ON' : undefined,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            aria-pressed={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id as StudioTab);
              if (tab.id === 'crop') onChange({ activePhotoTool: 'crop', isCropping: true, isDrawingMode: false });
              if (tab.id === 'draw') onChange({ activePhotoTool: 'draw', isDrawingMode: true, isCropping: false });
              if (tab.id === 'photo') onChange({ activePhotoTool: 'transform', isCropping: false, isDrawingMode: false });
              if (tab.id === 'calligraphy') onChange({ activePhotoTool: config.hasCalligraphy ? 'calligraphy' : 'transform', isDrawingMode: false, isCropping: false });
              if (tab.id === 'canvas_size' || tab.id === 'layers') onChange({ activePhotoTool: 'transform', isDrawingMode: false, isCropping: false });
            }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'bg-amber-500 text-stone-950 shadow-md ring-1 ring-amber-400'
                : 'bg-stone-950/70 text-stone-400 hover:text-stone-200 hover:bg-stone-800 border border-stone-800/80'
            }`}
          >
            <tab.icon aria-hidden="true" />
            <span>{tab.label}</span>
            {tab.badge && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-stone-950 text-amber-300 font-black">
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ============================================================== */}
      {/* TAB 1: 사진 조절 (이동, 회전, 반전, 보정 및 필터) */}
      {/* ============================================================== */}
      {activeTab === 'photo' && (
        <div className="space-y-5 animate-in fade-in">
          {/* Background Photo Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-200">배경 설정:</span>
              <span className="text-xs text-stone-500">투명 배경 또는 원하는 사진 업로드</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => onChange({ bgType: 'transparent', paper: 'transparent', bgImage: null })}
                className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                  isTransparentBg
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300 shadow'
                    : 'border-stone-800 bg-stone-950/60 text-stone-400'
                }`}
              >
                <div className="w-4 h-4 rounded bg-transparent-grid border border-stone-600" />
                <span>투명 배경 (기본)</span>
              </button>

              <button
                onClick={() => {
                  onChange({ bgType: 'image' });
                  if (!config.bgImage) photoInputRef.current?.click();
                }}
                className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                  !isTransparentBg && config.bgImage
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300 shadow'
                    : 'border-stone-800 bg-stone-950/60 text-stone-400'
                }`}
              >
                <Upload className="w-4 h-4 text-amber-400" />
                <span>{config.bgImage ? '사진 변경하기' : '사진 파일 불러오기'}</span>
              </button>
            </div>
          </div>

          {/* Transform: Rotate & Flip */}
          <div className="p-4 rounded-xl bg-stone-950/80 border border-stone-800 space-y-3">
            <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <RotateCw className="w-3.5 h-3.5" /> 사진 회전 및 반전
            </span>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => {
                  const nextRot = ((config.photoRotation || 0) + 90) % 360;
                  onChange({ photoRotation: nextRot });
                }}
                className="flex items-center gap-1.5 px-3 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 rounded-lg text-xs font-semibold"
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                <span>시계 90° ({config.photoRotation || 0}°)</span>
              </button>

              <button
                onClick={() => {
                  const nextRot = ((config.photoRotation || 0) - 90 + 360) % 360;
                  onChange({ photoRotation: nextRot });
                }}
                className="flex items-center gap-1.5 px-3 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-200 rounded-lg text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>반시계 90°</span>
              </button>

              <button
                onClick={() => onChange({ bgFlipX: !config.bgFlipX })}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border ${
                  config.bgFlipX
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-stone-700 bg-stone-900 text-stone-200'
                }`}
              >
                <FlipHorizontal className="w-3.5 h-3.5 text-amber-400" />
                <span>좌우 반전</span>
              </button>

              <button
                onClick={() => onChange({ bgFlipY: !config.bgFlipY })}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border ${
                  config.bgFlipY
                    ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                    : 'border-stone-700 bg-stone-900 text-stone-200'
                }`}
              >
                <FlipVertical className="w-3.5 h-3.5 text-amber-400" />
                <span>상하 반전</span>
              </button>

              <button
                onClick={() => onChange({ photoRotation: 0, bgFlipX: false, bgFlipY: false })}
                className="px-2.5 py-2 text-xs text-stone-400 hover:text-stone-200 ml-auto"
              >
                회전·반전 초기화
              </button>
            </div>

            {/* Fine Angle Slider */}
            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-[11px] text-stone-400">
                <span>미세 각도 조절:</span>
                <span className="font-mono text-amber-400">{config.photoRotation || 0}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                value={config.photoRotation || 0}
                onChange={(e) => onChange({ photoRotation: parseInt(e.target.value, 10) })}
                className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
              />
            </div>
          </div>

          {/* Adjustments: Brightness, Contrast, Saturation, Blur */}
          {config.bgImage && (
            <div className="p-4 rounded-xl bg-stone-950/80 border border-stone-800 space-y-4">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" /> 색조 보정 및 필터
              </span>

              {/* Filter Presets */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {[
                  { id: 'none', label: '원본', b: 100, c: 100, s: 100 },
                  { id: 'monochrome', label: '흑백', b: 100, c: 120, s: 0 },
                  { id: 'vintage', label: '빈티지', b: 105, c: 110, s: 70 },
                  { id: 'warm', label: '따뜻한 톤', b: 105, c: 100, s: 130 },
                  { id: 'cool', label: '쿨톤', b: 100, c: 115, s: 110 },
                  { id: 'cinematic', label: '시네마틱', b: 95, c: 135, s: 90 },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() =>
                      onChange({
                        photoFilter: f.id as any,
                        bgBrightness: f.b,
                        bgContrast: f.c,
                        bgSaturation: f.s,
                      })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                      (config.photoFilter || 'none') === f.id
                        ? 'bg-amber-500 text-stone-950 font-bold'
                        : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-stone-400">
                    <span>밝기</span>
                    <span className="font-mono text-amber-400">{config.bgBrightness ?? 100}%</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={160}
                    value={config.bgBrightness ?? 100}
                    onChange={(e) => onChange({ bgBrightness: Number(e.target.value) })}
                    className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-stone-400">
                    <span>대비</span>
                    <span className="font-mono text-amber-400">{config.bgContrast ?? 100}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={160}
                    value={config.bgContrast ?? 100}
                    onChange={(e) => onChange({ bgContrast: Number(e.target.value) })}
                    className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-stone-400">
                    <span>채도</span>
                    <span className="font-mono text-amber-400">{config.bgSaturation ?? 100}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    value={config.bgSaturation ?? 100}
                    onChange={(e) => onChange({ bgSaturation: Number(e.target.value) })}
                    className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-stone-400">
                    <span>흐림(블러)</span>
                    <span className="font-mono text-amber-400">{config.bgBlur ?? 0}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    value={config.bgBlur ?? 0}
                    onChange={(e) => onChange({ bgBlur: Number(e.target.value) })}
                    className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: 사진 틀 크기 조정 (원본크기 포함, 1:1, 4:3, 16:9, 9:16 등) */}
      {/* ============================================================== */}
      {activeTab === 'canvas_size' && (
        <div className="space-y-5 animate-in fade-in">
          <div className="flex items-center justify-between border-b border-stone-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-stone-100">캔버스 기본 크기 & 비율 설정</h3>
              <p className="text-xs text-stone-400">원본 사진 크기에 맞추거나 SNS 규격 프리셋을 선택하세요.</p>
            </div>
            <div className="text-xs font-mono font-bold text-amber-400 bg-stone-950 px-3 py-1.5 rounded-lg border border-stone-800">
              현재: {config.canvasWidth || 1080} × {config.canvasHeight || 1080} px
            </div>
          </div>

          {/* Preset Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {[
              {
                id: 'original',
                label: '원본 크기',
                sub: `${config.canvasOriginalWidth || 1920}×${config.canvasOriginalHeight || 1080}`,
              },
              { id: '1:1', label: '1:1 정사각형', sub: '1080 × 1080' },
              { id: '4:3', label: '4:3 일반 사진', sub: '1440 × 1080' },
              { id: '16:9', label: '16:9 와이드', sub: '1920 × 1080' },
              { id: '9:16', label: '9:16 숏츠/릴스', sub: '1080 × 1920' },
              { id: '3:4', label: '3:4 인물 세로', sub: '1080 × 1440' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => applyCanvasPreset(p.id as CanvasAspectPreset)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  (config.canvasPreset || '1:1') === p.id
                    ? 'border-amber-400 bg-amber-500/15 text-stone-100 ring-1 ring-amber-400'
                    : 'border-stone-800 bg-stone-950/70 text-stone-400 hover:border-stone-700 hover:text-stone-200'
                }`}
              >
                <div className="text-xs font-bold text-stone-200">{p.label}</div>
                <div className="text-[11px] font-mono text-amber-400/90 mt-1">{p.sub}</div>
              </button>
            ))}
          </div>

          {/* Direct Width & Height Input */}
          <div className="p-4 rounded-xl bg-stone-950/80 border border-stone-800 space-y-3">
            <span className="text-xs font-bold text-stone-200">직접 크기 입력 (가로 × 세로 픽셀)</span>
            <div className="flex items-center gap-3">
              <div className="flex-1 space-y-1">
                <label className="text-[11px] text-stone-400">너비 (Width, px)</label>
                <input
                  type="number"
                  min={300}
                  max={4000}
                  value={config.canvasWidth || 1080}
                  onChange={(e) =>
                    onChange({
                      canvasWidth: Math.max(200, parseInt(e.target.value, 10) || 1080),
                      canvasPreset: 'custom',
                    })
                  }
                  className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-xs font-mono font-bold text-stone-100"
                />
              </div>

              <span className="text-stone-500 pt-5">×</span>

              <div className="flex-1 space-y-1">
                <label className="text-[11px] text-stone-400">높이 (Height, px)</label>
                <input
                  type="number"
                  min={300}
                  max={4000}
                  value={config.canvasHeight || 1080}
                  onChange={(e) =>
                    onChange({
                      canvasHeight: Math.max(200, parseInt(e.target.value, 10) || 1080),
                      canvasPreset: 'custom',
                    })
                  }
                  className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-xs font-mono font-bold text-stone-100"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: ✂️ 사진 자르기 (Crop) */}
      {/* ============================================================== */}
      {activeTab === 'crop' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between border-b border-stone-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-stone-100">사진 자르기 (Crop)</h3>
              <p className="text-xs text-stone-400">
                위 캔버스에서 노란 점선 프레임을 드래그하거나 모서리를 잡고 조절한 뒤 '자르기 적용'을 누르세요.
              </p>
            </div>
            <button
              onClick={() => onChange({ isCropping: true, activePhotoTool: 'crop' })}
              className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg text-xs font-bold"
            >
              자르기 모드 시작
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: '자유 자르기', w: 400, h: 300 },
              { label: '1:1 정사각형', w: 360, h: 360 },
              { label: '4:3 표준', w: 400, h: 300 },
              { label: '16:9 와이드', w: 440, h: 248 },
              { label: '9:16 숏츠/릴스', w: 248, h: 440 },
            ].map((preset) => (
              <button
                key={preset.label}
                onClick={() => {
                  onChange({
                    activePhotoTool: 'crop',
                    isCropping: true,
                    canvasWidth: preset.w * 3,
                    canvasHeight: preset.h * 3,
                  });
                }}
                className="p-3 bg-stone-950 border border-stone-800 hover:border-amber-400 rounded-xl text-center text-xs font-bold text-stone-200 transition-all"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: 그리기 · 지우개 (Draw & Eraser) */}
      {/* ============================================================== */}
      {activeTab === 'draw' && (
        <div className="space-y-5 animate-in fade-in">
          <div className="flex items-center justify-between border-b border-stone-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-stone-100">그리기 및 지우개</h3>
              <p className="text-xs text-stone-400">마우스나 터치로 사진 위에 자유롭게 그리거나 투명하게 지울 수 있습니다.</p>
            </div>
            <button
              onClick={() => onChange({ drawingStrokes: [] })}
              className="px-3 py-1.5 bg-stone-800 hover:bg-rose-500/20 text-stone-300 hover:text-rose-300 rounded-lg text-xs font-semibold transition-colors"
            >
              전체 지우기
            </button>
          </div>

          {/* Tool Mode: Brush vs Eraser */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onChange({ drawingTool: 'brush', activePhotoTool: 'draw', isDrawingMode: true })}
              className={`p-3.5 rounded-xl border-2 flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                config.drawingTool !== 'eraser'
                  ? 'border-amber-400 bg-amber-500/15 text-amber-300 shadow'
                  : 'border-stone-800 bg-stone-950 text-stone-400'
              }`}
            >
              <Edit3 className="w-4 h-4" />
              <span>브러시(펜) 모드</span>
            </button>

            <button
              onClick={() => onChange({ drawingTool: 'eraser', activePhotoTool: 'draw', isDrawingMode: true })}
              className={`p-3.5 rounded-xl border-2 flex items-center justify-center gap-2 text-xs font-bold transition-all ${
                config.drawingTool === 'eraser'
                  ? 'border-amber-400 bg-amber-500/15 text-amber-300 shadow'
                  : 'border-stone-800 bg-stone-950 text-stone-400'
              }`}
            >
              <Eraser className="w-4 h-4" />
              <span>지우개 모드</span>
            </button>
          </div>

          {/* Brush Color & Thickness */}
          {config.drawingTool !== 'eraser' ? (
            <div className="p-4 rounded-xl bg-stone-950/80 border border-stone-800 space-y-4">
              <span className="text-xs font-bold text-amber-300">브러시 색상 및 굵기 설정</span>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="color"
                  value={config.brushColor || '#F59E0B'}
                  onChange={(e) => onChange({ brushColor: e.target.value })}
                  className="w-10 h-10 rounded-xl cursor-pointer border border-stone-700 bg-transparent p-0.5"
                />
                <div className="flex items-center gap-1.5 flex-wrap">
                  {DEFAULT_COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => onChange({ brushColor: hex })}
                      style={{ backgroundColor: hex }}
                      className={`w-7 h-7 rounded-lg border-2 transition-transform hover:scale-110 ${
                        config.brushColor?.toUpperCase() === hex.toUpperCase() ? 'border-amber-400 scale-105' : 'border-stone-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-stone-400">
                  <span>선 굵기</span>
                  <span className="font-mono text-amber-400">{config.brushSize || 6}px</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={48}
                  value={config.brushSize || 6}
                  onChange={(e) => onChange({ brushSize: Number(e.target.value) })}
                  className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-stone-950/80 border border-stone-800 space-y-2">
              <div className="flex justify-between text-[11px] text-stone-400">
                <span>지우개 크기</span>
                <span className="font-mono text-amber-400">{config.eraserSize || 24}px</span>
              </div>
              <input
                type="range"
                min={4}
                max={64}
                value={config.eraserSize || 24}
                onChange={(e) => onChange({ eraserSize: Number(e.target.value) })}
                className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
              />
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 5: 📚 레이어 & 다중 이미지 합성 (Layers & Multi-Image) */}
      {/* ============================================================== */}
      {activeTab === 'layers' && (
        <div className="space-y-5 animate-in fade-in">
          <div className="flex items-center justify-between border-b border-stone-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-stone-100">레이어 & 다중 이미지 합성</h3>
              <p className="text-xs text-stone-400">여러 이미지를 추가하여 원하는 순서와 크기로 합성하세요.</p>
            </div>
            <button
              onClick={() => addLayerInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-lg text-xs font-bold shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>새 이미지 추가</span>
            </button>
          </div>

          {/* Layer List Stack */}
          <div className="space-y-2">
            {/* Calligraphy Layer (if generated) */}
            {config.hasCalligraphy && (
              <div className="p-3 bg-stone-950 border border-amber-500/40 rounded-xl flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs">
                    ✍️
                  </div>
                  <div>
                    <div className="text-xs font-bold text-stone-200">캘리그라피 텍스트 레이어</div>
                    <div className="text-[10px] text-amber-300">내용: "{config.soloText || '奉上'}"</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onChange({ showTextLayer: config.showTextLayer === false ? true : false })}
                    className="p-1.5 rounded-lg bg-stone-900 text-stone-300 hover:text-stone-100"
                    title={config.showTextLayer !== false ? '숨기기' : '보이기'}
                  >
                    {config.showTextLayer !== false ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 text-stone-500" />}
                  </button>
                  <button
                    onClick={() => onChange({ hasCalligraphy: false })}
                    className="p-1.5 rounded-lg bg-stone-900 text-stone-400 hover:text-rose-400"
                    title="캘리그라피 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Imported Multiple Image Layers */}
            {(config.imageLayers || []).map((layer, idx) => (
              <div
                key={layer.id}
                onClick={() => onChange({ selectedLayerId: layer.id })}
                className={`p-3 bg-stone-950 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                  config.selectedLayerId === layer.id ? 'border-amber-400 ring-1 ring-amber-400/50' : 'border-stone-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <img src={layer.src} alt={layer.name} className="w-9 h-9 object-cover rounded-lg border border-stone-800" />
                  <div>
                    <div className="text-xs font-bold text-stone-200">{layer.name}</div>
                    <div className="text-[10px] text-stone-500">
                      불투명도: {Math.round((layer.opacity ?? 1) * 100)}% | 회전: {layer.rotation || 0}°
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {/* Move Up/Down in Stack */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      moveLayer(layer.id, 'up');
                    }}
                    className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300"
                    title="위로 이동"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      moveLayer(layer.id, 'down');
                    }}
                    className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300"
                    title="아래로 이동"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  {/* Toggle Visibility */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const updated = (config.imageLayers || []).map((l) =>
                        l.id === layer.id ? { ...l, visible: l.visible === false ? true : false } : l
                      );
                      onChange({ imageLayers: updated });
                    }}
                    className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300"
                  >
                    {layer.visible !== false ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 text-stone-500" />}
                  </button>

                  {/* Duplicate */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      duplicateLayer(layer);
                    }}
                    className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300"
                    title="레이어 복제"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  {/* Delete */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteLayer(layer.id);
                    }}
                    className="p-1.5 rounded-lg bg-stone-900 hover:bg-rose-500/20 text-rose-300"
                    title="레이어 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {/* Base Background Photo */}
            {config.bgImage && (
              <div className="p-3 bg-stone-950/60 border border-stone-800 rounded-xl flex items-center justify-between gap-3 text-stone-400">
                <div className="flex items-center gap-2">
                  <img src={config.bgImage} alt="배경 사진" className="w-8 h-8 object-cover rounded-lg border border-stone-800" />
                  <div>
                    <div className="text-xs font-bold text-stone-300">기본 배경 사진 (Base)</div>
                    <div className="text-[10px] text-stone-500">최하단 고정 배경</div>
                  </div>
                </div>
                <button
                  onClick={() => onChange({ bgImage: null, bgType: 'transparent' })}
                  className="p-1.5 rounded-lg bg-stone-900 text-stone-400 hover:text-rose-400"
                  title="배경 사진 제거"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 6: 글씨 넣기 (오직 생성할 시에만 상세 메뉴 등장!) */}
      {/* ============================================================== */}
      {activeTab === 'calligraphy' && (
        <div className="space-y-6 animate-in fade-in">
          {/* IF CALLIGRAPHY IS NOT YET GENERATED */}
          {!config.hasCalligraphy ? (
            <div className="p-8 text-center bg-stone-950/80 border border-stone-800 rounded-2xl space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                <Type className="w-7 h-7 text-amber-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-stone-100">사진에 글씨를 넣어 볼까요?</h3>
                <p className="text-xs text-stone-400 max-w-md mx-auto">
                  버튼을 누르면 서예·손글씨 캘리그라피가 사진 위에 생성되며, 위치·크기·한글 서체·원하는 색상 등을 자유롭게
                  조정할 수 있는 전용 메뉴가 나타납니다.
                </p>
              </div>
              <button
                onClick={() => {
                  onChange({
                    hasCalligraphy: true,
                    showTextLayer: true,
                    activePhotoTool: 'calligraphy',
                    soloText: config.soloText || '奉上',
                  });
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-black text-sm shadow-lg transition-transform active:scale-95"
              >
                <Sparkles className="w-4 h-4" />
                <span>캘리그라피 텍스트 생성하기</span>
              </button>
            </div>
          ) : (
            /* IF CALLIGRAPHY IS ACTIVE, DISPLAY FULL MENU */
            <div className="space-y-6">
              {/* Header with Close/Delete */}
              <div className="flex items-center justify-between border-b border-stone-800 pb-3">
                <div className="flex items-center gap-2">
                  <Type className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-bold text-stone-100">글씨 모양 · 위치 · 크기 · 색상</h3>
                </div>
                <button
                  onClick={() => onChange({ hasCalligraphy: false, activePhotoTool: 'transform' })}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-rose-500/20 text-stone-300 hover:text-rose-300 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>캘리그라피 삭제</span>
                </button>
              </div>

              {/* Text Input & Direction */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-stone-400 font-semibold">글씨 내용 입력</label>
                  <input
                    type="text"
                    value={config.soloText}
                    onChange={(e) => onChange({ soloText: e.target.value })}
                    placeholder="예: 奉上, 劉宇寧, 행복한 하루, 사랑"
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-stone-100 font-bold text-sm focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-stone-400 font-semibold">글자 방향</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => onChange({ soloOrientation: 'horizontal' })}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                        config.soloOrientation === 'horizontal'
                          ? 'bg-amber-500 text-stone-950 shadow-sm'
                          : 'bg-stone-950 text-stone-400 hover:text-stone-200 border border-stone-800'
                      }`}
                    >
                      가로쓰기
                    </button>
                    <button
                      onClick={() => onChange({ soloOrientation: 'vertical' })}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                        config.soloOrientation === 'vertical'
                          ? 'bg-amber-500 text-stone-950 shadow-sm'
                          : 'bg-stone-950 text-stone-400 hover:text-stone-200 border border-stone-800'
                      }`}
                    >
                      세로쓰기
                    </button>
                  </div>
                </div>
              </div>

              {/* Korean & Asian Calligraphy Fonts */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-stone-300">서예 및 한글 필체 선택 (13종)</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {FONT_OPTIONS.map((font) => (
                    <button
                      key={font.id}
                      onClick={() => onChange({ font: font.id as CalligraphyFont })}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        config.font === font.id
                          ? 'border-amber-400 bg-amber-500/10 text-stone-100 shadow-md ring-1 ring-amber-400/50'
                          : 'border-stone-800 bg-stone-950/60 text-stone-400 hover:border-stone-700 hover:text-stone-200'
                      }`}
                    >
                      <div className="text-xs font-bold text-stone-200 truncate">{font.name.split(' (')[0]}</div>
                      <div className="text-[10px] text-amber-400/80 mt-0.5 truncate">{font.hanjaName}</div>
                      <p className="text-[10px] text-stone-500 mt-1 line-clamp-1">{font.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Text Scale, Spacing, Rotation, Shadow */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-xl bg-stone-950/50 border border-stone-800">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-stone-400">
                    <span>글자 크기</span>
                    <span className="font-mono text-amber-400">{Math.round((config.scale || 1) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={2.4}
                    step={0.05}
                    value={config.scale || 1}
                    onChange={(e) => onChange({ scale: parseFloat(e.target.value) })}
                    className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-stone-400">
                    <span>글자 회전</span>
                    <span className="font-mono text-amber-400">{config.textRotation || 0}°</span>
                  </div>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    value={config.textRotation || 0}
                    onChange={(e) => onChange({ textRotation: parseInt(e.target.value, 10) })}
                    className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-stone-400">
                    <span>글자 자간</span>
                    <span className="font-mono text-amber-400">{(config.letterSpacing || 0.16).toFixed(2)}em</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.5}
                    step={0.02}
                    value={config.letterSpacing ?? 0.16}
                    onChange={(e) => onChange({ letterSpacing: parseFloat(e.target.value) })}
                    className="w-full accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <button
                    onClick={() => onChange({ textShadow: !config.textShadow })}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
                      config.textShadow
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-stone-800 text-stone-400'
                    }`}
                  >
                    입체 그림자 {config.textShadow ? '켜짐' : '꺼짐'}
                  </button>
                </div>
              </div>

              {/* Custom Color & User Presets */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-stone-200 block">내가 원하는 색 선택 & 나만의 색상 프리셋</span>

                <div className="flex flex-wrap items-center gap-3 bg-stone-950 p-3.5 rounded-xl border border-stone-800">
                  <input
                    type="color"
                    value={activeColor}
                    onChange={(e) => handlePickColor(e.target.value)}
                    className="w-10 h-10 rounded-xl cursor-pointer border border-stone-700 bg-transparent p-0.5"
                  />
                  <input
                    type="text"
                    value={activeColor.toUpperCase()}
                    onChange={(e) => {
                      const val = e.target.value;
                      setActiveColor(val);
                      if (/^#[0-9A-F]{6}$/i.test(val)) handlePickColor(val);
                    }}
                    className="w-24 px-2 py-1 bg-stone-900 border border-stone-700 rounded text-xs font-mono font-bold text-amber-300 text-center"
                  />
                  <button
                    onClick={handleAddCustomColorPreset}
                    className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 text-stone-950 rounded-xl text-xs font-black shadow transition-all ml-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>프리셋 저장</span>
                  </button>
                </div>

                {saveSuccessMsg && (
                  <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>{saveSuccessMsg}</span>
                  </div>
                )}

                {/* Saved Color Presets */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {customPresets.map((hex, idx) => {
                    const isSelected =
                      (config.ink === 'custom' && config.customColor?.toUpperCase() === hex.toUpperCase()) ||
                      activeColor.toUpperCase() === hex.toUpperCase();

                    return (
                      <div
                        key={`${hex}-${idx}`}
                        onClick={() => handlePickColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={`group relative w-8 h-8 rounded-lg border-2 cursor-pointer shadow flex items-center justify-center transition-transform hover:scale-110 ${
                          isSelected ? 'ring-2 ring-white border-amber-400 scale-105' : 'border-stone-800'
                        }`}
                        title={hex}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 text-stone-950 drop-shadow" />}
                        <button
                          onClick={(e) => handleRemoveColorPreset(hex, e)}
                          className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-stone-950 text-stone-400 hover:text-rose-400 border border-stone-700 flex items-center justify-center text-[9px] opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Traditional Inks & Seals */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="bg-stone-950 p-3.5 rounded-xl border border-stone-800 space-y-2">
                  <span className="text-xs font-semibold text-stone-400">전통 묵색 프리셋</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {INK_OPTIONS.map((ink) => (
                      <button
                        key={ink.id}
                        onClick={() => onChange({ ink: ink.id })}
                        className={`py-1.5 px-2 rounded-lg border text-xs font-semibold text-center transition-all ${
                          config.ink === ink.id
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-stone-800 bg-stone-900 text-stone-400'
                        }`}
                      >
                        <div
                          className="w-2.5 h-2.5 rounded-full mx-auto mb-1 border border-stone-700"
                          style={{ backgroundColor: ink.colorCode }}
                        />
                        <span className="truncate block text-[11px]">{ink.name.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-stone-950 p-3.5 rounded-xl border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-200">낙관 (도장) 표시</span>
                    <button
                      onClick={() => onChange({ showSeals: !config.showSeals })}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        config.showSeals ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {config.showSeals ? '도장 켜짐' : '도장 꺼짐'}
                    </button>
                  </div>
                  {config.showSeals && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {AVAILABLE_SEALS.map((s) => (
                        <button
                          key={s.id}
                          onClick={() => {
                            const act = config.activeSeals.includes(s.id);
                            onChange({
                              activeSeals: act ? config.activeSeals.filter((x) => x !== s.id) : [...config.activeSeals, s.id],
                            });
                          }}
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            config.activeSeals.includes(s.id) ? 'bg-rose-600 text-white' : 'bg-stone-800 text-stone-400'
                          }`}
                        >
                          {s.name.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
