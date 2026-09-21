# Current preview

Branch: `codex/current-snooze-preview`. Local development only.

Start with `pnpm db:local` and `pnpm dev --host 127.0.0.1 --port 3000`, then open http://localhost:3000. Google sign-in uses the ignored local `.dev.vars` settings.

- Current shows active root tasks across weeks. A feature shows its first unfinished step (a step with an arrived work day takes precedence). Open it for its checklist and notes.
- The clock offers one hour, tomorrow at 9 AM, two days, a custom local date/time, or Later without a return time.
- Snoozed tasks live in collapsed Later and return automatically when the time arrives, including when reopening the app. This is an in-app return, not a notification.
- The check settles a task; Settled is collapsed. Return restores it to Current.
- Dates is a secondary calendar for optional work days. A subtask can have a date in any week independently of its parent. A dated child under a hidden parent surfaces on its work day. Dates are work days, not deadline tracking.
- Current has no weekly reset or weekly focus field. Existing weekly focus data is preserved but not shown.

Verify: `pnpm check`, `pnpm test:attention`, `pnpm build`. The older `pnpm test` command still references unavailable test files.
