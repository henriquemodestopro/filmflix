import { describe, expect, it } from 'vitest';
import { normalizeText, parseSlugId, slugify, titleSlug, truncate, escapeXml } from '@/utils/text';
import { safeExternalUrl, safeInternalPath } from '@/utils/url';
import { formatPrice, formatRuntime, yearOf } from '@/utils/format';
import { rateLimit } from '@/lib/rate-limit';
import { redact } from '@/lib/logger';
import { sanitizeParams } from '@/lib/analytics';
import { serializeJsonLd } from '@/components/JsonLd';
import { renderMarkdown } from '@/lib/markdown';

describe('texto e slugs', () => {
  it('normaliza acentos para busca', () => {
    expect(normalizeText('  Ação  e   Aventura ')).toBe('acao e aventura');
    expect(normalizeText('Pokémon')).toBe(normalizeText('pokemon'));
  });
  it('gera slugs ASCII com ID real', () => {
    expect(slugify('O Poderoso Chefão: Parte II')).toBe('o-poderoso-chefao-parte-ii');
    expect(titleSlug('Interestelar', 157336)).toBe('interestelar-157336');
    expect(slugify('!!!')).toBe('titulo');
  });
  it('extrai ID do slug e rejeita inválidos', () => {
    expect(parseSlugId('interestelar-157336')).toEqual({ id: 157336, base: 'interestelar' });
    expect(parseSlugId('157336')).toEqual({ id: 157336, base: '' });
    expect(parseSlugId('sem-id')).toBeNull();
    expect(parseSlugId('x-0')).toBeNull();
    expect(parseSlugId('x-12345678901')).toBeNull();
  });
  it('trunca em limite de palavra', () => {
    expect(truncate('um texto bem longo para cortar', 16)).toBe('um texto bem…');
    expect(truncate('curto', 10)).toBe('curto');
  });
  it('escapa XML', () => {
    expect(escapeXml(`a&b<"'>`)).toBe('a&amp;b&lt;&quot;&apos;&gt;');
  });
});

describe('URLs seguras', () => {
  it('aceita apenas https público', () => {
    expect(safeExternalUrl('https://www.netflix.com/title/1')).toBe('https://www.netflix.com/title/1');
    expect(safeExternalUrl('http://www.netflix.com')).toBeNull();
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(safeExternalUrl('https://localhost/x')).toBeNull();
    expect(safeExternalUrl('https://192.168.0.1/x')).toBeNull();
    expect(safeExternalUrl('https://user:pass@evil.com')).toBeNull();
    expect(safeExternalUrl(42)).toBeNull();
  });
  it('aplica allowlist de hosts', () => {
    expect(safeExternalUrl('https://www.themoviedb.org/movie/1/watch', ['themoviedb.org'])).not.toBeNull();
    expect(safeExternalUrl('https://themoviedb.org.evil.com/', ['themoviedb.org'])).toBeNull();
  });
  it('impede open redirect interno', () => {
    expect(safeInternalPath('/br/conta')).toBe('/br/conta');
    expect(safeInternalPath('//evil.com')).toBe('/');
    expect(safeInternalPath('/\\evil.com')).toBe('/');
    expect(safeInternalPath('https://evil.com')).toBe('/');
  });
});

describe('formatação', () => {
  it('duração', () => {
    expect(formatRuntime(169, 'pt-BR')).toBe('2h 49min');
    expect(formatRuntime(45, 'en-US')).toBe('45m');
    expect(formatRuntime(null, 'pt-BR')).toBeNull();
  });
  it('preço exige moeda (não inventa)', () => {
    expect(formatPrice(9.9, null, 'pt-BR')).toBeNull();
    expect(formatPrice(9.9, 'BRL', 'pt-BR')).toMatch(/R\$\s?9,90/);
  });
  it('ano', () => {
    expect(yearOf('2014-11-06')).toBe(2014);
    expect(yearOf('')).toBeNull();
  });
});

describe('segurança diversa', () => {
  it('rate limit por janela', () => {
    const now = 1_000;
    for (let i = 0; i < 3; i++) expect(rateLimit('k-test', 3, 1000, now).ok).toBe(true);
    expect(rateLimit('k-test', 3, 1000, now).ok).toBe(false);
    expect(rateLimit('k-test', 3, 1000, now + 1001).ok).toBe(true);
  });
  it('logger remove segredos', () => {
    expect(redact({ token: 'abc', path: '/x', authorization: 'Bearer x', v: 'eyJhbGci' })).toEqual({
      token: '[redacted]', path: '/x', authorization: '[redacted]', v: '[redacted]',
    });
  });
  it('analytics descarta PII', () => {
    expect(sanitizeParams({ search_term: 'joao@mail.com', item_id: 'movie:1', n: 2 })).toEqual({ item_id: 'movie:1', n: 2 });
  });
  it('JSON-LD não permite fechar a tag script', () => {
    const s = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(s).not.toContain('</script>');
    expect(JSON.parse(s).name).toContain('</script>');
  });
  it('markdown é sanitizado', () => {
    const html = renderMarkdown('# T\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1)) [ok](https://example.com) <img src=x onerror=alert(1)>\n\n<iframe src="https://evil.com"></iframe>');
    expect(html).not.toMatch(/<script|onerror|javascript:|evil\.com/);
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
