CREATE TABLE `curiosity_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`question` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`position` real DEFAULT 0 NOT NULL,
	`archived_at` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "curiosity_question_length" CHECK(length(trim(question)) BETWEEN 1 AND 300)
);
--> statement-breakpoint
CREATE INDEX `curiosity_owner_position` ON `curiosity_items` (`user_id`,`position`);--> statement-breakpoint
CREATE TABLE `journal_day_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`week_start` text NOT NULL,
	`lineage_id` text NOT NULL,
	`source_id` text,
	`successor_id` text,
	`original_title` text NOT NULL,
	`original_date` text NOT NULL,
	`title` text NOT NULL,
	`date` text NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`outcome_id` text,
	`position` real DEFAULT 0 NOT NULL,
	`state` text DEFAULT 'open' NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`outcome_id`) REFERENCES `journal_outcomes`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "journal_notes_state" CHECK(state IN ('open', 'fulfilled', 'carried', 'dropped')),
	CONSTRAINT "journal_notes_title_length" CHECK(length(trim(title)) BETWEEN 1 AND 300)
);
--> statement-breakpoint
CREATE INDEX `journal_notes_owner_week` ON `journal_day_notes` (`user_id`,`week_start`,`position`);--> statement-breakpoint
CREATE INDEX `journal_notes_owner_original_date` ON `journal_day_notes` (`user_id`,`original_date`);--> statement-breakpoint
CREATE INDEX `journal_notes_owner_current_date` ON `journal_day_notes` (`user_id`,`date`);--> statement-breakpoint
CREATE UNIQUE INDEX `journal_notes_source_unique` ON `journal_day_notes` (`user_id`,`source_id`);--> statement-breakpoint
CREATE TABLE `journal_months` (
	`user_id` text NOT NULL,
	`month` text NOT NULL,
	`focus` text DEFAULT '' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`original_focus` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `month`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `journal_operations` (
	`user_id` text NOT NULL,
	`operation_id` text NOT NULL,
	`action` text NOT NULL,
	`request_json` text NOT NULL,
	`result_json` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `operation_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "journal_operations_result_json" CHECK(json_valid(result_json) AND length(result_json) <= 1000000)
);
--> statement-breakpoint
CREATE TABLE `journal_outcomes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`week_start` text NOT NULL,
	`lineage_id` text NOT NULL,
	`source_id` text,
	`successor_id` text,
	`title` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`position` real DEFAULT 0 NOT NULL,
	`state` text DEFAULT 'intended' NOT NULL,
	`source_curiosity_id` text,
	`source_question` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_curiosity_id`) REFERENCES `curiosity_items`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "journal_outcomes_state" CHECK(state IN ('intended', 'achieved', 'carried', 'dropped')),
	CONSTRAINT "journal_outcomes_title_length" CHECK(length(trim(title)) BETWEEN 1 AND 300)
);
--> statement-breakpoint
CREATE INDEX `journal_outcomes_owner_week` ON `journal_outcomes` (`user_id`,`week_start`,`position`);--> statement-breakpoint
CREATE INDEX `journal_outcomes_lineage` ON `journal_outcomes` (`user_id`,`lineage_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `journal_outcomes_source_unique` ON `journal_outcomes` (`user_id`,`source_id`);--> statement-breakpoint
CREATE TABLE `journal_records` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`actual_date` text NOT NULL,
	`title` text NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`outcome_id` text,
	`day_note_id` text,
	`source_task_id` text,
	`source_key` text,
	`withdrawn_at` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`outcome_id`) REFERENCES `journal_outcomes`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`day_note_id`) REFERENCES `journal_day_notes`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`source_task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "journal_records_kind" CHECK(kind IN ('progress', 'accomplishment', 'achievement')),
	CONSTRAINT "journal_records_title_length" CHECK(length(trim(title)) BETWEEN 1 AND 300)
);
--> statement-breakpoint
CREATE INDEX `journal_records_owner_actual_date` ON `journal_records` (`user_id`,`actual_date`);--> statement-breakpoint
CREATE INDEX `journal_records_owner_outcome` ON `journal_records` (`user_id`,`outcome_id`);--> statement-breakpoint
CREATE INDEX `journal_records_owner_note` ON `journal_records` (`user_id`,`day_note_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `journal_records_source_key_unique` ON `journal_records` (`user_id`,`source_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `journal_records_active_achievement` ON `journal_records` (`user_id`,`outcome_id`) WHERE kind = 'achievement' AND withdrawn_at IS NULL;--> statement-breakpoint
CREATE TABLE `journal_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`period_type` text NOT NULL,
	`period_start` text NOT NULL,
	`status` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`snapshot_json` text NOT NULL,
	`progressed` text DEFAULT '' NOT NULL,
	`did_not` text DEFAULT '' NOT NULL,
	`change` text DEFAULT '' NOT NULL,
	`saved_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "journal_reviews_period" CHECK(period_type IN ('week', 'month')),
	CONSTRAINT "journal_reviews_status" CHECK(status IN ('draft', 'closed')),
	CONSTRAINT "journal_reviews_snapshot_json" CHECK(json_valid(snapshot_json) AND length(snapshot_json) <= 1000000)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `journal_reviews_owner_period_revision` ON `journal_reviews` (`user_id`,`period_type`,`period_start`,`revision`);--> statement-breakpoint
CREATE TABLE `journal_weeks` (
	`user_id` text NOT NULL,
	`week_start` text NOT NULL,
	`intentions_set_at` text,
	`original_intentions_json` text DEFAULT '{}' NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `week_start`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "journal_weeks_originals_json" CHECK(json_valid(original_intentions_json) AND length(original_intentions_json) <= 100000),
	CONSTRAINT "journal_weeks_revision" CHECK(revision >= 0)
);
