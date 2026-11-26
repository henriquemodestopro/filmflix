# Instalação

## Requisitos
- Node.js ≥ 20.9 (testado com 24.19) e npm ≥ 10
- Git
- (Opcional) Supabase CLI para aplicar migrations: https://supabase.com/docs/guides/cli

## Passos
```bash
npm install
cp .env.example .env.local
npm run dev          # http://localhost:3000
```

## Variáveis de ambiente (`.env.local` — nunca commitar)
| Variável | Escopo | Onde obter | Obrigatória |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_NAME` | público | — (FilmFlix) | não |
| `NEXT_PUBLIC_SITE_URL` | público | URL do ambiente (ex.: `https://www.filmflix.com` após confirmar o domínio) | sim em produção |
| `TMDB_API_TOKEN` | **servidor** | themoviedb.org → Settings → API → "API Read Access Token" (ver TMDB_SETUP.md) | sim (senão: modo demo) |
| `NEXT_PUBLIC_SUPABASE_URL` | público | Supabase → Project Settings → API | para contas/admin/CMS |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | público | Supabase → API Keys → Publishable key (`sb_publishable_…`) | idem |
| `SUPABASE_SECRET_KEY` | **servidor** | Supabase → API Keys → Secret key (`sb_secret_…`) | admin, cron, exclusão de conta |
| `WATCHMODE_API_KEY` | **servidor** | api.watchmode.com (plano compatível com uso comercial) | não |
| `JUSTWATCH_PARTNER_TOKEN` | **servidor** | contrato JustWatch Partner | não |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | público | GA4 → Admin → Data streams (`G-…`) | não |
| `NEXT_PUBLIC_ADSENSE_CLIENT_ID` | público | AdSense → Account (`ca-pub-…`) | não |
| `NEXT_PUBLIC_ADS_ENABLED` | público | `true` só após aprovação/licença | não (padrão false) |
| `ADS_TXT_EXTRA` | servidor | linhas fornecidas por outras redes aprovadas | não |
| `NEXT_PUBLIC_AUTH_GOOGLE` | público | `true` após habilitar Google no Supabase | não |
| `CRON_SECRET` | **servidor** | gere: `openssl rand -hex 32` (≥16 chars) | para cron |

Não cole segredos em chats, issues ou commits. Configure-os localmente e no painel da Vercel.

## Testes
```bash
npm run lint && npm run typecheck
npm test                         # unitários + RLS (PGlite, sem Docker)
npx playwright install chromium  # uma vez
npm run build && npm run test:e2e
npm run test:secrets             # após o build
```

## Problemas comuns
- **Fontes no build**: `next/font/google` baixa Plus Jakarta Sans/Bebas Neue no build; é preciso acesso à internet.
- **Windows/Git Bash**: caminhos como `/br` podem ser convertidos pelo MSYS; use `MSYS_NO_PATHCONV=1` em scripts.
- **TypeScript 7**: o projeto fixa TS 5.9 porque o Next 16.4 ainda usa a API JS do compilador.
