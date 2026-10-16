import { ScrollView, View, useWindowDimensions } from 'react-native';
import type { Task } from '@myactivity/shared/domain';
import { Text } from '@/components/ui/text';
import { TaskList } from './TaskList';

export function TaskBoard({
  columns,
  onUndo,
}: {
  columns: { title: string; tasks: Task[] }[];
  onUndo?: (action: () => void) => void;
}) {
  const { width } = useWindowDimensions();
  const columnWidth = Math.min(360, width - 40);
  return (
    <ScrollView
      style={{ flex: 1 }}
      horizontal
      snapToInterval={columnWidth + 12}
      decelerationRate="fast"
      contentContainerStyle={{
        paddingHorizontal: 16,
        gap: 12,
        paddingBottom: 12,
      }}
      showsHorizontalScrollIndicator={false}
    >
      {columns.map((column, index) => (
        <View
          key={index}
          style={{ width: columnWidth }}
          className="flex-1 rounded-xl bg-secondary pt-4"
        >
          <Text role="heading" className="px-4 pb-3 font-medium text-sm">
            {column.title}
          </Text>
          <TaskList tasks={column.tasks} onUndo={onUndo} />
        </View>
      ))}
    </ScrollView>
  );
}
