import { asc, count } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { getRequestEvent } from '$app/server';
import { SET_PASSWORD_PATH } from '$lib/authentication/paths';
import { user } from '$lib/database/schema';
import type { OperatorRecord } from '$lib/database/records';
import { authentication } from '$lib/server/authentication';
import { database } from '$lib/server/database';

/**
 * The people who can sign in to the control panel. Accounts are created and
 * removed through Better Auth, which owns their tables; this module only reads
 * them directly. See `$lib/server/authentication`.
 */

/** Every operator, oldest first. */
export async function listOperators(): Promise<OperatorRecord[]> {
	return database()
		.select({ id: user.id, name: user.name, email: user.email, createdAt: user.createdAt })
		.from(user)
		.orderBy(asc(user.createdAt));
}

/** Whether any operator exists. Until one does, the sign-in page offers to create the first. */
export async function operatorsExist(): Promise<boolean> {
	const [row] = await database().select({ total: count() }).from(user);
	return (row?.total ?? 0) > 0;
}

/**
 * Creates the first operator with the password they chose. Refused once any
 * operator exists: after that, operators are invited.
 */
export async function createFirstOperator(input: {
	name: string;
	email: string;
	password: string;
}): Promise<void> {
	if (await operatorsExist()) error(409, 'An operator already exists. Sign in instead.');
	await authentication().api.createUser({ body: { ...input, role: 'admin' } });
}

/**
 * Creates an operator and emails them a link to choose their password. The
 * account gets a random password no one knows, so it cannot be used until then.
 */
export async function inviteOperator(input: { name: string; email: string }): Promise<void> {
	const password = crypto.randomUUID() + crypto.randomUUID();
	await authentication().api.createUser({ body: { ...input, password, role: 'admin' } });
	await sendPasswordLink(input.email);
}

/** Emails an operator a fresh link to set their password. */
export async function sendPasswordLink(email: string): Promise<void> {
	await authentication().api.requestPasswordReset({
		body: { email, redirectTo: SET_PASSWORD_PATH }
	});
}

/** Deletes an operator and signs them out everywhere. An operator cannot remove themselves. */
export async function removeOperator(operatorId: string): Promise<void> {
	await authentication().api.removeUser({
		body: { userId: operatorId },
		headers: getRequestEvent().request.headers
	});
}
