import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname } from 'expo-router';
import { backend } from '@/lib/config';
import { destinations, isDestination } from './list-destinations';

const RecentDestinationsContext = createContext<string[]>([]);
const limit = 3;

const paths = new Map(
  Object.entries(destinations).map(([key, value]) => [
    value.href.replace('/(tabs)', ''),
    key,
  ]),
);

function destinationForPath(path: string) {
  const project = path.match(/^\/project\/([^/]+)$/)?.[1];
  if (project && project !== 'edit' && project !== 'new')
    return 'project:' + project;
  return paths.get(path);
}

function readRecent(value: string | null): string[] {
  try {
    const data: unknown = JSON.parse(value ?? '[]');
    return Array.isArray(data)
      ? [
          ...new Set(
            data.filter(
              (item): item is string =>
                typeof item === 'string' &&
                (isDestination(item) || item.startsWith('project:')),
            ),
          ),
        ].slice(0, limit)
      : [];
  } catch {
    return [];
  }
}

export function RecentDestinationsProvider({
  accountId,
  children,
}: {
  accountId: string;
  children: ReactNode;
}) {
  const key = `myactivity:recent-destinations:${backend.origin}:${accountId}`;
  const pathname = usePathname();
  const destination = destinationForPath(pathname);
  const [recent, setRecent] = useState<string[] | null>(null);

  useEffect(() => {
    let current = true;
    void AsyncStorage.getItem(key)
      .then((value) => {
        if (current) setRecent(readRecent(value));
      })
      .catch(() => {
        if (current) setRecent([]);
      });
    return () => {
      current = false;
    };
  }, [key]);

  useEffect(() => {
    if (!recent || !destination || recent[0] === destination) return;
    setRecent(
      [destination, ...recent.filter((item) => item !== destination)].slice(
        0,
        limit,
      ),
    );
  }, [destination, recent]);

  useEffect(() => {
    if (recent)
      void AsyncStorage.setItem(key, JSON.stringify(recent)).catch(() => {});
  }, [key, recent]);

  return (
    <RecentDestinationsContext.Provider value={recent ?? []}>
      {children}
    </RecentDestinationsContext.Provider>
  );
}

export function useRecentDestinations() {
  return useContext(RecentDestinationsContext);
}
