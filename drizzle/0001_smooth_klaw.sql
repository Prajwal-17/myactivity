CREATE TABLE `weekly_focus` (
	`week` text PRIMARY KEY NOT NULL,
	`statement` text DEFAULT '' NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `tasks` ADD `attention` text DEFAULT 'next' NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `is_commitment` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `due_date` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `snoozed_until` text;