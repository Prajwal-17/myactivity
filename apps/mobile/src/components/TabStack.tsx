import { Stack } from 'expo-router';
import { useStackOptions } from '@/navigation/use-stack-options';

export function TabStack() {
  const options = useStackOptions();
  return <Stack screenOptions={options} />;
}
