import { frameSampleTimes, type SattFrame } from './satt-review';

function once(target: HTMLVideoElement, event: string, timeoutMs: number) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => { cleanup(); reject(new Error('The video took too long to read. Check your connection and try again.')); }, timeoutMs);
    const done = () => { cleanup(); resolve(); };
    const failed = () => { cleanup(); reject(new Error('This video could not be read in your browser. Try an MP4 with H.264 encoding.')); };
    function cleanup() { window.clearTimeout(timer); target.removeEventListener(event, done); target.removeEventListener('error', failed); }
    target.addEventListener(event, done, { once: true });
    target.addEventListener('error', failed, { once: true });
  });
}

/** Samples still frames in the coach's browser; the video file itself never leaves private storage. */
export async function extractFrames(url: string, count: number, focusSeconds?: number, maxWidth = 512): Promise<SattFrame[]> {
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous'; video.muted = true; video.playsInline = true; video.preload = 'auto';
  try {
    const loaded = once(video, 'loadeddata', 30_000);
    video.src = url;
    await loaded;
    const times = frameSampleTimes(video.duration, count, focusSeconds);
    if (!times.length || !video.videoWidth) throw new Error('This video has no readable frames.');
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Your browser could not prepare frames from this video.');
    const frames: SattFrame[] = [];
    for (const time of times) {
      const seeked = once(video, 'seeked', 15_000);
      video.currentTime = time;
      await seeked;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push({ time: Math.round(time * 100) / 100, image: canvas.toDataURL('image/jpeg', 0.72) });
    }
    return frames;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'SecurityError') throw new Error('Your browser blocked reading frames from this video.');
    throw error;
  } finally {
    video.removeAttribute('src'); video.load();
  }
}
