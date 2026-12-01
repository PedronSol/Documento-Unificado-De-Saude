import { expect, test } from '@playwright/test';

test.describe('Landing pública', () => {
  for (const width of [320, 1366]) {
    test(`mantém navegação e conteúdo utilizáveis em ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await expect(page.getByRole('heading', { name: /sua saúde completa/i })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Criar meu DUS agora' })).toHaveAttribute('href', '/register');
      await expect(page.getByRole('link', { name: 'Já tenho conta' })).toHaveAttribute('href', '/login');
      await expect(page.locator('.hero-card')).toBeVisible();
      await expect(page.locator('.app-screenshot-real')).toHaveCount(3);
      expect(await page.locator('.app-screenshot-real').evaluateAll((images) => images.every((image) => image.complete && image.naturalWidth > 0))).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

      if (width === 320) {
        const menu = page.getByRole('button', { name: 'Abrir Menu' });
        await expect(menu).toBeVisible();
        await menu.focus();
        await page.keyboard.press('Enter');
        const mobileNavigation = page.locator('#mobileNav');
        await expect(mobileNavigation).toBeVisible();
        await expect(menu).toHaveAttribute('aria-expanded', 'true');
        await mobileNavigation.getByRole('link', { name: 'Recursos' }).click();
        await expect(page).toHaveURL('/#recursos');
        await expect(menu).toHaveAttribute('aria-expanded', 'false');
      } else {
        await expect(page.getByRole('link', { name: 'Criar meu DUS', exact: true })).toHaveAttribute('href', '/register');
        const loginLink = page.getByRole('link', { name: 'Entrar', exact: true });
        const createLink = page.getByRole('link', { name: 'Criar meu DUS', exact: true });
        await expect(loginLink).toHaveAttribute('href', '/login');
        expect(await loginLink.evaluate((link, create) => Boolean(link.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING), await createLink.elementHandle())).toBe(true);
      }
    });
  }
});
