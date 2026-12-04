import * as v from 'valibot';
import { error } from '@sveltejs/kit';
import { MINIMUM_PASSWORD_LENGTH } from '$lib/authentication/paths';
import { createFirstOperator } from '$lib/server/repository/operators';
import type { RequestHandler } from './$types';

const FirstOperator = v.object({
	name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100)),
	email: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.email(), v.maxLength(254)),
	password: v.pipe(v.string(), v.minLength(MINIMUM_PASSWORD_LENGTH), v.maxLength(128))
});

/**
 * Creates the first operator account. Public, because no one can sign in yet;
 * refused as soon as any operator exists.
 */
export const POST: RequestHandler = async ({ request }) => {
	const parsed = v.safeParse(FirstOperator, await request.json().catch(() => null));
	if (!parsed.success) error(400, parsed.issues[0].message);
	await createFirstOperator(parsed.output);
	return new Response(null, { status: 204 });
};
