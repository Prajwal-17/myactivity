CREATE TABLE `weekly_goals` (
	`user_id` text NOT NULL,
	`week_start` text NOT NULL,
	`title` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `week_start`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `tasks` ADD `ai_agent` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `cancelled_at` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `cancellation_reason` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `goal_week` text;