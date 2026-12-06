import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ClipboardCheck, Loader2, Save } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { SATT_CRITERIA } from '@/lib/satt-criteria';
import { readCoachRatings, saveCoachRatings, type CoachRatings } from '@/lib/coach-ratings';
import { Button } from './ui/button';

type Props = { clip: { id: string; user_id: string; coach_ratings: unknown }; ownerId: string; onSaved: (ratings: CoachRatings) => void };
export function CoachRatingsPanel({ clip, ownerId, onSaved }: Props) {
  const [ratings, setRatings] = useState(() => readCoachRatings(clip.coach_ratings));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { setRatings(readCoachRatings(clip.coach_ratings)); setError(''); }, [clip.coach_ratings]);
  const dirty = JSON.stringify(ratings) !== JSON.stringify(readCoachRatings(clip.coach_ratings));
  async function save() {
    setBusy(true); setMessage(''); setError('');
    try {
      const saved = await saveCoachRatings(async (id, owner, update) => {
        const { data, error: saveError } = await supabase.from('tackle_clips').update(update)
          .eq('id', id).eq('user_id', owner).select('coach_ratings').single();
        if (saveError) throw new Error('Your ratings could not be saved. Please try again.');
        return data.coach_ratings;
      }, clip, ownerId, ratings);
      onSaved(saved); setMessage('Coach ratings saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Your ratings could not be saved. Please try again.'); }
    finally { setBusy(false); }
  }
  return <section aria-labelledby="coach-ratings-heading" className="mt-8 border-t pt-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="coach-ratings-heading" className="flex items-center gap-2 text-[15px] font-semibold"><ClipboardCheck size={17} className="text-primary"/>Coach SATT ratings</h2><p className="mt-1 text-xs text-muted-foreground">Your own review of this clip · separate from AI observations and dataset labels.</p></div><span className="small-tag">COACH-ENTERED</span></div>
    <div className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">{SATT_CRITERIA.map((criterion, index) => <label key={criterion.id} className="min-w-0 space-y-2"><span className="block text-[10px] text-muted-foreground">SATT {index + 1} · {criterion.stage}</span><span className="block text-sm font-medium">{criterion.title}</span><select aria-label={`Coach rating: ${criterion.title}`} className="form-input w-full" disabled={busy} value={ratings[criterion.id] ?? ''} onChange={e => { setRatings(previous => ({ ...previous, [criterion.id]: e.target.value === '' ? null : Number(e.target.value) })); setMessage(''); setError(''); }}><option value="">Unrated / not assessable</option><option value="0">0 · Did not occur</option><option value="1">1</option><option value="2">2</option><option value="3">3 · Excellent</option></select></label>)}</div>
    <p className="mt-4 max-w-3xl text-xs leading-6 text-muted-foreground">These are your coaching judgments, not an AI score or safety certification. Leave obscured criteria unrated. Use the original rubric for component-specific definitions of 1 and 2; the <Link to="/safety-guide" className="text-primary underline">SATT guide</Link> includes the source.</p>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">{dirty ? 'Unsaved ratings' : 'Ratings saved with this clip; unrated criteria are left blank.'}</p><Button size="sm" disabled={busy || !dirty} onClick={save}>{busy ? <Loader2 className="animate-spin"/> : <Save/>}{busy ? 'Saving…' : 'Save coach ratings'}</Button></div>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}{message && <p role="status" className="mt-3 text-sm text-primary">{message}</p>}
  </section>;
}