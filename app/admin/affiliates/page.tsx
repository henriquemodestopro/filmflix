import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';
import { ActionForm, Field } from '@/components/admin/ActionForm';
import { saveAffiliateAction } from '@/features/admin/actions';

type Aff = { partner: string; provider_name: string; region: string; authorized_url: string; campaign: string | null; valid_until: string | null; status: string; contract_reference: string | null };

export default async function AffiliatesAdmin() {
  const { sb, readOnly } = await adminReader();
  const { data } = sb ? await sb.from('affiliate_links').select('*').order('created_at', { ascending: false }) : { data: [] };
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Afiliados</h1>
      <p className="text-sm text-muted">Cadastre somente parcerias com contrato vigente. Links ativos aparecem como “Patrocinado” com rel=&quot;sponsored&quot; e só redirecionam para o host autorizado (sem open redirect).</p>
      <section className="rounded-xl border border-line bg-bg-2 p-4">
        <h2 className="mb-3 text-lg font-bold">Novo link</h2>
        <ActionForm action={saveAffiliateAction} disabled={readOnly}>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Parceiro/rede"><input name="partner" required className="input" /></Field>
            <Field label="Plataforma (nome exato exibido nas ofertas)"><input name="providerName" required className="input" /></Field>
            <Field label="Região"><select name="region" className="input"><option>br</option><option>us</option></select></Field>
            <Field label="URL oficial (https)"><input name="officialUrl" type="url" required className="input" /></Field>
            <Field label="URL autorizada de afiliado (https)"><input name="authorizedUrl" type="url" required className="input" /></Field>
            <Field label="Campanha"><input name="campaign" className="input" /></Field>
            <Field label="Válido de"><input name="validFrom" type="date" className="input" /></Field>
            <Field label="Válido até"><input name="validUntil" type="date" className="input" /></Field>
            <Field label="Referência do contrato"><input name="contractReference" required className="input" /></Field>
            <Field label="Status"><select name="status" className="input"><option>draft</option><option>active</option><option>paused</option></select></Field>
          </div>
        </ActionForm>
      </section>
      <Table
        head={['Parceiro', 'Plataforma', 'Região', 'URL autorizada', 'Campanha', 'Validade', 'Contrato', 'Status']}
        rows={((data ?? []) as Aff[]).map((a) => [a.partner, a.provider_name, a.region, a.authorized_url, a.campaign, a.valid_until?.slice(0, 10) ?? '—', a.contract_reference, a.status])}
      />
    </div>
  );
}
