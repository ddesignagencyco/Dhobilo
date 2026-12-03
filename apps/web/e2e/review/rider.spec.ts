import { expect, test } from '@playwright/test';
import {
  expectGuard,
  expectNoFailures,
  firstHref,
  type Failure,
  loginWithOtp,
  visit,
} from './helpers';

test('rider area: every screen plus an active job if present', async ({ page }) => {
  await loginWithOtp(page, 'rider');
  await expect(page).toHaveURL(/\/en\/rider\/(home|register)/);

  const failures: Failure[] = [];

  for (const path of [
    '/en/rider',
    '/en/rider/home',
    '/en/rider/earnings',
    '/en/rider/cod',
    '/en/rider/profile',
    '/en/rider/register',
  ]) {
    await visit(page, path, failures);
  }

  await page.goto('/en/rider/home', { waitUntil: 'domcontentloaded' });
  const jobHref = await firstHref(page, 'a[href*="/rider/job/"]');
  if (jobHref) {
    await visit(page, jobHref, failures);
  } else {
    test.info().annotations.push({ type: 'note', description: 'Rider has no active job to open' });
  }

  await expectGuard(page, '/en/admin', /\/en\/admin\/login/);
  await expectGuard(page, '/en/shop/orders', /\/en\/shop\/login/);

  expectNoFailures(failures);
});
