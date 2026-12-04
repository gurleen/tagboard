<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { NonIdealState } from '$lib/components/ui/non-ideal-state/index.js';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import { Text } from '$lib/components/ui/text/index.js';
	import BoardFrame from '$lib/components/board-frame.svelte';
	import BoardStage from '$lib/components/board-stage.svelte';
	import MediaPreview from '$lib/components/media-preview.svelte';
	import { LIVE_OUTPUT_TARGET } from '$lib/board/output';
	import { attachmentsOf, type ActiveOutputRecord } from '$lib/database/records';
	import { DEFAULT_BOARD_THEME } from '$lib/database/schema';
	import { formatHandle } from '$lib/ingestion/permalink';
	import { describeError } from '$lib/utils';
	import { listActiveOutputs, requestOutputReload } from '$lib/remote/outputs.remote';
	import MonitorIcon from '@lucide/svelte/icons/monitor';
	import RadioIcon from '@lucide/svelte/icons/radio';
	import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';

	/**
	 * A mirror of every open output: what each one has in its cells, as the output
	 * itself last reported it. Outputs report on every swap, so this follows the
	 * wall within one poll.
	 */

	const POLL_INTERVAL_MS = 2000;

	let outputs = $state<ActiveOutputRecord[]>([]);
	let loading = $state(true);
	let reloading = $state(false);
	/** Ticks once a second so "loaded … ago" stays current between polls. */
	let now = $state(Date.now());

	async function refresh() {
		try {
			outputs = await listActiveOutputs();
		} catch (error) {
			toast.error(describeError(error));
		} finally {
			loading = false;
		}
	}

	async function reload() {
		reloading = true;
		try {
			await requestOutputReload();
			toast.success('Outputs will reload within a few seconds.');
		} catch (error) {
			toast.error(describeError(error));
		} finally {
			reloading = false;
		}
	}

	function describeAge(since: Date): string {
		const seconds = Math.max(0, Math.round((now - since.getTime()) / 1000));
		if (seconds < 5) return 'just now';
		if (seconds < 60) return `${seconds}s ago`;
		const minutes = Math.floor(seconds / 60);
		if (minutes < 60) return `${minutes} min ago`;
		return `${Math.floor(minutes / 60)} h ${minutes % 60} min ago`;
	}

	onMount(() => {
		refresh();
		const pollTimer = setInterval(refresh, POLL_INTERVAL_MS);
		const clockTimer = setInterval(() => (now = Date.now()), 1000);
		return () => {
			clearInterval(pollTimer);
			clearInterval(clockTimer);
		};
	});
</script>

<div class="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<Text class="text-xl font-semibold sm:text-2xl">On air</Text>

		<AlertDialog.Root>
			<AlertDialog.Trigger>
				{#snippet child({ props })}
					<Button variant="outline" disabled={reloading} {...props}>
						{#if reloading}<Spinner size="sm" />{:else}<RefreshCwIcon />{/if}
						Reload outputs
					</Button>
				{/snippet}
			</AlertDialog.Trigger>
			<AlertDialog.Content>
				<AlertDialog.Header>
					<AlertDialog.Title>Reload every output?</AlertDialog.Title>
					<AlertDialog.Description>
						Each open output reloads within a few seconds. The screen goes blank for a moment while
						it does.
					</AlertDialog.Description>
				</AlertDialog.Header>
				<AlertDialog.Footer>
					<AlertDialog.Cancel>
						{#snippet child({ props })}
							<Button variant="outline" {...props}>Cancel</Button>
						{/snippet}
					</AlertDialog.Cancel>
					<AlertDialog.Action onclick={reload}>
						{#snippet child({ props })}
							<Button {...props}>Reload</Button>
						{/snippet}
					</AlertDialog.Action>
				</AlertDialog.Footer>
			</AlertDialog.Content>
		</AlertDialog.Root>
	</div>

	{#if loading}
		<div class="flex justify-center p-12"><Spinner /></div>
	{:else if outputs.length === 0}
		<NonIdealState
			icon={MonitorIcon}
			title="No outputs open"
			description="Open an output URL in OBS or a browser and it shows up here."
		/>
	{:else}
		{#each outputs as output (output.id)}
			<Card.Root>
				<Card.Header>
					<div class="flex flex-wrap items-center gap-2">
						<Card.Title>{output.board?.name ?? 'Nothing showing'}</Card.Title>
						{#if output.target === LIVE_OUTPUT_TARGET}
							<Badge variant="destructive">
								<RadioIcon />
								On-air output
							</Badge>
						{:else}
							<Badge variant="secondary">Board output</Badge>
						{/if}
					</div>
					<Card.Description>
						Loaded {describeAge(output.loadedAt)} · last heard from {describeAge(output.reportedAt)}
					</Card.Description>
				</Card.Header>
				<Card.Content>
					<div class="screen">
						<BoardFrame theme={{ ...DEFAULT_BOARD_THEME, ...(output.board?.theme ?? {}) }}>
							{#if output.board && output.entries.length > 0}
								<BoardStage board={output.board} entries={output.entries} />
							{:else}
								<div class="empty">
									{output.board ? 'No posts on screen' : 'No board on air'}
								</div>
							{/if}
						</BoardFrame>
					</div>

					{#if output.runningOrder.length > 0}
						{@const onScreen = new Set(output.entries.map((entry) => entry.id))}
						<div class="mt-4">
							<Text class="text-sm font-medium">
								Running order · {output.runningOrder.length}
								{output.runningOrder.length === 1 ? 'post' : 'posts'}
							</Text>
							<ol class="mt-1 divide-y divide-border">
								{#each output.runningOrder as entry, index (entry.id)}
									{@const attachment = attachmentsOf(entry.post)[0]}
									<li class="flex items-center gap-3 py-2">
										<span class="w-6 shrink-0 text-xs text-muted-foreground">{index + 1}</span>
										<div class="flex w-20 shrink-0 justify-center">
											{#if attachment}
												<MediaPreview
													asset={attachment}
													class="max-h-12"
													placeholderClass="size-12"
												/>
											{/if}
										</div>
										<div class="min-w-0 flex-1">
											<div class="truncate text-sm font-medium">
												{entry.post.authorName}
												<span class="text-muted-foreground"
													>{formatHandle(entry.post.authorHandle)}</span
												>
											</div>
											<div class="truncate text-xs text-muted-foreground">{entry.post.body}</div>
										</div>
										<span class="shrink-0 text-xs text-muted-foreground">
											Shown {entry.airCount}
											{entry.airCount === 1 ? 'time' : 'times'}
										</span>
										{#if entry.pinned}
											<Badge variant="warning">Pinned</Badge>
										{/if}
										{#if onScreen.has(entry.id)}
											<Badge variant="success">On screen</Badge>
										{/if}
									</li>
								{/each}
							</ol>
						</div>
					{/if}
				</Card.Content>
			</Card.Root>
		{/each}
	{/if}
</div>

<style>
	/*
	 * Sized as a full HD screen in miniature. The frame sizes its text against
	 * this container, so the wall's proportions carry over at any width.
	 */
	.screen {
		aspect-ratio: 16 / 9;
		container-type: inline-size;
		border: 1px solid var(--border);
	}

	.empty {
		display: flex;
		height: 100%;
		align-items: center;
		justify-content: center;
		font-size: 2em;
		opacity: 0.55;
	}
</style>
