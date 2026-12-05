import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Brand } from '@/components/brand';
export const Route = createFileRoute('/reset-password')({
  head: () => ({ meta: [
    { title: 'Reset your password — TackleLab' }, { name: 'description', content: 'Securely reset the password for your TackleLab coach workspace.' },
    { property: 'og:title', content: 'Reset your password — TackleLab' }, { property: 'og:description', content: 'Return securely to your private practice footage.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: ResetPassword,
});
function ResetPassword() {
  const [ready, setReady] = useState(false); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setReady(Boolean(data.session))); const { data } = supabase.auth.onAuthStateChange((_event, session) => setReady(Boolean(session))); return () => data.subscription.unsubscribe(); }, []);
  return <main className="flex min-h-screen items-center justify-center px-5"><div className="w-full max-w-sm"><Brand/><h1 className="mt-8 text-2xl font-semibold">Reset your password</h1>{!ready ? <p className="mt-4 text-sm text-muted-foreground">Open the password reset link from your email to continue.</p> : done ? <p className="mt-4">Your password has been updated.</p> : <form className="mt-6 grid gap-4" onSubmit={async e => { e.preventDefault(); setBusy(true); const values = new FormData(e.currentTarget); if (values.get('password') !== values.get('confirm')) { setMessage('The passwords do not match.'); setBusy(false); return; } const { error } = await supabase.auth.updateUser({ password: String(values.get('password')) }); setBusy(false); if (error) setMessage(error.message); else setDone(true); }}><label className="text-sm">New password<input name="password" type="password" minLength={8} required autoComplete="new-password" className="form-input mt-1"/></label><label className="text-sm">Confirm password<input name="confirm" type="password" minLength={8} required autoComplete="new-password" className="form-input mt-1"/></label>{message && <p role="alert">{message}</p>}<Button disabled={busy}>Update password</Button></form>}<Button className="mt-5" variant="link" asChild><Link to="/">Back to workspace</Link></Button></div></main>;
}