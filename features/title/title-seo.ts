/**
 * Conteúdo próprio das páginas de filme/série, montado só com dados reais
 * (detalhes do catálogo + ofertas da região): meta description e perguntas frequentes.
 * Funções puras — fáceis de testar e sem texto inventado.
 */
import type { Monetization, TitleDetails } from '@/types/catalog';
import type { OffersResult } from '@/types/streaming';
import { formatDate, formatRuntime } from '@/utils/format';

type Loc = 'pt-BR' | 'en-US';
const L = (locale: string): Loc => (locale === 'pt-BR' ? 'pt-BR' : 'en-US');

const STREAM: Monetization[] = ['subscription', 'free', 'ads'];

/**
 * Nome base do serviço, juntando planos do mesmo provedor:
 * "Netflix Standard with Ads" → "Netflix", "Max Amazon Channel" continua separado (é outro canal).
 */
export function baseProviderName(name: string): string {
  return name
    .replace(/\s+(standard|basic|premium)?\s*with ads$/i, '')
    .replace(/\s+(com anúncios|ads)$/i, '')
    .trim();
}

/** Plataformas únicas por grupo (streaming x aluguel/compra), na ordem da fonte. */
export function groupProviders(offers: OffersResult | null) {
  const ok = offers && offers.status === 'ok' ? offers.offers : [];
  const uniq = (xs: string[]) => [...new Set(xs.map(baseProviderName))];
  return {
    known: Boolean(offers && (offers.status === 'ok' || offers.status === 'empty')),
    stream: uniq(ok.filter((o) => STREAM.includes(o.monetization)).map((o) => o.providerName)),
    free: uniq(ok.filter((o) => o.monetization === 'free' || o.monetization === 'ads').map((o) => o.providerName)),
    rentBuy: uniq(ok.filter((o) => o.monetization === 'rent' || o.monetization === 'buy').map((o) => o.providerName)),
    checkedAt: offers?.fetchedAt ?? null,
  };
}

function list(xs: string[], locale: Loc, max = 4): string {
  const items = xs.slice(0, max);
  const more = xs.length > max;
  const and = locale === 'pt-BR' ? ' e ' : ' and ';
  if (items.length <= 1) return items.join('');
  return more ? `${items.join(', ')}${locale === 'pt-BR' ? ' e outras' : ' and more'}` : `${items.slice(0, -1).join(', ')}${and}${items.at(-1)}`;
}

/** Monta o texto com o maior complemento que couber em `max` (sem cortar com "…"). */
function fitParts(head: string, tails: string[], max: number): string {
  for (const tail of tails) if ((head + tail).length <= max) return head + tail;
  return head.length <= max ? head : head.slice(0, max - 1).replace(/[\s,;:]+\S*$/, '') + '.';
}

/** Meta description própria (em vez da sinopse cortada com "…"), com plataformas reais e até 160 caracteres. */
export function titleMetaDescription(d: TitleDetails, offers: OffersResult | null, locale: string, regionIn: string, max = 160): string {
  const loc = L(locale);
  const p = groupProviders(offers);
  const y = d.year ? ` (${d.year})` : '';
  const kind = d.mediaType === 'movie' ? (loc === 'pt-BR' ? 'o filme' : 'the movie') : loc === 'pt-BR' ? 'a série' : 'the show';
  const pt = loc === 'pt-BR';
  // Tenta com 3 plataformas; se não couber, com menos.
  for (const n of [3, 2, 1]) {
    const head = pt
      ? p.stream.length
        ? `Onde assistir ${d.title}${y} ${regionIn}: ${kind} está em ${list(p.stream, loc, n)}.`
        : p.rentBuy.length
          ? `Onde assistir ${d.title}${y} ${regionIn}: ${kind} está para alugar ou comprar em ${list(p.rentBuy, loc, n)}.`
          : `Onde assistir ${d.title}${y} ${regionIn}: veja as opções de streaming, aluguel e compra.`
      : p.stream.length
        ? `Where to watch ${d.title}${y} ${regionIn}: ${kind} is on ${list(p.stream, loc, n)}.`
        : p.rentBuy.length
          ? `Where to watch ${d.title}${y} ${regionIn}: ${kind} is available to rent or buy on ${list(p.rentBuy, loc, n)}.`
          : `Where to watch ${d.title}${y} ${regionIn}: see streaming, rental and purchase options.`;
    const tails = pt
      ? [' Sinopse, elenco, duração, classificação e onde ver online.', ' Sinopse, elenco e onde ver online.', ' Sinopse e elenco.']
      : [' Plot, cast, runtime, rating and where to stream it online.', ' Plot, cast and where to stream it.', ' Plot and cast.'];
    if (head.length <= max || n === 1) return fitParts(head, tails, max);
  }
  return '';
}

export interface FaqItem {
  q: string;
  a: string;
}

/** Perguntas frequentes reais, respondidas só com o que a fonte informa. */
export function titleFaq(d: TitleDetails, offers: OffersResult | null, locale: string, regionIn: string): FaqItem[] {
  const loc = L(locale);
  const pt = loc === 'pt-BR';
  const p = groupProviders(offers);
  const date = p.checkedAt ? formatDate(p.checkedAt.slice(0, 10), locale) : null;
  const when = date ? (pt ? ` (consulta de ${date})` : ` (checked ${date})`) : '';
  const out: FaqItem[] = [];

  if (p.known) {
    let a: string;
    if (pt) {
      a = p.stream.length
        ? `${regionIn.charAt(0).toUpperCase()}${regionIn.slice(1)}, ${d.title} está disponível em ${list(p.stream, loc, 6)}${p.rentBuy.length ? `, e para alugar ou comprar em ${list(p.rentBuy, loc, 4)}` : ''}${when}.`
        : p.rentBuy.length
          ? `${d.title} não está em serviços de assinatura ${regionIn}, mas pode ser alugado ou comprado em ${list(p.rentBuy, loc, 6)}${when}.`
          : `No momento, ${d.title} não aparece em nenhum serviço de streaming, aluguel ou compra ${regionIn}${when}.`;
    } else {
      a = p.stream.length
        ? `${d.title} is available ${regionIn} on ${list(p.stream, loc, 6)}${p.rentBuy.length ? `, and to rent or buy on ${list(p.rentBuy, loc, 4)}` : ''}${when}.`
        : p.rentBuy.length
          ? `${d.title} is not on any subscription service ${regionIn}, but you can rent or buy it on ${list(p.rentBuy, loc, 6)}${when}.`
          : `${d.title} is not currently available on any streaming, rental or purchase service ${regionIn}${when}.`;
    }
    out.push({ q: pt ? `Onde assistir ${d.title}?` : `Where can I watch ${d.title}?`, a });

    const onNetflix = p.stream.some((n) => /netflix/i.test(n));
    out.push({
      q: pt ? `${d.title} está na Netflix?` : `Is ${d.title} on Netflix?`,
      a: pt
        ? onNetflix ? `Sim. ${d.title} está no catálogo da Netflix ${regionIn}${when}.` : `Não. ${d.title} não aparece no catálogo da Netflix ${regionIn}${when}.`
        : onNetflix ? `Yes. ${d.title} is on Netflix ${regionIn}${when}.` : `No. ${d.title} is not on Netflix ${regionIn}${when}.`,
    });
    if (p.free.length) {
      out.push({
        q: pt ? `Dá para assistir ${d.title} de graça?` : `Can I watch ${d.title} for free?`,
        a: pt ? `Sim, legalmente, em ${list(p.free, loc, 4)}${when}.` : `Yes, legally, on ${list(p.free, loc, 4)}${when}.`,
      });
    }
  }

  if (d.mediaType === 'movie' && d.runtime) {
    const rt = formatRuntime(d.runtime, locale);
    out.push({ q: pt ? `Quanto tempo dura ${d.title}?` : `How long is ${d.title}?`, a: pt ? `${d.title} tem ${rt} (${d.runtime} minutos).` : `${d.title} runs ${rt} (${d.runtime} minutes).` });
  }
  if (d.mediaType === 'tv' && d.numberOfSeasons) {
    out.push({
      q: pt ? `Quantas temporadas tem ${d.title}?` : `How many seasons does ${d.title} have?`,
      a: pt
        ? `${d.title} tem ${d.numberOfSeasons} ${d.numberOfSeasons === 1 ? 'temporada' : 'temporadas'}${d.numberOfEpisodes ? ` e ${d.numberOfEpisodes} episódios` : ''}.`
        : `${d.title} has ${d.numberOfSeasons} ${d.numberOfSeasons === 1 ? 'season' : 'seasons'}${d.numberOfEpisodes ? ` and ${d.numberOfEpisodes} episodes` : ''}.`,
    });
  }
  if (d.certification) {
    out.push({
      q: pt ? `Qual é a classificação indicativa de ${d.title}?` : `What is ${d.title} rated?`,
      a: pt
        ? /^\d+$/.test(d.certification) ? `A classificação indicativa ${regionIn} é ${d.certification} anos.` : `A classificação indicativa ${regionIn} é ${d.certification}.`
        : `${d.title} is rated ${d.certification} ${regionIn}.`,
    });
  }
  const makers = d.mediaType === 'movie' ? d.directors : d.creators;
  if (makers.length) {
    out.push({
      q: pt ? (d.mediaType === 'movie' ? `Quem dirigiu ${d.title}?` : `Quem criou ${d.title}?`) : d.mediaType === 'movie' ? `Who directed ${d.title}?` : `Who created ${d.title}?`,
      a: pt
        ? `${d.mediaType === 'movie' ? 'A direção é de' : 'A série foi criada por'} ${list(makers, loc, 3)}.`
        : `${d.mediaType === 'movie' ? 'It was directed by' : 'It was created by'} ${list(makers, loc, 3)}.`,
    });
  }
  if (d.cast.length >= 2) {
    const names = d.cast.slice(0, 4).map((c) => (c.character ? `${c.name} (${c.character})` : c.name));
    out.push({ q: pt ? `Quem está no elenco de ${d.title}?` : `Who is in the cast of ${d.title}?`, a: pt ? `O elenco principal inclui ${list(names, loc, 4)}.` : `The main cast includes ${list(names, loc, 4)}.` });
  }
  return out;
}
