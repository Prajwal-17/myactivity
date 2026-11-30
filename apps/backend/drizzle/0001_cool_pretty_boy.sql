CREATE TABLE `weekly_notes` (
	`user_id` text NOT NULL,
	`week_start` text NOT NULL,
	`plan` text DEFAULT '' NOT NULL,
	`review` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `week_start`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "weekly_notes_week_start_valid" CHECK(week_start GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
