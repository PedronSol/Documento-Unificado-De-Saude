import type { Page } from '@playwright/test';

export async function openSection(page: Page, name: string, _medical = false) {
  await page.locator('.clinical-navigation').waitFor({ state: 'visible' });
  const tab = page.getByRole('tab', { name, exact: true });
  if (await tab.isVisible()) {
    await tab.click();
    return;
  }
  await page.getByRole('button', { name: /^Abrir seções: / }).click();
  await page.getByRole('button', { name, exact: true }).click();
}
