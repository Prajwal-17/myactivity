import { AccessLayout } from './AccessLayout';
import './session-loading.css';

export function SessionLoading({ workspace = false }: { workspace?: boolean }) {
  const title = workspace ? 'Opening your workspace' : 'Checking your session';

  return (
    <AccessLayout
      title={title}
      testId={workspace ? 'workspace-loading' : 'session-loading'}
    >
      <output className="sr-only">{title}…</output>
      <div className="flex h-5 items-center" aria-hidden="true">
        <div className="h-1 w-24 overflow-hidden rounded-full bg-accent">
          <div className="session-progress h-full w-1/3 rounded-full bg-primary-text" />
        </div>
      </div>
    </AccessLayout>
  );
}
