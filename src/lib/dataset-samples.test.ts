import { describe, expect, it } from 'vitest';
import { annotatedContactTime, datasetSamples, DEFAULT_SAMPLE_ID } from './dataset-samples';

describe('Dataset samples', () => {
  it('turns the labelled contact frame into seconds using the clip frame rate', () => {
    expect(annotatedContactTime({ annotatedContactFrame: 107, fps: 30 })).toBeCloseTo(3.5667, 4);
  });
  it('opens on the single showcase clip', () => {
    expect(datasetSamples.filter(s => s.showcase).map(s => s.id)).toEqual([DEFAULT_SAMPLE_ID]);
  });
  it('keeps every labelled contact moment inside its clip', () => {
    for (const s of datasetSamples) expect(annotatedContactTime(s)).toBeLessThan(s.duration);
  });
});
