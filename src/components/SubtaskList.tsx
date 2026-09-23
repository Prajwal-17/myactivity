import type { Task } from "@/src/types";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Trash2 } from "lucide-react";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
type Sub = Task["subtasks"][number];
function Row({
  item,
  onToggle,
  onDelete,
  disabled,
}: {
  item: Sub;
  onToggle: () => void;
  onDelete?: () => void;
  disabled: boolean;
}) {
  const {
    setNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, disabled });
  return (
    <div
      ref={setNodeRef}
      className="inline-subtask flex h-7 items-center gap-2.5 pr-1 [&_.task-check]:mt-0"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
    >
      <Checkbox
        className="task-check w-[18px] h-[18px] rounded-[50%] mt-[4px] relative border-[color:var(--control-border)] shadow-[none] [&::before]:[content:''] [&::before]:absolute [&::before]:inset-[-5px] [&:hover]:border-[color:var(--primary-text)] [&[data-state=checked]]:bg-primary [&[data-state=checked]]:border-[color:var(--primary)] [&.is-completing]:opacity-[1] [&.is-completing_svg]:[stroke-dasharray:30] [&.is-completing_svg]:[animation:check-draw_0.16s_ease-out_both] min-w-[18px] shrink-[0] [&_svg]:w-[12px] [&_svg]:h-[12px] [&_svg]:stroke-[2.2] [&[data-state=checked]]:text-primary-foreground"
        checked={item.done}
        disabled={disabled}
        aria-label={`${item.done ? "Reopen" : "Complete"} subtask: ${item.title}`}
        onCheckedChange={onToggle}
      />
      <Button
        type="button"
        variant="ghost"
        className={`subtask-drag-title p-[0_4px] h-[28px] min-w-0 flex-1 justify-start overflow-hidden text-ellipsis whitespace-nowrap text-[12px] font-[400] cursor-grab [touch-action:pan-y] [&:active]:[cursor:grabbing] ${item.done ? "struck [text-decoration:line-through] text-muted-foreground" : ""}`}
        {...attributes}
        {...listeners}
        aria-label={`Reorder subtask: ${item.title}`}
      >
        {item.title}
      </Button>
      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Delete subtask: ${item.title}`}
          onClick={onDelete}
        >
          <Trash2 size={14} />
        </Button>
      )}
    </div>
  );
}
export function SubtaskList({
  items,
  onChange,
  editable = false,
  disabled = false,
}: {
  items: Sub[];
  onChange: (items: Sub[]) => void;
  editable?: boolean;
  disabled?: boolean;
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id)
          onChange(
            arrayMove(
              items,
              items.findIndex((s) => s.id === active.id),
              items.findIndex((s) => s.id === over.id),
            ),
          );
      }}
    >
      <SortableContext
        items={items.map((s) => s.id)}
        strategy={verticalListSortingStrategy}
      >
        {items.map((item) => (
          <Row
            key={item.id}
            item={item}
            disabled={disabled}
            onToggle={() =>
              onChange(
                items.map((s) =>
                  s.id === item.id ? { ...s, done: !s.done } : s,
                ),
              )
            }
            onDelete={
              editable
                ? () => onChange(items.filter((s) => s.id !== item.id))
                : undefined
            }
          />
        ))}
      </SortableContext>
    </DndContext>
  );
}
