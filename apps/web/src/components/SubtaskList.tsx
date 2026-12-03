import { useLayoutEffect, useRef, useState } from 'react';
import type { Task } from '@myactivity/shared/domain';
import { subtaskDragId } from '@myactivity/shared/domain/task-hierarchy';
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
  ArrowCounterClockwise,
  Check,
  Menu,
  Trash2,
  X,
} from '@/src/components/ui/icons';
import { DropIndicator } from './DropIndicator';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Input } from './ui/input';
import { RowContextMenu } from './ui/row-context-menu';
import { TaskTitle } from '@/src/features/tasks/TaskTitle';
import { TaskLinkFields } from '@/src/features/tasks/TaskLinkFields';
import { taskTitleParts } from '@myactivity/shared/domain/task-links';
type Sub = Task['subtasks'][number];
function Row({
  item,
  onToggle,
  onRemove,
  selected,
  onTitleChange,
  disabled,
  editable,
  parentId,
  dropHint,
}: {
  item: Sub;
  onToggle: () => void;
  onRemove?: () => boolean | Promise<boolean>;
  selected: boolean;
  onTitleChange?: (title: string) => void;
  disabled: boolean;
  editable: boolean;
  parentId?: string;
  dropHint?: {
    subtaskId: string;
    placement: 'before' | 'after' | 'before-parent' | 'after-parent';
  } | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const clickedTitle = useRef(false);
  const returnTitleFocus = useRef(false);
  const titleButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (editingTitle || !returnTitleFocus.current) return;
    returnTitleFocus.current = false;
    titleButton.current?.focus({ preventScroll: true });
  }, [editingTitle]);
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
  const titleParts = taskTitleParts(item.title);
  const hasLinks = titleParts.some((part) => part.url);
  const title =
    titleParts
      .filter((part) => !part.url)
      .map((part) => part.text)
      .join('')
      .trim() || (hasLinks ? 'Linked subtask' : 'Untitled subtask');
  const completedClass = item.done ? 'text-muted-foreground' : '';
  const row = (
    <div
      ref={setNodeRef}
      data-subtask-id={item.id}
      data-selected={selected || undefined}
      data-dragging={isDragging || undefined}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          clickedTitle.current = false;
      }}
      className={`inline-subtask group/subtask relative ${editable ? 'composer-subtask-row' : 'flex min-h-7 items-start gap-1.5 max-[760px]:min-h-8 [&_.task-check]:mt-1.5 max-[760px]:[&_.task-check]:mt-2 data-[selected]:bg-task-hover rounded-md data-[state=open]:bg-(--ui-selected)'} ${isDragging ? 'z-10 cursor-grabbing' : ''}`}
      style={{
        transition,
        transform:
          transform && (editable || !parentId)
            ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
            : undefined,
        opacity: isDragging ? 0.4 : 1,
      }}
    >
      {placement && (
        <DropIndicator
          edge={placement.startsWith('before') ? 'before' : 'after'}
          indent={placement.includes('parent') ? 'parent' : 'subtask'}
        />
      )}
      <Checkbox
        className="task-check relative size-4 rounded-full shadow-none before:absolute before:-inset-1.5 before:content-[''] data-[state=unchecked]:border-project-blue [&_svg]:size-2.5"
        checked={item.done}
        disabled={disabled}
        aria-label={`${item.done ? 'Reopen' : 'Complete'} subtask: ${item.title}`}
        onCheckedChange={onToggle}
      />
      <div className="min-w-0 flex-1">
        {editable ? (
          <>
            {editingTitle ? (
              <Input
                ref={(node) => {
                  if (node && document.activeElement !== node) node.focus();
                }}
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
                className={`composer-subtask-input ${completedClass}`}
                onChange={(event) => onTitleChange?.(event.target.value)}
                onBlur={() => setEditingTitle(false)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (
                    event.key === 'Escape' ||
                    (event.key === 'Enter' && !event.metaKey && !event.ctrlKey)
                  ) {
                    event.preventDefault();
                    clickedTitle.current = false;
                    returnTitleFocus.current = true;
                    setEditingTitle(false);
                  }
                }}
              />
            ) : (
              <Button
                ref={titleButton}
                type="button"
                variant="plain"
                data-subtask-main
                aria-label={`Subtask: ${item.title}`}
                aria-pressed={selected}
                aria-description="Select this subtask. Press Enter to edit its name."
                className={`composer-subtask-title ${completedClass}`}
                onClick={() => {
                  if (clickedTitle.current && selected) setEditingTitle(true);
                  clickedTitle.current = true;
                }}
                onKeyDown={(event) => {
                  if (
                    event.key === 'Enter' &&
                    !event.metaKey &&
                    !event.ctrlKey
                  ) {
                    event.preventDefault();
                    setEditingTitle(true);
                  }
                }}
              >
                <span className="truncate">{title}</span>
              </Button>
            )}
          </>
        ) : (
          <div className="min-w-0 py-0.5 max-[760px]:py-1">
            <Button
              type="button"
              variant="plain"
              data-subtask-main
              className={`subtask-drag-title h-auto min-h-6 w-full min-w-0 max-w-full justify-start rounded-md border-0 p-0 text-left text-[14px] leading-6 tracking-normal font-[450] [touch-action:pan-y] ${expanded ? 'whitespace-normal [overflow-wrap:anywhere]' : 'gap-0 whitespace-nowrap'} ${completedClass} ${isDragging ? 'cursor-grabbing' : ''}`}
              {...attributes}
              {...listeners}
              aria-label={`Subtask: ${item.title}`}
              aria-expanded={expanded}
              aria-keyshortcuts="Shift+F10"
              aria-description="Click or press Enter to expand or collapse this subtask. Press Space to reorder."
              onClick={(event) => {
                event.stopPropagation();
                if (!isDragging) setExpanded((value) => !value);
              }}
            >
              <span className={expanded ? 'min-w-0' : 'truncate'}>
                {title}
                {!expanded && hasLinks && <span aria-hidden="true">…</span>}
              </span>
            </Button>
            {hasLinks && (
              <div hidden={!expanded} className="pt-1">
                <TaskTitle title={item.title} />
              </div>
            )}
          </div>
        )}
      </div>
      {onRemove && (
        <Button
          type="button"
          variant="plain"
          size="icon-sm"
          className={`subtask-row-action size-7 shrink-0 text-muted-foreground hover:text-destructive-foreground ${editable ? 'col-start-3 max-[760px]:size-9' : 'max-[760px]:h-8 max-[760px]:w-9'}`}
          aria-label={`Delete subtask: ${item.title}`}
          disabled={disabled}
          onClick={async (event) => {
            const trigger = event.currentTarget;
            const row = trigger.closest('[data-subtask-id]');
            const sibling =
              row?.nextElementSibling ?? row?.previousElementSibling;
            const next = sibling?.querySelector<HTMLElement>(
              '[data-subtask-main]',
            );
            const parent = row?.closest('[data-task-editor], [data-task-id]');
            const fallback = parent?.querySelector<HTMLElement>(
              editable ? '[name=myactivity-task-title]' : '[data-task-main]',
            );
            if (await onRemove()) {
              requestAnimationFrame(() => {
                if (
                  document.activeElement === trigger ||
                  document.activeElement === document.body
                )
                  (next?.isConnected ? next : fallback)?.focus({
                    preventScroll: true,
                  });
              });
            }
          }}
        >
          <X className="size-3" />
        </Button>
      )}
      {(editable || parentId) && (
        <Button
          type="button"
          variant="plain"
          size="icon"
          className={`subtask-row-action -ms-1 size-8 touch-none shrink-0 cursor-grab p-0 text-muted-foreground/70 hover:text-foreground active:cursor-grabbing ${editable ? 'col-start-4 max-[760px]:size-11' : 'h-7 w-(--task-row-action-width) max-[760px]:h-8'}`}
          {...attributes}
          {...listeners}
          aria-label={`Reorder subtask: ${item.title}`}
          disabled={disabled}
        >
          <Menu aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        </Button>
      )}
      {editable && hasLinks && (
        <div className="col-start-2 col-span-3 min-w-0 pb-2">
          <TaskTitle title={item.title} />
          <TaskLinkFields
            title={item.title}
            onChange={(title) => onTitleChange?.(title)}
            ariaLabel={`Links for subtask: ${item.title}`}
            labelPrefix="Subtask link"
          />
        </div>
      )}
    </div>
  );
  if (editable) return row;
  return (
    <RowContextMenu
      nested
      label={`Actions for subtask ${item.title}`}
      disabled={disabled || isDragging}
      actions={[
        [
          {
            label: item.done ? 'Mark as open' : 'Mark as complete',
            icon: item.done ? ArrowCounterClockwise : Check,
            run: onToggle,
          },
        ],
        ...(onRemove
          ? [
              [
                {
                  label: 'Move to Trash',
                  icon: Trash2,
                  destructive: true,
                  shortcut: 'Delete' as const,
                  run: () => void onRemove(),
                },
              ],
            ]
          : []),
      ]}
    >
      {row}
    </RowContextMenu>
  );
}
export function SubtaskList({
  items,
  onChange,
  onRemove,
  editable = false,
  disabled = false,
  parentId,
  dropHint,
  hideCompleted = false,
  selectedId,
}: {
  items: Sub[];
  onChange: (items: Sub[]) => void;
  onRemove?: (id: string) => boolean | Promise<boolean>;
  editable?: boolean;
  disabled?: boolean;
  parentId?: string;
  hideCompleted?: boolean;
  selectedId?: string;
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
          onRemove={onRemove && (() => onRemove(item.id))}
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
          selected={selectedId === item.id}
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
