'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/components/providers/I18nProvider';
import { getBrowserSupabase } from '@/lib/supabase/browser';
import { sectionPath } from '@/lib/paths';
import { track } from '@/lib/analytics';

type Mode = 'login' | 'signup' | 'reset';

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const { t, region } = useI18n();
  const router = useRouter();
  const supabase = getBrowserSupabase();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  if (!supabase) return <p role="status" className="rounded-lg border border-line bg-bg-2 p-4 text-sm text-muted">{t('auth.notConfigured')}</p>;

  const callback = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push(sectionPath(region, 'account'));
        router.refresh();
      } else if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: callback(sectionPath(region, 'account')) } });
        if (error) throw error;
        track('sign_up', { method: 'email' });
        setMsg({ kind: 'ok', text: t('auth.confirmSent') });
      } else {
        await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback(`${sectionPath(region, 'account')}?reset=1`) });
        setMsg({ kind: 'ok', text: t('auth.resetSent') });
      }
    } catch {
      // Mensagem genérica: não revela se o e-mail existe
      setMsg({ kind: 'error', text: t('auth.error') });
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback(sectionPath(region, 'account')) } });
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-4" noValidate={false}>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-semibold">{t('auth.email')}</label>
          <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {mode !== 'reset' && (
          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-semibold">{t('auth.password')}</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={8}
              aria-describedby="pw-hint"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p id="pw-hint" className="mt-1 text-xs text-muted">{t('auth.passwordHint')}</p>
          </div>
        )}
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {mode === 'login' ? t('auth.submit') : mode === 'signup' ? t('auth.signup') : t('auth.forgot')}
        </button>
        {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={`text-sm ${msg.kind === 'error' ? 'text-red-400' : 'text-green-400'}`}>{msg.text}</p>}
      </form>
      {googleEnabled && mode !== 'reset' && (
        <button type="button" className="btn btn-ghost w-full" onClick={google}>{t('auth.google')}</button>
      )}
      <div className="flex flex-col gap-2 text-sm">
        <button type="button" className="text-left text-muted underline hover:text-white" onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}>
          {mode === 'signup' ? t('auth.toLogin') : t('auth.toSignup')}
        </button>
        {mode !== 'reset' && (
          <button type="button" className="text-left text-muted underline hover:text-white" onClick={() => setMode('reset')}>{t('auth.forgot')}</button>
        )}
      </div>
    </div>
  );
}
