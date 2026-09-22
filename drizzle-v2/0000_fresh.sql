PRAGMA foreign_keys=ON;
CREATE TABLE `account` (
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


CREATE INDEX `idx_account_user` ON `account` (`user_id`);

CREATE TABLE `rate_limit` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`count` integer NOT NULL,
	`last_request` integer NOT NULL
);


CREATE UNIQUE INDEX `rate_limit_key_unique` ON `rate_limit` (`key`);

CREATE TABLE `session` (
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


CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);

CREATE INDEX `idx_session_user` ON `session` (`user_id`);

CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);


CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);

CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);


CREATE INDEX `idx_verification_identifier` ON `verification` (`identifier`);

CREATE TABLE state_meta (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, version INTEGER NOT NULL CHECK(version=2));
INSERT INTO state_meta VALUES(1,0,2);
CREATE TABLE mutation_guard (ok INTEGER NOT NULL CHECK(ok=1));
CREATE TABLE mutation_receipts (id TEXT PRIMARY KEY, digest TEXT NOT NULL, revision INTEGER NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE tasks (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), revision INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT, list_id TEXT NOT NULL, section_id TEXT, parent_id TEXT, planned_date TEXT, planned_time TEXT, timezone TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('open','completed','wont-do')), position REAL NOT NULL, series_id TEXT, CHECK(planned_time IS NULL OR planned_date IS NOT NULL));
CREATE TABLE lists (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), revision INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE TABLE sections (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), revision INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE TABLE series (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), revision INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE TABLE exceptions (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), revision INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE TABLE images (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), revision INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE TABLE preferences (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), revision INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE TABLE tombstones (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), revision INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE INDEX tasks_date ON tasks(planned_date);
CREATE INDEX tasks_parent ON tasks(parent_id);
CREATE INDEX tasks_list ON tasks(list_id);
