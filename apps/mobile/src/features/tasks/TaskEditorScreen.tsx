import { useRef } from 'react';
import { useLocalSearchParams } from 'expo-router';
import type { Task } from '@myactivity/shared/domain';
import { Status } from '@/components/ui/feedback';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { findTask } from './task-actions';
import { TaskEditor } from './editor/TaskEditor';

export function TaskEditorScreen() {
  const { id, date, projectId, parentId, list, sectionId } =
    useLocalSearchParams<{
      id: string;
      date?: string;
      projectId?: string;
      parentId?: string;
      list?: 'inbox' | 'anytime' | 'someday';
      sectionId?: string;
    }>();
  const workspace = useWorkspace();
  const cached = useRef<{ id: string; task: Task } | null>(null);
  const currentTask = id === 'new' ? undefined : findTask(workspace, id);
  if (currentTask && cached.current?.id !== id)
    cached.current = { id, task: currentTask };
  if (!workspace.ready) return <Status title="Loading task" busy />;
  const existing =
    id === 'new'
      ? undefined
      : cached.current?.id === id
        ? cached.current.task
        : undefined;
  if (id !== 'new' && !existing)
    return (
      <Status
        title="Task unavailable"
        message="It may have been removed. Go back and refresh your workspace."
      />
    );
  return (
    <TaskEditor
      key={id}
      existing={existing}
      date={date}
      projectId={projectId}
      parentId={parentId}
      list={list}
      sectionId={sectionId}
    />
  );
}
