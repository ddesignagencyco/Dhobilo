import { expect, test } from '@playwright/test';
import {
  expectNoFailures,
  firstHref,
  type Failure,
  loginAsAdmin,
  visit,
} from './helpers';

test('admin area: every panel and available detail page', async ({ page }) => {
  await loginAsAdmin(page);
  await expect(page).toHaveURL(/\/en\/admin(\/|$)/);

  const failures: Failure[] = [];

  for (const path of [
    '/en/admin',
    '/en/admin/analytics',
    '/en/admin/vendors',
    '/en/admin/riders',
    '/en/admin/orders',
    '/en/admin/delivery',
    '/en/admin/complaints',
    '/en/admin/payouts',
    '/en/admin/cod',
    '/en/admin/commission',
    '/en/admin/promos',
    '/en/admin/announcements',
    '/en/admin/reports',
    '/en/admin/cities',
    '/en/admin/admins',
    '/en/admin/audit-logs',
    '/en/admin/queues',
  ]) {
    await visit(page, path, failures);
  }

  const detailFlows: Array<{ list: string; selector: string; label: string }> = [
    { list: '/en/admin/vendors', selector: 'a[href*="/admin/vendors/"]', label: 'vendor' },
    { list: '/en/admin/orders', selector: 'a[href*="/admin/orders/"]', label: 'order' },
    { list: '/en/admin/complaints', selector: 'a[href*="/admin/complaints/"]', label: 'complaint' },
  ];

  for (const flow of detailFlows) {
    await page.goto(flow.list, { waitUntil: 'domcontentloaded' });
    const href = await firstHref(page, flow.selector);
    if (href) await visit(page, href, failures);
    else test.info().annotations.push({ type: 'note', description: `No ${flow.label} row to open` });
  }

  expectNoFailures(failures);
});
