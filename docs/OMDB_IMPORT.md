# Importação de filmes e séries (OMDb)

Painel: **`/admin/import`** — menu **Admin → Importar filmes e séries**.

> Uso exclusivo para **testes não comerciais**. Os dados da OMDb são licenciados CC BY-NC 4.0.
> Antes de monetizar ou publicar, obtenha autorização comercial (plano pago da OMDb e revisão dos termos)
> ou migre o catálogo para o TMDB (`docs/TMDB_SETUP.md`).

## O que o painel faz
| Recurso | Como funciona |
|---|---|
| Pesquisa por título | `s=` da OMDb, com filtro Filmes/Séries/ambos e ano opcional; paginação de 10 |
| Pesquisa por ID IMDb | `i=tt…`; a prévia fica em cache por 10 min no servidor, então importar logo em seguida não gasta outra requisição |
| Prévia | pôster, título, ano, tipo, ID e selo "Já importado" |
| Importar individualmente / selecionar vários / importar em lote | importações em sequência (1 requisição por vez), com barra de progresso, contagem por resultado e botão Cancelar |
| Lista inicial | 100 filmes + 50 séries (`config/omdb-seed.ts`). Botão **1. Testar com 5 títulos** e, só depois de um teste sem erros, **2. Importar lista inicial em lote** |
| Histórico | cada tentativa é registrada: importado, atualizado, duplicado, recusado, erro, sem cota (com lote e mensagem) |
| Duplicados | chave única = ID IMDb. Duplicados são detectados **antes** de chamar a API (não gastam cota) |
| Visibilidade | Publicado/Oculto por título (oculto sai do site, os dados ficam) |
| Cota diária | contador por dia (UTC); o importador para quando o orçamento acaba |

### Dados importados
Exatamente o que a OMDb retorna (validado com Zod; "N/A" vira `null`): título, ano, classificação (`Rated`, norte-americana),
lançamento, duração, gêneros, direção, roteiro, elenco principal, sinopse completa, idiomas, países, prêmios, pôster,
notas (IMDb, Rotten Tomatoes, Metacritic), votos IMDb, temporadas (séries), bilheteria/produção quando houver.
**A OMDb não fornece disponibilidade em streaming, preços nem links** — a seção "Onde assistir" continua mostrando
"Fonte de disponibilidade não configurada".

## Validação da lista inicial
Os IDs IMDb de `config/omdb-seed.ts` são candidatos; nenhum é importado sem conferência:
1. Consulta pelo ID: precisa ter o **mesmo tipo**, **título com similaridade ≥ 0,8** e **ano ±3**
   (a OMDb às vezes informa o ano de lançamento nos EUA — ex.: *City of God* aparece como 2004).
2. Se não conferir, pesquisa por título + ano + tipo, com regra mais rígida: **título idêntico** (normalizado),
   **ano ±1** e **≥ 1.000 votos no IMDb** (descarta entradas avulsas que a OMDb devolve para alguns títulos).
3. Sem correspondência válida → recusado e registrado no histórico.

## Onde os dados ficam
| Situação | Armazenamento |
|---|---|
| Supabase conectado (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`) | tabelas `omdb_titles`, `omdb_import_history`, `api_usage_daily` |
| Supabase **não** configurado (situação atual) | arquivo local `.data/omdb-imports.json` (ignorado pelo Git), só nesta máquina |
| Supabase parcialmente configurado | importação bloqueada até completar as variáveis |

Sem Supabase, o painel funciona apenas em `npm run dev` (em produção, `/admin` exige login de administrador).

### Ativar o Supabase
1. Aplique as migrations, incluindo `supabase/migrations/20261125000005_omdb_imports.sql` (`docs/SUPABASE_SETUP.md`).
2. Preencha as três variáveis do Supabase em `.env.local` e crie o primeiro admin (`user_roles`).
3. Reinicie o servidor e importe de novo pelo painel (o arquivo local não é migrado automaticamente; os duplicados
   no banco continuam bloqueados pela chave primária).

Segurança: tabelas com RLS — anônimos leem só títulos publicados; histórico e cota só para staff; a função
`increment_api_usage` só pode ser executada pela chave secreta. Testado em `tests/integration/rls.test.ts`.

## Cota diária
| Variável | Padrão | Uso |
|---|---|---|
| `OMDB_DAILY_LIMIT` | 1000 | limite do seu plano OMDb |
| `OMDB_IMPORT_RESERVE` | 100 | margem deixada para a navegação do site |

O importador recusa novas requisições quando `usadas + 1 > limite − reserva`. A contagem cobre as requisições do
importador (sem cache, exatas); a navegação do site usa cache de 6–24 h e não é contada — por isso existe a reserva.
O horário de renovação da OMDb não é documentado; o contador usa o dia UTC. Se a OMDb recusar por limite, o lote para.

## Como os títulos aparecem no site (modo OMDb)
- **Homepage**: Importados recentemente · Filmes mais bem avaliados no IMDb · Séries mais bem avaliadas no IMDb ·
  até 8 gêneros com ≥ 5 títulos · chips de gêneros. "Mais bem avaliados" exige ≥ 1.000 votos e é rotulado
  como ordenação pela nota IMDb, não ranking de audiência.
- **Filmes / Séries / Gêneros**: listagem paginada (24 por página) com filtros de gênero, ano, nota e duração e
  ordenações recentes/avaliação/antigos/alfabética. Filtros de plataforma, modalidade, país, idioma e classificação
  exigem TMDB e mostram aviso.
- **Página do título**: usa os dados gravados (sem gastar cota).
- Seções que dependem de dados que a OMDb não tem (populares, tendências, lançamentos, Top 10, gratuitos) seguem ocultas.

## Testes
- Unitários (mocks, sem rede): `npx vitest run tests/unit/omdb-import.test.ts`
- RLS (PostgreSQL/PGlite): `npx vitest run tests/integration`
- **Ao vivo** (gasta cota real, grava em `.data/`): `npm run test:live` (5 títulos) e
  `LIVE_SEED=1 npm run test:live` (lista inicial completa). Não fazem parte do `npm test`.
