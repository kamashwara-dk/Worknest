import { expect, test, type Page } from '@playwright/test';
import { expectFitsEveryScreen } from './screens';

const strip = (page: Page) => page.getByText('Meera away', { exact: true }).filter({ visible: true });

test('the landing page shows leave landing on the week', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('See the whole week before it starts.');
  await expect(strip(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Approve leave' }).click();
  await expect(strip(page).first()).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(strip(page)).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('the landing page shows a handover and reads a typed task', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Meera Nair, Thursday: away, 1 due')).toBeAttached();
  await page.getByRole('button', { name: 'Hand them over' }).click();
  await expect(page.getByText('Meera Nair, Thursday: away, 0 due')).toBeAttached();
  await expect(page.getByText('Jonas Weber, Thursday: 1 due')).toBeAttached();

  await page.getByLabel('Type a task').fill('Pay the caterer for Jonas urgent #events');
  const facts = page.locator('#quick-add dl');
  await expect(facts).toContainText('Jonas Weber');
  await expect(facts).toContainText('Urgent');
  await expect(facts).toContainText('events');
  await expect(page.locator('#quick-add').getByText('Pay the caterer', { exact: true })).toBeVisible();
});

test('the sample board can be used from the keyboard', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Move “Review the price list”' });
  await button.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: 'Done' }).press('Enter');
  await expect(page.getByRole('region', { name: 'Done' }).getByText('Review the price list')).toBeAttached();
});

test('pages fit every screen, upright and sideways', async ({ page }) => {
  for (const path of ['/', '/login', '/register', '/auth/reset-password', '/invite/none', '/no-such-page']) {
    await page.goto(path);
    await expectFitsEveryScreen(page, path);
  }
});

test('forms explain what is missing', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Enter a full email address')).toBeVisible();

  await page.goto('/register');
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Use at least 8 characters')).toBeVisible();
  await expect(page.getByLabel('Name', { exact: true })).toHaveAttribute('aria-invalid', 'true');
});

test('private pages ask for sign-in and remember where you were going', async ({ page }) => {
  await page.goto('/w/acme/tasks?task=1');
  await expect(page).toHaveURL(/\/login\?next=%2Fw%2Facme%2Ftasks%3Ftask%3D1/);
  await page.goto('/admin/feedback');
  await expect(page).toHaveURL(/\/login/);
});

test('sign-in never leads to another site', async ({ page }) => {
  await page.goto('/login?next=https://evil.test');
  await expect(page.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register?next=%2Fworkspaces');
  const response = await page.request.get('/auth/callback?code=x&next=//evil.test', { maxRedirects: 0 });
  expect(response.headers().location).not.toContain('evil.test');
});

test('an invitation asks visitors to sign in first', async ({ page }) => {
  await page.goto('/invite/abc');
  await expect(page.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register?next=%2Finvite%2Fabc');
});

test('expired links are explained', async ({ page }) => {
  await page.goto('/auth/reset-password');
  await expect(page.getByRole('heading', { name: 'This link has expired' })).toBeVisible();
  await page.goto('/login?error=auth_callback_failed');
  await expect(page.locator('main').getByRole('alert')).toContainText('sign-in link');
});

test('accounts cannot be created for someone else', async ({ request }) => {
  const response = await request.post('/api/auth/create-user', {
    data: { supabaseId: 'someone', email: 'someone@example.com', name: 'x' },
  });
  expect(response.status()).toBe(401);
});

test('visitors can choose the dark theme, and it is remembered', async ({ page }) => {
  await page.goto('/');
  const barColour = page.locator('meta[name="theme-color"]');
  await expect(barColour).toHaveAttribute('content', '#eef4f4');
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(barColour).toHaveAttribute('content', '#10252d');
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
});

test('the app can be installed and turned to any orientation', async ({ page }) => {
  await page.goto('/');
  const manifest = await (await page.request.get('/manifest.json')).json();
  expect(manifest).toMatchObject({ display: 'standalone', orientation: 'any', start_url: '/workspaces' });
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok(), icon.src).toBe(true);
  // Chrome's own list of reasons why a site cannot be installed.
  const devtools = await page.context().newCDPSession(page);
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors');
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
});

test('losing the connection shows an offline page', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'You’re offline' })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});
