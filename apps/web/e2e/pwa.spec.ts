import { expect, test } from '@playwright/test';

test('PWA assets are served and the service worker registers', async ({ page, request }) => {
  const manifestResponse = await request.get('/manifest.webmanifest');
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.name).toContain('Dhoblio');
  expect(manifest.display).toBe('standalone');

  const workerResponse = await request.get('/sw.js');
  expect(workerResponse.ok()).toBeTruthy();
  expect(await workerResponse.text()).toContain('dhoblio-shell');

  const iconResponse = await request.get('/icons/icon.svg');
  expect(iconResponse.ok()).toBeTruthy();

  await page.goto('/en/login');
  await expect
    .poll(async () => page.evaluate(() => navigator.serviceWorker.getRegistration('/').then(Boolean)), {
      timeout: 10_000,
    })
    .toBe(true);
});
