import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';
import { ActionForm, Field } from '@/components/admin/ActionForm';
import { saveAdAction, setAdStatusAction } from '@/features/admin/actions';
import { isAdsConfigured } from '@/lib/env';

type Ad = { id: string; name: string; network: string; placement: string; ad_slot_id: string | null; device: string; regions: string[]; page_types: string[]; status: string };

export default async function AdsAdmin() {
  const { sb, readOnly } = await adminReader();
  const { data } = sb ? await sb.from('advertisements').select('*').order('created_at', { ascending: false }) : { data: [] };
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Anúncios</h1>
      <p className={`rounded-lg border p-3 text-sm ${isAdsConfigured() ? 'border-green-800 text-green-300' : 'border-line text-muted'}`}>
        {isAdsConfigured()
          ? 'AdSense habilitado (NEXT_PUBLIC_ADS_ENABLED=true + ID válido). Blocos ativos aparecem somente com consentimento de publicidade.'
          : 'Anúncios DESLIGADOS (padrão). Ative somente após aprovação do AdSense e licença comercial: defina NEXT_PUBLIC_ADSENSE_CLIENT_ID e NEXT_PUBLIC_ADS_ENABLED=true. Redes alternativas (Ezoic, Mediavine, Raptive, Adsterra) exigem aprovação e integração específica antes do uso.'}
      </p>
      <section className="rounded-xl border border-line bg-bg-2 p-4">
        <h2 className="mb-3 text-lg font-bold">Novo bloco</h2>
        <ActionForm action={saveAdAction} disabled={readOnly}>
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Nome"><input name="name" required className="input" /></Field>
            <Field label="Rede"><select name="network" className="input">{['adsense', 'ezoic', 'mediavine', 'raptive', 'adsterra', 'direct'].map((n) => <option key={n}>{n}</option>)}</select></Field>
            <Field label="Posição"><select name="placement" className="input">{['below-hero', 'between-sections', 'sidebar', 'detail', 'article'].map((n) => <option key={n}>{n}</option>)}</select></Field>
            <Field label="ID do bloco (data-ad-slot)"><input name="slotId" pattern="[0-9A-Za-z_-]{1,64}" className="input" /></Field>
            <Field label="Dispositivo"><select name="device" className="input"><option>all</option><option>mobile</option><option>desktop</option></select></Field>
            <Field label="Regiões" hint="br,us (vazio = todas)"><input name="regions" className="input" /></Field>
            <Field label="Páginas" hint="home,movie,tv,article (vazio = todas)"><input name="pageTypes" className="input" /></Field>
            <Field label="Status"><select name="status" className="input"><option>draft</option><option>active</option><option>paused</option></select></Field>
          </div>
        </ActionForm>
      </section>
      <Table
        head={['Nome', 'Rede', 'Posição', 'Slot', 'Dispositivo', 'Regiões', 'Páginas', 'Status', '']}
        rows={((data ?? []) as Ad[]).map((a) => [
          a.name, a.network, a.placement, a.ad_slot_id, a.device, a.regions.join(',') || 'todas', a.page_types.join(',') || 'todas', a.status,
          <form key="s" action={setAdStatusAction}>
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="status" value={a.status === 'active' ? 'paused' : 'active'} />
            <button className="underline" disabled={readOnly}>{a.status === 'active' ? 'Pausar' : 'Ativar'}</button>
          </form>,
        ])}
      />
    </div>
  );
}
