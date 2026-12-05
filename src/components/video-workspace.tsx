import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import type { Session } from '@supabase/supabase-js';
import { ArrowDownToLine, ArrowRight, Check, ChevronLeft, ChevronRight, CircleHelp, Clapperboard, Clock3, Crosshair, Expand, FileVideo, Film, Loader2, LogOut, Pause, Play, Plus, ScanLine, Search, ShieldCheck, Trash2, Upload, Volume2 } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { requestFirstContact } from '@/lib/analysis.functions';
import { formatTime, validateVideo } from '@/lib/tackle-model';
import practice from '@/assets/practice.asset.json';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { AuthDialog } from './auth-dialog';
import { WorkspaceShell } from './workspace-shell';

type Clip = { id: string; title: string; duration_seconds: number; storage_path: string; notes: string; created_at: string };
const samples = [
  { id: 'sample-1', title: 'Open-field tackle', detail: 'Practice · Sideline view', contact: true, time: 2.4, duration: 8 },
  { id: 'sample-2', title: 'Approach & pursuit', detail: 'Practice · Wide view', contact: false, time: 0, duration: 6 },
  { id: 'sample-3', title: 'Shoulder contact drill', detail: 'Practice · Close view', contact: true, time: 1.8, duration: 7 },
];

export function VideoWorkspace({ library = false }: { library?: boolean }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [clips, setClips] = useState<Clip[]>([]);
  const [selected, setSelected] = useState('sample-1');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingClips, setLoadingClips] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [time, setTime] = useState(2.4);
  const [duration, setDuration] = useState(8);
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
  const analyze = useServerFn(requestFirstContact);
  const clip = clips.find(c => c.id === selected);
  const sample = samples.find(c => c.id === selected) ?? samples[0];
  const isSample = !clip;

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
    else { setClips([]); const requested = new URLSearchParams(window.location.search).get('sample'); setSelected(samples.some(s => s.id === requested) && requested ? requested : 'sample-1'); }
  }, [session?.user.id]);
  useEffect(() => {
    let cancelled = false;
    setPlaying(false); setUrl(''); setNotice(''); setError(''); setNotes(clip?.notes ?? '');
    if (clip) {
      setTime(0); setDuration(clip.duration_seconds);
      supabase.storage.from('tackle-videos').createSignedUrl(clip.storage_path, 3600).then(({ data, error: signError }) => {
        if (cancelled) return;
        if (signError) setError(signError.message); else setUrl(data?.signedUrl ?? '');
      });
    } else if (sample) { setTime(sample.time); setDuration(sample.duration); }
    return () => { cancelled = true; };
  }, [selected, clip?.id]);
  useEffect(() => {
    if (!playing || !isSample) return;
    const timer = window.setInterval(() => setTime(t => { if (t >= duration) { setPlaying(false); return 0; } return Math.min(duration, t + 0.1 * Number(speed)); }), 100);
    return () => window.clearInterval(timer);
  }, [playing, isSample, duration, speed]);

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
  function seek(next: number) { const value = Math.max(0, Math.min(duration, next)); setTime(value); if (video.current) video.current.currentTime = value; }
  async function togglePlay() {
    if (isSample) { if (time >= duration) setTime(0); setPlaying(p => !p); return; }
    if (!video.current) return;
    try { if (playing) video.current.pause(); else await video.current.play(); } catch { setError('This video cannot play in your browser. Try an MP4 with H.264 encoding.'); }
  }
  async function runAnalysis() {
    if (!clip) return;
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
  async function deleteClip() {
    if (!clip || !window.confirm(`Delete “${clip.title}” and its video?`)) return;
    setBusy(true);
    const { error: removeError } = await supabase.storage.from('tackle-videos').remove([clip.storage_path]);
    if (removeError) { setError(removeError.message); setBusy(false); return; }
    const { error: rowError } = await supabase.from('tackle_clips').delete().eq('id', clip.id);
    if (rowError) setError(rowError.message); else { setClips(cs => cs.filter(c => c.id !== clip.id)); setSelected('sample-1'); }
    setBusy(false);
  }
  function exportReview() {
    const data = { title: clip?.title ?? sample?.title, source: isSample ? 'illustrative_sample_not_model_inference' : 'uploaded_video', model_status: 'not_connected', first_contact: isSample ? { detected: sample?.contact, time_seconds: sample?.contact ? sample.time : null } : null, notes: clip?.notes ?? '' };
    const objectUrl = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = objectUrl; a.download = 'tackle-review.json'; a.click(); URL.revokeObjectURL(objectUrl);
  }
  const visibleSamples = samples.filter(s => s.title.toLowerCase().includes(query.toLowerCase()) && (filter === 'all' || (filter === 'contact' ? s.contact : !s.contact)));
  const visibleClips = clips.filter(c => c.title.toLowerCase().includes(query.toLowerCase()) && filter === 'all');

  return <WorkspaceShell active={library ? 'library' : 'review'}><main className="workspace-main"><div className="page-heading"><div><div className="eyebrow">THE DETAILS MAKE THE DIFFERENCE</div><h1>{library ? 'Video library' : 'Every tackle. A clearer picture.'}</h1><p className="mt-2 text-sm text-muted-foreground">{library ? 'Your practice footage, in one place.' : 'Find the first contact. Focus your next coaching conversation.'}</p></div><div className="flex items-center gap-2">{session ? <Button variant="ghost" size="icon" title="Sign out" aria-label="Sign out" onClick={() => supabase.auth.signOut()}><LogOut/></Button> : <Button variant="ghost" onClick={() => setAuthOpen(true)}>Sign in</Button>}<Button onClick={openUpload} className="h-10"><Plus/>Upload video</Button></div></div>
    {!library && <div className="stat-grid"><div className="stat"><span className="stat-icon"><Film/></span><div><p>Videos in your workspace</p><strong>{clips.length.toString().padStart(2, '0')}</strong><span className="stat-detail">Private practice footage</span></div></div><div className="stat"><span className="stat-icon"><Crosshair/></span><div><p>First-contact detection</p><strong className="stat-word">GRAZE</strong><span className="stat-detail"><span className="size-1.5 rounded-full bg-warning"/>Awaiting connection</span></div></div><div className="stat"><span className="stat-icon"><ShieldCheck/></span><div><p>Tackle classification</p><strong className="stat-word">Up next</strong><span className="stat-detail">ViViT · Risky / safe</span></div><span className="small-tag ml-auto">PHASE 02</span></div></div>}
    {!library && <><div className="section-heading"><h2>Review workspace</h2><span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-1.5 rounded-full bg-primary"/>{isSample ? 'Illustrative sample' : 'Private video'}</span></div><div className="review-grid"><section className="min-w-0"><div ref={player} className="video-player"><div className="video-image">{isSample ? <img src={practice.url} alt="Illustrative American football practice tackle"/> : url ? <video ref={video} src={url} playsInline onLoadedMetadata={async e => { const seconds = e.currentTarget.duration; if (Number.isFinite(seconds)) { setDuration(seconds); if (clip && clip.duration_seconds !== seconds) { setClips(cs => cs.map(c => c.id === clip.id ? { ...c, duration_seconds: seconds } : c)); await supabase.from('tackle_clips').update({ duration_seconds: seconds }).eq('id', clip.id); } } }} onTimeUpdate={e => setTime(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => setError('This video format is not supported by your browser. Try H.264 MP4.')} /> : <div className="flex h-full items-center justify-center"><Loader2 className="animate-spin"/></div>}<div className="video-top"><span className="video-label"><span className="size-1.5 rounded-full bg-primary"/>{isSample ? 'SAMPLE REVIEW' : 'PRACTICE FOOTAGE'}</span><span className="video-label">{isSample ? 'ILLUSTRATIVE IMAGE' : 'ORIGINAL VIDEO'}</span></div>{isSample && sample?.contact && <div className="contact-target"><span className="contact-target-label"><Crosshair size={12}/>First contact</span></div>}<div className="video-bottom"><span>{clip?.title ?? sample?.title}</span><span className="video-label">{formatTime(time)}</span></div></div><div className="playback-controls"><Button variant="ghost" size="icon" className="text-player-foreground hover:bg-player-muted" aria-label={playing ? 'Pause video' : 'Play video'} onClick={togglePlay}>{playing ? <Pause fill="currentColor"/> : <Play fill="currentColor"/>}</Button><span className="time-code">{formatTime(time)}<span className="text-player-subtle"> / {formatTime(duration)}</span></span><input aria-label="Video timeline" type="range" min={0} max={duration || 1} step={0.01} value={time} onChange={e => seek(Number(e.target.value))} className="player-range"/><select title="Playback speed" aria-label="Playback speed" className="speed-select" value={speed} onChange={e => { setSpeed(e.target.value); if (video.current) video.current.playbackRate = Number(e.target.value); }}><option value="0.5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><Button size="icon" variant="ghost" className="text-player-foreground hover:bg-player-muted hidden sm:inline-flex" aria-label="Toggle mute" title="Toggle mute" disabled={isSample} onClick={() => { if (video.current) video.current.muted = !video.current.muted; }}><Volume2/></Button><Button size="icon" variant="ghost" className="text-player-foreground hover:bg-player-muted" title="Fullscreen" aria-label="Fullscreen" onClick={() => player.current?.requestFullscreen()}><Expand/></Button></div></div><div className="timeline"><div className="flex items-center justify-between"><span className="text-xs font-medium">Contact timeline</span><div className="flex items-center gap-1"><Button size="icon" variant="ghost" title="Previous frame (30 fps preview)" aria-label="Previous frame" onClick={() => seek(time - 1/30)}><ChevronLeft/></Button><span className="text-xs text-muted-foreground">Frame preview</span><Button size="icon" variant="ghost" title="Next frame (30 fps preview)" aria-label="Next frame" onClick={() => seek(time + 1/30)}><ChevronRight/></Button></div></div><div className="timeline-track">{Array.from({ length: 48 }, (_, i) => <span key={i} className={isSample && sample?.contact && i >= 13 && i <= 16 ? 'tick contact-tick' : 'tick'}/>)}{isSample && sample?.contact && <div className="contact-marker"><span>{sample.time.toFixed(2)}s</span><div/></div>}</div><div className="flex justify-between text-[10px] text-muted-foreground"><span>00:00</span><span>{formatTime(duration / 2)}</span><span>{formatTime(duration)}</span></div></div></section>
    <aside className="result-panel"><div className="flex items-center justify-between border-b pb-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><ScanLine size={17} className="text-primary"/>First-contact analysis</h3><span className="small-tag">GRAZE</span></div><div className="result-content"><span className="eyebrow">{isSample ? 'EXAMPLE RESULT' : 'ANALYSIS STATUS'}</span><div className={`result-symbol ${isSample && sample?.contact ? 'positive' : ''}`}>{isSample ? sample?.contact ? <Check size={26}/> : <Crosshair size={26}/> : <PlugIcon/>}</div><h3>{isSample ? sample?.contact ? 'Contact detected' : 'No contact detected' : 'Ready when you are'}</h3><p>{isSample ? sample?.contact ? 'The first point of contact is located in this sample review.' : 'This example illustrates a clip with no first contact.' : 'Your video is saved. Connect GRAZE to get a first-contact result.'}</p></div>{isSample && sample?.contact ? <div className="result-metrics"><div><span>Contact timestamp</span><strong>{sample.time.toFixed(2)}<small> sec</small></strong></div><div><span>Contact frame</span><strong>{Math.round(sample.time * 30)}<small> / 30 fps</small></strong></div></div> : <div className="result-metrics"><div><span>Model connection</span><strong className="!text-sm">Not connected</strong></div><Clock3 size={20} className="text-muted-foreground"/></div>}<Button className="w-full" disabled={busy || (isSample && !sample?.contact)} onClick={() => isSample ? seek(sample?.time ?? 0) : runAnalysis()}>{busy ? <Loader2 className="animate-spin"/> : <Crosshair/>}{isSample ? 'Jump to first contact' : 'Analyze first contact'}</Button><Button variant="outline" className="mt-2 w-full" onClick={exportReview}><ArrowDownToLine/>Export review</Button><p className="result-disclaimer"><CircleHelp size={14}/>{isSample ? 'Sample data, not a model prediction. The image is illustrative.' : 'No prediction yet. GRAZE runs on your separate GPU service.'}</p><div className="future-model"><ShieldCheck size={18}/><div><strong>Tackle safety</strong><span>ViViT classification · Coming later</span></div><span className="small-tag">NEXT</span></div></aside></div>{(error || notice) && !uploadOpen && <p role="status" className="notice">{error || notice}</p>}{clip && <div className="notes-section"><label className="text-sm font-medium" htmlFor="notes">Coach’s review notes</label><textarea id="notes" className="form-input mt-2" rows={2} value={notes} onChange={e => setNotes(e.target.value)}/><div className="mt-2 flex justify-between"><Button variant="ghost" size="sm" disabled={busy} onClick={deleteClip}><Trash2/>Delete clip</Button><Button size="sm" disabled={busy} onClick={saveNotes}>Save notes</Button></div></div>}</>}
    <section className="library-section"><div className="section-heading"><div className="flex items-center gap-3"><h2>{library ? 'All videos' : 'Recent videos'}</h2><span className="count-badge">{clips.length + samples.length}</span></div>{!library && <Button variant="link" size="sm" asChild><Link to="/library">View library<ArrowRight/></Link></Button>}</div><div className="library-toolbar"><div className="flex gap-1"><Button size="sm" variant="ghost" className={filter === 'all' ? 'filter-active' : ''} onClick={() => setFilter('all')}>All videos</Button><Button size="sm" variant="ghost" className={filter === 'contact' ? 'filter-active' : ''} onClick={() => setFilter('contact')}>Contact</Button><Button size="sm" variant="ghost" className={filter === 'no-contact' ? 'filter-active' : ''} onClick={() => setFilter('no-contact')}>No contact</Button></div><label className="search-field"><Search size={15}/><input aria-label="Search videos" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search videos…"/></label></div>{loadingClips && <div className="py-4 text-sm text-muted-foreground">Loading your clips…</div>}<div className="clip-grid">{visibleClips.map(c => <Button key={c.id} variant="ghost" className={`clip-card ${selected === c.id ? 'selected' : ''}`} onClick={() => { setSelected(c.id); if (library) window.location.href = `/?clip=${encodeURIComponent(c.id)}`; }}><div className="clip-thumbnail uploaded-thumbnail"><FileVideo size={35}/><span className="clip-duration">{formatTime(c.duration_seconds)}</span></div><div className="clip-info"><strong>{c.title}</strong><span>Private video · {new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span><div className="clip-status pending"><Clock3 size={12}/>Awaiting GRAZE</div></div></Button>)}{visibleSamples.map((s, i) => <Button key={s.id} variant="ghost" className={`clip-card ${selected === s.id ? 'selected' : ''}`} onClick={() => { setSelected(s.id); if (library) window.location.href = `/?sample=${s.id}`; }}><div className={`clip-thumbnail sample-crop-${i}`}><img src={practice.url} alt="Illustrative practice tackle"/><span className="sample-tag">SAMPLE</span><span className="clip-play"><Play size={15} fill="currentColor"/></span><span className="clip-duration">{formatTime(s.duration)}</span></div><div className="clip-info"><strong>{s.title}</strong><span>{s.detail}</span><div className={`clip-status ${s.contact ? 'contact' : ''}`}>{s.contact ? <Check size={12}/> : <Crosshair size={12}/>} {s.contact ? 'Contact detected' : 'No contact'}<span className="ml-auto text-muted-foreground">Example</span></div></div></Button>)}<Button variant="ghost" className="upload-tile" onClick={openUpload}><span className="upload-tile-icon"><Upload size={21}/></span><strong>Add your next clip</strong><span>MP4, MOV, or WebM</span><span className="text-primary text-xs font-medium mt-2">Upload video <Plus size={12} className="inline"/></span></Button></div>{!visibleClips.length && !visibleSamples.length && <p className="py-6 text-sm text-muted-foreground">No videos match your search.</p>}</section><footer className="workspace-footer"><span>TackleLab · Research preview</span><span className="flex items-center gap-1.5"><ShieldCheck size={13}/>Coach-led review. Not a medical assessment.</span></footer>
  </main><AuthDialog open={authOpen} onOpenChange={setAuthOpen}/><Dialog open={uploadOpen} onOpenChange={setUploadOpen}><DialogContent><DialogTitle>Upload a practice video</DialogTitle><DialogDescription>Your clip stays private in your coach workspace.</DialogDescription><div role="presentation" className="drop-zone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); chooseFile(e.dataTransfer.files[0]); }}><Upload size={28}/><strong>{file?.name ?? 'Drop your video here'}</strong><span>{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : 'MP4, MOV, WebM · Up to 50 MB'}</span><Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>{file ? 'Choose another video' : 'Browse files'}</Button><input ref={fileInput} aria-label="Video file" type="file" accept="video/mp4,video/webm,video/quicktime,.mov" className="sr-only" onChange={e => chooseFile(e.target.files?.[0])}/></div><label className="text-sm font-medium">Video title<input className="form-input mt-1" value={title} maxLength={200} onChange={e => setTitle(e.target.value)} placeholder="e.g. Tuesday practice — tackle 01"/></label>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<Button disabled={!file || !title.trim() || busy} onClick={upload}>{busy ? <Loader2 className="animate-spin"/> : <Upload/>}{busy ? 'Uploading video…' : session ? 'Save video to workspace' : 'Sign in to save video'}</Button></DialogContent></Dialog></WorkspaceShell>;
}
function PlugIcon() { return <Clapperboard size={26}/>; }