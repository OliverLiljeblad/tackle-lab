import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { SATT_REVIEW_COOLDOWN_SECONDS, sattFramesSchema, type StoredSattReview } from './satt-review';
import { generateSattObservations, SATT_REVIEW_MODEL } from './satt-review.server';

type SattReviewResult =
  | { status: 'ready'; review: StoredSattReview; saved: boolean }
  | { status: 'failed'; message: string };

// Preliminary AI coaching observations from still frames of the coach's own clip.
// Separate from GRAZE first-contact detection and ViViT classification.
export const requestSattReview = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ clipId: z.uuid(), frames: sattFramesSchema }))
  .handler(async ({ data, context }): Promise<SattReviewResult> => {
    const { data: clip, error } = await context.supabase.from('tackle_clips')
      .select('id').eq('id', data.clipId).eq('user_id', context.userId).single();
    if (error || !clip) return { status: 'failed', message: 'This clip is not available in your workspace.' };

    const since = new Date(Date.now() - SATT_REVIEW_COOLDOWN_SECONDS * 1000).toISOString();
    const { count } = await context.supabase.from('tackle_clips')
      .select('id', { count: 'exact', head: true }).eq('user_id', context.userId).gt('ai_review->>created_at', since);
    if (count) return { status: 'failed', message: `An AI review was generated moments ago. Wait ${SATT_REVIEW_COOLDOWN_SECONDS} seconds before requesting another.` };

    const generation = await generateSattObservations(data.frames);
    if (!generation.ok) return { status: 'failed', message: generation.message };

    const review: StoredSattReview = { version: 1, model: SATT_REVIEW_MODEL, created_at: new Date().toISOString(), frame_count: data.frames.length, first_frame_seconds: Math.min(...data.frames.map(f => f.time)), last_frame_seconds: Math.max(...data.frames.map(f => f.time)), review: generation.review };
    const { error: saveError } = await context.supabase.from('tackle_clips')
      .update({ ai_review: review }).eq('id', clip.id).eq('user_id', context.userId).select('id').single();
    if (saveError) console.error('SATT review could not be saved', saveError.message);
    return { status: 'ready', review, saved: !saveError };
  });
