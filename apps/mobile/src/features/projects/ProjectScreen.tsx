import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Crypto from 'expo-crypto';
import Sortable from 'react-native-sortables';
import type { Project, ProjectHeading, Task } from '@myactivity/shared/domain';
import { maxProjectHeadings } from '@myactivity/shared/domain';
import {
  MAX_PROJECT_NAME_LENGTH,
  projectDescriptionLimit,
} from '@myactivity/shared/domain/constants';
import { Controller } from 'react-hook-form';
import { WorkspaceScreen } from '@/components/WorkspaceScreen';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { NativeMenu } from '@/components/ui/native-menu';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import { TaskRow } from '@/features/tasks/TaskRow';
import { TaskActions } from '@/features/tasks/TaskActions';
import { findTask } from '@/features/tasks/task-actions';
import { Button } from '@/components/ui/button';
import { UndoFeedback } from '@/features/tasks/UndoFeedback';
import { InlineError } from '@/components/ui/feedback';
import { ProjectProgressRing } from './ProjectProgressRing';
import { useProjectEditor } from './editor/use-project-editor';

export function ProjectScreen({ projectId }: { projectId: string }) {
  const workspace = useWorkspace();
  const router = useRouter();
  const confirm = useConfirm();
  const project = workspace.projects.find((item) => item.id === projectId);
  const [showHistory, setShowHistory] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tasks = workspace.tasks.filter(
    (task) => task.projectId === projectId && !task.parentId,
  );
  const open = tasks.filter((task) => !task.done);
  const completed = tasks
    .filter((task) => task.done)
    .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
  const visibleIds = (showHistory ? [...open, ...completed] : open).flatMap(
    (task) => [
      task.id,
      ...(expanded.has(task.id) ? task.subtasks.map((child) => child.id) : []),
    ],
  );
  const visibleSelection = visibleIds
    .filter((id) => selected.has(id))
    .flatMap((id) => findTask(workspace, id) ?? []);
  function toggleSelection(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  async function commit(transform: Parameters<typeof workspace.commit>[0]) {
    try {
      if (!(await workspace.commit(transform)))
        setError('Could not save. Please retry.');
      else setError(null);
    } catch {
      setError('Could not save. Please retry.');
    }
  }
  function updateHeadings(
    update: (headings: ProjectHeading[]) => ProjectHeading[],
  ) {
    void commit((previous) => ({
      ...previous,
      projects: previous.projects.map((item) =>
        item.id === projectId
          ? { ...item, headings: update(item.headings ?? []) }
          : item,
      ),
    }));
  }
  function headingAction(id: string, action: string) {
    if (action === 'delete') {
      confirm({
        title: 'Delete heading?',
        message: 'Tasks under this heading will remain in the project.',
        icon: 'delete',
        confirmLabel: 'Delete heading',
        onConfirm: () =>
          void commit((previous) => ({
            projects: previous.projects.map((item) =>
              item.id === projectId
                ? {
                    ...item,
                    headings: (item.headings ?? []).filter(
                      (heading) => heading.id !== id,
                    ),
                  }
                : item,
            ),
            tasks: previous.tasks.map((task) =>
              task.projectId === projectId && task.headingId === id
                ? { ...task, headingId: null }
                : task,
            ),
          })),
      });
    } else
      updateHeadings((headings) => {
        const result = [...headings];
        const index = result.findIndex((item) => item.id === id);
        const next = index + (action === 'up' ? -1 : 1);
        if (index >= 0 && next >= 0 && next < result.length) {
          const [item] = result.splice(index, 1);
          result.splice(next, 0, item);
        }
        return result;
      });
  }
  function action(id: string) {
    if (!project) return;
    if (id === 'select') setSelecting(true);
    if (id === 'heading')
      updateHeadings((headings) =>
        headings.length < maxProjectHeadings
          ? [...headings, { id: Crypto.randomUUID(), name: 'New heading' }]
          : headings,
      );
    if (id === 'archive')
      void commit((previous) => ({
        ...previous,
        projects: previous.projects.map((item) =>
          item.id === projectId ? { ...item, archived: !item.archived } : item,
        ),
      }));
    if (id === 'duplicate') {
      const newId = Crypto.randomUUID();
      void commit((previous) => {
        const source = previous.projects.find((item) => item.id === projectId);
        if (!source) return previous;
        const headingIds = new Map(
          (source.headings ?? []).map((heading) => [
            heading.id,
            Crypto.randomUUID(),
          ]),
        );
        const sourceTasks = previous.tasks.filter(
          (task) => task.projectId === projectId,
        );
        const taskIds = new Map(
          sourceTasks.flatMap((task) => [
            [task.id, Crypto.randomUUID()] as const,
            ...task.subtasks.map(
              (child) => [child.id, Crypto.randomUUID()] as const,
            ),
          ]),
        );
        return {
          projects: [
            ...previous.projects,
            {
              ...source,
              id: newId,
              name: `${source.name} copy`.slice(0, MAX_PROJECT_NAME_LENGTH),
              archived: false,
              headings: source.headings?.map((heading) => ({
                ...heading,
                id: headingIds.get(heading.id)!,
              })),
            },
          ],
          tasks: [
            ...previous.tasks,
            ...sourceTasks.map((task) => ({
              ...task,
              id: taskIds.get(task.id)!,
              projectId: newId,
              parentId: task.parentId
                ? (taskIds.get(task.parentId) ?? null)
                : null,
              headingId: task.headingId
                ? (headingIds.get(task.headingId) ?? null)
                : null,
              subtasks: task.subtasks.map((child) => ({
                ...child,
                id: taskIds.get(child.id)!,
                projectId: newId,
                parentId: taskIds.get(task.id)!,
              })),
            })),
          ],
        };
      });
    }
    if (id === 'delete')
      confirm({
        title: 'Delete project?',
        message: 'Its tasks will be kept without a project.',
        icon: 'delete',
        confirmLabel: 'Delete project',
        onConfirm: () =>
          void workspace
            .commit((previous) => ({
              projects: previous.projects.filter(
                (item) => item.id !== projectId,
              ),
              tasks: previous.tasks.map((task) =>
                task.projectId === projectId
                  ? { ...task, projectId: null, headingId: null }
                  : task,
              ),
            }))
            .then((ok) => {
              if (ok) router.dismissTo('/projects');
              else setError('Could not delete the project. Please retry.');
            }),
      });
  }
  type ProjectRow =
    | { kind: 'task'; task: Task }
    | { kind: 'heading'; heading: ProjectHeading };
  const headings = project?.headings ?? [];
  const rows: ProjectRow[] = [
    ...open
      .filter(
        (task) =>
          !task.headingId ||
          !headings.some((heading) => heading.id === task.headingId),
      )
      .map((task) => ({ kind: 'task' as const, task })),
    ...headings.flatMap((heading) => [
      { kind: 'heading' as const, heading },
      ...open
        .filter((task) => task.headingId === heading.id)
        .map((task) => ({ kind: 'task' as const, task })),
    ]),
  ];
  function moveTask(from: number, to: number) {
    const active = rows[from];
    const target = rows[to];
    if (!active || active.kind !== 'task' || !target || from === to) return;
    let headingId: string | null = null;
    for (let index = to; index >= 0; index--) {
      const row = rows[index];
      if (row.kind === 'heading') {
        headingId = row.heading.id;
        break;
      }
    }
    // A heading itself represents the beginning of that section, including an empty section.
    const following =
      target.kind === 'heading'
        ? rows
            .slice(to + 1)
            .find((row) => row.kind === 'task' || row.kind === 'heading')
        : undefined;
    const preceding =
      target.kind === 'heading'
        ? rows
            .slice(0, to)
            .reverse()
            .find((row) => row.kind === 'task')
        : undefined;
    const anchor =
      target.kind === 'task'
        ? target.task.id
        : following?.kind === 'task'
          ? following.task.id
          : preceding?.kind === 'task'
            ? preceding.task.id
            : null;
    const after =
      target.kind === 'task' ? from < to : following?.kind !== 'task';
    void commit((previous) => {
      const currentProject = previous.projects.find(
        (item) => item.id === projectId,
      );
      const current = previous.tasks.find(
        (task) =>
          task.id === active.task.id &&
          task.projectId === projectId &&
          !task.done,
      );
      if (
        !current ||
        !currentProject ||
        (headingId &&
          !currentProject.headings?.some((heading) => heading.id === headingId))
      )
        return previous;
      const next = previous.tasks.filter((task) => task.id !== current.id);
      const at = anchor
        ? next.findIndex(
            (task) => task.id === anchor && task.projectId === projectId,
          )
        : -1;
      if (anchor && at < 0 && anchor !== current.id) return previous;
      next.splice(
        at < 0
          ? previous.tasks.findIndex((task) => task.id === current.id)
          : at + Number(after),
        0,
        { ...current, headingId },
      );
      return { ...previous, tasks: next };
    });
  }
  const renderTask = (item: Task, onReorder?: (direction: -1 | 1) => void) => (
    <TaskRow
      task={item}
      hideDate={false}
      hideProject
      hideCompleted={false}
      selecting={selecting}
      selected={selected.has(item.id)}
      onSelect={() => toggleSelection(item.id)}
      onSelectId={toggleSelection}
      selectedIds={selected}
      onExpandedChange={(isExpanded) =>
        setExpanded((current) => {
          const next = new Set(current);
          if (isExpanded) next.add(item.id);
          else next.delete(item.id);
          return next;
        })
      }
      onUndo={(fn) => setUndo(() => fn)}
      onReorder={onReorder}
    />
  );
  const renderHeading = (heading: ProjectHeading) => (
    <View className="flex-row items-center pt-4">
      <HeadingName
        heading={heading}
        onSave={(name) =>
          updateHeadings((current) =>
            current.map((item) =>
              item.id === heading.id ? { ...item, name } : item,
            ),
          )
        }
      />
      <NativeMenu
        label={`Options for ${heading.name}`}
        actions={[
          { id: 'up', title: 'Move up', icon: 'up' },
          { id: 'down', title: 'Move down', icon: 'down' },
          {
            id: 'delete',
            title: 'Delete heading',
            icon: 'delete',
            attributes: { destructive: true },
          },
        ]}
        onAction={(id) => headingAction(heading.id, id)}
      />
    </View>
  );
  return (
    <WorkspaceScreen
      title={project ? '' : 'Project'}
      projectId={projectId}
      capture={!!project && !project.archived}
      feedback={
        undo && (
          <UndoFeedback
            onUndo={() => {
              undo();
              setUndo(null);
            }}
          />
        )
      }
      actions={
        project && (
          <NativeMenu
            label="Project options"
            actions={[
              { id: 'select', title: 'Select tasks' },
              {
                id: 'heading',
                title: 'Add heading',
                attributes: {
                  disabled:
                    (project.headings?.length ?? 0) >= maxProjectHeadings,
                },
              },
              { id: 'duplicate', title: 'Duplicate project' },
              {
                id: 'archive',
                title: project.archived ? 'Restore project' : 'Archive project',
              },
              {
                id: 'delete',
                title: 'Delete project',
                icon: 'delete',
                attributes: { destructive: true },
              },
            ]}
            onAction={action}
          />
        )
      }
    >
      {!project && workspace.ready ? (
        <Text className="px-5 py-8 text-muted-foreground">
          This project is unavailable. Return to Projects and refresh.
        </Text>
      ) : (
        project && (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingBottom: 120,
            }}
          >
            <ProjectHeadingEditor key={project.id} project={project} />
            {selecting && (
              <View className="min-h-12 flex-row items-center px-2">
                <Text className="flex-1 text-sm font-medium">
                  {visibleSelection.length} selected
                </Text>
                <TaskActions
                  tasks={visibleSelection}
                  onSelectAll={() => setSelected(new Set(visibleIds))}
                  onClear={() => {
                    setSelected(new Set());
                    setSelecting(false);
                  }}
                  onUndo={(fn) => setUndo(() => fn)}
                />
                <Button
                  variant="ghost"
                  onPress={() => {
                    setSelected(new Set());
                    setSelecting(false);
                  }}
                >
                  <Text>Done</Text>
                </Button>
              </View>
            )}
            {error && (
              <Text className="px-2 py-2 text-destructive">{error}</Text>
            )}
            <Sortable.Grid
              data={rows}
              keyExtractor={(row) =>
                row.kind === 'task'
                  ? `task:${row.task.id}`
                  : `heading:${row.heading.id}`
              }
              columns={1}
              customHandle
              sortEnabled={workspace.ready && !selecting}
              renderItem={({ item, index }) =>
                item.kind === 'heading'
                  ? renderHeading(item.heading)
                  : renderTask(item.task, (direction) => {
                      let target = index + direction;
                      while (
                        target >= 0 &&
                        target < rows.length &&
                        rows[target].kind === 'heading'
                      )
                        target += direction;
                      if (target >= 0 && target < rows.length)
                        moveTask(index, target);
                    })
              }
              onDragEnd={({ fromIndex, toIndex }) =>
                moveTask(fromIndex, toIndex)
              }
            />
            {completed.length > 0 && (
              <>
                <Pressable
                  onPress={() => setShowHistory(!showHistory)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showHistory }}
                  className="min-h-12 justify-center px-2"
                >
                  <Text className="text-sm text-muted-foreground">
                    {showHistory ? 'Hide' : 'Show'} {completed.length} logged{' '}
                    {completed.length === 1 ? 'item' : 'items'}
                  </Text>
                </Pressable>
                {showHistory && (
                  <Sortable.Grid
                    data={completed}
                    keyExtractor={(task) => task.id}
                    columns={1}
                    customHandle
                    sortEnabled={false}
                    renderItem={({ item }) => renderTask(item)}
                  />
                )}
              </>
            )}
            {!tasks.length && !project.headings?.length && (
              <Text className="px-2 py-6 text-muted-foreground">
                Add a task to get started.
              </Text>
            )}
          </ScrollView>
        )
      )}
    </WorkspaceScreen>
  );
}
function HeadingName({
  heading,
  onSave,
}: {
  heading: ProjectHeading;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState(heading.name);
  const draft = useRef(name);
  const saved = useRef(heading.name);
  const save = useRef(onSave);
  save.current = onSave;
  function flush() {
    const trimmed = draft.current.trim();
    if (trimmed && trimmed !== saved.current) {
      saved.current = trimmed;
      save.current(trimmed);
    }
  }
  useEffect(() => {
    const timer = setTimeout(flush, 500);
    return () => clearTimeout(timer);
  }, [name]);
  useEffect(() => () => flush(), []);
  return (
    <Input
      value={name}
      onChangeText={(value) => {
        draft.current = value;
        setName(value);
      }}
      onBlur={() => {
        flush();
        if (!draft.current.trim()) {
          draft.current = saved.current;
          setName(saved.current);
        }
      }}
      accessibilityLabel="Heading name"
      maxLength={MAX_PROJECT_NAME_LENGTH}
      className="min-w-0 flex-1 border-0 bg-transparent px-2 font-medium"
    />
  );
}

function ProjectHeadingEditor({ project }: { project: Project }) {
  const { form, error, busy, save } = useProjectEditor(project);
  return (
    <View className="flex-row items-start gap-3 px-2 py-4">
      <View className="pt-2">
        <ProjectProgressRing projectId={project.id} size={28} />
      </View>
      <View className="min-w-0 flex-1">
        <Controller
          control={form.control}
          name="name"
          render={({ field }) => (
            <Input
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              editable={!busy}
              accessibilityLabel="Project name"
              placeholder="New project"
              maxLength={MAX_PROJECT_NAME_LENGTH}
              className="min-h-12 border-0 bg-transparent px-0 text-2xl font-semibold"
            />
          )}
        />
        <Controller
          control={form.control}
          name="description"
          render={({ field }) => (
            <Input
              value={field.value ?? ''}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              editable={!busy}
              accessibilityLabel="Project description"
              placeholder="Add a description…"
              maxLength={projectDescriptionLimit}
              multiline
              className="min-h-12 border-0 bg-transparent px-0 text-sm text-muted-foreground"
            />
          )}
        />
        {error && <InlineError message={error} retry={() => void save()} />}
      </View>
    </View>
  );
}
