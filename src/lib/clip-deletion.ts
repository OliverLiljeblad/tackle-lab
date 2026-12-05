export type DeletionMode = 'video' | 'review';

export type DeletableClip = { id: string; user_id: string; storage_path: string };
export type ClipDeletionPort = {
  removeVideo: (path: string) => Promise<void>;
  deleteRecord: (id: string, ownerId: string) => Promise<void>;
  clearReview: (id: string, ownerId: string) => Promise<void>;
};

// Keep the row until storage deletion succeeds, so failed cleanup can be retried.
export async function deleteOwnedClip(port: ClipDeletionPort, clip: DeletableClip, ownerId: string, mode: DeletionMode) {
  if (clip.user_id !== ownerId || clip.storage_path.split('/')[0] !== ownerId) {
    throw new Error('You can only delete your own uploaded videos and reviews.');
  }
  if (mode === 'review') {
    await port.clearReview(clip.id, ownerId);
    return;
  }
  await port.removeVideo(clip.storage_path);
  try {
    await port.deleteRecord(clip.id, ownerId);
  } catch {
    throw new Error('The video file was removed, but its review record could not be deleted. Retry deletion to finish removing the record.');
  }
}