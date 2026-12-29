ALTER TABLE `habits` ADD `reminder_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `habits` ADD `reminder_time` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `reminder_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `reminder_time` text;