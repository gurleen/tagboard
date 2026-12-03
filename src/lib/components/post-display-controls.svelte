<script lang="ts">
	import { Button } from '$lib/components/ui/button/index.js';
	import type { PostRecord } from '$lib/database/records';
	import { setDisplayOptions } from '$lib/remote/posts.remote';
	import CaptionsIcon from '@lucide/svelte/icons/captions';
	import CaptionsOffIcon from '@lucide/svelte/icons/captions-off';
	import UserIcon from '@lucide/svelte/icons/user';
	import UserXIcon from '@lucide/svelte/icons/user-x';

	/**
	 * Footer buttons that hide or show one post's text and author on every
	 * output. `change` is the page's own wrapper, which reports a failure and
	 * reloads the list afterwards.
	 */
	let {
		record,
		change
	}: { record: PostRecord; change: (action: () => Promise<unknown>) => unknown } = $props();
</script>

<Button
	variant="ghost"
	size="sm"
	onclick={() =>
		change(() => setDisplayOptions({ postId: record.id, bodyHidden: !record.bodyHidden }))}
>
	{#if record.bodyHidden}<CaptionsIcon />{:else}<CaptionsOffIcon />{/if}
	{record.bodyHidden ? 'Show caption' : 'Hide caption'}
</Button>
<Button
	variant="ghost"
	size="sm"
	onclick={() =>
		change(() => setDisplayOptions({ postId: record.id, authorHidden: !record.authorHidden }))}
>
	{#if record.authorHidden}<UserIcon />{:else}<UserXIcon />{/if}
	{record.authorHidden ? 'Show name' : 'Hide name'}
</Button>
