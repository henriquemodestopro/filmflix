import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error — script .mjs sem tipos
import { buildSetupSql } from '../../scripts/build-supabase-setup.mjs';
import { as, createTestDb } from '../helpers/pg';

const root = path.resolve(__dirname, '../..');
const file = readFileSync(path.join(root, 'SUPABASE_SETUP.sql'), 'utf8').replace(/\r\n/g, '\n');

describe('SUPABASE_SETUP.sql', () => {
  it('está sincronizado com supabase/migrations (rode npm run db:setup-sql)', () => {
    expect(file).toBe(buildSetupSql(root));
  });

  it('não contém chaves nem segredos', () => {
    expect(file).not.toMatch(/sb_secret_|sb_publishable_|eyJhbGci|service_role_key/i);
  });

  it('aplica do zero em um banco limpo, numa única transação, com RLS ativa', async () => {
    const db = await createTestDb({ setupSql: file });
    const t = await db.query<{ n: number }>(`select count(*)::int as n from pg_tables where schemaname = 'public' and not rowsecurity`);
    expect(t.rows[0]!.n).toBe(0);
    const c = await as(db, { role: 'anon' }, () => db.query<{ n: number }>('select count(*)::int as n from public.countries'));
    expect(c.rows[0]!.n).toBeGreaterThan(0);
    await db.close();
  }, 120_000);
});
