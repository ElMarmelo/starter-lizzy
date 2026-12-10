// @ts-check
import { test, expect } from '../../src/fixtures/index.js';
import { getCredentials } from '../../src/data/users.js';

/*
 * Reference spec: shows the patterns every test in this repo should follow.
 * Tests in the `auth` project start LOGGED OUT (no storageState).
 *
 * TODO: adjust the expected URL / messages to the real application.
 */
test.describe('Login', () => {
  test('a valid user lands on the dashboard @smoke', async ({ page, loginPage }) => {
    const { username, password } = getCredentials('tenant-a', 'admin');

    await loginPage.goto();
    await loginPage.login(username, password);

    // Web-first assertion: retries automatically until true or timeout. No manual waits.
    await expect(page).toHaveURL(/dashboard/);
  });

  test('wrong password shows an error and stays on login', async ({ page, loginPage }) => {
    const { username } = getCredentials('tenant-a', 'admin');

    await loginPage.goto();
    await loginPage.login(username, 'definitely-not-the-password');

    await expect(loginPage.errorMessage).toBeVisible();
    await expect(page).toHaveURL(/login/);
  });
});
