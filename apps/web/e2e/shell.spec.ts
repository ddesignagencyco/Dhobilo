import { expect, test } from '@playwright/test';
import { E2E_API_URL } from './constants';

const locales = [
  { code: 'en', dir: 'ltr' },
  { code: 'ur', dir: 'rtl' },
];

for (const locale of locales) {
  test(`${locale.code} login shell renders with the right document direction`, async ({ page }) => {
    await page.goto(`/${locale.code}/login`);

    await expect(page.locator('html')).toHaveAttribute('lang', locale.code);
    await expect(page.locator('html')).toHaveAttribute('dir', locale.dir);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
  });
}

test('readiness endpoint responds for web smoke checks', async ({ request }) => {
  const response = await request.get(`${E2E_API_URL}/health/ready`);
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('role areas redirect unauthenticated visitors to their sign-in pages', async ({ page }) => {
  await page.goto('/en/orders');
  await expect(page).toHaveURL(/\/en\/login/);

  await page.goto('/en/admin/vendors');
  await expect(page).toHaveURL(/\/en\/admin\/login/);
});
