import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';

/** Gêneros, plataformas, países e idiomas (populados pela sincronização e pelo seed). */
export default async function ReferenceAdmin() {
  const { sb } = await adminReader();
  const [genres, providers, countries, languages] = sb
    ? await Promise.all([
        sb.from('genre_translations').select('genre_id,locale,name,slug').order('genre_id').limit(300),
        sb.from('streaming_providers').select('id,tmdb_provider_id,name,slug,is_active').order('name').limit(300),
        sb.from('countries').select('*').order('code'),
        sb.from('languages').select('*').order('code'),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Dados de referência</h1>
      <section><h2 className="mb-3 text-xl font-bold">Gêneros</h2>
        <Table head={['ID', 'Locale', 'Nome', 'Slug']} rows={((genres.data ?? []) as { genre_id: number; locale: string; name: string; slug: string }[]).map((g) => [g.genre_id, g.locale, g.name, g.slug])} /></section>
      <section><h2 className="mb-3 text-xl font-bold">Plataformas</h2>
        <Table head={['ID', 'TMDB', 'Nome', 'Slug', 'Ativa']} rows={((providers.data ?? []) as { id: number; tmdb_provider_id: number; name: string; slug: string; is_active: boolean }[]).map((p) => [p.id, p.tmdb_provider_id, p.name, p.slug, p.is_active ? 'sim' : 'não'])} /></section>
      <div className="grid gap-8 xl:grid-cols-2">
        <section><h2 className="mb-3 text-xl font-bold">Países</h2>
          <Table head={['Código', 'PT', 'EN']} rows={((countries.data ?? []) as { code: string; name_pt: string; name_en: string }[]).map((c) => [c.code, c.name_pt, c.name_en])} /></section>
        <section><h2 className="mb-3 text-xl font-bold">Idiomas</h2>
          <Table head={['Código', 'PT', 'EN']} rows={((languages.data ?? []) as { code: string; name_pt: string; name_en: string }[]).map((c) => [c.code, c.name_pt, c.name_en])} /></section>
      </div>
    </div>
  );
}
