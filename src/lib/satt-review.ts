import { z } from 'zod';
import { SATT_CRITERION_IDS } from './satt-criteria';

// Preliminary AI coaching observations. The contract deliberately has no score,
// rating, pass/fail or safe/risky field: strict objects reject any extra key.
export const SATT_REVIEW_FRAME_COUNT = 16;
export const SATT_REVIEW_COOLDOWN_SECONDS = 30;
export const SATT_FOCUS_SPAN_SECONDS = 3;
const MAX_FRAME_CHARS = 400_000;

export const SATT_VISIBILITY = ['visible', 'partly_visible', 'not_assessable'] as const;
export type SattVisibility = (typeof SATT_VISIBILITY)[number];
export const visibilityLabels: Record<SattVisibility, string> = {
  visible: 'Visible in the frames',
  partly_visible: 'Partly visible',
  not_assessable: 'Not assessable from this footage',
};

const text = z.string().trim().min(1).max(2000);
const criterionObservationSchema = z.strictObject({
  criterion: z.enum(SATT_CRITERION_IDS),
  visibility: z.enum(SATT_VISIBILITY),
  observation: text,
  coaching_improvement: text,
  footage_limitation: text,
});

export const sattReviewSchema = z.strictObject({
  footage_summary: text,
  criteria: z.array(criterionObservationSchema),
  overall_limitations: text,
}).superRefine((review, ctx) => {
  for (const id of SATT_CRITERION_IDS) {
    const count = review.criteria.filter(c => c.criterion === id).length;
    if (count !== 1) ctx.addIssue({ code: 'custom', message: `Expected exactly one entry for ${id}, received ${count}.` });
  }
}).transform(review => ({
  ...review,
  criteria: [...review.criteria].sort((a, b) => SATT_CRITERION_IDS.indexOf(a.criterion) - SATT_CRITERION_IDS.indexOf(b.criterion)),
}));
export type SattReview = z.infer<typeof sattReviewSchema>;

export const storedSattReviewSchema = z.object({
  version: z.literal(1),
  model: z.string().min(1),
  created_at: z.string().min(1),
  frame_count: z.number().int().positive(),
  first_frame_seconds: z.number().min(0),
  last_frame_seconds: z.number().min(0),
  review: sattReviewSchema,
});
export type StoredSattReview = z.infer<typeof storedSattReviewSchema>;

/** Reads whatever is saved with a clip; anything that does not match the contract is treated as no review. */
export function readStoredSattReview(value: unknown): StoredSattReview | null {
  const parsed = storedSattReviewSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export const sattFramesSchema = z.array(z.object({
  time: z.number().min(0).max(36_000),
  image: z.string().startsWith('data:image/jpeg;base64,').max(MAX_FRAME_CHARS),
})).min(4).max(SATT_REVIEW_FRAME_COUNT);
export type SattFrame = z.infer<typeof sattFramesSchema>[number];

/**
 * Evenly spaced sample times, avoiding the very first and last instant. Without a focus
 * they cover the whole clip; with one they cover a short window centred on that moment.
 */
export function frameSampleTimes(durationSeconds: number, count = SATT_REVIEW_FRAME_COUNT, focusSeconds?: number): number[] {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || count < 1) return [];
  let start = 0;
  let end = durationSeconds;
  if (focusSeconds !== undefined && Number.isFinite(focusSeconds) && durationSeconds > SATT_FOCUS_SPAN_SECONDS) {
    start = Math.min(Math.max(0, focusSeconds - SATT_FOCUS_SPAN_SECONDS / 2), durationSeconds - SATT_FOCUS_SPAN_SECONDS);
    end = start + SATT_FOCUS_SPAN_SECONDS;
  }
  return Array.from({ length: count }, (_, i) => start + ((i + 0.5) / count) * (end - start));
}
