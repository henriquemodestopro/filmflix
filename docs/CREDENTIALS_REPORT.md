# Relatório de credenciais — o que configurar na hospedagem

> Cadastre os valores **somente** no painel da hospedagem e no seu `.env.local`:
> **Netlify**: *Project configuration → Environment variables* (marque segredos como *Contains secret values*) · **Vercel**: *Project → Settings → Environment Variables*.
> Nunca os cole no código, em issues, no chat ou no GitHub. `NEXT_PUBLIC_*` = público (vai ao navegador); os demais = **segredo** (somente servidor).
> Situação local em 25/11/2026: **nenhuma credencial configurada** (não existe `.env.local`). O site roda em modo demonstração.

## Resumo

| # | Variável | Tipo | Necessária para | Prioridade |
|---|---|---|---|---|
| 1 | `NEXT_PUBLIC_SITE_URL` | pública | canonical, sitemap, robots, OG, login | **Obrigatória** |
| 2 | `NEXT_PUBLIC_SITE_NAME` | pública | nome exibido/metadados | Recomendada (`FilmFlix`) |
| 3 | `TMDB_API_TOKEN` | **segredo** | catálogo real (sem ela: modo demo + `noindex`) | **Obrigatória para lançar** |
| 4 | `NEXT_PUBLIC_SUPABASE_URL` | pública | login, listas, admin, CMS, sync | **Obrigatória para lançar** |
| 5 | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | pública (protegida por RLS) | idem | **Obrigatória para lançar** |
| 6 | `SUPABASE_SECRET_KEY` | **segredo** | painel admin, sincronização, analytics agregados | **Obrigatória para lançar** |
| 7 | `CRON_SECRET` | **segredo** | proteger `/api/cron/sync` e as funções de sync da Netlify | **Obrigatória** se usar crons |
| 8 | `NEXT_PUBLIC_AUTH_GOOGLE` | pública | botão “Continuar com Google” | Opcional (`false`) |
| 9 | `NEXT_PUBLIC_GA_MEASUREMENT_ID` | pública | Google Analytics 4 | Opcional |
| 10 | `NEXT_PUBLIC_ADSENSE_CLIENT_ID` | pública | AdSense | Opcional; só após aprovação |
| 11 | `NEXT_PUBLIC_ADS_ENABLED` | pública | liga anúncios | `false` até aprovação do AdSense (no Vercel Hobby, sempre `false`) |
| 12 | `ADS_TXT_EXTRA` | pública | linhas extras do `ads.txt` | Opcional |
| 13 | `NEXT_PUBLIC_OPTIMIZE_TMDB_IMAGES` | pública | otimizar imagens TMDB via Vercel | Manter `false` no plano gratuito |
| 14 | `WATCHMODE_API_KEY` | **segredo** | adaptador Watchmode | Opcional (contrato) |
| 15 | `JUSTWATCH_PARTNER_TOKEN` | **segredo** | adaptador JustWatch Partner | Opcional (contrato) |
| 16 | `SYNC_REGIONS` | servidor | regiões sincronizadas pelas funções da Netlify | Opcional (`br,us`) |

**Mínimo para um lançamento funcional:** 1, 3, 4, 5, 6, 7.

## Onde obter cada uma

**1. `NEXT_PUBLIC_SITE_URL`**: a URL pública final, sem barra no fim. Depois do primeiro deploy: `https://<nome>.netlify.app` (ou `https://<projeto>.vercel.app`); com domínio próprio: `https://seudominio.com`. Toda alteração exige **Redeploy**.

**3. `TMDB_API_TOKEN`**: https://www.themoviedb.org/signup → *Settings → API* → solicite a chave (uso pessoal/não comercial é gratuito) → copie o **API Read Access Token** (o token longo, *não* a “API Key” curta). Uso comercial exige licença do TMDB.

**4 a 6. Supabase**: https://supabase.com → seu projeto → *Project Settings → API Keys*:
- *Project URL* → `NEXT_PUBLIC_SUPABASE_URL`
- *Publishable key* (`sb_publishable_…`) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- *Secret key* (`sb_secret_…`) → `SUPABASE_SECRET_KEY`. Essa chave ignora o RLS: **nunca** a coloque em variável `NEXT_PUBLIC_`.

**7. `CRON_SECRET`**: gere localmente um valor aleatório com 16 ou mais caracteres:
```bash
openssl rand -hex 32
# ou: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**8. Google OAuth**: Google Cloud Console → *APIs & Services → Credentials → OAuth client ID (Web)* com o redirect `https://<ref>.supabase.co/auth/v1/callback`. O Client ID e o Client Secret vão **no painel do Supabase** (*Authentication → Providers → Google*), não na Vercel. Depois, `NEXT_PUBLIC_AUTH_GOOGLE=true`.

**9. GA4**: https://analytics.google.com → *Admin → Data streams → Web* → *Measurement ID* `G-XXXXXXX` (ver `ANALYTICS_SETUP.md`).

**10 a 12. AdSense**: somente depois da aprovação em https://adsense.google.com e com hospedagem que permita uso comercial (o Netlify Free permite; o Vercel Hobby não). ID no formato `ca-pub-XXXXXXXXXXXXXXXX`.

**14 e 15. Watchmode / JustWatch**: https://api.watchmode.com/ e https://apis.justwatch.com/docs/api/. Exigem cadastro, contrato ou plano próprio.

## Configurações fora das variáveis de ambiente

| Onde | O quê |
|---|---|
| Supabase → Authentication → URL Configuration | *Site URL* = `NEXT_PUBLIC_SITE_URL`; *Redirect URLs* = `<site>/auth/callback` e `http://localhost:3000/auth/callback` |
| Supabase → SQL Editor | aplicar `supabase/migrations/*` em ordem; inserir o primeiro admin em `user_roles` |
| Supabase → Authentication → SMTP (opcional) | SMTP próprio para mais e-mails de confirmação/recuperação |
| Vercel → Domains (opcional) | domínio próprio + DNS |
| Google Search Console (opcional) | verificação TXT + envio de `/sitemap.xml` |

## Boas práticas
- Use valores diferentes para *Production* e *Preview*/*Development* quando possível (principalmente `CRON_SECRET`).
- Se uma chave vazar: gere outra no painel do serviço, atualize na Vercel, faça Redeploy e revogue a antiga.
- `npm run test:secrets` verifica, depois do build, que nenhum segredo foi parar no JavaScript do navegador.
