PRAGMA foreign_keys=ON;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_account_user` ON `account` (`user_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `exceptions` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`data` text NOT NULL,
	CONSTRAINT "exceptions_data_valid" CHECK(json_valid(data))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `images` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`data` text NOT NULL,
	CONSTRAINT "images_data_valid" CHECK(json_valid(data))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `lists` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`data` text NOT NULL,
	CONSTRAINT "lists_data_valid" CHECK(json_valid(data))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `mutation_guard` (
	`ok` integer NOT NULL,
	CONSTRAINT "mutation_guard_ok" CHECK(ok = 1)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `mutation_receipts` (
	`id` text PRIMARY KEY NOT NULL,
	`digest` text NOT NULL,
	`revision` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `preferences` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`data` text NOT NULL,
	CONSTRAINT "preferences_data_valid" CHECK(json_valid(data))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `rate_limit` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`count` integer NOT NULL,
	`last_request` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `rate_limit_key_unique` ON `rate_limit` (`key`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `sections` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`data` text NOT NULL,
	CONSTRAINT "sections_data_valid" CHECK(json_valid(data))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `series` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`data` text NOT NULL,
	CONSTRAINT "series_data_valid" CHECK(json_valid(data))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_session_user` ON `session` (`user_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `state_meta` (
	`id` integer PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`version` integer NOT NULL,
	CONSTRAINT "state_meta_id_valid" CHECK(id = 1),
	CONSTRAINT "state_meta_version_valid" CHECK(version = 2)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`data` text NOT NULL,
	`list_id` text NOT NULL,
	`section_id` text,
	`parent_id` text,
	`planned_date` text,
	`planned_time` text,
	`timezone` text NOT NULL,
	`status` text NOT NULL,
	`position` real NOT NULL,
	`series_id` text,
	CONSTRAINT "tasks_data_valid" CHECK(json_valid(data)),
	CONSTRAINT "tasks_status_valid" CHECK(status IN ('open', 'completed', 'wont-do')),
	CONSTRAINT "tasks_time_requires_date" CHECK(planned_time IS NULL OR planned_date IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `tasks_date` ON `tasks` (`planned_date`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `tasks_parent` ON `tasks` (`parent_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `tasks_list` ON `tasks` (`list_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `thread_workspaces` (
	`user_id` text PRIMARY KEY NOT NULL,
	`body` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`sidebar_collapsed` integer DEFAULT false NOT NULL,
	`layout` text DEFAULT 'list' NOT NULL,
	CONSTRAINT "thread_workspaces_body_valid" CHECK(json_valid(body))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `tombstones` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`data` text NOT NULL,
	CONSTRAINT "tombstones_data_valid" CHECK(json_valid(data))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_verification_identifier` ON `verification` (`identifier`);--> statement-breakpoint
INSERT OR IGNORE INTO state_meta(id, revision, version) VALUES(1, 0, 2);
--> statement-breakpoint
INSERT OR IGNORE INTO lists(id, data, revision, updated_at, deleted_at) VALUES('inbox', '{"revision": 0, "createdAt": "2026-01-01T00:00:00.000Z", "updatedAt": "2026-01-01T00:00:00.000Z", "deletedAt": null, "id": "inbox", "name": "Inbox", "position": 0, "color": "#5b91f5", "icon": "inbox", "archived": false, "showCompleted": false, "sort": "manual"}', 0, '2026-01-01T00:00:00.000Z', NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO preferences(id, data, revision, updated_at, deleted_at) VALUES('owner', '{"revision": 0, "createdAt": "2026-01-01T00:00:00.000Z", "updatedAt": "2026-01-01T00:00:00.000Z", "deletedAt": null, "id": "owner", "timezone": "Asia/Kolkata", "weekStart": 1, "hourCycle": "h23", "groupBy": "date"}', 0, '2026-01-01T00:00:00.000Z', NULL);
