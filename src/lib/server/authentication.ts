import type { D1Database } from '@cloudflare/workers-types';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { MINIMUM_PASSWORD_LENGTH } from '$lib/authentication/paths';
import * as schema from '$lib/database/schema';
import { database } from './database';
import { escapeHtml, sendEmail } from './email';
import { bindings } from './environment';

/**
 * Sign-in for the control panel, provided by Better Auth.
 *
 * Operators sign in with an email address and a password. There is no public
 * sign-up: the first operator is created on the sign-in page while there are
 * none, and every later one is invited from Settings, which creates the account
 * and emails a link to choose a password. The same link, sent on request, is
 * how a forgotten password is reset.
 *
 * Better Auth serves its own endpoints under `/api/auth`; `hooks.server.ts`
 * passes those requests to it and turns away every other panel request that
 * carries no session.
 */

/** How long a session lasts without being used. Each day of use extends it. */
const SESSION_LIFETIME_SECONDS = 30 * 24 * 60 * 60;
const SESSION_RENEWAL_INTERVAL_SECONDS = 24 * 60 * 60;

/** How long a password link stays valid. Invitations need longer than the default hour. */
const PASSWORD_LINK_LIFETIME_SECONDS = 3 * 24 * 60 * 60;

function createAuthentication(origin: string, secret: string) {
	return betterAuth({
		appName: 'Tagboard',
		baseURL: origin,
		secret,
		database: drizzleAdapter(database(), { provider: 'sqlite', schema }),
		advanced: { database: { generateId: 'uuid' } },
		emailAndPassword: {
			enabled: true,
			disableSignUp: true,
			minPasswordLength: MINIMUM_PASSWORD_LENGTH,
			resetPasswordTokenExpiresIn: PASSWORD_LINK_LIFETIME_SECONDS,
			revokeSessionsOnPasswordReset: true,
			sendResetPassword: ({ user, url }) => sendPasswordLink(user.email, url)
		},
		session: {
			expiresIn: SESSION_LIFETIME_SECONDS,
			updateAge: SESSION_RENEWAL_INTERVAL_SECONDS
		},
		rateLimit: { enabled: true, storage: 'database' },
		// Every operator may manage the others; the panel has no lesser role.
		// `sveltekitCookies` must come last, so it sees every cookie the others set.
		plugins: [admin({ defaultRole: 'admin' }), sveltekitCookies(getRequestEvent)]
	});
}

export type Authentication = ReturnType<typeof createAuthentication>;

/**
 * One instance per database binding and site origin, kept for the life of the
 * isolate. Building one sets up every endpoint, which is too much to repeat on
 * each request.
 */
const instances = new WeakMap<D1Database, Map<string, Authentication>>();

/** Better Auth for the request being handled. */
export function authentication(): Authentication {
	const environment = bindings();
	const origin = getRequestEvent().url.origin;

	let byOrigin = instances.get(environment.DATABASE);
	if (!byOrigin) {
		byOrigin = new Map();
		instances.set(environment.DATABASE, byOrigin);
	}
	let instance = byOrigin.get(origin);
	if (!instance) {
		instance = createAuthentication(origin, environment.AUTHENTICATION_SECRET);
		byOrigin.set(origin, instance);
	}
	return instance;
}

/**
 * Emails the link that sets a password. Sent both for an invitation and for a
 * reset; the wording covers either.
 */
async function sendPasswordLink(email: string, url: string): Promise<void> {
	await sendEmail({
		to: email,
		subject: 'Set your Tagboard password',
		text: [
			'Use this link to set your password for the Tagboard control panel:',
			'',
			url,
			'',
			'The link works once and expires in three days. If you weren’t expecting this, you can ignore it.'
		].join('\n'),
		html: [
			'<p>Use this link to set your password for the Tagboard control panel:</p>',
			`<p><a href="${escapeHtml(url)}">Set your password</a></p>`,
			'<p>The link works once and expires in three days. If you weren’t expecting this, you can ignore it.</p>'
		].join('\n')
	});
}
