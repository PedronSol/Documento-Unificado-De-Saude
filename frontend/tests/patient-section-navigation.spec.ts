import { expect, test } from '@playwright/test';

const identity = {
  user: { user_id: 1, display_name: 'Carlos Silva', email: 'carlos@example.com', roles: ['patient'] },
  patient_profile: { preferred_name: 'Carlos', full_name: 'Carlos Silva', age: 41, is_adult: true,
    blood_type: 'A+', health_status: 'updated', avatar_url: null },
  dependents: [],
};

test.beforeEach(async ({ page }) => {
  await page.route('http://localhost:8000/**', async (route) => {
    const url = new URL(route.request().url());
    const body = url.pathname === '/me' ? identity : url.pathname === '/me/vaccines'
      ? { items: [{ vaccine_id: 1, name: 'Vacina de teste', dose: 'Reforço', status: 'applied', administered_on: '2025-01-10' }],
        page: 1, page_size: 20, total: 1, has_next: false }
      : url.searchParams.has('page')
        ? { items: [], page: 1, page_size: 20, total: 0, has_next: false } : null;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
});

test('mobile navega entre seções pelo drawer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/patient');
  await expect(page.getByRole('heading', { name: 'Carlos' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'O que é compartilhado' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir seções: Compartilhamento' }).click();
  await page.getByRole('button', { name: 'Vacinas', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Histórico de Vacinação' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Compartilhar resumo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Abrir seções: Vacinas' })).toBeFocused();
  const edit = await page.getByRole('button', { name: 'Editar Vacina de teste' }).boundingBox();
  expect(edit?.width).toBeGreaterThanOrEqual(44);
  expect(edit?.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('cadastro agrupa dados pessoais e dados de acesso', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/register');
  await expect(page.getByRole('group', { name: 'Seus dados' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Dados de acesso' })).toBeVisible();
});

test('médico navega pelo prontuário no drawer mobile', async ({ page }) => {
  await page.route('http://localhost:8000/me', async (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({
      user: { user_id: 8, display_name: 'Dra. Ana', email: 'ana@example.com', roles: ['doctor'] },
      patient_profile: null, dependents: [],
    }),
  }));
  await page.route('http://localhost:8000/medical/patients/10', async (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({
      patient: { patient_id: 10, preferred_name: 'Carlos', full_name: 'Carlos Silva',
        age: 41, blood_type: 'A+', health_status: 'updated' },
      vaccines: [{ vaccine_id: 2, name: 'Vacina médica', dose: 'Reforço',
        status: 'applied', administered_on: '2025-01-10' }],
      markers: { active: [], removed: [] }, alerts: [],
    }),
  }));
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/medical/patients/10');
  await expect(page.getByRole('heading', { name: 'Carlos Silva' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir seções: Alertas médicos' }).click();
  await page.getByRole('button', { name: 'Vacinação' }).click();
  await expect(page.getByRole('heading', { name: 'Vacinação' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Alertas médicos' })).toHaveCount(0);
  await expect(page.locator('.medical-vaccine-grid [data-slot="card"]')).toHaveCount(1);
  await expect(page.locator('.medical-vaccine-grid [data-slot="badge"]')).toContainText('Aplicada');
  await expect(page.locator('.medical-vaccine-grid [data-slot="badge"] svg')).toHaveCount(1);
  await page.getByRole('button', { name: 'Abrir seções: Vacinação' }).click();
  await page.getByRole('button', { name: 'Consultas', exact: true }).click();
  const formStart = await page.getByRole('heading', { name: 'Registrar consulta' }).boundingBox();
  expect(formStart?.y).toBeLessThan(500);
  await expect(page.getByRole('button', { name: 'Abrir seções: Consultas' })).toBeFocused();
});

test('desktop usa tabs para escolher seção', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/patient');
  await expect(page.getByRole('heading', { name: 'Carlos' })).toBeVisible();
  await page.getByRole('tab', { name: 'Vacinas', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Histórico de Vacinação' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Compartilhar resumo' })).toHaveCount(0);
});

test('coleção longa mantém rolagem interna no celular e desktop', async ({ page }) => {
  const vaccines = Array.from({ length: 40 }, (_, index) => ({
    vaccine_id: index + 1, name: `Vacina ${index + 1}`, dose: 'Reforço',
    status: 'applied', administered_on: '2025-01-10',
  }));
  await page.route('http://localhost:8000/me/vaccines**', async (route) => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ items: vaccines, page: 1, page_size: 20, total: 40, has_next: false }),
  }));
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 780 });
    await page.goto('/patient');
    if (width === 320) {
      await page.getByRole('button', { name: 'Abrir seções: Compartilhamento' }).click();
      await page.getByRole('button', { name: 'Vacinas', exact: true }).click();
    } else {
      await page.getByRole('tab', { name: 'Vacinas', exact: true }).click();
    }
    await expect(page.getByText('Vacina 40', { exact: true })).toBeAttached();
    const dimensions = await page.getByRole('tabpanel', { name: 'Vacinas' }).evaluate((element) => ({
      client: element.clientHeight, scroll: element.scrollHeight,
      max: Number.parseFloat(getComputedStyle(element).maxHeight),
    }));
    expect(dimensions.client).toBeLessThanOrEqual(dimensions.max + 1);
    expect(dimensions.scroll).toBeGreaterThan(dimensions.client);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test.describe('navegação touch', () => {
  test.use({ hasTouch: true, viewport: { width: 768, height: 900 } });
  test('mantém o drawer mesmo com espaço para tabs', async ({ page }) => {
    await page.goto('/patient');
    await expect(page.getByRole('button', { name: 'Abrir seções: Compartilhamento' })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir seções: Compartilhamento' }).click();
    await expect(page.getByRole('dialog', { name: 'Seções da saúde' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Abrir seções: Compartilhamento' })).toBeFocused();
  });
});

test('médico registra consulta estruturada no prontuário', async ({ page }) => {
  let submitted: Record<string, unknown> | null = null;
  let created: Record<string, unknown> | null = null;
  let rejectOnce = true;
  await page.route('http://localhost:8000/**', async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    let body: unknown = [];
    if (url.pathname === '/me') body = {
      user: { user_id: 8, display_name: 'Dra. Ana', email: 'ana@example.com', roles: ['doctor'] },
      patient_profile: null, dependents: [],
    };
    else if (url.pathname === '/medical/patients/10') body = {
      patient: { patient_id: 10, preferred_name: 'Carlos', full_name: 'Carlos Silva',
        age: 41, blood_type: 'A+', health_status: 'updated' },
      vaccines: [], markers: { active: [], removed: [] }, alerts: [],
    };
    else if (url.pathname.endsWith('/consultations') && method === 'POST') {
      submitted = route.request().postDataJSON();
      if (rejectOnce) {
        rejectOnce = false;
        await route.fulfill({ status: 422, contentType: 'application/json',
          body: JSON.stringify({ detail: 'Revise os dados da consulta.' }) });
        return;
      }
      body = { ...submitted, consultation_id: 5, patient_id: 10,
        doctor_user_id: 8, doctor_name: 'Dra. Ana' };
      created = body as Record<string, unknown>;
    }
    else if (url.searchParams.has('page')) body = { items: created ? [created] : [], page: 1, page_size: 20,
      total: created ? 1 : 0, has_next: false };
    await route.fulfill({ status: method === 'POST' ? 201 : 200,
      contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/medical/patients/10');
  await page.getByRole('tab', { name: 'Consultas' }).click();
  await page.getByLabel('Data e hora').fill('2026-11-29T10:00');
  await page.getByLabel('Motivo ou queixa').fill('Dor de cabeça');
  await page.getByLabel('Avaliação').fill('Sem sinais de alarme');
  await page.getByLabel('Conduta').fill('Hidratação');
  await page.getByLabel('Plano de acompanhamento').fill('Retorno em sete dias');
  await page.getByRole('button', { name: 'Registrar consulta' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Revise os dados da consulta.' })).toBeVisible();
  await expect(page.getByLabel('Motivo ou queixa')).toHaveValue('Dor de cabeça');
  await page.getByRole('button', { name: 'Registrar consulta' }).click();
  await expect(page.getByText('Dor de cabeça')).toBeVisible();
  expect(submitted?.chief_complaint).toBe('Dor de cabeça');
});
