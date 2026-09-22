/* eslint-disable react/react-compiler -- dnd-kit v6 exposes ref-backed sensor values; this component is intentionally not compiler-memoized. */
'use client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectItem } from '@/components/ui/select';
import { Form } from '@/components/ui/form';
import { SelectField } from '@/components/ui/select-field';
import { Field, FieldLabel } from '@/components/ui/field';
import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Archive,
  Hash,
  Briefcase,
  House,
  BookOpen,
  Heart,
  MoreHorizontal,
  Plus,
} from 'lucide-react';
import {
  base,
  type Command,
  type List,
  type Section,
  type Snapshot,
} from '@/lib/core/types';
import { ActionMenu, Modal } from './primitives';
import { useUI } from '@/lib/ui-store';
export type Dispatch = (command: Command, message?: string) => Promise<void>;
export type OrgEditing =
  | { kind: 'lists'; value: List }
  | { kind: 'sections'; value: Section };
export function newOrganization(
  kind: 'lists' | 'sections',
  listId = 'inbox',
): OrgEditing {
  const shared = {
    ...base(crypto.randomUUID()),
    name: '',
    position: Date.now(),
  };
  if (kind === 'sections')
    return { kind, value: { ...shared, listId, collapsed: false } };
  return {
    kind,
    value: {
      ...shared,
      color: '#5b91f5',
      icon: 'list',
      archived: false,
      showCompleted: false,
      sort: 'manual',
    },
  };
}
export function OrganizationDialog({
  editing,
  snapshot,
  onClose,
  dispatch,
}: {
  editing: OrgEditing;
  snapshot: Snapshot;
  onClose: () => void;
  dispatch: Dispatch;
}) {
  const [value, setValue] = useState(editing),
    [error, setError] = useState('');
  const patch = (p: Record<string, unknown>) =>
    setValue((v) => ({ ...v, value: { ...v.value, ...p } }) as OrgEditing);
  return (
    <Modal
      open
      onClose={onClose}
      title={`${snapshot[editing.kind].some((v) => v.id === editing.value.id) ? 'Edit' : 'New'} ${editing.kind.slice(0, -1)}`}
    >
      <Form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!value.value.name.trim()) {
            setError('Enter a name.');
            return;
          }
          if (value.kind === 'lists')
            await dispatch({
              type: 'organization.put',
              entity: 'lists',
              value: value.value,
            });
          else
            await dispatch({
              type: 'organization.put',
              entity: 'sections',
              value: value.value,
            });
          onClose();
        }}
      >
        <Field>
          <FieldLabel htmlFor="organization-field-0">Name</FieldLabel>
          <Input
            id="organization-field-0"
            aria-label="Name"
            maxLength={200}
            value={value.value.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </Field>
        {value.kind === 'lists' && (
          <>
            <div className="form-row">
              <Field>
                <FieldLabel htmlFor="organization-field-2">Color</FieldLabel>
                <Input
                  id="organization-field-2"
                  type="color"
                  value={value.value.color}
                  onChange={(e) => patch({ color: e.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="organization-field-3">Icon</FieldLabel>
                <SelectField
                  id="organization-field-3"
                  value={value.value.icon}
                  onValueChange={(selectedValue) =>
                    patch({ icon: selectedValue })
                  }
                >
                  <SelectItem value="list">List</SelectItem>
                  <SelectItem value="briefcase">Work</SelectItem>
                  <SelectItem value="home">Home</SelectItem>
                  <SelectItem value="book">Study</SelectItem>
                  <SelectItem value="heart">Personal</SelectItem>
                </SelectField>
              </Field>
            </div>
          </>
        )}
        {value.kind === 'sections' && (
          <Field>
            <FieldLabel htmlFor="organization-field-4">List</FieldLabel>
            <SelectField
              id="organization-field-4"
              value={value.value.listId}
              onValueChange={(selectedValue) =>
                patch({ listId: selectedValue })
              }
            >
              {snapshot.lists
                .filter((v) => !v.deletedAt && !v.archived)
                .map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name}
                  </SelectItem>
                ))}
            </SelectField>
          </Field>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="modal-actions">
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="default" className="primary" type="submit">
            Save
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
export function ListItem({
  list,
  snapshot,
  dispatch,
  onEdit,
  onDuplicate,
}: {
  list: List;
  snapshot: Snapshot;
  dispatch: Dispatch;
  onEdit: (v: OrgEditing) => void;
  onDuplicate: (v: List) => void;
}) {
  const ui = useUI();
  const sortable = useSortable({
    id: `list:${list.id}`,
    data: { kind: 'list', list },
    disabled: list.id === 'inbox',
  });
  const ListIcon =
    (
      {
        briefcase: Briefcase,
        home: House,
        book: BookOpen,
        heart: Heart,
      } as Record<string, typeof Hash>
    )[list.icon] ?? Hash;
  const count = snapshot.tasks.filter(
    (t) =>
      t.listId === list.id &&
      !t.deletedAt &&
      t.status === 'open' &&
      !t.parentId,
  ).length;
  return (
    <div
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      }}
      {...sortable.attributes}
      {...sortable.listeners}
      className={`sidebar-list ${ui.view === list.id ? 'active' : ''} ${sortable.isOver ? 'drop-over' : ''}`}
    >
      <Button
        variant="ghost"
        className="sidebar-link"
        onClick={() =>
          ui.set({ view: list.id, mode: 'list', drawer: false, selection: [] })
        }
      >
        <ListIcon size={17} style={{ color: list.color }} />
        <span>{list.name}</span>
        {count > 0 && <small>{count}</small>}
      </Button>
      <ActionMenu
        label={`Options for ${list.name}`}
        actions={[
          {
            label: 'Edit list',
            action: () => onEdit({ kind: 'lists', value: list }),
          },
          { label: 'Duplicate list', action: () => onDuplicate(list) },
          {
            label: list.showCompleted ? 'Hide completed' : 'Show completed',
            action: () =>
              void dispatch({
                type: 'organization.put',
                entity: 'lists',
                value: { ...list, showCompleted: !list.showCompleted },
              }),
          },
          {
            label: list.archived ? 'Unarchive' : 'Archive',
            action: () =>
              void dispatch(
                {
                  type: 'organization.put',
                  entity: 'lists',
                  value: { ...list, archived: !list.archived },
                },
                list.archived ? 'List unarchived' : 'List archived',
              ),
          },
          {
            label: 'Delete list',
            danger: true,
            action: () =>
              void dispatch(
                { type: 'organization.delete', entity: 'lists', id: list.id },
                'List deleted',
              ),
          },
        ]}
      >
        <MoreHorizontal size={15} />
      </ActionMenu>
    </div>
  );
}
export function Organization({
  snapshot,
  dispatch,
  onEdit,
}: {
  snapshot: Snapshot;
  dispatch: Dispatch;
  onEdit: (v: OrgEditing) => void;
}) {
  const [archived, setArchived] = useState(false);
  const lists = snapshot.lists
    .filter((v) => v.id !== 'inbox' && !v.deletedAt && v.archived === archived)
    .sort((a, b) => a.position - b.position);
  const duplicate = async (list: List) => {
    await dispatch(
      { type: 'organization.duplicate', id: list.id },
      'List duplicated',
    );
  };
  const item = (list: List) => (
    <ListItem
      key={list.id}
      list={list}
      snapshot={snapshot}
      dispatch={dispatch}
      onEdit={onEdit}
      onDuplicate={(v) => void duplicate(v)}
    />
  );
  return (
    <div className="organization">
      <div className="sidebar-caption">
        <span>{archived ? 'Archived lists' : 'Lists'}</span>
        <Button
          variant="ghost"
          className="icon-button"
          aria-label="Add list"
          onClick={() => onEdit(newOrganization('lists'))}
        >
          <Plus size={16} />
        </Button>
      </div>
      {lists.map(item)}
      {!lists.length && (
        <Button
          variant="ghost"
          className="sidebar-empty"
          onClick={() => onEdit(newOrganization('lists'))}
        >
          Organize your tasks
          <br />
          <span>Create a list</span>
        </Button>
      )}
      <Button
        variant="ghost"
        className="archived-toggle"
        onClick={() => setArchived(!archived)}
      >
        <Archive size={14} />
        {archived ? 'Back to lists' : 'Archived'}
      </Button>
    </div>
  );
}
export function SectionDrop({
  section,
  children,
}: {
  section: Section;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver, attributes, listeners, transform, transition } =
    useSortable({
      id: `section:${section.id}`,
      data: { kind: 'section', section },
    });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isOver ? 'drop-over' : ''}
    >
      {children}
    </div>
  );
}
