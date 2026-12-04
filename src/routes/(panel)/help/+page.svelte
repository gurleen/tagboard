<script lang="ts">
	import { resolve } from '$app/paths';
	import { Text } from '$lib/components/ui/text/index.js';
	import { HELP_SECTIONS } from '$lib/help/sections';
</script>

<svelte:head>
	<title>Help · Tagboard</title>
</svelte:head>

<div class="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
	<div>
		<Text class="text-xl font-semibold sm:text-2xl">Help</Text>
	</div>

	<nav aria-label="Contents" class="border border-border p-4">
		<div class="mb-2 text-xs font-semibold text-muted-foreground uppercase">Contents</div>
		<ol class="grid gap-1 text-sm sm:grid-cols-2">
			{#each HELP_SECTIONS as section, index (section.id)}
				<li>
					<a class="text-primary hover:underline" href="#{section.id}">
						{index + 1}. {section.title}
					</a>
				</li>
			{/each}
		</ol>
	</nav>

	<article class="prose prose-sm max-w-none dark:prose-invert">
		<section id="overview">
			<h2>Overview</h2>
			<p>
				Tagboard puts social media posts on a video wall or into OBS, but only the ones you've
				approved. Posts come in from pasted X and Instagram links, from posts you write yourself,
				and from photos the audience sends with their phones.
			</p>
			<p>
				Every new post lands in the <a href={resolve('/')}>Review queue</a>. Once you approve it,
				add it to a <a href={resolve('/boards')}>board</a>, which decides the grid, the timing and
				the look. Then put that board on air, and every output pointed at it picks up the change
				within a few seconds.
			</p>
			<p>
				The step people forget is the board. Approving a post makes it eligible, but it won't appear
				on the wall until it's on the board that's on air.
			</p>
		</section>

		<section id="adding-posts">
			<h2>Adding posts</h2>
			<p>Click <strong>Add post</strong> in the Review queue. The dialog has two tabs.</p>
			<h3>Paste link</h3>
			<p>
				Paste X or Instagram post links, one per line, and Tagboard fetches the author, text and
				media for each. If a link is already in the library, you get the existing post back rather
				than a duplicate.
			</p>
			<p>
				Sometimes a fetch fails. The post is saved anyway, with the error on it, and you can hit
				Retry on it in the queue later. Settings lists which platforms Tagboard can fetch from.
			</p>
			<h3>Compose</h3>
			<p>
				For anything a link can't bring in, write the post yourself. You need an author and the
				text; a handle, an avatar URL and media URLs are optional. It's also the quickest way to put
				your own announcement on the wall.
			</p>
			<h3>Media</h3>
			<p>
				Tagboard copies each post's avatar, photos and video into its own storage after the post is
				added. The wall plays from that copy, so it doesn't slow down when a platform is slow, and
				an image doesn't vanish when its original link expires. While downloads are running, the
				queue shows a Caching badge.
			</p>
		</section>

		<section id="reviewing">
			<h2>Reviewing posts</h2>
			<p>
				The <a href={resolve('/')}>Review queue</a> shows posts waiting for a decision, newest first,
				and the sidebar shows how many there are.
			</p>
			<p>
				<strong>Approve</strong> makes a post eligible for a board, and Approve all does that for
				the whole queue at once. <strong>Reject</strong> keeps it off every board for good. Tagboard keeps
				the rejected post, though, so if someone pastes the same link again you won't have to judge it
				twice.
			</p>
			<p>Star is just a bookmark for you. It doesn't change anything on the wall.</p>
			<p>
				If a post is fine but its caption isn't, use <strong>Hide caption</strong>. Hide name does
				the same for the author's name, handle and avatar, which is handy when someone sends a photo
				without wanting to be credited. Both apply on every board, and the post carries a badge
				while either is on.
			</p>
		</section>

		<section id="library">
			<h2>Library</h2>
			<p>
				The <a href={resolve('/library')}>Library</a> has every post, approved or not. You can search
				by text, author or handle, and filter by review state or platform.
			</p>
			<p>
				This is where approved posts go onto boards. Pick a board at the top of the page, then click
				Add to board on each post you want. A post that isn't approved yet has an Approve button
				there instead.
			</p>
			<p>
				Back to queue sends a post back for another look, and Re-cache media retries downloads that
				failed. Delete removes the post and its stored media permanently. If you only want it off
				the wall, Reject is the better choice, since Tagboard will still recognise the link.
			</p>
		</section>

		<section id="boards">
			<h2>Boards</h2>
			<p>
				A board is one setup for the wall: the posts, their order, the layout and the speed. You can
				keep several ready and switch between them during a show. Create one on the
				<a href={resolve('/boards')}>Boards</a> page, then open it to edit.
			</p>
			<h3>Layout and timing</h3>
			<p>
				The <em>grid</em> layout fills the screen with columns and rows of posts. <em>Carousel</em>
				is a single row, and <em>single</em> shows one post at a time. Posts don't change all at once.
				Every few seconds (you set how many), the post that's been up longest swaps out for the next one
				in line, so the wall changes one tile at a time. The transition is how the swap looks: crossfade,
				slide, wipe, zoom, flip, or a straight cut. If every post fits on screen, nothing swaps.
			</p>
			<p>
				A fixed grid leaves holes when there are fewer posts than cells. Turn on
				<strong>Adaptive grid</strong> to stop that. Columns and rows then become upper limits, posts
				are spread evenly across rows (five posts on a three-column board show as three and two), and
				a short row stretches its posts across the width.
			</p>
			<p>
				A stretched post can get very wide, though. <strong>Minimum posts per row</strong> puts a cap
				on that. A row with fewer posts than the minimum is centred instead, and that's the only time
				an adaptive board leaves empty space.
			</p>
			<h3>Shown on each card</h3>
			<p>
				These switches turn the caption, author name, engagement counts, timestamp and platform
				badge on or off for every post on the board. Hide caption and Hide name on a single post
				still win: if either the board or the post hides something, it stays hidden.
			</p>
			<h3>Running order</h3>
			<p>
				Posts rotate in the order listed here. Move them up and down, or take them off the board. To
				keep a post on screen the whole time, pin it, and the others rotate around it. If you reject
				a post that's on a board, it comes off the wall straight away and shows as
				<em>Off air: not approved</em> here until you approve it again or remove it.
			</p>
		</section>

		<section id="on-air">
			<h2>Going on air</h2>
			<p>
				On the <a href={resolve('/boards')}>Boards</a> page, click <strong>Put on air</strong> on the
				board you want. Only one board is on air at a time, so this replaces whatever was up before. To
				clear the wall entirely, use Output → Take all boards off air.
			</p>
			<h3>Setting up OBS or a wall</h3>
			<p>
				Copy the on-air output URL. It's on the Settings and Boards pages, and under Output → Copy
				on-air output URL. In OBS, add a Browser source, paste the URL, and set the source to the
				wall's resolution, 1920 × 1080 for full HD. Any screen that can show a web page full screen
				works the same way.
			</p>
			<p>
				The on-air URL follows whichever board is on air, so you set OBS up once and switch boards
				from the panel. Each board also has a URL of its own, on its card, that always shows that
				board. It's useful for a second screen, or for checking a board before you put it on air.
			</p>
			<p>
				Outputs check for changes every three seconds. Edits, approvals and board switches show up
				on their own, and if the connection drops, the wall keeps showing what it had.
			</p>
			<h3>Watching the wall</h3>
			<p>
				The <a href={resolve('/on-air')}>On air</a> page shows every output that's open right now, with
				the posts it has on screen, and follows each swap. Each one says when it loaded and when it last
				checked in. An output that stops checking in drops off after half a minute.
			</p>
			<p>
				<strong>Reload outputs</strong> makes every open output reload itself within a few seconds, without
				anyone touching OBS. Use it if a screen looks stuck, or after an update. The wall goes blank for
				a moment while it reloads.
			</p>
		</section>

		<section id="submissions">
			<h2>Public submissions</h2>
			<p>
				People in the room can send you a photo and a caption by scanning a QR code on the wall. To
				show the code, open a board and pick a corner under <strong>Submission code</strong>. You
				can set its size there too; go bigger if people will scan it from far away. Also check that
				Accept submissions is on in Settings, under Public submissions.
			</p>
			<p>
				Submissions arrive in the Review queue with a Submitted badge, and from then on they're
				ordinary posts. Nothing goes on air until you approve it and add it to a board.
			</p>
			<p>
				The phone shrinks each photo before sending it and strips out the location and other details
				cameras attach. Senders can leave their name blank, in which case the post is credited to
				Guest.
			</p>
			<p>
				Turning Accept submissions off hides the code and stops new photos, but keeps the link, so
				you can turn it back on later. If the link has spread further than you'd like, use
				<strong>Replace submission link</strong> instead. Every code scanned before then stops working,
				and the wall shows the new one within a few seconds.
			</p>
		</section>

		<section id="settings">
			<h2>Settings</h2>
			<h3>Operators</h3>
			<p>
				Everyone who uses the panel signs in with their own email and password. To add someone,
				enter their name and email under <strong>Operators</strong> and click
				<strong>Invite</strong>. They get an email with a link to set their password. The link lasts
				three days; if it runs out, click <strong>Send password link</strong> next to their name. Removing
				someone signs them out everywhere straight away.
			</p>
			<p>
				If you forget your password, click <strong>Forgot your password?</strong> on the sign-in page
				and we'll email you a link. Sign out from the bottom of the sidebar.
			</p>
			<h3>Output and submission keys</h3>
			<p>
				OBS can't sign in, so every output URL carries an output key instead. Anyone with the URL
				can watch that output and do nothing else. If a URL leaks, regenerate the key. Every output
				URL issued before stops working, so you'll need to paste the new ones into OBS.
			</p>
			<p>
				The same page lets you open, close or replace the submission link, and shows which platforms
				Tagboard can fetch posts from. Under Media storage you can see how much is stored and how
				many downloads are still outstanding. Download missing media retries all of them.
			</p>
			<p>The sun and moon at the bottom of the sidebar switch the panel between light and dark.</p>
		</section>

		<section id="troubleshooting">
			<h2>Troubleshooting</h2>
			<dl>
				<dt>The output says the URL is not valid.</dt>
				<dd>Someone regenerated the output key. Copy a fresh URL from Settings into OBS.</dd>
				<dt>The output says no board is on air.</dt>
				<dd>Put a board on air from the Boards page.</dd>
				<dt>I approved a post and it isn't on the wall.</dt>
				<dd>
					Approving doesn't add it to a board. Add it from the Library, and make sure that board is
					the one on air.
				</dd>
				<dt>A post shows initials instead of an avatar, or its photo is missing.</dt>
				<dd>
					The media either hasn't downloaded yet or the download failed. Find the post in the
					Library and click Re-cache media.
				</dd>
				<dt>A post is missing its text or author.</dt>
				<dd>
					Check the board's Caption and Author name switches, then check whether the post itself has
					its caption or name hidden.
				</dd>
				<dt>People can't send photos.</dt>
				<dd>
					Make sure Accept submissions is on in Settings and the board on air has a submission code
					in a corner. If you replaced the link, anyone who scanned the old code has to scan again.
				</dd>
			</dl>
		</section>
	</article>
</div>

<style>
	/* Leaves room above a heading reached from a link, so it is not flush with the top. */
	section {
		scroll-margin-top: 1.5rem;
	}
</style>
