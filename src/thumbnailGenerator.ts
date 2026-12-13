/**
 * Generates thumbnail snapshot images from a video at evenly spaced intervals
 */
export async function generateVideoThumbnails(
  videoUrl: string,
  count = 10
): Promise<{ time: number; dataUrl: string }[]> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.src = videoUrl;
    video.muted = true;
    video.preload = 'auto';

    video.onloadedmetadata = async () => {
      const duration = video.duration || 10;
      const step = duration / Math.max(1, count);
      const results: { time: number; dataUrl: string }[] = [];

      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 72;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve([]);
        return;
      }

      for (let i = 0; i < count; i++) {
        const targetTime = Math.min(duration - 0.05, i * step + step * 0.1);
        await new Promise<void>((res) => {
          video.currentTime = targetTime;
          video.onseeked = () => {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            results.push({
              time: targetTime,
              dataUrl: canvas.toDataURL('image/jpeg', 0.6),
            });
            res();
          };
        });
      }

      resolve(results);
    };

    video.onerror = () => {
      resolve([]);
    };
  });
}
