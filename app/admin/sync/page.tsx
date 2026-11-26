import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';
import { ActionForm, Field } from '@/components/admin/ActionForm';
import { runSyncAction } from '@/features/admin/actions';

type Job = { job_type: string; region: string | null; status: string; started_at: string | null; finished_at: string | null; stats: unknown; error: string | null };

export default async function SyncAdmin() {
  const { sb, readOnly } = await adminReader();
  const { data } = sb ? await sb.from('sync_jobs').select('*').order('created_at', { ascending: false }).limit(50) : { data: [] };
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Sincronização</h1>
      <section className="rounded-xl border border-line bg-bg-2 p-4 text-sm">
        <h2 className="mb-2 text-lg font-bold">Agenda (vercel.json)</h2>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>popular — a cada 6h · trending — a cada 12h · releases — diário (05:00 UTC) + publicação de artigos agendados · availability — diário (06:00 UTC)</li>
          <li>Limite de 60 títulos por execução, concorrência 4, lock por job/região, idempotência por minuto, retry no cliente TMDB.</li>
          <li>Em falha da fonte, ofertas existentes são mantidas e marcadas como desatualizadas.</li>
        </ul>
      </section>
      <section className="rounded-xl border border-line bg-bg-2 p-4">
        <h2 className="mb-3 text-lg font-bold">Executar manualmente</h2>
        <ActionForm action={runSyncAction} submitLabel="Executar agora" disabled={readOnly}>
          <Field label="Job"><select name="job" className="input max-w-xs"><option>popular</option><option>trending</option><option>releases</option><option>availability</option></select></Field>
        </ActionForm>
      </section>
      <Table
        head={['Job', 'Região', 'Status', 'Início', 'Fim', 'Estatísticas', 'Erro']}
        rows={((data ?? []) as Job[]).map((j) => [j.job_type, j.region ?? 'todas', j.status, j.started_at?.slice(0, 16) ?? '—', j.finished_at?.slice(0, 16) ?? '—', JSON.stringify(j.stats), j.error])}
      />
    </div>
  );
}
