import { Redirect, useLocalSearchParams } from 'expo-router';

export default function Week() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  return (
    <Redirect
      href={{
        pathname: '/(tabs)/upcoming',
        params: { date: date ?? '', mode: 'week' },
      }}
    />
  );
}
