import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { revalidateTag } from 'next/cache';
import { REGIONS, enabledRegions, type RegionKey } from '@/config/regions';
import { resolveUiLocale, UI_LOCALES } from '@/lib/i18n';
import { logger } from '@/lib/logger';
import { getServiceSupabase } from '@/lib/supabase/server';
import { isDemoMode } from '@/lib/env.server';
import { TmdbCatalogService } from '@/services/catalog/tmdb-catalog';
import { TmdbStreamingService } from '@/services/streaming/tmdb-providers';
import type { MediaType, TitleDetails, TitleSummary } from '@/types/catalog';
import { slugify, titleSlug } from '@/utils/text';

export const SYNC_JOBS = ['popular', 'trending', 'releases', 'availability'] as const;
export type SyncJob = (typeof SYNC_JOBS)[number];

export interface SyncResult {
  job: SyncJob | 'import';
  status: 'succeeded' | 'failed' | 'skipped';
  stats: Record<string, number>;
  message?: string;
}

const MAX_TITLES_PER_RUN = 60; // limite por execução (orçamento/licença)
const CONCURRENCY = 4;

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift()!);
  }));
}

/** Upsert idempotente de um título + traduções + subtipo + gêneros. */
export async function upsertTitle(sb: SupabaseClient, type: MediaType, id: number, opts: { publish?: boolean } = {}): Promise<'ok' | 'not_found' | 'error'> {
  const catalog = new TmdbCatalogService();
  const base = REGIONS.br;
  const translations: { locale: string; d: TitleDetails }[] = [];
  for (const locale of UI_LOCALES) {
    const r = await catalog.details(type, id, { region: base, language: locale });
    if (!r.ok) {
      if (r.error === 'not_found') return 'not_found';
      return 'error';
    }
    translations.push({ locale, d: r.data });
  }
  const d = translations[0]!.d;
  const row: Record<string, unknown> = {
    media_type: type,
    tmdb_id: id,
    original_title: d.originalTitle || d.title,
    original_language: d.originalLanguage,
    release_date: d.releaseDate || d.firstAirDate || null,
    poster_path: d.posterPath,
    backdrop_path: d.backdropPath,
    tmdb_rating: d.rating,
    tmdb_vote_count: d.voteCount,
    popularity: d.popularity,
    last_synced_at: new Date().toISOString(),
    is_stale: false,
  };
  if (opts.publish) {
    row.is_published = true;
    row.published_at = new Date().toISOString();
  }
  const { data: t, error } = await sb.from('titles').upsert(row, { onConflict: 'media_type,tmdb_id' }).select('id').single();
  if (error || !t) {
    logger.warn('sync.upsert_title_failed', { type, id, code: error?.code });
    return 'error';
  }
  await sb.from('title_translations').upsert(
    translations.map(({ locale, d: x }) => ({ title_id: t.id, locale, title: x.title, overview: x.overview || null, tagline: x.tagline, slug: titleSlug(x.title, id) })),
    { onConflict: 'title_id,locale' },
  );
  if (type === 'movie') await sb.from('movies').upsert({ title_id: t.id, runtime: d.runtime, status: d.status });
  else
    await sb.from('tv_shows').upsert({
      title_id: t.id, number_of_seasons: d.numberOfSeasons, number_of_episodes: d.numberOfEpisodes, status: d.status,
      first_air_date: d.firstAirDate, last_air_date: d.lastAirDate,
    });
  for (const g of d.genres) {
    const { data: gr } = await sb.from('genres').upsert({ tmdb_id: g.id, media_type: type }, { onConflict: 'media_type,tmdb_id' }).select('id').single();
    if (!gr) continue;
    await sb.from('title_genres').upsert({ title_id: t.id, genre_id: gr.id }, { ignoreDuplicates: true });
    for (const { locale, d: x } of translations) {
      const name = x.genres.find((y) => y.id === g.id)?.name;
      if (name) await sb.from('genre_translations').upsert({ genre_id: gr.id, locale, name, slug: `${slugify(name)}-${g.id}` });
    }
  }
  return 'ok';
}

/** Atualiza ofertas; em falha da fonte preserva o último dado e marca como desatualizado. */
export async function syncOffers(sb: SupabaseClient, titleRowId: string, type: MediaType, tmdbId: number, regionKey: RegionKey) {
  const region = REGIONS[regionKey];
  const svc = new TmdbStreamingService();
  const r = await svc.getOffers({ mediaType: type, tmdbId, apiRegion: region.apiRegion });
  if (r.status === 'error' || r.status === 'not_configured') {
    await sb.from('streaming_offers').update({ is_stale: true }).eq('title_id', titleRowId).eq('region', region.apiRegion);
    return 'stale' as const;
  }
  const rows = [];
  for (const o of r.offers) {
    const pid = Number(o.providerId.split(':')[1]);
    const { data: p } = await sb
      .from('streaming_providers')
      .upsert({ tmdb_provider_id: pid, name: o.providerName, slug: `${slugify(o.providerName)}-${pid}`, logo_path: o.providerLogo }, { onConflict: 'tmdb_provider_id' })
      .select('id')
      .single();
    if (!p) continue;
    rows.push({
      title_id: titleRowId, provider_id: p.id, region: region.apiRegion, monetization: o.monetization, price: o.price, currency: o.currency,
      quality: o.quality, url: o.url, url_kind: o.urlKind, source: o.source, fetched_at: r.fetchedAt, is_stale: false,
    });
  }
  // Remove ofertas que a fonte não lista mais (somente desta fonte/região) e grava as atuais
  await sb.from('streaming_offers').delete().eq('title_id', titleRowId).eq('region', region.apiRegion).eq('source', 'tmdb');
  if (rows.length) await sb.from('streaming_offers').upsert(rows, { onConflict: 'title_id,provider_id,region,monetization,source' });
  return rows.length ? ('ok' as const) : ('empty' as const);
}

async function log(sb: SupabaseClient, jobId: string | null, level: 'info' | 'warn' | 'error', message: string, meta: Record<string, unknown> = {}) {
  if (jobId) await sb.from('sync_logs').insert({ job_id: jobId, level, message, meta });
}

/** Executa um job com lock, limites e registro. Idempotente por janela de minuto. */
export async function runSync(job: SyncJob, regionKey?: RegionKey): Promise<SyncResult> {
  if (isDemoMode()) return { job, status: 'skipped', stats: {}, message: 'TMDB_API_TOKEN não configurado (modo demonstração).' };
  const sb = getServiceSupabase();
  if (!sb) return { job, status: 'skipped', stats: {}, message: 'Supabase (chave secreta) não configurado.' };

  const regions = regionKey ? [REGIONS[regionKey]] : enabledRegions();
  const { data: lock } = await sb.rpc('acquire_sync_lock', { p_job_type: job, p_region: regionKey ?? null, p_ttl_seconds: 900 });
  const jobId = (lock as string | null) ?? null;
  if (!jobId) return { job, status: 'skipped', stats: {}, message: 'Job já em execução (lock ativo).' };

  const stats: Record<string, number> = { titles: 0, failed: 0, offers: 0, stale: 0 };
  try {
    const catalog = new TmdbCatalogService();
    if (job === 'availability') {
      // Prioriza títulos publicados com sincronização mais antiga
      const { data } = await sb.from('titles').select('id,media_type,tmdb_id').eq('is_published', true).order('last_synced_at', { ascending: true, nullsFirst: true }).limit(MAX_TITLES_PER_RUN);
      await pool(data ?? [], CONCURRENCY, async (t) => {
        for (const r of regions) {
          const s = await syncOffers(sb, t.id as string, t.media_type as MediaType, t.tmdb_id as number, r.key);
          if (s === 'ok') stats.offers!++;
          if (s === 'stale') stats.stale!++;
        }
        await sb.from('titles').update({ last_synced_at: new Date().toISOString() }).eq('id', t.id);
      });
    } else {
      const candidates: TitleSummary[] = [];
      for (const r of regions) {
        const ctx = { region: r, language: resolveUiLocale(r.key, null) };
        const lists =
          job === 'popular' ? [await catalog.popular('movie', ctx), await catalog.popular('tv', ctx)]
          : job === 'trending' ? [await catalog.trending('all', 'week', ctx)]
          : [await catalog.nowPlaying(ctx), await catalog.streamingReleases('movie', ctx), await catalog.streamingReleases('tv', ctx)];
        for (const l of lists) if (l.ok) candidates.push(...l.data.results);
      }
      const unique = [...new Map(candidates.map((c) => [`${c.mediaType}:${c.id}`, c])).values()].slice(0, MAX_TITLES_PER_RUN);
      await pool(unique, CONCURRENCY, async (c) => {
        const r = await upsertTitle(sb, c.mediaType, c.id);
        if (r === 'ok') stats.titles!++;
        else stats.failed!++;
      });
    }
    await sb.from('sync_jobs').update({ status: 'succeeded', finished_at: new Date().toISOString(), stats, locked_until: null }).eq('id', jobId);
    await log(sb, jobId, 'info', `job ${job} concluído`, stats);
    revalidateTag('titles', 'max');
    return { job, status: 'succeeded', stats };
  } catch (e) {
    const message = e instanceof Error ? e.message.slice(0, 300) : 'unknown';
    await sb.from('sync_jobs').update({ status: 'failed', finished_at: new Date().toISOString(), stats, error: message, locked_until: null }).eq('id', jobId);
    await log(sb, jobId, 'error', message);
    logger.error('sync.failed', { job, message });
    return { job, status: 'failed', stats, message };
  }
}
