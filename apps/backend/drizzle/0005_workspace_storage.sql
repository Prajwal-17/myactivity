CREATE TABLE `attachment_cleanup_queue` (
	`user_id` text NOT NULL,
	`object_key` text NOT NULL,
	PRIMARY KEY(`user_id`, `object_key`)
);
--> statement-breakpoint
DROP TABLE `writing`;
--> statement-breakpoint
ALTER TABLE `tasks` ADD `deleted_at` text;
--> statement-breakpoint
CREATE INDEX `tasks_user_deleted` ON `tasks` (`user_id`,`deleted_at`);
--> statement-breakpoint
ALTER TABLE `user` RENAME TO `auth_users`;
--> statement-breakpoint
ALTER TABLE `session` RENAME TO `auth_sessions`;
--> statement-breakpoint
ALTER TABLE `account` RENAME TO `auth_accounts`;
--> statement-breakpoint
ALTER TABLE `verification` RENAME TO `auth_verifications`;
--> statement-breakpoint
ALTER TABLE `rate_limit` RENAME TO `auth_rate_limits`;
--> statement-breakpoint
ALTER TABLE `attachments` RENAME TO `task_attachments`;
