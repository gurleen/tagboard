<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import * as Card from '$lib/components/ui/card/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import { authenticationClient } from '$lib/authentication/client';
	import {
		MINIMUM_PASSWORD_LENGTH,
		returnPath,
		SET_PASSWORD_PATH
	} from '$lib/authentication/paths';

	/**
	 * Signing in to the control panel. While no operator exists, the page creates
	 * the first one instead. It also sends a password link to anyone who has
	 * forgotten theirs.
	 */

	type Mode = 'loading' | 'sign-in' | 'first-operator' | 'forgotten-password';

	let mode = $state<Mode>('loading');
	let name = $state('');
	let email = $state('');
	let password = $state('');
	let passwordConfirmation = $state('');
	let working = $state(false);
	let failure = $state<string | null>(null);
	let notice = $state<string | null>(
		page.url.searchParams.get('passwordSet') ? 'Your password is set. Sign in with it.' : null
	);

	onMount(async () => {
		try {
			const response = await fetch('/sign-in/status', { cache: 'no-store' });
			const { operatorsExist } = (await response.json()) as { operatorsExist: boolean };
			mode = operatorsExist ? 'sign-in' : 'first-operator';
		} catch {
			mode = 'sign-in';
			failure = "Couldn't reach the server. Check your connection and reload.";
		}
	});

	function choose(next: Mode) {
		mode = next;
		failure = null;
		notice = null;
	}

	async function signIn() {
		const { error } = await authenticationClient.signIn.email({ email, password });
		if (error) {
			failure =
				error.status === 401 ? 'That email and password don’t match.' : (error.message ?? null);
			return;
		}
		location.href = returnPath(page.url);
	}

	async function createFirstOperator() {
		if (password !== passwordConfirmation) {
			failure = 'The passwords don’t match.';
			return;
		}
		const response = await fetch('/sign-in/first-operator', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ name, email, password })
		});
		if (!response.ok) {
			const body = (await response.json().catch(() => ({}))) as { message?: string };
			failure = body.message ?? 'Couldn’t create the account.';
			return;
		}
		await signIn();
	}

	async function requestPasswordLink() {
		const { error } = await authenticationClient.requestPasswordReset({
			email,
			redirectTo: SET_PASSWORD_PATH
		});
		if (error) {
			failure = error.message ?? 'Couldn’t send the link.';
			return;
		}
		mode = 'sign-in';
		notice = 'If that address belongs to an operator, a link to set a new password is on its way.';
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (working) return;
		working = true;
		failure = null;
		try {
			if (mode === 'sign-in') await signIn();
			else if (mode === 'first-operator') await createFirstOperator();
			else if (mode === 'forgotten-password') await requestPasswordLink();
		} finally {
			working = false;
		}
	}
</script>

<svelte:head>
	<title>Sign in · Tagboard</title>
</svelte:head>

<main class="flex min-h-dvh items-center justify-center bg-muted/40 p-4">
	<Card.Root class="w-full max-w-sm">
		<Card.Header>
			<Card.Title class="text-lg">
				{mode === 'first-operator'
					? 'Create the first account'
					: mode === 'forgotten-password'
						? 'Reset your password'
						: 'Sign in to Tagboard'}
			</Card.Title>
			{#if mode === 'first-operator'}
				<Card.Description>
					No one has an account yet. This one can invite everyone else from Settings.
				</Card.Description>
			{:else if mode === 'forgotten-password'}
				<Card.Description>We'll email you a link to choose a new one.</Card.Description>
			{/if}
		</Card.Header>
		<Card.Content>
			{#if mode === 'loading'}
				<div class="flex justify-center p-6"><Spinner /></div>
			{:else}
				<form class="flex flex-col gap-4" onsubmit={submit}>
					{#if notice}
						<p class="text-sm text-success" role="status">{notice}</p>
					{/if}

					{#if mode === 'first-operator'}
						<div class="space-y-1.5">
							<Label for="sign-in-name">Name</Label>
							<Input id="sign-in-name" autocomplete="name" required bind:value={name} />
						</div>
					{/if}

					<div class="space-y-1.5">
						<Label for="sign-in-email">Email</Label>
						<Input
							id="sign-in-email"
							type="email"
							autocomplete="email"
							required
							bind:value={email}
						/>
					</div>

					{#if mode !== 'forgotten-password'}
						<div class="space-y-1.5">
							<Label for="sign-in-password">Password</Label>
							<Input
								id="sign-in-password"
								type="password"
								autocomplete={mode === 'first-operator' ? 'new-password' : 'current-password'}
								minlength={mode === 'first-operator' ? MINIMUM_PASSWORD_LENGTH : undefined}
								required
								bind:value={password}
							/>
							{#if mode === 'first-operator'}
								<p class="text-xs text-muted-foreground">
									At least {MINIMUM_PASSWORD_LENGTH} characters.
								</p>
							{/if}
						</div>
					{/if}

					{#if mode === 'first-operator'}
						<div class="space-y-1.5">
							<Label for="sign-in-password-confirmation">Confirm password</Label>
							<Input
								id="sign-in-password-confirmation"
								type="password"
								autocomplete="new-password"
								required
								bind:value={passwordConfirmation}
							/>
						</div>
					{/if}

					{#if failure}
						<p class="text-sm text-destructive" role="alert">{failure}</p>
					{/if}

					<Button type="submit" disabled={working}>
						{#if working}<Spinner size="sm" />{/if}
						{mode === 'first-operator'
							? 'Create account'
							: mode === 'forgotten-password'
								? 'Send link'
								: 'Sign in'}
					</Button>

					{#if mode === 'sign-in'}
						<Button variant="link" type="button" onclick={() => choose('forgotten-password')}>
							Forgot your password?
						</Button>
					{:else if mode === 'forgotten-password'}
						<Button variant="link" type="button" onclick={() => choose('sign-in')}>
							Back to sign in
						</Button>
					{/if}
				</form>
			{/if}
		</Card.Content>
	</Card.Root>
</main>
