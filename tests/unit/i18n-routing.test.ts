import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';
import { createTranslator, getMessages, resolveUiLocale } from '@/lib/i18n';
import { enabledRegions, getRegion, hreflangFor, REGIONS } from '@/config/regions';
import { sectionFromSlug, sectionSlug, SECTIONS } from '@/config/routes';
import { titlePath, seasonPath } from '@/lib/paths';
import { pathForRegion } from '@/components/LocaleSwitcher';
import ptBR from '@/messages/pt-BR.json';
import enUS from '@/messages/en-US.json';

function keys(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object') return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe('mensagens', () => {
  it('pt-BR e en-US têm as mesmas chaves', () => {
    expect(keys(enUS).sort()).toEqual(keys(ptBR).sort());
  });
  it('locales incompletos caem no fallback sem perder chaves', () => {
    const es = createTranslator(getMessages('es'));
    expect(es('nav.movies')).toBe('Películas');
    expect(es('offers.watchOn')).toBe('Watch on service');
    const ptPT = createTranslator(getMessages('pt-PT'));
    expect(ptPT('nav.movies')).toBe('Filmes');
  });
  it('interpolação e chave ausente', () => {
    const t = createTranslator(getMessages('pt-BR'));
    expect(t('offers.title', { title: 'Duna' })).toBe('Onde assistir Duna');
    expect(t('nao.existe')).toBe('nao.existe');
  });
});

describe('regiões e rotas', () => {
  it('apenas BR e US publicados; UK mapeia para GB', () => {
    expect(enabledRegions().map((r) => r.key)).toEqual(['br', 'us']);
    expect(getRegion('uk')).toBeNull();
    expect(REGIONS.uk.apiRegion).toBe('GB');
    expect(hreflangFor(REGIONS.br)).toBe('pt-BR');
  });
  it('idioma da UI independe do país', () => {
    expect(resolveUiLocale('us', 'pt-BR')).toBe('pt-BR');
    expect(resolveUiLocale('us', null)).toBe('en-US');
    expect(resolveUiLocale('br', 'xx')).toBe('pt-BR');
    expect(resolveUiLocale('pt', null)).toBe('pt-BR');
  });
  it('slugs localizados são bijetivos por região', () => {
    for (const r of ['br', 'us'] as const) {
      const pubs = SECTIONS.map((s) => sectionSlug(r, s));
      expect(new Set(pubs).size).toBe(pubs.length);
      for (const s of SECTIONS) expect(sectionFromSlug(r, sectionSlug(r, s))).toBe(s);
    }
  });
  it('caminhos públicos de títulos', () => {
    expect(titlePath('br', 'movie', 'Interestelar', 157336)).toBe('/br/filmes/interestelar-157336');
    expect(titlePath('br', 'tv', 'Breaking Bad', 1396)).toBe('/br/series/breaking-bad-1396');
    expect(titlePath('us', 'movie', 'Interstellar', 157336)).toBe('/us/movies/interstellar-157336');
    expect(seasonPath('us', 'Breaking Bad', 1396, 2)).toBe('/us/tv-shows/breaking-bad-1396/season-2');
  });
  it('troca de país traduz a seção', () => {
    expect(pathForRegion('/br/filmes/interestelar-157336', 'us')).toBe('/us/movies/interestelar-157336');
    expect(pathForRegion('/br', 'us')).toBe('/us');
    expect(pathForRegion('/br/desconhecido', 'us')).toBe('/us');
  });
});

describe('proxy', () => {
  const req = (path: string, cookies: Record<string, string> = {}) => {
    const r = new NextRequest(new URL(`http://localhost${path}`));
    for (const [k, v] of Object.entries(cookies)) r.cookies.set(k, v);
    return r;
  };
  it('"/" → região preferida sem redirecionamento por IP', async () => {
    expect((await proxy(req('/'))).headers.get('location')).toBe('http://localhost/br');
    expect((await proxy(req('/', { ff_region: 'us' }))).headers.get('location')).toBe('http://localhost/us');
    expect((await proxy(req('/', { ff_region: 'uk' }))).headers.get('location')).toBe('http://localhost/br');
  });
  it('reescreve slug localizado para rota interna com idioma', async () => {
    const r = await proxy(req('/br/filmes/interestelar-157336?page=2'));
    expect(r.headers.get('x-middleware-rewrite')).toBe('http://localhost/br/pt-BR/movies/interestelar-157336?page=2');
    const u = await proxy(req('/us/movies/x-1', { ff_locale: 'pt-BR' }));
    expect(u.headers.get('x-middleware-rewrite')).toBe('http://localhost/us/pt-BR/movies/x-1');
  });
  it('301 do slug interno para o público e do segmento de idioma exposto', async () => {
    const a = await proxy(req('/br/movies/x-1'));
    expect(a.status).toBe(301);
    expect(a.headers.get('location')).toBe('http://localhost/br/filmes/x-1');
    const b = await proxy(req('/br/pt-BR/movies/x-1'));
    expect(b.status).toBe(301);
    expect(b.headers.get('location')).toBe('http://localhost/br/filmes/x-1');
  });
  it('região desabilitada não é reescrita (404)', async () => {
    expect((await proxy(req('/uk/movies'))).headers.get('x-middleware-rewrite')).toBeNull();
  });
});
