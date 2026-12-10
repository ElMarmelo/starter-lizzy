// @ts-check
import { test as setup, expect } from '../../src/fixtures/index.js';
import { USERS, authFile, getCredentials } from '../../src/data/users.js';

/*
 * Logs in ONCE per tenant × role and saves the session (cookies + localStorage)
 * to playwright/.auth/<tenant>-<role>.json. E2E tests then start already logged in:
 *
 *   test.use({ storageState: authFile('tenant-a', 'admin') });
 *
 * Each combination is its own setup test, so they run in parallel too.
 */
for (const { tenant, role } of USERS) {
  setup(`authenticate ${tenant} as ${role}`, async ({ page, loginPage }) => {
    const { username, password } = getCredentials(tenant, role);

    await loginPage.goto();
    await loginPage.login(username, password);

    // Wait for a real signal that login finished, never a fixed timeout.
    // TODO: replace with something only a logged-in user sees, e.g.
    //   await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(loginPage.signInButton).toBeHidden();

    await page.context().storageState({ path: authFile(tenant, role) });
  });
}
