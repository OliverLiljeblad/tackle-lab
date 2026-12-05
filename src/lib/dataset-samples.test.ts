import { describe, expect, it } from 'vitest';
import { annotatedContactTime, datasetSamples, DEFAULT_SAMPLE_ID, SATT_RATING_MAX } from './dataset-samples';
import { SATT_CRITERIA } from './satt-criteria';

describe('Dataset samples', () => {
  it('turns the labelled contact frame into seconds using the clip frame rate', () => {
    expect(annotatedContactTime({ annotatedContactFrame: 107, fps: 30 })).toBeCloseTo(3.5667, 4);
  });
  it('opens on the single showcase clip', () => {
    expect(datasetSamples.filter(s => s.showcase).map(s => s.id)).toEqual([DEFAULT_SAMPLE_ID]);
  });
  it('carries one whole-number dataset rating from 0 to 3 for each of the six criteria', () => {
    for (const s of datasetSamples) {
      expect(s.annotatedSatt).toHaveLength(SATT_CRITERIA.length);
      for (const r of s.annotatedSatt) { expect(Number.isInteger(r)).toBe(true); expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(SATT_RATING_MAX); }
    }
  });
  it('uses the published ratings for showcase clip 634', () => {
    expect(datasetSamples.find(s => s.id === DEFAULT_SAMPLE_ID)?.annotatedSatt).toEqual([3, 2, 3, 2, 3, 1]);
  });
  it('keeps every labelled contact moment inside its clip', () => {
    for (const s of datasetSamples) expect(annotatedContactTime(s)).toBeLessThan(s.duration);
  });
});
