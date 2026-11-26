import Link from 'next/link';
import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';
import { AiArticleGenerator } from '@/components/admin/AiArticleGenerator';
import { isAiConfigured } from '@/services/ai/llm';
import { catalogSource } from '@/lib/env.server';
import { AiBatchGenerator } from '@/components/admin/AiBatchGenerator';
import { getCatalog } from '@/services/catalog';
import { REGIONS } from '@/config/regions';

type Row = { id: string; status: string; published_at: string | null; scheduled_at: string | null; updated_at: string; article_translations: { locale: string; title: string; slug: string }[] };

export default async function ArticlesAdmin() {
  const { sb, readOnly } = await adminReader();
  const { data } = sb
    ? await sb.from('articles').select('id,status,published_at,scheduled_at,updated_at,article_translations(locale,title,slug)').order('updated_at', { ascending: false }).limit(100)
    : { data: [] };
  const aiReady = isAiConfigured() && catalogSource() === 'tmdb';
  const genres = { movie: [] as { id: number; name: string }[], tv: [] as { id: number; name: string }[] };
  if (!readOnly && aiReady) {
    const ctx = { region: REGIONS.br, language: 'pt-BR' };
    const [m, t] = await Promise.all([getCatalog().genres('movie', ctx), getCatalog().genres('tv', ctx)]);
    if (m.ok) genres.movie = m.data;
    if (t.ok) genres.tv = t.data;
  }
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Artigos</h1>
        <Link href="/admin/articles/new" className="btn btn-primary">Novo artigo</Link>
      </div>
      <p className="text-sm text-muted">Nenhum conteúdo é publicado sem revisão editorial (exigida pelo banco). Agendados são publicados pelo cron diário.</p>
      {!readOnly && <AiArticleGenerator configured={aiReady} />}
      {!readOnly && <AiBatchGenerator configured={aiReady} genres={genres} />}
      <Table
        head={['Título', 'Idiomas', 'Status', 'Publicado/Agendado', 'Atualizado', '']}
        rows={((data ?? []) as Row[]).map((a) => [
          a.article_translations[0]?.title ?? '(sem título)',
          a.article_translations.map((t) => t.locale).join(', '),
          a.status,
          (a.published_at ?? a.scheduled_at)?.slice(0, 16) ?? '—',
          a.updated_at.slice(0, 16),
          <Link key="e" href={`/admin/articles/${a.id}`} className="underline">Editar</Link>,
        ])}
        empty={sb ? 'Nenhum artigo ainda.' : 'Supabase não configurado.'}
      />
    </div>
  );
}
