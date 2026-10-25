import { describe, expect, it } from 'vitest';
import {
  signInDestination,
  signInHref,
  workspaceDate,
  workspaceHref,
  workspaceUrl,
  workspaceView,
} from '../src/features/workspace/routes';

describe('workspace routes', () => {
  it('maps the home destinations to real App Router URLs', () => {
    expect(workspaceHref('upcoming')).toBe('/week');
    expect(workspaceHref('inbox')).toBe('/someday');
    expect(workspaceView('/week')).toBe('upcoming');
    expect(workspaceView('/someday')).toBe('inbox');
  });
  it('round trips project IDs, including namespaced imported IDs', () => {
    const view = 'project:account:demo:project' as const;
    expect(workspaceView(workspaceHref(view))).toBe(view);
  });
  it('keeps protected deep links through sign-in', () => {
    const destination = '/week?date=2026-10-07&layout=board';
    expect(signInHref('/week', '?date=2026-10-07&layout=board')).toBe(
      '/sign-in?next=' + encodeURIComponent(destination),
    );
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
      '/week/../api/me',
    ])
      expect(signInDestination(destination)).toBe('/week');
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
  it('represents week and project layouts in shareable URLs', () => {
    expect(workspaceUrl('upcoming', '2026-10-07', 'board')).toBe(
      '/week?date=2026-10-07&layout=board',
    );
    expect(workspaceUrl('project:work', '2026-10-07', 'board')).toBe(
      '/projects/work?layout=board',
    );
  });
});
