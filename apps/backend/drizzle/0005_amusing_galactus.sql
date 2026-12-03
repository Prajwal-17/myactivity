CREATE TABLE `trash_files` (
	`user_id` text NOT NULL,
	`object_key` text NOT NULL,
	PRIMARY KEY(`user_id`, `object_key`)
);
--> statement-breakpoint
DROP TABLE `writing`;--> statement-breakpoint
ALTER TABLE `tasks` ADD `deleted_at` text;--> statement-breakpoint
CREATE INDEX `tasks_user_deleted` ON `tasks` (`user_id`,`deleted_at`);