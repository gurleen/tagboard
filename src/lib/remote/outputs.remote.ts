import { command } from '$app/server';
import * as outputs from '$lib/server/repository/outputs';
import * as settings from '$lib/server/repository/settings';

/**
 * The control panel's view of the open output pages. See the note in
 * `posts.remote.ts`.
 */

export const listActiveOutputs = command(() => outputs.listActiveOutputs());

export const requestOutputReload = command(() => settings.requestOutputReload());
