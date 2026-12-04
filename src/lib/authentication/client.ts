import { createAuthClient } from 'better-auth/svelte';

/**
 * The browser side of Better Auth, for the sign-in pages and signing out. It
 * calls the endpoints Better Auth serves under `/api/auth` on this origin.
 */
export const authenticationClient = createAuthClient();
