import fs from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';

export const OTP_PHONE = {
  customer: '03333333333',
  vendor: '03000000011',
  rider: '03000000021',
} as const;

export const ADMIN_CREDENTIALS = {
  email: 'admin@dhoblio.local',
  password: 'ChangeMe!12345',
} as const;

export type OtpRole = keyof typeof OTP_PHONE;

/** Text that only appears when a page failed to render server-side or the error overlay is up. */
const ERROR_MARKERS = [
  'Application error',
  'Runtime Error',
  'Missing <html>',
  'Missing <body>',
  'Internal Server Error',
  'An error occurred in the Server Components render',
  'Unhandled Runtime Error',
];

export interface Failure {
  path: string;
  reason: string;
}

const SHOT_DIR = path.resolve(process.cwd(), '../../.run/review-shots');

function shotPath(pagePath: string): string {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const slug = pagePath.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'root';
  return path.join(SHOT_DIR, `${slug}-${Date.now()}.png`);
}

/**
 * Server-action forms are plain HTML until React hydrates. Clicking too early does a native
 * multipart POST (with `Origin: null`), which Next rejects with a 500. Wait for React to attach
 * its fiber/props to the form, which only happens after hydration.
 */
export async function waitForHydration(page: Page): Promise<void> {
  await page
    .waitForFunction(
      () => {
        const form = document.querySelector('form');
        if (!form) return false;
        return Object.keys(form).some(
          (key) => key.startsWith('__reactFiber$') || key.startsWith('__reactProps$'),
        );
      },
      undefined,
      { timeout: 30_000 },
    )
    .catch(() => undefined);
}

export async function loginWithOtp(page: Page, role: OtpRole): Promise<void> {
  const loginPath = role === 'customer' ? '/en/login' : role === 'vendor' ? '/en/shop/login' : '/en/rider/login';
  await page.goto(loginPath, { waitUntil: 'domcontentloaded' });
  await waitForHydration(page);
  await page.locator('#phone').fill(OTP_PHONE[role]);
  await page.locator('form button[type="submit"]').click();

  const code = page.locator('input[autocomplete="one-time-code"]');
  await expect(code).toBeVisible({ timeout: 30_000 });
  await code.fill('123456');

  const leftLogin = (url: URL) => !/\/login(\?|$)/.test(url.pathname);
  try {
    await page.waitForURL(leftLogin, { timeout: 15_000 });
  } catch {
    await page.locator('#otp-submit').click();
    await page.waitForURL(leftLogin, { timeout: 45_000 });
  }

  await expect(page, `login as ${role} should leave the login page`).not.toHaveURL(/\/login(\?|$)/);
}

export async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto('/en/admin/login', { waitUntil: 'domcontentloaded' });
  await waitForHydration(page);
  await page.locator('#email').fill(ADMIN_CREDENTIALS.email);
  await page.locator('#password').fill(ADMIN_CREDENTIALS.password);
  await Promise.all([
    page.waitForURL((url) => /\/admin(\/|$)/.test(url.pathname) && !url.pathname.endsWith('/login'), {
      timeout: 60_000,
    }),
    page.locator('form button[type="submit"]').click(),
  ]);
}

/**
 * Navigate to a path, then record (instead of throwing) everything that looks like a broken page:
 * bad HTTP status, a login redirect, error text/overlay, no renderable content, or an uncaught
 * page error. Callers collect failures across many routes and assert once at the end.
 */
export async function visit(
  page: Page,
  target: string,
  failures: Failure[],
  options: { allow404?: boolean; allowLogin?: boolean } = {},
): Promise<void> {
  const pageErrors: string[] = [];
  const onPageError = (error: Error) => pageErrors.push(error.message);
  page.on('pageerror', onPageError);

  try {
    const response = await page.goto(target, { waitUntil: 'domcontentloaded' });
    const status = response?.status() ?? 0;

    if (status >= 500) failures.push({ path: target, reason: `HTTP ${status}` });
    else if (status === 404 && !options.allow404) failures.push({ path: target, reason: 'HTTP 404' });
    else if (status >= 400 && status !== 404) failures.push({ path: target, reason: `HTTP ${status}` });

    await page.waitForLoadState('load', { timeout: 20_000 }).catch(() => undefined);

    if (!options.allowLogin && /\/login(\?|$)/.test(new URL(page.url()).pathname)) {
      failures.push({ path: target, reason: 'redirected to a login page' });
    }

    const body = page.locator('body');
    await expect(body).toBeVisible({ timeout: 15_000 });

    const text = (await body.innerText({ timeout: 15_000 }).catch(() => '')).slice(0, 40_000);
    for (const marker of ERROR_MARKERS) {
      if (text.includes(marker)) failures.push({ path: target, reason: `error text: ${marker}` });
    }

    const hasContent = await page
      .locator('main, [role="main"], h1, table, form')
      .first()
      .isVisible()
      .catch(() => false);
    if (!hasContent) failures.push({ path: target, reason: 'no renderable content' });

    if (pageErrors.length) {
      failures.push({ path: target, reason: `uncaught: ${pageErrors[0].split('\n')[0]}` });
    }
  } catch (error) {
    failures.push({ path: target, reason: (error as Error).message.split('\n')[0] });
    await page.screenshot({ path: shotPath(target) }).catch(() => undefined);
  } finally {
    page.off('pageerror', onPageError);
  }
}

/** First non-empty href matching a selector, or null when the list is empty. */
export async function firstHref(page: Page, selector: string): Promise<string | null> {
  const link = page.locator(selector).first();
  if ((await link.count()) === 0) return null;
  return link.getAttribute('href').catch(() => null);
}

/** Assert one URL is a cross-role guard that bounces to the right login page. */
export async function expectGuard(page: Page, target: string, expected: RegExp): Promise<void> {
  await page.goto(target, { waitUntil: 'domcontentloaded' });
  await page.waitForURL(expected, { timeout: 30_000 }).catch(() => undefined);
  expect(new URL(page.url()).pathname, `${target} must redirect to ${expected}`).toMatch(expected);
}

export function expectNoFailures(failures: Failure[]): void {
  const details = failures.map((failure) => `- ${failure.path}: ${failure.reason}`).join('\n');
  expect(failures, `Broken routes:\n${details}`).toEqual([]);
}
