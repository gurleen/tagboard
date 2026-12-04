<script lang="ts">
	import BoardPostTile from '$lib/components/board-post-tile.svelte';
	import {
		rowColumnCount,
		rowLengths,
		splitIntoRows,
		type ArrangementLimits
	} from '$lib/board/arrangement';
	import { swap, type SwapParameters } from '$lib/board/transitions';
	import type { BoardEntryRecord } from '$lib/database/records';
	import type { Board } from '$lib/database/schema';

	/**
	 * The posts on a board, one per cell, laid out the way the board is
	 * configured. Drawn inside a `BoardFrame`.
	 *
	 * Cells are keyed by position, not by post, so a cell stays put and only its
	 * contents change: the post leaving and the one arriving overlap inside it for
	 * the length of the board's transition.
	 */
	let { board, entries }: { board: Board; entries: BoardEntryRecord[] } = $props();

	const swapParameters = $derived<SwapParameters>({
		kind: board.transition,
		duration: board.transitionDurationMs
	});

	/** Adaptive arrangement applies to every layout but `single`, which is one post by definition. */
	const adaptive = $derived(board.adaptiveGrid && board.layout !== 'single');

	const columnCount = $derived(board.layout === 'single' ? 1 : Math.max(1, board.columnCount));
	const rowCount = $derived(board.layout === 'grid' ? Math.max(1, board.rowCount) : 1);

	const arrangementLimits = $derived<ArrangementLimits>({
		maximumColumnCount: columnCount,
		maximumRowCount: rowCount,
		minimumColumnCount: board.minimumColumnCount
	});

	/** The posts split into rows, for an adaptive board. */
	const rows = $derived(splitIntoRows(entries, rowLengths(entries.length, arrangementLimits)));
</script>

{#snippet cell(entry: BoardEntryRecord)}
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
		<div class="adaptive grid" style:grid-template-rows="repeat({rows.length}, minmax(0, 1fr))">
			{#each rows as row, rowIndex (rowIndex)}
				<div class="row" style:--row-columns={rowColumnCount(row.length, arrangementLimits)}>
					{#each row as entry, index (index)}
						{@render cell(entry)}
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
			{#each entries as entry, index (index)}
				{@render cell(entry)}
			{/each}
		</div>
	{/if}
</div>

<style>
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
</style>
