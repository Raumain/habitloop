CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`is_system` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_name_unique` ON `categories` (`name`);
--> statement-breakpoint
INSERT INTO `categories` (`id`, `name`, `is_system`, `created_at`, `updated_at`)
VALUES ('system-uncategorized', 'Non catégorisé', 1, 0, 0);