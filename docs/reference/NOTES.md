# Reference observations

Inspected the authenticated TickTick web application, read-only, on 22 September 2026. Saving screenshots was left pending explicit permission after automatic approval review rejected persistence of private task text. No TickTick tasks were created, edited, completed, or deleted.

- Desktop: charcoal navigation rail (~50 px), separate darker list sidebar (~210 px), fine panel dividers, compact task rows (~40 px), blue selection and scheduling accent. Small regular-weight text, stronger group headings. Title and date/list metadata share a row. Description and checklist text appear in the detail pane only.
- Today: overdue group precedes today's group. Completed tasks form a collapsible group. Add-task input sits above the scrolling task list. Selecting a row opens the right detail pane and puts the task identity into the URL.
- Detail: schedule control above large editable title; description editor below; child-task rows in their own region; list control at the bottom.
- Date picker: month header, weekday grid, separate Time and Repeat rows, Clear and OK footer. Excluded TickTick features (duration and reminder) will not be reproduced.
- Repeat menu: daily, weekly on selected day, monthly by date, yearly, weekdays, custom. Custom uses interval/frequency, weekday buttons, scheduled/completion basis, and repeat-end setting, with Cancel and OK.
- Calendar: compact navigation header with date, mode selection, Today and arrows. Separate date-only lane above fine hourly grid. Our implementation retains only Week and 3-day and uses compact start markers without duration.

Remaining comparison states are tracked in ../ACCEPTANCE.md. UI inspections may show personal task names, so notes intentionally record only layout and behavior.
