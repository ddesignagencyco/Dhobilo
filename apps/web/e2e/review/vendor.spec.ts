import { expect, test } from '@playwright/test';
import {
  expectGuard,
  expectNoFailures,
  firstHref,
  type Failure,
  loginWithOtp,
  visit,
} from './helpers';

test('vendor area: every panel surface and an order detail', async ({ page }) => {
  await loginWithOtp(page, 'vendor');
  await expect(page).toHaveURL(/\/en\/shop\/(orders|register)/);

  const failures: Failure[] = [];

  for (const path of [
    '/en/shop/orders',
    '/en/shop/catalog',
    '/en/shop/hours',
    '/en/shop/earnings',
    '/en/shop/ledger',
    '/en/shop/payouts',
    '/en/shop/staff',
    '/en/shop/settings',
    '/en/shop/register',
  ]) {
    await visit(page, path, failures);
  }

  await page.goto('/en/shop/orders', { waitUntil: 'domcontentloaded' });
  const orderHref = await firstHref(page, 'a[href*="/shop/orders/"]');
  if (orderHref) {
    await visit(page, orderHref, failures);
  } else {
    test.info().annotations.push({ type: 'note', description: 'Vendor has no orders to open' });
  }

  // Staff of other areas are refused, and the admin panel is not in a vendor's reach.
  await expectGuard(page, '/en/admin', /\/en\/admin\/login/);
  await expectGuard(page, '/en/rider/home', /\/en\/rider\/login/);

  expectNoFailures(failures);
});
