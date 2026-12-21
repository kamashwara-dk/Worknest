import { expect, test, type Browser } from '@playwright/test';
import { readRun, statePath, type Who } from '../accounts';

const go = (path: string) => `/w/${readRun().slug}/${path}`;
const unique = (name: string) => `${name} ${test.info().project.name} ${Date.now()}`;

async function openAs(browser: Browser, who: Who, path: string) {
  // Keeps the project's screen size, so this also covers phones.
  const { viewport, userAgent, isMobile, hasTouch, deviceScaleFactor } = test.info().project.use;
  const context = await browser.newContext({
    storageState: statePath(who), viewport, userAgent, isMobile, hasTouch, deviceScaleFactor, baseURL: test.info().project.use.baseURL,
  });
  const page = await context.newPage();
  await page.goto(path);
  return page;
}

test('a member asks for leave and the owner approves it', async ({ browser }) => {
  const reason = unique('Visiting family');
  // A different month for each screen size keeps the two runs apart.
  const month = test.info().project.name.includes('mobile') ? '07' : '06';
  const member = await openAs(browser, 'member', go('leaves'));
  await expect(member.getByRole('tab', { name: /To review/ })).toHaveCount(0);
  await member.getByRole('button', { name: 'Request leave' }).first().click();
  const dialog = member.getByRole('dialog');
  await dialog.getByLabel('First day').fill(`2031-${month}-10`);
  await dialog.getByLabel('Last day').fill(`2031-${month}-08`);
  await dialog.getByLabel('Reason').fill(reason);
  await dialog.getByRole('button', { name: 'Request leave' }).click();
  await expect(dialog.getByText('The last day must be on or after the first day')).toBeVisible();
  await dialog.getByLabel('Last day').fill(`2031-${month}-12`);
  await dialog.getByRole('button', { name: 'Request leave' }).click();
  await expect(dialog).toBeHidden();

  const owner = await openAs(browser, 'owner', go('leaves'));
  await owner.getByRole('tab', { name: /To review/ }).click();
  await owner.getByRole('listitem').filter({ hasText: reason }).getByRole('button', { name: 'Approve Milo Tester’s leave' }).click();
  await expect(owner.getByText('Approved Milo Tester’s leave')).toBeVisible();

  await member.reload();
  await member.getByRole('tab', { name: 'My requests' }).click();
  await expect(member.getByRole('listitem').filter({ hasText: reason })).toContainText('Approved');
  await member.getByRole('button', { name: /^Notifications/ }).click();
  await expect(member.getByRole('dialog').getByText(/leave/i).first()).toBeVisible();
});

test('two people can talk in a direct message', async ({ browser }) => {
  const text = unique('Lunch?');
  const reply = unique('Yes');
  const { member, owner } = readRun().users;
  const a = await openAs(browser, 'owner', go(`chat?with=${member.id}`));
  await a.getByLabel('Message Milo Tester').fill(text);
  await a.keyboard.press('Enter');
  await expect(a.getByRole('log').getByText(text)).toHaveCount(1);

  const b = await openAs(browser, 'member', go(`chat?with=${owner.id}`));
  await expect(b.getByRole('log').getByText(text)).toBeVisible();
  await b.getByLabel('Message Olive Tester').fill(reply);
  await b.getByRole('button', { name: 'Send message' }).click();
  // Arrives without a reload, and only once.
  await expect(a.getByRole('log').getByText(reply)).toHaveCount(1);
  await expect(b.getByRole('log').getByText(reply)).toHaveCount(1);
});

test('channels: the owner creates one, and members never see private ones', async ({ browser }) => {
  const name = `news-${Date.now()}`;
  const owner = await openAs(browser, 'owner', go('chat'));
  await owner.getByRole('button', { name: 'New channel' }).click();
  await owner.getByRole('dialog').getByLabel('Name').fill(name);
  await owner.getByRole('dialog').getByRole('button', { name: 'Create channel' }).click();
  await expect(owner.getByRole('heading', { name: `#${name}` })).toBeVisible();

  const member = await openAs(browser, 'member', go('chat'));
  const list = member.getByRole('navigation', { name: 'Conversations' });
  await expect(list.getByRole('button', { name })).toBeVisible();
  await expect(list.getByRole('button', { name: 'leads' })).toHaveCount(0);
  await expect(member.getByRole('button', { name: 'New channel' })).toHaveCount(0);
});

test('invitations can be sent and withdrawn by the owner only', async ({ browser }) => {
  const email = `wn-e2e-invite-${Date.now()}@example.com`;
  const owner = await openAs(browser, 'owner', go('settings'));
  await owner.getByLabel('Email address').fill('nope');
  await owner.getByRole('button', { name: 'Send invitation' }).click();
  await expect(owner.getByText('Enter a full email address')).toBeVisible();
  await owner.getByLabel('Email address').fill(email);
  await owner.getByRole('button', { name: 'Send invitation' }).click();
  const row = owner.getByRole('listitem').filter({ hasText: email });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Withdraw' }).click();
  await expect(row).toHaveCount(0);

  const member = await openAs(browser, 'member', go('settings'));
  await expect(member.getByRole('button', { name: 'Leave workspace' })).toBeVisible();
  for (const name of ['Send invitation', 'Delete workspace', 'Copy code', 'Save name']) {
    await expect(member.getByRole('button', { name })).toHaveCount(0);
  }
});

test('others can read a shared document but not change it', async ({ browser }) => {
  const member = await openAs(browser, 'member', go('documents'));
  await member.getByRole('link', { name: /How we handle refunds/ }).click();
  await expect(member.getByText('Look it up by email.')).toBeVisible();
  await expect(member.getByRole('group', { name: 'Formatting' })).toHaveCount(0);
  await expect(member.getByLabel('Document text')).toHaveAttribute('contenteditable', 'false');
});

test('announcements reach members', async ({ browser }) => {
  const title = unique('Fire drill');
  const owner = await openAs(browser, 'owner', go('announcements'));
  await owner.getByRole('button', { name: 'New announcement' }).click();
  await owner.getByRole('dialog').getByLabel('Title').fill(title);
  await owner.getByRole('dialog').getByRole('textbox', { name: 'Announcement' }).fill('Leave by the back stairs.');
  await owner.getByRole('dialog').getByRole('button', { name: 'Post announcement' }).click();
  await expect(owner.getByRole('heading', { name: title })).toBeVisible();

  const member = await openAs(browser, 'member', go('announcements'));
  await expect(member.getByRole('heading', { name: title })).toBeVisible();
  await expect(member.getByRole('button', { name: 'New announcement' })).toHaveCount(0);
});

test('someone in another workspace is kept out', async ({ browser }) => {
  const member = await openAs(browser, 'member', '/w/a-workspace-that-is-not-theirs/tasks');
  await expect(member).toHaveURL(/\/workspaces$/);
  await expect(member.getByText('E2E test workspace')).toBeVisible();
});
