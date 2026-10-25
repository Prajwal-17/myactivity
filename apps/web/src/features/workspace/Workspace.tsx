'use client';
import { useWorkspaceShortcuts } from './useWorkspaceShortcuts';
import { Hash, CalendarDays, Inbox } from '@/src/components/ui/icons';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { KanbanBoard } from '@/src/components/KanbanBoard';
import { MobileNavigation } from '@/src/components/MobileNavigation';
import { Navigation } from '@/src/components/Navigation';
import { ProjectEditor } from '@/src/components/ProjectEditor';
import { ProjectTaskList } from '@/src/components/ProjectTaskList';
import { SyncStatus } from '@/src/components/SyncStatus';
import { TaskComposer } from '@/src/components/TaskComposer';
import { TaskEditor } from '@/src/components/TaskEditor';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Layers, Plus } from '@/src/components/ui/icons';
import { Kbd } from '@/src/components/ui/kbd';
import { Upcoming } from '@/src/components/Upcoming';
import { ShortcutsDialog } from '@/src/features/workspace/ShortcutsDialog';
import { useTaskDrag } from '@/src/features/workspace/useTaskDrag';
import {
  APP_TIME_ZONE,
  dateObject,
  dayKey,
  shiftDay,
  weekNumber,
  weekStart,
} from '@myactivity/shared/domain/dates';
import { useStore } from '@/src/store';
import { type Project, type Task } from '@myactivity/shared/domain';
import { DndContext, DragOverlay, type Modifier } from '@dnd-kit/core';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useWorkspaceNavigation } from './navigation';
import { WorkspaceHeader } from './WorkspaceHeader';
import { useWorkspaceSession } from './WorkspaceSession';
import { WritingWorkspace } from '@/src/features/writing/WritingWorkspace';
const weekRailOverlayModifiers: Modifier[] = [
  ({ activeNodeRect, over, transform }) =>
    activeNodeRect && String(over?.id).startsWith('week-day:')
      ? {
          ...transform,
          x: over!.rect.right + 16 - activeNodeRect.left,
        }
      : transform,
];
const viewNames = {
  inbox: 'Someday',
  upcoming: 'Week',
};
export default function App({ writing = false }: { writing?: boolean }) {
  const tasks = useStore((state) => state.tasks);
  const projects = useStore((state) => state.projects);
  const mode = useStore((state) => state.mode);
  const updateTask = useStore((state) => state.updateTask);
  const removeProject = useStore((state) => state.removeProject);
  const { view, navigate } = useWorkspaceNavigation();
  const {
    sidebarCollapsed,
    setSidebarCollapsed,
    layout,
    setLayout,
    selectedDate,
    setSelectedDate,
    upcomingLayout,
    setUpcomingLayout,
    hideCompleted,
    setHideCompleted,
    subtasksExpanded,
    setSubtasksExpanded,
    weekScrollPositions,
  } = useWorkspaceSession();
  function toggleSidebar() {
    setSidebarCollapsed((collapsed) => !collapsed);
  }
  const [mobile, setMobile] = useState(
    () => window.matchMedia('(max-width:760px)').matches,
  );
  const [editor, setEditor] = useState<{ task: Task } | null>(null);
  const [creating, setCreating] = useState(false);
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

  const pageLayout = view === 'upcoming' ? upcomingLayout : layout;
  const showBoard = view !== 'upcoming' && layout === 'board';
  const currentProject = projects.find((p) => view === `project:${p.id}`);
  const title =
    currentProject?.name ||
    (view === 'upcoming'
      ? `Week ${weekNumber(selectedDate)}`
      : viewNames[view as keyof typeof viewNames] || 'Someday');
  const selectedWeekStart = weekStart(selectedDate);
  const selectedWeekEnd = shiftDay(selectedWeekStart, 6);
  const selectedWeekRange = `${dateObject(selectedWeekStart).toLocaleDateString(
    'en-US',
    {
      month: 'short',
      day: 'numeric',
      timeZone: APP_TIME_ZONE,
    },
  )} – ${dateObject(selectedWeekEnd).toLocaleDateString('en-US', {
    month:
      selectedWeekStart.slice(0, 7) === selectedWeekEnd.slice(0, 7)
        ? undefined
        : 'short',
    day: 'numeric',
    timeZone: APP_TIME_ZONE,
  })}`;
  const selectedWeekCompactRange =
    selectedWeekStart.slice(0, 7) === selectedWeekEnd.slice(0, 7)
      ? `${dateObject(selectedWeekStart).toLocaleDateString('en-US', {
          month: 'short',
          timeZone: APP_TIME_ZONE,
        })} ${Number(selectedWeekStart.slice(-2))}–${Number(selectedWeekEnd.slice(-2))}`
      : selectedWeekRange.replace(' – ', '–');
  const currentWeek = selectedWeekStart === weekStart(dayKey());
  function inView(task: Task) {
    if (view.startsWith('project:'))
      return `project:${task.projectId}` === view;
    if (projects.find((p) => p.id === task.projectId)?.archived) return false;
    return view === 'inbox' ? !task.projectId : task.date === selectedDate;
  }
  const filtered = tasks.filter(
    (task) => inView(task) && (!hideCompleted || !task.done),
  );
  const showSubtaskToggle =
    pageLayout !== 'board' &&
    (view === 'upcoming'
      ? tasks.filter(
          (task) =>
            task.date &&
            task.date >= selectedWeekStart &&
            task.date <= selectedWeekEnd,
        )
      : filtered
    ).some((task) =>
      task.subtasks.some((subtask) => !hideCompleted || !subtask.done),
    );
  const groupingActive = view === 'upcoming' && pageLayout !== 'board';
  const ViewIcon = currentProject
    ? Hash
    : view === 'upcoming'
      ? CalendarDays
      : Inbox;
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
    upcomingLayout,
    showBoard,
    groupingActive,
    hideCompleted,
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
    <Navigation
      collapsed={false}
      mobile={mobile}
      onCollapse={toggleSidebar}
      onAdd={() => {
        setInlineAdd(false);
        setCreating(true);
      }}
      onShortcuts={() => {
        setShortcuts(true);
      }}
      onProject={(project) => {
        openProject(project);
      }}
    />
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
      <SyncStatus />
      <div className="app-shell flex min-h-[100dvh] [--sidebar-width:248px] max-[1050px]:[--sidebar-width:232px] min-[1500px]:[--sidebar-width:260px]">
        {!mobile && (
          <aside
            id="desktop-sidebar"
            aria-hidden={sidebarCollapsed}
            inert={sidebarCollapsed}
            className={`sidebar fixed inset-[0_auto_0_0] z-[20] w-[var(--sidebar-width)] overflow-hidden bg-sidebar [border-right:1px_solid_var(--sidebar-border)] transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${sidebarCollapsed ? 'pointer-events-none -translate-x-full opacity-0' : 'translate-x-0 opacity-100'}`}
          >
            {navigation}
          </aside>
        )}
        {mobile && (
          <MobileNavigation
            hideAdd={writing}
            onAdd={() => {
              setInlineAdd(false);
              setCreating(true);
            }}
            onNavigate={(nextView) => navigate(nextView)}
          />
        )}

        <div
          className={`main-shell min-w-0 transition-[margin-left,width] duration-200 ease-out motion-reduce:transition-none max-[760px]:ml-0 max-[760px]:w-full ${sidebarCollapsed ? 'ml-0 w-full' : 'ml-[var(--sidebar-width)] w-[calc(100%_-_var(--sidebar-width))]'}`}
        >
          <main className="workspace-content mx-auto flex min-h-dvh w-full max-w-[840px] flex-col px-10 pb-8 pt-8 max-[1050px]:px-7 max-[760px]:px-4 max-[760px]:pt-5 max-[760px]:pb-32 [&:has(.kanban-board)]:max-w-[1240px] [&:has(.upcoming-board)]:max-w-[1400px]">
            {writing ? (
              <WritingWorkspace
                mobile={mobile}
                sidebarCollapsed={sidebarCollapsed}
                toggleSidebar={toggleSidebar}
              />
            ) : (
              <>
                <WorkspaceHeader
                  copyTasks={
                    view === 'upcoming' && pageLayout === 'board'
                      ? tasks
                          .filter(
                            (task) =>
                              task.date &&
                              task.date >= selectedWeekStart &&
                              task.date <= selectedWeekEnd &&
                              !projects.find(
                                (project) => project.id === task.projectId,
                              )?.archived &&
                              (!hideCompleted || !task.done),
                          )
                          .sort((a, b) => a.date!.localeCompare(b.date!))
                      : filtered
                  }
                  hideCompletedSubtasks={hideCompleted}
                  mobile={mobile}
                  sidebarCollapsed={sidebarCollapsed}
                  toggleSidebar={toggleSidebar}
                  currentProject={currentProject}
                  title={title}
                  selectedDate={selectedDate}
                  setSelectedDate={setSelectedDate}
                  selectedWeekStart={selectedWeekStart}
                  selectedWeekRange={selectedWeekRange}
                  selectedWeekCompactRange={selectedWeekCompactRange}
                  currentWeek={currentWeek}
                  pageLayout={pageLayout}
                  setUpcomingLayout={setUpcomingLayout}
                  setLayout={setLayout}
                  showSubtaskToggle={showSubtaskToggle}
                  subtasksExpanded={subtasksExpanded}
                  setSubtasksExpanded={setSubtasksExpanded}
                  hideCompleted={hideCompleted}
                  setHideCompleted={setHideCompleted}
                  openProject={openProject}
                  setDeleteProject={setDeleteProject}
                />
                {view === 'upcoming' && (
                  <Upcoming
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    layout={upcomingLayout}
                    scrollPositions={weekScrollPositions}
                    tasks={tasks.filter(
                      (task) =>
                        !projects.find(
                          (project) => project.id === task.projectId,
                        )?.archived,
                    )}
                    projects={projects}
                    hideCompleted={hideCompleted}
                    mobile={mobile}
                    onEdit={editTask}
                    onComplete={complete}
                    draggable
                    dropHint={dropHint}
                    subtasksExpanded={subtasksExpanded}
                  />
                )}
                {view === 'upcoming' ? null : showBoard ? (
                  <KanbanBoard
                    tasks={tasks.filter(
                      (task) => inView(task) && (!hideCompleted || !task.done),
                    )}
                    onEdit={editTask}
                    onComplete={complete}
                    dropHint={dropHint}
                    hideCompletedSubtasks={hideCompleted}
                  />
                ) : (
                  <section>
                    <div className="list-header mt-5 flex items-center justify-between pb-2 text-muted-foreground [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2 [&_h2]:text-[14px] [&_h2]:font-medium">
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
                    <ProjectTaskList
                      tasks={filtered}
                      projects={projects}
                      grouped={groupingActive}
                      onEdit={editTask}
                      onComplete={complete}
                      draggable
                      dropHint={dropHint}
                      subtasksExpanded={subtasksExpanded}
                      hideCompletedSubtasks={hideCompleted}
                      hideProject={currentProject !== null}
                    />
                    {!filtered.length && (!inlineAdd || mobile) && (
                      <div className="empty-state p-[36px_16px] [text-align:center] flex items-center flex-col [&_h2]:text-[17px] [&_h2]:font-[550] [&_h2]:tracking-[-0.2px] [&_p]:text-muted-foreground [&_p]:text-[13px] [&_p]:max-w-[38ch] [&_p]:leading-[1.8] [&_p]:mt-[9px] [&_[data-slot=button]]:mt-[20px] [&_[data-slot=button]]:text-[12px]">
                        <div className="empty-icon h-[57px] w-[57px] grid [place-items:center] text-primary-text bg-primary-soft rounded-[17px] mb-[17px]">
                          <ViewIcon size={30} strokeWidth={1.3} />
                        </div>
                        <h2>No tasks</h2>
                        {!mobile && (
                          <Button
                            variant="secondary"
                            onClick={() => setInlineAdd(true)}
                          >
                            <Plus size={16} />
                            Add your first task
                          </Button>
                        )}
                      </div>
                    )}
                    {!mobile && filtered.length > 0 && !inlineAdd && (
                      <Button
                        variant="ghost"
                        className="inline-add-trigger flex items-center [justify-content:flex-start] gap-[11px] text-muted-foreground p-[18px_0] text-[14px] w-full h-[36px] [text-align:left] font-[400] [&_svg]:text-primary-text [&:hover]:text-primary-text [&:hover]:bg-[transparent] [&_[data-slot=kbd]]:opacity-[0] [&_[data-slot=kbd]]:ml-auto [&:hover_[data-slot=kbd]]:opacity-[1] min-h-[36px] mt-[4px] pl-[28px]"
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
                          defaultDate=""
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
          defaultDate={view === 'upcoming' ? selectedDate : ''}
        />
        <TaskEditor
          key={creating ? 'new-task-open' : 'new-task-closed'}
          open={creating}
          onClose={() => setCreating(false)}
          projectId={null}
          mobile={mobile}
          defaultDate={view === 'upcoming' ? selectedDate : ''}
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
          description={`Tasks in ${deleteProject?.name || 'this project'} will move to Someday. Your tasks will be kept.`}
          cancelLabel="Keep project"
          confirmLabel="Delete project"
          busy={false}
          onConfirm={async () => {
            if (!deleteProject) return;
            const id = deleteProject.id;
            setDeleteProject(null);
            navigate('inbox');
            if (await removeProject(id))
              toast.success('Project deleted. Tasks moved to Someday.');
          }}
        />
        <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
      </div>
      <DragOverlay dropAnimation={null} modifiers={weekRailOverlayModifiers}>
        {draggingId && (
          <div
            className="task-drag-preview flex min-w-0 flex-col gap-2 rounded-[9px] bg-popover p-3 text-[14px] text-foreground shadow-floating [&_svg]:text-primary-text"
            style={{
              width: draggingWidth ? `${draggingWidth}px` : undefined,
              maxWidth: 'calc(100vw - 24px)',
            }}
          >
            <div className="flex min-w-0 items-center gap-3">
              <Layers className="size-4" />
              <span className="min-w-0 flex-1 truncate">{draggingTitle}</span>
            </div>
            {dropFeedback &&
              (dropHint ? (
                <output
                  className="sr-only"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {dropFeedback}
                </output>
              ) : (
                <div className="flex min-w-0 items-center gap-2 text-[11px] leading-4 text-muted-foreground">
                  <span className="size-2 shrink-0 rounded-full bg-primary-text" />
                  <span className="min-w-0 flex-1 truncate" aria-live="polite">
                    {dropFeedback}
                  </span>
                </div>
              ))}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
