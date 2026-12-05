import { describe, expect, it } from 'vitest';
import { SATT_CRITERION_IDS } from './satt-criteria';
import { frameSampleTimes, readStoredSattReview, sattReviewSchema } from './satt-review';

const entry = (criterion: string) => ({ criterion, visibility: 'partly_visible', observation: 'Feet look balanced at 0.4s.', coaching_improvement: 'Consider shorter steps into contact.', footage_limitation: 'Camera is behind the player.' });
const review = (criteria: unknown[]) => ({ footage_summary: 'One dummy tackle.', criteria, overall_limitations: 'Still frames only.' });

describe('AI SATT coaching observations', () => {
  it('accepts observations, improvements and limitations for all six criteria, in rubric order', () => {
    const parsed = sattReviewSchema.parse(review([...SATT_CRITERION_IDS].reverse().map(entry)));
    expect(parsed.criteria.map(c => c.criterion)).toEqual([...SATT_CRITERION_IDS]);
    expect(parsed.criteria[0]).toMatchObject({ observation: 'Feet look balanced at 0.4s.', coaching_improvement: 'Consider shorter steps into contact.', footage_limitation: 'Camera is behind the player.' });
  });
  it('rejects a review that skips a criterion', () => {
    expect(sattReviewSchema.safeParse(review(SATT_CRITERION_IDS.slice(0, 5).map(entry))).success).toBe(false);
  });
  it('rejects a review that repeats a criterion', () => {
    expect(sattReviewSchema.safeParse(review([...SATT_CRITERION_IDS.slice(0, 5), 'player_control'].map(entry))).success).toBe(false);
  });
  it('rejects a score or a safety verdict', () => {
    const scored = SATT_CRITERION_IDS.map(id => ({ ...entry(id), score: 3 }));
    expect(sattReviewSchema.safeParse(review(scored)).success).toBe(false);
    expect(sattReviewSchema.safeParse({ ...review(SATT_CRITERION_IDS.map(entry)), verdict: 'safe' }).success).toBe(false);
  });
  it('treats saved data that breaks the contract as no review', () => {
    expect(readStoredSattReview({ version: 1, model: 'm', created_at: 'now', frame_count: 16, first_frame_seconds: 0, last_frame_seconds: 5, review: { total_score: 18 } })).toBeNull();
    expect(readStoredSattReview(null)).toBeNull();
  });
  it('spreads sampled frames across the whole clip', () => {
    expect(frameSampleTimes(8, 4)).toEqual([1, 3, 5, 7]);
    expect(frameSampleTimes(0, 4)).toEqual([]);
  });
  it('samples a three-second window around the chosen moment, kept inside the clip', () => {
    expect(frameSampleTimes(10, 4, 5)).toEqual([3.875, 4.625, 5.375, 6.125]);
    expect(frameSampleTimes(10, 2, 9.8)).toEqual([7.75, 9.25]);
    expect(frameSampleTimes(2, 2, 1)).toEqual([0.5, 1.5]);
  });
});
