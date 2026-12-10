// @ts-check
import { test as base, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage.js';

/**
 * Custom `test` that hands page objects to every test, so specs never do `new SomePage(page)`.
 *
 * Specs import from here, NOT from '@playwright/test':
 *   import { test, expect } from '../../src/fixtures/index.js';
 *
 * To add a page object: import it and add one entry below, then add its type to the typedef.
 *
 * @typedef {{
 *   loginPage: LoginPage,
 * }} Pages
 */

export const test = base.extend(/** @type {import('@playwright/test').Fixtures<Pages>} */ ({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
}));

export { expect };
