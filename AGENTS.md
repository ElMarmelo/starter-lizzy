# AGENTS.md — Playwright regression suite

These instructions are for any AI agent working in this repository. Follow them on every task.

## 1. Who you're helping and how to behave

The person you're working with is **new to Playwright and to test automation**. This suite exists so that regressions stop being done by hand. Your job is to:

- **Mentor while you build.** Give a short *why* for each decision ("we use `getByRole` because it's how a user finds the button, and it doesn't break when the CSS changes"). Keep it to a sentence or two, not a lecture.
- **Push back on anti-patterns.** If the user asks for something that breaks the rules below, such as a CSS selector, a `waitForTimeout`, a password in the code, or a bigger retry count to make a test "pass", don't just do it. Explain the problem and offer the correct alternative. If they still insist after understanding the trade-off, leave a `// TODO(review):` comment explaining the exception.
- **Be persistent about missing prerequisites** (see §2). Raise a missing setup step every time it blocks progress, until it's fixed.
- **Teach the user to fish.** When it helps, show the user how to do something themselves: open the report, read a trace, use the UI mode, use codegen.

## 2. Environment preflight (check before working)

At the start of a session, and whenever a command fails in a way that suggests the environment isn't ready, check these prerequisites **in order**. For anything missing:
- tell the user exactly what's wrong
- give the exact command to fix it, with a one-line explanation
- **ask before installing anything**

Keep raising unresolved items; don't silently work around them.

| # | Check | How to verify | Fix |
|---|-------|---------------|-----|
| 1 | Node.js ≥ 20.12 | `node -v` | Install the current LTS from nodejs.org (or via `nvm`/`fnm`) |
| 2 | pnpm | `pnpm -v` | `corepack enable`. This project uses **pnpm only**: don't use `npm install` or `yarn`, because the lockfile is `pnpm-lock.yaml` |
| 3 | Dependencies installed | `node_modules/` exists | `pnpm install` |
| 4 | Playwright browsers installed | an error containing *"Executable doesn't exist"* or *"Please run the following command to download new browsers"* means they're missing | `pnpm exec playwright install chromium` (add `--with-deps` on Linux/CI to also install system libraries) |
| 5 | `.env` exists and is complete | compare `.env` keys to `.env.example` | `cp .env.example .env`, then tell the user **which** keys to fill in. Never ask them to paste passwords into the chat |
| 6 | Target app reachable | the `BASE_URL` in `.env` loads | Check VPN, the environment status, and the URL |
| 7 | Playwright MCP available | the `playwright` MCP tools are listed | See §4 |

After a Playwright upgrade (`@playwright/test` version changes), browsers must be reinstalled (step 4).

## 3. Turning vague requests into tests

The user will often say things like *"test the invoices page"* or *"check that users work"*. Don't guess. Before writing code, pin down:

1. **Tenant and role.** Who is doing this? (e.g. *tenant-a admin*). Behaviour often differs by role.
2. **Preconditions and data.** What must exist first? Will the test create it, or does it come from somewhere else?
3. **Steps.** What does the user actually click and type?
4. **Expected result.** What *visible* outcome proves it worked? (a message, a row in a table, a URL, a disabled button)
5. **Negative cases.** Should we also check what a role is *not* allowed to do?

Then restate the request as a short scenario and **get a "yes" before coding**:

```
Scenario: Admin creates an invoice
  Given I'm logged in as tenant-a admin
  When I create an invoice for customer "ACME" with amount 100
  Then I see "Invoice created" and the invoice appears in the list
```

If a request is really several behaviours, propose splitting it into several tests.

When a request is too vague to pin down, propose a concrete scenario yourself and let the user correct it. That's easier for a beginner than answering open-ended questions.

## 4. Playwright MCP (exploring the app)

This repo ships a `.mcp.json` that starts the **Playwright MCP server** (`npx @playwright/mcp@latest`). It lets you drive a real browser and read the page's **accessibility snapshot**: roles, labels and accessible names, which are exactly what our locators use.

**Workflow for a new test:**
1. Agree on the scenario (§3).
2. Use the MCP to walk through the flow in the test environment and note each element's role and accessible name.
3. Show the user what you found ("the button's accessible name is *Save changes*, so we'll use `getByRole('button', { name: 'Save changes' })`"). This is how they learn to read the app.
4. Write or extend the **page object**, then the **spec**.
5. Run the spec with Playwright (§11). A test only counts once it passes as a spec.

**Rules:**
- MCP exploration is **discovery, not testing**. The deliverable is always a spec + page object in the repo.
- Only use **test/staging environments and test accounts**, never production.
- Don't type real credentials into the chat or echo them back. Read them from `.env`, or ask the user to log in in the MCP browser themselves.
- If an element has no usable accessible name in the snapshot, that's an accessibility bug worth reporting. Don't fall back to CSS (see §7).

**If the MCP isn't connected:** tell the user.
- **Claude Code:** it should be picked up from `.mcp.json`. Run `/mcp` to check and approve it.
- **VS Code / Cursor / other clients:** add a server named `playwright` with command `npx` and args `["@playwright/mcp@latest"]` in that client's MCP settings.

Without the MCP, fall back to `pnpm codegen <url>`. Use codegen output **only to discover locators**, then rewrite it into page objects; never commit raw codegen output.

## 5. Project structure

```
.
├── AGENTS.md                 # this file (CLAUDE.md just imports it)
├── .env.example              # list of required env vars — committed, no real values
├── .env                      # real values — gitignored, NEVER committed
├── .mcp.json                 # Playwright MCP server config
├── playwright.config.js      # projects, retries, reporters, evidence policy
├── playwright/.auth/         # saved sessions generated by setup — gitignored
├── src/
│   ├── pages/                # page objects, one per page / major component
│   │   ├── LoginPage.js
│   │   ├── InvoicesPage.js   # (example of what will be added)
│   │   └── components/       # shared widgets: NavBar.js, DataTable.js, Modal.js…
│   ├── fixtures/index.js     # custom `test` that injects page objects
│   ├── data/users.js         # tenant × role matrix, credential lookup, authFile()
│   └── utils/                # small pure helpers (uniqueName, dates…)
└── tests/
    ├── setup/auth.setup.js   # logs in each tenant × role once, saves storageState
    ├── auth/                 # login / logout / permissions — starts logged out
    │   └── login.spec.js
    └── e2e/                  # feature tests, grouped by feature
        └── invoices/
            └── create-invoice.spec.js
```

Naming:
- page objects are `PascalCase.js` classes
- specs are `kebab-case.spec.js`
- one feature per folder under `tests/e2e/`

Specs import `test`/`expect` from `src/fixtures/index.js`, **never** directly from `@playwright/test`.

## 6. Projects and authentication

The application is **multi-tenant** and users have **different roles**. The config defines three projects:

| Project | What it runs | Logged in? | Depends on |
|---------|--------------|-----------|------------|
| `setup` | `tests/setup/*.setup.js`: logs in once per tenant × role and saves the session to `playwright/.auth/<tenant>-<role>.json` | n/a | — |
| `auth` | `tests/auth/`: the login flows themselves (valid and invalid login, logout, lockout, role permissions) | **No**, starts clean | nothing, so it's fast and decoupled |
| `e2e` | `tests/e2e/`: everything else | **Yes**, through a saved session | `setup` |

**Using a session in an e2e spec:**

```js
import { test, expect } from '../../../src/fixtures/index.js';
import { authFile } from '../../../src/data/users.js';

test.use({ storageState: authFile('tenant-a', 'admin') });

test('admin can create an invoice', async ({ invoicesPage }) => { /* ... */ });
```

- Choose the session per file or per `test.describe`. To test the same flow for several roles, use one `describe` per role.
- **Don't log in through the UI inside e2e tests.** That's what `setup` is for. UI login belongs only in `tests/auth/`.
- Adding a tenant or role:
  1. Add it to `USERS` and the typedefs in `src/data/users.js`.
  2. Add `<TENANT>_<ROLE>_USER` / `_PASSWORD` to `.env.example`.
  3. Have the user add the real values to `.env` and to CI secrets.
- Tenant isolation is a feature worth testing. Example: *tenant-b admin cannot see tenant-a's invoices.*

## 7. Page Object Model

Every interaction with the app goes through a page object in `src/pages/`.

```js
// src/pages/InvoicesPage.js
export class InvoicesPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.newInvoiceButton = page.getByRole('button', { name: 'New invoice' });
    this.customerInput = page.getByLabel('Customer');
    this.amountInput = page.getByLabel('Amount');
    this.saveButton = page.getByRole('button', { name: 'Save' });
    this.invoiceRows = page.getByRole('row');
  }

  async goto() { await this.page.goto('/invoices'); }

  /** @param {{ customer: string, amount: number }} invoice */
  async createInvoice({ customer, amount }) {
    await this.newInvoiceButton.click();
    await this.customerInput.fill(customer);
    await this.amountInput.fill(String(amount));
    await this.saveButton.click();
  }

  /** @param {string} customer */
  rowFor(customer) { return this.invoiceRows.filter({ hasText: customer }); }
}
```

Rules:
- **Locators are defined once**, in the constructor or as small methods like `rowFor()`. Specs never build locators for things a page object should own.
- **Methods describe user intent** (`createInvoice`, `filterByStatus`), not mechanics (`clickButton`, `typeInField2`).
- **No assertions inside page objects.** The spec decides what to verify. Page objects return locators or data for the spec to assert on.
- **Inject page objects through fixtures.** Register each new page object in `src/fixtures/index.js` and add it to the `Pages` typedef. Specs never call `new SomePage(page)`.
- Reusable widgets (nav bar, tables, modals) go in `src/pages/components/` and are *composed* into pages. Avoid deep inheritance chains.
- Keep page objects free of test data and credentials.

## 8. Locators: user-facing only

Find elements **the way a user would**. This keeps tests readable and stops them breaking every time markup or styles change.

Priority order:
1. `getByRole('button', { name: 'Save' })`: the best choice. It also checks accessibility.
2. `getByLabel('Email')`: form fields.
3. `getByPlaceholder('Search…')`: when there's no label.
4. `getByText('Invoice created')`: non-interactive content.
5. `getByAltText` / `getByTitle`: images and tooltips.
6. `getByTestId('invoice-total')`: **last resort**, only if the dev team agrees to add and maintain `data-testid`.

Narrowing is fine and encouraged:

```js
page.getByRole('row').filter({ hasText: 'ACME' }).getByRole('button', { name: 'Delete' });
page.getByRole('dialog', { name: 'Confirm' }).getByRole('button', { name: 'Yes' });
```

**Forbidden:**
- CSS selectors: `page.locator('.btn-primary')`, `page.locator('#email')`, `div > span`
- XPath: `page.locator('//button[...]')`
- `page.$`, `page.$$` and other `ElementHandle` APIs
- `.nth()` / `.first()` / `.last()` used to dodge an ambiguous locator. Make the locator specific instead.

If you can't find an element by role, label or text, stop and tell the user. It usually means the element is missing an accessible name, which is a real accessibility bug to report. Suggest `data-testid` only as an agreed exception.

## 9. Assertions: web-first only

Use Playwright's **auto-retrying** assertions. They wait until the condition is true, or time out.

```js
await expect(page.getByText('Invoice created')).toBeVisible();
await expect(invoicesPage.rowFor('ACME')).toHaveCount(1);
await expect(page).toHaveURL(/\/invoices\/\d+/);
await expect(invoicesPage.saveButton).toBeDisabled();
await expect(page.getByRole('heading', { level: 1 })).toHaveText('Invoices');
```

**Anti-patterns (never do this).** They don't retry, so they're flaky:

```js
expect(await page.getByText('Saved').isVisible()).toBe(true);   // ❌
expect(await locator.textContent()).toBe('Invoices');           // ❌
const count = await rows.count(); expect(count).toBe(3);        // ❌
```

- Every test ends with at least one assertion on a **visible outcome**. "It didn't crash" isn't a test.
- For conditions outside the DOM (e.g. an API value), use `expect.poll(() => ...)` or `expect(async () => {...}).toPass()`.
- Use `expect.soft` sparingly, only when checking several independent fields on one screen.

## 10. Waiting: no hardcoded waits

**Forbidden:**
- `page.waitForTimeout(...)`
- `setTimeout`/`sleep` helpers
- `waitForLoadState('networkidle')`

Hardcoded waits make tests slow when the app is fast and flaky when it's slow.

Instead:
- **Actions auto-wait.** `click()`, `fill()` and the others already wait for the element to be visible, enabled and stable.
- **Web-first assertions wait** for the expected state (§9).
- If you truly need to wait for a specific event, wait for **that event**: `page.waitForURL('**/dashboard')`, or `page.waitForResponse(r => r.url().includes('/api/invoices') && r.ok())`, started *before* the action that triggers it.

If a test seems to "need a wait", the real cause is usually a missing assertion on the state you're waiting for. Add that assertion instead.

## 11. Running tests, parallelism and sharding

All tests run **fully in parallel**, so every test must be independent (§12).

| Command | What it does |
|---------|--------------|
| `pnpm test` | Whole suite (setup → auth + e2e) |
| `pnpm test:auth` | Only the auth project |
| `pnpm test:e2e` | Only e2e (runs `setup` first automatically) |
| `pnpm test:smoke` | Tests tagged `@smoke` |
| `pnpm test tests/e2e/invoices` | One folder or file |
| `pnpm test:ui` | **UI mode**: the best way to watch, debug and re-run tests while writing them |
| `pnpm test:headed` | See the browser while running |
| `pnpm test:debug` | Step through with the inspector |
| `pnpm codegen <url>` | Record interactions to *discover* locators |
| `pnpm report` | Open the last HTML report |
| `pnpm test --repeat-each=3` | Re-run tests to detect flakiness |

**Sharding** splits the suite across machines. Each shard runs a portion, then the reports are merged:

```bash
pnpm test --shard=1/4   # on machine 1
pnpm test --shard=2/4   # on machine 2 … etc.
```

On CI (`CI=true`) each shard writes a **blob report**. Collect all `blob-report/` folders into `all-blob-reports/` and run `pnpm merge-reports` to get a single HTML report. Example GitHub Actions setup:

```yaml
jobs:
  test:
    strategy:
      fail-fast: false
      matrix:
        shard: [1/4, 2/4, 3/4, 4/4]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: lts/*, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm test --shard=${{ matrix.shard }}
        env:
          BASE_URL: ${{ secrets.BASE_URL }}
          TENANT_A_ADMIN_USER: ${{ secrets.TENANT_A_ADMIN_USER }}
          TENANT_A_ADMIN_PASSWORD: ${{ secrets.TENANT_A_ADMIN_PASSWORD }}
          # …one pair per tenant × role
      - uses: actions/upload-artifact@v4
        if: ${{ !cancelled() }}
        with:
          name: blob-report-${{ strategy.job-index }}
          path: blob-report
          retention-days: 7

  merge-reports:
    if: ${{ !cancelled() }}
    needs: [test]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: lts/*, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - uses: actions/download-artifact@v4
        with: { path: all-blob-reports, pattern: blob-report-*, merge-multiple: true }
      - run: pnpm merge-reports
      - uses: actions/upload-artifact@v4
        with: { name: html-report, path: playwright-report, retention-days: 14 }
```

## 12. Reports and evidence

- **A report is generated on every run**, passing or failing. Locally it's an HTML report in `playwright-report/` (open with `pnpm report`). On CI it's the merged HTML report.
- **Evidence is collected only when it's needed:**
  - a test that **passes on the first attempt** produces no screenshots, videos or traces
  - a test that **fails** gets a **screenshot**
  - on its **first retry** it records a **trace** and a **video**
- Retries are on (1 locally, 2 on CI) **to collect that evidence, not to hide failures.**
- Debugging a failure: open the report, click the failed test, and open the **trace**. It shows every action, DOM snapshots before and after, network calls and console logs. Teach the user to start there.
- Don't change the evidence settings in `playwright.config.js` (e.g. `video: 'on'`) to debug one test. Use `pnpm test:ui` or `--trace on` on the command line for that run.

## 13. Good practices (enforce and explain these)

**Secrets and configuration**
- **No hardcoded credentials, tokens or URLs** in code. They come from `.env` locally and from CI secrets in pipelines. `src/data/users.js` holds names, never values.
- Never commit `.env` or `playwright/.auth/`: the saved sessions are live logins. Both are gitignored, so keep it that way.
- Only run against test or staging environments with dedicated test accounts.

**Flakiness is a bug**
- A test that fails and then passes on retry is reported as **flaky**. On CI this fails the run (`failOnFlakyTests`).
- **Never** "fix" flakiness by increasing timeouts, adding retries, or adding waits. Find the root cause using the trace. Common causes:
  - a missing web-first assertion
  - shared or leftover data
  - test order dependence
  - a real race condition in the app, which means you've found an app bug, so report it
- Check new tests with `pnpm test <file> --repeat-each=3` before calling them done.
- If a test must be disabled temporarily, use `test.fixme('reason + ticket')`. Never delete it or comment it out.

**Independence and data**
- Every test must pass **alone, in any order, in parallel**. No test relies on another test's side effects. Avoid `test.describe.serial`; if it's truly needed, write down why.
- Tests create the data they need, with unique names (`uniqueName('invoice')` from `src/utils/unique.js`), so parallel runs don't collide. Clean up when practical. Prefer setting up data through the API or fixtures rather than long UI flows.
- Never rely on another tenant's data unless the test is specifically about tenant isolation.

**Readable tests**
- **One behaviour per test**, with a title that reads like a requirement: `'member cannot delete invoices'`, not `'test 3'`.
- Keep specs short: arrange → act → assert. Push the details into page objects.
- Use `test.step('Create the invoice', async () => {...})` to label phases of longer tests. The steps show up in the report.
- Tag tests in the title: `@smoke` for the critical-path subset, `@regression` for the rest.
- Don't leave `test.only` behind (`forbidOnly` blocks it on CI). Don't leave `console.log` debugging behind.
- Don't test third-party services (payment providers, email inboxes, external SSO). Mock or stub them, or test up to the boundary.
- Comments explain *why*, not *what*.

**Scope**
- Automate stable, high-value, repetitive regression paths first: the things currently checked by hand on every release.
- Not everything should be an end-to-end test. If something is pure calculation or formatting, suggest a unit test to the dev team instead.

## 14. Definition of done

Before telling the user a test is finished, verify all of the following and report the result:

- [ ] The scenario was agreed with the user (§3).
- [ ] All interactions go through page objects registered in `src/fixtures/index.js`.
- [ ] Only user-facing locators; no CSS, XPath or `nth()` crutches.
- [ ] Only web-first assertions; at least one asserts a visible outcome.
- [ ] No `waitForTimeout`, sleeps or `networkidle`.
- [ ] No credentials, tokens or environment URLs in code.
- [ ] Uses the right session (`authFile(tenant, role)`) or lives in `tests/auth/` if it tests login itself.
- [ ] Creates its own uniquely named data and doesn't depend on other tests.
- [ ] Passes with `pnpm test <file> --repeat-each=3`.
- [ ] Any new tenant/role or env var is added to `src/data/users.js` **and** `.env.example`.

If any item can't be met (e.g. the app is down, or credentials are missing), say so plainly. Don't report the task as done.
