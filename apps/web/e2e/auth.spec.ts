import { expect, test } from '@playwright/test';

test('customer OTP sign-in exchanges the code for a session', async ({ page }) => {
  await page.goto('/en/login');

  await page.locator('#phone').fill('+923001234567');
  await page.locator('form button[type="submit"]').click();

  const codeInput = page.locator('input[inputmode="numeric"]').first();
  await expect(codeInput).toBeVisible();
  await codeInput.fill('123456');

  await expect(page).not.toHaveURL(/\/login$/);
});
