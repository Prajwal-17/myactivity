CREATE TABLE `file_cleanup` (
	`object_key` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `file_cleanup_owner` ON `file_cleanup` (`user_id`);--> statement-breakpoint
CREATE TABLE `note_receipts` (
	`user_id` text NOT NULL,
	`mutation_id` text NOT NULL,
	`hash` text NOT NULL,
	`acknowledgement` text NOT NULL,
	PRIMARY KEY(`user_id`, `mutation_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`revision` integer NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notes_owner_updated_id` ON `notes` (`user_id`,`updated_at`,`id`);--> statement-breakpoint
CREATE TABLE `__new_workspace_changes` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`entity` text NOT NULL,
	`row_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "workspace_changes_entity_valid" CHECK(entity IN ('task', 'project', 'attachment', 'note'))
);
--> statement-breakpoint
INSERT INTO `__new_workspace_changes`("seq", "user_id", "entity", "row_id") SELECT "seq", "user_id", "entity", "row_id" FROM `workspace_changes`;--> statement-breakpoint
UPDATE sqlite_sequence
SET seq = max(seq, (SELECT seq FROM sqlite_sequence WHERE name = 'workspace_changes'))
WHERE name = '__new_workspace_changes'
  AND EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = 'workspace_changes');
--> statement-breakpoint
INSERT INTO sqlite_sequence(name, seq)
SELECT '__new_workspace_changes', seq FROM sqlite_sequence
WHERE name = 'workspace_changes'
  AND NOT EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = '__new_workspace_changes');
--> statement-breakpoint
DROP TABLE `workspace_changes`;--> statement-breakpoint
ALTER TABLE `__new_workspace_changes` RENAME TO `workspace_changes`;--> statement-breakpoint
CREATE INDEX `workspace_changes_user_seq` ON `workspace_changes` (`user_id`,`seq`);
--> statement-breakpoint
CREATE TRIGGER queue_task_file_cleanup BEFORE DELETE ON tasks
BEGIN
  INSERT OR IGNORE INTO file_cleanup(object_key, user_id)
    SELECT object_key, user_id FROM attachments
    WHERE user_id = OLD.user_id AND task_id = OLD.id;
  INSERT INTO workspace_changes(user_id, entity, row_id)
    SELECT OLD.user_id, 'task', OLD.id WHERE EXISTS (SELECT 1 FROM user WHERE id = OLD.user_id);
END;
