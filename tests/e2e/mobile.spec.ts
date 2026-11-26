import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('ff_consent_v1', JSON.stringify({ analytics: false, ads: false, decidedAt: '2026-01-01' })));
});

test('mobile: navegação inferior, menu e busca expansível', async ({ page }) => {
  await page.goto('/br');
  const bottom = page.locator('nav.fixed.bottom-0');
  await expect(bottom).toBeVisible();
  await bottom.getByRole('link', { name: 'Explorar' }).click();
  await expect(page).toHaveURL(/\/br\/filmes$/);
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await page.locator('#mobile-menu').getByRole('link', { name: 'Séries' }).click();
  await expect(page).toHaveURL(/\/br\/series$/);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.locator('#header-search input')).toBeFocused();
});

test('mobile: sem rolagem horizontal na home e no detalhe', async ({ page }) => {
  for (const url of ['/br', '/br/filmes/horizonte-de-vidro-900001']) {
    await page.goto(url);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, url).toBeLessThanOrEqual(1);
  }
});

test('mobile: filtros abrem em painel', async ({ page }) => {
  await page.goto('/br/filmes');
  await page.getByRole('button', { name: 'Abrir filtros' }).click();
  await expect(page.getByRole('dialog', { name: 'Filtros' })).toBeVisible();
});
