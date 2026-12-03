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
		<Text class="text-sm text-muted-foreground">
			How Tagboard works, from collecting a post to putting it on the wall.
		</Text>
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
				Tagboard collects social media posts, lets you review them, and shows the ones you approve
				on a video wall or in OBS. Work moves through four stages:
			</p>
			<ol>
				<li>
					<strong>Collect.</strong> Paste a link from X or Instagram, write a post yourself, or let the
					audience send photos from their phones.
				</li>
				<li>
					<strong>Review.</strong> Every new post waits in the
					<a href={resolve('/')}>Review queue</a> until you approve or reject it.
				</li>
				<li>
					<strong>Arrange.</strong> Add approved posts to a <a href={resolve('/boards')}>board</a>,
					which sets the grid, timing and look.
				</li>
				<li>
					<strong>Air.</strong> Put a board on air. Every output showing the on-air board picks it up
					within a few seconds.
				</li>
			</ol>
			<p>
				Nothing reaches the wall without your approval, and approving a post does not put it on air
				by itself. It also has to be added to the board that is on air.
			</p>
		</section>

		<section id="adding-posts">
			<h2>Adding posts</h2>
			<p>Choose <strong>Add post</strong> in the Review queue. The dialog has two tabs.</p>
			<h3>Paste link</h3>
			<p>
				Paste one or more X or Instagram post links, one per line. Tagboard retrieves the author,
				text and media for each. A link that is already in the library is not added twice.
			</p>
			<p>
				If retrieval fails, the post is still saved with an error message, and you can choose
				<strong>Retry</strong> on it later. Settings shows which retrieval providers are configured.
			</p>
			<h3>Compose</h3>
			<p>
				Write a post by hand: an author, the text, and optionally a handle, avatar URL and media
				URLs. Use it for a post a provider cannot retrieve, or for your own announcements.
			</p>
			<h3>Media</h3>
			<p>
				Avatars, photos and video are copied into Tagboard's storage after a post is added, so the
				wall never depends on a platform's servers or loses an image when its link expires. A
				<strong>Caching</strong> badge shows while downloads are running.
			</p>
		</section>

		<section id="reviewing">
			<h2>Reviewing posts</h2>
			<p>
				The <a href={resolve('/')}>Review queue</a> lists posts waiting for a decision, newest first.
				The number beside it in the sidebar counts them.
			</p>
			<ul>
				<li>
					<strong>Approve</strong> makes a post eligible for a board. <strong>Approve all</strong> approves
					everything in the queue.
				</li>
				<li>
					<strong>Reject</strong> keeps the record, so the same link is recognised if it is pasted again,
					but it can never go on a board.
				</li>
				<li><strong>Star</strong> marks a post to come back to. It has no effect on the wall.</li>
				<li>
					<strong>Hide caption</strong> and <strong>Hide name</strong> leave the post's text, or its author's
					name, handle and avatar, off every board. The post shows a badge while either is hidden.
				</li>
			</ul>
		</section>

		<section id="library">
			<h2>Library</h2>
			<p>
				The <a href={resolve('/library')}>Library</a> holds every post, whatever its state. Search by
				text, author or handle, and filter by review state or platform.
			</p>
			<ul>
				<li>
					<strong>Add to board</strong> appears on approved posts and adds the post to the board chosen
					at the top of the page.
				</li>
				<li><strong>Back to queue</strong> returns a post to pending for another look.</li>
				<li><strong>Re-cache media</strong> retries downloads that failed.</li>
				<li>
					<strong>Delete</strong> removes a post and its stored media for good. Use Reject instead when
					you only want it kept off the wall.
				</li>
			</ul>
		</section>

		<section id="boards">
			<h2>Boards</h2>
			<p>
				A board is one look for the wall: which posts, in what order, how they are laid out and how
				fast they rotate. Prepare several and switch between them during a show. Create one on the
				<a href={resolve('/boards')}>Boards</a> page and open it to edit.
			</p>
			<h3>Layout and timing</h3>
			<ul>
				<li>
					<strong>Layout.</strong> <em>grid</em> shows columns × rows of posts, <em>carousel</em>
					one row, and <em>single</em> one post at a time.
				</li>
				<li>
					<strong>Rotation interval.</strong> How long each page stays up before the next. A board whose
					posts fit on one page does not rotate.
				</li>
				<li><strong>Transition.</strong> Fade, slide, or cut between pages.</li>
				<li>
					<strong>Adaptive grid.</strong> Turns columns and rows into maximums and fits each page to
					the posts it holds, so there are no empty cells. Posts are spread evenly across pages:
					seven posts on a six-cell board show as four and three, not six and one. A row with fewer
					posts stretches them across the width. <strong>Minimum posts per row</strong> caps how wide
					one post can grow; a row with fewer posts than that is centred.
				</li>
			</ul>
			<h3>Shown on each card</h3>
			<p>
				Switch engagement counts, the timestamp, the platform badge, the caption and the author name
				on or off for every post on the board. A post's own Hide caption and Hide name settings
				apply on top of these.
			</p>
			<h3>Running order</h3>
			<p>
				Posts rotate in the order listed. Move them up or down, remove them from the board, or
				<strong>pin</strong> one to keep it on every page while the others rotate around it.
			</p>
		</section>

		<section id="on-air">
			<h2>Going on air</h2>
			<p>
				On the <a href={resolve('/boards')}>Boards</a> page, choose <strong>Put on air</strong> on a
				board. One board is on air at a time, so this takes the previous one off.
				<strong>Output</strong>
				→
				<strong>Take all boards off air</strong> clears the wall.
			</p>
			<h3>Setting up OBS or a wall</h3>
			<p>
				Copy the on-air output URL from Settings, the Boards page, or <strong>Output</strong> →
				<strong>Copy on-air output URL</strong>. In OBS, add a <strong>Browser</strong> source, paste
				the URL, and set its size to the wall's resolution, such as 1920 × 1080. Any device that shows
				a web page full screen works the same way.
			</p>
			<p>
				The on-air URL always follows whichever board is on air. Each board also has a URL of its
				own, copied from its card, which always shows that board whether it is on air or not. Use it
				for a second screen or to rehearse a board.
			</p>
			<p>
				Outputs check for changes every three seconds, so edits, approvals and board switches reach
				the wall without reloading anything. If the connection drops, the wall keeps showing what it
				has.
			</p>
		</section>

		<section id="submissions">
			<h2>Public submissions</h2>
			<p>
				The audience can send a photo and a caption from their phones. Submissions arrive in the
				Review queue marked <strong>Submitted</strong> and are treated like any other post: nothing goes
				on air until you approve it and add it to a board.
			</p>
			<ol>
				<li>
					Open a board and choose a corner under <strong>Submission code</strong>. The output shows
					a QR code there that opens the submission page.
				</li>
				<li>
					In Settings, under <strong>Public submissions</strong>, make sure
					<strong>Accept submissions</strong> is on. Turning it off hides the code and stops new photos
					without changing the link.
				</li>
			</ol>
			<p>
				Photos are scaled down on the phone before sending, and the location and other details they
				carry are removed. A name is optional; a sender who leaves it blank is credited as Guest.
			</p>
			<p>
				<strong>Replace submission link</strong> in Settings makes every code already scanned stop working.
				Outputs show the new code on their next check.
			</p>
		</section>

		<section id="settings">
			<h2>Settings</h2>
			<ul>
				<li>
					<strong>Output key.</strong> Every output URL carries this key instead of a sign-in, because
					OBS cannot sign in. Regenerating it stops every output URL copied before; paste the new ones
					into OBS afterwards.
				</li>
				<li>
					<strong>Public submissions.</strong> Open or close submissions, copy the submission link, or
					replace it.
				</li>
				<li>
					<strong>Retrieval providers.</strong> Shows which platforms can be retrieved from a pasted link.
				</li>
				<li>
					<strong>Media storage.</strong> How much is stored, how many downloads are outstanding,
					and
					<strong>Download missing media</strong> to retry them all.
				</li>
			</ul>
			<p>The sun and moon at the foot of the sidebar switch the panel between light and dark.</p>
		</section>

		<section id="troubleshooting">
			<h2>Troubleshooting</h2>
			<dl>
				<dt>The output says the URL is not valid.</dt>
				<dd>The output key was regenerated. Copy a fresh URL from Settings into OBS.</dd>
				<dt>The output says no board is on air.</dt>
				<dd>Put a board on air from the Boards page.</dd>
				<dt>An approved post is not on the wall.</dt>
				<dd>
					Approving does not add a post to a board. Add it from the Library, and check that the
					board it is on is the one on air.
				</dd>
				<dt>A post shows initials instead of an avatar, or no photo.</dt>
				<dd>
					Its media has not been stored yet or the download failed. Choose Re-cache media on the
					post in the Library.
				</dd>
				<dt>A post shows no text or author.</dt>
				<dd>
					Check the board's Caption and Author name switches, and whether the post has Hide caption
					or Hide name on.
				</dd>
				<dt>People cannot send photos.</dt>
				<dd>
					Check that Accept submissions is on in Settings and that the board shows a submission
					code. A phone that scanned a code before the link was replaced needs to scan again.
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
