import { CalligraphyConfig } from './types/calligraphy';

/**
 * Helper to load an HTMLImageElement from a data URL
 */
function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * Downloads a data URL as an image file
 */
export function downloadImage(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Copies canvas image to clipboard if supported
 */
export async function copyCanvasToClipboard(canvas: HTMLCanvasElement): Promise<boolean> {
  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;

    if (navigator.clipboard && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return true;
    }
    return false;
  } catch (err) {
    console.error('Failed to copy to clipboard', err);
    return false;
  }
}

/**
 * Renders the calligraphy artwork (including background image edits, imported character image,
 * and positioned/transformed calligraphy text) to an offscreen high-DPI canvas
 */
/**
 * Renders the full photo composition (custom canvas size, multiple image layers,
 * drawing strokes, filters, and conditional calligraphy text/seals) to an offscreen high-DPI canvas
 */
export async function exportCalligraphyToCanvas(
  config: CalligraphyConfig,
  _containerEl: HTMLElement | null
): Promise<HTMLCanvasElement> {
  const isMobile = config.layout === 'mobile';
  const isScroll = config.layout === 'vertical_scroll';

  // Base canvas dimensions: use configured canvasWidth/canvasHeight or layout defaults
  const width = config.canvasWidth || (isMobile ? 1080 : isScroll ? 1200 : 1920);
  const height = config.canvasHeight || (isMobile ? 1920 : isScroll ? 2000 : 1080);

  // Approximate coordinate ratio from preview width (~800px) to export canvas
  const previewBaseWidth = 800;
  const coordRatio = width / previewBaseWidth;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 1. Background Fill or Background Photo
  if (config.paper === 'transparent' && !config.bgImage) {
    ctx.clearRect(0, 0, width, height);
  } else if (config.bgImage) {
    try {
      const bgImg = await loadImageElement(config.bgImage);
      ctx.save();
      ctx.filter = `brightness(${config.bgBrightness ?? 100}%) contrast(${
        config.bgContrast ?? 100
      }%) saturate(${config.bgSaturation ?? 100}%) blur(${(config.bgBlur ?? 0) * 2}px)`;

      const bgScale = config.bgScale ?? 1;
      const flipX = config.bgFlipX ? -1 : 1;
      const flipY = config.bgFlipY ? -1 : 1;
      const rotRad = ((config.photoRotation || 0) * Math.PI) / 180;

      // Cover calculation
      const imgRatio = bgImg.width / bgImg.height;
      const canvasRatio = width / height;
      let drawW = width;
      let drawH = height;
      if (imgRatio > canvasRatio) {
        drawH = height;
        drawW = height * imgRatio;
      } else {
        drawW = width;
        drawH = width / imgRatio;
      }

      ctx.translate(width / 2, height / 2);
      ctx.rotate(rotRad);
      ctx.scale(bgScale * flipX, bgScale * flipY);
      ctx.drawImage(bgImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const darkAlpha = (config.bgDarkOverlay ?? 0) / 100;
      if (darkAlpha > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${darkAlpha})`;
        ctx.fillRect(0, 0, width, height);
      }
    } catch (e) {
      console.error('Failed to draw bgImage on export', e);
    }
  } else {
    if (config.paper === 'obsidian') {
      ctx.fillStyle = '#0c0d10';
    } else if (config.paper === 'crimson') {
      const rad = ctx.createRadialGradient(
        width / 2,
        height * 0.35,
        100,
        width / 2,
        height / 2,
        width
      );
      rad.addColorStop(0, '#3e0e12');
      rad.addColorStop(0.7, '#1e0508');
      rad.addColorStop(1, '#0d0103');
      ctx.fillStyle = rad;
    } else if (config.paper === 'night') {
      const rad = ctx.createRadialGradient(
        width / 2,
        height * 0.35,
        100,
        width / 2,
        height / 2,
        width
      );
      rad.addColorStop(0, '#141c2c');
      rad.addColorStop(0.7, '#090e17');
      rad.addColorStop(1, '#04060b');
      ctx.fillStyle = rad;
    } else if (config.paper === 'hanji') {
      ctx.fillStyle = '#f5f0e6';
    } else {
      ctx.fillStyle = '#fbf8f1';
    }
    ctx.fillRect(0, 0, width, height);

    // Subtle paper grain
    ctx.fillStyle =
      config.paper === 'obsidian' || config.paper === 'crimson' || config.paper === 'night'
        ? 'rgba(255, 255, 255, 0.03)'
        : 'rgba(180, 160, 130, 0.12)';
    for (let i = 0; i < 600; i++) {
      const rx = Math.random() * width;
      const ry = Math.random() * height;
      ctx.fillRect(rx, ry, Math.random() * 2, Math.random() * 2);
    }
  }

  // 1.5. Render Multiple Image Layers ("이미지 여러개 불러와 수정 및 합성")
  if (config.imageLayers && config.imageLayers.length > 0) {
    for (const layer of config.imageLayers) {
      if (layer.visible === false) continue;
      try {
        const layerImg = await loadImageElement(layer.src);
        ctx.save();
        ctx.globalAlpha = layer.opacity ?? 1;

        if (layer.brightness !== undefined || layer.contrast !== undefined || layer.saturation !== undefined || layer.blur) {
          ctx.filter = `brightness(${layer.brightness ?? 100}%) contrast(${layer.contrast ?? 100}%) saturate(${
            layer.saturation ?? 100
          }%) blur(${(layer.blur ?? 0) * 2}px)`;
        }

        const lx = width / 2 + (layer.x || 0) * coordRatio;
        const ly = height / 2 + (layer.y || 0) * coordRatio;
        const lScale = layer.scale || 1;
        const lRot = ((layer.rotation || 0) * Math.PI) / 180;
        const lFlipX = layer.flipX ? -1 : 1;
        const lFlipY = layer.flipY ? -1 : 1;

        ctx.translate(lx, ly);
        ctx.rotate(lRot);
        ctx.scale(lScale * lFlipX, lScale * lFlipY);

        const targetW = (layer.width || layerImg.width) * (width / 800);
        const targetH = (layer.height || layerImg.height) * (width / 800);

        ctx.drawImage(layerImg, -targetW / 2, -targetH / 2, targetW, targetH);
        ctx.restore();
      } catch (e) {
        console.error('Failed to composite image layer', layer.name, e);
      }
    }
  }

  // 1.8. Render Drawing & Eraser Strokes ("간단한 지우개나 그리기")
  if (config.drawingStrokes && config.drawingStrokes.length > 0) {
    ctx.save();
    for (const stroke of config.drawingStrokes) {
      if (!stroke.points || stroke.points.length < 2) continue;

      ctx.save();
      if (stroke.isEraser) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = stroke.size * coordRatio * 1.5;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = stroke.color;
        ctx.globalAlpha = stroke.opacity ?? 1;
        ctx.lineWidth = stroke.size * coordRatio;
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      const firstP = stroke.points[0];
      ctx.moveTo(firstP.x * coordRatio, firstP.y * coordRatio);
      for (let i = 1; i < stroke.points.length; i++) {
        const pt = stroke.points[i];
        ctx.lineTo(pt.x * coordRatio, pt.y * coordRatio);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // 2. Gold dust if enabled
  if (config.goldDust) {
    ctx.fillStyle = 'rgba(246, 211, 101, 0.35)';
    for (let i = 0; i < 300; i++) {
      const rx = Math.random() * width;
      const ry = Math.random() * height;
      ctx.beginPath();
      ctx.arc(rx, ry, Math.random() * 2.5 + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Draw borders if ornament enabled
  if (config.borderOrnament) {
    ctx.strokeStyle =
      config.ink === 'gold'
        ? 'rgba(212, 175, 55, 0.45)'
        : config.paper === 'obsidian' || config.paper === 'crimson' || config.paper === 'night'
        ? 'rgba(255, 255, 255, 0.2)'
        : 'rgba(180, 160, 140, 0.4)';
    ctx.lineWidth = 2;
    const margin = 48;
    ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

    ctx.lineWidth = 1;
    ctx.strokeRect(
      margin + 8,
      margin + 8,
      width - (margin + 8) * 2,
      height - (margin + 8) * 2
    );
  }

  // 4. Draw Imported Character / Calligraphy Image Layer if present
  if (config.customCharImageProcessed) {
    try {
      const charImg = await loadImageElement(config.customCharImageProcessed);
      ctx.save();
      const offsetX = (config.charImgOffsetX || 0) * coordRatio;
      const offsetY = (config.charImgOffsetY || 0) * coordRatio;
      const charScale = config.charImgScale || 1;
      const rotRad = ((config.charImgRotation || 0) * Math.PI) / 180;

      ctx.translate(width / 2 + offsetX, height / 2 + offsetY);
      ctx.rotate(rotRad);
      ctx.scale(charScale, charScale);
      ctx.globalAlpha = config.charImgOpacity ?? 1;

      if (config.textShadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;
      }

      const maxTargetW = width * 0.52;
      const maxTargetH = height * 0.52;
      const scaleFit = Math.min(maxTargetW / charImg.width, maxTargetH / charImg.height);
      const drawW = charImg.width * scaleFit;
      const drawH = charImg.height * scaleFit;

      ctx.drawImage(charImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    } catch (e) {
      console.error('Failed to draw customCharImageProcessed on export', e);
    }
  }

  // 5. Draw Text Calligraphy Layer (if generated and visible)
  const rawText = (config.soloText || '').trim();
  if (Boolean(config.hasCalligraphy) && config.showTextLayer !== false && rawText.length > 0) {
    let fontFam = "'Ma Shan Zheng', cursive, serif";
    if (config.font === 'nanum_brush') fontFam = "'Nanum Brush Script', cursive";
    else if (config.font === 'nanum_pen') fontFam = "'Nanum Pen Script', cursive";
    else if (config.font === 'gowun_batang') fontFam = "'Gowun Batang', serif";
    else if (config.font === 'dokdo') fontFam = "'East Sea Dokdo', cursive";
    else if (config.font === 'gaegu') fontFam = "'Gaegu', cursive";
    else if (config.font === 'song_myung') fontFam = "'Song Myung', serif";
    else if (config.font === 'black_han_sans') fontFam = "'Black Han Sans', sans-serif";
    else if (config.font === 'noto_serif_kr') fontFam = "'Noto Serif KR', serif";
    else if (config.font === 'zhimang') fontFam = "'Zhi Mang Xing', cursive, serif";
    else if (config.font === 'longcang') fontFam = "'Long Cang', cursive, serif";
    else if (config.font === 'xiaowei') fontFam = "'ZCOOL XiaoWei', serif";
    else if (config.font === 'serif') fontFam = "'Noto Serif SC', serif";

    let inkFill: string | CanvasGradient = '#121214';
    if (config.ink === 'custom' && config.customColor) {
      inkFill = config.customColor;
    } else if (config.ink === 'gold') {
      const goldGrad = ctx.createLinearGradient(
        -width * 0.3,
        -height * 0.2,
        width * 0.3,
        height * 0.2
      );
      goldGrad.addColorStop(0, '#fce080');
      goldGrad.addColorStop(0.3, '#f5c842');
      goldGrad.addColorStop(0.7, '#d4af37');
      goldGrad.addColorStop(1, '#aa771c');
      inkFill = goldGrad;
    } else if (config.ink === 'white') {
      inkFill = '#ffffff';
    } else if (config.ink === 'silver') {
      const silGrad = ctx.createLinearGradient(
        -width * 0.3,
        -height * 0.2,
        width * 0.3,
        height * 0.2
      );
      silGrad.addColorStop(0, '#ffffff');
      silGrad.addColorStop(0.5, '#e2e8f0');
      silGrad.addColorStop(1, '#94a3b8');
      inkFill = silGrad;
    } else if (config.ink === 'vermilion') {
      inkFill = '#c62828';
    } else if (config.ink === 'cyan') {
      inkFill = '#22d3ee';
    } else {
      inkFill =
        config.paper === 'obsidian' ||
        config.paper === 'crimson' ||
        config.paper === 'night' ||
        Boolean(config.bgImage)
          ? '#f3f4f6'
          : '#121214';
    }

    const soloChars = config.isTraditional
      ? rawText.replace(/刘/g, '劉').replace(/宁/g, '寧')
      : rawText.replace(/劉/g, '刘').replace(/寧/g, '宁');

    const isVertical = config.soloOrientation === 'vertical' || isScroll;

    ctx.save();
    const offsetX = (config.textOffsetX || 0) * coordRatio;
    const offsetY = (config.textOffsetY || 0) * coordRatio;
    const textScale = config.scale || 1;
    const rotRad = ((config.textRotation || 0) * Math.PI) / 180;

    ctx.translate(width / 2 + offsetX, height / 2 + offsetY);
    ctx.rotate(rotRad);
    ctx.scale(textScale, textScale);
    ctx.globalAlpha = config.textOpacity ?? 1;

    if (config.textShadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = inkFill;

    if (isVertical) {
      const chars = soloChars.split('');
      const charCount = chars.length;
      const fontSize = Math.min(220, Math.floor((height * 0.68) / Math.max(1, charCount)));
      const stepY = fontSize * (1 + (config.letterSpacing ?? 0.12));
      const totalTextHeight = (charCount - 1) * stepY;
      const startY = -totalTextHeight / 2;

      ctx.font = `bold ${fontSize}px ${fontFam}`;
      chars.forEach((c: string, idx: number) => {
        ctx.fillText(c, 0, startY + idx * stepY);
      });
    } else {
      const charLen = soloChars.length;
      const fontSize = Math.min(240, Math.floor((width * 0.75) / Math.max(1, charLen)));
      ctx.font = `bold ${fontSize}px ${fontFam}`;

      const spacingPx = fontSize * (config.letterSpacing ?? 0.16);
      if (charLen > 1 && spacingPx !== 0) {
        const chars = soloChars.split('');
        const stepX = fontSize + spacingPx * 0.6;
        const totalW = (charLen - 1) * stepX;
        const startX = -totalW / 2;
        chars.forEach((c: string, idx: number) => {
          ctx.fillText(c, startX + idx * stepX, 0);
        });
      } else {
        ctx.fillText(soloChars, 0, 0);
      }
    }

    ctx.restore();
  }

  // 6. Draw Vermilion Seal Stamp
  if (config.showSeals) {
    const baseSealX = isMobile ? width - 160 : isScroll ? width - 180 : width - 240;
    const baseSealY = isMobile ? height - 260 : isScroll ? height - 300 : height - 220;
    const sealX = baseSealX + (config.sealOffsetX || 0) * coordRatio;
    const sealY = baseSealY + (config.sealOffsetY || 0) * coordRatio;
    const sealSize = 90;

    ctx.save();
    ctx.fillStyle = '#b71c1c';
    ctx.fillRect(sealX, sealY, sealSize, sealSize);

    ctx.strokeStyle = '#e53935';
    ctx.lineWidth = 3;
    ctx.strokeRect(sealX + 4, sealY + 4, sealSize - 8, sealSize - 8);

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 28px 'ZCOOL XiaoWei', serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('奉上', sealX + sealSize / 2, sealY + sealSize / 2);
    ctx.restore();
  }

  return canvas;
}
