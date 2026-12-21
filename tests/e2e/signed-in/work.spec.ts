import { expect, test, type Page } from '@playwright/test';
import { readRun, statePath } from '../accounts';
import { expectFitsEveryScreen } from '../screens';

test.use({ storageState: statePath('owner') });
const go = (path: string) => `/w/${readRun().slug}/${path}`;
/** Moves show at once, so wait for the server before reloading. */
const moveSaved = (page: Page) => page.waitForResponse((r) => r.url().includes('tasks.updateStatus') && r.ok());
const unique = (name: string) => `${name} ${test.info().project.name} ${Date.now()}`;

test('every page opens without errors and fits every screen', async ({ page }) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`${page.url()} ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${page.url()} ${m.text()}`); });
  const pages: [string, string][] = [
    [go('dashboard'), 'This week'], [go('tasks'), 'Tasks'], [go('workload'), 'Workload'], [go('documents'), 'Documents'], [go('analytics'), 'Analytics'],
    [go('chat'), '#general'], [go('leaves'), 'Leave'], [go('team'), 'People'], [go('announcements'), 'Announcements'],
    [go('settings'), 'Settings'], ['/notes', 'My notes'], ['/profile', 'My profile'], ['/workspaces', 'Your workspaces'],
  ];
  for (const [path, heading] of pages) {
    await page.goto(path);
    // On a phone, chat opens on the list of conversations.
    const isPhoneChat = heading === '#general' && test.info().project.name.includes('mobile');
    await expect(isPhoneChat
      ? page.getByRole('heading', { name: 'Channels' })
      : page.getByRole('heading', { name: heading, level: 1 }), path).toBeVisible();
    await page.waitForLoadState('networkidle', { timeout: 6_000 }).catch(() => {});
    await expectFitsEveryScreen(page, path);
  }
  expect(problems).toEqual([]);
});

test('a task can be created, moved, edited and deleted', async ({ page }) => {
  const title = unique('Write the agenda');
  await page.goto(go('tasks'));
  await page.getByRole('button', { name: 'New task' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Create task' }).click();
  await expect(dialog.getByText('Give the task a title')).toBeVisible();
  await dialog.getByLabel('Title').fill(title);
  await dialog.getByLabel('Due date').fill('2030-05-06');
  await dialog.getByLabel('Assigned to').selectOption({ label: 'Milo Tester' });
  await dialog.getByRole('button', { name: 'Create task' }).click();
  await expect(dialog).toBeHidden();

  const column = (name: string) => page.getByRole('region', { name, exact: true });
  await expect(column('To do').getByText(title)).toBeAttached();
  await page.getByRole('button', { name: `Move “${title}”` }).click();
  const moved = moveSaved(page);
  await page.getByRole('menuitem', { name: 'In progress' }).click();
  await expect(column('In progress').getByText(title)).toBeAttached();

  await moved;
  await page.reload();
  await column('In progress').getByRole('button', { name: title, exact: true }).click();
  await expect(dialog.getByLabel('Due date')).toHaveValue('2030-05-06');
  await expect(dialog.getByLabel('Assigned to')).toHaveValue(readRun().users.member.id);
  await dialog.getByLabel('Due date').fill('');
  await dialog.getByRole('button', { name: 'Save task' }).click();
  await expect(dialog).toBeHidden();

  await column('In progress').getByRole('button', { name: title, exact: true }).click();
  await expect(dialog.getByLabel('Due date')).toHaveValue('');
  await dialog.getByRole('button', { name: 'Delete task' }).click();
  await page.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete task' }).click();
  await expect(page.getByText(title)).toHaveCount(0);
});

test('a typed task goes to the right person, and is handed over when they are away', async ({ page }) => {
  const title = unique('Order the lanyards');
  await page.goto(go('tasks'));
  const box = page.getByLabel('Add a task in your own words');
  // The help text goes once the words have been understood, which needs the list of people.
  await box.fill(`${title} for Milo tomorrow urgent #events`);
  for (const part of ['Milo Tester', 'Urgent priority', 'events']) {
    await expect(page.getByRole('button', { name: new RegExp(`^${part}`) })).toBeVisible();
  }
  await box.press('Enter');
  await expect(page.getByText('Added for Milo Tester')).toBeVisible();
  await expect(box).toHaveValue('');
  await expect(page.getByRole('region', { name: 'To do' }).getByText(title)).toBeAttached();

  // Milo is away tomorrow and the day after.
  await page.goto(go('workload'));
  if (new Date().getDay() === 0) await page.getByRole('button', { name: 'Next week' }).click();
  await expect(page.getByText(/Milo Tester has work due while away/)).toBeVisible();
  await page.getByRole('button', { name: 'Hand over' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(`Who takes “${title}”`).selectOption(readRun().users.owner.id);
  await dialog.getByRole('button', { name: 'Hand over 1 task' }).click();
  await expect(page.getByText('Task handed over')).toBeVisible();

  await page.goto(go('tasks'));
  await page.getByRole('button', { name: title, exact: true }).click();
  await expect(dialog.getByLabel('Assigned to')).toHaveValue(readRun().users.owner.id);
});

test('someone back from leave sees what they missed', async ({ page }) => {
  await page.goto(go('dashboard'));
  const card = page.getByRole('region', { name: /while you were away/i });
  await expect(card).toContainText('New meeting room');
  await expect(card).not.toContainText('Office closed on Friday');
});

test('asking for leave warns about work due on those days', async ({ page }) => {
  await page.goto(go('leaves'));
  await page.getByRole('button', { name: 'Request leave' }).first().click();
  const dialog = page.getByRole('dialog');
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  await dialog.getByLabel('First day').fill(today);
  await dialog.getByLabel('Last day').fill(today);
  await expect(dialog.getByRole('status')).toContainText('due on those days');
});

test('dragging a card moves it straight away', async ({ page }) => {
  test.skip(test.info().project.name.includes('mobile'), 'Uses a mouse');
  const title = unique('Drag me');
  await page.goto(go('tasks?new=1'));
  await page.getByRole('dialog').getByLabel('Title').fill(title);
  await page.getByRole('dialog').getByRole('button', { name: 'Create task' }).click();
  // The card shows up behind the dialog, which blocks the mouse until it has closed.
  await expect(page.getByRole('dialog')).toBeHidden();
  const card = page.getByRole('listitem').filter({ hasText: title });
  const target = page.getByRole('region', { name: 'In review' });
  const from = (await card.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + from.height - 6);
  await page.mouse.down();
  await page.mouse.move(to.x + 60, to.y + 80, { steps: 8 });
  const moved = moveSaved(page);
  await page.mouse.up();
  await expect(target.getByText(title)).toBeVisible({ timeout: 1000 });
  await moved;
  await page.reload();
  await expect(target.getByText(title)).toBeVisible();
});

test('a document saves as you type and when you leave', async ({ page }) => {
  const title = unique('Meeting notes');
  await page.goto(go('documents'));
  await page.getByRole('button', { name: 'New document' }).click();
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Document text').fill('First line');
  await expect(page.getByRole('status')).toHaveText('Saved');
  await page.getByLabel('Document text').press('End');
  await page.keyboard.type(' and the last words');
  // Leaves at once, before the pause that normally triggers a save.
  await page.getByRole('main').getByRole('link', { name: 'Documents' }).click();
  await expect(page.getByRole('link', { name: title })).toBeVisible();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.reload();
  await page.getByRole('link', { name: title }).click();
  await expect(page.getByLabel('Document text')).toContainText('First line and the last words');
});

test('search finds a task and opens it', async ({ page }) => {
  await page.goto(go('dashboard'));
  await expect(page.getByRole('heading', { name: 'Needs you' })).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Search tasks, documents and people').fill('invoices');
  await page.getByRole('option', { name: /Send the invoices/ }).click();
  await expect(page.getByRole('dialog', { name: 'Edit task' }).getByLabel('Title')).toHaveValue('Send the invoices');
});

test('the dark theme is remembered', async ({ page }) => {
  await page.goto(go('dashboard'));
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('a note can be written and found', async ({ page }) => {
  const title = unique('Gift ideas');
  await page.goto('/notes');
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.getByRole('dialog').getByLabel('Title').fill(title);
  await page.getByRole('dialog').getByRole('button', { name: 'Save note' }).click();
  await page.getByLabel('Search notes').fill(title);
  await expect(page.getByRole('button', { name: new RegExp(title) }).first()).toBeVisible();
});

test('a workspace can be created and deleted', async ({ page }) => {
  const name = unique('Second');
  await page.goto('/workspaces/new');
  await page.getByLabel('Workspace name').fill(name);
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
  // Nothing from the first workspace may show up in the new one.
  await expect(page.getByText('Send the invoices')).toHaveCount(0);
  await page.goto(page.url().replace('dashboard', 'settings'));
  await page.getByRole('button', { name: 'Delete workspace' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Delete workspace' })).toBeDisabled();
  await dialog.getByRole('textbox').fill(name);
  await dialog.getByRole('button', { name: 'Delete workspace' }).click();
  await expect(page).toHaveURL(/\/workspaces$/);
  await expect(page.getByText(name)).toHaveCount(0);
});
