import * as v from 'valibot';
import { error } from '@sveltejs/kit';
import { authorizeOutput } from '$lib/server/output';
import { recordOutputPresence, removeOutputPresence } from '$lib/server/repository/outputs';
import type { RequestHandler } from './$types';

const identifier = v.pipe(v.string(), v.uuid());

const Report = v.union([
	v.object({
		outputId: identifier,
		boardId: v.nullable(identifier),
		entryIds: v.pipe(v.array(identifier), v.maxLength(64)),
		loadedAt: v.pipe(v.number(), v.integer(), v.minValue(0))
	}),
	v.object({ outputId: identifier, closed: v.literal(true) })
]);

/**
 * Where an output page reports what it is showing, or that it has closed, for
 * the panel's on-air view.
 */
export const POST: RequestHandler = async ({ params, request, url }) => {
	await authorizeOutput(url);

	const parsed = v.safeParse(Report, await request.json().catch(() => null));
	if (!parsed.success) error(400, 'Expected a presence report.');
	const report = parsed.output;

	if ('closed' in report) {
		await removeOutputPresence(report.outputId);
	} else {
		await recordOutputPresence({
			...report,
			target: params.target,
			loadedAt: new Date(report.loadedAt)
		});
	}
	return new Response(null, { status: 204 });
};
