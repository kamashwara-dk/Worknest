import { test as teardown } from '@playwright/test';
import { deleteRun } from './accounts';

teardown('delete the test workspace and accounts', async () => {
  // Set E2E_KEEP=1 to look around afterwards. The next run without it cleans up.
  teardown.skip(process.env.E2E_KEEP === '1');
  await deleteRun();
});
