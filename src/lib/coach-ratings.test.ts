import { describe, expect, it, vi } from 'vitest';
import { clearedClipReview, coachRatingsSchema, emptyCoachRatings, readCoachRatings, saveCoachRatings } from './coach-ratings';
import { SATT_CRITERION_IDS } from './satt-criteria';

describe('coach SATT ratings', () => {
  it('accepts 0–3 independently for all six criteria, with null for unrated', () => {
    for (const id of SATT_CRITERION_IDS) {
      for (const value of [null, 0, 1, 2, 3]) expect(coachRatingsSchema.parse({ ...emptyCoachRatings(), [id]: value })[id]).toBe(value);
      for (const value of [-1, 4, 1.5, '2']) expect(coachRatingsSchema.safeParse({ ...emptyCoachRatings(), [id]: value }).success).toBe(false);
    }
    expect(coachRatingsSchema.safeParse({ player_control: 3 }).success).toBe(false);
  });
  it('saves ratings on the owner’s clip without changing AI observations or notes', async () => {
    const ratings = { ...emptyCoachRatings(), player_control: 3, leg_drive: 0 };
    const write = vi.fn(async () => ratings);
    expect(await saveCoachRatings(write, { id: 'clip-1', user_id: 'coach-1' }, 'coach-1', ratings)).toEqual(ratings);
    expect(write).toHaveBeenCalledWith('clip-1', 'coach-1', { coach_ratings: ratings });
    expect(readCoachRatings(ratings).leg_drive).toBe(0);
  });
  it('rejects another coach’s clip before writing', async () => {
    const write = vi.fn();
    await expect(saveCoachRatings(write, { id: 'clip-1', user_id: 'coach-1' }, 'coach-2', emptyCoachRatings())).rejects.toThrow('own uploaded');
    expect(write).not.toHaveBeenCalled();
  });
  it('clears ratings when every criterion is unrated', async () => {
    const write = vi.fn(async () => null);
    await saveCoachRatings(write, { id: 'clip-1', user_id: 'coach-1' }, 'coach-1', emptyCoachRatings());
    expect(write).toHaveBeenCalledWith('clip-1', 'coach-1', { coach_ratings: null });
  });
  it('review-only deletion clears ratings alongside notes and AI observations', () => {
    expect(clearedClipReview).toEqual({ notes: '', ai_review: null, coach_ratings: null });
  });
});