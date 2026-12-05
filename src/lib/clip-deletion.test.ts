import { describe, expect, it, vi } from 'vitest';
import { deleteOwnedClip } from './clip-deletion';

const clip = { id: 'clip-1', user_id: 'coach-1', storage_path: 'coach-1/video.mp4' };
function port() {
  return { removeVideo: vi.fn(async (_path: string) => {}), deleteRecord: vi.fn(async (_id: string, _owner: string) => {}), clearReview: vi.fn(async (_id: string, _owner: string) => {}) };
}
describe('coach deletion rules', () => {
  it('removes the uploaded file and its review record', async () => {
    const p = port();
    await deleteOwnedClip(p, clip, 'coach-1', 'video');
    expect(p.removeVideo).toHaveBeenCalledWith('coach-1/video.mp4');
    expect(p.deleteRecord).toHaveBeenCalledWith('clip-1', 'coach-1');
    expect(p.clearReview).not.toHaveBeenCalled();
    expect(p.removeVideo.mock.invocationCallOrder[0]).toBeLessThan(p.deleteRecord.mock.invocationCallOrder[0] ?? 0);
  });
  it('deletes review notes without deleting footage or the clip', async () => {
    const p = port();
    await deleteOwnedClip(p, clip, 'coach-1', 'review');
    expect(p.clearReview).toHaveBeenCalledWith('clip-1', 'coach-1');
    expect(p.removeVideo).not.toHaveBeenCalled();
    expect(p.deleteRecord).not.toHaveBeenCalled();
  });
  it('rejects another coach’s record', async () => {
    const p = port();
    await expect(deleteOwnedClip(p, clip, 'coach-2', 'video')).rejects.toThrow('only delete your own');
    expect(p.removeVideo).not.toHaveBeenCalled();
    expect(p.deleteRecord).not.toHaveBeenCalled();
  });
  it('rejects a file path outside the owner folder', async () => {
    const p = port();
    await expect(deleteOwnedClip(p, { ...clip, storage_path: 'coach-2/video.mp4' }, 'coach-1', 'video')).rejects.toThrow('only delete your own');
    expect(p.removeVideo).not.toHaveBeenCalled();
  });
  it('preserves the review record when file removal fails', async () => {
    const p = port();
    p.removeVideo.mockRejectedValueOnce(new Error('Storage unavailable'));
    await expect(deleteOwnedClip(p, clip, 'coach-1', 'video')).rejects.toThrow('Storage unavailable');
    expect(p.deleteRecord).not.toHaveBeenCalled();
  });
  it('reports partial deletion and allows the same deletion to be retried', async () => {
    const p = port();
    p.deleteRecord.mockRejectedValueOnce(new Error('Record unavailable'));
    await expect(deleteOwnedClip(p, clip, 'coach-1', 'video')).rejects.toThrow('Retry deletion');
    await deleteOwnedClip(p, clip, 'coach-1', 'video');
    expect(p.deleteRecord).toHaveBeenCalledTimes(2);
  });
});