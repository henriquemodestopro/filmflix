import { COMPLETE_LOCALES, REGIONS, isLocale, type Locale, type RegionKey } from '@/config/regions';
import ptBR from '@/messages/pt-BR.json';
import enUS from '@/messages/en-US.json';
import ptPT from '@/messages/pt-PT.json';
import es from '@/messages/es.json';
import fr from '@/messages/fr.json';
import de from '@/messages/de.json';
import it from '@/messages/it.json';

export type Messages = typeof ptBR;
type Json = { [k: string]: unknown };

const RAW: Record<Locale, Json> = { 'pt-BR': ptBR, 'en-US': enUS, 'pt-PT': ptPT, es, fr, de, it };

function deepMerge(base: Json, over: Json): Json {
  const out: Json = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (k === '_meta') continue;
    const b = out[k];
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && b && typeof b === 'object' ? deepMerge(b as Json, v as Json) : v;
  }
  return out;
}

const cache = new Map<Locale, Messages>();

/** Mensagens do locale, com fallback declarado em _meta.fallback (arquivos incompletos). */
export function getMessages(locale: Locale): Messages {
  const hit = cache.get(locale);
  if (hit) return hit;
  const raw = RAW[locale];
  const meta = raw._meta as { fallback?: string } | undefined;
  const fallback = meta?.fallback && isLocale(meta.fallback) ? meta.fallback : null;
  const merged = (fallback ? deepMerge(getMessages(fallback) as unknown as Json, raw) : deepMerge({}, raw)) as unknown as Messages;
  cache.set(locale, merged);
  return merged;
}

export type TranslateFn = (key: string, vars?: Record<string, string | number>) => string;

export function createTranslator(messages: Messages): TranslateFn {
  return (key, vars) => {
    let cur: unknown = messages;
    for (const part of key.split('.')) {
      if (cur && typeof cur === 'object' && part in (cur as Json)) cur = (cur as Json)[part];
      else return key;
    }
    if (typeof cur !== 'string') return key;
    return vars ? cur.replace(/\{(\w+)\}/g, (_, n: string) => (n in vars ? String(vars[n]) : `{${n}}`)) : cur;
  };
}

export function getTranslator(locale: Locale): TranslateFn {
  return createTranslator(getMessages(locale));
}

/** Locales de interface disponíveis como segmento interno [lang]. */
export const UI_LOCALES = COMPLETE_LOCALES;

export function isUiLocale(v: string): v is Locale {
  return (UI_LOCALES as readonly string[]).includes(v);
}

/**
 * Idioma da interface: preferência explícita do usuário (cookie) quando completa;
 * senão o idioma padrão da região; senão inglês.
 */
export function resolveUiLocale(region: RegionKey, preferred?: string | null): Locale {
  if (preferred && isUiLocale(preferred)) return preferred;
  const def: string = REGIONS[region].defaultLocale;
  if (isUiLocale(def)) return def;
  return def.startsWith('pt') ? 'pt-BR' : 'en-US';
}

export const LOCALE_COOKIE = 'ff_locale';
export const REGION_COOKIE = 'ff_region';
