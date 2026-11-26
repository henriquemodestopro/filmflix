import 'server-only';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getCatalog } from '@/services/catalog';
import { resolvePageContext, type PageContext } from '@/lib/request-context';
import { buildMetadata, withPage } from '@/lib/seo/metadata';
import { genrePath, homePath, providerPath, sectionPath } from '@/lib/paths';
import { tmdbImage } from '@/lib/images';
import { REGIONS, enabledRegions, type RegionKey } from '@/config/regions';
import { resolveUiLocale } from '@/lib/i18n';
import type { MediaType } from '@/types/catalog';
import { parseSlugId } from '@/utils/text';
import { getSeoOverride } from '@/repositories/seo';
import { CatalogListing } from './CatalogListing';
import { isIndexableListing, parseFilters } from './filters';
import { TypeTabs } from './TypeTabs';

type Kind = 'genre' | 'provider';
export type EntityProps = {
  params: Promise<{ region: string; lang: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function resolveEntity(kind: Kind, ctx: PageContext, slug: string, type: MediaType, region: RegionKey = ctx.region.key, language = ctx.locale as string) {
  const parsed = parseSlugId(slug);
  if (!parsed) return null;
  const c = getCatalog();
  const cctx = { region: REGIONS[region], language };
  const list = kind === 'genre' ? await c.genres(type, cctx) : await c.providers(type, cctx);
  if (!list.ok) return { error: true as const, kind: list.error, id: parsed.id };
  const found = list.data.find((x) => x.id === parsed.id);
  if (!found) return null;
  const logo = 'logoPath' in found ? (found.logoPath as string | null) : null;
  return { error: false as const, id: found.id, name: found.name, logo };
}

function pathFor(kind: Kind, region: RegionKey, name: string, id: number) {
  return kind === 'genre' ? genrePath(region, name, id) : providerPath(region, name, id);
}

async function load(kind: Kind, props: EntityProps) {
  const ctx = await resolvePageContext(props.params);
  const { slug } = await props.params;
  const sp = await props.searchParams;
  const type: MediaType = sp.type === 'tv' ? 'tv' : 'movie';
  const entity = await resolveEntity(kind, ctx, slug, type);
  if (!entity) notFound();
  if (entity.error) return { ctx, type, entity, filters: parseFilters(sp), canonical: null };
  // Slug canônico no idioma padrão da região
  const slugLang = resolveUiLocale(ctx.region.key, null);
  const canonEntity = slugLang === ctx.locale ? entity : await resolveEntity(kind, ctx, slug, type, ctx.region.key, slugLang);
  const canonical = pathFor(kind, ctx.region.key, canonEntity && !canonEntity.error ? canonEntity.name : entity.name, entity.id);
  if (!canonical.endsWith(`/${slug}`)) permanentRedirect(canonical + (type === 'tv' ? '?type=tv' : ''));
  return { ctx, type, entity, filters: parseFilters(sp), canonical };
}

export function makeEntityPage(kind: Kind) {
  const key = kind === 'genre' ? 'genres' : 'providers';

  async function generateMetadata(props: EntityProps): Promise<Metadata> {
    const { ctx, type, entity, filters, canonical } = await load(kind, props);
    if (entity.error || !canonical) return { robots: { index: false } };
    const vars: Record<string, string> = kind === 'genre' ? { genre: entity.name } : { provider: entity.name };
    const override = await getSeoOverride(kind, String(entity.id), ctx.region.key);
    const indexable = isIndexableListing(filters) && type === 'movie';
    // hreflang recíproco: a mesma entidade (mesmo ID) nas outras regiões, com o slug no idioma de cada uma.
    // Plataforma ausente em uma região não ganha alternate.
    const alts: Partial<Record<RegionKey, string>> = {};
    if (indexable && filters.page === 1) {
      await Promise.all(
        enabledRegions().map(async (r) => {
          const e = r.key === ctx.region.key ? { error: false as const, name: entity.name } : await resolveEntity(kind, ctx, `x-${entity.id}`, type, r.key, resolveUiLocale(r.key, null));
          if (e && !e.error) alts[r.key] = r.key === ctx.region.key ? canonical : pathFor(kind, r.key, e.name, entity.id);
        }),
      );
    }
    return buildMetadata({
      alternates: Object.keys(alts).length > 1 ? (r) => alts[r] ?? null : undefined,
      title: override?.metaTitle ?? withPage(ctx.t(`pages.${key}.itemSeoTitle`, vars), filters.page),
      absoluteTitle: true,
      description: override?.metaDescription ?? ctx.t(`pages.${key}.itemDescription`, vars),
      path: filters.page > 1 && indexable ? `${canonical}?page=${filters.page}` : canonical,
      region: ctx.region,
      noindex: override?.noindex ?? !indexable,
    });
  }

  async function Page(props: EntityProps) {
    const { ctx, type, entity, filters, canonical } = await load(kind, props);
    const { t, region } = ctx;
    const r = region.key;
    if (entity.error || !canonical) {
      const { SourceErrorState } = await import('@/components/states');
      return <div className="container-ff py-16"><SourceErrorState error={entity.error ? entity.kind : 'unavailable'} t={t} /></div>;
    }
    const vars: Record<string, string> = kind === 'genre' ? { genre: entity.name } : { provider: entity.name };
    const logo = tmdbImage(entity.logo, 'w92');
    return (
      <>
        <TypeTabs basePath={canonical} active={type} t={t} />
        {logo && (
          <div className="container-ff mt-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo pequeno de identificação do serviço */}
            <img src={logo} alt={entity.name} width={56} height={56} className="size-14 rounded-xl" />
          </div>
        )}
        <CatalogListing
          ctx={ctx}
          type={type}
          filters={filters}
          basePath={canonical}
          preserveQuery={type === 'tv' ? { type: 'tv' } : undefined}
          title={t(`pages.${key}.item`, vars)}
          intro={t(`pages.${key}.itemDescription`, vars)}
          crumbs={[
            { name: t('nav.home'), href: homePath(r) },
            { name: t(`pages.${key}.title`), href: sectionPath(r, kind === 'genre' ? 'genres' : 'providers') },
            { name: entity.name, href: canonical },
          ]}
          lock={kind === 'genre' ? { genre: entity.id } : { provider: entity.id }}
          extraFilters={kind === 'genre' ? { genres: [entity.id] } : { providers: [entity.id] }}
        />
      </>
    );
  }
  return { generateMetadata, Page };
}
