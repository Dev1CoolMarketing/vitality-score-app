import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Clear any persisted auth/session so we always land on /login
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

test('login page loads and allows entering credentials', async ({ page }) => {
  await page.route('**/auth/web/session', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'No session' }) }),
  );
  await page.goto('/login');
  await page.waitForURL('**/login', { timeout: 15000 });

  // Hide any persistent loader overlay so it doesn't block clicks
  await page.addStyleTag({ content: '[role=\"progressbar\"] { display: none !important; }' });

  await expect(page.getByText(/welcome back/i)).toBeVisible({ timeout: 15000 });

  const emailInput = page.getByPlaceholder('email@address.com');
  const passwordInput = page.getByPlaceholder('••••••••');
  await emailInput.fill('user@example.com');
  await passwordInput.fill('password123');

  await expect(page.getByRole('button', { name: /sign in/i })).toBeEnabled();
});

test('mobile login keeps forgot password visible above verification resend', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/auth/web/session', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'No session' }) }),
  );
  await page.goto('/login');
  await page.waitForURL('**/login', { timeout: 15000 });

  await page.addStyleTag({ content: '[role=\"progressbar\"] { display: none !important; }' });

  const forgotPassword = page.getByText(/forgot password\?/i);
  const resendVerification = page.getByText(/need a new verification email\?/i);

  await expect(forgotPassword).toBeVisible({ timeout: 15000 });
  await expect(resendVerification).toBeVisible({ timeout: 15000 });

  const forgotBox = await forgotPassword.boundingBox();
  const resendBox = await resendVerification.boundingBox();

  expect(forgotBox).not.toBeNull();
  expect(resendBox).not.toBeNull();

  if (!forgotBox || !resendBox) {
    throw new Error('Expected login helper links to render on mobile.');
  }

  expect(forgotBox.y).toBeLessThan(resendBox.y);
});

test('shows an error on invalid login', async ({ page }) => {
  await page.route('**/auth/web/session', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'No session' }) }),
  );
  await page.goto('/login');
  await page.waitForURL('**/login', { timeout: 15000 });

  await page.addStyleTag({ content: '[role=\"progressbar\"] { display: none !important; }' });

  await page.getByPlaceholder('email@address.com').fill('baduser@example.com');
  await page.getByPlaceholder('••••••••').fill('wrongpassword');

  // Mock the login endpoint to return 401
  await page.route('**/auth/web/login', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Invalid credentials' }),
    }),
  );

  await page.getByRole('button', { name: /sign in/i }).click();

  await expect(page.getByText(/invalid credentials/i)).toBeVisible();
});

test('logs in successfully and redirects to home', async ({ page }) => {
  // Mock API responses used during login bootstrap
  await page.route('**/auth/web/session', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'No session' }) }),
  );
  await page.route('**/auth/web/login', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: {
          id: 'user-1',
          email: 'user@example.com',
          role: 'customer',
          customerProfile: { username: 'user1', name: 'Johnny', birthYear: 1990 },
        },
        accessTokenExpiresIn: 3600,
      }),
    }),
  );
  await page.route('**/customers/me', (route) =>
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
  await page.route('**/stores*', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }),
  );

  await page.goto('/login');
  await page.waitForURL('**/login', { timeout: 15000 });
  await page.addStyleTag({ content: '[role=\"progressbar\"] { display: none !important; }' });

  await page.getByPlaceholder('email@address.com').fill('user@example.com');
  await page.getByPlaceholder('••••••••').fill('password123');
  await page.getByRole('button', { name: /sign in/i }).click();

  // Wait for navigation away from /login
  await page.waitForURL((url) => !url.pathname.includes('login'), { timeout: 15000 });
  await expect(page.getByLabel('Open account menu')).toBeVisible({ timeout: 15000 });
});
