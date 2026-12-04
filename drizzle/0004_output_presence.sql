CREATE TABLE `output_presence` (
	`id` text PRIMARY KEY NOT NULL,
	`target` text NOT NULL,
	`board_id` text,
	`entry_ids` text NOT NULL,
	`loaded_at` integer NOT NULL,
	`reported_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `output_presence_reported_at_index` ON `output_presence` (`reported_at`);