import { test, expect, type Page } from '@playwright/test';

const AUTH_SESSION_MATCH = '**/auth/web/session';
const CUSTOMERS_ME_MATCH = '**/customers/me';
const REVIEW_SUMMARY_BULK_MATCH = '**/reviews/summaries**';
const STORE_MATCHES = ['**/stores', '**/stores?**'];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      window.localStorage?.clear();
      window.sessionStorage?.clear();
      document.cookie
        ?.split(';')
        .forEach((c) => (document.cookie = c.replace(/^ +/, '').replace(/=.*/, '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/')));
    } catch {
      // ignore
    }
  });
});

async function hideBootOverlay(page: Page) {
  await page.addStyleTag({ content: '[role="progressbar"] { display: none !important; }' });
}

async function stubDirectoryBootstrap(page: Page) {
  for (const pattern of STORE_MATCHES) {
    await page.route(pattern, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      }),
    );
  }
  await page.route(REVIEW_SUMMARY_BULK_MATCH, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    }),
  );
}

async function stubLoggedOut(page: Page) {
  await page.route(AUTH_SESSION_MATCH, (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'No session' }),
    }),
  );
}

async function stubLoggedIn(page: Page) {
  await page.route(AUTH_SESSION_MATCH, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: {
          id: 'user-1',
          email: 'user@example.com',
          role: 'customer',
          customerProfile: {
            username: 'user1',
            name: 'Johnny',
            birthYear: 1990,
          },
        },
        accessTokenExpiresIn: 3600,
      }),
    }),
  );
  await page.route(CUSTOMERS_ME_MATCH, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        profile: {
          username: 'user1',
          name: 'Johnny',
          birthYear: 1990,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        favorites: [],
      }),
    }),
  );
}

test('more surfaces sign in and sign up at the top for logged out users', async ({ page }) => {
  await stubLoggedOut(page);
  await stubDirectoryBootstrap(page);

  await page.goto('/more');
  await hideBootOverlay(page);

  await expect(page.getByRole('button', { name: /^Sign In$/i })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: /^Sign Up$/i })).toBeVisible({ timeout: 15000 });

  await page.getByRole('button', { name: /^Sign Up$/i }).click();
  await page.waitForURL('**/register**', { timeout: 15000 });
});

test('more shows account actions at the top when authenticated', async ({ page }) => {
  await stubLoggedIn(page);
  await stubDirectoryBootstrap(page);

  await page.goto('/more');
  await hideBootOverlay(page);

  await expect(page.getByText(/johnny/i)).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: /^Open account$/i })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: /sign out/i })).toBeVisible({ timeout: 15000 });
});

test('mobile tab bar uses Track as the center action', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubLoggedOut(page);
  await stubDirectoryBootstrap(page);

  await page.goto('/more');
  await hideBootOverlay(page);

  const trackTab = page.getByLabel('Track tab');
  await expect(trackTab).toBeVisible({ timeout: 15000 });
  await trackTab.click();
  await page.waitForURL('**/t-log**', { timeout: 15000 });
});
