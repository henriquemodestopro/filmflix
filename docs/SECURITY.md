# Segurança

## Segredos
- `TMDB_API_TOKEN`, `SUPABASE_SECRET_KEY`, `WATCHMODE_API_KEY`, `JUSTWATCH_PARTNER_TOKEN`, `CRON_SECRET` são lidos apenas em `lib/env.server.ts` (`import 'server-only'` quebra o build se usado no cliente).
- `npm run test:secrets` varre `.next/static` após o build: falha se encontrar valores secretos (inclusive sentinelas injetadas no build de teste) ou chamada direta à API TMDB; avisa sobre nomes de variáveis em textos.
- `site_settings` rejeita chaves com nomes de segredo; o admin mostra apenas presença/ausência de credenciais.
- Logger remove chaves sensíveis e valores com formato de token.

## Autorização
- `/admin` verificado no servidor (layout + cada server action via `requireAdminForAction`) com papel em `user_roles`; sem autoelevação (RLS testado). Ações auditadas em `admin_audit_logs`; operações destrutivas exigem confirmação.
- Modo demo do admin só existe em desenvolvimento **sem** Supabase, somente leitura.
- RLS em todas as tabelas; isolamento por `auth.uid()`; funções `security definer` com `search_path` fixo.

## Entrada e saída
- Zod em searchParams, APIs e server actions; IDs/slugs validados.
- Markdown sanitizado (allowlist; sem scripts/handlers/`javascript:`; iframes só youtube-nocookie). JSON-LD escapado.
- URLs externas: apenas https públicas (bloqueio de IP privado/credenciais) e allowlist por host para agregadores/afiliados; caminhos internos pós-login validados (sem open redirect). Não há endpoint de redirecionamento.
- CSRF: server actions (proteção nativa do Next por Origin), `/api/account/delete` exige Origin igual + JSON + confirmação; `/api/track/click` verifica Origin.
- Rate limiting em memória (busca 60/min, recomendações 30/min, cliques 60/min, exclusão 5/min). Em produção multi-instância, complemente com Vercel Firewall/Cloudflare WAF ou Redis (Upstash).
- Cron: `Authorization: Bearer CRON_SECRET` (≥16 chars) comparado em tempo constante.

## Headers (next.config.mjs)
CSP, HSTS (2 anos, preload), `X-Frame-Options: DENY` + `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, sem `X-Powered-By`; `/admin` e `/api` com `X-Robots-Tag: noindex`.
**Pendência**: a CSP usa `'unsafe-inline'` em `script-src` (scripts inline do Next sem nonce; nonce exigiria renderização dinâmica em todas as páginas e eliminaria o ISR). Avaliar CSP com hashes/`'strict-dynamic'` quando suportado sem perda de cache.

## Privacidade
Analytics/anúncios só com consentimento; métricas próprias agregadas sem IP/usuário; listas sem login ficam no dispositivo; exclusão de conta em cascata; service worker não armazena API/auth/admin/conta.

## Dependências e manutenção
`npm audit` (0 vulnerabilidades na instalação de 2026-11-25), Dependabot, atualização mensal de Next/Supabase, revisão das políticas RLS a cada migration (rodar `npm test`).

## Backups e incidentes
Backups diários Supabase (+PITR recomendado); rollback de deploy pela Vercel; rotação imediata de chaves em caso de exposição (Supabase → API Keys → rotate; TMDB → regenerate).
