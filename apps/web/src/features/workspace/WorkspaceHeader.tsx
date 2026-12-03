import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import type { Project } from '@myactivity/shared/domain';
import { Button } from '@/src/components/ui/button';
import {
  Archive,
  ArrowsInLineVertical,
  ArrowsOutLineVertical,
  ChevronUpIcon,
  CircleIcon,
  Filter,
  PanelLeftOpen,
} from '@/src/components/ui/icons';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/src/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/src/components/ui/dropdown-menu';
import { useWorkspaceNavigation } from './navigation';
import { useWorkspaceSession } from './WorkspaceSession';
import { isTaskListView } from './routes';
import { taskLists } from './task-lists';
import {
  workspaceHeading,
  workspaceHeadingColumn,
  workspacePageTitle,
} from './workspace-styles';

export function WorkspaceHeader({
  scrollRef,
  mobile,
  sidebarCollapsed,
  toggleSidebar,
  sidebarToggleRef,
  pageOptions,
  headerAction,
  selectionAction,
  currentProject,
  projectHeading,
  title,
  summary,
  showSubtaskToggle,
  subtasksExpanded,
  onToggleSubtasks,
}: {
  scrollRef: RefObject<HTMLElement | null>;
  mobile: boolean;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  sidebarToggleRef: Ref<HTMLButtonElement>;
  pageOptions: ReactNode;
  headerAction?: ReactNode;
  selectionAction?: ReactNode;
  currentProject?: Project;
  projectHeading?: ReactNode;
  title: string;
  summary?: ReactNode;
  showSubtaskToggle: boolean;
  subtasksExpanded: boolean;
  onToggleSubtasks: () => void;
}) {
  const { view } = useWorkspaceNavigation();
  const { hideCompleted, setHideCompleted } = useWorkspaceSession();
  const headingRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const root = scrollRef.current;
    const heading = headingRef.current;
    if (!root || !heading) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.rootBounds) return;
        setCompact(
          !entry.isIntersecting &&
            entry.boundingClientRect.bottom <= entry.rootBounds.top,
        );
      },
      { root },
    );
    observer.observe(heading);
    return () => observer.disconnect();
  }, [scrollRef]);

  function scrollToTop() {
    headingRef.current?.querySelector('h1')?.focus({ preventScroll: true });
    scrollRef.current?.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }

  const list = isTaskListView(view) ? taskLists[view] : null;
  const inArchive = view === 'archived-projects';
  const ViewIcon = inArchive ? Archive : (list?.icon ?? CircleIcon);
  const iconColor =
    list?.tone ?? (currentProject ? 'text-project-blue' : 'text-foreground');
  const toggleLabel = subtasksExpanded
    ? 'Collapse subtasks'
    : 'Expand subtasks';
  return (
    <>
      <div className="pointer-events-none sticky top-0 z-[15] h-0 bg-inherit">
        <div
          aria-hidden={!compact}
          inert={!compact}
          className={`absolute inset-x-0 top-0 grid h-(--workspace-compact-height) place-items-center bg-inherit transition-opacity duration-feedback ease-out ${compact ? 'pointer-events-auto opacity-100' : 'opacity-0'}`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-full h-4 bg-gradient-to-b from-(--workspace-fade) to-transparent"
          />
          {!mobile && sidebarCollapsed && compact && (
            <Button
              variant="ghost"
              size="icon-sm"
              ref={sidebarToggleRef}
              className="absolute start-3 text-muted-foreground"
              onClick={toggleSidebar}
              aria-label="Expand sidebar"
              aria-controls="desktop-sidebar"
              aria-expanded={false}
              title="Expand sidebar"
            >
              <PanelLeftOpen className="size-[18px]" />
            </Button>
          )}
          <Button
            type="button"
            variant="plain"
            size="sm"
            className="h-10 max-w-[60%] gap-2 px-2.5 text-sm font-semibold"
            aria-label={`Back to top of ${title}`}
            title="Back to top"
            onClick={scrollToTop}
          >
            <ViewIcon
              aria-hidden="true"
              className={`size-4 [--task-list-icon-cutout:var(--background)] ${iconColor} ${list?.fill ?? ''}`}
              strokeWidth={1.75}
            />
            <span className="truncate">{title}</span>
            <ChevronUpIcon
              aria-hidden="true"
              className="size-3 text-muted-foreground"
            />
          </Button>
          {selectionAction && (
            <div className="absolute end-3 flex items-center">
              {selectionAction}
            </div>
          )}
        </div>
      </div>
      <div className={workspaceHeadingColumn}>
        <header
          className={`${workspacePageTitle} ${view === 'upcoming' ? '' : 'px-1.5'}`}
        >
          <div
            className={`flex min-w-0 items-start justify-between gap-3 ${projectHeading ? 'max-mobile:flex-col max-mobile:items-stretch max-mobile:gap-1' : ''}`}
          >
            <div
              ref={headingRef}
              className={`flex min-w-0 gap-2.5 ${projectHeading ? 'flex-1 items-start' : 'items-center'}`}
            >
              {!mobile && sidebarCollapsed && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  ref={compact ? undefined : sidebarToggleRef}
                  aria-hidden={compact}
                  inert={compact}
                  className="-ml-1 shrink-0 text-muted-foreground"
                  onClick={toggleSidebar}
                  aria-label="Expand sidebar"
                  aria-controls="desktop-sidebar"
                  aria-expanded={false}
                  title="Expand sidebar"
                >
                  <PanelLeftOpen className="size-[18px]" />
                </Button>
              )}
              {projectHeading || (
                <>
                  <span
                    aria-hidden="true"
                    className={`view-icon flex shrink-0 [--task-list-icon-cutout:var(--background)] ${iconColor}`}
                  >
                    <ViewIcon
                      className={`size-6 ${list?.fill ?? ''}`}
                      strokeWidth={1.75}
                    />
                  </span>
                  <h1
                    tabIndex={-1}
                    className={`${workspaceHeading} ${inArchive ? 'focus:outline-none' : ''}`}
                  >
                    {title}
                  </h1>
                </>
              )}
            </div>
            {selectionAction ? (
              <div
                className="flex shrink-0 items-center justify-end"
                inert={compact}
              >
                {selectionAction}
              </div>
            ) : (
              <div className="flex shrink-0 items-center justify-end gap-1">
                {view !== 'new-project' &&
                  view !== 'logbook' &&
                  view !== 'trash' &&
                  !inArchive && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="rounded-full bg-sidebar-accent text-foreground hover:bg-accent max-mobile:size-10"
                          aria-label="Filter tasks"
                          title="Filter tasks"
                        >
                          <Filter className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuCheckboxItem
                          checked={hideCompleted}
                          onCheckedChange={setHideCompleted}
                        >
                          {currentProject
                            ? 'Hide completed subtasks'
                            : 'Hide completed'}
                        </DropdownMenuCheckboxItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                {view !== 'new-project' && showSubtaskToggle && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="rounded-full bg-sidebar-accent text-foreground hover:bg-accent max-mobile:size-10"
                        aria-label={toggleLabel}
                        aria-pressed={subtasksExpanded}
                        onClick={onToggleSubtasks}
                      >
                        {subtasksExpanded ? (
                          <ArrowsInLineVertical className="size-4" />
                        ) : (
                          <ArrowsOutLineVertical className="size-4" />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">{toggleLabel}</TooltipContent>
                  </Tooltip>
                )}
                {headerAction}
                {mobile &&
                  view !== 'new-project' &&
                  view !== 'trash' &&
                  !inArchive &&
                  pageOptions}
              </div>
            )}
          </div>
          {summary && (
            <div className="mt-2 text-sm leading-5 text-muted-foreground">
              {summary}
            </div>
          )}
        </header>
      </div>
    </>
  );
}
