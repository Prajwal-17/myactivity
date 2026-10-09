import {
  APP_TIME_ZONE,
  dateObject,
  dayKey,
  shiftDay,
  weekNumber,
  weekStart,
} from '@/src/lib/dates';
import type { HierarchyTarget } from '@/src/lib/task-hierarchy';
import type { Project, Task } from '@/src/types';
import { motion, useReducedMotion, type PanInfo } from 'motion/react';
import type { RefObject } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from './ui/button';

export function Upcoming({
  selected,
  onSelect,
  layout,
  tasks,
  onEdit,
  onComplete,
  draggable,
  dropHint,
  subtasksExpanded,
  projects,
  hideCompleted,
  mobile,
  scrollPositions,
}: {
  selected: string;
  onSelect: (date: string) => void;
  layout: 'list' | 'board';
  tasks: Task[];
  onEdit: (task: Task, subtaskId?: string) => void;
  onComplete: (task: Task) => Promise<void>;
  draggable: boolean;
  dropHint?: HierarchyTarget | null;
  subtasksExpanded?: boolean;
  projects: Project[];
  hideCompleted: boolean;
  mobile: boolean;
  scrollPositions: RefObject<
    Partial<Record<'list' | 'board', { top: number; left: number }>>
  >;
}) {
  const boardRef = useRef<HTMLDivElement>(null);
  const dayButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const reduceMotion = useReducedMotion();
  const [weekDirection, setWeekDirection] = useState<-1 | 0 | 1>(0);
  const firstDay = weekStart(selected);
  const dates = Array.from({ length: 7 }, (_, index) =>
    shiftDay(firstDay, index),
  );
  const lastDay = dates[6];
  const weekTasks = tasks.filter(
    (task) => task.date && task.date >= firstDay && task.date <= lastDay,
  );
  const today = dayKey();
  const weekLabel = `Week ${weekNumber(firstDay)}, ${dateObject(firstDay).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: APP_TIME_ZONE })} to ${dateObject(lastDay).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: APP_TIME_ZONE })}`;
  function swipeWeek(info: PanInfo) {
    if (!mobile || layout !== 'list') return;
    const enoughDistance = Math.abs(info.offset.x) >= 48;
    const enoughVelocity = Math.abs(info.velocity.x) >= 450;
    if (!enoughDistance && !enoughVelocity) return;
    const travel =
      Math.abs(info.offset.x) >= 8 ? info.offset.x : info.velocity.x;
    const direction = travel < 0 ? 1 : -1;
    setWeekDirection(direction);
    onSelect(shiftDay(selected, direction * 7));
  }
  useLayoutEffect(() => {
    window.scrollTo({
      top: scrollPositions.current[layout]?.top ?? 0,
      behavior: 'instant',
    });
    if (layout !== 'board') return;
    const board = boardRef.current;
    if (board && scrollPositions.current.board) {
      board.scrollLeft = scrollPositions.current.board.left;
      return;
    }
    const column = board?.querySelector<HTMLElement>(
      `[data-date="${CSS.escape(selected)}"]`,
    );
    if (!board || !column) return;
    const boardRect = board.getBoundingClientRect();
    const columnRect = column.getBoundingClientRect();
    const offset =
      board.scrollLeft +
      columnRect.left -
      boardRect.left -
      (board.clientWidth - column.offsetWidth) / 2;
    board.scrollLeft = Math.max(0, offset);
  }, [layout, scrollPositions, selected]);
  useEffect(() => {
    const save = () => {
      scrollPositions.current[layout] = {
        top: window.scrollY,
        left: boardRef.current?.scrollLeft ?? 0,
      };
    };
    window.addEventListener('scroll', save, { passive: true });
    const board = boardRef.current;
    board?.addEventListener('scroll', save, { passive: true });
    return () => {
      window.removeEventListener('scroll', save);
      board?.removeEventListener('scroll', save);
    };
  }, [layout, scrollPositions]);
  return (
    <section className="upcoming-calendar min-w-0" aria-label="Weekly schedule">
      {layout === 'list' && (
        <div className="relative overflow-hidden border-x-0 border-y border-solid border-border max-[760px]:mx-1">
          <span id="week-swipe-hint" className="sr-only">
            Swipe left or right to change one week.
          </span>
          <span className="sr-only" aria-live="polite">
            {weekLabel}
          </span>
          <motion.div
            key={firstDay}
            data-week-swipe
            role="tablist"
            aria-label={`Week of ${dateObject(dates[0]).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: APP_TIME_ZONE })}`}
            aria-describedby={mobile ? 'week-swipe-hint' : undefined}
            className="m-0 grid min-w-0 grid-cols-7 gap-1.5 px-0 py-2 max-[760px]:gap-0.5 max-[760px]:py-1.5 max-[390px]:gap-0"
            initial={
              mobile && weekDirection && !reduceMotion
                ? {
                    opacity: 0.72,
                    transform: `translateX(${weekDirection * 24}px)`,
                  }
                : false
            }
            animate={{ opacity: 1, transform: 'translateX(0px)' }}
            transition={{
              duration: reduceMotion ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            drag={mobile && !reduceMotion ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.16}
            dragMomentum={false}
            dragSnapToOrigin
            dragTransition={{ bounceStiffness: 520, bounceDamping: 38 }}
            onDragEnd={(_, info) => swipeWeek(info)}
            onPanEnd={
              mobile && reduceMotion ? (_, info) => swipeWeek(info) : undefined
            }
            onAnimationComplete={() => setWeekDirection(0)}
            style={{ touchAction: mobile ? 'pan-y' : undefined }}
          >
            {dates.map((date, index) => {
              const weekday = dateObject(date).toLocaleDateString('en-US', {
                weekday: 'short',
                timeZone: APP_TIME_ZONE,
              });
              const taskCount = weekTasks.filter(
                (task) => task.date === date,
              ).length;
              const currentDate = date === today;
              const activeDate = date === selected;
              const accessibleDate = dateObject(date).toLocaleDateString(
                'en-US',
                {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  timeZone: APP_TIME_ZONE,
                },
              );
              return (
                <Button
                  key={date}
                  ref={(element) => {
                    dayButtons.current[index] = element;
                  }}
                  data-week-date={date}
                  variant="ghost"
                  role="tab"
                  className={`relative h-[46px] min-h-10 w-full min-w-0 flex-col gap-0 rounded-lg px-1 py-1 hover:bg-task-hover focus-visible:ring-ring max-[760px]:h-11 ${activeDate || currentDate ? 'text-primary-text hover:text-primary-text' : 'text-muted-foreground hover:text-muted-foreground'}`}
                  aria-label={`${accessibleDate}, ${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}`}
                  aria-selected={activeDate}
                  aria-current={currentDate ? 'date' : undefined}
                  tabIndex={activeDate ? 0 : -1}
                  onClick={() => onSelect(date)}
                  onKeyDown={(event) => {
                    const offset =
                      event.key === 'ArrowRight'
                        ? 1
                        : event.key === 'ArrowLeft'
                          ? -1
                          : 0;
                    if (!offset) return;
                    event.preventDefault();
                    const next = shiftDay(date, offset);
                    setWeekDirection(0);
                    onSelect(next);
                    const nextIndex = (dateObject(next).getDay() + 6) % 7;
                    requestAnimationFrame(() =>
                      dayButtons.current[nextIndex]?.focus(),
                    );
                  }}
                >
                  <span className="text-[9px] font-[650] uppercase leading-[14px] tracking-[0.09em]">
                    {weekday}
                  </span>
                  <span className="relative leading-none">
                    {currentDate && !activeDate && (
                      <span
                        data-today-dot
                        className="absolute -top-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-primary-text"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`block pt-1 text-[16px] leading-5 tabular-nums max-[760px]:pt-0.5 ${activeDate ? 'font-[700]' : 'font-[550]'}`}
                    >
                      {Number(date.slice(-2))}
                    </span>
                  </span>
                  {activeDate && (
                    <span
                      data-selected-underline
                      className="absolute -bottom-[9px] left-[30%] right-[30%] h-0.5 bg-primary-text max-[760px]:-bottom-[7px]"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              );
            })}
          </motion.div>
        </div>
      )}
      {layout === 'board' ? (
        <div
          ref={boardRef}
          className="upcoming-board mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-5 pt-2 [scrollbar-width:thin] [&>*]:snap-start"
        >
          {dates.map((date) => (
            <DateColumn
              key={date}
              date={date}
              tasks={weekTasks.filter(
                (task) => task.date === date && (!hideCompleted || !task.done),
              )}
              onEdit={onEdit}
              onComplete={onComplete}
              draggable={draggable}
              dropHint={dropHint}
              hideCompletedSubtasks={hideCompleted}
            />
          ))}
        </div>
      ) : (
        <motion.div
          key={firstDay}
          data-week-task-list
          initial={
            mobile && weekDirection && !reduceMotion
              ? {
                  opacity: 0,
                  transform: `translateX(${weekDirection * 12}px)`,
                }
              : false
          }
          animate={{ opacity: 1, transform: 'translateX(0px)' }}
          transition={{
            duration: reduceMotion ? 0 : 0.16,
            ease: [0.16, 1, 0.3, 1],
          }}
        >
          <SelectedDateList
            key={selected}
            date={selected}
            tasks={weekTasks}
            onEdit={onEdit}
            onComplete={onComplete}
            draggable={draggable}
            dropHint={dropHint}
            subtasksExpanded={subtasksExpanded}
            projects={projects}
            hideCompleted={hideCompleted}
          />
        </motion.div>
      )}
    </section>
  );
}

import { DateColumn } from '@/src/features/week/DateColumn';
import { SelectedDateList } from '@/src/features/week/SelectedDateList';
