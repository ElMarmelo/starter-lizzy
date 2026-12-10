// @ts-check
import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Load secrets/config from .env (never committed). See .env.example.
// Uses Node's built-in loader (Node >= 20.12), so no dotenv dependency is needed.
if (existsSync('.env')) process.loadEnvFile('.env');

const isCI = !!process.env.CI;

/**
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests',

  /* Every test in every file runs in parallel. Tests MUST be independent. */
  fullyParallel: true,

  /* Fail the build on CI if a `test.only` was left in the source code. */
  forbidOnly: isCI,

  /*
   * Retries exist to COLLECT EVIDENCE, not to hide problems.
   * A test that fails and then passes on retry is reported as "flaky" — treat it as a bug.
   */
  retries: isCI ? 2 : 1,

  /* On CI a flaky test fails the run, so flakiness can't slip through unnoticed. */
  failOnFlakyTests: isCI,

  /* Default = half the CPU cores. Combine with `--shard=x/y` to split across machines. */
  workers: undefined,

  /*
   * Reports are produced for passing AND failing runs.
   * - Locally: HTML report (open with `pnpm report`) + live list in the terminal.
   * - CI: blob report per shard, merged afterwards with `pnpm merge-reports`.
   */
  reporter: isCI
    ? [['blob'], ['list']]
    : [['html', { open: 'never' }], ['list']],

  use: {
    /* Lets tests do `page.goto('/dashboard')` instead of hardcoding the host. */
    baseURL: process.env.BASE_URL,

    /*
     * Evidence policy: a test that passes on the first attempt produces nothing.
     * - trace + video: recorded on the first retry of a failed test.
     * - screenshot: taken when a test fails.
     */
    trace: 'on-first-retry',
    video: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    /* 1. Logs in once per tenant × role and saves the session to playwright/.auth/ */
    {
      name: 'setup',
      testDir: './tests/setup',
      testMatch: /.*\.setup\.js/,
    },

    /* 2. Authentication flows themselves (login, logout, permissions). Starts logged out,
          does NOT depend on setup, so it's fast and decoupled from the rest of the suite. */
    {
      name: 'auth',
      testDir: './tests/auth',
      use: { ...devices['Desktop Chrome'] },
    },

    /* 3. Feature tests. Reuse the sessions created by `setup` via `test.use({ storageState })`. */
    {
      name: 'e2e',
      testDir: './tests/e2e',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'] },
    },

    /*
     * More browsers later? Duplicate the `e2e` project with another device, e.g.:
     * { name: 'e2e-firefox', testDir: './tests/e2e', dependencies: ['setup'],
     *   use: { ...devices['Desktop Firefox'] } },
     * and install it: `pnpm exec playwright install firefox`
     */
  ],
});
