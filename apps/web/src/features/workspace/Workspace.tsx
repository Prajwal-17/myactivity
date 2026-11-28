import {
  Hash,
  CalendarDays,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  Inbox,
} from '@/src/components/ui/icons';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { MobileNavigation } from '@/src/components/MobileNavigation';
import { ProjectEditor } from '@/src/components/ProjectEditor';
import { ProjectTaskList } from '@/src/components/ProjectTaskList';
import { Sidebar } from '@/src/components/Sidebar';
import { TaskComposer } from '@/src/components/TaskComposer';
import { TaskEditor } from '@/src/components/TaskEditor';
import { Button } from '@/src/components/ui/button';
import { Plus } from '@/src/components/ui/icons';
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
import { dateLabel, dayKey, shiftDay } from '@myactivity/shared/domain/dates';
import { dayParts, type DayPart } from '@myactivity/shared/domain';
import { dayPartLabels } from '@/src/components/DayPartPicker';
import { usePlannerDay } from './use-planner-day';
import { useStore } from '@/src/store';
import { type Project, type Task } from '@myactivity/shared/domain';
import { DndContext, DragOverlay } from '@dnd-kit/core';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { toast } from 'sonner';
import { useWorkspaceNavigation } from './navigation';
import { WorkspaceHeader } from './WorkspaceHeader';
import { useWorkspaceSession } from './WorkspaceSession';
import { PlannerShell } from './PlannerShell';
import { TodayPartSection } from './TodayPartSection';

const viewNames: Record<string, string> = {
  inbox: 'Inbox',
  calendar: 'Calendar',
};
export default function App() {
  const today = usePlannerDay();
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
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const mobileQuery =
    pathname === '/calendar' ? '(max-width:760px)' : '(max-width:767px)';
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
    const media = window.matchMedia(mobileQuery);
    const change = () => setMobile(media.matches);
    media.addEventListener('change', change);
    queueMicrotask(change);
    return () => media.removeEventListener('change', change);
  }, [mobileQuery]);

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
  const linkedChild = linkedTask?.subtasks.find(
    (child) => encodeURIComponent(child.id) === linkedId,
  );
  const editingTask = editor?.task ?? linkedTask;
  const isToday = pathname === '/today';
  const isUpcoming = pathname === '/week';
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
      : isToday
        ? Boolean(task.date && task.date <= today)
        : task.date === selectedDate;
  }
  const filtered = tasks.filter(
    (task) => !task.parentId && inView(task) && !task.done,
  );
  const earlier = isToday
    ? [
        ...new Set(
          filtered.flatMap((task) =>
            task.date && task.date < today ? [task.date] : [],
          ),
        ),
      ].sort((a, b) => b.localeCompare(a))
    : [];
  const completed =
    isCalendar || isUpcoming
      ? []
      : tasks
          .filter(
            (task) =>
              !task.parentId &&
              task.done &&
              (isToday
                ? !projects.some(
                    (project) =>
                      project.id === task.projectId && project.archived,
                  ) &&
                  (task.date === today ||
                    (task.completedAt !== null &&
                      dayKey(new Date(task.completedAt)) === today))
                : inView(task)),
          )
          .sort(
            (a, b) =>
              (b.completedAt ?? 0) - (a.completedAt ?? 0) ||
              a.position - b.position ||
              a.id.localeCompare(b.id),
          );
  const showSubtaskToggle = filtered.some((task) => task.subtasks.length > 0);
  const [capturePart, setCapturePart] = useState<DayPart | null>(null);
  const [captureDate, setCaptureDate] = useState<string | null>(null);
  const anchored = useRouterState({
    select: (state) => typeof state.location.search.date === 'string',
  });
  const upcomingStart = anchored ? selectedDate : shiftDay(today, 1);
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
    today: isToday ? today : null,
    filtered,
  });
  useWorkspaceShortcuts({
    mode,
    allowCapture: !currentProject?.archived,
    mobile,
    dragging: Boolean(draggingId),
    setInlineAdd,
    setCreating,
    setShortcuts,
  });
  function capture(date: string | null = null, part: DayPart | null = null) {
    setCapturePart(part);
    setCaptureDate(date);
    setInlineAdd(false);
    setCreating(true);
  }
  function rows(items: Task[], { hideDate = false, draggable = true } = {}) {
    return (
      <ProjectTaskList
        tasks={items}
        onEdit={editTask}
        onComplete={complete}
        draggable={draggable}
        dropHint={dropHint}
        subtasksExpanded={subtasksExpanded}
        hideTaskDate={hideDate}
        hideProject={Boolean(currentProject)}
        today={isToday}
      />
    );
  }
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
  const expandControl = isCalendar && !mobile && sidebarCollapsed && (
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
  if (view.startsWith('project:') && !currentProject) {
    return (
      <PlannerShell>
        <main className="planner-page mx-auto">
          <h1 className="mb-4 text-xl font-semibold">Project unavailable</h1>
          <Button
            variant="outline"
            onClick={() => void router.navigate({ to: '/projects' })}
          >
            Back to Projects
          </Button>
        </main>
      </PlannerShell>
    );
  }

  const Shell = isCalendar ? Fragment : PlannerShell;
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
      <Shell>
        <div className="app-shell min-h-[100dvh] [--sidebar-width:264px] max-[1050px]:[--sidebar-width:240px]">
          {!mobile && isCalendar && (
            <aside
              id="desktop-sidebar"
              aria-hidden={sidebarCollapsed}
              inert={sidebarCollapsed}
              className={`sidebar fixed bottom-0 left-0 top-0 z-[20] w-[var(--sidebar-width)] overflow-hidden bg-sidebar [border-right:1px_solid_var(--sidebar-border)] transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${sidebarCollapsed ? 'pointer-events-none -translate-x-full opacity-0' : 'translate-x-0 opacity-100'}`}
            >
              {navigation}
            </aside>
          )}
          {mobile && isCalendar && (
            <MobileNavigation
              onAdd={() => {
                setInlineAdd(false);
                setCreating(true);
              }}
              onNavigate={(nextView) => navigate(nextView)}
            />
          )}

          <div
            className={`main-shell min-w-0 transition-[margin-left,width] duration-200 ease-out motion-reduce:transition-none max-[760px]:ml-0 max-[760px]:w-full ${sidebarCollapsed || mobile || !isCalendar ? 'ml-0 w-full' : 'ml-[var(--sidebar-width)] w-[calc(100%_-_var(--sidebar-width))]'}`}
          >
            <main
              className={
                isCalendar
                  ? 'workspace-content flex h-[100dvh] min-h-0 w-full flex-col max-[760px]:h-[calc(100dvh-72px-env(safe-area-inset-bottom))]'
                  : 'planner-page workspace-content mx-auto flex min-h-full flex-col'
              }
            >
              {isCalendar || isUpcoming ? (
                <>
                  {isUpcoming ? (
                    <header className="mx-auto w-full max-w-[840px] px-4 pb-2 pt-6 sm:px-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h1 className="text-2xl font-semibold tracking-tight">
                            Upcoming
                          </h1>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {dateLabel(upcomingStart)} –{' '}
                            {dateLabel(shiftDay(upcomingStart, 6))}
                          </p>
                        </div>
                        <Button onClick={() => capture(upcomingStart)}>
                          <Plus size={16} /> New task
                        </Button>
                      </div>
                      <nav
                        aria-label="Upcoming dates"
                        className="mt-3 flex flex-wrap items-center gap-2"
                      >
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-11 min-[1100px]:size-9"
                          aria-label="Previous 7 days"
                          onClick={() =>
                            setSelectedDate(shiftDay(upcomingStart, -7))
                          }
                        >
                          <ChevronLeft size={16} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-11 min-[1100px]:size-9"
                          aria-label="Next 7 days"
                          onClick={() =>
                            setSelectedDate(shiftDay(upcomingStart, 7))
                          }
                        >
                          <ChevronRight size={16} />
                        </Button>
                        {anchored && (
                          <Button
                            variant="ghost"
                            onClick={() =>
                              void router.navigate({
                                href: '/week',
                                resetScroll: false,
                              })
                            }
                          >
                            Return to next 7 days
                          </Button>
                        )}
                        <WorkspaceControls
                          mobile={mobile}
                          onShortcuts={() => setShortcuts(true)}
                        />
                      </nav>
                    </header>
                  ) : (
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
                  )}
                  <div className="flex min-h-0 flex-1 flex-col px-4 pb-4 max-[760px]:px-3">
                    <div
                      className={
                        isCalendar && calendarView !== 'agenda'
                          ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
                          : 'flex min-h-0 flex-1 flex-col'
                      }
                    >
                      {isUpcoming ? (
                        <WeekColumns
                          date={upcomingStart}
                          today={today}
                          onComplete={complete}
                          onAdd={capture}
                          onEdit={editTask}
                          dropHint={dropHint}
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
                    onAddTask={
                      filtered.length && !currentProject?.archived && !inlineAdd
                        ? () => setInlineAdd(true)
                        : undefined
                    }
                    leading={expandControl}
                    controls={
                      <WorkspaceControls
                        mobile={mobile}
                        onShortcuts={() => setShortcuts(true)}
                      />
                    }
                    copyTasks={[...filtered, ...completed]}
                    hideCompletedSubtasks={isToday || hideCompleted}
                    mobile={mobile}
                    currentProject={currentProject}
                    title={title}
                    showSubtaskToggle={showSubtaskToggle}
                    subtasksExpanded={subtasksExpanded}
                    setSubtasksExpanded={setSubtasksExpanded}
                    openProject={openProject}
                    setDeleteProject={setDeleteProject}
                  />
                  <section className="mt-6 flex flex-col gap-6">
                    {isToday ? (
                      <>
                        {earlier.length > 0 && (
                          <section>
                            <h2 className="mb-2 text-sm font-medium text-muted-foreground">
                              Earlier
                            </h2>
                            {earlier.map((date) => (
                              <div key={date}>
                                {rows(
                                  filtered.filter((task) => task.date === date),
                                )}
                              </div>
                            ))}
                          </section>
                        )}
                        {[null, ...dayParts].map((part) => {
                          const group = filtered.filter(
                            (task) =>
                              task.date === today &&
                              (task.dayPart ?? null) === part,
                          );
                          if (!group.length) return null;
                          const label = part ? dayPartLabels[part] : 'Any time';
                          return (
                            <TodayPartSection
                              key={label}
                              date={today}
                              part={part}
                            >
                              <div className="flex items-center justify-between">
                                <h2 className="text-sm font-medium text-muted-foreground">
                                  {label}
                                </h2>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Add task · ${label}`}
                                  onClick={() => capture(today, part)}
                                >
                                  <Plus size={16} />
                                </Button>
                              </div>
                              {rows(group, { hideDate: true })}
                            </TodayPartSection>
                          );
                        })}
                      </>
                    ) : (
                      rows(filtered)
                    )}
                    {!filtered.length && (!inlineAdd || mobile) && (
                      <div className="empty-state flex items-center gap-3 py-6 text-[13px] text-muted-foreground">
                        <ViewIcon
                          size={16}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>
                          {isToday
                            ? 'You’re clear for today'
                            : currentProject
                              ? 'No tasks in this project'
                              : 'Nothing in your inbox'}
                        </span>
                        {!currentProject?.archived && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              mobile ? capture() : setInlineAdd(true)
                            }
                          >
                            <Plus size={14} />
                            Add task
                          </Button>
                        )}
                      </div>
                    )}
                    {!currentProject?.archived &&
                      filtered.length > 0 &&
                      !editingTask &&
                      !creating && (
                        <Button
                          aria-label="Add task"
                          size="icon"
                          className="planner-capture fixed z-20 size-12 rounded-full shadow-md min-[768px]:hidden"
                          onClick={() => capture()}
                        >
                          <Plus size={22} />
                        </Button>
                      )}
                    {!currentProject?.archived && !mobile && inlineAdd && (
                      <div className="mt-3">
                        <TaskComposer
                          key={`${view}:${selectedDate}`}
                          onClose={() => setInlineAdd(false)}
                          projectId={currentProject?.id ?? null}
                          defaultDate={isToday ? today : ''}
                          continueAfterAdd
                        />
                      </div>
                    )}
                    {completed.length > 0 && (
                      <details className="border-t border-border pt-4">
                        <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
                          Completed ({completed.length})
                        </summary>
                        <div className="mt-2">
                          {rows(completed, { draggable: false })}
                        </div>
                      </details>
                    )}
                  </section>
                </>
              )}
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
            focusSubtaskId={editor ? undefined : linkedChild?.id}
            projectId={null}
            mobile={mobile}
            planner={!isCalendar}
            defaultDate={isToday ? dayKey() : isCalendar ? selectedDate : ''}
          />
          <TaskEditor
            key={
              creatingDraft
                ? `new-task-${JSON.stringify(creatingDraft)}`
                : creating
                  ? `new-task-${captureDate}-${capturePart}`
                  : 'new-task-closed'
            }
            open={Boolean(creating)}
            onClose={() => {
              setCreatingRaw(null);
              setCapturePart(null);
              setCaptureDate(null);
            }}
            projectId={currentProject?.id ?? null}
            mobile={mobile}
            planner={!isCalendar}
            defaultDate={
              creatingDraft?.date ??
              captureDate ??
              (isToday
                ? today
                : isUpcoming
                  ? upcomingStart
                  : isCalendar
                    ? selectedDate
                    : '')
            }
            defaultDayPart={capturePart}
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
              if (await removeProject(id)) {
                void router.navigate({ to: '/projects' });
                toast.success('Project deleted. Tasks moved to Inbox.');
              }
            }}
          />
          <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
        </div>
      </Shell>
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
