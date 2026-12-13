export type CharImageBgMode = 'none' | 'remove_white' | 'remove_black';
export type CharImageColorMode = 'original' | 'gold' | 'silver' | 'white' | 'black' | 'vermilion' | 'cyan';

export interface CharImageProcessOptions {
  bgMode: CharImageBgMode;
  threshold: number; // 0 to 255, default 200 for white, 55 for black
  colorMode: CharImageColorMode;
  contrast: number; // 50 to 200, default 100
  invert: boolean;
}

/**
 * Processes an uploaded character/calligraphy image:
 * - Removes white or black background cleanly with smooth alpha feathering
 * - Applies optional contrast enhancement
 * - Tints/colorizes strokes into Gold Leaf, Silver, Deep Ink, Pure White, Vermilion, or Cyan
 */
export async function processCharacterImage(
  sourceDataUrl: string,
  options: CharImageProcessOptions
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 1400;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(sourceDataUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        const contrastFactor =
          (259 * (options.contrast - 100 + 255)) / (255 * (259 - (options.contrast - 100)));

        for (let i = 0; i < data.length; i += 4) {
          let r = data[i];
          let g = data[i + 1];
          let b = data[i + 2];
          let a = data[i + 3];

          if (a === 0) continue;

          // 1. Optional invert
          if (options.invert) {
            r = 255 - r;
            g = 255 - g;
            b = 255 - b;
          }

          // 2. Contrast adjustment
          if (options.contrast !== 100) {
            r = Math.min(255, Math.max(0, contrastFactor * (r - 128) + 128));
            g = Math.min(255, Math.max(0, contrastFactor * (g - 128) + 128));
            b = Math.min(255, Math.max(0, contrastFactor * (b - 128) + 128));
          }

          // Perceived luminance (0 = black, 255 = white)
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          // 3. Background Removal with smooth edge feathering
          if (options.bgMode === 'remove_white') {
            // Threshold: higher means only very bright pixels removed; lower removes more gray
            const cutoff = options.threshold; // e.g., 200
            const feather = 45;
            if (lum >= cutoff) {
              a = 0;
            } else if (lum > cutoff - feather) {
              const ratio = (cutoff - lum) / feather;
              a = Math.round(a * Math.max(0, Math.min(1, ratio)));
            }
          } else if (options.bgMode === 'remove_black') {
            // Cutoff for dark pixels, e.g., threshold 60
            const cutoff = 255 - options.threshold; // user slider stays intuitive (higher = remove more bg)
            const feather = 45;
            if (lum <= cutoff) {
              a = 0;
            } else if (lum < cutoff + feather) {
              const ratio = (lum - cutoff) / feather;
              a = Math.round(a * Math.max(0, Math.min(1, ratio)));
            }
          }

          // 4. Color Tinting / Ink Mapping
          if (a > 0 && options.colorMode !== 'original') {
            // Add subtle vertical/diagonal gradient feel based on pixel coordinate
            const pixelIdx = i / 4;
            const py = Math.floor(pixelIdx / w) / Math.max(1, h);

            if (options.colorMode === 'gold') {
              // Rich Imperial Gold Leaf gradient tone
              r = Math.round(246 - py * 34);
              g = Math.round(208 - py * 42);
              b = Math.round(92 - py * 35);
            } else if (options.colorMode === 'silver') {
              r = Math.round(245 - py * 35);
              g = Math.round(248 - py * 32);
              b = Math.round(252 - py * 28);
            } else if (options.colorMode === 'white') {
              r = 250;
              g = 250;
              b = 249;
            } else if (options.colorMode === 'black') {
              r = 18;
              g = 18;
              b = 21;
            } else if (options.colorMode === 'vermilion') {
              r = 210;
              g = 42;
              b = 42;
            } else if (options.colorMode === 'cyan') {
              r = 34;
              g = 211;
              b = 238;
            }
          }

          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = a;
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = (err) => reject(err);
    img.src = sourceDataUrl;
  });
}
