# Architecture

## One Worker, two audiences

The application is one SvelteKit app, built with `@sveltejs/adapter-cloudflare` into a single
Cloudflare Worker that serves the client assets and runs every server route.

| Audience | Routes                                  | Reached by                       | Guarded by               |
| -------- | --------------------------------------- | -------------------------------- | ------------------------ |
| Operator | `/`, `/library`, `/boards`, `/settings` | A browser                        | Signing in (Better Auth) |
| Output   | `/output/[target]`, `/media/[name]`     | An OBS browser source, or a wall | The output key (`?key=`) |
| Audience | `/submit`                               | A phone, from the wall's QR code | The submission key       |

The route group `(panel)` carries the sidebar and menu bar. `/output` sits outside that group, so an
output loads no panel chrome at all.

### Outputs

An output is a page that renders one board's rotating grid, full-window, for OBS or any other
player that renders a web page. It replaces the separate board window of the desktop application:
OBS decides which display and which scene it lands on, so window placement and fullscreen are no
longer the application's concern.

`[target]` is either `live`, which follows whichever board is on air, or a board's identifier, which
always shows that board whether it is on air or not. Both carry the same output key. The panel shows
the on-air URL in the Board output card, on the Boards and Settings pages, and each board card has a
button that copies its own URL.

The panel and the outputs share one database rather than messaging each other. An output polls
`/output/[target]/state` every three seconds (`REVISION_POLL_INTERVAL_MS` in
`src/routes/output/[target]/+page.svelte`) and replaces what it is rendering only when the content
actually changed, so an operator's edit reaches the wall without a channel between the two and
without tearing down tiles on every poll. A poll that fails changes nothing: a network blip does not
blank the wall. It then reports what it put on screen to `/output/[target]/aired`.

Each output runs its own rotation in the browser, so only the output knows what is in its cells. It
posts them to `/output/[target]/presence` whenever they change and every ten seconds besides, and
sends a closing report as a beacon when the page unloads. The panel's On air page reads these
reports back and draws each open output in miniature with the same `BoardFrame` and `BoardStage`
components the output uses.

The state poll also carries `reloadRequestedAt`, the time the operator last pressed Reload outputs.
An output remembers the value it first saw and reloads itself when it changes, which is how a new
deployment or a stuck browser source is refreshed without anyone touching OBS.

The state is serialised with devalue rather than JSON so timestamps arrive as `Date`, as they do in
the panel.

### Signing in

Operators sign in with an email address and password, through Better Auth
(`$lib/server/authentication.ts`). Better Auth serves its own endpoints under `/api/auth` and keeps
its accounts in the `user`, `session`, `account`, `verification` and `rate_limit` tables.

`hooks.server.ts` is the guard. It hands `/api/auth` requests to Better Auth and lets the public
paths through untouched; any other request needs a session, or a page load is redirected to
`/sign-in` and a remote command is refused with 401.

| Public path | Guarded by                                                       |
| ----------- | ---------------------------------------------------------------- |
| `/output`   | The output key, checked by each endpoint                         |
| `/media`    | Nothing: copies of public posts named by unguessable identifiers |
| `/submit`   | The submission key                                               |
| `/sign-in`  | Nothing: the sign-in, first-account and set-password pages       |

There is no public sign-up. While no operator exists, the sign-in page creates the first one through
`/sign-in/first-operator`, which refuses once any exists. Every later operator is invited from
Settings: the account is created with a random password, and Better Auth's password reset emails
them a link to choose one. The same link is how a forgotten password is reset. Every operator has
the admin plugin's `admin` role and can invite or remove the others.

Mail goes out through Cloudflare Email Service's `send_email` binding (`$lib/server/email.ts`), from
`noreply@dragonstv.io`. The sending domain is onboarded in the dashboard (Compute → Email Service →
Email Sending). Under `vite dev` the binding is simulated and messages are written to
`.wrangler/tmp/email/` instead of sent.

`AUTHENTICATION_SECRET` signs Better Auth's cookies and tokens. It is a Worker secret in production
(`wrangler secret put AUTHENTICATION_SECRET`) and lives in the untracked `.dev.vars` locally.

### Public submissions

`/submit?key=…` is a page anyone can open from the QR code an output draws when its board's
`submission_code_position` names a corner. It sends one photo and a caption to `/submit/upload`,
which writes a post with origin `upload` into the review queue; nothing reaches a board until an
operator approves it. `/submit/status` tells the page beforehand whether the key is good and
submissions are open.

The submission key is separate from the output key: the wall shows it to everyone in the room, so it
must grant nothing but sending a photo. The operator closes submissions, or replaces the key to
revoke every code already scanned, from Settings. An output's state includes the key only while its
board shows the code and submissions are open.

The page scales a photo to at most 2048 pixels on its longest edge and re-encodes it as JPEG before
sending, which keeps uploads small, turns HEIC into something every browser draws, and strips the
photo's metadata, its location included. A GIF is sent as it is. The server does not trust the page:
it enforces the size and length limits in `$lib/submission/endpoints.ts` again, and decides the
image format from the file's leading bytes rather than the type the browser reported, because
`/media` serves the file back under that type. There is no rate limit beyond the key; if one is
needed, a Cloudflare rate-limiting rule on `/submit/upload` is the place for it.

## The panel reaches the server through remote commands

Pages call functions in `src/lib/remote/*.remote.ts`, SvelteKit's experimental remote functions,
enabled in `vite.config.ts`. Each is one `command` per repository function: it validates its
argument with valibot, since anything arriving over the network is untrusted, and hands it on. There
is no logic in them.

Reads are commands too, not `query` functions. The panel loads data imperatively — on mount, and
again after every write — and a client-side `query` is cached by argument: calling it a second time
with the same filter can return the earlier result rather than asking the server again. A command is
never cached, so a reload is always a reload.

A command that throws reaches the client as SvelteKit's `HttpError`, which is not an `Error`.
`describeError` in `$lib/utils` reads the message off either. `handleError` in `hooks.server.ts`
passes an unexpected error's own message through for remote requests, so the operator sees "No post
with id …" rather than "Internal Error"; the public output routes keep the generic message.

## Drizzle over D1

The database is D1, Cloudflare's SQLite, reached through Drizzle's `d1` driver in
`src/lib/server/database.ts`. The binding is read from `platform.env` on the current request,
through `getRequestEvent()`. That works several `await`s deep only because the `nodejs_als`
compatibility flag in `wrangler.jsonc` gives the Worker `AsyncLocalStorage`; do not remove it.

```
page  →  remote command  →  repository  →  drizzle(d1)  →  D1
```

`database().batch()` runs its statements in a single transaction. That is what makes `setLiveBoard`
safe: an output can never observe two live boards, or none, mid-change.

D1 refuses any statement with more than 100 bound parameters. Two consequences run through the
repositories:

- An `IN (…)` list over an arbitrary number of rows is split with `identifierBatches`.
- Rows are inserted one statement apiece, in one batch, rather than in a multi-row insert, which
  binds every column of every row.

Each statement is also a network round trip, so an output's poll reads a board's posts in one query
rather than one per entry.

### Migrations

drizzle-kit generates SQL into `drizzle/`, and Wrangler applies it: `bun run db:migrate:local` for
the database `vite dev` uses, `bun run db:migrate:remote` for the deployed one. Wrangler records what
it has applied in D1's `d1_migrations` table and applies files in filename order, which is why
migrations must be named explicitly rather than left to drizzle-kit's random names.

## Media storage

Posts reference media by URL, but an output never fetches from a platform at air time. After a post
is ingested, `cacheMediaForPost` downloads each asset into the `MEDIA` R2 bucket under the media
row's own identifier, and the row records the object key, byte length and content type. The output
renders only assets whose `cache_state` is `cached`, served out of R2 by `/media/[name]`, which
honours byte ranges so video plays and loops.

A download whose length is declared is streamed into R2 and capped at 256 MiB. One whose length is
not declared has to be read into memory first, because R2 needs a stream's length in advance, and is
capped at 64 MiB to stay well inside a Worker's 128 MB.

Downloads are never awaited on the operator's critical path: the add-post dialog starts them once
the post row is written, so a post appears in the queue immediately and its media fills in behind
it.

## Layers

```
routes/                    pages and endpoints; no queries of their own
lib/remote/                remote commands, one per repository function
lib/server/repository/     every query, grouped by subject (posts, boards, settings)
lib/server/ingestion/      post retrieval from X and Instagram
lib/server/media/          R2 storage
lib/server/database.ts     the Drizzle client
lib/database/              schema, and the record shapes the client and server share
lib/ingestion/             permalink parsing, used on both sides
lib/media/                 media URLs and formatting
lib/board/                 output URLs, the output's endpoint bindings, adaptive arrangement
lib/submission/            the submission page's endpoint bindings and limits
```

Everything under `lib/server` is server-only, and SvelteKit refuses to bundle it into the client.

Repositories read entities and their children with separate queries and group them in memory rather
than joining. This keeps every projection unambiguous, and it is cheap: the working set is a
handful of posts an operator is looking at, not a table scan.

## Front-end shape

`ssr = false` and `prerender = false` in the root layout: the panel and the outputs both render in
the browser, so there is nothing for the server to render ahead of time. SvelteKit's configuration
is inline in `vite.config.ts` — there is no `svelte.config.js`.

## Running locally

`bun run dev` runs Vite, and the adapter gives server code the D1 and R2 bindings through Wrangler's
local platform proxy, stored under `.wrangler/`. `bun run preview` builds and runs the Worker itself
under `wrangler dev`.

Wrangler supports Node.js, not Bun, as its host runtime. With Bun alone, two things fail locally
that work on Cloudflare: `wrangler dev` accepts connections but never answers them, and the platform
proxy cannot return an R2 object's body, so `/media` answers 500 and outputs fall back to initials in
place of avatars. Writes to R2 work. Both are incompatibilities between Bun and Wrangler's local
tooling, not in the application, and running Wrangler under Node.js is expected to avoid them.
