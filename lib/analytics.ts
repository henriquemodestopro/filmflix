'use client';
/**
 * Eventos GA4 da FilmFlix. Nunca enviar dados pessoais (e-mail, nome, IDs de usuário).
 * Só dispara se o gtag tiver sido carregado (ID configurado + consentimento de análise).
 */
export type AnalyticsEvent =
  | 'search'
  | 'view_item'
  | 'select_streaming_provider'
  | 'outbound_streaming_click'
  | 'add_to_watchlist'
  | 'add_to_favorites'
  | 'sign_up'
  | 'share';

type Params = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    /** true quando o Google Tag Manager foi carregado (após consentimento). */
    __ffGtm?: boolean;
  }
}

const PII = /@|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/; // e-mails / CPF

export function sanitizeParams(params: Params): Params {
  const out: Params = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    if (typeof v === 'string') {
      if (PII.test(v)) continue;
      out[k] = v.slice(0, 100);
    } else out[k] = v;
  }
  return out;
}

export function track(event: AnalyticsEvent, params: Params = {}): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  const clean = sanitizeParams(params);
  window.gtag('event', event, clean);
  // Para gatilhos "Evento personalizado" no GTM (nomes com prefixo ff_ para não duplicar o evento GA4).
  if (window.__ffGtm) window.dataLayer?.push({ event: `ff_${event}`, ...clean });
}

/** Registro agregado de clique externo no servidor (sem PII), além do GA. */
export function reportOutboundClick(payload: { provider: string; titleId: number; titleType: string; region: string; kind: string; sponsored?: boolean }) {
  track('outbound_streaming_click', { provider: payload.provider, item_id: `${payload.titleType}:${payload.titleId}`, region: payload.region, offer_type: payload.kind });
  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) navigator.sendBeacon('/api/track/click', new Blob([body], { type: 'application/json' }));
    else void fetch('/api/track/click', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true });
  } catch {
    /* ignore */
  }
}
