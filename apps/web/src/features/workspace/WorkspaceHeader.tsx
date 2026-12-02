import { CopyTaskMenuItems } from '@/src/components/CopyTaskMenuItems';
import { useNavigate } from 'react-router';
import { Button } from '@/src/components/ui/button';
import * as Dropdown from '@/src/components/ui/dropdown-menu';
import {
  Archive,
  ArrowsInLineVertical,
  ArrowsOutLineVertical,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Hash,
  Inbox,
  List,
  MagnifyingGlass,
  MoreHorizontal,
  PanelLeftOpen,
  Pencil,
  SquareCheck,
  Trash2,
  UserRound,
} from '@/src/components/ui/icons';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import { WeeklyNotes } from '@/src/components/WeeklyNotes';
import { dayKey, shiftDay, weekNumber } from '@myactivity/shared/domain/dates';
import { projectText } from '@/src/lib/project-colors';
import { useStore } from '@/src/store';
import { type Project, type Task } from '@myactivity/shared/domain';
import { useRef, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useWorkspaceNavigation } from './navigation';
import { useWorkspaceCommands } from './WorkspaceCommands';
import { Kbd } from '@/src/components/ui/kbd';
import { SyncStatus } from './SyncStatus';
function MenuItem({
  children,
  onSelect,
  danger = false,
}: {
  children: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}) {
  return (
    <Dropdown.DropdownMenuItem
      className="menu-item gap-2.5 px-2.5"
      variant={danger ? 'destructive' : 'default'}
      onSelect={onSelect}
    >
      {children}
    </Dropdown.DropdownMenuItem>
  );
}

type HeaderProps = {
  copyTasks: Task[];
  hideCompletedSubtasks: boolean;
  mobile: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  currentProject: Project | undefined;
  title: string;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  selectedWeekStart: string;
  selectedWeekRange: string;
  selectedWeekCompactRange: string;
  currentWeek: boolean;
  pageLayout: 'list' | 'board';
  setUpcomingLayout: (layout: 'list' | 'board') => void;
  setLayout: (layout: 'list' | 'board') => void;
  showSubtaskToggle: boolean;
  subtasksExpanded: boolean;
  setSubtasksExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  hideCompleted: boolean;
  setHideCompleted: (hidden: boolean) => void;
  openProject: (project?: Project) => void;
  setDeleteProject: (project: Project) => void;
};
export function WorkspaceHeader({
  copyTasks,
  hideCompletedSubtasks,
  mobile,
  sidebarCollapsed,
  toggleSidebar,
  currentProject,
  title,
  selectedDate,
  setSelectedDate,
  selectedWeekStart,
  selectedWeekRange,
  selectedWeekCompactRange,
  currentWeek,
  pageLayout,
  setUpcomingLayout,
  setLayout,
  showSubtaskToggle,
  subtasksExpanded,
  setSubtasksExpanded,
  hideCompleted,
  setHideCompleted,
  openProject,
  setDeleteProject,
}: HeaderProps) {
  const store = useStore();
  const navigateTo = useNavigate();
  const { view, navigate } = useWorkspaceNavigation();
  const openCommands = useWorkspaceCommands();
  const optionsButton = useRef<HTMLButtonElement>(null);
  const restoringLayout = useRef(false);
  const ViewIcon = currentProject
    ? Hash
    : view === 'upcoming'
      ? CalendarDays
      : Inbox;
  return (
    <>
      {' '}
      <div className="flex items-center justify-between gap-[16px] pb-6 max-[760px]:gap-[8px] max-[760px]:mb-0 max-[760px]:pb-4">
        <div className="page-title flex min-w-0 items-center gap-[13px] [&_h1]:text-[26px] [&_h1]:font-[650] [&_h1]:leading-[1.3] [&_h1]:tracking-[-0.7px] [&_h1]:[overflow-wrap:anywhere] max-[760px]:gap-1.5 max-[760px]:[&_h1]:text-[25px] max-[760px]:[&_.view-icon]:hidden max-[760px]:[&_>_.view-icon]:hidden max-[760px]:[&_>_button]:ml-[-5px] max-[760px]:[&_>_button]:h-[30px] max-[760px]:[&_>_button]:w-[28px] max-[350px]:[&_h1]:text-[23px]">
          {!mobile && (
            <Button
              variant="ghost"
              size="icon"
              className="-ml-1 size-8 shrink-0 rounded-md bg-secondary text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label={
                sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
              }
              aria-controls="desktop-sidebar"
              aria-expanded={!sidebarCollapsed}
              onClick={toggleSidebar}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <PanelLeftOpen size={18} />
            </Button>
          )}
          <span
            className={`view-icon flex text-primary-text ${currentProject ? `${projectText[currentProject.color as keyof typeof projectText] || ''}` : ''}`}
          >
            <ViewIcon size={26} strokeWidth={1.6} />
          </span>
          <h1
            className={
              view === 'upcoming' ? 'shrink-0 whitespace-nowrap' : undefined
            }
          >
            {title}
          </h1>
          {view === 'upcoming' && (
            <>
              <div
                data-week-navigator
                className="flex h-8 shrink-0 items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 shadow-[0_1px_0_color-mix(in_oklch,var(--foreground)_5%,transparent)] max-[760px]:hidden"
                aria-label={`${title}, ${selectedWeekRange}`}
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="size-6 rounded-[6px] text-muted-foreground max-[760px]:size-5"
                      aria-label="Previous week"
                      onClick={() =>
                        setSelectedDate(shiftDay(selectedDate, -7))
                      }
                    >
                      <ChevronLeft className="size-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={6}>
                    Previous week
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="xs"
                      className={`h-6 rounded-[6px] px-2 text-[11px] font-medium tabular-nums max-[760px]:px-1 max-[760px]:text-[10px] max-[350px]:hidden ${currentWeek ? 'text-primary-text' : 'text-muted-foreground'}`}
                      aria-label={`Jump to today, ${selectedWeekRange}`}
                      aria-current={currentWeek ? 'date' : undefined}
                      onClick={() => setSelectedDate(dayKey())}
                    >
                      {selectedWeekCompactRange}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={6}>
                    Jump to this week
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="size-6 rounded-[6px] text-muted-foreground max-[760px]:size-5"
                      aria-label="Next week"
                      onClick={() => setSelectedDate(shiftDay(selectedDate, 7))}
                    >
                      <ChevronRight className="size-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" sideOffset={6}>
                    Next week
                  </TooltipContent>
                </Tooltip>
              </div>
              <WeeklyNotes
                key={selectedWeekStart}
                weekStart={selectedWeekStart}
                weekLabel={`Week ${weekNumber(selectedDate)}`}
              />
            </>
          )}
        </div>
        <div className="page-controls flex shrink-0 items-center gap-2 max-[760px]:gap-1">
          <SyncStatus />
          {!mobile && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-8 gap-2 rounded-lg border border-border/60 bg-secondary/50 px-2.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  aria-label="Search and commands"
                  onClick={openCommands}
                >
                  <MagnifyingGlass className="size-4" />
                  <Kbd className="bg-transparent px-0">⌘ / Ctrl K</Kbd>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                Search projects, weeks, and commands
              </TooltipContent>
            </Tooltip>
          )}
          {showSubtaskToggle && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 rounded-lg border border-border/60 bg-secondary/50 text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground max-[760px]:size-9 max-[350px]:size-8"
                  aria-label={
                    subtasksExpanded ? 'Collapse subtasks' : 'Expand subtasks'
                  }
                  aria-pressed={subtasksExpanded}
                  onClick={() => setSubtasksExpanded((expanded) => !expanded)}
                >
                  {subtasksExpanded ? (
                    <ArrowsInLineVertical size={19} />
                  ) : (
                    <ArrowsOutLineVertical size={19} />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={6}>
                {subtasksExpanded ? 'Collapse subtasks' : 'Expand subtasks'}
              </TooltipContent>
            </Tooltip>
          )}
          <Dropdown.DropdownMenu>
            <Dropdown.DropdownMenuTrigger asChild>
              <Button
                ref={optionsButton}
                variant="ghost"
                size="icon"
                className="size-8 shrink-0 rounded-lg border border-border/60 bg-secondary/50 text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground max-[760px]:size-9 max-[350px]:size-8"
                aria-label="More page options"
              >
                <MoreHorizontal size={19} />
              </Button>
            </Dropdown.DropdownMenuTrigger>
            <Dropdown.DropdownMenuContent
              className="w-52 rounded-xl border-border p-1.5 [&_[role^=menuitem]]:min-h-9 [&_[role^=menuitem]]:rounded-md [&_[role^=menuitem]]:text-[13px] max-[760px]:[&_[role^=menuitem]]:min-h-11"
              aria-label="Page options"
              align="end"
              sideOffset={7}
              onCloseAutoFocus={(event) => {
                if (!restoringLayout.current) return;
                restoringLayout.current = false;
                event.preventDefault();
                optionsButton.current?.focus({ preventScroll: true });
              }}
            >
              <Dropdown.DropdownMenuLabel className="px-2.5 pb-1.5 pt-2 text-[11px] font-medium text-muted-foreground">
                Layout
              </Dropdown.DropdownMenuLabel>
              <Dropdown.DropdownMenuRadioGroup
                value={pageLayout}
                onValueChange={(nextLayout) => {
                  const next = nextLayout as 'list' | 'board';
                  if (view === 'upcoming') {
                    restoringLayout.current = true;
                    setUpcomingLayout(next);
                  } else setLayout(next);
                }}
              >
                {(['list', 'board'] as const).map((value) => {
                  const LayoutIcon = value === 'list' ? List : Columns3;
                  const label =
                    value === 'list'
                      ? view === 'upcoming'
                        ? 'Day'
                        : 'List'
                      : view === 'upcoming'
                        ? 'Board'
                        : 'Kanban';
                  return (
                    <Dropdown.DropdownMenuRadioItem
                      key={value}
                      value={value}
                      className="gap-2.5 pl-2.5 pr-2.5 [&>span:first-child]:hidden"
                    >
                      <LayoutIcon className="size-4 text-muted-foreground" />
                      <span className="flex-1">{label}</span>
                      {pageLayout === value && (
                        <Check
                          className="size-4 text-foreground"
                          aria-hidden="true"
                        />
                      )}
                    </Dropdown.DropdownMenuRadioItem>
                  );
                })}
              </Dropdown.DropdownMenuRadioGroup>
              <Dropdown.DropdownMenuSeparator className="mx-1 my-1.5" />
              <Dropdown.DropdownMenuCheckboxItem
                className="gap-2.5 pl-2.5 pr-8 [&>span:first-child]:left-auto [&>span:first-child]:right-2.5"
                checked={hideCompleted}
                onCheckedChange={(checked) =>
                  setHideCompleted(checked === true)
                }
              >
                <SquareCheck className="size-4 text-muted-foreground" />
                <span className="flex-1">Hide completed</span>
              </Dropdown.DropdownMenuCheckboxItem>
              <Dropdown.DropdownMenuSeparator />
              <CopyTaskMenuItems
                tasks={copyTasks}
                hideCompletedSubtasks={hideCompletedSubtasks}
              />
              {currentProject && (
                <>
                  <Dropdown.DropdownMenuSeparator />
                  <MenuItem onSelect={() => openProject(currentProject)}>
                    <Pencil className="size-4" />
                    Edit project
                  </MenuItem>
                  <MenuItem
                    onSelect={async () => {
                      if (
                        await store.saveProject({
                          ...currentProject,
                          archived: !currentProject.archived,
                        })
                      ) {
                        toast.success(
                          currentProject.archived
                            ? 'Project restored'
                            : 'Project archived',
                        );
                        navigate('inbox');
                      }
                    }}
                  >
                    <Archive className="size-4" />
                    {currentProject.archived
                      ? 'Restore project'
                      : 'Archive project'}
                  </MenuItem>
                  <MenuItem
                    danger
                    onSelect={() => setDeleteProject(currentProject)}
                  >
                    <Trash2 className="size-4" />
                    Delete project
                  </MenuItem>
                </>
              )}
              {mobile && (
                <>
                  <Dropdown.DropdownMenuSeparator />
                  <MenuItem onSelect={() => navigateTo('/account')}>
                    <UserRound className="size-4" />
                    Account
                  </MenuItem>
                </>
              )}
            </Dropdown.DropdownMenuContent>
          </Dropdown.DropdownMenu>
        </div>
      </div>
    </>
  );
}
