import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/auth-context';
import { AttachmentUploadWorker } from '@/features/attachments/AttachmentUploadWorker';
import { RecentDestinationsProvider } from '@/features/lists/recent-destinations';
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
      <WorkspaceProvider>
        <RecentDestinationsProvider accountId={accountId}>
          {children}
        </RecentDestinationsProvider>
      </WorkspaceProvider>
    </QueryClientProvider>
  );
}
function WorkspaceProvider({ children }: { children: ReactNode }) {
  const workspace = useWorkspaceState();
  return (
    <WorkspaceContext.Provider value={workspace}>
      <AttachmentUploadWorker />
      {children}
    </WorkspaceContext.Provider>
  );
}
