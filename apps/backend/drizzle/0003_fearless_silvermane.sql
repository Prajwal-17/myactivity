-- Preserve existing writing and derive its entry date in the app's timezone.
CREATE TABLE `writing_with_dates` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL,
  `content` text NOT NULL,
  `entry_date` text NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
  CONSTRAINT "writing_content_valid" CHECK(length(trim(content)) > 0 AND length(content) <= 10000)
);
--> statement-breakpoint
INSERT INTO `writing_with_dates` (`id`, `user_id`, `content`, `entry_date`, `created_at`, `updated_at`)
SELECT `id`, `user_id`, `content`, strftime('%Y-%m-%d', `created_at`, '+5 hours', '+30 minutes'), `created_at`, `updated_at` FROM `writing`;
--> statement-breakpoint
DROP TABLE `writing`;
--> statement-breakpoint
ALTER TABLE `writing_with_dates` RENAME TO `writing`;
--> statement-breakpoint
CREATE INDEX `writing_user_created_id` ON `writing` (`user_id`, `entry_date`, `created_at`, `id`);
