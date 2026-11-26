// Gera SUPABASE_SETUP.sql (raiz do projeto) a partir de supabase/migrations, em ordem.
// Fonte da verdade: as migrations versionadas. Rode após criar/alterar uma migration:
//   npm run db:setup-sql
// Um teste (tests/unit/supabase-setup.test.ts) falha se o arquivo estiver desatualizado.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export function buildSetupSql(root = process.cwd()) {
  const dir = path.join(root, 'supabase', 'migrations');
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const header = [
    '-- =============================================================================',
    '-- FilmFlix — SUPABASE_SETUP.sql (GERADO por scripts/build-supabase-setup.mjs; não edite à mão)',
    '--',
    '-- Banco completo: tabelas, relacionamentos (FKs), índices, funções, gatilhos, RLS,',
    '-- privilégios e dados de referência. Equivale às migrations em supabase/migrations:',
    ...files.map((f) => `--   • ${f}`),
    '--',
    '-- COMO USAR: Supabase → SQL Editor → New query → cole TODO este arquivo → Run.',
    '-- Execute UMA vez em um projeto novo. Roda em uma única transação: se algo falhar,',
    '-- nada é aplicado. Se as migrations já foram aplicadas antes (CLI "db push"), NÃO',
    '-- execute este arquivo — aplique apenas as migrations novas.',
    '-- Nenhuma chave ou segredo é necessário/armazenado aqui.',
    '-- =============================================================================',
    '',
    'begin;',
    '',
  ];
  const body = files.map((f) => `-- >>>>>>>>>> ${f}\n${readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n').trimEnd()}\n`);
  return [...header, ...body, 'commit;', ''].join('\n');
}

if (process.argv[1]?.endsWith('build-supabase-setup.mjs')) {
  const out = path.join(process.cwd(), 'SUPABASE_SETUP.sql');
  writeFileSync(out, buildSetupSql());
  console.log(`Gerado: ${path.relative(process.cwd(), out)}`);
}
