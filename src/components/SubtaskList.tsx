import type { Task } from '@/src/types';
import { subtaskDragId } from '@/src/lib/task-hierarchy';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
type Sub = Task['subtasks'][number];
function Row({
  item,
  onToggle,
  onDelete,
  disabled,
  editable,
  parentId,
  dropHint,
}: {
  item: Sub;
  onToggle: () => void;
  onDelete?: () => void;
  disabled: boolean;
  editable: boolean;
  parentId?: string;
  dropHint?: {
    subtaskId: string;
    placement: 'before' | 'after' | 'before-parent' | 'after-parent';
  } | null;
}) {
  const {
    setNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: parentId ? subtaskDragId(parentId, item.id) : item.id,
    disabled,
    data: parentId
      ? {
          kind: 'subtask',
          taskId: parentId,
          subtaskId: item.id,
          title: item.title,
        }
      : undefined,
  });
  const placement = dropHint?.subtaskId === item.id ? dropHint.placement : null;
  return (
    <div
      ref={setNodeRef}
      className={`inline-subtask relative flex items-center gap-2 pr-1 [&_.task-check]:mt-0 ${editable ? 'h-9' : 'h-7'}`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
    >
      {placement && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute z-10 h-0.5 rounded-full bg-[var(--primary-text)] ${placement.includes('parent') ? '-left-8 right-0' : 'left-1 right-0'} ${placement.startsWith('before') ? 'top-0' : 'bottom-0'}`}
        />
      )}
      <Checkbox
        className="task-check w-[18px] h-[18px] rounded-[50%] mt-[4px] relative border-[color:var(--control-border)] shadow-[none] [&::before]:[content:''] [&::before]:absolute [&::before]:inset-[-5px] [&:hover]:border-[color:var(--primary-text)] [&[data-state=checked]]:bg-primary [&[data-state=checked]]:border-[color:var(--primary)] [&.is-completing]:opacity-[1] [&.is-completing_svg]:[stroke-dasharray:30] [&.is-completing_svg]:[animation:check-draw_0.16s_ease-out_both] min-w-[18px] shrink-[0] [&_svg]:w-[12px] [&_svg]:h-[12px] [&_svg]:stroke-[2.2] [&[data-state=checked]]:text-primary-foreground"
        checked={item.done}
        disabled={disabled}
        aria-label={`${item.done ? 'Reopen' : 'Complete'} subtask: ${item.title}`}
        onCheckedChange={onToggle}
      />
      <Button
        type="button"
        variant="ghost"
        className={`subtask-drag-title min-w-0 flex-1 justify-start overflow-hidden text-ellipsis whitespace-nowrap rounded-md px-3 font-[450] cursor-grab [touch-action:pan-y] [&:active]:[cursor:grabbing] ${editable ? 'h-8 text-[14px]' : 'h-7 text-[12px]'} ${item.done ? 'struck [text-decoration:line-through] text-muted-foreground' : ''}`}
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
  parentId,
  dropHint,
}: {
  items: Sub[];
  onChange: (items: Sub[]) => void;
  editable?: boolean;
  disabled?: boolean;
  parentId?: string;
  dropHint?: {
    subtaskId: string;
    placement: 'before' | 'after' | 'before-parent' | 'after-parent';
  } | null;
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
  const rows = (
    <SortableContext
      items={items.map((item) =>
        parentId ? subtaskDragId(parentId, item.id) : item.id,
      )}
      strategy={verticalListSortingStrategy}
    >
      {items.map((item) => (
        <Row
          key={item.id}
          item={item}
          disabled={disabled}
          editable={editable}
          parentId={parentId}
          dropHint={dropHint}
          onToggle={() =>
            onChange(
              items.map((entry) =>
                entry.id === item.id ? { ...entry, done: !entry.done } : entry,
              ),
            )
          }
          onDelete={
            editable
              ? () => onChange(items.filter((entry) => entry.id !== item.id))
              : undefined
          }
        />
      ))}
    </SortableContext>
  );
  if (parentId) return rows;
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
      {rows}
    </DndContext>
  );
}
