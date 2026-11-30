import { useEffect, useRef, useState } from 'react';
import { useNavigation, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Crypto from 'expo-crypto';
import { projectWriteSchema, type Project } from '@myactivity/shared/domain';
import { useConfirm } from '@/providers/ConfirmDialogProvider';
import { useDraftGuard } from '@/lib/use-draft-guard';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { saveProject } from '../project-actions';

export function useProjectEditor(existing?: Project) {
  const workspace = useWorkspace();
  const confirm = useConfirm();
  const router = useRouter();
  const navigation = useNavigation();
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const [newId] = useState(() => Crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const form = useForm<Project>({
    resolver: zodResolver(projectWriteSchema),
    defaultValues: existing ?? {
      id: newId,
      name: '',
      color: 'violet',
      archived: false,
    },
  });
  const busy = form.formState.isSubmitting || deleting;
  const disabled = busy || !workspace.ready;
  const { cancel, finish } = useDraftGuard(form.formState.isDirty, busy);
  async function save(value: Project) {
    setError(null);
    try {
      const saved = await workspace.commit((previous) =>
        saveProject(previous, value),
      );
      if (!mounted.current || !navigation.isFocused()) return;
      if (saved) {
        form.reset(value);
        finish();
      } else
        setError(
          'Could not save. Your draft is still here. Reconnect and retry.',
        );
    } catch (failure) {
      if (mounted.current)
        setError(
          failure instanceof Error
            ? failure.message
            : 'Could not save. Please retry.',
        );
    }
  }
  async function move(offset: number) {
    await workspace.commit((previous) => {
      const projects = [...previous.projects];
      const index = projects.findIndex(
        (project) => project.id === existing?.id,
      );
      const next = index + offset;
      if (index < 0 || next < 0 || next >= projects.length) return previous;
      const [project] = projects.splice(index, 1);
      projects.splice(next, 0, project);
      return { ...previous, projects };
    });
  }
  function remove() {
    if (!existing) return;
    confirm({
      title: 'Delete project?',
      message:
        'The project will be deleted. Its tasks will be kept without a project.',
      icon: 'delete',
      confirmLabel: 'Delete project',
      onConfirm: () => {
        setDeleting(true);
        void workspace
          .commit((previous) => ({
            projects: previous.projects.filter(
              (project) => project.id !== existing.id,
            ),
            tasks: previous.tasks.map((task) =>
              task.projectId === existing.id
                ? { ...task, projectId: null }
                : task,
            ),
          }))
          .then((saved) => {
            if (!mounted.current || !navigation.isFocused()) return;
            if (saved) finish(() => router.dismissTo('/(tabs)/projects'));
            else setError('Could not delete the project. Please retry.');
          })
          .catch(() => {
            if (mounted.current)
              setError('Could not delete the project. Please retry.');
          })
          .finally(() => {
            if (mounted.current) setDeleting(false);
          });
      },
    });
  }
  return { form, error, busy, disabled, cancel, save, move, remove };
}
