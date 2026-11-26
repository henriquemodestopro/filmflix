// Verifica que nenhum segredo chegou ao bundle do navegador (.next/static).
// Procura (1) nomes de variáveis secretas e (2) valores reais/sentinela do ambiente.
// Uso: npm run build && npm run test:secrets
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';

const dir = path.resolve('.next/static');
if (!existsSync(dir)) {
  console.error('Execute "npm run build" antes.');
  process.exit(2);
}
const NAMES = ['TMDB_API_TOKEN', 'SUPABASE_SECRET_KEY', 'WATCHMODE_API_KEY', 'JUSTWATCH_PARTNER_TOKEN', 'CRON_SECRET'];
const values = NAMES.map((n) => process.env[n]).filter((v) => v && v.length >= 8);
values.push('SENTINEL_SECRET_d41d8cd98f00b204', 'SENTINEL_CRON_e3b0c44298fc1c14', 'SENTINEL_JW_9a0364b9e99bb480');
// Falha: valores secretos ou chamada direta à API TMDB (token só no servidor).
// Aviso: nomes de variáveis (podem aparecer em textos de ajuda, ex. banner do modo demo).
const fatal = [...values, 'api.themoviedb.org/3'];

const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else files.push(p); });
walk(dir);
const hits = [];
const warns = [];
for (const f of files.filter((f) => /\.(js|css|json|html|txt|map)$/.test(f))) {
  const c = readFileSync(f, 'utf8');
  for (const n of fatal) if (c.includes(n)) hits.push(`${path.relative('.', f)} → ${values.includes(n) ? '[valor secreto]' : n}`);
  for (const n of NAMES) {
    const i = c.indexOf(n);
    if (i >= 0) warns.push(`${path.relative('.', f)} → nome ${n}: "…${c.slice(Math.max(0, i - 40), i + n.length + 20).replace(/\s+/g, ' ')}…"`);
  }
}
if (warns.length) console.warn('Avisos (nomes, não valores — revise o contexto):\n' + warns.join('\n'));
console.log(`Arquivos verificados: ${files.length}`);
if (hits.length) {
  console.error('FALHA — possíveis segredos no bundle do cliente:\n' + hits.join('\n'));
  process.exit(1);
}
console.log('OK — nenhum valor secreto nem chamada direta à TMDB no bundle do cliente.');
