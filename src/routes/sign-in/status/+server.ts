import { json } from '@sveltejs/kit';
import { operatorsExist } from '$lib/server/repository/operators';
import type { RequestHandler } from './$types';

/** Whether any operator exists, so the sign-in page knows whether to offer creating the first. */
export const GET: RequestHandler = async () =>
	json({ operatorsExist: await operatorsExist() }, { headers: { 'cache-control': 'no-store' } });
