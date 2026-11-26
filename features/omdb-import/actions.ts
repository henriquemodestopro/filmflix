'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getAdminContext } from '@/lib/auth';
import { serverEnv } from '@/lib/env.server';
import { getAdminSupabase } from '@/lib/supabase/server';
import { getImportStore, importStorageKind } from '@/repositories/omdb-imports';
import type { ImportStore } from '@/repositories/omdb-imports/types';
import { OmdbImporter } from '@/services/omdb-import/importer';
import { getQuota } from '@/services/omdb-import/quota';
import { toImportedTitle } from '@/services/omdb-import/normalize';
import { OMDB_SEED } from '@/config/omdb-seed';
import type { ImportOutcome, QuotaStatus, SearchHit } from './types';

/**
 * Ações do painel "Importar filmes e séries". A chave OMDb fica só no servidor:
 * o navegador chama estas ações e recebe apenas dados já tratados.
 *
 * Acesso: administrador verificado (Supabase) OU modo demonstração de desenvolvimento
 * (NODE_ENV ≠ production, Supabase não configurado) — neste caso grava no arquivo local.
 */
type Access = { ok: true; store: ImportStore; actorId: string | null } | { ok: false; message: string };

async function access(): Promise<Access> {
  const ctx = await getAdminContext();
  if (ctx.kind === 'denied') return { ok: false, message: 'Acesso negado.' };
  if (!serverEnv.omdbKey) return { ok: false, message: 'OMDB_API_KEY não configurada no servidor (.env.local).' };
  const kind = importStorageKind();
  if (kind === 'misconfigured') return { ok: false, message: 'Supabase incompleto: SUPABASE_SECRET_KEY definida sem NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.' };
  if (ctx.kind === 'demo' && kind !== 'local') return { ok: false, message: 'Acesso negado.' };
  const store = await getImportStore();
  if (!store) return { ok: false, message: 'Armazenamento indisponível.' };
  return { ok: true, store, actorId: ctx.kind === 'admin' ? ctx.userId : null };
}

async function audit(actorId: string | null, action: string, entityId?: string) {
  if (!actorId) return;
  const admin = await getAdminSupabase();
  await admin?.sb.from('admin_audit_logs').insert({ actor_id: actorId, action, entity_type: 'omdb_title', entity_id: entityId ?? null });
}

function revalidateSite() {
  revalidatePath('/', 'layout');
}

const imdbId = z.string().trim().regex(/^tt\d{7,10}$/, 'ID IMDb inválido (ex.: tt0816692).');
const batchId = z.string().uuid().nullable().optional();

type Fail = { ok: false; message: string; quota?: QuotaStatus };

export async function getQuotaAction(): Promise<{ ok: true; quota: QuotaStatus } | Fail> {
  const a = await access();
  if (!a.ok) return a;
  return { ok: true, quota: await getQuota(a.store) };
}

const searchInput = z.object({
  q: z.string().trim().min(2, 'Digite ao menos 2 caracteres.').max(100),
  type: z.enum(['all', 'movie', 'series']),
  year: z.coerce.number().int().min(1870).max(2100).nullable(),
  page: z.coerce.number().int().min(1).max(100),
});

export async function searchOmdbAction(input: z.input<typeof searchInput>): Promise<{ ok: true; hits: SearchHit[]; total: number; page: number; quota: QuotaStatus } | Fail> {
  const a = await access();
  if (!a.ok) return a;
  const p = searchInput.safeParse(input);
  if (!p.success) return { ok: false, message: p.error.issues[0]?.message ?? 'Entrada inválida.' };
  const r = await new OmdbImporter({ store: a.store }).search(p.data.q, p.data.type, p.data.year, p.data.page);
  const quota = await getQuota(a.store);
  if (!r.ok) return { ok: false, message: r.message, quota };
  return { ok: true, hits: r.hits, total: r.total, page: p.data.page, quota };
}

/** Prévia por ID IMDb (os detalhes ficam em cache curto: importar em seguida não gasta outra requisição). */
export async function lookupImdbAction(id: string): Promise<{ ok: true; hit: SearchHit; quota: QuotaStatus } | Fail> {
  const a = await access();
  if (!a.ok) return a;
  const p = imdbId.safeParse(id);
  if (!p.success) return { ok: false, message: p.error.issues[0]!.message };
  const existing = await a.store.getTitle(p.data);
  if (existing) {
    return {
      ok: true,
      quota: await getQuota(a.store),
      hit: { imdbId: existing.imdbId, mediaType: existing.mediaType, title: existing.title, year: existing.raw.Year ?? null, posterUrl: existing.posterUrl, alreadyImported: true },
    };
  }
  const importer = new OmdbImporter({ store: a.store });
  const r = await importer.fetchDetails(p.data);
  const quota = await getQuota(a.store);
  if (!r.ok) return { ok: false, message: r.outcome.message, quota };
  const rec = toImportedTitle(r.data);
  if (!rec) return { ok: false, message: `Tipo não suportado (${r.data.Type}). Apenas filmes e séries.`, quota };
  return { ok: true, quota, hit: { imdbId: rec.imdbId, mediaType: rec.mediaType, title: rec.title, year: rec.raw.Year ?? null, posterUrl: rec.posterUrl, alreadyImported: false } };
}

export async function importTitleAction(input: { imdbId: string; batchId?: string | null; refresh?: boolean }): Promise<{ ok: true; outcome: ImportOutcome; quota: QuotaStatus } | Fail> {
  const a = await access();
  if (!a.ok) return a;
  const id = imdbId.safeParse(input.imdbId);
  const b = batchId.safeParse(input.batchId);
  if (!id.success || !b.success) return { ok: false, message: 'Entrada inválida.' };
  const outcome = await new OmdbImporter({ store: a.store }).importById(id.data, { batchId: b.data ?? null, refresh: input.refresh === true, actorId: a.actorId });
  if (outcome.status === 'imported' || outcome.status === 'updated') {
    await audit(a.actorId, `omdb.${outcome.status}`, outcome.imdbId ?? undefined);
    revalidateSite();
  }
  return { ok: true, outcome, quota: await getQuota(a.store) };
}

/** Importa a entrada `index` da lista inicial, com validação de tipo/ano/título. */
export async function importSeedAction(input: { index: number; batchId?: string | null }): Promise<{ ok: true; outcome: ImportOutcome; quota: QuotaStatus } | Fail> {
  const a = await access();
  if (!a.ok) return a;
  const idx = z.number().int().min(0).max(OMDB_SEED.length - 1).safeParse(input.index);
  const b = batchId.safeParse(input.batchId);
  if (!idx.success || !b.success) return { ok: false, message: 'Entrada inválida.' };
  const entry = OMDB_SEED[idx.data]!;
  const outcome = await new OmdbImporter({ store: a.store }).importById(entry.imdbId, { batchId: b.data ?? null, actorId: a.actorId, expected: entry });
  if (outcome.status === 'imported' || outcome.status === 'updated') {
    await audit(a.actorId, `omdb.${outcome.status}`, outcome.imdbId ?? undefined);
    revalidateSite();
  }
  return { ok: true, outcome, quota: await getQuota(a.store) };
}

export async function setImportedPublishedAction(input: { imdbId: string; published: boolean }): Promise<{ ok: true } | Fail> {
  const a = await access();
  if (!a.ok) return a;
  const id = imdbId.safeParse(input.imdbId);
  if (!id.success) return { ok: false, message: 'Entrada inválida.' };
  await a.store.setPublished(id.data, input.published === true);
  await audit(a.actorId, input.published ? 'omdb.publish' : 'omdb.unpublish', id.data);
  revalidateSite();
  revalidatePath('/admin/import');
  return { ok: true };
}
