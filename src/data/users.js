// @ts-check
/**
 * Tenant × role matrix used by the auth setup and by tests.
 *
 * This file holds NO secrets. Credentials are read from environment variables
 * (.env locally, CI secrets in the pipeline) named after the tenant and role:
 *
 *   tenant "tenant-a", role "admin"  →  TENANT_A_ADMIN_USER / TENANT_A_ADMIN_PASSWORD
 *
 * TODO: replace the example tenants/roles with the real ones, and update .env.example to match.
 */

/** @typedef {'tenant-a' | 'tenant-b'} Tenant */
/** @typedef {'admin' | 'member'} Role */

/** @type {ReadonlyArray<{ tenant: Tenant, role: Role }>} */
export const USERS = [
  { tenant: 'tenant-a', role: 'admin' },
  { tenant: 'tenant-a', role: 'member' },
  { tenant: 'tenant-b', role: 'admin' },
];

/**
 * @param {Tenant} tenant
 * @param {Role} role
 */
function envPrefix(tenant, role) {
  return `${tenant}_${role}`.toUpperCase().replace(/[^A-Z0-9]/g, '_');
}

/**
 * Reads the credentials for a tenant/role from the environment.
 * Throws a clear error if they're missing instead of failing later with a confusing login error.
 *
 * @param {Tenant} tenant
 * @param {Role} role
 * @returns {{ username: string, password: string }}
 */
export function getCredentials(tenant, role) {
  const prefix = envPrefix(tenant, role);
  const username = process.env[`${prefix}_USER`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (!username || !password) {
    throw new Error(
      `Missing credentials for ${tenant}/${role}: set ${prefix}_USER and ${prefix}_PASSWORD in .env (see .env.example).`,
    );
  }
  return { username, password };
}

/**
 * Path of the saved session (storageState) for a tenant/role.
 * Use it in specs:  test.use({ storageState: authFile('tenant-a', 'admin') });
 *
 * @param {Tenant} tenant
 * @param {Role} role
 */
export function authFile(tenant, role) {
  return `playwright/.auth/${tenant}-${role}.json`;
}
