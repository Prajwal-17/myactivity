ALTER TABLE tasks ADD COLUMN day_part TEXT
  CONSTRAINT tasks_day_part_requires_date
  CHECK (day_part IS NULL OR (due_date IS NOT NULL AND day_part IN ('morning', 'afternoon', 'evening')));
