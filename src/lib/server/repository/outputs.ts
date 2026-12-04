import { eq, gt, inArray, lt } from 'drizzle-orm';
import { PRESENCE_KEEPALIVE_INTERVAL_MS } from '$lib/board/output';
import type { ActiveOutputRecord, BoardEntryRecord } from '$lib/database/records';
import { board, outputPresence } from '$lib/database/schema';
import { database, identifierBatches } from '$lib/server/database';
import { listEntries } from './boards';

/**
 * What the open output pages report showing; see `outputPresence` in the schema.
 */

/** An output that has not reported for this long is treated as closed. */
const PRESENCE_EXPIRY_MS = 3 * PRESENCE_KEEPALIVE_INTERVAL_MS;

/** Reports older than this are deleted when the next one arrives. */
const PRESENCE_RETENTION_MS = 60 * 60 * 1000;

export type PresenceReport = {
	outputId: string;
	target: string;
	boardId: string | null;
	entryIds: string[];
	loadedAt: Date;
};

/** Records what one output page is showing, and prunes reports long gone quiet. */
export async function recordOutputPresence(report: PresenceReport): Promise<void> {
	const reportedAt = new Date();
	const values = {
		target: report.target,
		boardId: report.boardId,
		entryIds: report.entryIds,
		loadedAt: report.loadedAt,
		reportedAt
	};
	await database().batch([
		database()
			.insert(outputPresence)
			.values({ id: report.outputId, ...values })
			.onConflictDoUpdate({ target: outputPresence.id, set: values }),
		database()
			.delete(outputPresence)
			.where(lt(outputPresence.reportedAt, new Date(reportedAt.getTime() - PRESENCE_RETENTION_MS)))
	]);
}

/** Forgets an output page that has closed. */
export async function removeOutputPresence(outputId: string): Promise<void> {
	await database().delete(outputPresence).where(eq(outputPresence.id, outputId));
}

/**
 * The output pages open now, most recently loaded first, each with the entries
 * in its cells. An entry removed since the last report is left out.
 */
export async function listActiveOutputs(): Promise<ActiveOutputRecord[]> {
	const presences = await database()
		.select()
		.from(outputPresence)
		.where(gt(outputPresence.reportedAt, new Date(Date.now() - PRESENCE_EXPIRY_MS)));
	presences.sort((left, right) => right.loadedAt.getTime() - left.loadedAt.getTime());

	const boardIds = [
		...new Set(presences.flatMap((presence) => (presence.boardId ? [presence.boardId] : [])))
	];
	const boards = new Map(
		(
			await Promise.all(
				identifierBatches(boardIds).map((batch) =>
					database().select().from(board).where(inArray(board.id, batch))
				)
			)
		)
			.flat()
			.map((row) => [row.id, row])
	);
	// Only approved entries, as the output itself sees them; see `boardForTarget`.
	const runningOrders = new Map<string, BoardEntryRecord[]>();
	for (const boardId of boards.keys()) {
		const entries = await listEntries(boardId);
		runningOrders.set(
			boardId,
			entries.filter((entry) => entry.post.reviewState === 'approved')
		);
	}

	return presences.map(({ boardId, entryIds, ...presence }) => {
		const runningOrder = (boardId && runningOrders.get(boardId)) || [];
		const byId = new Map(runningOrder.map((entry) => [entry.id, entry]));
		return {
			...presence,
			board: (boardId && boards.get(boardId)) || null,
			entries: entryIds.flatMap((id) => byId.get(id) ?? []),
			runningOrder
		};
	});
}
