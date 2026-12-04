<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import BoardPostTile from '$lib/components/board-post-tile.svelte';
	import SubmissionCode from '$lib/components/submission-code.svelte';
	import { LIVE_OUTPUT_TARGET, readOutputState, recordOutputAired } from '$lib/board/output';
	import {
		rowColumnCount,
		rowLengths,
		splitIntoRows,
		type ArrangementLimits
	} from '$lib/board/arrangement';
	import {
		advanceRotation,
		cellContents,
		INITIAL_ROTATION_POSITION,
		rotates,
		type RotationPosition
	} from '$lib/board/rotation';
	import { swap, type SwapParameters } from '$lib/board/transitions';
	import { pageSize, type BoardEntryRecord, type BoardRecord } from '$lib/database/records';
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

	const theme = $derived<BoardTheme>({ ...DEFAULT_BOARD_THEME, ...(record?.theme ?? {}) });

	const pinnedEntries = $derived(record?.entries.filter((entry) => entry.pinned) ?? []);
	const rotatingEntries = $derived(record?.entries.filter((entry) => !entry.pinned) ?? []);

	/** Cells left for rotating posts once the pinned ones have taken theirs. */
	const rotatingSlotCount = $derived(
		record ? Math.max(0, pageSize(record) - pinnedEntries.length) : 0
	);

	const rotating = $derived(rotates(rotatingEntries.length, rotatingSlotCount));

	/** Adaptive arrangement applies to every layout but `single`, which is one post by definition. */
	const adaptive = $derived(record ? record.adaptiveGrid && record.layout !== 'single' : false);

	/** The post in each cell, pinned posts first. */
	const visibleEntries = $derived.by(() => {
		if (!record) return [];
		if (rotatingSlotCount === 0) return pinnedEntries.slice(0, pageSize(record));
		return [...pinnedEntries, ...cellContents(rotatingEntries, rotatingSlotCount, rotation)];
	});

	const swapParameters = $derived<SwapParameters>({
		kind: record?.transition ?? 'fade',
		duration: record?.transitionDurationMs ?? 0
	});

	const columnCount = $derived(
		record ? (record.layout === 'single' ? 1 : Math.max(1, record.columnCount)) : 1
	);
	const rowCount = $derived(
		record ? (record.layout === 'grid' ? Math.max(1, record.rowCount) : 1) : 1
	);

	const arrangementLimits = $derived<ArrangementLimits>({
		maximumColumnCount: columnCount,
		maximumRowCount: rowCount,
		minimumColumnCount: record?.minimumColumnCount ?? 1
	});

	/** The current page split into rows, for an adaptive board. */
	const visibleRows = $derived(
		splitIntoRows(visibleEntries, rowLengths(visibleEntries.length, arrangementLimits))
	);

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

	/** Swaps the post that has been up longest for the next one in the running order. */
	function advance() {
		if (!rotating) return;
		const next = advanceRotation(rotation, rotatingEntries.length, rotatingSlotCount);
		rotation = next.position;
		const arrived = visibleEntries[pinnedEntries.length + next.changedCell];
		if (arrived) markAired([arrived.id]);
	}

	onMount(() => {
		poll();
		const timer = setInterval(poll, REVISION_POLL_INTERVAL_MS);
		return () => clearInterval(timer);
	});

	$effect(() => {
		const interval = record?.rotationIntervalMs ?? 0;
		if (interval <= 0 || !rotating) return;
		const timer = setInterval(advance, interval);
		return () => clearInterval(timer);
	});
</script>

<svelte:head>
	<title>Tagboard Output</title>
</svelte:head>

<main
	class="board"
	style:--board-background={theme.backgroundColor}
	style:--board-surface={theme.surfaceColor}
	style:--board-text={theme.textColor}
	style:--board-accent={theme.accentColor}
	style:--board-radius="{theme.cornerRadiusPx}px"
	style:font-family="{theme.fontFamily}, system-ui, sans-serif"
	style:font-size="{0.9 * theme.textScale}vw"
>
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
		<!--
			Cells are keyed by position, not by post, so a cell stays put and only its
			contents change: the post leaving and the one arriving overlap inside it for
			the length of the transition.
		-->
		{#snippet cell(entry: BoardEntryRecord, board: BoardRecord)}
			<div class="cell">
				{#key entry.id}
					<div class="slot" in:swap={swapParameters} out:swap={swapParameters}>
						<BoardPostTile record={entry.post} {board} />
					</div>
				{/key}
			</div>
		{/snippet}

		<div class="stage">
			{#if adaptive}
				<div
					class="adaptive grid"
					style:grid-template-rows="repeat({visibleRows.length}, minmax(0, 1fr))"
				>
					{#each visibleRows as row, rowIndex (rowIndex)}
						<div class="row" style:--row-columns={rowColumnCount(row.length, arrangementLimits)}>
							{#each row as entry, index (index)}
								{@render cell(entry, record)}
							{/each}
						</div>
					{/each}
				</div>
			{:else}
				<div
					class="grid"
					style:grid-template-columns="repeat({columnCount}, minmax(0, 1fr))"
					style:grid-template-rows="repeat({rowCount}, minmax(0, 1fr))"
				>
					{#each visibleEntries as entry, index (index)}
						{@render cell(entry, record)}
					{/each}
				</div>
			{/if}
		</div>
	{/if}

	{#if record && submissionKey && record.submissionCodePosition !== 'hidden'}
		<SubmissionCode
			position={record.submissionCodePosition}
			size={record.submissionCodeSize}
			{submissionKey}
		/>
	{/if}
</main>

<style>
	:global(html),
	:global(body) {
		overflow: hidden;
		height: 100%;
	}

	.board {
		position: relative;
		width: 100vw;
		height: 100vh;
		box-sizing: border-box;
		padding: 1.2em;
		background: var(--board-background);
		color: var(--board-text);
	}

	.stage {
		position: relative;
		height: 100%;
	}

	/*
	 * The grid is laid out against the stage rather than inside its flow. A grid
	 * whose own height is a percentage of a content-sized parent has no definite
	 * height to divide, so its `1fr` rows fall back to sizing themselves to the
	 * tallest post in each one and the last row is pushed off the screen. Taken
	 * out of flow against a stage of known height, the rows divide the screen as
	 * configured.
	 */
	.grid {
		position: absolute;
		display: grid;
		gap: 1em;
		inset: 0;
	}

	/*
	 * A cell is a fixed box the posts swap inside. Each post is drawn at the top of
	 * it at its own height, and the outgoing and incoming posts are stacked over
	 * each other while they swap. Anything that slides or zooms past the edge is
	 * cut off at the cell rather than drawn over its neighbours.
	 */
	.cell {
		position: relative;
		min-width: 0;
		min-height: 0;
		overflow: hidden;
	}

	.slot {
		position: absolute;
		inset: 0;
	}

	/*
	 * An adaptive grid is a column of rows, each as tall as the others. A row's
	 * posts share its width equally, or a `--row-columns` share of it when the row
	 * holds fewer posts than the minimum, centred.
	 */
	.adaptive {
		grid-template-columns: minmax(0, 1fr);
	}

	.row {
		display: flex;
		min-height: 0;
		justify-content: center;
		gap: 1em;
	}

	.row > .cell {
		height: 100%;
		flex: 0 0 calc((100% - (var(--row-columns) - 1) * 1em) / var(--row-columns));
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
