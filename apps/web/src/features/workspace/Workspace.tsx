import { ChevronsRight } from '@/src/components/ui/icons';
import { MobileNavigation } from '@/src/components/MobileNavigation';
import { ProjectEditor } from '@/src/components/ProjectEditor';
import { Sidebar } from '@/src/components/Sidebar';
import { TaskEditor } from '@/src/components/TaskEditor';
import { Button } from '@/src/components/ui/button';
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
import { WeekTimeGrid } from '@/src/features/calendar/WeekTimeGrid';
import { MonthGrid } from '@/src/features/calendar/MonthGrid';
import { AgendaView } from '@/src/features/calendar/AgendaView';
import { calendarUrl } from '@/src/features/calendar/view-state';
import { usePlannerDay } from './use-planner-day';
import { useStore } from '@/src/store';
import { type Project, type Task } from '@myactivity/shared/domain';
import { DndContext, DragOverlay } from '@dnd-kit/core';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { useWorkspaceNavigation } from './navigation';
import { useWorkspaceSession } from './WorkspaceSession';

/** The legacy calendar compatibility route. It keeps its own shell, theme
 *  scope and components (docs/revamp/06-pages "Calendar compatibility");
 *  every other destination renders through PlannerPage. */
export default function App() {
  const today = usePlannerDay();
  const tasks = useStore((state) => state.tasks);
  const mode = useStore((state) => state.mode);
  const router = useRouter();
  const { navigate } = useWorkspaceNavigation();
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    selectedDate,
    setSelectedDate,
    calendarView,
    hideCompleted,
    setHideCompleted,
  } = useWorkspaceSession();
  function toggleSidebar() {
    setSidebarCollapsed((collapsed) => !collapsed);
  }
  const mobileQuery = '(max-width:760px)';
  const [mobile, setMobile] = useState(
    () => window.matchMedia(mobileQuery).matches,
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
  const setInlineAdd = useCallback(() => {}, []);
  const [shortcuts, setShortcuts] = useState(false);
  const [projectEditor, setProjectEditor] = useState<Partial<Project> | null>(
    null,
  );
  useEffect(() => {
    const media = window.matchMedia(mobileQuery);
    const change = () => setMobile(media.matches);
    media.addEventListener('change', change);
    queueMicrotask(change);
    return () => media.removeEventListener('change', change);
  }, []);

  const hash = useRouterState({ select: (state) => state.location.hash });
  const linkedId = hash.startsWith('task-') ? hash.slice(5) : '';
  const linkedTask = linkedId
    ? tasks.find(
        (task) =>
          encodeURIComponent(task.id) === linkedId ||
          task.subtasks.some(
            (child) => encodeURIComponent(child.id) === linkedId,
          ),
      )
    : undefined;
  const editingTask = editor?.task ?? linkedTask;
  const complete = useCallback(async (task: Task) => {
    await useStore.getState().updateTask(task.id, {
      done: !task.done,
      completedAt: task.done ? null : Date.now(),
    });
  }, []);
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
    today: null,
    filtered: [],
  });
  useWorkspaceShortcuts({
    mode,
    allowCapture: true,
    mobile,
    dragging: false,
    setInlineAdd,
    setCreating,
    setShortcuts,
  });
  const navigation = (
    <Sidebar
      onCollapse={toggleSidebar}
      onAdd={() => setCreating(true)}
      onProject={(project) => setProjectEditor(project || {})}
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
      <Fragment>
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
              onAdd={() => setCreating(true)}
              onNavigate={(nextView) => navigate(nextView)}
            />
          )}

          <div
            className={`main-shell min-w-0 transition-[margin-left,width] duration-200 ease-out motion-reduce:transition-none max-[760px]:ml-0 max-[760px]:w-full ${sidebarCollapsed || mobile ? 'ml-0 w-full' : 'ml-[var(--sidebar-width)] w-[calc(100%_-_var(--sidebar-width))]'}`}
          >
            <main className="workspace-content flex h-[100dvh] min-h-0 w-full flex-col max-[760px]:h-[calc(100dvh-72px-env(safe-area-inset-bottom))]">
              <ViewToolbar
                leading={expandControl}
                controls={
                  <WorkspaceControls
                    legacy
                    mobile={mobile}
                    onShortcuts={() => setShortcuts(true)}
                  />
                }
                mobile={mobile}
                view={calendarView}
                date={selectedDate}
                todayKey={today}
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
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  {calendarView === 'day' ? (
                    <TimeGridView
                      date={selectedDate}
                      onEdit={editTask}
                      onMoreOptions={(prefill) => setCreating(prefill)}
                    />
                  ) : calendarView === 'week' ? (
                    <WeekTimeGrid
                      date={selectedDate}
                      onEdit={editTask}
                      onMoreOptions={(prefill) => setCreating(prefill)}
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
            </main>
          </div>
          <TaskEditor
            key={
              editingTask
                ? `task-editor-${editingTask.id}`
                : 'task-editor-closed'
            }
            open={Boolean(editingTask)}
            onClose={() => {
              setEditor(null);
              if (hash.startsWith('task-')) {
                const current = router.state.location;
                void router.navigate({
                  href: current.pathname + current.searchStr,
                  replace: true,
                  resetScroll: false,
                });
              }
            }}
            task={editingTask}
            projectId={null}
            mobile={mobile}
            planner={false}
            defaultDate={selectedDate}
          />
          <TaskEditor
            key={
              creatingDraft
                ? `new-task-${JSON.stringify(creatingDraft)}`
                : creating
                  ? 'new-task-open'
                  : 'new-task-closed'
            }
            open={Boolean(creating)}
            onClose={() => setCreatingRaw(null)}
            projectId={null}
            mobile={mobile}
            planner={false}
            defaultDate={creatingDraft?.date ?? selectedDate}
            defaultTime={creatingDraft?.time ?? ''}
            defaultEndTime={creatingDraft?.end_time ?? ''}
          />
          <ProjectEditor
            key={projectEditor?.id ?? (projectEditor ? 'new' : 'closed')}
            project={projectEditor}
            onClose={() => setProjectEditor(null)}
          />
          <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
        </div>
      </Fragment>
      <DragOverlay dropAnimation={null}>
        {draggingId && (
          <div
            aria-hidden="true"
            inert
            className="task-drag-preview pointer-events-none min-w-0 rounded-md bg-card shadow-capture"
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
