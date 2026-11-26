# Rascunhos de artigos com IA

**Admin → Artigos → Gerar rascunho com IA.** Busque um filme ou série, escolha o tipo de artigo e a palavra-chave principal.
A IA escreve o texto e ele é salvo como **rascunho**, aberto no editor para revisão. Nada é publicado automaticamente:
publicar continua exigindo a confirmação de revisão editorial (regra do editor e do banco).

## Como funciona
1. O servidor busca dados **reais** do TMDB: sinopse, elenco, direção, gêneros, duração, classificação, nota, títulos parecidos e onde assistir na região (BR ou US).
2. A IA recebe somente esses fatos e as regras do checklist de SEO (`lib/seo/score.ts`): palavra-chave no meta title, na meta description, no slug e no primeiro parágrafo, densidade de 0,3% a 3%, title de 30 a 60 caracteres, description de 120 a 160, pelo menos 300 palavras, imagem com texto alternativo, link interno e link externo.
3. O servidor corrige o que dá para corrigir sem IA: slug a partir da palavra-chave, link para a página do título, link de fonte TMDB com atribuição, capa (backdrop do TMDB) com texto alternativo, H1 duplicado e description longa.
4. Se algum item do checklist ainda falhar e houver tempo, a IA recebe a lista de pendências e corrige uma vez.

Tipos de artigo: **Resenha + onde assistir** (resenha sem spoilers, baseada só nos dados, sem fingir que a IA assistiu), **Onde assistir**, **Vale a pena assistir? (sem spoilers)** e **Títulos parecidos**.

## Lote por gênero
Quadro **"Gerar vários rascunhos por gênero"**. Exemplo: 5 gêneros × 10 artigos, filmes lançados nos últimos 3 anos, tipo "Resenha + onde assistir".
1. **Escolher títulos**: para cada gênero, pega os mais populares do período no TMDB, já lançados, com sinopse e pelo menos 20 votos. Não repete títulos entre gêneros e pula os que já têm artigo com a mesma palavra-chave. Por isso, rodar de novo continua de onde parou.
2. **Gerar**: o navegador pede um rascunho por vez (cada um leva de 5 a 30 s), com uma pausa entre eles. Se as IAs gratuitas pedirem pausa por limite de uso, espera 1 minuto e tenta de novo. Dá para **pausar** e **continuar**.
3. **Mantenha a aba aberta** até terminar. Para 50 artigos, conte de 15 a 30 minutos.

Limites: até 10 gêneros, 20 por gênero e 100 por lote, além de 60 rascunhos por hora. Os planos gratuitos da Groq e do Gemini também têm cota diária. Se ela acabar, os itens ficam com erro e você continua no dia seguinte.

## Configuração (planos gratuitos)
| Variável | Onde obter | Observação |
|---|---|---|
| `GROQ_API_KEY` | https://console.groq.com/keys | **Recomendada.** Rápida (cerca de 5 a 12 s), cabe no limite de tempo das funções da Netlify |
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey | Reserva automática se a Groq falhar (mais lenta) |
| `GROQ_MODEL` / `GEMINI_MODEL` | — | Opcionais. Padrões: `openai/gpt-oss-120b` e `gemini-3.8-flash,gemini-3.5-flash` |

Na Netlify, cadastre as chaves em *Project configuration → Environment variables*, marcando **Contains secret values**, e faça um novo deploy.
Também é preciso `TMDB_API_TOKEN`: sem TMDB a função fica desativada, porque artigos só usam dados reais.

Limite: 60 rascunhos por hora por administrador.

## Revisão obrigatória antes de publicar
A IA pode errar, por exemplo atribuindo a um personagem um detalhe que não está na sinopse. Antes de publicar:
- leia o texto inteiro e confira os fatos com a página do título;
- confirme a disponibilidade (ela muda com frequência) e a data citada;
- ajuste o tom, acrescente sua opinião e experiência, que é o que diferencia o artigo;
- marque "Confirmo a revisão editorial" e publique.

O Google não pune texto feito com ajuda de IA, mas pune conteúdo em massa, sem valor e feito para manipular o ranking.
Publique poucos artigos revisados e úteis, nunca centenas de rascunhos sem revisão.

## Código
- `services/ai/llm.ts`: cliente Groq → Gemini (fetch, só no servidor).
- `services/ai/article-writer.ts`: fatos, prompt, finalização, avaliação de SEO e correção.
- `services/ai/batch-plan.ts`: seleção dos títulos do lote.
- `features/admin/actions.ts` → `generateAiArticleAction`, `planAiBatchAction`, `generateAiBatchItemAction`.
- `components/admin/AiArticleGenerator.tsx` e `AiBatchGenerator.tsx`: interface no admin.
- Testes: `tests/unit/article-writer.test.ts`, `tests/unit/ai-batch-plan.test.ts`.
