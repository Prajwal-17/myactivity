import {
  Hash,
  CalendarDays,
  ChevronsRight,
  Inbox,
} from '@/src/components/ui/icons';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { KanbanBoard } from '@/src/components/KanbanBoard';
import { MobileNavigation } from '@/src/components/MobileNavigation';
import { ProjectEditor } from '@/src/components/ProjectEditor';
import { ProjectTaskList } from '@/src/components/ProjectTaskList';
import { Sidebar } from '@/src/components/Sidebar';
import { TaskComposer } from '@/src/components/TaskComposer';
import { TaskEditor } from '@/src/components/TaskEditor';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Plus } from '@/src/components/ui/icons';
import { Kbd } from '@/src/components/ui/kbd';
import { ShortcutsDialog } from '@/src/features/workspace/ShortcutsDialog';
import { useTaskDrag } from '@/src/features/workspace/useTaskDrag';
import { useWorkspaceShortcuts } from './useWorkspaceShortcuts';
import { WorkspaceControls } from './WorkspaceControls';
import { ViewToolbar } from './ViewToolbar';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import {
  TimeGridView,
  type NewTaskPrefill,
} from '@/src/features/calendar/TimeGridView';
import { WeekColumns } from '@/src/features/calendar/WeekColumns';
import { WeekTimeGrid } from '@/src/features/calendar/WeekTimeGrid';
import { MonthGrid } from '@/src/features/calendar/MonthGrid';
import { AgendaView } from '@/src/features/calendar/AgendaView';
import { calendarUrl } from '@/src/features/calendar/view-state';
import { dayKey } from '@myactivity/shared/domain/dates';
import { useStore } from '@/src/store';
import { type Project, type Task } from '@myactivity/shared/domain';
import { DndContext, DragOverlay } from '@dnd-kit/core';
import { useCallback, useEffect, useState } from 'react';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { toast } from 'sonner';
import { useWorkspaceNavigation } from './navigation';
import { WorkspaceHeader } from './WorkspaceHeader';
import { useWorkspaceSession } from './WorkspaceSession';

const viewNames: Record<string, string> = {
  inbox: 'Inbox',
  calendar: 'Calendar',
};
export default function App() {
  const tasks = useStore((state) => state.tasks);
  const projects = useStore((state) => state.projects);
  const mode = useStore((state) => state.mode);
  const updateTask = useStore((state) => state.updateTask);
  const removeProject = useStore((state) => state.removeProject);
  const router = useRouter();
  const { view, navigate } = useWorkspaceNavigation();
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    layout,
    setLayout,
    weekLayout,
    setWeekLayout,
    selectedDate,
    setSelectedDate,
    calendarView,
    hideCompleted,
    setHideCompleted,
    subtasksExpanded,
    setSubtasksExpanded,
  } = useWorkspaceSession();
  function toggleSidebar() {
    setSidebarCollapsed((collapsed) => !collapsed);
  }
  const [mobile, setMobile] = useState(
    () => window.matchMedia('(max-width:760px)').matches,
  );
  const [editor, setEditor] = useState<{ task: Task } | null>(null);
  // A new-task draft may carry a schedule prefill from the grid's quick
  // create ("More options"); a plain `true` means the generic capture.
  const [creating, setCreatingRaw] = useState<boolean | NewTaskPrefill | null>(
    null,
  );
  const creatingDraft =
    typeof creating === 'object' && creating ? creating : null;
  const setCreating = useCallback(
    (open: boolean | NewTaskPrefill) => setCreatingRaw(open ? open : null),
    [],
  );
  const [inlineAddState, setInlineAddState] = useState({
    view,
    open: false,
  });
  const inlineAdd = inlineAddState.view === view && inlineAddState.open;
  const setInlineAdd = useCallback(
    (open: boolean) => setInlineAddState({ view, open }),
    [view],
  );
  const [shortcuts, setShortcuts] = useState(false);
  const [projectEditor, setProjectEditor] = useState<Partial<Project> | null>(
    null,
  );
  const [deleteProject, setDeleteProject] = useState<Project | null>(null);
  useEffect(() => {
    const media = window.matchMedia('(max-width:760px)');
    const change = () => setMobile(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const isToday = pathname === '/today';
  const isWeekBoard = pathname === '/week';
  const showBoard = !isToday && view !== 'calendar' && layout === 'board';
  const currentProject = projects.find((p) => view === `project:${p.id}`);
  const isCalendar = pathname === '/calendar';
  const title = isToday
    ? 'Today'
    : currentProject?.name || viewNames[view] || 'Inbox';
  function inView(task: Task) {
    if (view.startsWith('project:'))
      return `project:${task.projectId}` === view;
    if (projects.find((p) => p.id === task.projectId)?.archived) return false;
    return view === 'inbox'
      ? !task.projectId
      : task.date === (isToday ? dayKey() : selectedDate);
  }
  const filtered = tasks.filter(
    (task) => inView(task) && (!(isToday || hideCompleted) || !task.done),
  );
  const showSubtaskToggle =
    layout !== 'board' &&
    filtered.some((task) =>
      task.subtasks.some(
        (subtask) => !(isToday || hideCompleted) || !subtask.done,
      ),
    );
  const groupingActive = false;
  const ViewIcon = currentProject
    ? Hash
    : view === 'inbox'
      ? Inbox
      : CalendarDays;
  function openProject(p?: Project) {
    setProjectEditor(p || {});
  }
  const complete = useCallback(
    async (task: Task) => {
      const patch = {
        done: !task.done,
        completedAt: task.done ? null : Date.now(),
      };
      if (await updateTask(task.id, patch)) {
        toast(task.done ? 'Task reopened' : 'Task completed', {
          action: {
            label: 'Undo',
            onClick: () => {
              void useStore.getState().updateTask(task.id, {
                done: task.done,
                completedAt: task.completedAt,
              });
            },
          },
        });
      }
    },
    [updateTask],
  );
  const editTask = useCallback((task: Task) => setEditor({ task }), []);
  const {
    draggingId,
    draggingTitle,
    draggingWidth,
    draggingPreview,
    dropHint,
    dropFeedback,
    sensors,
    collisionDetection,
    updateDropFeedback,
    handleDragEnd,
    handleDragStart,
    handleDragCancel,
  } = useTaskDrag({
    view,
    layout,
    showBoard,
    groupingActive,
    filtered,
    inView,
  });
  useWorkspaceShortcuts({
    mode,
    mobile,
    dragging: Boolean(draggingId),
    setInlineAdd,
    setCreating,
    setShortcuts,
  });
  const navigation = (
    <Sidebar
      onCollapse={toggleSidebar}
      onAdd={() => {
        setInlineAdd(false);
        setCreating(true);
      }}
      onProject={(project) => {
        openProject(project);
      }}
      onShortcuts={() => setShortcuts(true)}
    />
  );
  // Reopening the sidebar happens from the main area's leading edge: the
  // button sits at the left of whatever toolbar the current view shows.
  const isApple = /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
  const expandControl = !mobile && sidebarCollapsed && (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground active:scale-95 motion-reduce:active:scale-none"
          aria-label="Expand sidebar"
          aria-controls="desktop-sidebar"
          aria-expanded={false}
          onClick={toggleSidebar}
        >
          <ChevronsRight size={18} />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        Expand sidebar ({isApple ? '⌘B' : 'Ctrl B'})
      </TooltipContent>
    </Tooltip>
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragMove={updateDropFeedback}
      onDragOver={updateDropFeedback}
      onDragCancel={handleDragCancel}
      onDragEnd={(event) => void handleDragEnd(event)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Press Space to pick up a task, use the arrow keys to move it, then press Space to drop. Press Escape to cancel.',
        },
      }}
    >
      <div className="app-shell min-h-[100dvh] [--sidebar-width:264px] max-[1050px]:[--sidebar-width:240px]">
        {!mobile && (
          <aside
            id="desktop-sidebar"
            aria-hidden={sidebarCollapsed}
            inert={sidebarCollapsed}
            className={`sidebar fixed bottom-0 left-0 top-0 z-[20] w-[var(--sidebar-width)] overflow-hidden bg-sidebar [border-right:1px_solid_var(--sidebar-border)] transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${sidebarCollapsed ? 'pointer-events-none -translate-x-full opacity-0' : 'translate-x-0 opacity-100'}`}
          >
            {navigation}
          </aside>
        )}
        {mobile && (
          <MobileNavigation
            onAdd={() => {
              setInlineAdd(false);
              setCreating(true);
            }}
            onNavigate={(nextView) => navigate(nextView)}
          />
        )}

        <div
          className={`main-shell min-w-0 transition-[margin-left,width] duration-200 ease-out motion-reduce:transition-none max-[760px]:ml-0 max-[760px]:w-full ${sidebarCollapsed || mobile ? 'ml-0 w-full' : 'ml-[var(--sidebar-width)] w-[calc(100%_-_var(--sidebar-width))]'}`}
        >
          <main
            className={
              isCalendar || isWeekBoard
                ? 'workspace-content flex h-[100dvh] min-h-0 w-full flex-col max-[760px]:h-[calc(100dvh-72px-env(safe-area-inset-bottom))]'
                : 'workspace-content mx-auto flex min-h-[100dvh] w-full max-w-[840px] flex-col px-8 pb-8 pt-6 max-[1050px]:px-7 max-[760px]:px-4 max-[760px]:pt-5 max-[760px]:pb-32 [&:has(.kanban-board)]:max-w-[1240px]'
            }
          >
            {isCalendar || isWeekBoard ? (
              <>
                <ViewToolbar
                  boardPage={isWeekBoard}
                  weekLayout={isWeekBoard ? weekLayout : undefined}
                  onWeekLayout={isWeekBoard ? setWeekLayout : undefined}
                  leading={expandControl}
                  controls={
                    <WorkspaceControls
                      mobile={mobile}
                      onShortcuts={() => setShortcuts(true)}
                    />
                  }
                  mobile={mobile}
                  view={isWeekBoard ? 'week' : calendarView}
                  date={selectedDate}
                  todayKey={dayKey()}
                  onView={(next) =>
                    void router.navigate({
                      href: calendarUrl(next, selectedDate),
                    })
                  }
                  onDate={setSelectedDate}
                  hideCompleted={hideCompleted}
                  setHideCompleted={setHideCompleted}
                />
                <div className="flex min-h-0 flex-1 flex-col px-4 pb-4 max-[760px]:px-3">
                  <div
                    className={
                      isCalendar && calendarView !== 'agenda'
                        ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
                        : 'flex min-h-0 flex-1 flex-col'
                    }
                  >
                    {isWeekBoard ? (
                      <WeekColumns
                        date={selectedDate}
                        mobile={mobile}
                        layout={weekLayout}
                        onEdit={editTask}
                        dropHint={dropHint}
                        draggingId={draggingId}
                      />
                    ) : calendarView === 'day' ? (
                      <TimeGridView
                        date={selectedDate}
                        onEdit={editTask}
                        onMoreOptions={(prefill) => {
                          setInlineAdd(false);
                          setCreating(prefill);
                        }}
                      />
                    ) : calendarView === 'week' ? (
                      <WeekTimeGrid
                        date={selectedDate}
                        onEdit={editTask}
                        onMoreOptions={(prefill) => {
                          setInlineAdd(false);
                          setCreating(prefill);
                        }}
                      />
                    ) : calendarView === 'month' ? (
                      <MonthGrid
                        date={selectedDate}
                        mobile={mobile}
                        onEdit={editTask}
                      />
                    ) : (
                      <AgendaView
                        date={selectedDate}
                        onEdit={editTask}
                        onComplete={complete}
                        dropHint={dropHint}
                      />
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                <WorkspaceHeader
                  today={isToday}
                  leading={expandControl}
                  controls={
                    <WorkspaceControls
                      mobile={mobile}
                      onShortcuts={() => setShortcuts(true)}
                    />
                  }
                  copyTasks={filtered}
                  hideCompletedSubtasks={isToday || hideCompleted}
                  mobile={mobile}
                  currentProject={currentProject}
                  title={title}
                  pageLayout={layout}
                  setLayout={setLayout}
                  showSubtaskToggle={showSubtaskToggle}
                  subtasksExpanded={subtasksExpanded}
                  setSubtasksExpanded={setSubtasksExpanded}
                  hideCompleted={hideCompleted}
                  setHideCompleted={setHideCompleted}
                  openProject={openProject}
                  setDeleteProject={setDeleteProject}
                />
                {showBoard ? (
                  <KanbanBoard
                    today={isToday}
                    tasks={filtered}
                    onEdit={editTask}
                    onComplete={complete}
                    dropHint={dropHint}
                    hideCompletedSubtasks={isToday || hideCompleted}
                  />
                ) : (
                  <section>
                    {!isToday && (
                      <div className="list-header mt-4 flex items-center justify-between border-b border-border pb-2 text-muted-foreground [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2 [&_h2]:text-[12px] [&_h2]:font-medium">
                        <h2>
                          Tasks
                          <Badge
                            variant="secondary"
                            className="count-badge text-[10px] h-[19px] min-w-[19px] p-[0_5px] rounded-[5px] bg-secondary text-muted-foreground"
                          >
                            {filtered.length}
                          </Badge>
                        </h2>
                      </div>
                    )}
                    <ProjectTaskList
                      tasks={filtered}
                      projects={projects}
                      grouped={groupingActive}
                      splitByTime={isToday}
                      onEdit={editTask}
                      onComplete={complete}
                      draggable
                      dropHint={dropHint}
                      subtasksExpanded={subtasksExpanded}
                      hideCompletedSubtasks={isToday || hideCompleted}
                      hideTaskDate={isToday}
                      hideProject={isToday ? false : currentProject !== null}
                      today={isToday}
                    />
                    {!filtered.length && (!inlineAdd || mobile) && (
                      <div className="empty-state flex items-center gap-3 py-6 text-[13px] text-muted-foreground">
                        <ViewIcon
                          size={16}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>No tasks</span>
                        {!mobile && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setInlineAdd(true)}
                          >
                            <Plus size={14} />
                            Add task
                          </Button>
                        )}
                      </div>
                    )}
                    {!mobile && filtered.length > 0 && !inlineAdd && (
                      <Button
                        variant="ghost"
                        className="inline-add-trigger flex items-center [justify-content:flex-start] gap-[11px] text-muted-foreground p-[18px_0] text-[14px] w-full h-[36px] [text-align:left] font-[400] [&_svg]:text-primary-text [&:hover]:text-primary-text [&:hover]:bg-[transparent] [&_[data-slot=kbd]]:opacity-[0] [&_[data-slot=kbd]]:ml-auto [&:hover_[data-slot=kbd]]:opacity-[1] min-h-[36px] mt-[4px] pl-[28px] rounded-md"
                        onClick={() => setInlineAdd(true)}
                      >
                        <Plus size={19} />
                        <span>Add task</span>
                        <Kbd>Alt N</Kbd>
                      </Button>
                    )}
                    {!mobile && inlineAdd && (
                      <div className="mt-3">
                        <TaskComposer
                          key={`${view}:${selectedDate}`}
                          onClose={() => setInlineAdd(false)}
                          projectId={currentProject?.id ?? null}
                          defaultDate={isToday ? dayKey() : ''}
                          continueAfterAdd
                        />
                      </div>
                    )}
                  </section>
                )}
              </>
            )}
          </main>
        </div>
        <TaskEditor
          key={editor ? `task-editor-${editor.task.id}` : 'task-editor-closed'}
          open={editor !== null}
          onClose={() => setEditor(null)}
          task={editor?.task}
          projectId={null}
          mobile={mobile}
          defaultDate={isToday ? dayKey() : isCalendar ? selectedDate : ''}
        />
        <TaskEditor
          key={
            creatingDraft
              ? `new-task-${JSON.stringify(creatingDraft)}`
              : 'new-task-closed'
          }
          open={Boolean(creating)}
          onClose={() => setCreatingRaw(null)}
          projectId={null}
          mobile={mobile}
          defaultDate={
            creatingDraft?.date ??
            (isToday ? dayKey() : isCalendar ? selectedDate : '')
          }
          defaultTime={creatingDraft?.time ?? ''}
          defaultEndTime={creatingDraft?.end_time ?? ''}
        />
        <ProjectEditor
          key={projectEditor?.id ?? (projectEditor ? 'new' : 'closed')}
          project={projectEditor}
          onClose={() => setProjectEditor(null)}
        />
        <ConfirmDialog
          open={deleteProject !== null}
          onOpenChange={(v) => !v && setDeleteProject(null)}
          title="Delete this project?"
          description={`Tasks in ${deleteProject?.name || 'this project'} will move to Inbox. Your tasks will be kept.`}
          cancelLabel="Keep project"
          confirmLabel="Delete project"
          busy={false}
          onConfirm={async () => {
            if (!deleteProject) return;
            const id = deleteProject.id;
            setDeleteProject(null);
            navigate('inbox');
            if (await removeProject(id))
              toast.success('Project deleted. Tasks moved to Inbox.');
          }}
        />
        <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
      </div>
      <DragOverlay dropAnimation={null}>
        {draggingId && (
          <div
            aria-hidden="true"
            inert
            className="task-drag-preview pointer-events-none min-w-0 rounded-lg bg-background shadow-floating"
            style={{
              width: draggingWidth ? `${draggingWidth}px` : undefined,
              maxWidth: 'calc(100vw - 24px)',
            }}
          >
            {draggingPreview ? (
              <div ref={(node) => node?.replaceChildren(draggingPreview)} />
            ) : (
              <div className="rounded-lg border border-border bg-popover px-3 py-2 text-sm">
                {draggingTitle}
              </div>
            )}
          </div>
        )}
      </DragOverlay>
      <output className="sr-only" aria-live="polite">
        {dropFeedback}
      </output>
    </DndContext>
  );
}
