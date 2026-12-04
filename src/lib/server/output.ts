import { error } from '@sveltejs/kit';
import { LIVE_OUTPUT_TARGET } from '$lib/board/output';
import type { BoardRecord } from '$lib/database/records';
import { findBoard, liveBoard, liveBoardId } from '$lib/server/repository/boards';
import { isOutputKey } from '$lib/server/repository/settings';

/**
 * Shared by the endpoints under `/output/[target]`, which are reached by OBS
 * rather than by the panel and so are guarded by the output key rather than by
 * an operator sign-in.
 */

/** Refuses the request unless it carries the current output key. */
export async function authorizeOutput(url: URL): Promise<void> {
	if (!(await isOutputKey(url.searchParams.get('key')))) {
		error(403, 'This output URL has expired. Copy a new one from the control panel.');
	}
}

/**
 * The board an output target shows: the one on air for {@link LIVE_OUTPUT_TARGET},
 * otherwise the board with that identifier. `null` when there is none.
 *
 * Only approved posts are included. A post can be rejected or sent back for
 * review after it was added to a board; its entry stays in the running order,
 * but it leaves the air at once rather than waiting for someone to remove it.
 */
export async function boardForTarget(target: string): Promise<BoardRecord | null> {
	const record = await (target === LIVE_OUTPUT_TARGET ? liveBoard() : findBoard(target));
	if (!record) return null;
	return {
		...record,
		entries: record.entries.filter((entry) => entry.post.reviewState === 'approved')
	};
}

/** The identifier of the board an output target shows, without reading the board. */
export function boardIdForTarget(target: string): Promise<string | null> {
	return target === LIVE_OUTPUT_TARGET ? liveBoardId() : Promise.resolve(target);
}
