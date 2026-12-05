import { describe, expect, it } from 'vitest';
import { contactTime, firstContactResultSchema, validateVideo, vivitFrameWindow } from './tackle-model';

describe('First contact contract', () => {
  it('converts a zero-based first-contact frame into seconds', () => {
    expect(contactTime({ contact_detected: true, frame_index: 72, fps: 30, model_version: 'graze-v1' })).toBe(2.4);
  });
  it('keeps no contact separate from a contact timestamp', () => {
    expect(contactTime({ contact_detected: false, frame_index: null, fps: 30, model_version: 'graze-v1' })).toBeNull();
    expect(firstContactResultSchema.safeParse({ contact_detected: false, frame_index: 72, fps: 30, model_version: 'v1' }).success).toBe(false);
  });
  it('rejects invalid frame rates', () => {
    expect(firstContactResultSchema.safeParse({ contact_detected: true, frame_index: 72, fps: 0, model_version: 'v1' }).success).toBe(false);
  });
  it('reserves the paper’s 15-before, contact, 16-after ViViT window', () => {
    expect(vivitFrameWindow(72)).toEqual({ start: 57, end: 88, frameCount: 32 });
  });
});
describe('Video uploads', () => {
  it('enforces the private bucket 50 MB limit', () => {
    expect(validateVideo({ size: 50 * 1024 * 1024, type: 'video/mp4' })).toBeNull();
    expect(validateVideo({ size: 50 * 1024 * 1024 + 1, type: 'video/mp4' })).not.toBeNull();
  });
  it('rejects non-video and empty uploads', () => {
    expect(validateVideo({ size: 100, type: 'image/png' })).not.toBeNull();
    expect(validateVideo({ size: 0, type: 'video/mp4' })).not.toBeNull();
  });
});