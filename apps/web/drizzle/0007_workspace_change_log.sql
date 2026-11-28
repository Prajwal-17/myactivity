CREATE TABLE `workspace_changes` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`entity` text NOT NULL,
	`row_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "workspace_changes_entity_valid" CHECK(entity IN ('task', 'project', 'attachment'))
);
--> statement-breakpoint
CREATE INDEX `workspace_changes_user_seq` ON `workspace_changes` (`user_id`,`seq`);