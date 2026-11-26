import { expect, test, type Page } from '@playwright/test';

const skipConsent = async (page: Page) =>
  page.addInitScript(() => localStorage.setItem('ff_consent_v1', JSON.stringify({ analytics: false, ads: false, decidedAt: '2026-01-01' })));

test.describe('homepage e navegação', () => {
  test('home BR renderiza seções, banner demo e noindex', async ({ page }) => {
    await skipConsent(page);
    const res = await page.goto('/br');
    expect(res?.status()).toBe(200);
    await expect(page.getByText('Modo demonstração')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Qual filme ou série você quer assistir hoje?' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Filmes em alta' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Top 10 da semana' })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });

  test('/ redireciona para a região padrão; cookie de região é respeitado', async ({ page, context }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/br$/);
    await context.addCookies([{ name: 'ff_region', value: 'us', url: 'http://localhost:3200' }]);
    await page.goto('/');
    await expect(page).toHaveURL(/\/us$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
  });

  test('idioma da interface independe do país', async ({ page, context }) => {
    await context.addCookies([{ name: 'ff_locale', value: 'pt-BR', url: 'http://localhost:3200' }]);
    await page.goto('/us/movies');
    await expect(page.getByRole('heading', { level: 1, name: 'Filmes' })).toBeVisible();
  });

  test('banner de consentimento aparece e registra escolha', async ({ page }) => {
    await page.goto('/br');
    const dialog = page.getByRole('dialog', { name: 'Sua privacidade' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Recusar opcionais' }).click();
    await expect(dialog).toBeHidden();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ff_consent_v1') ?? '{}'));
    expect(stored).toMatchObject({ analytics: false, ads: false });
  });
});

test.describe('busca e filtros', () => {
  test('autocomplete sem acento e navegação por teclado', async ({ page }) => {
    await skipConsent(page);
    await page.goto('/br');
    const input = page.getByRole('combobox').first();
    await input.fill('ultimo');
    await expect(page.getByRole('option', { name: /Último Trem para Aurora/ })).toBeVisible();
    await input.press('ArrowDown');
    await input.press('Enter');
    await expect(page).toHaveURL(/\/br\/filmes\/ultimo-trem-para-aurora-900002$/);
  });

  test('página de busca agrupa e trata ausência de resultados', async ({ page }) => {
    await skipConsent(page);
    await page.goto('/br/busca?q=demo-inexistente-xyz');
    await expect(page.getByText('Nenhum resultado para “demo-inexistente-xyz”.')).toBeVisible();
    await page.goto('/br/busca?q=a');
    await expect(page.getByText('Digite ao menos 2 caracteres.')).toBeVisible();
  });

  test('filtros sincronizam com a URL e marcam noindex', async ({ page }) => {
    await skipConsent(page);
    await page.goto('/br/filmes');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/); // demo
    await page.getByRole('button', { name: 'Gratuito com anúncios' }).first().click();
    await expect(page).toHaveURL(/offer=ads/);
    await expect(page.getByRole('heading', { name: 'Os Cartógrafos' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Horizonte de Vidro' })).toHaveCount(0);
    await page.getByLabel('Ordenar por').first().selectOption('alpha');
    await expect(page).toHaveURL(/sort=alpha/);
  });
});

test.describe('páginas de título', () => {
  test('filme: dados, abas de oferta, JSON-LD e canonical', async ({ page }) => {
    await skipConsent(page);
    await page.goto('/br/filmes/horizonte-de-vidro-900001');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Horizonte de Vidro');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/br\/filmes\/horizonte-de-vidro-900001$/);
    await expect(page.locator('link[rel="alternate"][hreflang="en-US"]')).toHaveAttribute('href', /\/us\/movies\/glass-horizon-900001$/);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.some((s) => s.includes('"@type":"Movie"'))).toBe(true);
    const section = page.locator('#onde-assistir');
    await expect(section.getByText('Ofertas fictícias de demonstração.')).toBeVisible();
    await section.getByRole('tab', { name: /Aluguel/ }).click();
    await expect(section.getByText('DemoStore')).toBeVisible();
    await section.getByRole('tab', { name: /Compra/ }).click();
    await expect(section.getByText('Nenhuma oferta nesta modalidade.')).toBeVisible();
  });

  test('título sem ofertas mostra estado vazio (não erro)', async ({ page }) => {
    await skipConsent(page);
    await page.goto('/br/filmes/casamento-em-marte-900007');
    await expect(page.getByText('Não encontramos ofertas para esta região no momento.')).toBeVisible();
  });

  test('slug errado → redirecionamento permanente; ID inexistente → 404', async ({ page, request }) => {
    const r = await request.get('/br/filmes/nome-errado-900001', { maxRedirects: 0 });
    expect([301, 308]).toContain(r.status());
    expect(r.headers().location).toMatch(/\/br\/filmes\/horizonte-de-vidro-900001$/);
    const n = await request.get('/br/filmes/x-123456789');
    expect(n.status()).toBe(404);
    const resp = await page.goto('/br/naoexiste');
    expect(resp?.status()).toBe(404);
  });

  test('slug interno não canônico → 301 para o localizado', async ({ request }) => {
    const r = await request.get('/br/movies', { maxRedirects: 0 });
    expect(r.status()).toBe(301);
    expect(r.headers().location).toMatch(/\/br\/filmes$/);
  });

  test('série: temporadas, episódios e marcação de assistido', async ({ page }) => {
    await skipConsent(page);
    await page.goto('/br/series/distrito-9-luas-900101');
    await page.getByRole('link', { name: /Temporada 2/ }).first().click();
    await expect(page).toHaveURL(/temporada-2$/);
    const btn = page.getByRole('button', { name: /Marcar como assistido: T2E1/ });
    await btn.click();
    await expect(page.getByRole('button', { name: /Assistido: T2E1/ })).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('listas do usuário', () => {
  test('favoritos e minha lista persistem sem login', async ({ page }) => {
    await skipConsent(page);
    await page.goto('/br/filmes/vento-norte-900010');
    await page.getByRole('button', { name: 'Minha lista' }).first().click();
    await page.getByRole('button', { name: 'Adicionar aos favoritos: Vento Norte' }).click();
    await page.goto('/br/minha-lista');
    await expect(page.getByText('Vento Norte')).toBeVisible();
    await page.goto('/br/favoritos');
    await expect(page.getByText('Vento Norte')).toBeVisible();
    await page.getByRole('button', { name: 'Excluir: Vento Norte' }).click();
    await expect(page.getByText('Você ainda não adicionou favoritos.')).toBeVisible();
  });

  test('login sem Supabase informa indisponibilidade', async ({ page }) => {
    await skipConsent(page);
    await page.goto('/br/entrar');
    await expect(page.getByText(/Supabase não configurado/)).toBeVisible();
  });
});

test.describe('SEO técnico e segurança', () => {
  test('robots, sitemap, manifest e ads.txt', async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Sitemap:');
    const sm = await request.get('/sitemap.xml');
    expect(sm.status()).toBe(200);
    expect(await sm.text()).toContain('<sitemapindex'); // vazio no modo demo (noindex)
    expect((await request.get('/sitemaps/br/movies-1.xml')).status()).toBe(404); // demo
    expect((await request.get('/manifest.webmanifest')).status()).toBe(200);
    expect((await request.get('/ads.txt')).status()).toBe(404); // anúncios desligados
  });

  test('headers de segurança', async ({ request }) => {
    const r = await request.get('/br');
    const h = r.headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['strict-transport-security']).toContain('max-age');
    expect(h['x-powered-by']).toBeUndefined();
  });

  test('cron protegido por segredo', async ({ request }) => {
    expect((await request.get('/api/cron/sync?job=popular')).status()).toBe(401);
    expect((await request.get('/api/cron/sync?job=popular', { headers: { Authorization: 'Bearer errado' } })).status()).toBe(401);
  });

  test('APIs validam entrada', async ({ request }) => {
    expect((await request.get('/api/search?q=a&region=br')).status()).toBe(400);
    expect((await request.get('/api/search?q=horizonte&region=zz')).status()).toBe(400);
    const ok = await request.get('/api/search?q=horizonte&region=br');
    expect((await ok.json()).results[0].title).toBe('Horizonte de Vidro');
    expect((await request.post('/api/track/click', { data: { provider: 'x' } })).status()).toBe(400);
    expect((await request.post('/api/account/delete', { data: { confirm: 'EXCLUIR' } })).status()).toBe(403);
  });

  test('admin em produção sem Supabase é bloqueado e noindex', async ({ page }) => {
    const r = await page.goto('/admin');
    expect(r?.headers()['x-robots-tag']).toContain('noindex');
    await expect(page.getByRole('heading', { name: 'Acesso restrito' })).toBeVisible();
  });

  test('institucionais PT/EN e declaração de independência', async ({ page }) => {
    await skipConsent(page);
    await page.goto('/br/sobre');
    await expect(page.getByRole('heading', { level: 1, name: 'Sobre a FilmFlix' })).toBeVisible();
    await expect(page.getByText(/Não hospedamos, transmitimos, vendemos nem distribuímos/)).toBeVisible();
    await page.goto('/us/privacy');
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
  });
});

test.describe('acessibilidade básica', () => {
  test('um h1, imagens com alt, botões nomeados, skip link', async ({ page }) => {
    await skipConsent(page);
    for (const url of ['/br', '/br/filmes', '/br/filmes/horizonte-de-vidro-900001']) {
      await page.goto(url);
      expect(await page.locator('h1').count(), url).toBe(1);
      const noAlt = await page.locator('img:not([alt])').count();
      expect(noAlt, `${url} imgs sem alt`).toBe(0);
      const unnamed = await page.locator('button').evaluateAll((bs) => bs.filter((b) => !(b.textContent?.trim() || b.getAttribute('aria-label'))).length);
      expect(unnamed, `${url} botões sem nome`).toBe(0);
    }
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused();
  });
});
