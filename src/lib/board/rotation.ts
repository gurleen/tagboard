/**
 * Which rotating post each cell of an output shows.
 *
 * An output does not page through its posts. It shows a window of consecutive
 * posts from the running order, one per cell, and on each tick swaps the post
 * that has been up longest for the next one after the window. Every other cell
 * keeps its post, so the wall changes one cell at a time.
 *
 * Two counters describe the state: `windowStart`, the running-order index of the
 * oldest post on screen, and `oldestCell`, the cell it sits in. A tick advances
 * both by one. Cell `(oldestCell + offset) % cellCount` shows the post at
 * `windowStart + offset`, wrapping around the running order.
 */

/** Where the rotation stands. */
export type RotationPosition = { windowStart: number; oldestCell: number };

/** The first position: the first posts in order, the oldest in the first cell. */
export const INITIAL_ROTATION_POSITION: RotationPosition = { windowStart: 0, oldestCell: 0 };

/** Whether there are more posts than cells, so the rotation has something to swap. */
export function rotates(itemCount: number, cellCount: number): boolean {
	return cellCount > 0 && itemCount > cellCount;
}

/**
 * The post in each cell, in cell order. When every post fits, they are shown in
 * running order and the position is ignored.
 */
export function cellContents<T>(items: T[], cellCount: number, position: RotationPosition): T[] {
	if (!rotates(items.length, cellCount)) return items.slice(0, Math.max(0, cellCount));
	return Array.from({ length: cellCount }, (_, cell) => {
		const offset = (cell - position.oldestCell + cellCount) % cellCount;
		return items[(position.windowStart + offset) % items.length];
	});
}

/**
 * The position after one swap, and the cell whose post changed. Indexes are
 * reduced first, so a running order that shrank since the last tick is handled.
 */
export function advanceRotation(
	position: RotationPosition,
	itemCount: number,
	cellCount: number
): { position: RotationPosition; changedCell: number } {
	const oldestCell = position.oldestCell % cellCount;
	return {
		position: {
			windowStart: (position.windowStart + 1) % itemCount,
			oldestCell: (oldestCell + 1) % cellCount
		},
		changedCell: oldestCell
	};
}
