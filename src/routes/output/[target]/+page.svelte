<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import BoardFrame from '$lib/components/board-frame.svelte';
	import BoardStage from '$lib/components/board-stage.svelte';
	import SubmissionCode from '$lib/components/submission-code.svelte';
	import {
		LIVE_OUTPUT_TARGET,
		PRESENCE_KEEPALIVE_INTERVAL_MS,
		readOutputState,
		recordOutputAired,
		reportOutputClosed,
		reportOutputPresence
	} from '$lib/board/output';
	import {
		advanceRotation,
		cellContents,
		INITIAL_ROTATION_POSITION,
		rotates,
		type RotationPosition
	} from '$lib/board/rotation';
	import { pageSize, type BoardRecord } from '$lib/database/records';
	import { DEFAULT_BOARD_THEME, type BoardTheme } from '$lib/database/schema';

	/**
	 * How often the output re-reads its board.
	 *
	 * The control panel and the output are separate pages — usually on separate
	 * machines, the output inside an OBS browser source — over one database, so the
	 * output polls rather than being pushed to: an operator's edit shows up within
	 * this interval without any channel between the two.
	 */
	const REVISION_POLL_INTERVAL_MS = 3000;

	/** `live`, or a board identifier; see `$lib/board/output`. */
	const target = page.params.target!;
	const key = page.url.searchParams.get('key') ?? '';

	/**
	 * Identifies this output to the panel's on-air view. Kept in session storage
	 * so a reload of the same tab or browser source reports as the same output
	 * rather than as a second one.
	 */
	const outputId = readOutputId();
	const loadedAt = Date.now();

	let record = $state<BoardRecord | null>(null);
	/** Set when the board draws a submission QR code and submissions are open. */
	let submissionKey = $state<string | null>(null);
	/**
	 * False until the first poll answers, so a source coming up in OBS shows the
	 * bare background rather than flashing a standby message.
	 */
	let loaded = $state(false);
	/** Set when the server refuses the key, so the wall says why it went blank. */
	let refused = $state(false);
	/** Where the rotation stands; see `$lib/board/rotation`. */
	let rotation = $state<RotationPosition>(INITIAL_ROTATION_POSITION);
	let signature = '';
	/**
	 * Polls are numbered as they start, and an answer older than one already
	 * applied is dropped: a slow response from before an edit must not land after
	 * a newer one and put a removed post back on the wall.
	 */
	let pollsStarted = 0;
	let latestAppliedPoll = 0;
	/** The reload request in force when this page loaded; `undefined` until the first poll. */
	let reloadRequestedAt: number | null | undefined;

	const theme = $derived<BoardTheme>({ ...DEFAULT_BOARD_THEME, ...(record?.theme ?? {}) });

	const pinnedEntries = $derived(record?.entries.filter((entry) => entry.pinned) ?? []);
	const rotatingEntries = $derived(record?.entries.filter((entry) => !entry.pinned) ?? []);

	/** Cells left for rotating posts once the pinned ones have taken theirs. */
	const rotatingSlotCount = $derived(
		record ? Math.max(0, pageSize(record) - pinnedEntries.length) : 0
	);

	const rotating = $derived(rotates(rotatingEntries.length, rotatingSlotCount));

	/** The post in each cell, pinned posts first. */
	const visibleEntries = $derived.by(() => {
		if (!record) return [];
		if (rotatingSlotCount === 0) return pinnedEntries.slice(0, pageSize(record));
		return [...pinnedEntries, ...cellContents(rotatingEntries, rotatingSlotCount, rotation)];
	});

	/**
	 * Reloads the board, replacing the local copy only when something the output
	 * actually renders has changed. Holding the same object keeps tiles from being
	 * torn down and their media reloaded on every poll.
	 *
	 * A poll that cannot reach the server changes nothing: a network blip must not
	 * blank the wall.
	 */
	async function poll() {
		const sequence = ++pollsStarted;
		const state = await readOutputState(target, key);
		if (sequence < latestAppliedPoll || state.status === 'unavailable') return;
		latestAppliedPoll = sequence;

		if (state.status === 'ready') {
			if (reloadRequestedAt === undefined) reloadRequestedAt = state.reloadRequestedAt;
			else if (state.reloadRequestedAt !== reloadRequestedAt) {
				location.reload();
				return;
			}
		}

		loaded = true;
		refused = state.status === 'refused';
		submissionKey = state.status === 'ready' ? state.submissionKey : null;
		const next = state.status === 'ready' ? state.record : null;
		const nextSignature = describe(next);
		if (nextSignature === signature) return;

		// The rotation keeps its counters rather than starting over, so the wall
		// carries on from roughly where it was. Posts after a removed one in the
		// running order do move up a cell.
		signature = nextSignature;
		record = next;
		markAired(visibleEntries.map((entry) => entry.id));
	}

	/** A compact description of everything on screen, used to detect real changes. */
	function describe(candidate: BoardRecord | null): string {
		if (!candidate) return '';
		return JSON.stringify({
			id: candidate.id,
			updatedAt: candidate.updatedAt,
			entries: candidate.entries.map((entry) => [
				entry.id,
				entry.position,
				entry.pinned,
				entry.post.updatedAt,
				// Media finishes caching after a post is written, without touching the
				// post row; an asset arriving is a change worth re-rendering for.
				entry.post.media.map((asset) => asset.cacheState)
			])
		});
	}

	/** Counts posts as aired. Failures here must never stop the rotation. */
	function markAired(entryIds: string[]) {
		if (entryIds.length === 0) return;
		recordOutputAired(target, key, entryIds).catch(() => {});
	}

	/** Tells the panel what is on this output. Failures here must never stop the rotation. */
	function reportPresence() {
		if (!loaded || refused) return;
		reportOutputPresence(target, key, {
			outputId,
			boardId: record?.id ?? null,
			entryIds: visibleEntries.map((entry) => entry.id),
			loadedAt
		}).catch(() => {});
	}

	/** Swaps the post that has been up longest for the next one in the running order. */
	function advance() {
		if (!rotating) return;
		const next = advanceRotation(rotation, rotatingEntries.length, rotatingSlotCount);
		rotation = next.position;
		const arrived = visibleEntries[pinnedEntries.length + next.changedCell];
		if (arrived) markAired([arrived.id]);
	}

	function readOutputId(): string {
		const storageKey = `tagboard-output-${target}`;
		try {
			const stored = sessionStorage.getItem(storageKey);
			if (stored) return stored;
			const generated = crypto.randomUUID();
			sessionStorage.setItem(storageKey, generated);
			return generated;
		} catch {
			return crypto.randomUUID();
		}
	}

	onMount(() => {
		poll();
		const pollTimer = setInterval(poll, REVISION_POLL_INTERVAL_MS);
		const keepaliveTimer = setInterval(reportPresence, PRESENCE_KEEPALIVE_INTERVAL_MS);
		const close = () => reportOutputClosed(target, key, outputId);
		addEventListener('pagehide', close);
		return () => {
			clearInterval(pollTimer);
			clearInterval(keepaliveTimer);
			removeEventListener('pagehide', close);
		};
	});

	$effect(() => {
		const interval = record?.rotationIntervalMs ?? 0;
		if (interval <= 0 || !rotating) return;
		const timer = setInterval(advance, interval);
		return () => clearInterval(timer);
	});

	// Reports as soon as the cells change, so the panel's view follows each swap.
	$effect(() => {
		visibleEntries.map((entry) => entry.id).join();
		reportPresence();
	});
</script>

<svelte:head>
	<title>Tagboard Output</title>
</svelte:head>

<main>
	<BoardFrame {theme}>
		{#if !loaded}
			<!-- Nothing until the first poll answers. -->
		{:else if refused}
			<div class="standby">
				<div class="standby-mark">Tagboard</div>
				<div class="standby-note">
					This output URL has expired. Copy a new one from the control panel.
				</div>
			</div>
		{:else if !record}
			<div class="standby">
				<div class="standby-mark">Tagboard</div>
				<div class="standby-note">
					{target === LIVE_OUTPUT_TARGET ? 'No board is on air.' : 'This board no longer exists.'}
				</div>
			</div>
		{:else if visibleEntries.length === 0}
			<div class="standby">
				<div class="standby-mark">{record.name}</div>
				<div class="standby-note">This board has no posts yet.</div>
			</div>
		{:else}
			<BoardStage board={record} entries={visibleEntries} />
		{/if}

		{#if record && submissionKey && record.submissionCodePosition !== 'hidden'}
			<SubmissionCode
				position={record.submissionCodePosition}
				size={record.submissionCodeSize}
				{submissionKey}
			/>
		{/if}
	</BoardFrame>
</main>

<style>
	:global(html),
	:global(body) {
		overflow: hidden;
		height: 100%;
	}

	main {
		width: 100vw;
		height: 100vh;
	}

	.standby {
		display: flex;
		height: 100%;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
	}

	.standby-mark {
		font-size: 3em;
		font-weight: 600;
		letter-spacing: 0.02em;
	}

	.standby-note {
		font-size: 1.1em;
		opacity: 0.55;
	}
</style>
