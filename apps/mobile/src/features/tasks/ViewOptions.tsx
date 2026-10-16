import type { MenuAction } from '@/components/ui/native-menu.types';
import { NativeMenu } from '@/components/ui/native-menu';

export function ViewOptions({
  board,
  setBoard,
  hideCompleted,
  setHideCompleted,
  extraActions = [],
  onExtraAction,
}: {
  board: boolean;
  setBoard: (value: boolean) => void;
  hideCompleted: boolean;
  setHideCompleted: (value: boolean) => void;
  extraActions?: MenuAction[];
  onExtraAction?: (id: string) => void;
}) {
  return (
    <NativeMenu
      actions={[
        {
          id: 'layout',
          title: 'View',
          displayInline: true,
          subactions: [
            {
              id: 'list',
              title: 'List',
              icon: 'list',
              state: !board ? 'on' : 'off',
            },
            {
              id: 'board',
              title: 'Board',
              icon: 'board',
              state: board ? 'on' : 'off',
            },
          ],
        },
        {
          id: 'completed',
          title: 'Hide completed',
          icon: 'completed',
          state: hideCompleted ? 'on' : 'off',
        },
        ...(extraActions.length
          ? [
              {
                id: 'extra',
                title: 'More options',
                displayInline: true,
                subactions: extraActions,
              },
            ]
          : []),
      ]}
      onAction={(action) => {
        if (action === 'list' || action === 'board')
          setBoard(action === 'board');
        else if (action === 'completed') setHideCompleted(!hideCompleted);
        else onExtraAction?.(action);
      }}
    />
  );
}
