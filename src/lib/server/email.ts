import { bindings } from './environment';

/**
 * Outgoing email, through Cloudflare Email Service's `send_email` binding.
 *
 * The sending domain is onboarded in the Cloudflare dashboard (Compute → Email
 * Service → Email Sending); until it is, every send fails. Under `vite dev` the
 * binding is simulated: nothing is delivered, and the message is written to the
 * console instead.
 */

/** The address every message is sent from. `wrangler.jsonc` allows only this one. */
const SENDER = { email: 'noreply@dragonstv.io', name: 'Tagboard' };

export type OutgoingEmail = {
	to: string;
	subject: string;
	/** The plain-text body, for clients that do not render HTML. */
	text: string;
	html: string;
};

export async function sendEmail(message: OutgoingEmail): Promise<void> {
	await bindings().EMAIL.send({ from: SENDER, ...message });
}

/** Escapes text for inclusion in an HTML body. */
export function escapeHtml(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}
