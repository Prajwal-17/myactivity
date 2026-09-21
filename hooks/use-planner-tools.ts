import { useEffect, useRef } from 'react';
import type { Task } from '@/lib/tasks';
export function usePlannerTools(tasks: Task[], week: string) {
  const toolsState = useRef({ tasks, week });
  useEffect(() => {
    toolsState.current = { tasks, week };
  }, [tasks, week]);
  useEffect(() => {
    const context = (
      document as Document & {
        modelContext?: {
          registerTool: (
            tool: unknown,
            options: { signal: AbortSignal },
          ) => void | Promise<void>;
        };
      }
    ).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    try {
      void Promise.resolve(
        context.registerTool(
          {
            name: 'list_week_tasks',
            description: 'Read the current weekly tasks and Someday list.',
            inputSchema: {
              type: 'object',
              properties: {},
              additionalProperties: false,
            },
            annotations: { readOnlyHint: true, untrustedContentHint: true },
            execute: (input: unknown) => {
              if (
                input === null ||
                typeof input !== 'object' ||
                Object.keys(input).length
              )
                throw new Error('Expected an empty object.');
              return {
                week: toolsState.current.week,
                tasks: toolsState.current.tasks
                  .filter(
                    (task) =>
                      task.week === toolsState.current.week ||
                      task.week === 'someday',
                  )
                  .map(
                    ({
                      id,
                      title,
                      parentId,
                      completedDate,
                      assignedDate,
                      week,
                    }) => ({
                      id,
                      title,
                      parentId,
                      completedDate,
                      assignedDate,
                      week,
                    }),
                  ),
              };
            },
          },
          { signal: lifecycle.signal },
        ),
      ).catch(() => {});
    } catch {}
    return () => lifecycle.abort();
  }, []);
}
