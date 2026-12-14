import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { isSameSiteOrigin, publicOrigin } from '@/lib/request-origin';

const req = (url: string, headers: Record<string, string> = {}) => new NextRequest(url, { headers });

describe('origem pública atrás de proxy', () => {
  it('usa X-Forwarded-Host quando o servidor se vê como 0.0.0.0', () => {
    const r = req('http://0.0.0.0:3000/auth/callback', { 'x-forwarded-host': 'filmflix.sbs', 'x-forwarded-proto': 'https' });
    expect(publicOrigin(r)).toBe('https://filmflix.sbs');
  });

  it('usa o Host público quando não há X-Forwarded-*', () => {
    expect(publicOrigin(req('http://0.0.0.0:3000/x', { host: 'filmflix.sbs' }))).toBe('https://filmflix.sbs');
  });

  it('cai no NEXT_PUBLIC_SITE_URL quando tudo é interno', () => {
    const o = publicOrigin(req('http://0.0.0.0:3000/x', { host: '0.0.0.0:3000' }));
    expect(o).not.toContain('0.0.0.0');
  });

  it('aceita o Origin do próprio site e recusa outros (CSRF)', () => {
    const r = req('http://0.0.0.0:3000/api/account/delete', { 'x-forwarded-host': 'filmflix.sbs', 'x-forwarded-proto': 'https' });
    expect(isSameSiteOrigin(r, 'https://filmflix.sbs')).toBe(true);
    expect(isSameSiteOrigin(r, 'https://evil.example')).toBe(false);
    expect(isSameSiteOrigin(r, null)).toBe(false);
  });
});
