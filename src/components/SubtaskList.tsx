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
import { DotsSixVertical, Trash2 } from '@/src/components/ui/icons';
import { DropIndicator } from './DropIndicator';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Input } from './ui/input';
type Sub = Task['subtasks'][number];
function Row({
  item,
  onToggle,
  onDelete,
  onTitleChange,
  disabled,
  editable,
  parentId,
  dropHint,
}: {
  item: Sub;
  onToggle: () => void;
  onDelete?: () => void;
  onTitleChange?: (title: string) => void;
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
      className={`inline-subtask group/subtask relative flex items-center [&_.task-check]:mt-0 ${editable ? 'min-h-11 gap-2 rounded-md' : 'min-h-7 gap-1.5 pr-1 max-[760px]:min-h-8'} ${isDragging ? 'cursor-grabbing' : ''}`}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
    >
      {placement && (
        <DropIndicator
          edge={placement.startsWith('before') ? 'before' : 'after'}
          indent={placement.includes('parent') ? 'parent' : 'subtask'}
        />
      )}
      {editable && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 cursor-grab text-muted-foreground/55 opacity-60 hover:text-muted-foreground group-hover/subtask:opacity-100 active:cursor-grabbing max-[760px]:size-9 max-[760px]:opacity-80"
          {...attributes}
          {...listeners}
          aria-label={`Reorder subtask: ${item.title}`}
        >
          <DotsSixVertical className="size-4" />
        </Button>
      )}
      <Checkbox
        className="task-check relative mt-[2px] h-[18px] w-[18px] min-w-[18px] shrink-[0] rounded-[4px] shadow-[none] [&::before]:[content:''] [&::before]:absolute [&::before]:inset-[-5px] [&.is-completing]:opacity-[1] [&.is-completing_svg]:[stroke-dasharray:30] [&.is-completing_svg]:[animation:check-draw_0.16s_ease-out_both] [&_svg]:h-[12px] [&_svg]:w-[12px] [&_svg]:stroke-[2.4]"
        checked={item.done}
        disabled={disabled}
        aria-label={`${item.done ? 'Reopen' : 'Complete'} subtask: ${item.title}`}
        onCheckedChange={onToggle}
      />
      {editable ? (
        <Input
          name={`subtask-${item.id}`}
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="sentences"
          spellCheck
          data-1p-ignore
          data-lpignore="true"
          value={item.title}
          maxLength={300}
          aria-label="Subtask name"
          className={`h-10 min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 text-[14px]! font-[450] shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[760px]:text-[16px]! ${item.done ? 'text-muted-foreground [text-decoration:line-through]' : ''}`}
          onChange={(event) => onTitleChange?.(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
      ) : (
        <Button
          type="button"
          variant="ghost"
          className={`subtask-drag-title h-7 min-w-0 flex-1 justify-start overflow-hidden text-ellipsis whitespace-nowrap rounded-md bg-transparent px-0 text-[14px] leading-[22px] tracking-normal max-[760px]:h-8 hover:bg-transparent dark:hover:bg-transparent font-[450] [touch-action:pan-y] ${item.done ? 'struck text-muted-foreground [text-decoration:line-through]' : ''} ${isDragging ? 'cursor-grabbing' : ''}`}
          {...attributes}
          {...listeners}
          aria-label={`Reorder subtask: ${item.title}`}
        >
          {item.title}
        </Button>
      )}
      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0 text-muted-foreground/60 opacity-0 hover:text-destructive-foreground group-hover/subtask:opacity-100 focus-visible:opacity-100 max-[760px]:size-8 max-[760px]:opacity-100"
          aria-label={`Delete subtask: ${item.title}`}
          disabled={disabled}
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
  hideCompleted = false,
}: {
  items: Sub[];
  onChange: (items: Sub[]) => void;
  editable?: boolean;
  disabled?: boolean;
  parentId?: string;
  hideCompleted?: boolean;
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
  const visibleItems = hideCompleted
    ? items.filter((item) => !item.done)
    : items;
  const rows = (
    <SortableContext
      items={visibleItems.map((item) =>
        parentId ? subtaskDragId(parentId, item.id) : item.id,
      )}
      strategy={verticalListSortingStrategy}
    >
      {visibleItems.map((item) => (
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
          onTitleChange={
            editable
              ? (title) =>
                  onChange(
                    items.map((entry) =>
                      entry.id === item.id ? { ...entry, title } : entry,
                    ),
                  )
              : undefined
          }
          onDelete={
            editable || parentId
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
