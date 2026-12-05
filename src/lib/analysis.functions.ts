import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

// Replace only the adapter below when the GPU service's agreed API is available.
// Never run Python, CUDA, or inference in the web application's runtime.
export const requestFirstContact = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ clipId: z.uuid() }))
  .handler(async ({ data, context }) => {
    const { data: clip, error } = await context.supabase.from('tackle_clips')
      .select('id, storage_path').eq('id', data.clipId).eq('user_id', context.userId).single();
    if (error || !clip) throw new Error('This clip is not available in your workspace.');
    // Integration seam: sign clip.storage_path for the GPU service, enqueue an
    // authenticated job, then validate its output with firstContactResultSchema.
    // Do not report a negative prediction merely because the service is absent.
    return { status: 'not_connected' as const, message: 'GRAZE is not connected yet. Your video is saved and ready for analysis.' };
  });