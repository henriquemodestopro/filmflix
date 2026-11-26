'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useI18n } from '@/components/providers/I18nProvider';
import { useUserLists } from '@/components/providers/UserListsProvider';
import { getBrowserSupabase } from '@/lib/supabase/browser';
import { homePath, sectionPath } from '@/lib/paths';
import type { Genre, WatchProvider } from '@/types/catalog';

export function AccountView({ genres, providers }: { genres: Genre[]; providers: WatchProvider[] }) {
  const { t, region } = useI18n();
  const { user, ready, state, setPreferences } = useUserLists();
  const supabase = getBrowserSupabase();
  const params = useSearchParams();
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const confirmWord = t('account.deleteConfirm').includes('EXCLUIR') ? 'EXCLUIR' : 'DELETE';

  useEffect(() => {
    if (!supabase || !user) return;
    supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle().then(({ data }) => setName(data?.display_name ?? ''));
  }, [supabase, user]);

  const toggle = (key: 'favoriteGenres' | 'favoriteProviders', id: number) => {
    const cur = state[key];
    setPreferences({ [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
    setMsg(t('account.saved'));
  };

  return (
    <div className="space-y-10">
      {!supabase && <p className="rounded-lg border border-line bg-bg-2 p-4 text-sm text-muted">{t('auth.notConfigured')}</p>}
      {supabase && ready && !user && (
        <p className="text-sm">
          <Link className="btn btn-primary" href={sectionPath(region, 'login')}>{t('nav.login')}</Link>
        </p>
      )}
      {user && (
        <section aria-labelledby="profile" className="space-y-4">
          <h2 id="profile" className="text-xl font-bold">{user.email}</h2>
          <form
            className="flex max-w-md items-end gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await supabase?.from('profiles').update({ display_name: name.slice(0, 60) }).eq('id', user.id);
              setMsg(t('account.saved'));
            }}
          >
            <div className="flex-1">
              <label htmlFor="dn" className="mb-1 block text-sm font-semibold">{t('account.displayName')}</label>
              <input id="dn" className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <button className="btn btn-ghost" type="submit">{t('common.save')}</button>
          </form>
          {params.get('reset') === '1' && (
            <form
              className="flex max-w-md items-end gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const { error } = await supabase!.auth.updateUser({ password: pw });
                setMsg(error ? t('auth.error') : t('auth.passwordUpdated'));
                setPw('');
              }}
            >
              <div className="flex-1">
                <label htmlFor="npw" className="mb-1 block text-sm font-semibold">{t('auth.newPassword')}</label>
                <input id="npw" type="password" autoComplete="new-password" minLength={8} required className="input" value={pw} onChange={(e) => setPw(e.target.value)} />
              </div>
              <button className="btn btn-primary" type="submit">{t('auth.updatePassword')}</button>
            </form>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              await supabase?.auth.signOut();
              window.location.assign(homePath(region));
            }}
          >
            {t('auth.logout')}
          </button>
        </section>
      )}

      <section aria-labelledby="prefs" className="space-y-6">
        <h2 id="prefs" className="text-xl font-bold">{t('account.preferences')}</h2>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('account.favoriteGenres')}</legend>
          <div className="flex flex-wrap gap-2">
            {genres.map((g) => (
              <button key={g.id} type="button" className="chip" aria-pressed={state.favoriteGenres.includes(g.id)} onClick={() => toggle('favoriteGenres', g.id)}>{g.name}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('account.favoriteProviders')}</legend>
          <div className="flex flex-wrap gap-2">
            {providers.slice(0, 30).map((p) => (
              <button key={p.id} type="button" className="chip" aria-pressed={state.favoriteProviders.includes(p.id)} onClick={() => toggle('favoriteProviders', p.id)}>{p.name}</button>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--color-accent)]" checked={state.keepSearchHistory} onChange={(e) => setPreferences({ keepSearchHistory: e.target.checked })} />
          {t('account.history')}
        </label>
        {msg && <p role="status" className="text-sm text-green-400">{msg}</p>}
      </section>

      {user && (
        <section aria-labelledby="danger" className="rounded-xl border border-red-900/60 p-5">
          <h2 id="danger" className="text-lg font-bold text-red-400">{t('account.deleteAccount')}</h2>
          <p className="mt-1 text-sm text-muted">{t('account.deleteWarning')}</p>
          <form
            className="mt-4 flex max-w-md items-end gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch('/api/account/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm }) });
              if (res.ok) {
                window.localStorage.removeItem('ff_lists_v1');
                window.location.assign(homePath(region));
              } else setMsg(t('auth.error'));
            }}
          >
            <div className="flex-1">
              <label htmlFor="cf" className="mb-1 block text-sm">{t('account.deleteConfirm')}</label>
              <input id="cf" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
            </div>
            <button type="submit" className="btn bg-red-700 text-white hover:bg-red-600" disabled={confirm !== confirmWord}>{t('common.delete')}</button>
          </form>
        </section>
      )}
    </div>
  );
}
