import { desktopQuery } from '@/src/lib/responsive';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/src/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { useStore } from '@/src/store';
import { commandDialog, commandOverlay } from '@/src/components/ui/styles';
import { taskListView, workspaceHref } from './routes';
import { taskLists } from './task-lists';

const quickFindViews = [
  'capture',
  'today',
  'upcoming',
  'anytime',
  'inbox',
  'all',
  'logbook',
] as const;
type QuickFindView = (typeof quickFindViews)[number];
const recentLimit = 3;

function isQuickFindView(view: unknown): view is QuickFindView {
  return quickFindViews.some((candidate) => candidate === view);
}

function readRecentViews(key: string): QuickFindView[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
    return Array.isArray(value)
      ? [...new Set(value.filter(isQuickFindView))]
      : [];
  } catch {
    return [];
  }
}

const CommandContext = createContext<(() => void) | null>(null);
export function useWorkspaceCommands() {
  const open = useContext(CommandContext);
  if (!open) throw new Error('WorkspaceCommands is required');
  return open;
}

export function WorkspaceCommands({ children }: { children: ReactNode }) {
  const accountId = useStore((state) => state.user?.id);
  const mode = useStore((state) => state.mode);
  const navigateTo = useNavigate();
  const { pathname, search, hash } = useLocation();
  const view = taskListView(pathname);
  const current = isQuickFindView(view) ? view : undefined;
  const [desktop, setDesktop] = useState(
    () => window.matchMedia(desktopQuery).matches,
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<QuickFindView[]>([]);
  const history = useRef<{ accountId: string; views: QuickFindView[] } | null>(
    null,
  );
  const returnFocus = useRef<HTMLElement | null>(null);
  const pendingView = useRef<QuickFindView | null>(null);
  const available = desktop && mode === 'account';

  useEffect(() => {
    if (!accountId || !current || mode !== 'account') return;
    const key = `myactivity:quick-find:${accountId}`;
    const previous =
      history.current?.accountId === accountId
        ? history.current.views
        : readRecentViews(key);
    const views = [
      current,
      ...previous.filter((destination) => destination !== current),
    ].slice(0, recentLimit + 1);
    history.current = { accountId, views };
    try {
      sessionStorage.setItem(key, JSON.stringify(views));
    } catch {
      // Keep history in memory when browser storage is unavailable.
    }
  }, [accountId, current, mode]);

  const openCommands = useCallback(() => {
    if (!available || !accountId) return;
    returnFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setQuery('');
    const previous =
      history.current?.accountId === accountId
        ? history.current.views
        : readRecentViews(`myactivity:quick-find:${accountId}`);
    setRecent(
      previous
        .filter((destination) => destination !== current)
        .slice(0, recentLimit),
    );
    setOpen(true);
  }, [accountId, available, current]);

  useEffect(() => {
    const media = window.matchMedia(desktopQuery);
    const change = () => {
      setDesktop(media.matches);
      if (!media.matches) {
        pendingView.current = null;
        setOpen(false);
      }
    };
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (
        !available ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.code !== 'KeyK' ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey
      )
        return;
      if (
        !open &&
        document.querySelector(
          '.task-editor-form, [role=dialog], [role=alertdialog], [role=menu], [data-slot=popover-content]',
        )
      )
        return;
      event.preventDefault();
      if (open) setOpen(false);
      else openCommands();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [available, open, openCommands]);

  function select(destination: QuickFindView) {
    pendingView.current = destination;
    setOpen(false);
  }

  return (
    <CommandContext.Provider value={openCommands}>
      {children}
      <Dialog open={open && available} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          overlayClassName={commandOverlay}
          className={commandDialog}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const destination = pendingView.current;
            pendingView.current = null;
            if (returnFocus.current?.isConnected) returnFocus.current.focus();
            if (destination && available) {
              const href = workspaceHref(destination);
              if (href !== pathname + search + hash) void navigateTo(href);
            }
          }}
        >
          <DialogTitle className="sr-only">Quick Find</DialogTitle>
          <DialogDescription className="sr-only">
            Use the arrow keys to choose a view, Enter to open it, or Escape to
            close.
          </DialogDescription>
          <Command loop vimBindings={false} label="Find a workspace view">
            <CommandInput
              aria-label="Find a workspace view"
              placeholder="Quick find…"
              value={query}
              onValueChange={setQuery}
              className="h-10.5 text-base"
            />
            <CommandList className="max-h-none p-1.5 scroll-p-1.5">
              <CommandEmpty className="px-2 py-4 text-start text-sm">
                No matching views
              </CommandEmpty>
              {query.trim() ? (
                <DestinationGroup
                  views={quickFindViews}
                  current={current}
                  onSelect={select}
                />
              ) : (
                <>
                  {recent.length > 0 && (
                    <DestinationGroup
                      heading="Recent"
                      views={recent}
                      current={current}
                      onSelect={select}
                    />
                  )}
                  <DestinationGroup
                    heading="Quick access"
                    views={quickFindViews.filter(
                      (destination) => !recent.includes(destination),
                    )}
                    current={current}
                    onSelect={select}
                  />
                </>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </CommandContext.Provider>
  );
}

function DestinationGroup({
  heading,
  views,
  current,
  onSelect,
}: {
  heading?: string;
  views: readonly QuickFindView[];
  current?: QuickFindView;
  onSelect: (destination: QuickFindView) => void;
}) {
  return (
    <CommandGroup
      heading={heading}
      className="[[cmdk-group]+&]:mt-1.5 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-[13px] [&_[cmdk-group-heading]]:leading-5"
    >
      {views.map((destination) => {
        const { label, icon: Icon, tone, fill } = taskLists[destination];
        return (
          <CommandItem
            key={destination}
            value={label}
            aria-current={current === destination ? 'page' : undefined}
            onSelect={() => onSelect(destination)}
            className="min-h-9 gap-3 px-2 py-1 text-base leading-5 select-none [--task-list-icon-cutout:var(--ui-dialog)] data-[selected=true]:[--task-list-icon-cutout:var(--ui-menu-hover)] data-[selected=true]:active:bg-(--ui-pressed) forced-colors:data-[selected=true]:outline forced-colors:data-[selected=true]:-outline-offset-1"
          >
            <Icon className={`${tone} ${fill}`} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{label}</span>
          </CommandItem>
        );
      })}
    </CommandGroup>
  );
}
