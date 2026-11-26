-- plans/05 §4.1: `end_time` needs a cross-column CHECK, which SQLite cannot
-- ALTER into an existing table, so the migration rebuilds `tasks` and copies
-- every row (end_time starts NULL). Foreign keys are suspended for the
-- rebuild and re-enabled before the indexes are recreated, so any violated
-- reference fails the migration at commit time instead of passing silently.
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`project_id` text,
	`parent_id` text,
	`title` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`due_date` text,
	`due_time` text,
	`end_time` text,
	`completed_at` text,
	`position` real DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`parent_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "tasks_title_valid" CHECK(length(trim(title)) > 0),
	CONSTRAINT "tasks_time_requires_date" CHECK(due_time IS NULL OR due_date IS NOT NULL),
	CONSTRAINT "tasks_end_time_requires_schedule" CHECK(end_time IS NULL OR (due_date IS NOT NULL AND due_time IS NOT NULL))
);
--> statement-breakpoint
INSERT INTO `__new_tasks`("id", "user_id", "project_id", "parent_id", "title", "notes", "due_date", "due_time", "end_time", "completed_at", "position", "created_at", "updated_at") SELECT "id", "user_id", "project_id", "parent_id", "title", "notes", "due_date", "due_time", NULL, "completed_at", "position", "created_at", "updated_at" FROM `tasks`;--> statement-breakpoint
DROP TABLE `tasks`;--> statement-breakpoint
ALTER TABLE `__new_tasks` RENAME TO `tasks`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `tasks_user_parent_position_created` ON `tasks` (`user_id`,`parent_id`,`position`,`created_at`);--> statement-breakpoint
CREATE INDEX `tasks_user_project_parent_position_created` ON `tasks` (`user_id`,`project_id`,`parent_id`,`position`,`created_at`);