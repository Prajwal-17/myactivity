import { ApiError, loadWorkspace, request, taskPayload } from './api.js';
import { dateLabel, dayKey, dueLabel, shiftDay, taskPriority } from './date.js';
import { defaultOrigin, storedOrigin } from './origin.js';

const elements = {
  loading: document.querySelector('#loading-state'),
  setup: document.querySelector('#setup-state'),
  auth: document.querySelector('#auth-state'),
  error: document.querySelector('#error-state'),
  errorMessage: document.querySelector('#error-message'),
  settings: document.querySelector('#settings'),
  setupSettings: document.querySelector('#setup-settings'),
  errorSettings: document.querySelector('#error-settings'),
  signIn: document.querySelector('#sign-in'),
  retry: document.querySelector('#retry'),
  workspace: document.querySelector('#workspace'),
  connection: document.querySelector('#connection'),
  connectionLabel: document.querySelector('#connection-label'),
  captureForm: document.querySelector('#capture-form'),
  title: document.querySelector('#task-title'),
  project: document.querySelector('#task-project'),
  date: document.querySelector('#task-date'),
  add: document.querySelector('#add-task'),
  list: document.querySelector('#task-list'),
  empty: document.querySelector('#empty-state'),
  emptyTitle: document.querySelector('#empty-title'),
  emptyCopy: document.querySelector('#empty-copy'),
  listHeading: document.querySelector('#list-heading'),
  taskTotal: document.querySelector('#task-total'),
  focusCount: document.querySelector('#focus-count'),
  upcomingCount: document.querySelector('#upcoming-count'),
  feedback: document.querySelector('#feedback'),
  refresh: document.querySelector('#refresh'),
  retrySave: document.querySelector('#retry-save'),
  openPlanner: document.querySelector('#open-planner'),
};

const state = {
  origin: defaultOrigin,
  workspace: null,
  view: 'focus',
  pending: new Set(),
  failedCaptures: [],
  failedCompletions: new Set(),
};

function showOnly(name) {
  for (const [key, element] of Object.entries({
    loading: elements.loading,
    setup: elements.setup,
    auth: elements.auth,
    error: elements.error,
    workspace: elements.workspace,
  }))
    element.hidden = key !== name;
}

function setConnection(label, mode = 'ready') {
  elements.connection.hidden = false;
  elements.connectionLabel.textContent = label;
  elements.connection.className = `connection ${mode === 'ready' ? '' : `is-${mode}`}`;
}

function setFeedback(message = '') {
  elements.feedback.textContent = message;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function projectFor(task) {
  return state.workspace?.projects.find(
    (project) => project.id === task.projectId,
  );
}

function incompleteRoots() {
  return (state.workspace?.tasks || []).filter(
    (task) => !task.parentId && !task.completedAt,
  );
}

function visibleTasks() {
  const today = dayKey();
  const tasks = incompleteRoots();
  if (state.view === 'upcoming') {
    return tasks
      .filter((task) => task.date && task.date > today)
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.position - b.position;
      })
      .slice(0, 8);
  }

  return tasks
    .filter((task) => !task.date || task.date <= today)
    .sort((a, b) => {
      const priority = taskPriority(a, today) - taskPriority(b, today);
      return priority || a.position - b.position;
    })
    .slice(0, 8);
}

function formatCount(count) {
  return `${count} ${count === 1 ? 'task' : 'tasks'}`;
}

function taskMarkup(task) {
  const project = projectFor(task);
  const today = dayKey();
  const due = dueLabel(task.date, today);
  const dueClass =
    task.date && task.date < today
      ? 'is-overdue'
      : task.date === today
        ? 'is-today'
        : '';
  const subtaskCount = (state.workspace?.tasks || []).filter(
    (candidate) => candidate.parentId === task.id,
  ).length;
  const projectMarkup = project
    ? `<span class="project-meta"><span class="project-dot ${escapeHtml(project.color)}"></span>${escapeHtml(project.name)}</span>`
    : '<span class="project-meta"><span class="project-dot"></span>Someday</span>';
  const subtaskMarkup = subtaskCount
    ? `<span class="project-meta">${subtaskCount} ${subtaskCount === 1 ? 'subtask' : 'subtasks'}</span>`
    : '';
  const dueMarkup = task.date
    ? `<span class="task-due ${dueClass}">${escapeHtml(due)}</span>`
    : '';

  return `<li class="task-item" data-task-id="${escapeHtml(task.id)}">
    <button class="task-check" type="button" data-action="complete" ${state.pending.has(task.id) ? 'disabled aria-busy="true"' : ''} aria-label="Complete ${escapeHtml(task.title)}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7" /></svg>
    </button>
    <div class="task-body">
      <button class="task-title" type="button" data-action="open" title="Open ToDo">${escapeHtml(task.title)}</button>
      <div class="task-meta">${dueMarkup}${projectMarkup}${subtaskMarkup}</div>
    </div>
  </li>`;
}

function renderProjects() {
  const current = elements.project.value;
  const projects = (state.workspace?.projects || []).filter(
    (project) => !project.archived,
  );
  elements.project.innerHTML =
    '<option value="">Someday</option>' +
    projects
      .sort((a, b) => a.position - b.position)
      .map(
        (project) =>
          `<option value="${escapeHtml(project.id)}">${escapeHtml(project.name)}</option>`,
      )
      .join('');
  if (projects.some((project) => project.id === current))
    elements.project.value = current;
}

function renderTasks() {
  const all = incompleteRoots();
  const focusCount = all.filter(
    (task) => !task.date || task.date <= dayKey(),
  ).length;
  const upcomingCount = all.filter(
    (task) => task.date && task.date > dayKey(),
  ).length;
  const tasks = visibleTasks();
  elements.focusCount.textContent = focusCount;
  elements.upcomingCount.textContent = upcomingCount;
  elements.taskTotal.textContent = formatCount(tasks.length);
  elements.listHeading.textContent =
    state.view === 'focus' ? 'Your focus' : 'Coming up';
  elements.list.innerHTML = tasks.map(taskMarkup).join('');
  elements.empty.hidden = tasks.length !== 0;
  if (!tasks.length) {
    if (state.view === 'focus') {
      elements.emptyTitle.textContent = upcomingCount
        ? 'Clear runway.'
        : 'Nothing waiting.';
      elements.emptyCopy.textContent = upcomingCount
        ? 'Your planned work is in Upcoming.'
        : 'Capture the next thing before it slips away.';
    } else {
      elements.emptyTitle.textContent = 'No upcoming tasks.';
      elements.emptyCopy.textContent = 'A clear calendar is a useful signal.';
    }
  }
}

function renderWorkspace() {
  renderProjects();
  renderTasks();
  showOnly('workspace');
  updateConnection();
}

function errorMessage(error) {
  if (error instanceof ApiError && error.status === 403)
    return 'This address is not configured for the ToDo workspace.';
  if (error instanceof ApiError && error.status === 401) return '';
  return error instanceof Error
    ? error.message
    : 'ToDo could not load your tasks.';
}

async function load() {
  showOnly('loading');
  setFeedback();
  setConnection('Connecting', 'syncing');
  try {
    state.workspace = await loadWorkspace(state.origin);
    renderWorkspace();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      elements.connection.hidden = true;
      showOnly('auth');
      return;
    }
    elements.errorMessage.textContent = errorMessage(error);
    elements.connection.hidden = true;
    showOnly('error');
  }
}

function updateConnection() {
  elements.refresh.disabled = state.pending.size > 0;
  if (state.pending.size)
    setConnection(
      `Saving ${state.pending.size > 1 ? state.pending.size + ' changes' : 'change'}`,
      'syncing',
    );
  else if (state.failedCaptures.length || state.failedCompletions.size)
    setConnection('Needs attention', 'error');
  else setConnection('Synced');
  elements.retrySave.hidden = state.failedCaptures.length === 0;
}

async function persistCapture(payload) {
  state.pending.add(payload.id);
  renderTasks();
  updateConnection();
  try {
    await request(state.origin, '/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setFeedback('Task added.');
  } catch (error) {
    state.workspace.tasks = state.workspace.tasks.filter(
      (task) => task.id !== payload.id,
    );
    state.failedCaptures.push(payload);
    setFeedback(
      `${payload.title}: ${errorMessage(error) || 'Could not add task.'}`,
    );
    renderTasks();
  } finally {
    state.pending.delete(payload.id);
    renderTasks();
    updateConnection();
  }
}

function saveTask(event) {
  event.preventDefault();
  const title = elements.title.value.trim();
  if (!title || !state.workspace) return;
  const dateChoice = elements.date.value;
  const date =
    dateChoice === 'today'
      ? dayKey()
      : dateChoice === 'tomorrow'
        ? shiftDay(dayKey(), 1)
        : null;
  const position =
    Math.max(
      0,
      ...state.workspace.tasks.map((task) => Number(task.position) || 0),
    ) + 1024;
  const payload = taskPayload({
    title,
    projectId: elements.project.value,
    date,
    position,
  });
  state.workspace.tasks.push(payload);
  elements.title.value = '';
  elements.date.value = '';
  renderTasks();
  elements.title.focus();
  void persistCapture(payload);
}

async function completeTask(taskId) {
  if (state.pending.has(taskId)) return;
  const task = state.workspace?.tasks.find((item) => item.id === taskId);
  if (!task) return;
  state.pending.add(taskId);
  task.completedAt = new Date().toISOString();
  renderTasks();
  updateConnection();
  try {
    await request(state.origin, '/tasks/' + encodeURIComponent(taskId), {
      method: 'PATCH',
      body: JSON.stringify({ completedAt: task.completedAt }),
    });
    state.failedCompletions.delete(taskId);
    setFeedback('Task completed.');
  } catch (error) {
    task.completedAt = null;
    state.failedCompletions.add(taskId);
    renderTasks();
    setFeedback(errorMessage(error) || 'That task could not be completed.');
  } finally {
    state.pending.delete(taskId);
    updateConnection();
  }
}

function openPlanner() {
  void chrome.tabs.create({ url: state.origin + '/' });
  window.close();
}

function openSettings() {
  void chrome.runtime.openOptionsPage();
}

elements.captureForm.addEventListener(
  'submit',
  (event) => void saveTask(event),
);
elements.settings.addEventListener('click', openSettings);
elements.setupSettings.addEventListener('click', openSettings);
elements.errorSettings.addEventListener('click', openSettings);
elements.signIn.addEventListener('click', openPlanner);
elements.retry.addEventListener('click', () => void load());
elements.refresh.addEventListener('click', () => {
  if (!state.pending.size) void load();
});
elements.retrySave.addEventListener('click', () => {
  const payload = state.failedCaptures.shift();
  if (!payload) return;
  state.workspace.tasks.push(payload);
  renderTasks();
  void persistCapture(payload);
});
elements.openPlanner.addEventListener('click', openPlanner);

for (const tab of document.querySelectorAll('[data-view]'))
  tab.addEventListener('click', () => {
    state.view = tab.dataset.view;
    for (const candidate of document.querySelectorAll('[data-view]')) {
      const active = candidate === tab;
      candidate.classList.toggle('is-active', active);
      candidate.setAttribute('aria-selected', String(active));
    }
    renderTasks();
  });

elements.list.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const item = target.closest('[data-task-id]');
  if (!item) return;
  const taskId = item.dataset.taskId;
  if (target.dataset.action === 'complete') void completeTask(taskId, target);
  if (target.dataset.action === 'open') openPlanner();
});

document.addEventListener('keydown', (event) => {
  if (event.key === '/' && document.activeElement !== elements.title) {
    event.preventDefault();
    elements.title.focus();
  }
});

void (async () => {
  state.origin = await storedOrigin();
  await load();
})();
