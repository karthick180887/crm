'use client';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import { Button, Field, Input } from '@/components/ui/primitives';

export function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [magic, setMagic] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    if (magic) {
      const { error } = await sb.auth.signInWithOtp({ email });
      setBusy(false);
      setMsg(error ? error.message : `Magic link sent to ${email}. Check your inbox.`);
      return;
    }
    const { error } = await sb.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    router.push(search.get('next') || '/leads');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 card">
        <div>
          <h1 className="text-xl font-bold text-brand-500">Bharat One Way Taxi</h1>
          <p className="text-xs text-zinc-500">CRM — operator login</p>
        </div>
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.currentTarget.value)} /></Field>
        {!magic && (
          <Field label="Password"><Input type="password" required value={password} onChange={(e) => setPassword(e.currentTarget.value)} /></Field>
        )}
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <input id="magic" type="checkbox" checked={magic} onChange={(e) => setMagic(e.currentTarget.checked)} />
          <label htmlFor="magic">Email me a magic link instead</label>
        </div>
        <Button type="submit" disabled={busy} className="w-full">{busy ? 'Signing in…' : magic ? 'Send magic link' : 'Sign in'}</Button>
        {msg ? <div className="text-xs text-zinc-300">{msg}</div> : null}
        <p className="text-xs text-zinc-500">
          New here? Create an operator account in Supabase → Authentication → Users.
        </p>
      </form>
    </div>
  );
}
