import { parse } from 'devalue';
import type { BoardRecord } from '$lib/database/records';

/**
 * Bindings to the output endpoints under `/output/[target]`, and the URLs an
 * operator pastes into OBS.
 *
 * An output is addressed either by a board's identifier, which always shows that
 * board, or by {@link LIVE_OUTPUT_TARGET}, which follows whichever board is on
 * air. Every request carries the output key; see `$lib/server/repository/settings`.
 */

/** The output target that follows the board on air. */
export const LIVE_OUTPUT_TARGET = 'live';

/** What the state endpoint answers with. */
export type OutputSnapshot = {
	record: BoardRecord | null;
	/**
	 * The key for the submission QR code, or `null` when the board draws none or
	 * submissions are closed.
	 */
	submissionKey: string | null;
	/**
	 * When the operator last asked outputs to reload, as a millisecond timestamp.
	 * An output reloads when this changes from the value it first saw.
	 */
	reloadRequestedAt: number | null;
};

/** What one poll of an output found. */
export type OutputState =
	| ({ status: 'ready' } & OutputSnapshot)
	/** The key was refused — regenerated since the URL was copied, most likely. */
	| { status: 'refused' }
	/** The server could not be reached or failed; the output keeps what it has. */
	| { status: 'unavailable' };

/** The URL to paste into an OBS browser source. */
export function outputUrl(origin: string, target: string, key: string): string {
	return `${origin}/output/${encodeURIComponent(target)}?key=${encodeURIComponent(key)}`;
}

/** Reads the board an output is showing. */
export async function readOutputState(target: string, key: string): Promise<OutputState> {
	let response: Response;
	try {
		response = await fetch(`${endpoint(target, 'state')}?key=${encodeURIComponent(key)}`, {
			cache: 'no-store'
		});
	} catch {
		return { status: 'unavailable' };
	}

	if (response.status === 403) return { status: 'refused' };
	if (!response.ok) return { status: 'unavailable' };
	return { status: 'ready', ...(parse(await response.text()) as OutputSnapshot) };
}

/** Records that an output has just displayed these entries. */
export async function recordOutputAired(
	target: string,
	key: string,
	entryIds: string[]
): Promise<void> {
	await fetch(`${endpoint(target, 'aired')}?key=${encodeURIComponent(key)}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ entryIds })
	});
}

function endpoint(target: string, name: 'state' | 'aired' | 'presence'): string {
	return `/output/${encodeURIComponent(target)}/${name}`;
}

/** How often an output reports while nothing on it changes. */
export const PRESENCE_KEEPALIVE_INTERVAL_MS = 10_000;

/** What an output reports about itself; see `outputPresence` in the schema. */
export type PresenceReport = {
	outputId: string;
	boardId: string | null;
	entryIds: string[];
	loadedAt: number;
};

/** Tells the server what this output is showing. */
export async function reportOutputPresence(
	target: string,
	key: string,
	report: PresenceReport
): Promise<void> {
	await fetch(`${endpoint(target, 'presence')}?key=${encodeURIComponent(key)}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(report)
	});
}

/**
 * Tells the server this output is closing. Sent as a beacon, which the browser
 * delivers even as the page unloads.
 */
export function reportOutputClosed(target: string, key: string, outputId: string): void {
	navigator.sendBeacon(
		`${endpoint(target, 'presence')}?key=${encodeURIComponent(key)}`,
		new Blob([JSON.stringify({ outputId, closed: true })], { type: 'application/json' })
	);
}
