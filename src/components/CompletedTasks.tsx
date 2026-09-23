import type { Task } from "@/src/types";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { TaskRow } from "./TaskRow";
import { Button } from "./ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./ui/collapsible";
import { Input } from "./ui/input";
export function CompletedTasks({
  tasks,
  onEdit,
  onComplete,
}: {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onComplete: (task: Task) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  if (!tasks.length) return null;
  const matches = tasks.filter((t) =>
    t.title.toLowerCase().includes(query.toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(matches.length / 20));
  const current = Math.min(page, pages - 1);
  return (
    <Collapsible className="completed-in-list mt-[20px]">
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          className="completed-toggle h-[34px] p-[0] gap-[8px] text-muted-foreground text-[12px] font-[400] [&_svg]:[transition:transform_150ms_ease] [&[data-state=closed]_svg]:[transform:rotate(-90deg)]"
        >
          <ChevronDown size={15} />
          Completed <span>{tasks.length}</span>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="history-controls flex items-center gap-[15px] m-[10px_0] [&_input]:max-w-[280px] [&_span]:text-muted-foreground [&_span]:text-[12px]">
          <Input
            aria-label="Search completed tasks"
            placeholder="Search completed…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
          <span>{matches.length} tasks</span>
        </div>
        {matches.slice(current * 20, current * 20 + 20).map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            onEdit={() => onEdit(t)}
            onComplete={() => onComplete(t)}
            draggable={false}
          />
        ))}
        {pages > 1 && (
          <div className="history-pages text-muted-foreground text-[12px] flex items-center [justify-content:flex-end] gap-[12px] m-[12px_0]">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Newer completed tasks"
              disabled={!current}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft size={16} />
            </Button>
            <span>
              {current + 1} / {pages}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Older completed tasks"
              disabled={current === pages - 1}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
