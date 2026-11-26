# Publicidade (AdSense e alternativas)

Status: ⛔ **desligado** (padrão). Requer: domínio publicado, conteúdo original suficiente, licença comercial TMDB e aprovação da rede.

## Ativar AdSense
1. https://adsense.google.com/ → cadastre o site → aguarde aprovação.
2. Copie o ID `ca-pub-XXXXXXXXXXXXXXXX` → `NEXT_PUBLIC_ADSENSE_CLIENT_ID`.
3. Crie blocos de anúncio responsivos no painel; registre cada `data-ad-slot` em `/admin/ads` (posição, dispositivo, regiões, páginas, status `active`).
4. Somente então `NEXT_PUBLIC_ADS_ENABLED=true` e novo deploy.
5. `/ads.txt` passa a servir `google.com, pub-…, DIRECT, f08c47fec0942fa0` (derivado do seu ID). Outras redes: adicione as linhas **exatas** fornecidas por elas em `ADS_TXT_EXTRA`.

## Componente `AdSlot`
- Posições: abaixo do hero, entre seções, sidebar desktop, detalhes, artigos.
- Renderiza **nada** se desligado (sem espaço vazio); quando ativo, reserva altura mínima (evita CLS), rotula "Publicidade", carrega o script com `lazyOnload`, respeita dispositivo/região/página e **exige consentimento de publicidade**.
- Sem botões falsos, pop-ups, interstitials agressivos ou redirecionamentos.

## Consentimento
- Banner próprio opt-in (essenciais / análise / publicidade) com revogação no rodapé, adequado a LGPD.
- **EEE, Reino Unido e Suíça**: o Google exige **CMP certificada pelo Google (IAB TCF v2.2)** para anúncios. Antes de habilitar regiões europeias, integre uma CMP certificada (ex.: a CMP do próprio Google em "Privacidade e mensagens") e mantenha Consent Mode v2.

## Redes alternativas
Ezoic, Mediavine, Raptive e Adsterra estão previstas no modelo (`advertisements.network`) mas **não integradas**: cada uma exige aprovação, requisitos de tráfego e scripts próprios. Implemente o carregamento específico apenas após aprovação.

## Patrocínios e afiliados
Ver `/admin/affiliates` e `docs/STREAMING_API_SETUP.md`. Exige referência de contrato; links marcados como patrocinados.
