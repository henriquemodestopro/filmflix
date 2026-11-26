import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

/**
 * PostgreSQL embarcado (PGlite/WASM) com um "shim" mínimo do Supabase:
 *  - papéis anon, authenticated, service_role (este com BYPASSRLS, como no Supabase)
 *  - schema auth com auth.users e auth.uid() lendo request.jwt.claims
 * As migrations reais de supabase/migrations são aplicadas em ordem (ou o SUPABASE_SETUP.sql).
 */
export async function createTestDb(opts: { setupSql?: string } = {}): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create or replace function auth.uid() returns uuid language sql stable as $$
      select nullif(coalesce(current_setting('request.jwt.claims', true), '{}')::json->>'sub', '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    -- Como no Supabase: funções novas em public recebem EXECUTE direto para estes papéis
    -- (por isso "revoke ... from public" sozinho não basta).
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  `);
  if (opts.setupSql) {
    await db.exec(opts.setupSql);
  } else {
    const dir = path.resolve(__dirname, '../../supabase/migrations');
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      await db.exec(readFileSync(path.join(dir, file), 'utf8'));
    }
  }
  await db.exec(`
    grant usage on schema public to service_role;
    grant all on all tables in schema public to service_role;
    grant all on all sequences in schema public to service_role;
  `);
  return db;
}

/** Executa como um papel/usuário (simula o PostgREST do Supabase). */
export async function as<T>(
  db: PGlite,
  who: { role: 'anon' | 'authenticated' | 'service_role'; sub?: string },
  fn: () => Promise<T>,
): Promise<T> {
  const claims = JSON.stringify(who.sub ? { sub: who.sub, role: who.role } : { role: who.role });
  await db.exec(`set role ${who.role}; select set_config('request.jwt.claims', '${claims.replace(/'/g, "''")}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claims', '', false);`);
  }
}
