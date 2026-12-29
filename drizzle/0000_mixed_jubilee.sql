CREATE TABLE `app_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `habits` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`recurrence_type` text NOT NULL,
	`weekdays` text,
	`monthly_day` integer,
	`schedule_type` text NOT NULL,
	`fixed_time` text,
	`criticality` text DEFAULT 'normal' NOT NULL,
	`category_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `habits_deleted_at_idx` ON `habits` (`deleted_at`);