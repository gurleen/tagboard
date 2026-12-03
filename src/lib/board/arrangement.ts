/**
 * How an adaptive board divides the posts on screen into rows.
 *
 * A fixed grid leaves empty cells whenever there are fewer posts than cells. An
 * adaptive board treats its column and row counts as maximums instead, and
 * arranges the posts so every row is full width:
 *
 * - It uses as few rows as hold the posts, and divides the posts as evenly as
 *   possible between them, larger rows first, so five posts on a three-column
 *   board are three over two. Each row's posts share its width.
 * - No post is laid out wider than one of `minimumColumnCount` columns. A row
 *   with fewer posts than that is centred, which is the only time an adaptive
 *   board shows empty space.
 */

/** The limits an adaptive grid is arranged within. */
export type ArrangementLimits = {
	maximumColumnCount: number;
	maximumRowCount: number;
	minimumColumnCount: number;
};

/**
 * The number of posts in each row when `count` posts are on screen, top row
 * first. Empty when there are no posts.
 */
export function rowLengths(count: number, limits: ArrangementLimits): number[] {
	if (count <= 0) return [];
	const maximumColumnCount = Math.max(1, limits.maximumColumnCount);
	const rowCount = Math.min(
		Math.max(1, limits.maximumRowCount),
		Math.ceil(count / maximumColumnCount)
	);

	const base = Math.floor(count / rowCount);
	const remainder = count % rowCount;
	return Array.from({ length: rowCount }, (_, index) => base + (index < remainder ? 1 : 0));
}

/** How many columns a row of `length` posts is laid out across. */
export function rowColumnCount(length: number, limits: ArrangementLimits): number {
	return Math.max(length, Math.min(limits.minimumColumnCount, limits.maximumColumnCount), 1);
}

/** Splits the posts on screen into rows of the given lengths. */
export function splitIntoRows<T>(items: T[], lengths: number[]): T[][] {
	const rows: T[][] = [];
	let offset = 0;
	for (const length of lengths) {
		rows.push(items.slice(offset, offset + length));
		offset += length;
	}
	return rows;
}
