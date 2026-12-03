import { expect, test } from '@playwright/test';
import { expectNoFailures, type Failure, visit } from './helpers';

test('public sign-in pages render', async ({ page }) => {
  const failures: Failure[] = [];

  for (const path of [
    '/en/login',
    '/en/shop/login',
    '/en/rider/login',
    '/en/admin/login',
    '/ur/login',
    '/ur/shop/login',
    '/ur/rider/login',
    '/ur/admin/login',
  ]) {
    await visit(page, path, failures, { allowLogin: true });
  }

  expectNoFailures(failures);
});

test('anonymous access bounces to the correct role login', async ({ page }) => {
  const guard = async (path: string, expected: RegExp) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(expected, { timeout: 30_000 }).catch(() => undefined);
    expect(new URL(page.url()).pathname, `${path} should redirect to ${expected}`).toMatch(expected);
  };

  await guard('/en/orders', /\/en\/login/);
  await guard('/en/profile', /\/en\/login/);
  await guard('/en/cart', /\/en\/login/);
  await guard('/en/shop/orders', /\/en\/shop\/login/);
  await guard('/en/shop/catalog', /\/en\/shop\/login/);
  await guard('/en/rider/home', /\/en\/rider\/login/);
  await guard('/en/rider/earnings', /\/en\/rider\/login/);
  await guard('/en/admin/orders', /\/en\/admin\/login/);
  await guard('/en/admin/analytics', /\/en\/admin\/login/);
});

test('root path routes through locale detection to a login page', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForURL(/\/login(\?|$)/, { timeout: 30_000 }).catch(() => undefined);
  expect(new URL(page.url()).pathname).toMatch(/\/(en|ur)\/login$/);
});

test('PWA shell assets are served', async ({ page }) => {
  const manifest = await page.request.get('/manifest.webmanifest');
  expect(manifest.status()).toBe(200);
  const body = await manifest.json();
  expect(body.name).toBeTruthy();
  expect(body.start_url).toBeTruthy();

  const sw = await page.request.get('/sw.js');
  expect(sw.status()).toBe(200);
  expect((await sw.text()).length).toBeGreaterThan(0);

  const offline = await page.request.get('/offline.html');
  expect(offline.status()).toBe(200);
  expect((await offline.text()).length).toBeGreaterThan(0);
});
