-- Local-only sample workspace. Sign in once before running so a local user exists.
-- Stable, user-scoped IDs make this safe to run repeatedly.

INSERT INTO projects (
  id,
  user_id,
  name,
  color,
  archived,
  position,
  created_at,
  updated_at
)
SELECT
  id || ':demo:launch',
  id,
  'Demo launch',
  'green',
  0,
  9000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  archived = 0,
  updated_at = excluded.updated_at;

INSERT INTO projects (
  id,
  user_id,
  name,
  color,
  archived,
  position,
  created_at,
  updated_at
)
SELECT
  id || ':demo:home',
  id,
  'Home base',
  'orange',
  0,
  10000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  archived = 0,
  updated_at = excluded.updated_at;

INSERT INTO projects (
  id,
  user_id,
  name,
  color,
  archived,
  position,
  created_at,
  updated_at
)
SELECT
  id || ':demo:archive',
  id,
  'Archived experiments',
  'green',
  1,
  11000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  archived = 1,
  updated_at = excluded.updated_at;

INSERT INTO tasks (
  id,
  user_id,
  project_id,
  parent_id,
  title,
  notes,
  due_date,
  due_time,
  completed_at,
  position,
  created_at,
  updated_at
)
SELECT
  id || ':demo:inbox',
  id,
  NULL,
  NULL,
  'Capture ideas for the next planning cycle',
  'An unscheduled task with notes for Someday and search.',
  NULL,
  NULL,
  NULL,
  9000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  title = excluded.title,
  notes = excluded.notes,
  updated_at = excluded.updated_at;

INSERT INTO tasks (
  id, user_id, project_id, parent_id, title, notes, due_date, due_time,
  completed_at, position, created_at, updated_at
)
SELECT
  id || ':demo:overdue',
  id,
  id || ':demo:launch',
  NULL,
  'Confirm launch dependencies',
  'Overdue, project-owned, and timed.',
  date('now', '-2 days'),
  '10:30',
  NULL,
  10000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  due_date = excluded.due_date,
  due_time = excluded.due_time,
  completed_at = NULL,
  updated_at = excluded.updated_at;

INSERT INTO tasks (
  id, user_id, project_id, parent_id, title, notes, due_date, due_time,
  completed_at, position, created_at, updated_at
)
SELECT
  id || ':demo:today-parent',
  id,
  id || ':demo:launch',
  NULL,
  'Prepare the launch review',
  'Parent task used by list, Kanban, grouping, and drag-and-drop.',
  date('now'),
  '16:00',
  NULL,
  11000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  due_date = excluded.due_date,
  due_time = excluded.due_time,
  completed_at = NULL,
  updated_at = excluded.updated_at;

INSERT INTO tasks (
  id, user_id, project_id, parent_id, title, notes, due_date, due_time,
  completed_at, position, created_at, updated_at
)
SELECT
  id || ':demo:today-child-one',
  id,
  id || ':demo:launch',
  id || ':demo:today-parent',
  'Check keyboard and touch interactions',
  '',
  date('now'),
  NULL,
  NULL,
  0,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  completed_at = NULL,
  updated_at = excluded.updated_at;

INSERT INTO tasks (
  id, user_id, project_id, parent_id, title, notes, due_date, due_time,
  completed_at, position, created_at, updated_at
)
SELECT
  id || ':demo:today-child-two',
  id,
  id || ':demo:launch',
  id || ':demo:today-parent',
  'Review responsive spacing',
  '',
  date('now'),
  NULL,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour'),
  1024,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  completed_at = excluded.completed_at,
  updated_at = excluded.updated_at;

INSERT INTO tasks (
  id, user_id, project_id, parent_id, title, notes, due_date, due_time,
  completed_at, position, created_at, updated_at
)
SELECT
  id || ':demo:week',
  id,
  id || ':demo:home',
  NULL,
  'Plan a distraction-free Saturday',
  'A second project makes project grouping meaningful.',
  date('now', '-' || ((CAST(strftime('%w', 'now') AS integer) + 6) % 7) || ' days', '+5 days'),
  NULL,
  NULL,
  12000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  due_date = excluded.due_date,
  completed_at = NULL,
  updated_at = excluded.updated_at;

INSERT INTO tasks (
  id, user_id, project_id, parent_id, title, notes, due_date, due_time,
  completed_at, position, created_at, updated_at
)
SELECT
  id || ':demo:next-week',
  id,
  id || ':demo:launch',
  NULL,
  'Draft the follow-up roadmap',
  'A future scheduled task.',
  date('now', '-' || ((CAST(strftime('%w', 'now') AS integer) + 6) % 7) || ' days', '+9 days'),
  '09:00',
  NULL,
  13000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  due_date = excluded.due_date,
  due_time = excluded.due_time,
  completed_at = NULL,
  updated_at = excluded.updated_at;

INSERT INTO tasks (
  id, user_id, project_id, parent_id, title, notes, due_date, due_time,
  completed_at, position, created_at, updated_at
)
SELECT
  id || ':demo:completed',
  id,
  id || ':demo:launch',
  NULL,
  'Publish the weekly progress update',
  'Completed history and the Hide completed option.',
  date('now'),
  '11:00',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 hours'),
  14000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  due_date = excluded.due_date,
  due_time = excluded.due_time,
  completed_at = excluded.completed_at,
  updated_at = excluded.updated_at;

INSERT INTO tasks (
  id, user_id, project_id, parent_id, title, notes, due_date, due_time,
  completed_at, position, created_at, updated_at
)
SELECT
  id || ':demo:archived',
  id,
  id || ':demo:archive',
  NULL,
  'Archived project task',
  'Visible only when the archived project is opened.',
  NULL,
  NULL,
  NULL,
  15000,
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(id) DO UPDATE SET
  updated_at = excluded.updated_at;

INSERT INTO weekly_notes (
  user_id,
  week_start,
  plan,
  review,
  created_at,
  updated_at
)
SELECT
  id,
  date('now', '-' || ((CAST(strftime('%w', 'now') AS integer) + 6) % 7) || ' days'),
  '## Outcome\n\nShip the core workflow with calm, reliable interactions.\n\n- Protect focused work\n- Verify desktop and mobile',
  '## Review\n\nCapture what worked, what changed, and the next useful step.',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM user
ORDER BY created_at
LIMIT 1
ON CONFLICT(user_id, week_start) DO UPDATE SET
  plan = excluded.plan,
  review = excluded.review,
  updated_at = excluded.updated_at;
