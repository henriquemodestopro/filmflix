/**
 * Validação de URLs externas. Só aceitamos https e hosts que não sejam
 * IPs privados/localhost. Para links de ofertas, opcionalmente exige allowlist.
 */
const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1\]?|169\.254\.)/i;

export function safeExternalUrl(raw: unknown, allowedHosts?: readonly string[]): string | null {
  if (typeof raw !== 'string' || raw.length > 2048) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  if (u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (PRIVATE_HOST.test(host) || !host.includes('.')) return null;
  if (allowedHosts && allowedHosts.length > 0) {
    const ok = allowedHosts.some((h) => host === h || host.endsWith(`.${h}`));
    if (!ok) return null;
  }
  return u.toString();
}

/** Caminho interno seguro para redirecionamento pós-login (evita open redirect). */
export function safeInternalPath(raw: unknown, fallback = '/'): string {
  if (typeof raw !== 'string') return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback;
  if (/[\r\n]/.test(raw)) return fallback;
  return raw;
}
