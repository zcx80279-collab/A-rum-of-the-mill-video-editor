import React, { useRef, useState, useEffect } from 'react';
import {
  CalligraphyConfig,
  CalligraphyFont,
  InkType,
  ImageLayer,
  DrawingStroke,
  CropRect,
} from '../types/calligraphy';
import { AVAILABLE_SEALS, FONT_OPTIONS, INK_OPTIONS } from '../data/presets';
import { CalligraphySeal } from './CalligraphySeal';
import {
  Crop,
  Edit3,
  Layers,
  Move,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Maximize2,
  Sparkles,
  Type,
  Film,
  ZoomIn,
  ZoomOut,
  Undo2,
  Redo2,
  Eraser,
  Palette,
  Check,
  X,
  Sliders,
  Image as ImageIcon,
} from 'lucide-react';

interface CalligraphyCanvasProps {
  config: CalligraphyConfig;
  onUpdateConfig?: (updates: Partial<CalligraphyConfig>) => void;
  onOpenVideoEditor?: () => void;
  className?: string;
  compactToolbar?: boolean;
}

type ActiveDragMode =
  | { type: 'layer'; layerId: string }
  | { type: 'bg' }
  | { type: 'text' }
  | { type: 'seal' }
  | { type: 'crop_move' }
  | { type: 'crop_resize'; handle: string }
  | null;

export const CalligraphyCanvas: React.FC<CalligraphyCanvasProps> = ({
  config,
  onUpdateConfig,
  onOpenVideoEditor,
  className = '',
  compactToolbar = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement>(null);
  const addImageInputRef = useRef<HTMLInputElement>(null);
  const bgImageInputRef = useRef<HTMLInputElement>(null);

  // Undo/Redo history for drawing
  const [undoStack, setUndoStack] = useState<DrawingStroke[][]>([]);
  const [redoStack, setRedoStack] = useState<DrawingStroke[][]>([]);

  // Interactive Drag & Transform State
  const [activeDrag, setActiveDrag] = useState<ActiveDragMode>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    initialX: number;
    initialY: number;
    initialW?: number;
    initialH?: number;
    cropInitial?: CropRect;
  }>({ clientX: 0, clientY: 0, initialX: 0, initialY: 0 });

  // Drawing in progress
  const [isDrawing, setIsDrawing] = useState(false);
  const currentStrokeRef = useRef<DrawingStroke | null>(null);

  // Local Crop State
  const [cropBox, setCropBox] = useState<CropRect>({
    x: 50,
    y: 50,
    width: 400,
    height: 400,
  });

  const canvasWidth = config.canvasWidth || 1080;
  const canvasHeight = config.canvasHeight || 1080;
  const aspectRatio = `${canvasWidth} / ${canvasHeight}`;

  const [canvasRevision, setCanvasRevision] = useState(0);

  // Redraw drawing canvas whenever drawingStrokes change
  useEffect(() => {
    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const strokes = config.drawingStrokes || [];
    if (strokes.length === 0) return;

    const scaleX = canvas.width / (containerRef.current?.clientWidth || canvas.width);
    const scaleY = canvas.height / (containerRef.current?.clientHeight || canvas.height);

    for (const stroke of strokes) {
      if (!stroke.points || stroke.points.length < 2) continue;

      ctx.save();
      if (stroke.isEraser) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = stroke.size * 1.5;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.globalAlpha = stroke.opacity ?? 1;
        ctx.lineWidth = stroke.size;
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x * scaleX, stroke.points[0].y * scaleY);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x * scaleX, stroke.points[i].y * scaleY);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, [config.drawingStrokes, canvasRevision]);

  // Synchronize drawing canvas resolution with container
  useEffect(() => {
    const updateCanvasRes = () => {
      const container = containerRef.current;
      const canvas = drawingCanvasRef.current;
      if (!container || !canvas) return;
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const width = Math.round(rect.width * 2), height = Math.round(rect.height * 2);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width; canvas.height = height;
          setCanvasRevision(revision => revision + 1);
        }
      }
    };
    updateCanvasRes();
    const observer = new ResizeObserver(updateCanvasRes);
    if (containerRef.current) observer.observe(containerRef.current);
    window.addEventListener('resize', updateCanvasRes);
    return () => { observer.disconnect(); window.removeEventListener('resize', updateCanvasRes); };
  }, []);

  // Global Pointer Event Listeners for smooth dragging
  useEffect(() => {
    if (!activeDrag) return;

    const handlePointerMove = (clientX: number, clientY: number) => {
      const dx = clientX - dragStartRef.current.clientX;
      const dy = clientY - dragStartRef.current.clientY;

      if (activeDrag.type === 'layer') {
        const nextX = Math.round(dragStartRef.current.initialX + dx);
        const nextY = Math.round(dragStartRef.current.initialY + dy);
        const layers = (config.imageLayers || []).map((l) =>
          l.id === activeDrag.layerId ? { ...l, x: nextX, y: nextY } : l
        );
        onUpdateConfig?.({ imageLayers: layers });
      } else if (activeDrag.type === 'text') {
        const nextX = Math.round(dragStartRef.current.initialX + dx);
        const nextY = Math.round(dragStartRef.current.initialY + dy);
        onUpdateConfig?.({ textOffsetX: nextX, textOffsetY: nextY });
      } else if (activeDrag.type === 'seal') {
        const nextX = Math.round(dragStartRef.current.initialX + dx);
        const nextY = Math.round(dragStartRef.current.initialY + dy);
        onUpdateConfig?.({ sealOffsetX: nextX, sealOffsetY: nextY });
      } else if (activeDrag.type === 'crop_move') {
        const init = dragStartRef.current.cropInitial;
        if (!init) return;
        setCropBox((prev) => ({
          ...prev,
          x: Math.max(0, Math.min(500, init.x + dx)),
          y: Math.max(0, Math.min(500, init.y + dy)),
        }));
      } else if (activeDrag.type === 'crop_resize') {
        const init = dragStartRef.current.cropInitial;
        if (!init) return;
        setCropBox((prev) => ({
          ...prev,
          width: Math.max(60, init.width + dx),
          height: Math.max(60, init.height + dy),
        }));
      }
    };

    const onMouseMove = (e: MouseEvent) => handlePointerMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onEnd = () => setActiveDrag(null);

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onEnd);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [activeDrag, config.imageLayers, onUpdateConfig]);

  // Start drag handler
  const handleStartDrag = (
    mode: ActiveDragMode,
    clientX: number,
    clientY: number,
    e: React.MouseEvent | React.TouchEvent
  ) => {
    e.stopPropagation();
    let initialX = 0;
    let initialY = 0;

    if (mode?.type === 'layer') {
      const layer = (config.imageLayers || []).find((l) => l.id === mode.layerId);
      initialX = layer?.x || 0;
      initialY = layer?.y || 0;
      onUpdateConfig?.({ selectedLayerId: mode.layerId });
    } else if (mode?.type === 'text') {
      initialX = config.textOffsetX || 0;
      initialY = config.textOffsetY || 0;
    } else if (mode?.type === 'seal') {
      initialX = config.sealOffsetX || 0;
      initialY = config.sealOffsetY || 0;
    } else if (mode?.type === 'crop_move' || mode?.type === 'crop_resize') {
      dragStartRef.current = {
        clientX,
        clientY,
        initialX: 0,
        initialY: 0,
        cropInitial: { ...cropBox },
      };
      setActiveDrag(mode);
      return;
    }

    dragStartRef.current = { clientX, clientY, initialX, initialY };
    setActiveDrag(mode);
  };

  // Drawing event handlers
  const handlePointerDownDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (config.activePhotoTool !== 'draw' && !config.isDrawingMode) return;
    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setIsDrawing(true);
    const isEraser = config.drawingTool === 'eraser';
    const stroke: DrawingStroke = {
      id: `stroke_${Date.now()}`,
      points: [{ x, y }],
      color: config.brushColor || '#F59E0B',
      size: isEraser ? (config.eraserSize || 24) : (config.brushSize || 6),
      opacity: isEraser ? 1 : (config.brushOpacity ?? 1),
      isEraser,
    };
    currentStrokeRef.current = stroke;

    // Draw initial point
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      ctx.save();
      if (isEraser) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = stroke.size * 1.5;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.globalAlpha = stroke.opacity;
        ctx.lineWidth = stroke.size;
      }
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x * scaleX, y * scaleY, stroke.size / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  const handlePointerMoveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !currentStrokeRef.current) return;
    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    currentStrokeRef.current.points.push({ x, y });

    const ctx = canvas.getContext('2d');
    if (ctx) {
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const pts = currentStrokeRef.current.points;
      if (pts.length > 1) {
        ctx.save();
        if (currentStrokeRef.current.isEraser) {
          ctx.globalCompositeOperation = 'destination-out';
          ctx.lineWidth = currentStrokeRef.current.size * 1.5;
        } else {
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = currentStrokeRef.current.color;
          ctx.globalAlpha = currentStrokeRef.current.opacity;
          ctx.lineWidth = currentStrokeRef.current.size;
        }
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const prev = pts[pts.length - 2];
        ctx.moveTo(prev.x * scaleX, prev.y * scaleY);
        ctx.lineTo(x * scaleX, y * scaleY);
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  const handlePointerUpDraw = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (currentStrokeRef.current && currentStrokeRef.current.points.length > 0) {
      const currentStrokes = config.drawingStrokes || [];
      const updated = [...currentStrokes, currentStrokeRef.current];
      setUndoStack((prev) => [...prev, currentStrokes]);
      setRedoStack([]);
      onUpdateConfig?.({ drawingStrokes: updated });
    }
    currentStrokeRef.current = null;
  };

  // Drawing Undo & Redo
  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, config.drawingStrokes || []]);
    onUpdateConfig?.({ drawingStrokes: prev });
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((s) => [...s, config.drawingStrokes || []]);
    onUpdateConfig?.({ drawingStrokes: next });
  };

  const handleClearDrawing = () => {
    if ((config.drawingStrokes || []).length === 0) return;
    setUndoStack((s) => [...s, config.drawingStrokes || []]);
    setRedoStack([]);
    onUpdateConfig?.({ drawingStrokes: [] });
  };

  // Multiple Image Upload Handler ("이미지 여러개 불러와 수정 및 합성")
  const handleAddImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        const img = new Image();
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
          const updated = [...(config.imageLayers || []), newLayer];
          onUpdateConfig?.({
            imageLayers: updated,
            selectedLayerId: newId,
            activePhotoTool: 'transform',
          });
        };
        img.src = result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Background Photo Upload Handler
  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        const img = new Image();
        img.onload = () => {
          onUpdateConfig?.({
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

  // Crop Apply Handler
  const handleApplyCrop = () => {
    onUpdateConfig?.({
      isCropping: false,
      activePhotoTool: 'transform',
      // Adjust canvas dimensions proportionally
      canvasWidth: Math.round(cropBox.width * 2),
      canvasHeight: Math.round(cropBox.height * 2),
    });
  };

  // Calligraphy Font & Ink Styles
  const rawSolo = (config.soloText || '').trim();
  const displayedSolo = config.isTraditional
    ? rawSolo.replace(/刘/g, '劉').replace(/宁/g, '寧')
    : rawSolo.replace(/劉/g, '刘').replace(/寧/g, '宁');

  const fontClass =
    config.font === 'nanum_brush'
      ? 'font-nanum-brush'
      : config.font === 'nanum_pen'
      ? 'font-nanum-pen'
      : config.font === 'gowun_batang'
      ? 'font-gowun-batang'
      : config.font === 'dokdo'
      ? 'font-dokdo'
      : config.font === 'gaegu'
      ? 'font-gaegu'
      : config.font === 'song_myung'
      ? 'font-song-myung'
      : config.font === 'black_han_sans'
      ? 'font-black-han-sans'
      : config.font === 'noto_serif_kr'
      ? 'font-kr-serif'
      : config.font === 'mashan'
      ? 'font-brush-calligraphy'
      : config.font === 'zhimang'
      ? 'font-brush-cursive'
      : config.font === 'longcang'
      ? 'font-brush-flowing'
      : config.font === 'xiaowei'
      ? 'font-seal-classical'
      : 'font-songti-regal';

  const getInkClass = () => {
    if (config.ink === 'custom') return '';
    switch (config.ink) {
      case 'gold':
        return 'text-gold-leaf';
      case 'white':
        return 'text-white';
      case 'silver':
        return 'text-silver-leaf';
      case 'vermilion':
        return 'text-vermilion-lacquer';
      case 'cyan':
        return 'text-cyan-400';
      case 'black':
      default:
        return 'text-stone-950';
    }
  };

  const textTransformStyle: React.CSSProperties = {
    transform: `translate(${config.textOffsetX || 0}px, ${config.textOffsetY || 0}px) scale(${
      config.scale || 1
    }) rotate(${config.textRotation || 0}deg)`,
    opacity: config.textOpacity ?? 1,
    letterSpacing: `${config.letterSpacing ?? 0.16}em`,
    filter: config.textShadow
      ? 'drop-shadow(0 6px 18px rgba(0,0,0,0.85)) drop-shadow(0 2px 4px rgba(0,0,0,0.9))'
      : undefined,
    cursor: activeDrag?.type === 'text' ? 'grabbing' : 'grab',
  };

  const bgImageStyle: React.CSSProperties = {
    filter: `brightness(${config.bgBrightness ?? 100}%) contrast(${
      config.bgContrast ?? 100
    }%) saturate(${config.bgSaturation ?? 100}%) blur(${config.bgBlur ?? 0}px)`,
    transform: `scale(${config.bgScale ?? 1}) scaleX(${config.bgFlipX ? -1 : 1}) scaleY(${
      config.bgFlipY ? -1 : 1
    }) rotate(${config.photoRotation || 0}deg)`,
  };

  const selectedLayer = (config.imageLayers || []).find((l) => l.id === config.selectedLayerId);

  return (
    <div className={`relative flex flex-col items-center w-full select-none ${className}`}>
      {/* Hidden file inputs */}
      <input
        ref={addImageInputRef}
        type="file"
        accept="image/*"
        onChange={handleAddImageUpload}
        className="hidden"
      />
      <input
        ref={bgImageInputRef}
        type="file"
        accept="image/*"
        onChange={handleBgUpload}
        className="hidden"
      />

      {/* ============================================================== */}
      {/* TOP PHOTO & CALLIGRAPHY QUICK ACTION TOOLBAR */}
      {/* ============================================================== */}
      <div className="w-full max-w-4xl p-3 sm:p-4 mb-4 bg-stone-900/95 backdrop-blur-md rounded-2xl border border-stone-800 shadow-xl space-y-3">
        <div className="canvas-main-tools flex flex-wrap items-center justify-between gap-2.5" hidden={compactToolbar}>
          {/* Main Photo Tools: Move/Select, Crop, Draw/Erase, Canvas Size, Layers */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => onUpdateConfig?.({ activePhotoTool: 'transform', isCropping: false, isDrawingMode: false })}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                config.activePhotoTool === 'transform' || !config.activePhotoTool
                  ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-sm'
                  : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-700'
              }`}
            >
              <Move className="w-3.5 h-3.5" />
              <span>이동·변형</span>
            </button>

            <button
              onClick={() => {
                const nextCrop = !config.isCropping;
                onUpdateConfig?.({
                  isCropping: nextCrop,
                  activePhotoTool: nextCrop ? 'crop' : 'transform',
                  isDrawingMode: false,
                });
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                config.isCropping || config.activePhotoTool === 'crop'
                  ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-sm'
                  : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-700'
              }`}
            >
              <Crop className="w-3.5 h-3.5" />
              <span>자르기</span>
            </button>

            <button
              onClick={() => {
                const nextDraw = config.activePhotoTool !== 'draw';
                onUpdateConfig?.({
                  activePhotoTool: nextDraw ? 'draw' : 'transform',
                  isDrawingMode: nextDraw,
                  isCropping: false,
                });
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                config.activePhotoTool === 'draw' || config.isDrawingMode
                  ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-sm'
                  : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-700'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>그리기·지우개</span>
            </button>

            <button
              onClick={() => onUpdateConfig?.({ activePhotoTool: 'layers', isCropping: false, isDrawingMode: false })}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                config.activePhotoTool === 'layers'
                  ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-sm'
                  : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>겹친 사진 ({(config.imageLayers?.length || 0) + (config.hasCalligraphy ? 1 : 0) + (config.bgImage ? 1 : 0)})</span>
            </button>

            {/* Add Image Button */}
            <button
              onClick={() => addImageInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-950 border border-stone-700 hover:border-amber-500/60 text-stone-200 text-xs font-semibold transition-all"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <span>이미지 추가</span>
            </button>
          </div>

          {/* DEDICATED CALLIGRAPHY MENU BUTTON ("캘리그라피 메뉴를 따로 만들어서 그걸 눌러 캘리그라피를 생성 할시에만 등장") */}
          <div className="flex items-center gap-2">
            {!config.hasCalligraphy ? (
              <button
                onClick={() => {
                  onUpdateConfig?.({
                    hasCalligraphy: true,
                    showTextLayer: true,
                    activePhotoTool: 'calligraphy',
                    soloText: config.soloText || '奉上',
                  });
                }}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 text-xs font-black transition-all shadow-md active:scale-95 ring-1 ring-amber-300/40"
              >
                <Sparkles className="w-4 h-4" />
                <span>글씨 넣기</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() =>
                    onUpdateConfig?.({
                      activePhotoTool: config.activePhotoTool === 'calligraphy' ? 'transform' : 'calligraphy',
                    })
                  }
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                    config.activePhotoTool === 'calligraphy'
                      ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-sm'
                      : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>글씨 꾸미기</span>
                </button>

                <button
                  onClick={() => onUpdateConfig?.({ hasCalligraphy: false, activePhotoTool: 'transform' })}
                  className="p-1.5 rounded-xl bg-stone-950 border border-stone-800 text-stone-400 hover:text-rose-400 hover:border-rose-500/40 transition-colors"
                  title="캘리그라피 삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Shortcut to Video Editor */}
            {onOpenVideoEditor && (
              <button
                onClick={onOpenVideoEditor}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-950 border border-stone-800 text-stone-300 hover:text-amber-300 hover:border-amber-500/40 text-xs font-semibold transition-all"
              >
                <Film className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">동영상으로</span>
              </button>
            )}
          </div>
        </div>

        {/* SUB-BAR 1: WHEN DRAWING TOOL IS ACTIVE */}
        {config.activePhotoTool === 'draw' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-stone-800/80 animate-in fade-in">
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-stone-800 bg-stone-950 p-0.5 text-xs">
                <button
                  onClick={() => onUpdateConfig?.({ drawingTool: 'brush' })}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
                    config.drawingTool !== 'eraser'
                      ? 'bg-amber-500 text-stone-950 font-bold'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <Edit3 className="w-3 h-3" />
                  <span>브러시</span>
                </button>
                <button
                  onClick={() => onUpdateConfig?.({ drawingTool: 'eraser' })}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors ${
                    config.drawingTool === 'eraser'
                      ? 'bg-amber-500 text-stone-950 font-bold'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <Eraser className="w-3 h-3" />
                  <span>지우개</span>
                </button>
              </div>

              {/* Color picker for brush */}
              {config.drawingTool !== 'eraser' && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={config.brushColor || '#F59E0B'}
                    onChange={(e) => onUpdateConfig?.({ brushColor: e.target.value })}
                    className="w-7 h-7 rounded-lg cursor-pointer border border-stone-700 bg-transparent p-0.5"
                  />
                  <div className="hidden sm:flex items-center gap-1">
                    {['#F59E0B', '#EF4444', '#10B981', '#06B6D4', '#FFFFFF', '#000000'].map((c) => (
                      <button
                        key={c}
                        onClick={() => onUpdateConfig?.({ brushColor: c })}
                        style={{ backgroundColor: c }}
                        className="w-5 h-5 rounded-full border border-stone-700 hover:scale-110 transition-transform"
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Stroke Size Slider */}
              <div className="flex items-center gap-1.5 text-xs text-stone-400 ml-2">
                <span>굵기:</span>
                <input
                  type="range"
                  min={2}
                  max={48}
                  value={
                    config.drawingTool === 'eraser' ? config.eraserSize || 24 : config.brushSize || 6
                  }
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (config.drawingTool === 'eraser') {
                      onUpdateConfig?.({ eraserSize: val });
                    } else {
                      onUpdateConfig?.({ brushSize: val });
                    }
                  }}
                  className="w-20 sm:w-28 accent-amber-500 h-1.5 bg-stone-800 rounded-lg"
                />
              </div>
            </div>

            {/* Undo / Redo / Clear */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                className="p-1.5 rounded-lg bg-stone-950 border border-stone-800 text-stone-300 disabled:opacity-40 hover:bg-stone-800 transition-colors"
                title="실행 취소"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                className="p-1.5 rounded-lg bg-stone-950 border border-stone-800 text-stone-300 disabled:opacity-40 hover:bg-stone-800 transition-colors"
                title="다시 실행"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleClearDrawing}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-950 border border-stone-800 text-stone-400 hover:text-rose-400 text-xs font-semibold"
              >
                <Trash2 className="w-3 h-3" />
                <span>지우기</span>
              </button>
            </div>
          </div>
        )}

        {/* SUB-BAR 2: WHEN CROP IS ACTIVE */}
        {config.activePhotoTool === 'crop' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-stone-800/80 animate-in fade-in">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-amber-300 font-bold flex items-center gap-1">
                <Crop className="w-3.5 h-3.5" /> 자르기 영역 설정:
              </span>
              {[
                { label: '자유', w: 400, h: 300 },
                { label: '1:1', w: 360, h: 360 },
                { label: '4:3', w: 400, h: 300 },
                { label: '16:9', w: 440, h: 248 },
                { label: '9:16', w: 248, h: 440 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => setCropBox((p) => ({ ...p, width: preset.w, height: preset.h }))}
                  className="px-2.5 py-1 rounded-lg bg-stone-950 border border-stone-800 hover:border-amber-400 text-stone-300 text-xs font-semibold"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => onUpdateConfig?.({ isCropping: false, activePhotoTool: 'transform' })}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-950 border border-stone-800 text-stone-400 hover:text-stone-200 text-xs font-semibold"
              >
                <X className="w-3.5 h-3.5" />
                <span>취소</span>
              </button>
              <button
                onClick={handleApplyCrop}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold shadow-sm"
              >
                <Check className="w-3.5 h-3.5" />
                <span>자르기 적용</span>
              </button>
            </div>
          </div>
        )}

        {/* SUB-BAR 3: WHEN CALLIGRAPHY IS ACTIVE & SELECTED */}
        {config.hasCalligraphy && config.activePhotoTool === 'calligraphy' && (
          <div className="p-3 rounded-xl bg-stone-950/80 border border-stone-800 space-y-3 animate-in fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex-1 min-w-[200px]">
                <input
                  type="text"
                  value={config.soloText || ''}
                  onChange={(e) => onUpdateConfig?.({ soloText: e.target.value })}
                  placeholder="캘리그라피 글자를 입력하세요..."
                  className="w-full px-3 py-1.5 bg-stone-900 border border-stone-700 focus:border-amber-500 rounded-lg text-xs text-stone-100 font-bold outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() =>
                    onUpdateConfig?.({
                      soloOrientation: config.soloOrientation === 'vertical' ? 'horizontal' : 'vertical',
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-stone-200 text-xs font-semibold"
                >
                  {config.soloOrientation === 'vertical' ? '세로쓰기' : '가로쓰기'}
                </button>
                <button
                  onClick={() => onUpdateConfig?.({ isTraditional: !config.isTraditional })}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-stone-200 text-xs font-semibold"
                >
                  {config.isTraditional ? '번체' : '간체'}
                </button>
                <button
                  onClick={() =>
                    onUpdateConfig?.({
                      textOffsetX: 0,
                      textOffsetY: 0,
                      scale: 1,
                      textRotation: 0,
                    })
                  }
                  className="px-2 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-stone-300 text-xs flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>초기화</span>
                </button>
              </div>
            </div>

            {/* Fonts Row */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <span className="text-stone-400 shrink-0 text-[11px]">필체:</span>
              {FONT_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => onUpdateConfig?.({ font: f.id as CalligraphyFont })}
                  className={`px-2.5 py-1 rounded-lg whitespace-nowrap transition-all ${
                    config.font === f.id
                      ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
                      : 'bg-stone-900 text-stone-300 hover:bg-stone-800 border border-stone-800'
                  }`}
                >
                  {f.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* MAIN INTERACTIVE CANVAS VIEWPORT */}
      {/* ============================================================== */}
      <div
        ref={containerRef}
        style={{
          aspectRatio,
          maxWidth: '860px',
          maxHeight: '680px',
        }}
        className="relative w-full rounded-2xl overflow-hidden border-2 border-stone-800 bg-[#0d0e12] shadow-2xl flex items-center justify-center transition-all"
      >
        {/* Transparent Checkerboard Grid for transparency preview */}
        <div className="absolute inset-0 bg-transparent-grid opacity-60 pointer-events-none" />

        {/* 1. Base Background Image (if present) */}
        {config.bgImage && config.bgType !== 'transparent' && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
            <img
              src={config.bgImage}
              alt="배경 사진"
              className="w-full h-full object-cover select-none transition-transform duration-100"
              style={bgImageStyle}
            />
            {(config.bgDarkOverlay ?? 0) > 0 && (
              <div
                className="absolute inset-0 bg-black transition-opacity"
                style={{ opacity: (config.bgDarkOverlay ?? 0) / 100 }}
              />
            )}
          </div>
        )}

        {/* 2. Multiple Imported Image Layers ("이미지 여러개 불러와 수정 및 합성") */}
        {(config.imageLayers || []).map((layer) => {
          if (layer.visible === false) return null;
          const isSelected = config.selectedLayerId === layer.id;

          return (
            <div
              key={layer.id}
              onMouseDown={(e) => handleStartDrag({ type: 'layer', layerId: layer.id }, e.clientX, e.clientY, e)}
              onTouchStart={(e) => {
                if (e.touches.length > 0) {
                  handleStartDrag(
                    { type: 'layer', layerId: layer.id },
                    e.touches[0].clientX,
                    e.touches[0].clientY,
                    e
                  );
                }
              }}
              onClick={(e) => {
                e.stopPropagation();
                onUpdateConfig?.({ selectedLayerId: layer.id });
              }}
              style={{
                transform: `translate(${layer.x || 0}px, ${layer.y || 0}px) scale(${layer.scale || 1}) scaleX(${
                  layer.flipX ? -1 : 1
                }) scaleY(${layer.flipY ? -1 : 1}) rotate(${layer.rotation || 0}deg)`,
                opacity: layer.opacity ?? 1,
                cursor: activeDrag?.type === 'layer' ? 'grabbing' : 'grab',
              }}
              className={`absolute z-10 select-none group transition-shadow ${
                isSelected ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-stone-950' : 'hover:ring-1 hover:ring-amber-400/40'
              }`}
            >
              <img
                src={layer.src}
                alt={layer.name}
                draggable={false}
                style={{
                  maxWidth: `${layer.width || 300}px`,
                  maxHeight: `${layer.height || 300}px`,
                  filter: `brightness(${layer.brightness ?? 100}%) contrast(${layer.contrast ?? 100}%) saturate(${
                    layer.saturation ?? 100
                  }%) blur(${layer.blur ?? 0}px)`,
                }}
                className="object-contain pointer-events-none select-none rounded"
              />

              {/* Transform Label and Quick Delete */}
              {isSelected && (
                <div className="absolute -top-7 left-0 flex items-center gap-1 bg-stone-950/90 border border-amber-500/50 rounded px-2 py-0.5 text-[10px] text-amber-300 font-bold whitespace-nowrap shadow-md pointer-events-auto">
                  <span>{layer.name}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const updated = (config.imageLayers || []).filter((l) => l.id !== layer.id);
                      onUpdateConfig?.({ imageLayers: updated, selectedLayerId: null });
                    }}
                    className="ml-1 text-stone-400 hover:text-rose-400"
                    title="레이어 삭제"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {/* 3. Drawing Canvas Overlay ("간단한 지우개나 그리기") */}
        <canvas
          ref={drawingCanvasRef}
          onPointerDown={handlePointerDownDraw}
          onPointerMove={handlePointerMoveDraw}
          onPointerUp={handlePointerUpDraw}
          className={`absolute inset-0 z-20 w-full h-full ${
            config.activePhotoTool === 'draw' || config.isDrawingMode
              ? 'cursor-crosshair pointer-events-auto'
              : 'pointer-events-none'
          }`}
        />

        {/* 4. Calligraphy Text Layer (ONLY rendered when created/active as requested!) */}
        {config.hasCalligraphy && config.showTextLayer !== false && displayedSolo.length > 0 && (
          <div
            onMouseDown={(e) => handleStartDrag({ type: 'text' }, e.clientX, e.clientY, e)}
            onTouchStart={(e) => {
              if (e.touches.length > 0) {
                handleStartDrag({ type: 'text' }, e.touches[0].clientX, e.touches[0].clientY, e);
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              onUpdateConfig?.({ activePhotoTool: 'calligraphy' });
            }}
            style={textTransformStyle}
            className="absolute z-30 inline-flex flex-col items-center justify-center group px-4 py-2 rounded-xl border border-transparent hover:border-amber-400/50 transition-colors select-none"
            title="마우스로 드래그하여 캘리그라피 위치를 이동하세요"
          >
            {config.soloOrientation === 'vertical' ? (
              <div className="flex flex-col items-center gap-2">
                {displayedSolo.split('').map((c, i) => (
                  <span
                    key={i}
                    style={config.ink === 'custom' && config.customColor ? { color: config.customColor } : undefined}
                    className={`text-5xl sm:text-7xl md:text-8xl font-bold leading-tight ${fontClass} ${getInkClass()}`}
                  >
                    {c}
                  </span>
                ))}
              </div>
            ) : (
              <h1
                style={config.ink === 'custom' && config.customColor ? { color: config.customColor } : undefined}
                className={`text-5xl sm:text-7xl md:text-8xl lg:text-[8rem] font-bold ${fontClass} ${getInkClass()} leading-tight text-center whitespace-nowrap`}
              >
                {displayedSolo}
              </h1>
            )}

            <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-6 px-2 py-0.5 rounded bg-stone-950/90 border border-amber-500/40 text-[10px] text-amber-300 whitespace-nowrap pointer-events-none flex items-center gap-1">
              <Move className="w-2.5 h-2.5" /> 캘리그라피 이동
            </span>
          </div>
        )}

        {/* 5. Draggable Seal Stamp */}
        {config.showSeals && (
          <div
            onMouseDown={(e) => handleStartDrag({ type: 'seal' }, e.clientX, e.clientY, e)}
            onTouchStart={(e) => {
              if (e.touches.length > 0) {
                handleStartDrag({ type: 'seal' }, e.touches[0].clientX, e.touches[0].clientY, e);
              }
            }}
            style={{
              transform: `translate(${config.sealOffsetX || 0}px, ${config.sealOffsetY || 0}px)`,
              cursor: activeDrag?.type === 'seal' ? 'grabbing' : 'grab',
            }}
            className="absolute right-6 sm:right-10 bottom-6 sm:bottom-10 z-30 group p-1 rounded border border-transparent hover:border-rose-400/50"
          >
            <CalligraphySeal seal={AVAILABLE_SEALS[0]} />
          </div>
        )}

        {/* 6. Crop Overlay & Handles */}
        {config.activePhotoTool === 'crop' && (
          <div
            onMouseDown={(e) => handleStartDrag({ type: 'crop_move' }, e.clientX, e.clientY, e)}
            style={{
              left: `${cropBox.x}px`,
              top: `${cropBox.y}px`,
              width: `${cropBox.width}px`,
              height: `${cropBox.height}px`,
            }}
            className="absolute z-40 border-2 border-dashed border-amber-400 bg-amber-500/10 shadow-[0_0_0_9999px_rgba(0,0,0,0.6)] cursor-move"
          >
            <div className="absolute top-2 left-2 text-[10px] font-bold bg-amber-500 text-stone-950 px-1.5 py-0.5 rounded pointer-events-none">
              자르기 영역
            </div>
            {/* Resize corner handle */}
            <div
              onMouseDown={(e) => handleStartDrag({ type: 'crop_resize', handle: 'br' }, e.clientX, e.clientY, e)}
              className="absolute -bottom-2 -right-2 w-5 h-5 bg-amber-400 border-2 border-stone-950 rounded cursor-se-resize shadow-md"
            />
          </div>
        )}
      </div>

      {/* Selected Layer Quick Adjust Toolbar */}
      {selectedLayer && config.activePhotoTool === 'transform' && (
        <div className="w-full max-w-4xl mt-3 p-3 bg-stone-900/90 border border-stone-800 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-amber-300">선택된 레이어: {selectedLayer.name}</span>
            <span className="text-stone-500">|</span>
            <div className="flex items-center gap-1 text-stone-400">
              <span>크기:</span>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.05}
                value={selectedLayer.scale || 1}
                onChange={(e) => {
                  const s = parseFloat(e.target.value);
                  const updated = (config.imageLayers || []).map((l) =>
                    l.id === selectedLayer.id ? { ...l, scale: s } : l
                  );
                  onUpdateConfig?.({ imageLayers: updated });
                }}
                className="w-20 accent-amber-500 h-1.5 bg-stone-800 rounded-lg cursor-pointer"
              />
              <span className="font-mono text-amber-400">{Math.round((selectedLayer.scale || 1) * 100)}%</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => {
                const nextRot = ((selectedLayer.rotation || 0) + 90) % 360;
                const updated = (config.imageLayers || []).map((l) =>
                  l.id === selectedLayer.id ? { ...l, rotation: nextRot } : l
                );
                onUpdateConfig?.({ imageLayers: updated });
              }}
              className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg flex items-center gap-1"
            >
              <RotateCw className="w-3 h-3 text-amber-400" />
              <span>90° 회전</span>
            </button>

            <button
              onClick={() => {
                const updated = (config.imageLayers || []).map((l) =>
                  l.id === selectedLayer.id ? { ...l, flipX: !l.flipX } : l
                );
                onUpdateConfig?.({ imageLayers: updated });
              }}
              className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg flex items-center gap-1"
            >
              <FlipHorizontal className="w-3 h-3 text-amber-400" />
              <span>좌우 반전</span>
            </button>

            <button
              onClick={() => {
                const updated = (config.imageLayers || []).map((l) =>
                  l.id === selectedLayer.id ? { ...l, flipY: !l.flipY } : l
                );
                onUpdateConfig?.({ imageLayers: updated });
              }}
              className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg flex items-center gap-1"
            >
              <FlipVertical className="w-3 h-3 text-amber-400" />
              <span>상하 반전</span>
            </button>

            <button
              onClick={() => {
                const updated = (config.imageLayers || []).filter((l) => l.id !== selectedLayer.id);
                onUpdateConfig?.({ imageLayers: updated, selectedLayerId: null });
              }}
              className="px-2.5 py-1 bg-stone-800 hover:bg-rose-500/20 text-rose-300 rounded-lg flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>삭제</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
