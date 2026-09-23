import { projectText } from "@/src/lib/project-colors";
import { useStore } from "@/src/store";
import {
  CalendarCheck,
  CalendarDays,
  Folder,
  Hash,
  Inbox,
  LogOut,
  Plus,
  Search,
} from "lucide-react";
import { useState } from "react";
import { AppDialog } from "./AppDialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { ScrollArea } from "./ui/scroll-area";
export function MobileNavigation({
  onAdd,
  onSearch,
  onProject,
}: {
  onAdd: () => void;
  onSearch: () => void;
  onProject: () => void;
}) {
  const store = useStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  return (
    <>
      <Button
        className="mobile-fab hidden max-[760px]:flex max-[760px]:fixed max-[760px]:bottom-[calc(88px_+_env(safe-area-inset-bottom))] max-[760px]:right-[20px] max-[760px]:w-[52px] max-[760px]:h-[52px] max-[760px]:rounded-[50%] max-[760px]:z-[34] max-[760px]:shadow-[0_6px_20px_oklch(0.05_0_0_/_0.4)]"
        size="icon"
        aria-label="Add task"
        onClick={onAdd}
      >
        <Plus size={26} />
      </Button>
      <nav
        className="mobile-bottom-nav hidden max-[760px]:grid max-[760px]:grid-cols-[repeat(5,_1fr)] max-[760px]:fixed max-[760px]:bottom-[0] max-[760px]:left-[0] max-[760px]:right-[0] max-[760px]:z-[35] max-[760px]:bg-background max-[760px]:[border-top:1px_solid_var(--border)] max-[760px]:p-[8px_5px_max(9px,_env(safe-area-inset-bottom))] max-[760px]:h-[auto] max-[760px]:[&_button]:flex max-[760px]:[&_button]:flex-col max-[760px]:[&_button]:gap-[5px] max-[760px]:[&_button]:h-[50px] max-[760px]:[&_button]:rounded-[9px] max-[760px]:[&_button]:text-[10px] max-[760px]:[&_button]:text-muted-foreground max-[760px]:[&_button.active]:text-[color:var(--primary-text)] max-[760px]:[&_button.active]:bg-[var(--accent)]"
        aria-label="Mobile navigation"
      >
        {[
          { id: "inbox", label: "Inbox", icon: Inbox },
          { id: "today", label: "Today", icon: CalendarCheck },
          { id: "upcoming", label: "Upcoming", icon: CalendarDays },
        ].map((item) => (
          <Button
            key={item.id}
            variant="ghost"
            className={
              store.view === item.id
                ? "active [&_.nav-count]:text-[color:var(--primary-text)]"
                : ""
            }
            onClick={() =>
              store.setView(item.id as "inbox" | "today" | "upcoming")
            }
          >
            <item.icon size={21} />
            <span>{item.label}</span>
          </Button>
        ))}
        <Button variant="ghost" aria-label="Search tasks" onClick={onSearch}>
          <Search size={21} />
          <span>Search</span>
        </Button>
        <Button
          variant="ghost"
          className={
            store.view.startsWith("project:")
              ? "active [&_.nav-count]:text-[color:var(--primary-text)]"
              : ""
          }
          onClick={() => setOpen(true)}
        >
          <Folder size={21} />
          <span>Projects</span>
        </Button>
      </nav>
      <AppDialog open={open} onOpenChange={setOpen} title="Projects">
        <Input
          aria-label="Search projects"
          placeholder="Search projects…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="mobile-project-actions flex items-center justify-between gap-[8px] m-[10px_0]">
          <Button variant="ghost" onClick={() => setArchived(!archived)}>
            {archived ? "Show active" : "Show archived"}
          </Button>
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
                !!p.archived === archived &&
                p.name.toLowerCase().includes(query.toLowerCase()),
            )
            .map((p) => (
              <Button
                key={p.id}
                variant="ghost"
                className="mobile-project-item flex w-full [justify-content:flex-start] [&_span]:ml-auto"
                onClick={() => {
                  store.setView(`project:${p.id}`);
                  setOpen(false);
                }}
              >
                <Hash
                  size={16}
                  className={`${projectText[p.color as keyof typeof projectText] || ""}`}
                />
                {p.name}
                <span>
                  {
                    store.tasks.filter((t) => !t.done && t.projectId === p.id)
                      .length
                  }
                </span>
              </Button>
            ))}
        </ScrollArea>
        <div className="mobile-account flex items-center justify-between gap-[8px] m-[10px_0] [border-top:1px_solid_var(--border)] pt-[10px] text-[12px] [&_>_span]:min-w-0 [&_>_span]:overflow-hidden [&_>_span]:text-ellipsis">
          <span>{store.user?.email || "Demo"}</span>
          <Button
            variant="ghost"
            disabled={store.busy}
            onClick={() => void store.logout()}
          >
            <LogOut size={15} />
            Sign out
          </Button>
        </div>
      </AppDialog>
    </>
  );
}
