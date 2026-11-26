/**
 * Logger estruturado mínimo. Remove chaves sensíveis e valores que pareçam tokens.
 */
type Level = 'info' | 'warn' | 'error';
const SENSITIVE = /token|secret|password|authorization|cookie|key|email/i;

export function redact(meta: Record<string, unknown> = {}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SENSITIVE.test(k)) out[k] = '[redacted]';
    else if (typeof v === 'string' && /^(eyJ|sb_secret_|Bearer )/.test(v)) out[k] = '[redacted]';
    else out[k] = v;
  }
  return out;
}

function log(level: Level, event: string, meta?: Record<string, unknown>) {
  if (process.env.NODE_ENV === 'test') return;
  const line = JSON.stringify({ level, event, ts: new Date().toISOString(), ...redact(meta) });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.info(line);
}

export const logger = {
  info: (e: string, m?: Record<string, unknown>) => log('info', e, m),
  warn: (e: string, m?: Record<string, unknown>) => log('warn', e, m),
  error: (e: string, m?: Record<string, unknown>) => log('error', e, m),
};
