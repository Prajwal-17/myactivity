import type { Task } from "@/src/types";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useState } from "react";
import { TaskRow } from "./TaskRow";
import { Button } from "./ui/button";
function Column({
  id,
  title,
  tasks,
  onEdit,
  onComplete,
}: {
  id: string;
  title: string;
  tasks: Task[];
  onEdit: (t: Task) => void;
  onComplete: (t: Task) => Promise<void>;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `board:${id}`,
    data: { kind: "board", status: id },
  });
  const [limit, setLimit] = useState(20);
  return (
    <section
      ref={setNodeRef}
      className={`board-column bg-[var(--sidebar)] rounded-[12px] p-[12px] min-h-[280px] [transition:background-color_160ms_ease] [&.drag-over]:bg-[var(--accent)] [&_>_h2]:flex [&_>_h2]:gap-[10px] [&_>_h2]:text-[13px] [&_>_h2]:font-[550] [&_>_h2]:m-[4px_2px_14px] [&_>_h2_span]:text-muted-foreground [&_>_h2_span]:[font-variant-numeric:tabular-nums] [&_.sortable-task]:bg-background [&_.sortable-task]:mb-[8px] [&_.sortable-task]:rounded-[8px] [&_.sortable-task]:p-[2px_8px] [&_.task-row]:grid-cols-[14px_18px_minmax(0,_1fr)_24px] [&_.task-row]:gap-[5px] [&_.task-row]:border-0 [&_.task-heading]:[flex-wrap:wrap] [&_.task-heading]:gap-[4px] [&_.task-main]:basis-[80%] [&_.task-name]:[white-space:normal] [&_.task-meta]:ml-[0] [&_.task-meta]:[flex-direction:row] [&_.task-meta]:gap-[8px] [&_.inline-subtasks]:ml-[-20px] max-[760px]:[flex:0_0_88%] max-[760px]:[scroll-snap-align:center] max-[760px]:min-w-0 max-[760px]:min-h-[360px] motion-reduce:[transition:none] ${isOver ? "drag-over" : ""}`}
    >
      <h2>
        {title}
        <span>{tasks.length}</span>
      </h2>
      <SortableContext
        items={tasks.slice(0, limit).map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        {tasks.slice(0, limit).map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            onEdit={() => onEdit(t)}
            onComplete={() => onComplete(t)}
            draggable
          />
        ))}
      </SortableContext>
      {!tasks.length && (
        <p className="board-empty text-[12px] text-muted-foreground [text-align:center] p-[26px_0]">
          Drop a task here
        </p>
      )}
      {tasks.length > limit && (
        <Button variant="ghost" onClick={() => setLimit(limit + 20)}>
          Show more
        </Button>
      )}
    </section>
  );
}
export function KanbanBoard({
  tasks,
  onEdit,
  onComplete,
}: {
  tasks: Task[];
  onEdit: (t: Task) => void;
  onComplete: (t: Task) => Promise<void>;
}) {
  return (
    <div className="kanban-board grid grid-cols-[repeat(3,_minmax(0,_1fr))] gap-[14px] mt-[26px] max-[760px]:flex max-[760px]:[overflow-x:auto] max-[760px]:[scroll-snap-type:x_mandatory] max-[760px]:m-[0_-16px] max-[760px]:p-[4px_16px_18px] max-[760px]:gap-[12px]">
      {[
        { id: "todo", title: "To do" },
        { id: "doing", title: "In progress" },
        { id: "done", title: "Done" },
      ].map((c) => (
        <Column
          key={c.id}
          {...c}
          tasks={tasks.filter((t) =>
            c.id === "done" ? t.done : !t.done && (t.status || "todo") === c.id,
          )}
          onEdit={onEdit}
          onComplete={onComplete}
        />
      ))}
    </div>
  );
}
