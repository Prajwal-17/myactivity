DELETE FROM thread_workspaces
WHERE user_id IN (SELECT user_id FROM thread_demo_sessions);

DROP TABLE thread_demo_sessions;
