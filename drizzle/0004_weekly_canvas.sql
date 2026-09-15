WITH RECURSIVE ancestry(id, root_id) AS (
  SELECT id, id FROM tasks WHERE parent_id IS NULL
  UNION ALL SELECT t.id, a.root_id FROM tasks t JOIN ancestry a ON t.parent_id=a.id
) UPDATE tasks SET parent_id=(SELECT CASE WHEN id=root_id THEN NULL ELSE root_id END FROM ancestry WHERE ancestry.id=tasks.id),
  week='someday', assigned_date=NULL, color='none', collapsed=0, revision=revision+1;
--> statement-breakpoint
CREATE TRIGGER tasks_one_level_insert BEFORE INSERT ON tasks WHEN NEW.parent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Subtasks cannot contain more subtasks') WHERE NEW.parent_id=NEW.id OR EXISTS (SELECT 1 FROM tasks WHERE id=NEW.parent_id AND parent_id IS NOT NULL);
END;
--> statement-breakpoint
CREATE TRIGGER tasks_one_level_update BEFORE UPDATE OF parent_id ON tasks WHEN NEW.parent_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Subtasks cannot contain more subtasks') WHERE NEW.parent_id=NEW.id OR EXISTS (SELECT 1 FROM tasks WHERE id=NEW.parent_id AND parent_id IS NOT NULL) OR EXISTS (SELECT 1 FROM tasks WHERE parent_id=NEW.id);
END;
