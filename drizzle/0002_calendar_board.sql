CREATE TABLE `curiosity_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`question` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`position` real DEFAULT 0 NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `curiosity_owner_position` ON `curiosity_items` (`user_id`,`position`);--> statement-breakpoint
CREATE TABLE `planning_items` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`lineage_id` text NOT NULL,
	`origin_week_start` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`original_title` text NOT NULL,
	`original_anchor_kind` text,
	`original_start` text,
	`original_end` text,
	`intended_anchor_kind` text,
	`intended_start` text,
	`intended_end` text,
	`was_planned` integer NOT NULL,
	`parent_outcome_id` text,
	`position` real DEFAULT 0 NOT NULL,
	`disposition` text DEFAULT 'open' NOT NULL,
	`completed_on` text,
	`completed_at` text,
	`carried_from_id` text,
	`carried_to_id` text,
	`source_curiosity_id` text,
	`source_task_id` text,
	`source_key` text,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`parent_outcome_id`) REFERENCES `planning_items`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`carried_from_id`) REFERENCES `planning_items`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`carried_to_id`) REFERENCES `planning_items`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`source_curiosity_id`) REFERENCES `curiosity_items`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`source_task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "planning_kind" CHECK(kind IN ('work', 'outcome')),
	CONSTRAINT "planning_disposition" CHECK(disposition IN ('open','done','rescheduled','dropped')),
	CONSTRAINT "planning_ranges" CHECK((was_planned = 1 AND original_anchor_kind IN ('dates','weeks') AND intended_anchor_kind IN ('dates','weeks') AND original_start IS NOT NULL AND original_end >= original_start AND intended_start IS NOT NULL AND intended_end >= intended_start) OR (was_planned = 0 AND kind = 'work' AND original_anchor_kind IS NULL AND original_start IS NULL AND original_end IS NULL AND intended_anchor_kind IS NULL AND intended_start IS NULL AND intended_end IS NULL)),
	CONSTRAINT "planning_actual" CHECK((disposition = 'done' AND completed_on IS NOT NULL AND completed_at IS NOT NULL) OR (disposition <> 'done' AND completed_on IS NULL AND completed_at IS NULL))
);
--> statement-breakpoint
CREATE INDEX `planning_owner_origin_position` ON `planning_items` (`user_id`,`origin_week_start`,`position`);--> statement-breakpoint
CREATE INDEX `planning_owner_original` ON `planning_items` (`user_id`,`original_start`);--> statement-breakpoint
CREATE INDEX `planning_owner_intended` ON `planning_items` (`user_id`,`intended_start`);--> statement-breakpoint
CREATE INDEX `planning_owner_completed` ON `planning_items` (`user_id`,`completed_on`);--> statement-breakpoint
CREATE UNIQUE INDEX `planning_owner_source` ON `planning_items` (`user_id`,`source_key`);--> statement-breakpoint
CREATE TABLE `planning_months` (
	`user_id` text NOT NULL,
	`month` text NOT NULL,
	`focus` text DEFAULT '' NOT NULL,
	`original_focus` text DEFAULT '' NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `month`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `planning_operations` (
	`user_id` text NOT NULL,
	`operation_id` text NOT NULL,
	`action` text NOT NULL,
	`payload` text NOT NULL,
	`result_json` text NOT NULL,
	`execution_id` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `operation_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `planning_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`period_type` text NOT NULL,
	`period_start` text NOT NULL,
	`status` text NOT NULL,
	`revision` integer NOT NULL,
	`snapshot_json` text NOT NULL,
	`progressed` text NOT NULL,
	`did_not` text NOT NULL,
	`change` text NOT NULL,
	`saved_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `planning_review_revision` ON `planning_reviews` (`user_id`,`period_type`,`period_start`,`revision`);