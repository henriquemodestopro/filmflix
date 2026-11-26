import { daysAgoIso, adminReader, integrationStatus } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';

type Reader = Awaited<ReturnType<typeof adminReader>>['sb'];

async function count(sb: Reader, table: string, eq?: [string, string | boolean]) {
  if (!sb) return null;
  const base = sb.from(table).select('*', { count: 'exact', head: true });
  const { count: c } = eq ? await base.eq(eq[0], eq[1]) : await base;
  return c ?? 0;
}

export default async function AdminDashboard() {
  const { sb } = await adminReader();
  const since = daysAgoIso(30);
  const [movies, shows, published, users, articles, drafts] = await Promise.all([
    count(sb, 'titles', ['media_type', 'movie']),
    count(sb, 'titles', ['media_type', 'tv']),
    count(sb, 'titles', ['is_published', true]),
    count(sb, 'profiles'),
    count(sb, 'articles', ['status', 'published']),
    count(sb, 'articles', ['status', 'draft']),
  ]);
  const [searches, clicks, jobs, errors] = sb
    ? await Promise.all([
        sb.from('search_analytics').select('term,region,count').gte('day', since).order('count', { ascending: false }).limit(10),
        sb.from('click_analytics').select('provider,region,count').gte('day', since).order('count', { ascending: false }).limit(200),
        sb.from('sync_jobs').select('job_type,status,finished_at,stats').order('created_at', { ascending: false }).limit(8),
        sb.from('sync_logs').select('message,created_at').eq('level', 'error').order('created_at', { ascending: false }).limit(5),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const byProvider = new Map<string, number>();
  const byRegion = new Map<string, number>();
  for (const c of (clicks.data ?? []) as { provider: string; region: string; count: number }[]) {
    byProvider.set(c.provider, (byProvider.get(c.provider) ?? 0) + c.count);
    byRegion.set(c.region, (byRegion.get(c.region) ?? 0) + c.count);
  }
  const stat = (label: string, v: number | null) => (
    <div className="rounded-xl border border-line bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-3xl font-extrabold">{v ?? '—'}</p>
    </div>
  );

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stat('Filmes', movies)}{stat('Séries', shows)}{stat('Publicados', published)}{stat('Usuários', users)}{stat('Artigos publicados', articles)}{stat('Rascunhos', drafts)}
      </div>
      <p className="text-sm text-muted">Receita: não exibida — nenhuma fonte de receita autorizada está integrada. Acessos/páginas vistas: consulte o GA4 (não replicamos dados de navegação no banco).</p>

      <section>
        <h2 className="mb-3 text-xl font-bold">Integrações</h2>
        <Table head={['Serviço', 'Status', 'Detalhe']} rows={integrationStatus().map((i) => [i.name, i.ok ? '✅' : '⚪', i.note])} />
      </section>

      <div className="grid gap-8 xl:grid-cols-2">
        <section>
          <h2 className="mb-3 text-xl font-bold">Buscas (30 dias)</h2>
          <Table head={['Termo', 'Região', 'Qtd.']} rows={((searches.data ?? []) as { term: string; region: string; count: number }[]).map((s) => [s.term, s.region, s.count])} />
        </section>
        <section>
          <h2 className="mb-3 text-xl font-bold">Cliques externos por plataforma (30 dias)</h2>
          <Table head={['Plataforma', 'Cliques']} rows={[...byProvider].sort((a, b) => b[1] - a[1]).slice(0, 10)} />
          <h3 className="mb-2 mt-4 font-semibold">Por país (agregado)</h3>
          <Table head={['Região', 'Cliques']} rows={[...byRegion]} />
        </section>
        <section>
          <h2 className="mb-3 text-xl font-bold">Sincronizações recentes</h2>
          <Table head={['Job', 'Status', 'Fim', 'Estatísticas']} rows={((jobs.data ?? []) as { job_type: string; status: string; finished_at: string | null; stats: unknown }[]).map((j) => [j.job_type, j.status, j.finished_at?.slice(0, 16) ?? '—', JSON.stringify(j.stats)])} />
        </section>
        <section>
          <h2 className="mb-3 text-xl font-bold">Erros recentes</h2>
          <Table head={['Mensagem', 'Quando']} rows={((errors.data ?? []) as { message: string; created_at: string }[]).map((e) => [e.message, e.created_at.slice(0, 16)])} empty="Nenhum erro registrado." />
        </section>
      </div>
    </div>
  );
}
