import { daysAgoIso, adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';

type S = { day: string; term: string; region: string; count: number; last_results: number | null };
type C = { day: string; provider: string; title_type: string; tmdb_id: number; region: string; offer_type: string; sponsored: boolean; count: number };

export default async function ReportsAdmin() {
  const { sb } = await adminReader();
  const since = daysAgoIso(90);
  const [s, c] = sb
    ? await Promise.all([
        sb.from('search_analytics').select('*').gte('day', since).order('count', { ascending: false }).limit(100),
        sb.from('click_analytics').select('*').gte('day', since).order('count', { ascending: false }).limit(100),
      ])
    : [{ data: [] }, { data: [] }];
  const zero = ((s.data ?? []) as S[]).filter((x) => x.last_results === 0);
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Relatórios (90 dias)</h1>
      <p className="text-sm text-muted">Dados agregados, sem identificação pessoal. Tráfego, páginas vistas e conversões: GA4 e Search Console.</p>
      <section>
        <h2 className="mb-3 text-xl font-bold">Buscas sem resultado (oportunidades editoriais)</h2>
        <Table head={['Termo', 'Região', 'Qtd.']} rows={zero.map((x) => [x.term, x.region, x.count])} />
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">Buscas mais frequentes</h2>
        <Table head={['Dia', 'Termo', 'Região', 'Qtd.', 'Resultados']} rows={((s.data ?? []) as S[]).map((x) => [x.day, x.term, x.region, x.count, x.last_results])} />
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">Cliques externos</h2>
        <Table head={['Dia', 'Plataforma', 'Título', 'Região', 'Modalidade', 'Patrocinado', 'Cliques']} rows={((c.data ?? []) as C[]).map((x) => [x.day, x.provider, `${x.title_type}:${x.tmdb_id}`, x.region, x.offer_type, x.sponsored ? 'sim' : 'não', x.count])} />
      </section>
    </div>
  );
}
