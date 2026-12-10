// @ts-check
/**
 * Page object for the login screen.
 *
 * Rules (see AGENTS.md):
 * - Locators are defined once, here, using user-facing queries (role, label, text). No CSS/XPath.
 * - Methods describe what a user does ("login"), not how ("click button 3").
 * - No assertions here: specs decide what to verify.
 *
 * TODO: adjust the path, labels and button name to match the real application.
 *       Tip: explore the page with the Playwright MCP or `pnpm codegen` to find the exact accessible names.
 */
export class LoginPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.emailInput = page.getByLabel('Email');
    this.passwordInput = page.getByLabel('Password');
    this.signInButton = page.getByRole('button', { name: 'Sign in' });
    this.errorMessage = page.getByRole('alert');
  }

  async goto() {
    await this.page.goto('/login');
  }

  /**
   * @param {string} username
   * @param {string} password
   */
  async login(username, password) {
    await this.emailInput.fill(username);
    await this.passwordInput.fill(password);
    await this.signInButton.click();
  }
}
