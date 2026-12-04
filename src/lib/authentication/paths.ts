/**
 * Values the sign-in pages and the server share. Kept apart from the Better
 * Auth client so server code can use them without loading it.
 */

/** Where a password link lands once Better Auth has checked its token. */
export const SET_PASSWORD_PATH = '/sign-in/set-password';

/** Shortest password accepted. */
export const MINIMUM_PASSWORD_LENGTH = 10;

/**
 * The page to return to after signing in, from the `redirectTo` the guard
 * added. Only a path on this site is followed, never another origin.
 */
export function returnPath(url: URL): string {
	const requested = url.searchParams.get('redirectTo');
	return requested && requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';
}
