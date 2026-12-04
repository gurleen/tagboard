import { error, redirect, type Handle, type HandleServerError } from '@sveltejs/kit';
import { building } from '$app/environment';
import { isAuthPath } from 'better-auth/svelte-kit';
import { authentication } from '$lib/server/authentication';

/**
 * Paths anyone may reach without signing in. Each guards itself: the output
 * and media with the output key, submissions with the submission key, and the
 * sign-in pages are only a way in. Everything else is the control panel.
 */
const PUBLIC_PATHS = ['/output', '/media', '/submit', '/sign-in'];

function isPublic(pathname: string): boolean {
	return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Passes Better Auth its own requests, and requires a signed-in operator for
 * every panel request: a page load is sent to the sign-in page, and a remote
 * command is refused.
 */
export const handle: Handle = async ({ event, resolve }) => {
	event.locals.operator = null;
	if (building) return resolve(event);

	const auth = authentication();
	if (isAuthPath(event.url.toString(), auth.options)) return auth.handler(event.request);
	if (isPublic(event.url.pathname)) return resolve(event);

	const session = await auth.api.getSession({ headers: event.request.headers });
	if (!session) {
		if (event.isRemoteRequest)
			error(401, 'Your session has ended. Reload the page to sign in again.');
		const destination = event.url.pathname + event.url.search;
		redirect(303, `/sign-in?redirectTo=${encodeURIComponent(destination)}`);
	}

	event.locals.operator = {
		id: session.user.id,
		email: session.user.email,
		name: session.user.name
	};
	return resolve(event);
};

/**
 * Passes an unexpected error's own message to the panel.
 *
 * SvelteKit otherwise replaces it with "Internal Error". The panel shows the
 * message to the operator ("No post with id …", "This post was written by
 * hand, so there's nothing to fetch.") and its remote commands are only
 * reachable by a signed-in operator. Everything else, the public output
 * endpoints included, keeps the generic message.
 */
export const handleError: HandleServerError = ({ error, event, status }) => {
	if (status === 404) return { message: 'Not found' };
	console.error(error);
	if (event.isRemoteRequest && event.locals.operator && error instanceof Error) {
		return { message: error.message };
	}
	return { message: 'Internal Error' };
};
