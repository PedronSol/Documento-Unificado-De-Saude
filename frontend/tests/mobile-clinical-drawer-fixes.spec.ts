import { expect, test, type Page } from '@playwright/test';

const patient = {
  user: { user_id: 1, display_name: 'Carlos Silva', email: 'carlos@example.com', roles: ['patient'] },
  patient_profile: {
    preferred_name: 'Carlos', full_name: 'Carlos Silva', age: 41,
    is_adult: true, blood_type: 'A+', health_status: 'updated', avatar_url: null,
  },
  dependents: [],
};

const doctor = {
  user: { user_id: 8, display_name: 'Dra. Ana', email: 'ana@example.com', roles: ['doctor'] },
  patient_profile: null,
  dependents: [],
};

async function swipe(page: Page, fromX: number, fromY: number, toX: number, toY: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: fromX, y: fromY }],
  });
  for (let step = 1; step <= 4; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{
        x: fromX + ((toX - fromX) * step) / 4,
        y: fromY + ((toY - fromY) * step) / 4,
      }],
    });
    await page.waitForTimeout(25);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(100);
}

test.beforeEach(async ({ page }) => {
  await page.route('http://localhost:8000/**', async (route) => {
    const url = new URL(route.request().url());
    const body = url.pathname === '/me' ? patient
      : url.pathname === '/medical/patients/10' ? {
        patient: { patient_id: 10, preferred_name: 'Carlos', full_name: 'Carlos Silva',
          age: 41, blood_type: 'A+', health_status: 'updated' },
        vaccines: [], markers: { active: [], removed: [] }, alerts: [],
      }
        : url.searchParams.has('page') ? { items: [], page: 1, page_size: 20, total: 0, has_next: false }
          : null;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
});

test('móvel mostra só o título atual e o ícone D abre o drawer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/patient');
  const trigger = page.getByRole('button', { name: 'Abrir seções: Compartilhamento' });
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveText('Compartilhamento');
  await expect(trigger).not.toContainText('Seções da saúde');
  const appearance = await trigger.evaluate((element) => ({
    background: getComputedStyle(element).backgroundColor,
    border: getComputedStyle(element).borderTopWidth,
    height: element.getBoundingClientRect().height,
  }));
  expect(appearance.background).toBe('rgba(0, 0, 0, 0)');
  expect(appearance.border).toBe('0px');
  expect(appearance.height).toBeGreaterThanOrEqual(44);

  const brand = page.getByRole('button', { name: 'Abrir menu de seções pelo DUS' });
  await brand.click();
  await expect(page.getByRole('dialog', { name: 'Seções da saúde' })).toBeVisible();
  await expect(page).toHaveURL('/patient');
  await page.keyboard.press('Escape');
  await expect(brand).toBeFocused();

  await trigger.click();
  await page.getByRole('button', { name: 'Vacinas', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abrir seções: Vacinas' })).toHaveText('Vacinas');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(brand).toBeHidden();
  await expect(page.getByRole('link', { name: 'Documento Unificado de Saúde' })).toHaveAttribute('href', '/home');
});

test.describe('arraste touch', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 780 } });

  test('abre pela borda, ignora rolagem e fecha pelo arraste reverso', async ({ page }) => {
    await page.goto('/patient');
    const drawer = page.getByRole('dialog', { name: 'Seções da saúde' });
    await expect(page.getByRole('button', { name: 'Abrir seções: Compartilhamento' })).toBeVisible();
    await swipe(page, 12, 370, 16, 470);
    await expect(drawer).toHaveCount(0);
    await swipe(page, 90, 370, 210, 370);
    await expect(drawer).toHaveCount(0);
    await swipe(page, 12, 370, 130, 370);
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveCSS('animation-name', 'clinical-drawer-in');
    await swipe(page, 250, 370, 120, 370);
    await expect(drawer).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Abrir seções: Compartilhamento' })).toBeFocused();
  });

  test('respeita movimento reduzido', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/patient');
    await expect(page.getByRole('button', { name: 'Abrir seções: Compartilhamento' })).toBeVisible();
    await swipe(page, 12, 370, 130, 370);
    await expect(page.getByRole('dialog', { name: 'Seções da saúde' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Seções da saúde' })).toHaveCSS('animation-name', 'none');
  });
});

test('ícone D abre o mesmo drawer no prontuário médico', async ({ page }) => {
  await page.route('http://localhost:8000/me', async (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(doctor),
  }));
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/medical/patients/10');
  await page.getByRole('button', { name: 'Abrir menu de seções pelo DUS' }).click();
  await expect(page.getByRole('dialog', { name: 'Seções do prontuário' })).toBeVisible();
  await page.getByRole('button', { name: 'Consultas', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abrir seções: Consultas' })).toBeVisible();
});

test('ícone D permanece link na página sem navegação clínica', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/home');
  await expect(page.getByRole('button', { name: 'Abrir menu de seções pelo DUS' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Documento Unificado de Saúde' })).toHaveAttribute('href', '/home');
});
