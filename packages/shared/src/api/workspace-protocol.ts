import { z } from 'zod';

export const workspaceSocketPath = '/workspace/socket';
export const maxWorkspaceMessageBytes = 1024 * 1024;

type Route = {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
};

export const workspaceOperations = {
  taskList: { method: 'GET', path: '/tasks' },
  taskCreate: { method: 'POST', path: '/tasks' },
  taskGet: { method: 'GET', path: '/tasks/:id' },
  taskUpdate: { method: 'PATCH', path: '/tasks/:id' },
  taskDelete: { method: 'DELETE', path: '/tasks/:id' },
  projectList: { method: 'GET', path: '/projects' },
  projectCreate: { method: 'POST', path: '/projects' },
  projectGet: { method: 'GET', path: '/projects/:id' },
  projectUpdate: { method: 'PATCH', path: '/projects/:id' },
  projectDelete: { method: 'DELETE', path: '/projects/:id' },
  weekGet: { method: 'GET', path: '/weeks/:id' },
  weekUpdate: { method: 'PATCH', path: '/weeks/:id' },
  writingList: { method: 'GET', path: '/writing' },
  writingCreate: { method: 'POST', path: '/writing' },
  writingGet: { method: 'GET', path: '/writing/:id' },
  writingUpdate: { method: 'PATCH', path: '/writing/:id' },
  writingDelete: { method: 'DELETE', path: '/writing/:id' },
  attachmentList: { method: 'GET', path: '/tasks/:id/attachments' },
  attachmentDelete: { method: 'DELETE', path: '/attachments/:id' },
} as const satisfies Record<string, Route>;

export type WorkspaceOperation = keyof typeof workspaceOperations;
export const workspaceOperationNames = Object.keys(
  workspaceOperations,
) as WorkspaceOperation[];

export const needsBody = (method: Route['method']) =>
  method === 'POST' || method === 'PATCH';

const resourceId = z.string().min(1).max(100);
const paramsSchema = z.strictObject({
  id: resourceId.optional(),
  projectId: resourceId.optional(),
});
const requestId = z.string().min(1).max(64);

export const workspaceCallSchema = z
  .strictObject({
    type: z.literal('call'),
    requestId,
    operation: z.enum(workspaceOperationNames),
    params: paramsSchema,
    body: z.record(z.string(), z.unknown()).optional(),
  })
  .superRefine((call, context) => {
    const route = workspaceOperations[call.operation];
    if (route.path.includes(':id') !== (call.params.id !== undefined))
      context.addIssue({
        code: 'custom',
        path: ['params', 'id'],
        message: 'Invalid resource ID.',
      });
    if (call.params.projectId !== undefined && call.operation !== 'taskList')
      context.addIssue({
        code: 'custom',
        path: ['params', 'projectId'],
        message: 'Unexpected project ID.',
      });
    if (needsBody(route.method) !== (call.body !== undefined))
      context.addIssue({
        code: 'custom',
        path: ['body'],
        message: 'Invalid request body.',
      });
  });

export type WorkspaceCall = z.infer<typeof workspaceCallSchema>;
export type WorkspaceCommand = Pick<
  WorkspaceCall,
  'operation' | 'params' | 'body'
>;

export const workspaceResultSchema = z.strictObject({
  status: z.number().int().min(200).max(599),
  data: z.unknown(),
});
export type WorkspaceResult = z.infer<typeof workspaceResultSchema>;

export const workspaceMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('ready') }),
  z.strictObject({ type: z.literal('changed') }),
  z.strictObject({
    type: z.literal('result'),
    requestId,
    ...workspaceResultSchema.shape,
  }),
]);
export type WorkspaceMessage = z.infer<typeof workspaceMessageSchema>;

const routes = workspaceOperationNames.map((operation) => ({
  operation,
  method: workspaceOperations[operation].method,
  match: new RegExp(
    '^' + workspaceOperations[operation].path.replace(':id', '([^/]+)') + '$',
  ),
}));

/** Existing local queue operations and query keys use these resource paths. */
export function workspaceCommand(
  path: string,
  method = 'GET',
): Omit<WorkspaceCommand, 'body'> | undefined {
  const url = new URL(path, 'https://workspace.invalid');
  for (const route of routes) {
    if (route.method !== method) continue;
    const match = route.match.exec(url.pathname);
    if (!match) continue;
    const projectId = url.searchParams.get('projectId');
    return {
      operation: route.operation,
      params: {
        ...(match[1] ? { id: decodeURIComponent(match[1]) } : {}),
        ...(route.operation === 'taskList' && projectId ? { projectId } : {}),
      },
    };
  }
}
