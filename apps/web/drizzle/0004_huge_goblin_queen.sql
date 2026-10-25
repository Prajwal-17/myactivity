DROP INDEX `writing_user_created_id`;--> statement-breakpoint
ALTER TABLE `writing` ADD `entry_time` text DEFAULT '00:00' NOT NULL;--> statement-breakpoint
UPDATE `writing` SET `entry_time` = COALESCE(strftime('%H:%M', `created_at`, '+5 hours', '+30 minutes'), '00:00');--> statement-breakpoint
CREATE INDEX `writing_user_created_id` ON `writing` (`user_id`,`entry_date`,`entry_time`,`created_at`,`id`);
