import { expect, test as setup } from '@playwright/test';
import { createRun, statePath, type Who } from './accounts';

setup('create a test workspace and sign both people in', async ({ browser }) => {
  const run = await createRun();
  for (const who of ['owner', 'member'] as Who[]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`/login?next=/w/${run.slug}/dashboard`);
    await page.getByLabel('Email').fill(run.users[who].email);
    await page.getByLabel('Password', { exact: true }).fill(run.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
    await context.storageState({ path: statePath(who) });
    await context.close();
  }
});
