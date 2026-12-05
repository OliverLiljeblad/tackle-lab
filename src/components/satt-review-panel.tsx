import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { AlertTriangle, Eye, EyeOff, Lightbulb, Loader2, ScanEye, Sparkles } from 'lucide-react';
import { SATT_CRITERIA } from '@/lib/satt-criteria';
import { SATT_FOCUS_SPAN_SECONDS, SATT_REVIEW_FRAME_COUNT, visibilityLabels, type StoredSattReview } from '@/lib/satt-review';
import { formatTime } from '@/lib/tackle-model';
import { requestSattReview } from '@/lib/satt-review.functions';
import { extractFrames } from '@/lib/video-frames';
import { Button } from './ui/button';

type Props = { clipId: string | null; videoUrl: string; currentTime: number; duration: number; review: StoredSattReview | null; onReview: (review: StoredSattReview) => void };

export function SattReviewPanel({ clipId, videoUrl, currentTime, duration, review, onReview }: Props) {
  const [scope, setScope] = useState<'whole' | 'moment'>('whole');
  const canFocus = duration > SATT_FOCUS_SPAN_SECONDS;
  const [phase, setPhase] = useState<'idle' | 'frames' | 'model'>('idle');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const request = useServerFn(requestSattReview);
  useEffect(() => { setError(''); setNotice(''); }, [clipId]);
  const busy = phase !== 'idle';

  async function run() {
    if (!clipId || !videoUrl || busy) return;
    const target = clipId;
    setError(''); setNotice(''); setPhase('frames');
    try {
      const frames = await extractFrames(videoUrl, SATT_REVIEW_FRAME_COUNT, scope === 'moment' && canFocus ? currentTime : undefined);
      setPhase('model');
      const result = await request({ data: { clipId: target, frames } });
      if (result.status === 'failed') { setError(result.message); return; }
      onReview(result.review);
      if (!result.saved) setNotice('These observations could not be saved with the video. Export the review now if you want to keep them.');
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'The AI review could not be completed. Please try again.');
    } finally { setPhase('idle'); }
  }

  return <section aria-labelledby="ai-review-heading" className="mt-8 border-t pt-6">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><h2 id="ai-review-heading" className="flex items-center gap-2 text-[15px] font-semibold"><Sparkles size={17} className="shrink-0 text-primary"/>AI coaching observations</h2><p className="mt-1 text-xs text-muted-foreground">Preliminary notes for each of the six SATT criteria.</p></div><span className="small-tag">PRELIMINARY · NOT A SCORE</span></div>
    <div className="mt-4 flex gap-2 rounded-md border bg-card p-4 text-xs leading-6 text-muted-foreground"><AlertTriangle size={15} className="mt-1 shrink-0 text-warning"/><p><strong className="font-semibold text-foreground">A starting point for your own review, not a verdict.</strong> A general-purpose AI model looks at {SATT_REVIEW_FRAME_COUNT} still frames, not the moving video, and can be wrong. This is not a validated SATT score, not a safe or risky classification, and not a safety certification. Check every point against the footage and the <Link to="/safety-guide" className="text-primary underline">safety guide</Link>.</p></div>
    {!clipId ? <p className="mt-4 text-sm text-muted-foreground">AI observations are available for videos you upload to your private workspace. Dataset sample clips are for playback only.</p> : <>
      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><p className="min-w-0 text-xs leading-6 text-muted-foreground">Runs only when you ask. {SATT_REVIEW_FRAME_COUNT} reduced-size still frames spread across this clip are sent to an AI model (OpenAI GPT-6 Astra through Lovable AI) for this review; the video file itself stays in your private storage. Works best with a single tackle filmed from the side; for a longer clip, pause at the tackle and choose the frames around that moment. Each review uses the workspace’s AI credits.</p><div className="grid gap-2"><label className="grid gap-1 text-[11px] font-medium text-muted-foreground">Frames to review<select className="form-input !py-2 text-xs text-foreground" value={canFocus ? scope : 'whole'} disabled={busy || !canFocus} onChange={e => setScope(e.target.value === 'moment' ? 'moment' : 'whole')}><option value="whole">Whole clip</option><option value="moment">{SATT_FOCUS_SPAN_SECONDS} seconds around {formatTime(currentTime)} (current position)</option></select></label><Button disabled={busy || !videoUrl} onClick={run}>{busy ? <Loader2 className="animate-spin"/> : <ScanEye/>}{phase === 'frames' ? 'Preparing frames…' : phase === 'model' ? 'Reviewing frames…' : review ? 'Generate again' : 'Generate AI observations'}</Button></div></div>
      {phase === 'model' && <p role="status" className="notice">The model is reviewing the frames. This usually takes under a minute; keep this page open.</p>}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}
      {review && <div className="mt-6">
        <p className="text-[11px] text-muted-foreground">Generated {new Date(review.created_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })} from {review.frame_count} still frames between {review.first_frame_seconds.toFixed(1)}s and {review.last_frame_seconds.toFixed(1)}s · {review.model}</p>
        <p className="mt-3 max-w-3xl text-sm leading-6"><span className="font-semibold">What the frames show: </span><span className="text-muted-foreground">{review.review.footage_summary}</span></p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">{review.review.criteria.map((item, index) => { const criterion = SATT_CRITERIA.find(c => c.id === item.criterion); return <article key={item.criterion} className="min-w-0 rounded-lg border bg-card p-5">
          <div className="flex items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-sm font-semibold text-primary">{String(index + 1).padStart(2, '0')}</span><div className="min-w-0"><p className="text-[10px] text-muted-foreground">{criterion?.stage}</p><h3 className="mt-1 text-base font-semibold">{criterion?.title ?? item.criterion}</h3></div></div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">{item.visibility === 'not_assessable' ? <EyeOff size={13}/> : <Eye size={13}/>}{visibilityLabels[item.visibility]}</p>
          <div className="mt-3 flex gap-2"><ScanEye size={15} className="mt-1 shrink-0 text-primary"/><div className="min-w-0"><h4 className="text-xs font-semibold">Preliminary observation</h4><p className="mt-1 break-words text-xs leading-6 text-muted-foreground">{item.observation}</p></div></div>
          <div className="mt-3 flex gap-2"><Lightbulb size={15} className="mt-1 shrink-0 text-primary"/><div className="min-w-0"><h4 className="text-xs font-semibold">Possible coaching improvement</h4><p className="mt-1 break-words text-xs leading-6 text-muted-foreground">{item.coaching_improvement}</p></div></div>
          <div className="mt-3 flex gap-2"><AlertTriangle size={15} className="mt-1 shrink-0 text-warning"/><div className="min-w-0"><h4 className="text-xs font-semibold">Footage limitation</h4><p className="mt-1 break-words text-xs leading-6 text-muted-foreground">{item.footage_limitation}</p></div></div>
        </article>; })}</div>
        <p className="mt-4 max-w-3xl text-xs leading-6 text-muted-foreground"><span className="font-semibold text-foreground">Overall limitations: </span>{review.review.overall_limitations}</p>
      </div>}
    </>}
  </section>;
}
