import { projectText } from '@/src/lib/project-colors';
import { dayKey, weekNumber } from '@/src/lib/dates';
import { useStore } from '@/src/store';
import type { View } from '@/src/types';
import {
  Archive,
  CalendarCheck,
  CalendarDays,
  Folder,
  Hash,
  Inbox,
  Plus,
  Search,
} from '@/src/components/ui/icons';
import { useState } from 'react';
import { AppDialog } from './AppDialog';
import { ArchivedProjects } from './ArchivedProjects';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { ScrollArea } from './ui/scroll-area';
export function MobileNavigation({
  onAdd,
  onSearch,
  onProject,
  onNavigate,
  searchActive,
}: {
  onAdd: () => void;
  onSearch: () => void;
  onProject: () => void;
  onNavigate: (view: View) => void;
  searchActive: boolean;
}) {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [archiveOpen, setArchiveOpen] = useState(false);
  return (
    <>
      <Button
        className={`mobile-fab hidden max-[760px]:fixed max-[760px]:bottom-[calc(72px_+_env(safe-area-inset-bottom))] max-[760px]:right-4 max-[760px]:z-[34] max-[760px]:h-12 max-[760px]:w-12 max-[760px]:rounded-full max-[760px]:shadow-[0_6px_20px_oklch(0.05_0_0_/_0.4)] ${searchActive ? '' : 'max-[760px]:flex'}`}
        size="icon"
        aria-label="Add task"
        onClick={onAdd}
      >
        <Plus size={23} />
      </Button>
      <nav
        className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-[35] hidden grid-cols-5 border-t border-border bg-background px-1 pb-[max(7px,env(safe-area-inset-bottom))] pt-1.5 max-[760px]:grid max-[760px]:[&_button]:flex max-[760px]:[&_button]:h-12 max-[760px]:[&_button]:flex-col max-[760px]:[&_button]:gap-1 max-[760px]:[&_button]:rounded-md max-[760px]:[&_button]:text-[11px] max-[760px]:[&_button]:text-muted-foreground max-[760px]:[&_button.active]:bg-[var(--accent)] max-[760px]:[&_button.active]:text-[color:var(--primary-text)]"
        aria-label="Mobile navigation"
      >
        {[
          { id: 'inbox', label: 'Someday', icon: Inbox },
          { id: 'today', label: 'Today', icon: CalendarCheck },
          {
            id: 'upcoming',
            label: `Week ${weekNumber(dayKey())}`,
            icon: CalendarDays,
          },
        ].map((item) => (
          <Button
            key={item.id}
            variant="ghost"
            className={
              !searchActive && store.view === item.id
                ? 'active [&_.nav-count]:text-[color:var(--primary-text)]'
                : ''
            }
            onClick={() =>
              onNavigate(item.id as 'inbox' | 'today' | 'upcoming')
            }
          >
            <item.icon size={20} />
            <span>{item.label}</span>
          </Button>
        ))}
        <Button
          variant="ghost"
          className={searchActive ? 'active' : ''}
          aria-label="Search tasks"
          aria-current={searchActive ? 'page' : undefined}
          onClick={onSearch}
        >
          <Search size={20} />
          <span>Search</span>
        </Button>
        <Button
          variant="ghost"
          className={
            !searchActive && store.view.startsWith('project:')
              ? 'active [&_.nav-count]:text-[color:var(--primary-text)]'
              : ''
          }
          onClick={() => setOpen(true)}
        >
          <Folder size={20} />
          <span>Projects</span>
        </Button>
      </nav>
      <AppDialog
        open={open}
        onOpenChange={setOpen}
        title="Projects"
        mobileDrawer
      >
        <Input
          aria-label="Search projects"
          placeholder="Search projects…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="mobile-project-actions my-2 flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              setOpen(false);
              onProject();
            }}
          >
            <Plus size={15} />
            Add project
          </Button>
        </div>
        <ScrollArea className="mobile-project-list h-[40dvh]">
          {store.projects
            .filter(
              (p) =>
                !p.archived &&
                p.name.toLowerCase().includes(query.toLowerCase()),
            )
            .map((p) => (
              <Button
                key={p.id}
                variant="ghost"
                className="mobile-project-item flex w-full [justify-content:flex-start] [&_span]:ml-auto"
                onClick={() => {
                  onNavigate(`project:${p.id}`);
                  setOpen(false);
                }}
              >
                <Hash
                  size={16}
                  className={`${projectText[p.color as keyof typeof projectText] || ''}`}
                />
                {p.name}
                <span>
                  {
                    store.tasks.filter(
                      (t) => !t.done && !t.cancelledAt && t.projectId === p.id,
                    ).length
                  }
                </span>
              </Button>
            ))}
        </ScrollArea>
        <Button
          variant="ghost"
          className="mt-2 w-full justify-start gap-2 border-t border-border px-2 pt-3 text-muted-foreground"
          onClick={() => {
            setOpen(false);
            setArchiveOpen(true);
          }}
        >
          <Archive className="size-4" />
          Archived projects
          {store.projects.filter((project) => project.archived).length > 0 && (
            <span className="ml-auto text-xs tabular-nums">
              {store.projects.filter((project) => project.archived).length}
            </span>
          )}
        </Button>
      </AppDialog>
      <ArchivedProjects
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        mobile
      />
    </>
  );
}
