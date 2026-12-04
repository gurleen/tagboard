import { relations, sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core';

/**
 * Columns every table carries. Timestamps are stored as millisecond epoch
 * integers, which SQLite orders correctly and Drizzle hands back as `Date`.
 */
const identifier = () =>
	text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID());

const createdAt = () =>
	integer('created_at', { mode: 'timestamp_ms' })
		.notNull()
		.$defaultFn(() => new Date());

const updatedAt = () =>
	integer('updated_at', { mode: 'timestamp_ms' })
		.notNull()
		.$defaultFn(() => new Date())
		.$onUpdateFn(() => new Date());

/** Networks a post can come from. `manual` covers operator-composed content. */
export const PLATFORMS = ['x', 'instagram', 'manual'] as const;
export type Platform = (typeof PLATFORMS)[number];

/**
 * How a post entered the system.
 *
 * `upload` is a photo sent from the public submission page, `/submit`.
 *
 * `search` is reserved for the saved-search fetcher that is not built yet; no
 * code produces it today, but the value exists so adding the feature does not
 * require a migration of the enum.
 */
export const POST_ORIGINS = ['url', 'manual', 'upload', 'search'] as const;
export type PostOrigin = (typeof POST_ORIGINS)[number];

/**
 * Progress of the resolver that turns a pasted permalink into a full post.
 * Operator-composed posts are `complete` from the moment they are saved.
 */
export const RESOLUTION_STATES = ['pending', 'resolving', 'complete', 'failed'] as const;
export type ResolutionState = (typeof RESOLUTION_STATES)[number];

/** Moderation verdict. Only `approved` posts are eligible for a board. */
export const REVIEW_STATES = ['pending', 'approved', 'rejected', 'archived'] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];

/**
 * A single piece of social content, from pasted permalink or operator entry.
 *
 * Rows are never deleted as part of the moderation flow — a rejected post stays
 * so the same permalink pasted twice is recognised rather than re-reviewed.
 */
export const post = sqliteTable(
	'post',
	{
		id: identifier(),

		platform: text('platform', { enum: PLATFORMS }).notNull(),
		origin: text('origin', { enum: POST_ORIGINS }).notNull(),

		/** Native identifier on the platform. Absent for operator-composed posts. */
		platformPostId: text('platform_post_id'),
		/** Canonical URL of the post, as pasted or as reported by the fetcher. */
		permalink: text('permalink'),

		authorName: text('author_name').notNull(),
		authorHandle: text('author_handle'),
		authorProfileUrl: text('author_profile_url'),
		authorVerified: integer('author_verified', { mode: 'boolean' }).notNull().default(false),

		body: text('body').notNull().default(''),
		language: text('language'),
		/** When the post was published on the platform, not when it was ingested. */
		postedAt: integer('posted_at', { mode: 'timestamp_ms' }),

		likeCount: integer('like_count'),
		repostCount: integer('repost_count'),
		replyCount: integer('reply_count'),

		resolutionState: text('resolution_state', { enum: RESOLUTION_STATES })
			.notNull()
			.default('pending'),
		/** Message from the last failed resolution attempt, for the operator to read. */
		resolutionError: text('resolution_error'),
		/** Verbatim fetcher response, kept so a schema change can backfill from it. */
		rawPayload: text('raw_payload', { mode: 'json' }).$type<Record<string, unknown>>(),

		reviewState: text('review_state', { enum: REVIEW_STATES }).notNull().default('pending'),
		reviewedAt: integer('reviewed_at', { mode: 'timestamp_ms' }),
		reviewNote: text('review_note'),

		/** Leaves the post's text off every output, for a caption not fit to air. */
		bodyHidden: integer('body_hidden', { mode: 'boolean' }).notNull().default(false),
		/** Leaves the author's name, handle and avatar off every output. */
		authorHidden: integer('author_hidden', { mode: 'boolean' }).notNull().default(false),

		/** Operator flag marking a post worth returning to; independent of review. */
		starred: integer('starred', { mode: 'boolean' }).notNull().default(false),

		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(table) => [
		// A permalink pasted twice must land on the existing row rather than a
		// duplicate. Operator-composed posts have no platform id, and SQLite
		// treats each NULL as distinct, so they are exempt from this constraint.
		unique('post_platform_identity').on(table.platform, table.platformPostId),
		index('post_review_state_index').on(table.reviewState, table.createdAt),
		index('post_platform_index').on(table.platform),
		index('post_resolution_state_index').on(table.resolutionState)
	]
);

/** What an asset is used for within its post. */
export const MEDIA_ROLES = ['avatar', 'attachment'] as const;
export type MediaRole = (typeof MEDIA_ROLES)[number];

export const MEDIA_KINDS = ['image', 'animation', 'video'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/** Progress of the local download for one asset. */
export const CACHE_STATES = ['pending', 'downloading', 'cached', 'failed'] as const;
export type CacheState = (typeof CACHE_STATES)[number];

/**
 * An image or video belonging to a post, mirrored into the local media cache.
 *
 * `cachedPath` is the object's key in the `MEDIA` R2 bucket, served at
 * `/media/{cachedPath}`. Nothing on the output loads from `sourceUrl` — CDN links
 * expire and their latency is not acceptable on air.
 */
export const media = sqliteTable(
	'media',
	{
		id: identifier(),
		postId: text('post_id')
			.notNull()
			.references(() => post.id, { onDelete: 'cascade' }),

		role: text('role', { enum: MEDIA_ROLES }).notNull().default('attachment'),
		kind: text('kind', { enum: MEDIA_KINDS }).notNull().default('image'),
		/** Display order among a post's attachments, ascending. */
		position: integer('position').notNull().default(0),

		sourceUrl: text('source_url').notNull(),
		cachedPath: text('cached_path'),
		cacheState: text('cache_state', { enum: CACHE_STATES }).notNull().default('pending'),
		cacheError: text('cache_error'),

		byteLength: integer('byte_length'),
		contentType: text('content_type'),
		width: integer('width'),
		height: integer('height'),
		durationMs: integer('duration_ms'),
		/** Alternative text carried through from the platform, for accessibility. */
		description: text('description'),

		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(table) => [
		index('media_post_index').on(table.postId, table.role, table.position),
		index('media_cache_state_index').on(table.cacheState)
	]
);

/** Arrangement the output renders. */
export const BOARD_LAYOUTS = ['grid', 'carousel', 'single'] as const;
export type BoardLayout = (typeof BOARD_LAYOUTS)[number];

/**
 * How a post leaves its cell and the next one arrives. `fade` is a crossfade and
 * `none` a cut; `$lib/board/transitions` draws each.
 */
export const BOARD_TRANSITIONS = ['fade', 'slide', 'wipe', 'zoom', 'flip', 'none'] as const;
export type BoardTransition = (typeof BOARD_TRANSITIONS)[number];

/**
 * Where the output draws the QR code that links to the public submission page,
 * or `hidden` to leave it off.
 */
export const SUBMISSION_CODE_POSITIONS = [
	'hidden',
	'top-left',
	'top-right',
	'bottom-left',
	'bottom-right'
] as const;
export type SubmissionCodePosition = (typeof SUBMISSION_CODE_POSITIONS)[number];

/** How large the output draws the submission QR code. */
export const SUBMISSION_CODE_SIZES = ['small', 'medium', 'large', 'extra-large'] as const;
export type SubmissionCodeSize = (typeof SUBMISSION_CODE_SIZES)[number];

/** Visual settings for a board, stored as one JSON column rather than a wide row. */
export type BoardTheme = {
	backgroundColor: string;
	surfaceColor: string;
	textColor: string;
	accentColor: string;
	fontFamily: string;
	/** Multiplier applied to every type size, for tuning legibility at distance. */
	textScale: number;
	cornerRadiusPx: number;
	/** Optional full-bleed background image, as a media cache relative path. */
	backgroundImagePath?: string;
};

export const DEFAULT_BOARD_THEME: BoardTheme = {
	backgroundColor: '#0b0f14',
	surfaceColor: '#161c24',
	textColor: '#f6f7f9',
	accentColor: '#4c90f0',
	fontFamily: 'IBM Plex Sans Variable',
	textScale: 1,
	cornerRadiusPx: 8
};

/**
 * A configured video board output: its grid shape, rotation timing and styling.
 *
 * Several boards may exist so the operator can prepare a look for a later segment
 * while another is on air; exactly one row carries `isLive`.
 */
export const board = sqliteTable(
	'board',
	{
		id: identifier(),
		name: text('name').notNull(),
		description: text('description'),

		layout: text('layout', { enum: BOARD_LAYOUTS }).notNull().default('grid'),
		columnCount: integer('column_count').notNull().default(3),
		rowCount: integer('row_count').notNull().default(2),

		/**
		 * Treats the column and row counts as maximums and fits the grid to the posts
		 * on screen: a row with fewer posts stretches them across the width rather
		 * than leaving empty cells. See `$lib/board/arrangement`.
		 */
		adaptiveGrid: integer('adaptive_grid', { mode: 'boolean' }).notNull().default(false),
		/**
		 * Fewest posts an adaptive row is laid out for, which caps how wide one post
		 * can grow. A row with fewer posts than this is centred instead.
		 */
		minimumColumnCount: integer('minimum_column_count').notNull().default(1),

		/** Time between swaps: every interval, the post up longest gives way to the next. */
		rotationIntervalMs: integer('rotation_interval_ms').notNull().default(8000),
		transition: text('transition', { enum: BOARD_TRANSITIONS }).notNull().default('fade'),
		transitionDurationMs: integer('transition_duration_ms').notNull().default(600),

		showMetrics: integer('show_metrics', { mode: 'boolean' }).notNull().default(false),
		showTimestamp: integer('show_timestamp', { mode: 'boolean' }).notNull().default(true),
		showPlatformBadge: integer('show_platform_badge', { mode: 'boolean' }).notNull().default(true),
		showBody: integer('show_body', { mode: 'boolean' }).notNull().default(true),
		showAuthor: integer('show_author', { mode: 'boolean' }).notNull().default(true),

		/** Corner of the output that carries the submission QR code. */
		submissionCodePosition: text('submission_code_position', { enum: SUBMISSION_CODE_POSITIONS })
			.notNull()
			.default('hidden'),
		submissionCodeSize: text('submission_code_size', { enum: SUBMISSION_CODE_SIZES })
			.notNull()
			.default('medium'),

		theme: text('theme', { mode: 'json' })
			.$type<BoardTheme>()
			.notNull()
			.$defaultFn(() => DEFAULT_BOARD_THEME),

		/** True on the one board the on-air output is currently rendering. */
		isLive: integer('is_live', { mode: 'boolean' }).notNull().default(false),

		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(table) => [index('board_is_live_index').on(table.isLive)]
);

/**
 * An approved post placed on a board, in the operator's chosen order.
 *
 * Membership is explicit rather than derived from the review queue so that
 * approving a post does not change what is on air without the operator saying so.
 */
export const boardEntry = sqliteTable(
	'board_entry',
	{
		id: identifier(),
		boardId: text('board_id')
			.notNull()
			.references(() => board.id, { onDelete: 'cascade' }),
		postId: text('post_id')
			.notNull()
			.references(() => post.id, { onDelete: 'cascade' }),

		/** Sort key within the board, ascending. Gaps are expected after reordering. */
		position: integer('position').notNull().default(0),
		/** Pinned entries hold a cell instead of rotating out. */
		pinned: integer('pinned', { mode: 'boolean' }).notNull().default(false),

		/** Last time an output displayed this entry, for rotation fairness. */
		lastAiredAt: integer('last_aired_at', { mode: 'timestamp_ms' }),
		airCount: integer('air_count').notNull().default(0),

		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(table) => [
		unique('board_entry_membership').on(table.boardId, table.postId),
		index('board_entry_order_index').on(table.boardId, table.position)
	]
);

/**
 * What each open output page last reported showing, so the panel can mirror it.
 *
 * Every output page runs its own rotation in the browser, so the server cannot
 * work out what is on a screen; the page says so instead, whenever its cells
 * change and on a keepalive. A row is one page load, identified by an identifier
 * the page generates and keeps across reloads of the same tab. Rows that stop
 * reporting are left out of the panel's view and pruned later.
 */
export const outputPresence = sqliteTable(
	'output_presence',
	{
		/** Generated by the output page, not by the database. */
		id: text('id').primaryKey(),
		/** The target the page was opened with: `live`, or a board identifier. */
		target: text('target').notNull(),
		/** The board the page is showing, or `null` when it shows none. */
		boardId: text('board_id'),
		/** The entries in its cells, in cell order, pinned entries first. */
		entryIds: text('entry_ids', { mode: 'json' }).$type<string[]>().notNull(),
		/** When the page was loaded, which changes when it is reloaded. */
		loadedAt: integer('loaded_at', { mode: 'timestamp_ms' }).notNull(),
		reportedAt: integer('reported_at', { mode: 'timestamp_ms' }).notNull()
	},
	(table) => [index('output_presence_reported_at_index').on(table.reportedAt)]
);

/*
 * Operator accounts, managed by Better Auth; see `$lib/server/authentication`.
 *
 * The tables, their names and their fields are the ones Better Auth's Drizzle
 * adapter expects, with the admin plugin's additions. Better Auth writes every
 * row; the application only reads `user` to list operators.
 */

/** A person who can sign in to the control panel. */
export const user = sqliteTable('user', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
	image: text('image'),
	/** Admin plugin: every operator is an `admin`, able to manage the others. */
	role: text('role'),
	banned: integer('banned', { mode: 'boolean' }).default(false),
	banReason: text('ban_reason'),
	banExpires: integer('ban_expires', { mode: 'timestamp_ms' }),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

/** A signed-in browser, identified by the token in its session cookie. */
export const session = sqliteTable(
	'session',
	{
		id: text('id').primaryKey(),
		token: text('token').notNull().unique(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		/** Admin plugin: the administrator acting as this user, if any. */
		impersonatedBy: text('impersonated_by'),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(table) => [index('session_user_index').on(table.userId)]
);

/** A way to sign in as a user; for email and password, it holds the password hash. */
export const account = sqliteTable(
	'account',
	{
		id: text('id').primaryKey(),
		accountId: text('account_id').notNull(),
		providerId: text('provider_id').notNull(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		accessToken: text('access_token'),
		refreshToken: text('refresh_token'),
		idToken: text('id_token'),
		accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
		refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
		scope: text('scope'),
		password: text('password'),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(table) => [index('account_user_index').on(table.userId)]
);

/** Single-use tokens, such as the one in a password reset link. */
export const verification = sqliteTable(
	'verification',
	{
		id: text('id').primaryKey(),
		identifier: text('identifier').notNull(),
		value: text('value').notNull(),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
	},
	(table) => [index('verification_identifier_index').on(table.identifier)]
);

/**
 * Request counts for Better Auth's rate limiter. Kept in the database rather
 * than in memory, which a Worker does not share between its instances.
 */
export const rateLimit = sqliteTable('rate_limit', {
	id: text('id').primaryKey(),
	key: text('key').notNull().unique(),
	count: integer('count').notNull(),
	lastRequest: integer('last_request').notNull()
});

/**
 * Application settings that are not per-board: window placement, cache limits,
 * credentials for whichever fetcher is eventually wired up.
 */
export const setting = sqliteTable('setting', {
	key: text('key').primaryKey(),
	value: text('value', { mode: 'json' }).$type<unknown>(),
	updatedAt: updatedAt()
});

export const postRelations = relations(post, ({ many }) => ({
	media: many(media),
	boardEntries: many(boardEntry)
}));

export const mediaRelations = relations(media, ({ one }) => ({
	post: one(post, { fields: [media.postId], references: [post.id] })
}));

export const boardRelations = relations(board, ({ many }) => ({
	entries: many(boardEntry)
}));

export const boardEntryRelations = relations(boardEntry, ({ one }) => ({
	board: one(board, { fields: [boardEntry.boardId], references: [board.id] }),
	post: one(post, { fields: [boardEntry.postId], references: [post.id] })
}));

/** Convenience alias used when seeding `updated_at` from raw SQL. */
export const now = sql`(unixepoch() * 1000)`;

export type Post = typeof post.$inferSelect;
export type NewPost = typeof post.$inferInsert;
export type Media = typeof media.$inferSelect;
export type NewMedia = typeof media.$inferInsert;
export type Board = typeof board.$inferSelect;
export type OutputPresence = typeof outputPresence.$inferSelect;
export type User = typeof user.$inferSelect;
export type NewBoard = typeof board.$inferInsert;
export type BoardEntry = typeof boardEntry.$inferSelect;
export type NewBoardEntry = typeof boardEntry.$inferInsert;
export type Setting = typeof setting.$inferSelect;
