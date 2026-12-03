import { expect, test } from '@playwright/test';
import {
  expectGuard,
  expectNoFailures,
  firstHref,
  type Failure,
  loginWithOtp,
  visit,
} from './helpers';

test('customer area: every surface and detail flow', async ({ page }) => {
  await loginWithOtp(page, 'customer');
  await expect(page).toHaveURL(/\/en\/?$/);

  const failures: Failure[] = [];

  for (const path of ['/en', '/en/discovery', '/en/orders', '/en/profile', '/en/cart', '/en/checkout']) {
    await visit(page, path, failures);
  }

  // Discovery uses the saved address or the browser location. Simulate a Lahore location,
  // then open a real vendor from the results.
  await page.goto('/en/discovery', { waitUntil: 'domcontentloaded' });
  const locateButton = page.getByRole('button', { name: /location/i }).first();
  if ((await locateButton.count()) > 0) await locateButton.click();
  await page
    .locator('a[href*="/vendor/"]')
    .first()
    .waitFor({ timeout: 20_000 })
    .catch(() => undefined);
  const vendorHref = await firstHref(page, 'a[href*="/vendor/"]');
  if (vendorHref) await visit(page, vendorHref, failures);
  else
    test.info().annotations.push({
      type: 'note',
      description: 'Discovery returned no vendors for the simulated Lahore location',
    });

  // Open a real order from the order history.
  await page.goto('/en/orders', { waitUntil: 'domcontentloaded' });
  const orderHref = await firstHref(page, 'a[href*="/orders/"]');
  if (orderHref) await visit(page, orderHref, failures);
  else test.info().annotations.push({ type: 'note', description: 'Customer has no orders to open' });

  // Search on discovery keeps the list usable.
  await page.goto('/en/discovery', { waitUntil: 'domcontentloaded' });
  const search = page.locator('input[type="search"], input[placeholder*="earch" i]').first();
  if ((await search.count()) > 0) {
    await search.fill('wash');
    await search.press('Enter');
    await page.waitForTimeout(1500);
    await expect(page.locator('body')).toBeVisible();
  }

  // Localized 404 must render inside the app shell, not the broken-root-layout error.
  const notFound = await page.goto('/en/provider', { waitUntil: 'domcontentloaded' });
  expect(notFound?.status(), '/en/provider must be a 404').toBe(404);
  await expect(page.locator('body')).toContainText(/not found|404/i);

  const notFoundUr = await page.goto('/ur/provider', { waitUntil: 'domcontentloaded' });
  expect(notFoundUr?.status(), '/ur/provider must be a 404').toBe(404);

  // A customer session must not enter the vendor panel.
  await expectGuard(page, '/en/shop/orders', /\/en\/shop\/login/);

  expectNoFailures(failures);
});
