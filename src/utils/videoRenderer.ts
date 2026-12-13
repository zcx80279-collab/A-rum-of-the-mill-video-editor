import { CalligraphyConfig } from '../types/calligraphy';
import { VideoStudioConfig } from '../types/video';
import { audioMixer } from './audioMixer';

/**
 * Draws the current video frame onto canvas according to aspect ratio and color adjustments
 */
export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  videoEl: HTMLVideoElement | null,
  calligraphyConfig: CalligraphyConfig,
  videoConfig: VideoStudioConfig,
  videoElementsMap?: { [id: string]: HTMLVideoElement | HTMLImageElement | null } | Map<string, HTMLVideoElement | HTMLImageElement>
) {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // 1. Check if multi-video layers are configured ("동영상 3개까지 동시에 편집하고 1번 밑 3번 위")
  const layers = videoConfig.videoLayers;
  const hasMultiLayers = layers && layers.length > 0;

  if (hasMultiLayers) {
    // Sort layers by zIndex ascending: 1 (bottom), 2 (middle), 3 (top)
    const sortedLayers = [...layers].sort((a, b) => a.zIndex - b.zIndex);

    // Apply color adjustments
    const b = videoConfig.brightness ?? 100;
    const c = videoConfig.contrast ?? 100;
    const s = videoConfig.saturation ?? 100;

    const layoutMode = videoConfig.videoLayoutMode || 'stacked_overlay';

    sortedLayers.forEach((layer, idx) => {
      if (layer.visible === false) return;

      // Get media element (video or image) for this layer
      let el: HTMLVideoElement | HTMLImageElement | null = null;
      if (videoElementsMap) {
        if (videoElementsMap instanceof Map) {
          el = videoElementsMap.get(layer.id) || null;
        } else {
          el = videoElementsMap[layer.id] || null;
        }
      }
      if (!el && idx === 0) {
        el = videoEl;
      }

      ctx.save();
      ctx.globalAlpha = layer.opacity ?? 1;

      let isReady = false;
      let vW = width;
      let vH = height;

      if (el instanceof HTMLVideoElement) {
        isReady = el.readyState >= 2;
        vW = el.videoWidth || width;
        vH = el.videoHeight || height;
      } else if (el instanceof HTMLImageElement) {
        isReady = el.complete && el.naturalWidth > 0;
        vW = el.naturalWidth || width;
        vH = el.naturalHeight || height;
      }

      if (el && isReady) {
        ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%)`;
        const vRatio = vW / (vH || 1);

        if (layoutMode === 'split_horizontal') {
          // 3-way horizontal split (Left, Center, Right)
          const colWidth = width / 3;
          const colX = idx * colWidth;
          ctx.beginPath();
          ctx.rect(colX, 0, colWidth, height);
          ctx.clip();

          let dW = colWidth;
          let dH = colWidth / vRatio;
          if (dH < height) {
            dH = height;
            dW = height * vRatio;
          }
          ctx.drawImage(el, colX + (colWidth - dW) / 2, (height - dH) / 2, dW, dH);
        } else if (layoutMode === 'split_vertical') {
          // 3-way vertical split (Top, Middle, Bottom)
          const rowHeight = height / 3;
          const rowY = idx * rowHeight;
          ctx.beginPath();
          ctx.rect(0, rowY, width, rowHeight);
          ctx.clip();

          let dW = width;
          let dH = width / vRatio;
          if (dH < rowHeight) {
            dH = rowHeight;
            dW = rowHeight * vRatio;
          }
          ctx.drawImage(el, (width - dW) / 2, rowY + (rowHeight - dH) / 2, dW, dH);
        } else if (layoutMode === 'pip_corners') {
          // 1: Full base, 2: Top-right PIP, 3: Bottom-right PIP
          if (idx === 0) {
            // Base layer
            const cRatio = width / height;
            let dW = width;
            let dH = height;
            if (vRatio > cRatio) {
              dH = height;
              dW = height * vRatio;
            } else {
              dW = width;
              dH = width / vRatio;
            }
            ctx.drawImage(el, (width - dW) / 2, (height - dH) / 2, dW, dH);
          } else {
            // Floating PIP box
            const pipW = width * 0.32;
            const pipH = pipW / vRatio;
            const pipX = width - pipW - 24;
            const pipY = idx === 1 ? 24 : height - pipH - 24;

            ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
            ctx.shadowBlur = 16;
            ctx.drawImage(el, pipX, pipY, pipW, pipH);

            // Subtle border
            ctx.strokeStyle = idx === 1 ? '#f59e0b' : '#38bdf8';
            ctx.lineWidth = 3;
            ctx.strokeRect(pipX, pipY, pipW, pipH);
          }
        } else {
          // 'stacked_overlay' (Default) & 'custom':
          // Layer 1 is full base if untransformed in stacked_overlay; otherwise layers 1, 2, 3 use free transform!
          const isUntransformedBase =
            idx === 0 &&
            layoutMode === 'stacked_overlay' &&
            !layer.x &&
            !layer.y &&
            (!layer.scale || layer.scale === 1) &&
            (!layer.scaleX || layer.scaleX === 1) &&
            (!layer.scaleY || layer.scaleY === 1) &&
            !layer.rotation;

          if (isUntransformedBase) {
            const cRatio = width / height;
            let dW = width;
            let dH = height;
            if (vRatio > cRatio) {
              dH = height;
              dW = height * vRatio;
            } else {
              dW = width;
              dH = width / vRatio;
            }
            ctx.drawImage(el, (width - dW) / 2, (height - dH) / 2, dW, dH);
          } else {
            // Free transform layer overlay
            const sx = layer.scaleX !== undefined ? layer.scaleX : (layer.scale || (idx === 1 ? 0.45 : idx === 2 ? 0.36 : 1.0));
            const sy = layer.scaleY !== undefined ? layer.scaleY : (layer.scale || (idx === 1 ? 0.45 : idx === 2 ? 0.36 : 1.0));
            const targetW = width * sx;
            const targetH = (width * sy) / vRatio;

            const defaultOffX = idx === 1 ? width * 0.22 : idx === 2 ? -width * 0.22 : 0;
            const defaultOffY = idx === 1 ? -height * 0.2 : idx === 2 ? height * 0.2 : 0;
            const posX = width / 2 + (layer.x !== undefined ? layer.x : defaultOffX);
            const posY = height / 2 + (layer.y !== undefined ? layer.y : defaultOffY);

            ctx.save();
            ctx.translate(posX, posY);
            if (layer.rotation) {
              ctx.rotate((layer.rotation * Math.PI) / 180);
            }

            ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
            ctx.shadowBlur = 18;
            ctx.drawImage(el, -targetW / 2, -targetH / 2, targetW, targetH);

            // Layer border outline if layer 2 or 3 or explicitly enabled
            if (idx > 0 || layer.border) {
              ctx.strokeStyle = idx === 1 ? 'rgba(245, 158, 11, 0.8)' : 'rgba(56, 189, 248, 0.8)';
              ctx.lineWidth = 2.5;
              ctx.strokeRect(-targetW / 2, -targetH / 2, targetW, targetH);
            }
            ctx.restore();
          }
        }
      } else {
        // Fallback placeholder for this layer if no video source loaded yet
        if (idx === 0) {
          ctx.fillStyle = '#0c0d10';
          ctx.fillRect(0, 0, width, height);
        }
      }
      ctx.restore();
    });
  } else if (videoEl && videoEl.readyState >= 2) {
    // Single Video fallback
    const vW = videoEl.videoWidth || width;
    const vH = videoEl.videoHeight || height;
    const vRatio = vW / vH;
    const cRatio = width / height;

    let dW = width;
    let dH = height;
    if (vRatio > cRatio) {
      dH = height;
      dW = height * vRatio;
    } else {
      dW = width;
      dH = width / vRatio;
    }

    const b = videoConfig.brightness ?? 100;
    const c = videoConfig.contrast ?? 100;
    const s = videoConfig.saturation ?? 100;
    ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%)`;

    ctx.drawImage(videoEl, (width - dW) / 2, (height - dH) / 2, dW, dH);
    ctx.filter = 'none';
  } else {
    // Canvas paper background
    if (calligraphyConfig.paper === 'obsidian') {
      ctx.fillStyle = '#0c0d10';
    } else if (calligraphyConfig.paper === 'crimson') {
      ctx.fillStyle = '#22080a';
    } else if (calligraphyConfig.paper === 'night') {
      ctx.fillStyle = '#0b111e';
    } else if (calligraphyConfig.paper === 'hanji') {
      ctx.fillStyle = '#f5f0e6';
    } else {
      ctx.fillStyle = '#fbf8f1';
    }
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Color Filter Grading
  if (videoConfig.filter === 'monochrome') {
    ctx.fillStyle = 'rgba(15, 15, 18, 0.45)';
    ctx.globalCompositeOperation = 'color';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  } else if (videoConfig.filter === 'vintage') {
    ctx.fillStyle = 'rgba(180, 140, 80, 0.22)';
    ctx.globalCompositeOperation = 'color';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  } else if (videoConfig.filter === 'gold_cinema') {
    ctx.fillStyle = 'rgba(235, 185, 60, 0.16)';
    ctx.globalCompositeOperation = 'color-dodge';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  } else if (videoConfig.filter === 'cool_night') {
    ctx.fillStyle = 'rgba(70, 110, 190, 0.2)';
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  }

  // 3. Vignette
  if ((videoConfig.vignette ?? 0) > 0) {
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.35,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${((videoConfig.vignette ?? 0) / 100) * 0.85})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  // 4. Draw Calligraphy & Custom Characters (Clean, mouse draggable, customizable position & rotation)
  // Check if calligraphy is enabled ("영상에 캘리 그라피 없에기 기능")
  if (videoConfig.showCalligraphy !== false) {
    ctx.save();
    const cScale = (videoConfig.calligraphyScale ?? 1) * (calligraphyConfig.scale || 1);
    const cOffX = (videoConfig.calligraphyOffsetX ?? 0) + (calligraphyConfig.textOffsetX || 0);
    const cOffY = (videoConfig.calligraphyOffsetY ?? 0) + (calligraphyConfig.textOffsetY || 0);

    ctx.translate(width / 2 + cOffX, height / 2 + cOffY);
    if (videoConfig.calligraphyRotation) {
      ctx.rotate((videoConfig.calligraphyRotation * Math.PI) / 180);
    }
    ctx.scale(cScale, cScale);
    ctx.globalAlpha = videoConfig.calligraphyOpacity ?? 1;

    if (videoConfig.calligraphyShadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
    }

    // Draw custom character image if uploaded
    if (calligraphyConfig.customCharImageProcessed) {
      const img = new Image();
      img.src = calligraphyConfig.customCharImageProcessed;
      if (img.complete && img.naturalWidth > 0) {
        const charScale = calligraphyConfig.charImgScale || 1;
        const maxTargetW = width * 0.65;
        const maxTargetH = height * 0.65;
        const fit = Math.min(maxTargetW / img.width, maxTargetH / img.height) * charScale;
        const dw = img.width * fit;
        const dh = img.height * fit;
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      }
    }

    // Draw Text Calligraphy
    const rawText = (calligraphyConfig.soloText || '奉上').trim();
    const soloChars = calligraphyConfig.isTraditional
      ? rawText.replace(/刘/g, '劉').replace(/宁/g, '寧')
      : rawText.replace(/劉/g, '刘').replace(/寧/g, '宁');

    const showText =
      Boolean(calligraphyConfig.hasCalligraphy) &&
      calligraphyConfig.showTextLayer !== false &&
      soloChars.length > 0;

    if (showText) {
      let fontFam = "'Ma Shan Zheng', cursive, serif";
      if (calligraphyConfig.font === 'nanum_brush') fontFam = "'Nanum Brush Script', cursive";
      else if (calligraphyConfig.font === 'nanum_pen') fontFam = "'Nanum Pen Script', cursive";
      else if (calligraphyConfig.font === 'gowun_batang') fontFam = "'Gowun Batang', serif";
      else if (calligraphyConfig.font === 'dokdo') fontFam = "'East Sea Dokdo', cursive";
      else if (calligraphyConfig.font === 'gaegu') fontFam = "'Gaegu', cursive";
      else if (calligraphyConfig.font === 'song_myung') fontFam = "'Song Myung', serif";
      else if (calligraphyConfig.font === 'black_han_sans') fontFam = "'Black Han Sans', sans-serif";
      else if (calligraphyConfig.font === 'noto_serif_kr') fontFam = "'Noto Serif KR', serif";
      else if (calligraphyConfig.font === 'zhimang') fontFam = "'Zhi Mang Xing', cursive, serif";
      else if (calligraphyConfig.font === 'longcang') fontFam = "'Long Cang', cursive, serif";
      else if (calligraphyConfig.font === 'xiaowei') fontFam = "'ZCOOL XiaoWei', serif";
      else if (calligraphyConfig.font === 'serif') fontFam = "'Noto Serif SC', serif";

      let inkFill: string | CanvasGradient = '#fce080';
      if (calligraphyConfig.ink === 'custom' && calligraphyConfig.customColor) {
        inkFill = calligraphyConfig.customColor;
      } else if (calligraphyConfig.ink === 'gold') {
        const goldGrad = ctx.createLinearGradient(-150, -100, 150, 100);
        goldGrad.addColorStop(0, '#fff0a6');
        goldGrad.addColorStop(0.3, '#f5c842');
        goldGrad.addColorStop(0.7, '#d4af37');
        goldGrad.addColorStop(1, '#aa771c');
        inkFill = goldGrad;
      } else if (calligraphyConfig.ink === 'white') {
        inkFill = '#ffffff';
      } else if (calligraphyConfig.ink === 'silver') {
        const silGrad = ctx.createLinearGradient(-150, -100, 150, 100);
        silGrad.addColorStop(0, '#ffffff');
        silGrad.addColorStop(0.5, '#e2e8f0');
        silGrad.addColorStop(1, '#94a3b8');
        inkFill = silGrad;
      } else if (calligraphyConfig.ink === 'vermilion') {
        inkFill = '#e53935';
      } else if (calligraphyConfig.ink === 'cyan') {
        inkFill = '#22d3ee';
      } else {
        inkFill = '#f8fafc';
      }

      const isVertical =
        calligraphyConfig.soloOrientation === 'vertical' || videoConfig.aspectRatio === '9:16';

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = inkFill;

      if (isVertical) {
        const chars = soloChars.split('');
        const count = chars.length;
        const fontSize = Math.min(180, Math.floor((height * 0.55) / Math.max(1, count)));
        const stepY = fontSize * (1 + (calligraphyConfig.letterSpacing ?? 0.14));
        const totalH = (count - 1) * stepY;
        const startY = -totalH / 2;

        ctx.font = `bold ${fontSize}px ${fontFam}`;
        chars.forEach((c, idx) => {
          ctx.fillText(c, 0, startY + idx * stepY);
        });
      } else {
        const charLen = soloChars.length;
        const fontSize = Math.min(210, Math.floor((width * 0.72) / Math.max(1, charLen)));
        ctx.font = `bold ${fontSize}px ${fontFam}`;

        const spacingPx = fontSize * (calligraphyConfig.letterSpacing ?? 0.16);
        if (charLen > 1 && spacingPx !== 0) {
          const chars = soloChars.split('');
          const stepX = fontSize + spacingPx * 0.6;
          const totalW = (charLen - 1) * stepX;
          const startX = -totalW / 2;
          chars.forEach((c, idx) => {
            ctx.fillText(c, startX + idx * stepX, 0);
          });
        } else {
          ctx.fillText(soloChars, 0, 0);
        }
      }

      // Seal
      if (calligraphyConfig.showSeals) {
        const sealSize = 64;
        const sealX = width * 0.28;
        const sealY = height * 0.32;

        ctx.fillStyle = '#b71c1c';
        ctx.fillRect(sealX, sealY, sealSize, sealSize);

        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 2;
        ctx.strokeRect(sealX + 3, sealY + 3, sealSize - 6, sealSize - 6);

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 20px 'ZCOOL XiaoWei', serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('奉上', sealX + sealSize / 2, sealY + sealSize / 2);
      }
    }

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Exports trimmed video with mixed audio track (original video audio + inserted song audio)
 */
export async function exportTrimmedVideoRecording(
  canvas: HTMLCanvasElement,
  videoEl: HTMLVideoElement | null,
  audioEl: HTMLAudioElement | null,
  videoConfig: VideoStudioConfig,
  calligraphyConfig: CalligraphyConfig,
  onProgress: (percent: number, currentSec: number) => void,
  multiVideoMap?: { [key: string]: HTMLVideoElement | HTMLImageElement | null }
): Promise<{ blob: Blob; url: string; ext: string }> {
  return new Promise((resolve, reject) => {
    try {
      const stream = canvas.captureStream(30);

      // Mix Audio & Apply EQ
      audioMixer.bindElements(videoEl, audioEl);
      audioMixer.applyAudioEq(videoConfig.audioEqPreset);
      audioMixer.updateVolumes(
        videoConfig.originalVideoVolume,
        videoConfig.videoMuted,
        videoConfig.audioVolume,
        videoConfig.audioMuted,
        Boolean(videoConfig.audioUrl)
      );

      const mixedStream = audioMixer.getMixedStream();
      if (mixedStream) {
        mixedStream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }

      let mimeType = 'video/webm;codecs=vp9';
      let ext = 'webm';
      if (MediaRecorder.isTypeSupported('video/mp4;codecs=h264')) {
        mimeType = 'video/mp4;codecs=h264';
        ext = 'mp4';
      } else if (MediaRecorder.isTypeSupported('video/mp4')) {
        mimeType = 'video/mp4';
        ext = 'mp4';
      } else if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm';
        ext = 'webm';
      }

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 9000000,
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        audioMixer.pauseSync(videoEl, audioEl);
        const finalBlob = new Blob(chunks, { type: mimeType });
        const finalUrl = URL.createObjectURL(finalBlob);
        resolve({ blob: finalBlob, url: finalUrl, ext });
      };

      const isStitch = Boolean(
        videoConfig.stitchMode && videoConfig.cutscenes && videoConfig.cutscenes.length > 0
      );
      const scenes = isStitch
        ? videoConfig.cutscenes!
        : [
            {
              id: 'single',
              name: '단일 구간',
              start: videoConfig.trimStart,
              end: videoConfig.trimEnd,
              duration: Math.max(0.1, videoConfig.trimEnd - videoConfig.trimStart),
            },
          ];

      const totalStitchDuration = scenes.reduce((acc, s) => acc + s.duration, 0);
      const totalFrames = Math.max(1, Math.round(totalStitchDuration * 30));
      const frameStepSec = 1 / 30;
      let frameIndex = 0;

      // Start playback sync for recording
      const startVideoTime = scenes[0].start;
      const startAudioTime = videoConfig.audioStartTime;
      audioMixer.playSync(
        videoEl,
        audioEl,
        startVideoTime,
        startAudioTime,
        videoConfig.playbackSpeed,
        videoConfig.audioSpeed || videoConfig.playbackSpeed
      );

      // Also start all multi-video layer elements if present
      if (multiVideoMap && videoConfig.videoLayers) {
        videoConfig.videoLayers.forEach((l) => {
          const el = multiVideoMap[l.id];
          if (el instanceof HTMLVideoElement && el.readyState >= 2) {
            el.currentTime = l.trimStart;
            el.playbackRate = videoConfig.playbackSpeed;
            el.play().catch(() => {});
          }
        });
      }

      recorder.start();

      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not get canvas context');

      const intervalId = setInterval(() => {
        if (frameIndex >= totalFrames) {
          clearInterval(intervalId);
          setTimeout(() => {
            recorder.stop();
          }, 250);
          return;
        }

        const currentSec = frameIndex * frameStepSec;

        // Determine active cutscene and target video time
        let accumulated = 0;
        let activeScene = scenes[0];
        let timeInActiveScene = 0;
        for (const scene of scenes) {
          if (currentSec >= accumulated && currentSec < accumulated + scene.duration) {
            activeScene = scene;
            timeInActiveScene = currentSec - accumulated;
            break;
          }
          accumulated += scene.duration;
        }
        if (currentSec >= accumulated) {
          activeScene = scenes[scenes.length - 1];
          timeInActiveScene = activeScene.duration;
        }

        if (videoEl && videoEl.readyState >= 2) {
          const targetVideoTime = activeScene.start + timeInActiveScene;
          if (Math.abs(videoEl.currentTime - targetVideoTime) > 0.08) {
            videoEl.currentTime = targetVideoTime;
          }
        }

        // Also sync all layers in multiVideoMap
        if (multiVideoMap && videoConfig.videoLayers) {
          videoConfig.videoLayers.forEach((l) => {
            const el = multiVideoMap[l.id];
            if (el instanceof HTMLVideoElement && el.readyState >= 2) {
              const layerDur = Math.max(0.1, l.trimEnd - l.trimStart);
              const layerPos = currentSec % layerDur;
              const targetTime = l.trimStart + layerPos;
              if (Math.abs(el.currentTime - targetTime) > 0.08) {
                el.currentTime = targetTime;
              }
            }
          });
        }

        // Apply audio fade in / out envelope
        if (videoConfig.audioFadeInDuration > 0 || videoConfig.audioFadeOutDuration > 0) {
          audioMixer.applyFade(
            currentSec,
            totalStitchDuration,
            videoConfig.audioVolume,
            videoConfig.audioFadeInDuration,
            videoConfig.audioFadeOutDuration
          );
        }

        renderVideoFrame(
          ctx,
          canvas.width,
          canvas.height,
          videoEl,
          calligraphyConfig,
          videoConfig,
          multiVideoMap
        );

        frameIndex++;
        const percent = Math.min(100, Math.round((frameIndex / totalFrames) * 100));
        onProgress(percent, currentSec);
      }, 1000 / 30);
    } catch (err) {
      audioMixer.stopAll();
      reject(err);
    }
  });
}
