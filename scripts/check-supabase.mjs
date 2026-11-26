// Verifica a configuração do Supabase em .env.local SEM imprimir chaves.
// Uso: npm run check:supabase
// Checa: formato das variáveis, segredos expostos com NEXT_PUBLIC_, conectividade
// com a chave publicável (respeita RLS) e com a chave secreta (somente servidor),
// e se as migrations foram aplicadas (tabela public.countries com dados de referência).
import { existsSync, readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = { ...process.env };
if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && !env[m[1]]) env[m[1]] = m[2].trim();
  }
}

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const pub = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = env.SUPABASE_SECRET_KEY;
let failed = false;
const ok = (m) => console.log(`  ✔ ${m}`);
const warn = (m) => console.log(`  ! ${m}`);
const fail = (m) => { failed = true; console.log(`  ✖ ${m}`); };

console.log('Supabase — verificação de configuração (valores das chaves não são exibidos)\n');

// 1. Formato
if (!url) fail('NEXT_PUBLIC_SUPABASE_URL vazio');
else if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/.test(url) && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(url))
  fail('NEXT_PUBLIC_SUPABASE_URL deve ser https://<ref>.supabase.co (sem caminho)');
else ok('URL do projeto com formato válido');

if (!pub) fail('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY vazio');
else if (pub.startsWith('sb_secret_')) fail('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY contém uma chave SECRETA — troque pela Publishable key imediatamente');
else if (!pub.startsWith('sb_publishable_')) warn('Publishable key não começa com sb_publishable_ (chave legada "anon"? funciona, mas prefira a nova)');
else ok('Publishable key com formato válido');

if (!secret) warn('SUPABASE_SECRET_KEY vazio (opcional) — admin funciona pela sessão + RLS; cron TMDB e métricas agregadas ficam desativados');
else if (secret.startsWith('sb_publishable_')) fail('SUPABASE_SECRET_KEY contém a chave publicável — use a Secret key (sb_secret_...)');
else if (!secret.startsWith('sb_secret_')) warn('Secret key não começa com sb_secret_ (chave legada "service_role"?)');
else ok('Secret key com formato válido');

// 2. Segredos com prefixo público
for (const [k, v] of Object.entries(env)) {
  if (k.startsWith('NEXT_PUBLIC_') && typeof v === 'string' && v.startsWith('sb_secret_'))
    fail(`${k} contém chave secreta e seria enviada ao navegador`);
}

if (failed || !url || !pub) {
  console.log('\nCorrija os itens acima em .env.local e rode novamente.');
  process.exit(1);
}

// 3. Conectividade
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
async function probe(label, key) {
  const sb = createClient(url, key, opts);
  try {
    const { count, error } = await sb.from('countries').select('code', { count: 'exact', head: true });
    if (error) {
      if (/relation .* does not exist|Could not find the table/i.test(error.message))
        fail(`${label}: conectado, mas a tabela public.countries não existe — execute SUPABASE_SETUP.sql no SQL Editor (docs/SUPABASE_SETUP.md)`);
      else if (/Invalid API key|JWT|apikey/i.test(error.message)) fail(`${label}: chave recusada pelo Supabase`);
      else fail(`${label}: ${error.message}`);
      return;
    }
    if (!count) warn(`${label}: conectado; public.countries vazia — execute SUPABASE_SETUP.sql no SQL Editor`);
    else ok(`${label}: conectado; migrations aplicadas (${count} países)`);
  } catch (e) {
    fail(`${label}: falha de rede (${e instanceof Error ? e.message : 'erro desconhecido'})`);
  }
}

console.log('');
await probe('Chave publicável (RLS)', pub);

// Migration 6 (admin sem chave secreta): a função deve existir e RECUSAR o anônimo.
try {
  const anon = createClient(url, pub, opts);
  const { error } = await anon.rpc('staff_increment_api_usage', { p_provider: 'check', p_day: '2000-01-01', p_n: 0 });
  if (!error) fail('staff_increment_api_usage aceitou chamada anônima — revise as permissões (SUPABASE_SETUP.sql)');
  else if (/Could not find the function|does not exist/i.test(error.message)) fail('Migration 20261125000006 não aplicada — execute SUPABASE_SETUP.sql (ou a migration 6)');
  else ok('Permissões administrativas por RLS ativas (anônimo recusado)');
} catch {
  // erro de rede já reportado acima
}
if (secret && !secret.startsWith('sb_publishable_')) await probe('Chave secreta (servidor)', secret);

console.log(failed ? '\nHá problemas a corrigir.' : '\nSupabase pronto. Reinicie "npm run dev" para carregar as variáveis.');
process.exit(failed ? 1 : 0);
