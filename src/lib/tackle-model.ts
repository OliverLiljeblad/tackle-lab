import { z } from 'zod';

export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

export function validateVideo(file: { size: number; type: string }) {
  if (!VIDEO_TYPES.includes(file.type)) return 'Choose an MP4, WebM, or MOV video.';
  if (file.size === 0) return 'This video is empty. Choose another file.';
  if (file.size > MAX_VIDEO_BYTES) return 'Choose a video smaller than 50 MB.';
  return null;
}

// Proposed transport contract. This is not a native API exposed by the research repository.
export const firstContactResultSchema = z.discriminatedUnion('contact_detected', [
  z.object({ contact_detected: z.literal(true), frame_index: z.number().int().nonnegative(), fps: z.number().positive(), model_version: z.string().min(1) }),
  z.object({ contact_detected: z.literal(false), frame_index: z.null(), fps: z.number().positive(), model_version: z.string().min(1) }),
]);

export type FirstContactResult = z.infer<typeof firstContactResultSchema>;
export function contactTime(result: FirstContactResult): number | null {
  return result.contact_detected ? result.frame_index / result.fps : null;
}

export function vivitFrameWindow(contactFrame: number) {
  return { start: contactFrame - 15, end: contactFrame + 16, frameCount: 32 };
}

export function formatTime(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return `${Math.floor(safe / 60).toString().padStart(2, '0')}:${Math.floor(safe % 60).toString().padStart(2, '0')}`;
}