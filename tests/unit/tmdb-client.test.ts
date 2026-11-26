import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { buildTmdbUrl, tmdbFetch } from '@/services/tmdb/client';

const schema = z.object({ ok: z.boolean() });
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

describe('cliente TMDB', () => {
  it('monta URL omitindo vazios', () => {
    expect(buildTmdbUrl('/movie/1', { language: 'pt-BR', region: undefined, page: 2, q: '' })).toBe('https://api.themoviedb.org/3/movie/1?language=pt-BR&page=2');
  });

  it('sem token → not_configured, sem chamar a rede', async () => {
    const f = vi.fn();
    const r = await tmdbFetch('/x', {}, schema, { token: '', fetchImpl: f as unknown as typeof fetch });
    // token vazio cai no env (também vazio nos testes)
    expect(r).toEqual({ ok: false, error: 'not_configured' });
    expect(f).not.toHaveBeenCalled();
  });

  it('envia Bearer e valida com Zod', async () => {
    const f = vi.fn().mockResolvedValue(json(200, { ok: true }));
    const r = await tmdbFetch('/x', {}, schema, { token: 'tkn', fetchImpl: f });
    expect(r).toEqual({ ok: true, data: { ok: true } });
    expect(f.mock.calls[0]![1].headers.Authorization).toBe('Bearer tkn');
  });

  it('retry com backoff em 429/5xx e depois sucesso', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(json(429, {}, { 'retry-after': '0' }))
      .mockResolvedValueOnce(json(503, {}))
      .mockResolvedValueOnce(json(200, { ok: true }));
    const r = await tmdbFetch('/x', {}, schema, { token: 't', fetchImpl: f, retries: 2 });
    expect(r.ok).toBe(true);
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('esgota retries → rate_limited / unavailable', async () => {
    const f = vi.fn().mockResolvedValue(json(429, {}, { 'retry-after': '0' }));
    expect(await tmdbFetch('/x', {}, schema, { token: 't', fetchImpl: f, retries: 1 })).toEqual({ ok: false, error: 'rate_limited' });
    const g = vi.fn().mockRejectedValue(new Error('network'));
    expect(await tmdbFetch('/x', {}, schema, { token: 't', fetchImpl: g, retries: 1 })).toEqual({ ok: false, error: 'unavailable' });
    expect(g).toHaveBeenCalledTimes(2);
  });

  it('404 → not_found sem retry; 401 → unavailable', async () => {
    const f = vi.fn().mockResolvedValue(json(404, {}));
    expect(await tmdbFetch('/x', {}, schema, { token: 't', fetchImpl: f })).toEqual({ ok: false, error: 'not_found' });
    expect(f).toHaveBeenCalledTimes(1);
    const u = vi.fn().mockResolvedValue(json(401, {}));
    expect(await tmdbFetch('/x', {}, schema, { token: 't', fetchImpl: u })).toEqual({ ok: false, error: 'unavailable' });
  });

  it('resposta fora do schema → invalid_response', async () => {
    const f = vi.fn().mockResolvedValue(json(200, { ok: 'sim' }));
    expect(await tmdbFetch('/x', {}, schema, { token: 't', fetchImpl: f })).toEqual({ ok: false, error: 'invalid_response' });
  });

  it('timeout aborta a requisição', async () => {
    const f = vi.fn((_url: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('timeout', 'TimeoutError')))),
    );
    const r = await tmdbFetch('/x', {}, schema, { token: 't', fetchImpl: f as unknown as typeof fetch, timeoutMs: 50, retries: 0 });
    expect(r).toEqual({ ok: false, error: 'unavailable' });
  });
});
