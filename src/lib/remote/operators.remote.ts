import * as v from 'valibot';
import { command, getRequestEvent } from '$app/server';
import * as operators from '$lib/server/repository/operators';

/**
 * The control panel's management of operator accounts. See the note in
 * `posts.remote.ts`.
 */

const email = v.pipe(v.string(), v.trim(), v.toLowerCase(), v.email(), v.maxLength(254));
const name = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100));

/** The operator making the request, so the panel can show who is signed in. */
export const currentOperator = command(() => getRequestEvent().locals.operator);

export const listOperators = command(() => operators.listOperators());

export const inviteOperator = command(v.object({ name, email }), (input) =>
	operators.inviteOperator(input)
);

export const sendPasswordLink = command(email, (address) => operators.sendPasswordLink(address));

export const removeOperator = command(v.pipe(v.string(), v.uuid()), (operatorId) =>
	operators.removeOperator(operatorId)
);
