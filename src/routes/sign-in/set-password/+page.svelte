<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import * as Card from '$lib/components/ui/card/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import { authenticationClient } from '$lib/authentication/client';
	import { MINIMUM_PASSWORD_LENGTH } from '$lib/authentication/paths';

	/**
	 * Where a password link lands, from an invitation or a reset. Better Auth has
	 * already checked the link and passes its token here, or an error when the
	 * link has expired or been used.
	 */

	const token = page.url.searchParams.get('token');
	const linkInvalid = !token || page.url.searchParams.has('error');

	let password = $state('');
	let passwordConfirmation = $state('');
	let working = $state(false);
	let failure = $state<string | null>(null);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (working || !token) return;
		if (password !== passwordConfirmation) {
			failure = 'The passwords don’t match.';
			return;
		}

		working = true;
		failure = null;
		const { error } = await authenticationClient.resetPassword({ newPassword: password, token });
		working = false;

		if (error) failure = error.message ?? 'Couldn’t set your password.';
		else location.href = `${resolve('/sign-in')}?passwordSet=1`;
	}
</script>

<svelte:head>
	<title>Set your password · Tagboard</title>
</svelte:head>

<main class="flex min-h-dvh items-center justify-center bg-muted/40 p-4">
	<Card.Root class="w-full max-w-sm">
		<Card.Header>
			<Card.Title class="text-lg">Set your password</Card.Title>
		</Card.Header>
		<Card.Content>
			{#if linkInvalid}
				<p class="text-sm">
					This link has expired or was already used. Ask for a new one from the
					<a class="underline" href={resolve('/sign-in')}>sign-in page</a>.
				</p>
			{:else}
				<form class="flex flex-col gap-4" onsubmit={submit}>
					<div class="space-y-1.5">
						<Label for="new-password">New password</Label>
						<Input
							id="new-password"
							type="password"
							autocomplete="new-password"
							minlength={MINIMUM_PASSWORD_LENGTH}
							required
							bind:value={password}
						/>
						<p class="text-xs text-muted-foreground">
							At least {MINIMUM_PASSWORD_LENGTH} characters.
						</p>
					</div>
					<div class="space-y-1.5">
						<Label for="new-password-confirmation">Confirm password</Label>
						<Input
							id="new-password-confirmation"
							type="password"
							autocomplete="new-password"
							required
							bind:value={passwordConfirmation}
						/>
					</div>

					{#if failure}
						<p class="text-sm text-destructive" role="alert">{failure}</p>
					{/if}

					<Button type="submit" disabled={working}>
						{#if working}<Spinner size="sm" />{/if}
						Set password
					</Button>
				</form>
			{/if}
		</Card.Content>
	</Card.Root>
</main>
