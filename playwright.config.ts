import { defineConfig, devices } from '@playwright/test';
import { config } from 'dotenv';

const port = 3100;
// Signed-in tests write to the database in .env.local, so they only run when asked for.
const signedIn = process.env.E2E_SIGNED_IN === '1';

config({ path: '.env.local', quiet: true });
// Several browsers share one server here, unlike on Vercel, so one connection is not enough.
const databaseUrl = process.env.DATABASE_URL?.replace('connection_limit=1', 'connection_limit=10');

const desktop = { ...devices['Desktop Chrome'] };
const mobile = { ...devices['Pixel 5'] };

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 90_000,
  expect: { timeout: 25_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    // Set CHROMIUM_PATH to use a browser that is already installed.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  projects: [
    { name: 'public desktop', testMatch: 'public.spec.ts', use: desktop },
    { name: 'public mobile', testMatch: 'public.spec.ts', use: mobile },
    ...(signedIn
      ? [
          { name: 'create accounts', testMatch: 'accounts.setup.ts', teardown: 'delete accounts' },
          { name: 'delete accounts', testMatch: 'accounts.teardown.ts' },
          { name: 'signed in desktop', testMatch: 'signed-in/*.spec.ts', use: desktop, dependencies: ['create accounts'] },
          { name: 'signed in mobile', testMatch: 'signed-in/*.spec.ts', use: mobile, dependencies: ['create accounts'] },
        ]
      : []),
  ],
  // Tests the production build; run `npm run build` first.
  webServer: {
    command: `npx next start -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    // Never send real email from a test.
    env: { RESEND_API_KEY: '', ...(databaseUrl && { DATABASE_URL: databaseUrl }) },
  },
});
