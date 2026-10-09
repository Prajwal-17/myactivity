import { useEffect, useRef, useState } from 'react';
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
import {
  DotsSixVertical,
  MoreHorizontal,
  Trash2,
} from '@/src/components/ui/icons';
import { DropIndicator } from './DropIndicator';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Textarea } from './ui/textarea';
import { TaskTitle } from '@/src/features/tasks/TaskTitle';
import { TaskLinkFields } from '@/src/features/tasks/TaskLinkFields';
import { taskTitleParts } from '@/src/lib/task-links';
type Sub = Task['subtasks'][number];
function Row({
  item,
  onToggle,
  onDelete,
  onTitleChange,
  onOpenTask,
  disabled,
  editable,
  parentId,
  dropHint,
}: {
  item: Sub;
  onToggle: () => void;
  onDelete?: () => void;
  onTitleChange?: (title: string) => void;
  onOpenTask?: (subtaskId: string) => void;
  disabled: boolean;
  editable: boolean;
  parentId?: string;
  dropHint?: {
    subtaskId: string;
    placement: 'before' | 'after' | 'before-parent' | 'after-parent';
  } | null;
}) {
  const { setNodeRef, attributes, listeners, transition, isDragging } =
    useSortable({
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
  const titleRef = useRef<HTMLButtonElement>(null);
  const [titleOverflow, setTitleOverflow] = useState(false);
  const mobileCompact = !editable && Boolean(onOpenTask);
  useEffect(() => {
    const title = titleRef.current;
    if (!mobileCompact || !title) return;
    let active = true;
    const measure = () => {
      if (active) setTitleOverflow(title.scrollWidth > title.clientWidth);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(title);
    measure();
    void document.fonts.ready.then(measure);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [item.title, mobileCompact]);
  const placement = dropHint?.subtaskId === item.id ? dropHint.placement : null;
  const titleParts = taskTitleParts(item.title);
  const hasLinks = titleParts.some((part) => part.url);
  return (
    <div
      ref={setNodeRef}
      data-subtask-id={item.id}
      tabIndex={editable ? -1 : undefined}
      className={`inline-subtask group/subtask relative flex items-start ${editable ? 'min-h-11 gap-2 rounded-md [&_.task-check]:mt-3' : 'min-h-7 gap-1.5 pr-1 max-[761px]:min-h-8 [&_.task-check]:mt-1.5'} ${isDragging ? 'cursor-grabbing' : ''}`}
      style={{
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
          className="mt-1 size-8 shrink-0 cursor-grab text-muted-foreground/55 opacity-60 hover:text-muted-foreground group-hover/subtask:opacity-100 active:cursor-grabbing max-[761px]:size-9 max-[761px]:opacity-80"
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
      <div className="min-w-0 flex-1">
        {editable ? (
          <>
            <Textarea
              name={`subtask-${item.id}`}
              rows={1}
              inputMode="text"
              autoComplete="off"
              autoCapitalize="sentences"
              spellCheck
              data-1p-ignore
              data-lpignore="true"
              value={item.title}
              maxLength={300}
              aria-label="Subtask name"
              className={`h-10 min-h-10 min-w-0 flex-1 resize-none overflow-hidden whitespace-pre rounded-none border-0 bg-transparent px-0 py-2 text-[14px]! font-[450] shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent max-[761px]:h-auto max-[761px]:whitespace-pre-wrap max-[761px]:[field-sizing:content] max-[761px]:text-[16px]! ${item.done ? 'text-muted-foreground [text-decoration:line-through]' : ''}`}
              onChange={(event) => onTitleChange?.(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  event.currentTarget.blur();
                }
              }}
            />
            {hasLinks && (
              <div className="pb-2">
                <TaskTitle title={item.title} />
                <TaskLinkFields
                  title={item.title}
                  onChange={(title) => onTitleChange?.(title)}
                  ariaLabel={`Links for subtask: ${item.title}`}
                  labelPrefix="Subtask link"
                />
              </div>
            )}
          </>
        ) : (
          <div
            className={`flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 py-0.5 ${mobileCompact ? 'max-[761px]:flex-nowrap' : ''}`}
          >
            <Button
              ref={titleRef}
              type="button"
              variant="ghost"
              className={`subtask-drag-title h-auto min-h-6 min-w-0 max-w-full justify-start whitespace-normal rounded-md bg-transparent p-0 text-left text-[14px] leading-[22px] tracking-normal [overflow-wrap:anywhere] hover:bg-transparent dark:hover:bg-transparent font-[450] [touch-action:pan-y] ${mobileCompact ? 'max-[761px]:block max-[761px]:flex-1 max-[761px]:overflow-hidden max-[761px]:text-ellipsis max-[761px]:whitespace-nowrap max-[761px]:[overflow-wrap:normal]' : ''} ${item.done ? 'struck text-muted-foreground [text-decoration:line-through]' : ''} ${isDragging ? 'cursor-grabbing' : ''}`}
              {...attributes}
              {...listeners}
              aria-label={`Reorder subtask: ${item.title}`}
            >
              {titleParts
                .filter((part) => !part.url)
                .map((part) => part.text)
                .join('')
                .trim() || 'Linked subtask'}
            </Button>
            <span
              className={
                mobileCompact ? 'contents max-[761px]:hidden' : 'contents'
              }
            >
              <TaskTitle title={item.title} />
            </span>
            {mobileCompact && (titleOverflow || hasLinks) && (
              <Button
                type="button"
                data-no-drag
                variant="ghost"
                size="icon-sm"
                className="subtask-overflow -my-0.5 shrink-0 text-muted-foreground min-[761px]:hidden"
                aria-label={`Open full task for subtask: ${item.title}`}
                disabled={disabled}
                onPointerDown={(event) => event.stopPropagation()}
                onMouseDown={(event) => event.stopPropagation()}
                onTouchStart={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  onOpenTask?.(item.id);
                }}
              >
                <MoreHorizontal className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        )}
      </div>
      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0 text-muted-foreground/60 opacity-0 hover:text-destructive-foreground group-hover/subtask:opacity-100 focus-visible:opacity-100 max-[761px]:size-8 max-[761px]:opacity-100"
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
  onOpenTask,
}: {
  items: Sub[];
  onChange: (items: Sub[]) => void;
  editable?: boolean;
  disabled?: boolean;
  parentId?: string;
  hideCompleted?: boolean;
  onOpenTask?: (subtaskId: string) => void;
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
          onOpenTask={onOpenTask}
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
