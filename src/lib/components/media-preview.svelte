<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import MediaThumbnail from '$lib/components/media-thumbnail.svelte';
	import { assetUrl, playsAsVideo } from '$lib/media/asset';
	import type { Media } from '$lib/database/schema';
	import { cn } from '$lib/utils.js';

	/**
	 * A post's image or video at its own proportions, which opens full size in a
	 * lightbox when clicked.
	 *
	 * The media element sizes itself: `class` sets only its limits, such as a
	 * maximum height, and the browser keeps the aspect ratio inside them. The
	 * stored width and height, when the platform supplied them, reserve the right
	 * box before the file arrives, so the layout does not jump as it loads.
	 *
	 * Media that is not cached yet, or failed to load, falls back to a placeholder
	 * sized by `placeholderClass`.
	 */
	let {
		asset,
		class: className,
		placeholderClass = 'aspect-video w-full'
	}: { asset: Media; class?: string; placeholderClass?: string } = $props();

	const source = $derived(assetUrl(asset));
	const isVideo = $derived(playsAsVideo(asset));
	const width = $derived(asset.width ?? undefined);
	const height = $derived(asset.height ?? undefined);
	const label = $derived(asset.description || (isVideo ? 'Video' : 'Image'));

	let failed = $state(false);
	let open = $state(false);
</script>

{#if source && !failed}
	<button
		type="button"
		class="block w-fit max-w-full cursor-zoom-in overflow-hidden rounded-sm bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
		aria-label="Enlarge {label.toLowerCase()}"
		onclick={() => (open = true)}
	>
		{#if isVideo}
			<video
				class={cn('block h-auto w-auto max-w-full', className)}
				src={source}
				{width}
				{height}
				muted
				playsinline
				loop
				preload="metadata"
				onerror={() => (failed = true)}
			></video>
		{:else}
			<img
				class={cn('block h-auto w-auto max-w-full', className)}
				src={source}
				{width}
				{height}
				alt={asset.description ?? ''}
				loading="lazy"
				onerror={() => (failed = true)}
			/>
		{/if}
	</button>

	<Dialog.Root bind:open>
		<Dialog.Content class="w-auto gap-0 p-2 sm:max-w-[calc(100vw-4rem)]">
			<Dialog.Title class="sr-only">{label}</Dialog.Title>
			{#if isVideo}
				<!-- svelte-ignore a11y_media_has_caption -->
				<video
					class="block h-auto max-h-[85vh] w-auto max-w-full"
					src={source}
					{width}
					{height}
					controls
					autoplay
					loop
					playsinline
				></video>
			{:else}
				<img
					class="block h-auto max-h-[85vh] w-auto max-w-full"
					src={source}
					{width}
					{height}
					alt={asset.description ?? ''}
				/>
			{/if}
		</Dialog.Content>
	</Dialog.Root>
{:else}
	<MediaThumbnail {asset} class={cn('rounded-sm', placeholderClass)} />
{/if}
