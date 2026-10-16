import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';
import { clearAccountFiles } from '@/features/attachments/files';
import { WorkspaceContext } from '@/features/workspace/workspace-context';
import { useWorkspaceState } from '@/features/workspace/use-workspace-state';

export function AccountProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const accountId = user!.id;
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            networkMode: 'always',
            refetchOnWindowFocus: false,
          },
          mutations: { retry: false, networkMode: 'always' },
        },
      }),
  );
  useEffect(
    () => () => {
      void client.cancelQueries();
      client.clear();
      void clearAccountFiles(accountId).catch(() => {});
    },
    [client, accountId],
  );
  return (
    <QueryClientProvider client={client}>
      <WorkspaceProvider client={client}>{children}</WorkspaceProvider>
    </QueryClientProvider>
  );
}
function WorkspaceProvider({
  children,
  client,
}: {
  children: ReactNode;
  client: QueryClient;
}) {
  const workspace = useWorkspaceState(client);
  return (
    <WorkspaceContext.Provider value={workspace}>
      {children}
    </WorkspaceContext.Provider>
  );
}
