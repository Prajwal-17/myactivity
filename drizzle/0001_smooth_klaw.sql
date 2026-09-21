CREATE TABLE `weekly_focus` (
	`week` text PRIMARY KEY NOT NULL,
	`statement` text DEFAULT '' NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `tasks` ADD `attention` text DEFAULT 'next' NOT NULL;
