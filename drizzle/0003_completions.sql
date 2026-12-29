CREATE TABLE `completions` (
	`id` text PRIMARY KEY NOT NULL,
	`item_type` text NOT NULL,
	`item_id` text NOT NULL,
	`completed_on` text NOT NULL,
	`completed_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `completions_item_day_unique` ON `completions` (`item_type`,`item_id`,`completed_on`);--> statement-breakpoint
CREATE INDEX `completions_completed_on_idx` ON `completions` (`completed_on`);