/**
 * How an adaptive board divides its posts into pages, and each page into rows.
 *
 * A fixed grid leaves empty cells whenever a page holds fewer posts than it has
 * cells: the last page of a rotation, or a board with fewer posts than one page.
 * An adaptive board treats its column and row counts as maximums instead, and
 * arranges each page so every row is full width:
 *
 * - Posts are spread evenly across pages, so seven posts on a six-cell board
 *   show as four and three, not six and one.
 * - A page uses as few rows as hold its posts, and its posts are divided as
 *   evenly as possible between them, larger rows first, so five posts on a
 *   three-column board are three over two. Each row's posts share its width.
 * - No post is laid out wider than one of `minimumColumnCount` columns. A row
 *   with fewer posts than that is centred, which is the only time an adaptive
 *   board shows empty space.
 */

/** The half-open range of rotating posts one page shows. */
export type PageRange = { start: number; end: number };

/**
 * The rotating posts page `pageIndex` shows when `count` posts are spread evenly
 * over `pageCount` pages. The earlier pages take one more when they do not divide.
 */
export function balancedPageRange(count: number, pageCount: number, pageIndex: number): PageRange {
	const pages = Math.max(1, pageCount);
	const index = ((pageIndex % pages) + pages) % pages;
	const base = Math.floor(count / pages);
	const remainder = count % pages;
	const start = index * base + Math.min(index, remainder);
	return { start, end: start + base + (index < remainder ? 1 : 0) };
}

/** The limits an adaptive page is arranged within. */
export type ArrangementLimits = {
	maximumColumnCount: number;
	maximumRowCount: number;
	minimumColumnCount: number;
};

/**
 * The number of posts in each row of a page holding `count` posts, top row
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

/** Splits a page's posts into rows of the given lengths. */
export function splitIntoRows<T>(items: T[], lengths: number[]): T[][] {
	const rows: T[][] = [];
	let offset = 0;
	for (const length of lengths) {
		rows.push(items.slice(offset, offset + length));
		offset += length;
	}
	return rows;
}
