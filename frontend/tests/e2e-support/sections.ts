import type { Page } from '@playwright/test';

export async function openSection(page: Page, name: string, medical = false) {
  await page.locator('.clinical-navigation').waitFor({ state: 'visible' });
  const tab = page.getByRole('tab', { name, exact: true });
  if (await tab.isVisible()) {
    await tab.click();
    return;
  }
  await page.getByRole('button', {
    name: medical ? 'Seções do prontuário' : 'Seções da saúde',
  }).click();
  await page.getByRole('button', { name, exact: true }).click();
}
