import { describe, expect, it } from 'vitest';
import {
  MAX_PROJECT_NAME_LENGTH,
  MAX_TASK_NOTES_LENGTH,
  MAX_TASK_TITLE_LENGTH,
  projectDescriptionLimit,
  trashListDestinations,
} from '../src/domain/constants';
import { projectWriteSchema, taskWriteSchema } from '../src/domain/types';

describe('shared validation rules', () => {
  it('accepts the title and notes limits and rejects longer task fields', () => {
    const task = {
      id: 'task',
      title: 'a'.repeat(MAX_TASK_TITLE_LENGTH),
      notes: 'a'.repeat(MAX_TASK_NOTES_LENGTH),
      projectId: null,
      parentId: null,
      date: null,
      time: null,
      completedAt: null,
      position: 0,
    };
    expect(taskWriteSchema.safeParse(task).success).toBe(true);
    expect(
      taskWriteSchema.safeParse({ ...task, title: task.title + 'a' }).success,
    ).toBe(false);
    expect(
      taskWriteSchema.safeParse({ ...task, notes: task.notes + 'a' }).success,
    ).toBe(false);
  });

  it('enforces the project name and description limits', () => {
    const project = {
      id: 'project',
      name: 'a'.repeat(MAX_PROJECT_NAME_LENGTH),
      description: 'a'.repeat(projectDescriptionLimit),
      color: 'blue',
    };
    expect(projectWriteSchema.safeParse(project).success).toBe(true);
    expect(
      projectWriteSchema.safeParse({ ...project, name: project.name + 'a' })
        .success,
    ).toBe(false);
    expect(
      projectWriteSchema.safeParse({
        ...project,
        description: project.description + 'a',
      }).success,
    ).toBe(false);
  });

  it('keeps the supported list restore destinations stable', () => {
    expect(trashListDestinations).toEqual([
      'inbox',
      'today',
      'upcoming',
      'anytime',
      'someday',
    ]);
  });
});
