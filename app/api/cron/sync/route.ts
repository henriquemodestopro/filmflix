import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { serverEnv } from '@/lib/env.server';
import { getRegion } from '@/config/regions';
import { runSync, SYNC_JOBS, type SyncJob } from '@/services/sync';
import { getServiceSupabase } from '@/lib/supabase/server';

export const maxDuration = 300;

function authorized(req: NextRequest): boolean {
  const secret = serverEnv.cronSecret;
  if (!secret || secret.length < 16) return false;
  const header = req.headers.get('authorization') ?? '';
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Endpoint do agendador (Vercel Cron envia "Authorization: Bearer $CRON_SECRET").
 * GET /api/cron/sync?job=popular|trending|releases|availability[&region=br]
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const job = req.nextUrl.searchParams.get('job') as SyncJob | null;
  if (!job || !SYNC_JOBS.includes(job)) return NextResponse.json({ error: 'invalid_job' }, { status: 400 });
  const regionParam = req.nextUrl.searchParams.get('region');
  const region = regionParam ? getRegion(regionParam) : null;
  if (regionParam && !region) return NextResponse.json({ error: 'invalid_region' }, { status: 400 });

  const result = await runSync(job, region?.key);
  // Publicação agendada de artigos aproveita a execução diária
  if (job === 'releases') await getServiceSupabase()?.rpc('publish_scheduled_articles');
  return NextResponse.json(result, { status: result.status === 'failed' ? 500 : 200 });
}
