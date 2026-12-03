import { cubicInOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import type { BoardTransition } from '$lib/database/schema';

/**
 * How a post leaves its cell and the next one arrives, for each board
 * transition. The outgoing and incoming posts overlap in the cell while it
 * runs, so each style is written as a matched pair: the outgoing half and the
 * incoming half meet at the same point at every moment.
 *
 * Svelte runs an incoming transition with `t` from 0 to 1 and an outgoing one
 * from 1 to 0, so in both directions `t` is how much of the post is showing.
 */

/** What the operator sees in the board editor for each transition. */
export const TRANSITION_LABELS: Record<BoardTransition, string> = {
	fade: 'Crossfade',
	slide: 'Slide',
	wipe: 'Wipe',
	zoom: 'Zoom',
	flip: 'Flip',
	none: 'Cut'
};

export type SwapParameters = { kind: BoardTransition; duration: number };

/** One half of a swap; Svelte calls it with the direction it is running in. */
export function swap(
	_node: Element,
	{ kind, duration }: SwapParameters,
	options?: { direction?: 'in' | 'out' | 'both' }
): TransitionConfig {
	const incoming = options?.direction !== 'out';
	const hidden = (t: number) => (1 - t) * 100;

	switch (kind) {
		case 'fade':
			return { duration, easing: cubicInOut, css: (t) => `opacity: ${t}` };

		case 'slide':
			// The new post pushes in from the right as the old one leaves to the left.
			return {
				duration,
				easing: cubicInOut,
				css: (t) => `transform: translateX(${incoming ? hidden(t) : -hidden(t)}%)`
			};

		case 'wipe':
			// A vertical edge sweeps left to right: the new post is revealed behind it
			// and the old one is cut away in front of it.
			return {
				duration,
				easing: cubicInOut,
				css: (t) =>
					incoming
						? `clip-path: inset(0 ${hidden(t)}% 0 0)`
						: `clip-path: inset(0 0 0 ${hidden(t)}%)`
			};

		case 'zoom':
			return {
				duration,
				easing: cubicInOut,
				css: (t) =>
					`opacity: ${t}; transform: scale(${incoming ? 0.85 + 0.15 * t : 1 + 0.1 * (1 - t)})`
			};

		case 'flip':
			// The old post turns edge-on, then the new one turns in from the other side.
			return {
				delay: incoming ? duration / 2 : 0,
				duration: duration / 2,
				easing: cubicInOut,
				css: (t) =>
					`transform: perspective(80em) rotateY(${(incoming ? -90 : 90) * (1 - t)}deg); opacity: ${t > 0.02 ? 1 : 0}`
			};

		case 'none':
			return { duration: 0 };
	}
}
