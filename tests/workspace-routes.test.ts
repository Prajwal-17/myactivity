import { describe, expect, it } from 'vitest';
import { workspaceHref, workspaceView } from '../src/features/workspace/routes';

describe('workspace routes', () => {
  it('maps the home destinations to real App Router URLs', () => {
    expect(workspaceHref('upcoming')).toBe('/week');
    expect(workspaceHref('inbox')).toBe('/someday');
    expect(workspaceHref('calendar')).toBe('/calendar');
    expect(workspaceHref('curiosity')).toBe('/curiosity');
    expect(workspaceView('/calendar')).toBe('calendar');
    expect(workspaceView('/curiosity')).toBe('curiosity');
    expect(workspaceView('/week')).toBe('upcoming');
    expect(workspaceView('/someday')).toBe('inbox');
  });
  it('round trips project IDs, including namespaced imported IDs', () => {
    const view = 'project:account:demo:project' as const;
    expect(workspaceView(workspaceHref(view))).toBe(view);
  });
});
