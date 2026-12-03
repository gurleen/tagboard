ALTER TABLE `board` ADD `adaptive_grid` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `board` ADD `minimum_column_count` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `board` ADD `show_body` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `board` ADD `show_author` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `post` ADD `body_hidden` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `post` ADD `author_hidden` integer DEFAULT false NOT NULL;