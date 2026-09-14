CREATE TABLE `task_images` (
	`id` text PRIMARY KEY NOT NULL,
	`task_id` text NOT NULL,
	`name` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_task_images_task` ON `task_images` (`task_id`);
--> statement-breakpoint
DELETE FROM session;
--> statement-breakpoint
DELETE FROM account WHERE provider_id = 'credential';
