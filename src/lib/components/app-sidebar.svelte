<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import * as Sidebar from '$lib/components/ui/sidebar/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { config } from '$lib/config.svelte.js';
	import { queue } from '$lib/state/queue.svelte.js';
	import SunIcon from '@lucide/svelte/icons/sun';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import InboxIcon from '@lucide/svelte/icons/inbox';
	import LibraryIcon from '@lucide/svelte/icons/library';
	import LayoutGridIcon from '@lucide/svelte/icons/layout-grid';
	import MonitorIcon from '@lucide/svelte/icons/monitor';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import CircleHelpIcon from '@lucide/svelte/icons/circle-help';
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import { onMount } from 'svelte';
	import { authenticationClient } from '$lib/authentication/client';
	import { currentOperator } from '$lib/remote/operators.remote';

	const operationItems = [
		{ title: 'Review queue', href: resolve('/'), icon: InboxIcon },
		{ title: 'Library', href: resolve('/library'), icon: LibraryIcon },
		{ title: 'Boards', href: resolve('/boards'), icon: LayoutGridIcon },
		{ title: 'On air', href: resolve('/on-air'), icon: MonitorIcon }
	];

	const systemItems = [
		{ title: 'Settings', href: resolve('/settings'), icon: SettingsIcon },
		{ title: 'Help', href: resolve('/help'), icon: CircleHelpIcon }
	];

	let operatorEmail = $state<string | null>(null);

	onMount(() => {
		currentOperator()
			.then((operator) => (operatorEmail = operator?.email ?? null))
			.catch(() => {});
	});

	async function signOut() {
		await authenticationClient.signOut();
		location.href = resolve('/sign-in');
	}

	function isCurrent(href: string): boolean {
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	}
</script>

<Sidebar.Root collapsible="icon">
	<Sidebar.Content>
		<Sidebar.Group>
			<Sidebar.GroupLabel>Operation</Sidebar.GroupLabel>
			<Sidebar.GroupContent>
				<Sidebar.Menu>
					{#each operationItems as item (item.href)}
						<Sidebar.MenuItem>
							<Sidebar.MenuButton isActive={isCurrent(item.href)}>
								{#snippet child({ props })}
									<a href={item.href} {...props}>
										<item.icon />
										<span>{item.title}</span>
									</a>
								{/snippet}
							</Sidebar.MenuButton>
							{#if item.href === '/' && queue.pendingCount > 0}
								<Sidebar.MenuBadge>
									<Badge variant="warning">{queue.pendingCount}</Badge>
								</Sidebar.MenuBadge>
							{/if}
						</Sidebar.MenuItem>
					{/each}
				</Sidebar.Menu>
			</Sidebar.GroupContent>
		</Sidebar.Group>

		<Sidebar.Group>
			<Sidebar.GroupLabel>System</Sidebar.GroupLabel>
			<Sidebar.GroupContent>
				<Sidebar.Menu>
					{#each systemItems as item (item.href)}
						<Sidebar.MenuItem>
							<Sidebar.MenuButton isActive={isCurrent(item.href)}>
								{#snippet child({ props })}
									<a href={item.href} {...props}>
										<item.icon />
										<span>{item.title}</span>
									</a>
								{/snippet}
							</Sidebar.MenuButton>
						</Sidebar.MenuItem>
					{/each}
				</Sidebar.Menu>
			</Sidebar.GroupContent>
		</Sidebar.Group>
	</Sidebar.Content>

	<Sidebar.Footer>
		<Sidebar.MenuButton onclick={signOut} tooltipContent="Sign out">
			<LogOutIcon />
			<span class="flex min-w-0 flex-col leading-tight">
				<span>Sign out</span>
				{#if operatorEmail}
					<span class="truncate text-xs text-muted-foreground">{operatorEmail}</span>
				{/if}
			</span>
		</Sidebar.MenuButton>
		<Sidebar.MenuButton onclick={() => config.toggleColorScheme()}>
			{#if config.colorScheme === 'dark'}
				<MoonIcon />
				<span>Dark mode</span>
			{:else}
				<SunIcon />
				<span>Light mode</span>
			{/if}
		</Sidebar.MenuButton>
	</Sidebar.Footer>
</Sidebar.Root>
