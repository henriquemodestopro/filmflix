'use server';
import { revalidatePath, updateTag } from 'next/cache';
import { z } from 'zod';
import { requireAdminForAction, getAdminContext } from '@/lib/auth';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getAdminSupabase } from '@/lib/supabase/server';
import { runSync, upsertTitle, SYNC_JOBS, type SyncJob } from '@/services/sync';
import { getCatalog } from '@/services/catalog';
import { REGIONS } from '@/config/regions';
import { safeExternalUrl } from '@/utils/url';
import { slugify } from '@/utils/text';
import type { TitleSummary } from '@/types/catalog';
import { renderMarkdown } from '@/lib/markdown';
import { redirect } from 'next/navigation';
import { publicEnv } from '@/lib/env';
import { catalogSource } from '@/lib/env.server';
import { logger } from '@/lib/logger';
import { rateLimit } from '@/lib/rate-limit';
import { getStreamingService } from '@/services/streaming';
import { generateJson, isAiConfigured } from '@/services/ai/llm';
import { ARTICLE_FORMATS, buildArticleFacts, writeArticleDraft } from '@/services/ai/article-writer';
import { BATCH_LIMITS, pickForGenre, yearRange, type BatchItem } from '@/services/ai/batch-plan';
import { DEFAULT_FILTERS } from '@/features/catalog/filters';

export type ActionState = { ok: boolean; message: string; data?: unknown } | null;

/**
 * Garante admin verificado no servidor e registra auditoria. Usa a chave secreta se
 * existir; senão a sessão do administrador, autorizada pelas políticas RLS.
 */
async function withAdmin<T>(action: string, entity: { type?: string; id?: string }, fn: (sb: SupabaseClient, userId: string) => Promise<T>): Promise<T> {
  const { userId } = await requireAdminForAction();
  const admin = await getAdminSupabase();
  if (!admin) throw new Error('Supabase não configurado');
  const sb = admin.sb;
  const result = await fn(sb, userId);
  await sb.from('admin_audit_logs').insert({ actor_id: userId, action, entity_type: entity.type ?? null, entity_id: entity.id ?? null });
  return result;
}

const fail = (e: unknown): ActionState => ({ ok: false, message: e instanceof Error && e.message === 'forbidden' ? 'Acesso negado.' : e instanceof Error ? e.message : 'Erro' });

// ---------------- Catálogo ----------------
const importSchema = z.object({ type: z.enum(['movie', 'tv']), tmdbId: z.coerce.number().int().positive().max(100_000_000), publish: z.coerce.boolean().optional() });

export async function importTitleAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const p = importSchema.parse({ type: form.get('type'), tmdbId: form.get('tmdbId'), publish: form.get('publish') === 'on' });
    const r = await withAdmin('catalog.import', { type: p.type, id: String(p.tmdbId) }, (sb) => upsertTitle(sb, p.type, p.tmdbId, { publish: p.publish }));
    updateTag('titles');
    revalidatePath('/admin/catalog');
    return r === 'ok' ? { ok: true, message: `Importado: ${p.type} ${p.tmdbId}` } : { ok: false, message: r === 'not_found' ? 'ID não encontrado na TMDB.' : 'Falha ao importar (fonte indisponível ou não configurada).' };
  } catch (e) {
    return fail(e);
  }
}

export async function searchTmdbAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const ctx = await getAdminContext();
    if (ctx.kind !== 'admin' && ctx.kind !== 'demo') return { ok: false, message: 'Acesso negado.' };
    const q = z.string().trim().min(2).max(100).parse(form.get('q'));
    const r = await getCatalog().search(q, { region: REGIONS.br, language: 'pt-BR' });
    if (!r.ok) return { ok: false, message: 'Fonte indisponível.' };
    return { ok: true, message: `${r.data.totalResults} resultados`, data: r.data.results.slice(0, 10).map((x: TitleSummary) => ({ id: x.id, type: x.mediaType, title: x.title, year: x.year })) };
  } catch (e) {
    return fail(e);
  }
}

export async function setTitleFlagsAction(form: FormData): Promise<void> {
  const p = z.object({ id: z.string().uuid(), field: z.enum(['is_published', 'is_featured']), value: z.enum(['true', 'false']) }).parse({
    id: form.get('id'), field: form.get('field'), value: form.get('value'),
  });
  await withAdmin(`catalog.${p.field}.${p.value}`, { type: 'title', id: p.id }, async (sb) => {
    const patch: Record<string, unknown> = { [p.field]: p.value === 'true' };
    if (p.field === 'is_published' && p.value === 'true') patch.published_at = new Date().toISOString();
    await sb.from('titles').update(patch).eq('id', p.id);
  });
  updateTag('titles');
  revalidatePath('/admin/catalog');
}

// ---------------- Artigos ----------------
const articleSchema = z.object({
  id: z.string().uuid().optional().or(z.literal('')),
  locale: z.enum(['pt-BR', 'en-US']),
  title: z.string().trim().min(3).max(200),
  slug: z.string().trim().max(120).optional(),
  excerpt: z.string().trim().max(400).optional(),
  body: z.string().max(100_000),
  coverUrl: z.string().trim().optional(),
  coverAlt: z.string().trim().max(200).optional(),
  authorName: z.string().trim().max(120).optional(),
  categoryId: z.coerce.number().int().positive().optional().or(z.literal('').transform(() => undefined)),
  tags: z.string().max(500).optional(),
  metaTitle: z.string().trim().max(120).optional(),
  metaDescription: z.string().trim().max(320).optional(),
  focusKeyword: z.string().trim().max(100).optional(),
  canonicalUrl: z.string().trim().optional(),
  noindex: z.boolean(),
  intent: z.enum(['draft', 'publish', 'schedule', 'unpublish']),
  scheduledAt: z.string().optional(),
  reviewed: z.boolean(),
});

export async function saveArticleAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const p = articleSchema.parse({
      id: form.get('id') ?? '', locale: form.get('locale'), title: form.get('title'), slug: form.get('slug') ?? '', excerpt: form.get('excerpt') ?? '',
      body: form.get('body') ?? '', coverUrl: form.get('coverUrl') ?? '', coverAlt: form.get('coverAlt') ?? '', authorName: form.get('authorName') ?? '',
      categoryId: form.get('categoryId') ?? '', tags: form.get('tags') ?? '', metaTitle: form.get('metaTitle') ?? '', metaDescription: form.get('metaDescription') ?? '',
      focusKeyword: form.get('focusKeyword') ?? '', canonicalUrl: form.get('canonicalUrl') ?? '', noindex: form.get('noindex') === 'on',
      intent: form.get('intent'), scheduledAt: form.get('scheduledAt') ?? '', reviewed: form.get('reviewed') === 'on',
    });
    if ((p.intent === 'publish' || p.intent === 'schedule') && !p.reviewed) {
      return { ok: false, message: 'Confirme a revisão editorial antes de publicar ou agendar.' };
    }
    const cover = p.coverUrl ? safeExternalUrl(p.coverUrl) : null;
    if (p.coverUrl && !cover) return { ok: false, message: 'URL de imagem inválida (use https).' };
    const canonical = p.canonicalUrl ? safeExternalUrl(p.canonicalUrl) : null;
    const slug = slugify(p.slug || p.title, 120);
    const id = await withAdmin(`article.${p.intent}`, { type: 'article', id: p.id || undefined }, async (sb, userId) => {
      const now = new Date().toISOString();
      const base: Record<string, unknown> = {
        author_name: p.authorName || null, cover_url: cover, category_id: p.categoryId ?? null,
        tags: (p.tags ?? '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20),
      };
      if (p.intent === 'publish') Object.assign(base, { status: 'published', published_at: now, reviewed_by: userId });
      if (p.intent === 'schedule') {
        const when = p.scheduledAt ? new Date(p.scheduledAt) : null;
        if (!when || Number.isNaN(when.getTime()) || when.getTime() < Date.now()) throw new Error('Data de agendamento inválida.');
        Object.assign(base, { status: 'scheduled', scheduled_at: when.toISOString(), reviewed_by: userId });
      }
      if (p.intent === 'unpublish') Object.assign(base, { status: 'draft' });
      let articleId = p.id || '';
      if (articleId) {
        const { error } = await sb.from('articles').update(base).eq('id', articleId);
        if (error) throw new Error(error.message);
      } else {
        const { data, error } = await sb.from('articles').insert({ ...base, author_id: userId, status: base.status ?? 'draft' }).select('id').single();
        if (error || !data) throw new Error(error?.message ?? 'insert failed');
        articleId = data.id as string;
      }
      const { error: trErr } = await sb.from('article_translations').upsert({
        article_id: articleId, locale: p.locale, slug, title: p.title, excerpt: p.excerpt || null, body_markdown: p.body,
        cover_alt: p.coverAlt || null, meta_title: p.metaTitle || null, meta_description: p.metaDescription || null,
        focus_keyword: p.focusKeyword || null, canonical_url: canonical, noindex: p.noindex,
      });
      if (trErr) throw new Error(trErr.code === '23505' ? 'Slug já usado neste idioma.' : trErr.message);
      return articleId;
    });
    updateTag('articles');
    revalidatePath('/admin/articles');
    return { ok: true, message: 'Artigo salvo.', data: { id } };
  } catch (e) {
    return fail(e);
  }
}

// ---------------- SEO ----------------
export async function saveSeoOverrideAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const p = z.object({
      entityType: z.enum(['movie', 'tv', 'genre', 'provider', 'article', 'page', 'region']),
      entityKey: z.string().trim().min(1).max(120),
      region: z.string().regex(/^(\*|[a-z]{2})$/),
      metaTitle: z.string().trim().max(120).optional(),
      metaDescription: z.string().trim().max(320).optional(),
      focusKeyword: z.string().trim().max(100).optional(),
      canonicalUrl: z.string().trim().optional(),
      noindex: z.boolean(),
      nofollow: z.boolean(),
    }).parse({
      entityType: form.get('entityType'), entityKey: form.get('entityKey'), region: form.get('region') || '*', metaTitle: form.get('metaTitle') ?? '',
      metaDescription: form.get('metaDescription') ?? '', focusKeyword: form.get('focusKeyword') ?? '', canonicalUrl: form.get('canonicalUrl') ?? '',
      noindex: form.get('noindex') === 'on', nofollow: form.get('nofollow') === 'on',
    });
    await withAdmin('seo.override', { type: p.entityType, id: p.entityKey }, async (sb, userId) => {
      const { error } = await sb.from('seo_metadata').upsert({
        entity_type: p.entityType, entity_key: p.entityKey, region: p.region, meta_title: p.metaTitle || null, meta_description: p.metaDescription || null,
        focus_keyword: p.focusKeyword || null, canonical_url: p.canonicalUrl ? safeExternalUrl(p.canonicalUrl) : null,
        noindex: p.noindex, nofollow: p.nofollow, updated_by: userId,
      }, { onConflict: 'entity_type,entity_key,region' });
      if (error) throw new Error(error.message);
    });
    updateTag('seo');
    return { ok: true, message: 'Metadados salvos.' };
  } catch (e) {
    return fail(e);
  }
}

export async function saveRedirectAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const path = z.string().trim().regex(/^\/[^\s?#]*$/, 'Caminho deve começar com / e não conter espaços.').max(400);
    const p = z.object({ from: path, to: path }).parse({ from: form.get('from'), to: form.get('to') });
    if (p.from === p.to) return { ok: false, message: 'Origem e destino iguais.' };
    await withAdmin('seo.redirect.create', { type: 'redirect', id: p.from }, async (sb) => {
      const { error } = await sb.from('seo_redirects').upsert({ from_path: p.from, to_path: p.to, status_code: 301, active: true }, { onConflict: 'from_path' });
      if (error) throw new Error(/loop/.test(error.message) ? 'Loop de redirecionamento detectado.' : error.message);
    });
    updateTag('seo');
    revalidatePath('/admin/seo');
    return { ok: true, message: 'Redirecionamento salvo.' };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteRedirectAction(form: FormData): Promise<void> {
  const id = z.string().uuid().parse(form.get('id'));
  if (form.get('confirm') !== 'yes') return;
  await withAdmin('seo.redirect.delete', { type: 'redirect', id }, async (sb) => {
    await sb.from('seo_redirects').delete().eq('id', id);
  });
  updateTag('seo');
  revalidatePath('/admin/seo');
}

// ---------------- Anúncios e afiliados ----------------
export async function saveAdAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const p = z.object({
      name: z.string().trim().min(2).max(120),
      network: z.enum(['adsense', 'ezoic', 'mediavine', 'raptive', 'adsterra', 'direct']),
      placement: z.enum(['below-hero', 'between-sections', 'sidebar', 'detail', 'article']),
      slotId: z.string().trim().regex(/^[0-9A-Za-z_-]{1,64}$/).optional().or(z.literal('')),
      device: z.enum(['all', 'mobile', 'desktop']),
      regions: z.string().max(100),
      pageTypes: z.string().max(200),
      status: z.enum(['draft', 'active', 'paused']),
    }).parse(Object.fromEntries(['name', 'network', 'placement', 'slotId', 'device', 'regions', 'pageTypes', 'status'].map((k) => [k, form.get(k) ?? ''])));
    await withAdmin('ads.save', { type: 'advertisement', id: p.name }, async (sb) => {
      const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
      const { error } = await sb.from('advertisements').insert({
        name: p.name, network: p.network, placement: p.placement, ad_slot_id: p.slotId || null, device: p.device,
        regions: list(p.regions), page_types: list(p.pageTypes), status: p.status,
      });
      if (error) throw new Error(error.message);
    });
    updateTag('ads');
    revalidatePath('/admin/ads');
    return { ok: true, message: 'Bloco salvo. Anúncios só aparecem com NEXT_PUBLIC_ADS_ENABLED=true, ID do cliente e consentimento.' };
  } catch (e) {
    return fail(e);
  }
}

export async function setAdStatusAction(form: FormData): Promise<void> {
  const p = z.object({ id: z.string().uuid(), status: z.enum(['active', 'paused', 'draft']) }).parse({ id: form.get('id'), status: form.get('status') });
  await withAdmin(`ads.status.${p.status}`, { type: 'advertisement', id: p.id }, async (sb) => {
    await sb.from('advertisements').update({ status: p.status }).eq('id', p.id);
  });
  updateTag('ads');
  revalidatePath('/admin/ads');
}

export async function saveAffiliateAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const p = z.object({
      partner: z.string().trim().min(2).max(120),
      providerName: z.string().trim().min(1).max(120),
      region: z.enum(['br', 'us']),
      officialUrl: z.string().trim(),
      authorizedUrl: z.string().trim(),
      campaign: z.string().trim().max(120).optional(),
      validFrom: z.string().optional(),
      validUntil: z.string().optional(),
      contractReference: z.string().trim().min(2, 'Informe a referência do contrato.').max(200),
      status: z.enum(['draft', 'active', 'paused']),
    }).parse(Object.fromEntries(['partner', 'providerName', 'region', 'officialUrl', 'authorizedUrl', 'campaign', 'validFrom', 'validUntil', 'contractReference', 'status'].map((k) => [k, form.get(k) ?? ''])));
    const official = safeExternalUrl(p.officialUrl);
    const authorized = safeExternalUrl(p.authorizedUrl);
    if (!official || !authorized) return { ok: false, message: 'URLs devem ser https e públicas.' };
    const host = new URL(authorized).hostname;
    await withAdmin('affiliates.save', { type: 'affiliate', id: p.partner }, async (sb) => {
      const { error } = await sb.from('affiliate_links').insert({
        partner: p.partner, provider_name: p.providerName, region: p.region, official_url: official, authorized_url: authorized,
        allowed_hosts: [host], campaign: p.campaign || null, valid_from: p.validFrom || null, valid_until: p.validUntil || null,
        contract_reference: p.contractReference, status: p.status,
      });
      if (error) throw new Error(error.message);
    });
    updateTag('affiliates');
    revalidatePath('/admin/affiliates');
    return { ok: true, message: 'Link de afiliado salvo.' };
  } catch (e) {
    return fail(e);
  }
}

// ---------------- Sincronização, configurações, usuários ----------------
export async function runSyncAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const job = z.enum(SYNC_JOBS).parse(form.get('job')) as SyncJob;
    const r = await withAdmin(`sync.manual.${job}`, { type: 'sync', id: job }, () => runSync(job));
    revalidatePath('/admin/sync');
    return { ok: r.status === 'succeeded', message: `${r.status}${r.message ? ` — ${r.message}` : ''} ${JSON.stringify(r.stats)}` };
  } catch (e) {
    return fail(e);
  }
}

export async function saveSettingAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const p = z.object({ key: z.string().regex(/^[a-z0-9_.]+$/).refine((k) => !/(secret|token|password|private)/.test(k), 'Segredos não são armazenados no banco.'), value: z.string().max(5000) }).parse({ key: form.get('key'), value: form.get('value') });
    let json: unknown;
    try {
      json = JSON.parse(p.value);
    } catch {
      return { ok: false, message: 'Valor deve ser JSON válido (ex.: "texto", true, 123, {"a":1}).' };
    }
    await withAdmin('settings.save', { type: 'setting', id: p.key }, async (sb, userId) => {
      const { error } = await sb.from('site_settings').upsert({ key: p.key, value: json, is_public: true, updated_by: userId });
      if (error) throw new Error(error.message);
    });
    revalidatePath('/admin/settings');
    return { ok: true, message: 'Configuração salva.' };
  } catch (e) {
    return fail(e);
  }
}

export async function setRoleAction(form: FormData): Promise<void> {
  const p = z.object({ userId: z.string().uuid(), role: z.enum(['admin', 'editor']), op: z.enum(['grant', 'revoke']), confirm: z.literal('yes') }).parse({
    userId: form.get('userId'), role: form.get('role'), op: form.get('op'), confirm: form.get('confirm'),
  });
  await withAdmin(`roles.${p.op}.${p.role}`, { type: 'user', id: p.userId }, async (sb, actor) => {
    if (p.op === 'revoke' && p.userId === actor && p.role === 'admin') throw new Error('Não é possível remover o próprio papel de admin.');
    if (p.op === 'grant') await sb.from('user_roles').upsert({ user_id: p.userId, role: p.role, granted_by: actor });
    else await sb.from('user_roles').delete().eq('user_id', p.userId).eq('role', p.role);
  });
  revalidatePath('/admin/users');
}

// ---------------- Rascunhos de artigos com IA ----------------
const aiArticleSchema = z.object({
  type: z.enum(['movie', 'tv']),
  tmdbId: z.coerce.number().int().positive().max(100_000_000),
  focusKeyword: z.string().trim().min(3).max(70),
  format: z.enum(ARTICLE_FORMATS),
  locale: z.enum(['pt-BR', 'en-US']),
});

const AI_HOURLY_LIMIT = 60;

/** Pré-condições comuns às ações de IA. Retorna mensagem de erro ou o usuário. */
async function aiPreflight(): Promise<{ userId: string } | { error: string }> {
  const { userId } = await requireAdminForAction();
  if (!isAiConfigured()) return { error: 'IA não configurada: cadastre GROQ_API_KEY (ou GEMINI_API_KEY) nas variáveis de ambiente.' };
  if (catalogSource() !== 'tmdb') return { error: 'Requer o TMDB configurado (TMDB_API_TOKEN): artigos só usam dados reais.' };
  return { userId };
}

/** Gera e salva UM rascunho. Nunca publica: publicar exige revisão editorial (editor + banco). */
async function createAiDraft(p: z.infer<typeof aiArticleSchema>, userId: string): Promise<{ id: string; score: number }> {
  if (!rateLimit(`ai-article:${userId}`, AI_HOURLY_LIMIT, 60 * 60_000).ok) {
    throw new Error(`Limite de ${AI_HOURLY_LIMIT} rascunhos por hora atingido. Tente mais tarde.`);
  }
  const region = p.locale === 'pt-BR' ? REGIONS.br : REGIONS.us;
  const ctx = { region, language: region.contentLanguage };
  const details = await getCatalog().details(p.type, p.tmdbId, ctx);
  if (!details.ok) throw new Error('Título não encontrado na TMDB (confira o tipo e o ID).');
  const offers = await getStreamingService()
    .getOffers({ mediaType: p.type, tmdbId: p.tmdbId, apiRegion: region.apiRegion, currency: region.currency })
    .catch(() => null);
  const facts = buildArticleFacts({ details: details.data, offers, region: region.key, regionName: region.name[p.locale], locale: p.locale });
  const { draft, score, failed, model } = await writeArticleDraft(
    facts,
    { focusKeyword: p.focusKeyword, format: p.format, locale: p.locale, siteName: publicEnv.siteName, siteHost: new URL(publicEnv.siteUrl).host },
    generateJson,
  );

  const id = await withAdmin('article.ai_draft', { type: 'article' }, async (sb) => {
      const { data, error } = await sb.from('articles').insert({
        author_id: userId, status: 'draft', cover_url: draft.coverUrl, tags: draft.tags,
      }).select('id').single();
      if (error || !data) throw new Error(error?.message ?? 'insert failed');
      // Slug único: se a palavra-chave já foi usada, acrescenta um sufixo curto.
      let slug = draft.slug;
      for (let i = 0; i < 3; i++) {
        const { error: trErr } = await sb.from('article_translations').insert({
          article_id: data.id, locale: p.locale, slug, title: draft.title, excerpt: draft.excerpt || null, body_markdown: draft.body,
          cover_alt: draft.coverAlt || null, meta_title: draft.metaTitle || null, meta_description: draft.metaDescription || null,
          focus_keyword: draft.focusKeyword, noindex: false,
        });
        if (!trErr) return data.id as string;
        if (trErr.code !== '23505') {
          await sb.from('articles').delete().eq('id', data.id);
          throw new Error(trErr.message);
        }
        slug = `${draft.slug.slice(0, 68)}-${Math.random().toString(36).slice(2, 6)}`;
      }
      await sb.from('articles').delete().eq('id', data.id);
      throw new Error('Não foi possível gerar um slug único.');
    });
  logger.info('ai.article_draft', { model, score, failed: failed.map((c) => c.id) });
  updateTag('articles');
  return { id, score };
}

/** Um rascunho a partir do formulário; abre direto no editor. */
export async function generateAiArticleAction(_: ActionState, form: FormData): Promise<ActionState> {
  let articleId: string;
  try {
    const p = aiArticleSchema.parse({
      type: form.get('type'), tmdbId: form.get('tmdbId'), focusKeyword: form.get('focusKeyword'), format: form.get('format'), locale: form.get('locale'),
    });
    const pre = await aiPreflight();
    if ('error' in pre) return { ok: false, message: pre.error };
    articleId = (await createAiDraft(p, pre.userId)).id;
    revalidatePath('/admin/articles');
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/articles/${articleId}?locale=${form.get('locale') === 'en-US' ? 'en-US' : 'pt-BR'}&ai=1`);
}

/** Um item do lote (chamado em sequência pelo navegador, um por requisição, para caber no tempo da função). */
export async function generateAiBatchItemAction(input: unknown): Promise<ActionState> {
  try {
    const p = aiArticleSchema.parse(input);
    const pre = await aiPreflight();
    if ('error' in pre) return { ok: false, message: pre.error };
    const r = await createAiDraft(p, pre.userId);
    return { ok: true, message: `Rascunho criado (SEO ${r.score}/100).`, data: r };
  } catch (e) {
    return fail(e);
  }
}

const batchPlanSchema = z.object({
  type: z.enum(['movie', 'tv']),
  genres: z.array(z.coerce.number().int().positive()).min(1).max(BATCH_LIMITS.maxGenres),
  perGenre: z.coerce.number().int().min(1).max(BATCH_LIMITS.maxPerGenre),
  yearsBack: z.coerce.number().int().min(1).max(BATCH_LIMITS.maxYearsBack),
  format: z.enum(ARTICLE_FORMATS),
  locale: z.enum(['pt-BR', 'en-US']),
});

/**
 * Planeja um lote: para cada gênero, os títulos mais populares lançados no período,
 * sem repetir e pulando os que já têm artigo com a mesma palavra-chave.
 */
export async function planAiBatchAction(input: unknown): Promise<ActionState> {
  try {
    const p = batchPlanSchema.parse(input);
    if (p.genres.length * p.perGenre > BATCH_LIMITS.maxTotal) return { ok: false, message: `Máximo de ${BATCH_LIMITS.maxTotal} artigos por lote.` };
    const pre = await aiPreflight();
    if ('error' in pre) return { ok: false, message: pre.error };
    const region = p.locale === 'pt-BR' ? REGIONS.br : REGIONS.us;
    const ctx = { region, language: region.contentLanguage };
    const catalog = getCatalog();
    const genreList = await catalog.genres(p.type, ctx);
    const names = new Map(genreList.ok ? genreList.data.map((g) => [g.id, g.name]) : []);
    const { from, to } = yearRange(p.yearsBack);
    const today = new Date().toISOString().slice(0, 10);

    const admin = await getAdminSupabase();
    const { data: existing } = admin
      ? await admin.sb.from('article_translations').select('focus_keyword').eq('locale', p.locale).not('focus_keyword', 'is', null).limit(5000)
      : { data: [] };
    const existingKeywords = new Set((existing ?? []).map((r: { focus_keyword: string }) => r.focus_keyword));

    const taken = new Set<string>();
    const items: BatchItem[] = [];
    const notes: string[] = [];
    for (const genreId of p.genres) {
      const genreName = names.get(genreId) ?? `Gênero ${genreId}`;
      const picked: BatchItem[] = [];
      for (let page = 1; page <= 5 && picked.length < p.perGenre; page++) {
        const r = await catalog.discover(p.type, { ...DEFAULT_FILTERS, genres: [genreId], yearFrom: from, yearTo: to, sort: 'popularity', page }, ctx);
        if (!r.ok || !r.data.results.length) break;
        picked.push(...pickForGenre(r.data.results, { genreId, genreName, perGenre: p.perGenre - picked.length, format: p.format, locale: p.locale, today, taken, existingKeywords }));
        if (page >= r.data.totalPages) break;
      }
      if (picked.length < p.perGenre) notes.push(`${genreName}: ${picked.length} de ${p.perGenre}`);
      items.push(...picked);
    }
    const msg = `${items.length} títulos selecionados (${from}–${to}).` + (notes.length ? ` Menos que o pedido em: ${notes.join('; ')} (já têm artigo ou faltam títulos com dados).` : '');
    return { ok: true, message: msg, data: items };
  } catch (e) {
    return fail(e);
  }
}

/** Pré-visualização sanitizada no servidor (evita levar o sanitizador ao bundle do cliente). */
export async function previewMarkdownAction(md: string): Promise<string> {
  const ctx = await getAdminContext();
  if (ctx.kind === 'denied') return '';
  return renderMarkdown(String(md).slice(0, 100_000));
}
