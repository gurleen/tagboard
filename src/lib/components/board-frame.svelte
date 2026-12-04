<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { BoardTheme } from '$lib/database/schema';

	/**
	 * The themed surface an output is drawn on: the board's colours, font and
	 * corner radius as custom properties, which everything inside reads.
	 *
	 * Text is sized against the width of the nearest size container, or against
	 * the viewport when there is none. The output fills the viewport and so sizes
	 * against the screen; the panel's on-air view wraps it in a container and gets
	 * the same proportions at a fraction of the size.
	 */
	let { theme, children }: { theme: BoardTheme; children: Snippet } = $props();
</script>

<div
	class="board"
	style:--board-background={theme.backgroundColor}
	style:--board-surface={theme.surfaceColor}
	style:--board-text={theme.textColor}
	style:--board-accent={theme.accentColor}
	style:--board-radius="{theme.cornerRadiusPx}px"
	style:font-family="{theme.fontFamily}, system-ui, sans-serif"
	style:font-size="{0.9 * theme.textScale}cqw"
>
	{@render children()}
</div>

<style>
	.board {
		position: relative;
		width: 100%;
		height: 100%;
		box-sizing: border-box;
		padding: 1.2em;
		overflow: hidden;
		background: var(--board-background);
		color: var(--board-text);
	}
</style>
