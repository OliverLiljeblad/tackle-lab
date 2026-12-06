import { z } from 'zod';
import { SATT_CRITERION_IDS } from './satt-criteria';

const rating = z.number().int().min(0).max(3).nullable();
export const coachRatingsSchema = z.strictObject({
  player_control: rating, head_eyes_torso: rating, ascending_tackle: rating,
  upward_arm_rip: rating, leg_drive: rating, finish_position: rating,
});
export type CoachRatings = z.infer<typeof coachRatingsSchema>;
export function emptyCoachRatings(): CoachRatings {
  return { player_control: null, head_eyes_torso: null, ascending_tackle: null, upward_arm_rip: null, leg_drive: null, finish_position: null };
}
export function readCoachRatings(value: unknown): CoachRatings {
  const parsed = coachRatingsSchema.safeParse(value);
  return parsed.success ? parsed.data : emptyCoachRatings();
}
export function hasCoachRatings(value: unknown): boolean {
  const parsed = coachRatingsSchema.safeParse(value);
  return parsed.success && SATT_CRITERION_IDS.some(id => parsed.data[id] !== null);
}
export const clearedClipReview = { notes: '', ai_review: null, coach_ratings: null } as const;

export async function saveCoachRatings(
  write: (id: string, ownerId: string, update: { coach_ratings: CoachRatings | null }) => Promise<unknown>,
  clip: { id: string; user_id: string }, ownerId: string, value: unknown,
): Promise<CoachRatings> {
  if (clip.user_id !== ownerId) throw new Error('You can only rate your own uploaded clips.');
  const ratings = coachRatingsSchema.parse(value);
  const saved = await write(clip.id, ownerId, { coach_ratings: hasCoachRatings(ratings) ? ratings : null });
  return readCoachRatings(saved);
}