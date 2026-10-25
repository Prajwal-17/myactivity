CREATE TABLE `writing` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`content` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "writing_content_valid" CHECK(length(trim(content)) > 0 AND length(content) <= 10000)
);
--> statement-breakpoint
CREATE INDEX `writing_user_created_id` ON `writing` (`user_id`,`created_at`,`id`);