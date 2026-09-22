export const API_VERSION = 2;
export type Status = 'open' | 'completed' | 'wont-do';
export type Sort = 'manual' | 'date' | 'title' | 'created';
export type View = string;
export type Doc = {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: Doc[];
};
export type Base = {
  id: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};
export type List = Base & {
  name: string;
  position: number;
  color: string;
  icon: string;
  archived: boolean;
  showCompleted: boolean;
  sort: Sort;
};
export type Section = Base & {
  name: string;
  listId: string;
  position: number;
  collapsed: boolean;
};
export type Task = Base & {
  superseded?: boolean;
  title: string;
  description: Doc;
  listId: string;
  sectionId: string | null;
  parentId: string | null;
  plannedDate: string | null;
  plannedTime: string | null;
  timezone: string;
  status: Status;
  completedAt: string | null;
  position: number;
  seriesId: string | null;
  occurrenceDate: string | null;
};
export type RepeatRule = {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  weekdays: number[];
  monthDay: number | null;
  ordinal: number | null;
  endDate: string | null;
  count: number | null;
  from: 'scheduled' | 'completion';
};
export type SeriesEdit = { from: string; anchor: string; patch: TaskPatch };
export type Series = Base & {
  images?: TaskImage[];
  edits?: SeriesEdit[];
  template: Task;
  children: Task[];
  rule: RepeatRule;
  startsOn: string;
  endsBefore: string | null;
  generated: number;
};
export type Exception = Base & {
  overrides?: Record<string, string[]>;
  seriesId: string;
  occurrenceDate: string;
  excluded: boolean;
};
export type TaskImage = Base & {
  taskId: string;
  name: string;
  mime: string;
  size: number;
  objectKey: string;
};
export type Preferences = Base & {
  timezone: string;
  weekStart: 0 | 1;
  hourCycle: 'h23' | 'h12';
  groupBy: 'date' | 'list';
};
export type Tombstone = Base & { entity: EntityName; entityId: string };
export type Entities = {
  tasks: Task;
  lists: List;
  sections: Section;
  series: Series;
  exceptions: Exception;
  images: TaskImage;
  preferences: Preferences;
  tombstones: Tombstone;
};
export type EntityName = keyof Entities;
export type Snapshot = { version: 2; revision: number } & {
  [K in EntityName]: Entities[K][];
};
export type Change = {
  [K in EntityName]: {
    entity: K;
    value: Entities[K];
    expectedRevision: number | null;
  };
}[EntityName];
export type TaskPatch = Partial<
  Pick<
    Task,
    | 'title'
    | 'description'
    | 'listId'
    | 'sectionId'
    | 'parentId'
    | 'plannedDate'
    | 'plannedTime'
    | 'timezone'
    | 'position'
  >
>;
export type Command =
  | { type: 'task.create'; task: Task }
  | {
      type: 'task.patch';
      ids: string[];
      patch: TaskPatch;
      scope?: 'one' | 'future' | 'series';
    }
  | { type: 'task.status'; ids: string[]; status: Status }
  | {
      type: 'task.delete' | 'task.restore' | 'task.duplicate';
      ids: string[];
      scope?: 'one' | 'future' | 'series';
      duplicateId?: string;
    }
  | {
      type: 'repeat';
      id: string;
      rule: RepeatRule | null;
      scope?: 'one' | 'future' | 'series';
    }
  | { type: 'organization.put'; entity: 'lists'; value: List }
  | { type: 'organization.put'; entity: 'sections'; value: Section }
  | {
      type: 'organization.delete';
      entity: 'lists' | 'sections';
      id: string;
    }
  | { type: 'organization.duplicate'; id: string }
  | { type: 'preferences'; value: Preferences }
  | { type: 'image.put'; image: TaskImage }
  | { type: 'image.delete'; id: string }
  | { type: 'undo'; changes: Change[] };
export type Operation = {
  version: 2;
  id: string;
  at: string;
  command: Command;
  expected: Record<string, number | null>;
};
export const emptyDoc = (): Doc => ({
  type: 'doc',
  content: [{ type: 'paragraph' }],
});
export const base = (id: string, now = new Date().toISOString()): Base => ({
  id,
  revision: 0,
  createdAt: now,
  updatedAt: now,
  deletedAt: null,
});
export function emptySnapshot(): Snapshot {
  const now = '2026-01-01T00:00:00.000Z';
  return {
    version: 2,
    revision: 0,
    tasks: [],
    lists: [
      {
        ...base('inbox', now),
        name: 'Inbox',
        position: 0,
        color: '#5b91f5',
        icon: 'inbox',
        archived: false,
        showCompleted: false,
        sort: 'manual',
      },
    ],
    sections: [],
    series: [],
    exceptions: [],
    images: [],
    tombstones: [],
    preferences: [
      {
        ...base('owner', now),
        timezone: 'Asia/Kolkata',
        weekStart: 1,
        hourCycle: 'h23',
        groupBy: 'date',
      },
    ],
  };
}
export function newTask(title: string, options: Partial<Task> = {}): Task {
  return {
    ...base(crypto.randomUUID()),
    title: title.trim(),
    description: emptyDoc(),
    listId: 'inbox',
    sectionId: null,
    parentId: null,
    plannedDate: null,
    plannedTime: null,
    timezone: 'Asia/Kolkata',
    status: 'open',
    completedAt: null,
    position: Date.now(),
    seriesId: null,
    occurrenceDate: null,
    ...options,
  };
}
