/**
 * The sections of the help page, in order. The page's contents list and the
 * Help menu both read this, so a section added to the page is added here too.
 */
export const HELP_SECTIONS = [
	{ id: 'overview', title: 'Overview' },
	{ id: 'adding-posts', title: 'Adding posts' },
	{ id: 'reviewing', title: 'Reviewing posts' },
	{ id: 'library', title: 'Library' },
	{ id: 'boards', title: 'Boards' },
	{ id: 'on-air', title: 'Going on air' },
	{ id: 'submissions', title: 'Public submissions' },
	{ id: 'settings', title: 'Settings' },
	{ id: 'troubleshooting', title: 'Troubleshooting' }
] as const;
