import { describe, expect, it } from 'vitest';
import { dayKey } from '@myactivity/shared/domain/dates';
import {
  calendarUrl,
  parseCalendarSearch,
  stepCalendarDate,
} from '../src/features/calendar/view-state';
import {
  signInDestination,
  signInHref,
  workspaceDate,
  workspaceHref,
  workspaceUrl,
  workspaceView,
} from '../src/features/workspace/routes';

describe('workspace routes', () => {
  it('maps the home destinations to real router URLs', () => {
    expect(workspaceHref('calendar')).toBe('/calendar');
    expect(workspaceHref('inbox')).toBe('/someday');
    expect(workspaceView('/calendar')).toBe('calendar');
    expect(workspaceView('/someday')).toBe('inbox');
  });
  it('round trips project IDs, including namespaced imported IDs', () => {
    const view = 'project:account:demo:project' as const;
    expect(workspaceView(workspaceHref(view))).toBe(view);
  });
  it('keeps protected deep links through sign-in', () => {
    const destination = '/calendar?view=week&date=2026-10-07';
    expect(
      signInHref('/calendar', '?view=week&date=2026-10-07'),
    ).toBe('/sign-in?next=' + encodeURIComponent(destination));
    expect(signInDestination(destination)).toBe(destination);
    expect(signInDestination('/writing')).toBe('/writing');
    expect(signInDestination('/projects/account%3Ademo')).toBe(
      '/projects/account%3Ademo',
    );
    expect(signInHref('/')).toBe('/sign-in');
  });
  it('rejects external and invalid sign-in return destinations', () => {
    for (const destination of [
      null,
      '',
      'https://example.test',
      '//example.test',
      '/\\example.test',
      '/api/me',
      '/sign-in',
      '/calendar/../api/me',
    ])
      expect(signInDestination(destination)).toBe('/calendar?view=day');
  });
  it('validates calendar days from URLs', () => {
    expect(workspaceDate('2028-02-29', '2026-10-07')).toBe('2028-02-29');
    for (const date of [
      null,
      '',
      'not-a-date',
      '2026-02-29',
      '2026-13-07',
      '2026-2-7',
    ])
      expect(workspaceDate(date, '2026-10-07')).toBe('2026-10-07');
  });
  it('represents project layouts in shareable URLs', () => {
    expect(workspaceUrl('project:work', 'board')).toBe(
      '/projects/work?layout=board',
    );
  });
  it('parses the calendar search with zod-backed defaults', () => {
    const today = dayKey();
    expect(parseCalendarSearch({})).toEqual({ view: 'week', date: today });
    expect(parseCalendarSearch({ view: 'day' })).toEqual({
      view: 'day',
      date: today,
    });
    expect(parseCalendarSearch({ view: 'nonsense', date: 'nope' })).toEqual({
      view: 'week',
      date: today,
    });
    expect(parseCalendarSearch({ view: 'day', date: '2026-02-29' })).toEqual({
      view: 'day',
      date: today,
    });
  });
  it('builds calendar URLs and steps periods per view', () => {
    expect(calendarUrl('week', '2026-11-23')).toBe(
      '/calendar?view=week&date=2026-11-23',
    );
    // Week steps move a whole Monday-start week; month steps the month.
    expect(stepCalendarDate('week', '2026-11-26', 1)).toBe('2026-11-30');
    expect(stepCalendarDate('week', '2026-11-26', -1)).toBe('2026-11-16');
    expect(stepCalendarDate('month', '2026-11-26', -1)).toBe('2026-10-01');
    expect(stepCalendarDate('day', '2026-11-26', 1)).toBe('2026-11-27');
  });
});
