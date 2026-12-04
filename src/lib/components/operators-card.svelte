<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import * as AlertDialog from '$lib/components/ui/alert-dialog/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Spinner } from '$lib/components/ui/spinner/index.js';
	import type { OperatorRecord } from '$lib/database/records';
	import { describeError } from '$lib/utils';
	import {
		currentOperator,
		inviteOperator,
		listOperators,
		removeOperator,
		sendPasswordLink
	} from '$lib/remote/operators.remote';
	import MailIcon from '@lucide/svelte/icons/mail';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import UserPlusIcon from '@lucide/svelte/icons/user-plus';

	/** The people who can sign in to the panel, and the means to add and remove them. */

	let operators = $state<OperatorRecord[]>([]);
	let currentOperatorId = $state<string | null>(null);
	let loading = $state(true);
	let inviting = $state(false);
	let name = $state('');
	let email = $state('');

	async function refresh() {
		try {
			operators = await listOperators();
		} catch (error) {
			toast.error(describeError(error));
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		refresh();
		currentOperator().then((operator) => (currentOperatorId = operator?.id ?? null));
	});

	async function invite(event: SubmitEvent) {
		event.preventDefault();
		if (inviting) return;
		inviting = true;
		try {
			await inviteOperator({ name, email });
			toast.success(`Invited ${email}. They'll get an email with a link to set their password.`);
			name = '';
			email = '';
			await refresh();
		} catch (error) {
			toast.error(describeError(error));
		} finally {
			inviting = false;
		}
	}

	async function resend(operator: OperatorRecord) {
		try {
			await sendPasswordLink(operator.email);
			toast.success(`Sent a new password link to ${operator.email}.`);
		} catch (error) {
			toast.error(describeError(error));
		}
	}

	async function remove(operator: OperatorRecord) {
		try {
			await removeOperator(operator.id);
			toast.info(`Removed ${operator.email}. They've been signed out.`);
			await refresh();
		} catch (error) {
			toast.error(describeError(error));
		}
	}
</script>

<Card.Root>
	<Card.Header>
		<Card.Title>Operators</Card.Title>
		<Card.Description>
			Everyone who can sign in to this panel. A new operator gets an email with a link to set their
			password.
		</Card.Description>
	</Card.Header>
	<Card.Content class="space-y-4">
		{#if loading}
			<div class="flex justify-center p-4"><Spinner /></div>
		{:else}
			<ul class="divide-y divide-border">
				{#each operators as operator (operator.id)}
					<li class="flex items-center gap-3 py-2">
						<div class="min-w-0 flex-1">
							<div class="truncate text-sm font-medium">{operator.name}</div>
							<div class="truncate text-xs text-muted-foreground">{operator.email}</div>
						</div>
						{#if operator.id === currentOperatorId}
							<Badge variant="secondary">You</Badge>
						{:else}
							<Button variant="ghost" size="sm" onclick={() => resend(operator)}>
								<MailIcon />
								Send password link
							</Button>
							<AlertDialog.Root>
								<AlertDialog.Trigger>
									{#snippet child({ props })}
										<Button variant="ghost" size="sm" {...props}>
											<Trash2Icon />
											Remove
										</Button>
									{/snippet}
								</AlertDialog.Trigger>
								<AlertDialog.Content>
									<AlertDialog.Header>
										<AlertDialog.Title>Remove {operator.name}?</AlertDialog.Title>
										<AlertDialog.Description>
											{operator.email} is signed out everywhere and can't sign in again unless you invite
											them back.
										</AlertDialog.Description>
									</AlertDialog.Header>
									<AlertDialog.Footer>
										<AlertDialog.Cancel>
											{#snippet child({ props })}
												<Button variant="outline" {...props}>Cancel</Button>
											{/snippet}
										</AlertDialog.Cancel>
										<AlertDialog.Action onclick={() => remove(operator)}>
											{#snippet child({ props })}
												<Button variant="destructive" {...props}>Remove</Button>
											{/snippet}
										</AlertDialog.Action>
									</AlertDialog.Footer>
								</AlertDialog.Content>
							</AlertDialog.Root>
						{/if}
					</li>
				{/each}
			</ul>

			<form class="flex flex-wrap items-end gap-2" onsubmit={invite}>
				<div class="space-y-1.5">
					<Label for="operator-name">Name</Label>
					<Input id="operator-name" class="w-48" required bind:value={name} />
				</div>
				<div class="space-y-1.5">
					<Label for="operator-email">Email</Label>
					<Input id="operator-email" class="w-64" type="email" required bind:value={email} />
				</div>
				<Button type="submit" disabled={inviting}>
					{#if inviting}<Spinner size="sm" />{:else}<UserPlusIcon />{/if}
					Invite
				</Button>
			</form>
		{/if}
	</Card.Content>
</Card.Root>
