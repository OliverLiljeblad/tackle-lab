import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import type { Session } from '@supabase/supabase-js';
import { ArrowDownToLine, ArrowRight, Check, ChevronLeft, ChevronRight, CircleHelp, Clapperboard, Clock3, Crosshair, Eraser, Expand, FileVideo, Film, Globe, Loader2, Lock, LogOut, Pause, Play, Plus, ScanLine, Search, ShieldCheck, Trash2, Upload, Volume2 } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { requestFirstContact } from '@/lib/analysis.functions';
import { formatTime, validateVideo } from '@/lib/tackle-model';
import { deleteOwnedClip, type ClipDeletionPort, type DeletionMode } from '@/lib/clip-deletion';
import { annotatedContactTime, datasetSamples as samples, DATASET_SOURCE, DEFAULT_SAMPLE_ID, SATT_RATING_MAX } from '@/lib/dataset-samples';
import { SATT_CRITERIA } from '@/lib/satt-criteria';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { AuthDialog } from './auth-dialog';
import { SattReviewPanel } from './satt-review-panel';
import { CoachRatingsPanel } from './coach-ratings-panel';
import { clearedClipReview, hasCoachRatings, readCoachRatings } from '@/lib/coach-ratings';
import { readStoredSattReview } from '@/lib/satt-review';
import { WorkspaceShell } from './workspace-shell';

type Clip = { user_id: string; id: string; title: string; duration_seconds: number; storage_path: string; notes: string; created_at: string; ai_review: unknown; coach_ratings: unknown };


const deletionPort: ClipDeletionPort = {
  async removeVideo(path) {
    const { error } = await supabase.storage.from('tackle-videos').remove([path]);
    if (error) throw new Error('The video could not be removed. Nothing else was deleted; please try again.');
  },
  async deleteRecord(id, ownerId) {
    const { error } = await supabase.from('tackle_clips').delete().eq('id', id).eq('user_id', ownerId);
    if (error) throw error;
  },
  async clearReview(id, ownerId) {
    const { error } = await supabase.from('tackle_clips').update(clearedClipReview).eq('id', id).eq('user_id', ownerId).select('id').single();
    if (error) throw new Error('The review notes, coach ratings, and AI observations could not be deleted. Please try again.');
  },
};

export function VideoWorkspace({ library = false }: { library?: boolean }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [deletion, setDeletion] = useState<{ clip: Clip; mode: DeletionMode } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deletionNotice, setDeletionNotice] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [clips, setClips] = useState<Clip[]>([]);
  const [selected, setSelected] = useState(DEFAULT_SAMPLE_ID);
  const [url, setUrl] = useState(samples.find(s => s.id === DEFAULT_SAMPLE_ID)?.url ?? '');
  const [busy, setBusy] = useState(false);
  const [loadingClips, setLoadingClips] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(samples[0]?.duration ?? 0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState('1');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const player = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // A seek requested before the video can accept it; applied once its metadata loads.
  const pendingSeek = useRef<number | null>(null);
  const analyze = useServerFn(requestFirstContact);
  const clip = clips.find(c => c.id === selected);
  const sample = samples.find(c => c.id === selected) ?? samples[0];
  const isSample = !clip;
  const labelledContact = isSample && sample ? annotatedContactTime(sample) : null;
  const aiReview = clip ? readStoredSattReview(clip.ai_review) : null;

  async function refreshClips() {
    setLoadingClips(true);
    try {
      const { data, error: loadError } = await supabase.from('tackle_clips').select('*').order('created_at', { ascending: false });
      if (loadError) throw loadError;
      setClips(data ?? []);
      const requested = new URLSearchParams(window.location.search).get('clip');
      if (requested && data?.some(c => c.id === requested)) setSelected(requested);
    } catch (e) { setError(e instanceof Error ? e.message : 'Your clips could not be loaded.'); }
    finally { setLoadingClips(false); }
  }
  useEffect(() => {
    const requestedSample = new URLSearchParams(window.location.search).get('sample');
    if (requestedSample && samples.some(s => s.id === requestedSample)) setSelected(requestedSample);
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (session) { void refreshClips(); setAuthOpen(false); }
    else { setClips([]); const requested = new URLSearchParams(window.location.search).get('sample'); setSelected(samples.some(s => s.id === requested) && requested ? requested : DEFAULT_SAMPLE_ID); }
  }, [session?.user.id]);
  useEffect(() => {
    let cancelled = false;
    pendingSeek.current = null;
    setPlaying(false); setUrl(''); setNotice(''); setError(''); setNotes(clip?.notes ?? '');
    if (clip) {
      setTime(0); setDuration(clip.duration_seconds);
      supabase.storage.from('tackle-videos').createSignedUrl(clip.storage_path, 3600).then(({ data, error: signError }) => {
        if (cancelled) return;
        if (signError) setError(signError.message); else setUrl(data?.signedUrl ?? '');
      });
    } else if (sample) { setTime(0); setDuration(sample.duration); setUrl(sample.url); }
    return () => { cancelled = true; };
  }, [selected, clip?.id]);


  function chooseFile(next: File | undefined) {
    if (!next) return;
    const problem = validateVideo(next); setError(problem ?? '');
    if (!problem) { setFile(next); setTitle(next.name.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ')); }
  }
  function openUpload() { setError(''); setUploadOpen(true); }
  async function upload() {
    if (!file || !title.trim()) return;
    if (!session) { setAuthOpen(true); return; }
    const problem = validateVideo(file); if (problem) { setError(problem); return; }
    setBusy(true); setError('');
    const path = `${session.user.id}/${crypto.randomUUID()}.${file.name.split('.').pop()?.toLowerCase() ?? 'mp4'}`;
    let stored = false;
    try {
      const { error: uploadError } = await supabase.storage.from('tackle-videos').upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;
      stored = true;
      const { data, error: insertError } = await supabase.from('tackle_clips').insert({ title: title.trim(), storage_path: path }).select('*').single();
      if (insertError) throw insertError;
      setClips(previous => [data, ...previous]); setSelected(data.id); setUploadOpen(false); setFile(null); setTitle('');
    } catch (e) {
      if (stored) await supabase.storage.from('tackle-videos').remove([path]);
      setError(e instanceof Error ? e.message : 'Upload failed. Please try again.');
    } finally { setBusy(false); }
  }
  function seek(next: number) { const value = Math.max(0, Math.min(duration, next)); setTime(value); if (video.current && video.current.readyState >= 1) video.current.currentTime = value; else pendingSeek.current = value; }
  function jumpToLabelledContact() { if (!isSample || !sample) return; video.current?.pause(); seek((sample.annotatedContactFrame + 0.5) / sample.fps); }
  async function togglePlay() {
    if (!video.current) return;
    try { if (playing) video.current.pause(); else await video.current.play(); } catch { setError('This video cannot play in your browser. Try an MP4 with H.264 encoding.'); }
  }
  async function runAnalysis() {
    if (!clip) { setNotice('GRAZE is not connected yet. This dataset clip is available for playback only.'); return; }
    setBusy(true); setError('');
    try { const result = await analyze({ data: { clipId: clip.id } }); setNotice(result.message); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not request analysis.'); }
    finally { setBusy(false); }
  }
  async function saveNotes() {
    if (!clip) return;
    setBusy(true);
    const { error: saveError } = await supabase.from('tackle_clips').update({ notes }).eq('id', clip.id);
    setBusy(false);
    if (saveError) setError(saveError.message); else { setClips(cs => cs.map(c => c.id === clip.id ? { ...c, notes } : c)); setNotice('Review notes saved.'); }
  }
  function openDeletion(target: Clip, mode: DeletionMode) {
    setDeleteError(''); setDeletionNotice(''); setDeletion({ clip: target, mode });
  }
  async function confirmDeletion() {
    if (!deletion || !session || deleting) return;
    const target = deletion.clip;
    const mode = deletion.mode;
    setDeleting(true); setDeleteError('');
    try {
      await deleteOwnedClip(deletionPort, target, session.user.id, mode);
      if (mode === 'video') {
        if (selected === target.id) { video.current?.pause(); setUrl(''); setSelected(DEFAULT_SAMPLE_ID); }
        setClips(cs => cs.filter(c => c.id !== target.id));
        setDeletionNotice('Video, saved review notes, coach ratings, and AI observations removed from your workspace.');
      } else {
        setClips(cs => cs.map(c => c.id === target.id ? { ...c, ...clearedClipReview } : c));
        if (selected === target.id) setNotes('');
        setDeletionNotice('Review notes, coach ratings, and AI observations deleted. Your video is still available.');
      }
      setDeletion(null);
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Deletion could not be completed. Please try again.');
    } finally { setDeleting(false); }
  }
  function exportReview() {
    const data = { title: clip?.title ?? sample?.title, source: isSample ? 'kaggle_tacklenet_sample' : 'uploaded_video', model_status: 'not_connected', first_contact: null, dataset_annotation: isSample && sample ? { label: 'Hand-labelled by the TackleNet researchers. Not a model prediction.', first_contact_frame: sample.annotatedContactFrame, fps: sample.fps, satt_ratings_0_to_3: Object.fromEntries(SATT_CRITERIA.map((c, i) => [c.id, sample.annotatedSatt[i] ?? null])), satt_note: 'Ratings by a trained observer for the TackleNet dataset. Not a model result and not a safety certification.' } : null, notes: clip?.notes ?? '', coach_satt_ratings: clip && hasCoachRatings(clip.coach_ratings) ? { source: 'coach_entered', disclaimer: 'Coach-entered ratings, 0–3; null means unrated. Separate from AI observations. Not a safety certification.', ratings: readCoachRatings(clip.coach_ratings) } : null, ai_coaching_observations: aiReview ? { disclaimer: 'Preliminary AI observations from still frames. Not a validated SATT score, safe/risky classification, or safety certification.', ...aiReview } : null };
    const objectUrl = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = objectUrl; a.download = 'tackle-review.json'; a.click(); URL.revokeObjectURL(objectUrl);
  }
  const visibleSamples = samples.filter(s => s.title.toLowerCase().includes(query.toLowerCase()) && filter === 'all');
  const visibleClips = clips.filter(c => c.title.toLowerCase().includes(query.toLowerCase()) && filter === 'all');

  return <WorkspaceShell active={library ? 'library' : 'review'}><main className="workspace-main"><div className="page-heading"><div><div className="eyebrow">THE DETAILS MAKE THE DIFFERENCE</div><h1>{library ? 'Video library' : 'Every tackle. A clearer picture.'}</h1><p className="mt-2 text-sm text-muted-foreground">{library ? 'Your practice footage, in one place.' : 'Find the first contact. Focus your next coaching conversation.'}</p></div><div className="flex items-center gap-2">{session ? <Button variant="ghost" size="icon" title="Sign out" aria-label="Sign out" onClick={() => supabase.auth.signOut()}><LogOut/></Button> : <Button variant="ghost" onClick={() => setAuthOpen(true)}>Sign in</Button>}<Button onClick={openUpload} className="h-10"><Plus/>Upload video</Button></div></div>
    {!library && <div className="stat-grid"><div className="stat"><span className="stat-icon"><Film/></span><div><p>Videos in your workspace</p><strong>{clips.length.toString().padStart(2, '0')}</strong><span className="stat-detail">Private practice footage</span></div></div><div className="stat"><span className="stat-icon"><Crosshair/></span><div><p>First-contact detection</p><strong className="stat-word">GRAZE</strong><span className="stat-detail"><span className="size-1.5 rounded-full bg-warning"/>Awaiting connection</span></div></div><div className="stat"><span className="stat-icon"><ShieldCheck/></span><div><p>Tackle classification</p><strong className="stat-word">Up next</strong><span className="stat-detail">ViViT · Risky / safe</span></div><span className="small-tag ml-auto">PHASE 02</span></div></div>}
    {!library && <><div className="section-heading"><h2>Review workspace</h2><span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-1.5 rounded-full bg-primary"/>{isSample ? 'TackleNet dataset clip' : 'Private video'}</span></div><div className="review-grid"><section className="min-w-0"><div ref={player} className="video-player"><div className="video-image">{url ? <video key={url} ref={video} src={url} poster={isSample ? sample?.thumbnail : undefined} preload="metadata" playsInline onLoadedMetadata={async e => { const seconds = e.currentTarget.duration; if (pendingSeek.current !== null) { e.currentTarget.currentTime = Number.isFinite(seconds) ? Math.min(pendingSeek.current, seconds) : pendingSeek.current; pendingSeek.current = null; } if (Number.isFinite(seconds)) { setDuration(seconds); if (clip && clip.duration_seconds !== seconds) { setClips(cs => cs.map(c => c.id === clip.id ? { ...c, duration_seconds: seconds } : c)); await supabase.from('tackle_clips').update({ duration_seconds: seconds }).eq('id', clip.id); } } }} onTimeUpdate={e => setTime(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => setError('This video format is not supported by your browser. Try H.264 MP4.')} /> : <div className="flex h-full items-center justify-center"><Loader2 className="animate-spin"/></div>}<div className="video-top"><span className="video-label"><span className="size-1.5 rounded-full bg-primary"/>{isSample ? (sample?.showcase ? 'TACKLENET SHOWCASE' : 'TACKLENET SAMPLE') : 'PRACTICE FOOTAGE'}</span><span className="video-label">ORIGINAL VIDEO</span></div><div className="video-bottom"><span>{clip?.title ?? sample?.title}</span><span className="video-label">{formatTime(time)}</span></div></div><div className="playback-controls"><Button variant="ghost" size="icon" className="text-player-foreground hover:bg-player-muted" aria-label={playing ? 'Pause video' : 'Play video'} onClick={togglePlay}>{playing ? <Pause fill="currentColor"/> : <Play fill="currentColor"/>}</Button><span className="time-code">{formatTime(time)}<span className="text-player-subtle"> / {formatTime(duration)}</span></span><input aria-label="Video timeline" type="range" min={0} max={duration || 1} step={0.01} value={time} onChange={e => seek(Number(e.target.value))} className="player-range"/><select title="Playback speed" aria-label="Playback speed" className="speed-select" value={speed} onChange={e => { setSpeed(e.target.value); if (video.current) video.current.playbackRate = Number(e.target.value); }}><option value="0.5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><Button size="icon" variant="ghost" className="text-player-foreground hover:bg-player-muted hidden sm:inline-flex" aria-label="Toggle mute" title="Toggle mute" onClick={() => { if (video.current) video.current.muted = !video.current.muted; }}><Volume2/></Button><Button size="icon" variant="ghost" className="text-player-foreground hover:bg-player-muted" title="Fullscreen" aria-label="Fullscreen" onClick={() => player.current?.requestFullscreen()}><Expand/></Button></div></div><div className="timeline"><div className="flex items-center justify-between"><span className="text-xs font-medium">Contact timeline</span><div className="flex items-center gap-1"><Button size="icon" variant="ghost" title="Previous frame" aria-label="Previous frame" onClick={() => seek(time - 1/(isSample ? sample?.fps ?? 30 : 30))}><ChevronLeft/></Button><span className="text-xs text-muted-foreground">Frame preview</span><Button size="icon" variant="ghost" title="Next frame" aria-label="Next frame" onClick={() => seek(time + 1/(isSample ? sample?.fps ?? 30 : 30))}><ChevronRight/></Button></div></div><div className="timeline-track">{Array.from({ length: 48 }, (_, i) => <span key={i} className="tick"/>)}{labelledContact !== null && duration > 0 && <button type="button" className="label-marker" style={{ left: `${Math.min(100, labelledContact / duration * 100)}%` }} title="Jump to dataset-labelled contact" aria-label="Jump to dataset-labelled contact on the timeline" onClick={jumpToLabelledContact}/>}</div>{labelledContact !== null && <p className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground"><span className="label-marker-key"/>Dataset-labelled first contact · not a model prediction</p>}<div className="flex justify-between text-[10px] text-muted-foreground"><span>00:00</span><span>{formatTime(duration / 2)}</span><span>{formatTime(duration)}</span></div></div></section>
    <aside className="result-panel"><div className="flex items-center justify-between gap-2 border-b pb-4"><h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold"><ScanLine size={17} className="shrink-0 text-primary"/>First-contact analysis</h3><span className="small-tag">GRAZE</span></div><div className="result-content"><span className="eyebrow">ANALYSIS STATUS</span><div className="result-symbol"><PlugIcon/></div><h3>Awaiting analysis</h3><p>{isSample ? 'Real TackleNet footage is ready to play. GRAZE has not analyzed this clip.' : 'Your video is saved. Connect GRAZE to get a first-contact result.'}</p></div><div className="result-metrics"><div><span>Model connection</span><strong className="!text-sm">Not connected</strong></div><Clock3 size={20} className="text-muted-foreground"/></div>{labelledContact !== null && sample && <div className="dataset-label"><div className="flex items-center justify-between gap-2"><span className="eyebrow">DATASET LABEL</span><span className="small-tag">HAND-LABELLED</span></div><strong>First contact at {labelledContact.toFixed(2)} s</strong><span>Frame {sample.annotatedContactFrame} · marked by the TackleNet researchers, not predicted by GRAZE.</span><Button variant="outline" size="sm" className="mt-2 w-full" onClick={jumpToLabelledContact}><Crosshair/>Jump to labelled contact</Button></div>}<Button className="w-full" disabled={busy} onClick={runAnalysis}>{busy ? <Loader2 className="animate-spin"/> : <Crosshair/>}Analyze first contact</Button><Button variant="outline" className="mt-2 w-full" onClick={exportReview}><ArrowDownToLine/>Export review</Button><p className="result-disclaimer"><CircleHelp size={14}/>No prediction yet. GRAZE runs on your separate GPU service.</p><div className="future-model"><ShieldCheck size={18}/><div><Link to="/safety-guide" className="text-primary"><strong>Tackle safety guide ↗</strong></Link><span>Six SATT coaching criteria</span></div><span className="small-tag">GUIDE</span></div></aside></div>{(error || notice) && !uploadOpen && <p role="status" className="notice">{error || notice}</p>}{clip && <div className="notes-section"><label className="text-sm font-medium" htmlFor="notes">Coach’s review notes</label><textarea id="notes" className="form-input mt-2" rows={2} value={notes} onChange={e => setNotes(e.target.value)}/><div className="mt-2 flex flex-wrap justify-between gap-2"><div className="flex flex-wrap gap-1"><Button variant="ghost" size="sm" disabled={busy || deleting} onClick={() => openDeletion(clip, 'video')}><Trash2/>Delete video & review</Button><Button variant="ghost" size="sm" disabled={busy || deleting || !notes.trim() && !clip.notes.trim() && !clip.ai_review && !hasCoachRatings(clip.coach_ratings)} onClick={() => openDeletion(clip, 'review')}><Trash2/>Delete review only</Button></div><Button size="sm" disabled={busy} onClick={saveNotes}>Save notes</Button></div></div>}{isSample && sample && <section aria-labelledby="dataset-satt-heading" className="mt-8 border-t pt-6"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><h2 id="dataset-satt-heading" className="flex items-center gap-2 text-[15px] font-semibold"><ShieldCheck size={17} className="shrink-0 text-primary"/>Dataset SATT ratings</h2><p className="mt-1 text-xs text-muted-foreground">How a trained observer rated this clip for the TackleNet dataset, from 0 (did not occur) to {SATT_RATING_MAX} (excellent).</p></div><span className="small-tag">HAND-RATED · DATASET LABEL</span></div><ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{SATT_CRITERIA.map((c, i) => { const rating = sample.annotatedSatt[i] ?? 0; return <li key={c.id} className="satt-rating"><div className="min-w-0"><span className="eyebrow">{`SATT ${i + 1} · ${c.stage.toUpperCase()}`}</span><strong>{c.title}</strong></div><span className="satt-rating-value" aria-label={`${c.title}: ${rating} out of ${SATT_RATING_MAX}`}>{rating}<small> / {SATT_RATING_MAX}</small></span><span className="satt-rating-bar" aria-hidden="true">{Array.from({ length: SATT_RATING_MAX }, (_, step) => <span key={step} className={step < rating ? 'filled' : ''}/>)}</span></li>; })}</ul><p className="mt-3 max-w-3xl text-xs leading-6 text-muted-foreground">These are the researchers’ own labels published with the dataset, not a result from GRAZE, ViViT, or the AI observations, and not a safety certification. See the <Link to="/safety-guide" className="text-primary underline">safety guide</Link> for what each criterion means.</p></section>}{clip && session && <CoachRatingsPanel key={clip.id} clip={clip} ownerId={session.user.id} onSaved={ratings => { const target = clip.id; setClips(cs => cs.map(c => c.id === target ? { ...c, coach_ratings: ratings } : c)); }}/>}<SattReviewPanel clipId={clip?.id ?? null} videoUrl={clip ? url : ''} currentTime={time} duration={duration} review={aiReview} onReview={next => { if (clip) setClips(cs => cs.map(c => c.id === clip.id ? { ...c, ai_review: next } : c)); }}/></>}
    {deletionNotice && <p role="status" className="notice">{deletionNotice}</p>}<section className="library-section"><div className="section-heading"><div className="flex items-center gap-3"><h2>{library ? 'All videos' : 'Recent videos'}</h2><span className="count-badge">{clips.length + samples.length}</span></div>{!library && <Button variant="link" size="sm" asChild><Link to="/library">View library<ArrowRight/></Link></Button>}</div><div className="library-toolbar"><div className="flex gap-1"><Button size="sm" variant="ghost" className={filter === 'all' ? 'filter-active' : ''} onClick={() => setFilter('all')}>All videos</Button><Button size="sm" variant="ghost" className={filter === 'contact' ? 'filter-active' : ''} onClick={() => setFilter('contact')}>Contact</Button><Button size="sm" variant="ghost" className={filter === 'no-contact' ? 'filter-active' : ''} onClick={() => setFilter('no-contact')}>No contact</Button></div><label className="search-field"><Search size={15}/><input aria-label="Search videos" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search videos…"/></label></div><div className="library-group" aria-labelledby="own-videos-heading"><div className="library-group-heading"><div className="flex min-w-0 items-center gap-2"><Lock size={14} className="shrink-0 text-primary"/><h3 id="own-videos-heading">Your videos</h3><span className="count-badge">{clips.length}</span></div><span className="library-group-note">{session ? 'Private · only you can see these' : 'Sign in to upload your own private videos'}</span></div>{loadingClips && <div className="py-4 text-sm text-muted-foreground">Loading your clips…</div>}{session ? <><div className="clip-grid">{visibleClips.map(c => <div key={c.id} className="relative min-w-0"><Button variant="ghost" className={`clip-card w-full ${selected === c.id ? 'selected' : ''}`} onClick={() => { setSelected(c.id); if (library) window.location.href = `/?clip=${encodeURIComponent(c.id)}`; }}><div className="clip-thumbnail uploaded-thumbnail"><FileVideo size={35}/><span className="clip-duration">{formatTime(c.duration_seconds)}</span></div><div className="clip-info"><strong>{c.title}</strong><span>Private video · {new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span><div className="clip-status pending"><Clock3 size={12}/>Awaiting GRAZE</div></div></Button><div className="absolute right-2 top-2 flex gap-1"><Button variant="outline" size="icon" className="size-8 bg-background" disabled={busy || deleting} title={`Delete video and review: ${c.title}`} aria-label={`Delete video and review: ${c.title}`} onClick={() => openDeletion(c, 'video')}><Trash2 size={15}/></Button>{Boolean(c.notes.trim() || c.ai_review || hasCoachRatings(c.coach_ratings)) && <Button variant="outline" size="icon" className="size-8 bg-background" disabled={busy || deleting} title={`Delete review notes, coach ratings, and AI observations: ${c.title}`} aria-label={`Delete review notes, coach ratings, and AI observations: ${c.title}`} onClick={() => openDeletion(c, 'review')}><Eraser size={15}/></Button>}</div></div>)}<Button variant="ghost" className="upload-tile" onClick={openUpload}><span className="upload-tile-icon"><Upload size={21}/></span><strong>Add your next clip</strong><span>MP4, MOV, or WebM</span><span className="text-primary text-xs font-medium mt-2">Upload video <Plus size={12} className="inline"/></span></Button></div>{!loadingClips && clips.length > 0 && !visibleClips.length && <p className="py-4 text-sm text-muted-foreground">{filter === 'all' ? 'None of your videos match your search.' : 'No video has a first-contact result yet. This filter fills in once GRAZE is connected.'}</p>}</> : <div className="library-signin"><p>Your uploaded videos appear here, kept private to your account.</p><Button size="sm" variant="outline" onClick={() => setAuthOpen(true)}>Sign in to upload</Button></div>}</div><div className="library-group" aria-labelledby="public-library-heading"><div className="library-group-heading"><div className="flex min-w-0 items-center gap-2"><Globe size={14} className="shrink-0 text-primary"/><h3 id="public-library-heading">Public library</h3><span className="count-badge">{samples.length}</span></div><span className="library-group-note">TackleNet dataset · hand-labelled, not model results</span></div><div className="clip-grid">{visibleSamples.map((s, i) => <Button key={s.id} variant="ghost" className={`clip-card ${selected === s.id ? 'selected' : ''}`} onClick={() => { setSelected(s.id); if (library) window.location.href = `/?sample=${s.id}`; }}><div className="clip-thumbnail"><img src={s.thumbnail} alt={`TackleNet practice video ${s.title}`}/><span className="sample-tag">{s.showcase ? 'SHOWCASE' : 'SAMPLE'}</span><span className="clip-play"><Play size={15} fill="currentColor"/></span><span className="clip-duration">{formatTime(s.duration)}</span></div><div className="clip-info"><strong>{s.title}</strong><span>{s.detail}</span><div className="clip-status pending"><Clock3 size={12}/>Not analyzed · contact labelled<span className="ml-auto text-muted-foreground">Dataset</span></div></div></Button>)}</div>{!visibleSamples.length && <p className="py-4 text-sm text-muted-foreground">{filter === 'all' ? 'No public videos match your search.' : 'No video has a first-contact result yet. This filter fills in once GRAZE is connected.'}</p>}</div></section><section aria-labelledby="retention-heading" className="mt-8 border-t pt-6"><h2 id="retention-heading" className="text-sm font-semibold">Footage & review retention</h2><div className="mt-2 max-w-3xl space-y-2 text-sm leading-6 text-muted-foreground"><p>Your uploaded videos, saved review notes, coach SATT ratings, and saved AI coaching observations are kept in your private workspace until you delete them. There is no automatic expiry.</p><p>When you ask for AI coaching observations, 16 reduced-size still frames from that video are sent to an AI model for that one review. The model service is listed as keeping no copy of them afterwards; the video file itself is not sent.</p><p>Delete review only clears the saved notes, coach ratings, and AI observations and keeps the video. Delete video & review removes both the stored video and its review record from the active workspace; it cannot be undone in the app. Public TackleNet dataset samples are not your uploads and cannot be deleted here.</p><p>Daily database backups may retain deleted review records for up to roughly 14 days. Video files are not included in these database backups. Downloads and exported reviews you have saved elsewhere are not deleted by TackleLab.</p></div></section><footer className="workspace-footer"><span>TackleLab · Research preview</span><a href={DATASET_SOURCE} target="_blank" rel="noreferrer" className="text-primary">TackleNet · Ahsan Zaidi · CC BY 4.0 ↗</a><span className="flex items-center gap-1.5"><ShieldCheck size={13}/>Coach-led review. Not a medical assessment.</span></footer>
  </main><Dialog open={Boolean(deletion)} onOpenChange={open => { if (!open && !deleting) { setDeletion(null); setDeleteError(''); } }}><DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg" onEscapeKeyDown={e => { if (deleting) e.preventDefault(); }} onInteractOutside={e => { if (deleting) e.preventDefault(); }}><DialogTitle>{deletion?.mode === 'video' ? 'Delete video and review?' : 'Delete review notes, coach ratings, and AI observations?'}</DialogTitle><DialogDescription className="break-words">{deletion?.mode === 'video' ? `Remove “${deletion.clip.title}”, its stored video, and all saved review notes, coach ratings, and AI observations from your workspace?` : `Clear all review notes, coach ratings, and AI observations for “${deletion?.clip.title ?? ''}”? The uploaded video will remain available. Unsaved notes and coach ratings in this review will also be cleared.`}</DialogDescription><p className="text-sm leading-6 text-muted-foreground">This cannot be undone in the app. Deleted review records may remain in daily database backups for up to roughly 14 days. Copies you downloaded or exported are not affected.</p>{deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}<div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={deleting} onClick={() => setDeletion(null)}>Cancel</Button><Button variant="destructive" disabled={deleting || !session} onClick={confirmDeletion}>{deleting ? <Loader2 className="animate-spin"/> : <Trash2/>}{deleting ? 'Deleting…' : deletion?.mode === 'video' ? 'Delete video & review' : 'Delete review notes'}</Button></div></DialogContent></Dialog><AuthDialog open={authOpen} onOpenChange={setAuthOpen}/><Dialog open={uploadOpen} onOpenChange={setUploadOpen}><DialogContent><DialogTitle>Upload a practice video</DialogTitle><DialogDescription>Your clip stays private in your coach workspace. Videos, saved review notes, coach ratings, and AI observations are retained until you delete them; there is no automatic expiry.</DialogDescription><div role="presentation" className="drop-zone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); chooseFile(e.dataTransfer.files[0]); }}><Upload size={28}/><strong>{file?.name ?? 'Drop your video here'}</strong><span>{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : 'MP4, MOV, WebM · Up to 50 MB'}</span><Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>{file ? 'Choose another video' : 'Browse files'}</Button><input ref={fileInput} aria-label="Video file" type="file" accept="video/mp4,video/webm,video/quicktime,.mov" className="sr-only" onChange={e => chooseFile(e.target.files?.[0])}/></div><label className="text-sm font-medium">Video title<input className="form-input mt-1" value={title} maxLength={200} onChange={e => setTitle(e.target.value)} placeholder="e.g. Tuesday practice — tackle 01"/></label>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button disabled={!file || !title.trim() || busy} onClick={upload}>{busy ? <Loader2 className="animate-spin"/> : <Upload/>}{busy ? 'Uploading video…' : session ? 'Save video to workspace' : 'Sign in to save video'}</Button></DialogContent></Dialog></WorkspaceShell>;
}
function PlugIcon() { return <Clapperboard size={26}/>; }