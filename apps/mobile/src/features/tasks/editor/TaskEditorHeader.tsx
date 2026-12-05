import { Stack } from 'expo-router';
import type { UseFormReturn } from 'react-hook-form';
import { NativeMenu } from '@/components/ui/native-menu';
import type { TaskFormValues } from './use-task-editor';

export function TaskEditorHeader({
  existing,
  form,
  disabled,
  remove,
  move,
}: {
  existing: boolean;
  form: UseFormReturn<TaskFormValues>;
  disabled: boolean;
  remove: () => void;
  move: (offset: number) => Promise<void>;
}) {
  const selectedParent = form.watch('parentId');
  const completed = !!form.watch('completedAt');
  return (
    <Stack.Screen
      options={{
        title: existing ? 'Task details' : 'New task',
        headerTitleStyle: { fontFamily: 'Inter_500Medium', fontSize: 15 },
        headerRight: existing
          ? () => (
              <NativeMenu
                label="Task actions"
                actions={[
                  {
                    id: 'completion',
                    title: completed ? 'Mark incomplete' : 'Mark complete',
                    icon: 'complete',
                    attributes: { disabled },
                  },
                  ...(selectedParent
                    ? [
                        {
                          id: 'standalone',
                          title: 'Make standalone task',
                          icon: 'standalone' as const,
                          attributes: { disabled },
                        },
                      ]
                    : []),
                  {
                    id: 'position',
                    title: 'Order',
                    displayInline: true,
                    subactions: [
                      {
                        id: 'up',
                        title: 'Move up',
                        icon: 'up',
                        attributes: { disabled },
                      },
                      {
                        id: 'down',
                        title: 'Move down',
                        icon: 'down',
                        attributes: { disabled },
                      },
                    ],
                  },
                  {
                    id: 'delete',
                    title: 'Delete task',
                    icon: 'delete',
                    attributes: { destructive: true, disabled },
                  },
                ]}
                onAction={(action) => {
                  if (action === 'standalone')
                    form.setValue('parentId', null, { shouldDirty: true });
                  else if (action === 'completion')
                    form.setValue(
                      'completedAt',
                      completed ? null : new Date().toISOString(),
                      { shouldDirty: true },
                    );
                  else if (action === 'delete') remove();
                  else void move(action === 'up' ? -1 : 1);
                }}
              />
            )
          : undefined,
      }}
    />
  );
}
