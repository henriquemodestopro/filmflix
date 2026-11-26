import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';
import { ActionForm, Field } from '@/components/admin/ActionForm';
import { saveSettingAction } from '@/features/admin/actions';
import { publicEnv } from '@/lib/env';

type Setting = { key: string; value: unknown; is_public: boolean; updated_at: string };

export default async function SettingsAdmin() {
  const { sb, readOnly } = await adminReader();
  const { data } = sb ? await sb.from('site_settings').select('*').order('key') : { data: [] };
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Configurações</h1>
      <section className="rounded-xl border border-line bg-bg-2 p-4 text-sm">
        <h2 className="mb-2 text-lg font-bold">Ambiente (somente leitura)</h2>
        <ul className="space-y-1 text-muted">
          <li>Nome: <strong className="text-white">{publicEnv.siteName}</strong></li>
          <li>URL do site: <strong className="text-white">{publicEnv.siteUrl}</strong> (domínio filmflix.com ainda não confirmado)</li>
          <li>GA4 Measurement ID: {publicEnv.gaMeasurementId ? <strong className="text-white">{publicEnv.gaMeasurementId}</strong> : 'não definido'} (público)</li>
          <li>AdSense client: {publicEnv.adsenseClientId ? <strong className="text-white">{publicEnv.adsenseClientId}</strong> : 'não definido'} (público)</li>
          <li>Segredos (TMDB, Supabase secret, Watchmode, JustWatch, CRON) nunca são exibidos nem armazenados no banco.</li>
        </ul>
      </section>
      <section className="rounded-xl border border-line bg-bg-2 p-4">
        <h2 className="mb-3 text-lg font-bold">Definir configuração pública</h2>
        <ActionForm action={saveSettingAction} disabled={readOnly}>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Chave" hint="ex.: brand.contact_email, brand.company_name, brand.social, features.blog"><input name="key" required pattern="[a-z0-9_.]+" className="input" /></Field>
            <Field label="Valor (JSON)" hint={'ex.: "contato@exemplo.com", true, {"instagram":"https://..."}'}><input name="value" required className="input" /></Field>
          </div>
        </ActionForm>
      </section>
      <Table head={['Chave', 'Valor', 'Pública', 'Atualizado']} rows={((data ?? []) as Setting[]).map((s) => [s.key, <code key="v" className="text-xs">{JSON.stringify(s.value)}</code>, s.is_public ? 'sim' : 'não', s.updated_at.slice(0, 16)])} />
    </div>
  );
}
