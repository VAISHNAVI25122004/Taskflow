import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  KanbanSquare,
  ListTodo,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  createTask,
  deleteTask,
  fetchTasks,
  updateTask,
  updateTaskStatus,
} from '../api/tasks.js';
import { fetchProjects } from '../api/projects.js';
import { getApiErrorMessage } from '../api/axios.js';
import {
  PRODUCTION_STAGE_OPTIONS,
  TASK_PRIORITY_OPTIONS,
  TASK_SORT_OPTIONS,
  TASK_STATUS_OPTIONS,
} from '../constants/tasks.js';
import { formatShortDate } from '../constants/projects.js';
import {
  CompletionBadge,
  OverdueBadge,
  PriorityBadge,
  StageBadge,
  StatusBadge,
} from '../components/TaskBadges.jsx';
import { TaskFormModal } from '../components/TaskFormModal.jsx';
import { Spinner } from '../components/Spinner.jsx';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  // Filters synchronized from URL (e.g. /tasks?project=<id>)
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [projectFilter, setProjectFilter] = useState(searchParams.get('project') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [priorityFilter, setPriorityFilter] = useState(searchParams.get('priority') || '');
  const [stageFilter, setStageFilter] = useState(searchParams.get('stage') || '');
  const [assigneeFilter, setAssigneeFilter] = useState(searchParams.get('assignee') || '');
  const [dueDateFilter, setDueDateFilter] = useState(searchParams.get('dueDate') || '');
  const [overdueOnly, setOverdueOnly] = useState(searchParams.get('overdue') === 'true');
  const [pendingOnly, setPendingOnly] = useState(searchParams.get('pending') === 'true');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [editingTask, setEditingTask] = useState(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchProjects({ sort: 'title' });
        setProjects(data.projects || []);
      } catch {
        setProjects([]);
      }
    })();
  }, []);

  const canCreateTask = useMemo(
    () => projects.some((p) => p.permissions?.canEdit),
    [projects]
  );

  // Build unique assignee options from authorized projects (scoped to selected project if set)
  const assigneeOptions = useMemo(() => {
    const sourceProjects = projectFilter
      ? projects.filter((p) => p.id === projectFilter)
      : projects;
    const map = new Map();
    for (const project of sourceProjects) {
      for (const member of project.members || []) {
        if (member?.user?.id && !map.has(member.user.id)) {
          map.set(member.user.id, member.user);
        }
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [projects, projectFilter]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 12, sort };
      if (search.trim()) params.q = search.trim();
      if (projectFilter) params.project = projectFilter;
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (stageFilter) params.stage = stageFilter;
      if (assigneeFilter) params.assignee = assigneeFilter;
      if (dueDateFilter) params.dueDate = dueDateFilter;
      if (overdueOnly) params.overdue = 'true';
      if (pendingOnly) params.pending = 'true';

      const data = await fetchTasks(params);
      setTasks(data.tasks || []);
      setPagination(data.pagination || { page: 1, limit: 12, total: 0, totalPages: 0 });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load tasks.'));
    } finally {
      setLoading(false);
    }
  }, [
    page,
    sort,
    search,
    projectFilter,
    statusFilter,
    priorityFilter,
    stageFilter,
    assigneeFilter,
    dueDateFilter,
    overdueOnly,
    pendingOnly,
  ]);

  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (search.trim()) nextParams.set('q', search.trim());
    if (projectFilter) nextParams.set('project', projectFilter);
    if (statusFilter) nextParams.set('status', statusFilter);
    if (priorityFilter) nextParams.set('priority', priorityFilter);
    if (stageFilter) nextParams.set('stage', stageFilter);
    if (assigneeFilter) nextParams.set('assignee', assigneeFilter);
    if (dueDateFilter) nextParams.set('dueDate', dueDateFilter);
    if (overdueOnly) nextParams.set('overdue', 'true');
    if (pendingOnly) nextParams.set('pending', 'true');
    if (sort !== 'newest') nextParams.set('sort', sort);
    if (page > 1) nextParams.set('page', String(page));
    setSearchParams(nextParams, { replace: true });
  }, [
    search,
    projectFilter,
    statusFilter,
    priorityFilter,
    stageFilter,
    assigneeFilter,
    dueDateFilter,
    overdueOnly,
    pendingOnly,
    sort,
    page,
    setSearchParams,
  ]);

  useEffect(() => {
    const timer = setTimeout(loadTasks, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadTasks, search]);

  const resetFilterPage = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditingTask(null);
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (task) => {
    setModalMode('edit');
    setEditingTask(task);
    setModalError('');
    setModalOpen(true);
  };

  const handleModalSubmit = async (payload) => {
    setModalSubmitting(true);
    setModalError('');
    try {
      if (modalMode === 'edit' && editingTask) {
        await updateTask(editingTask.id, payload);
      } else {
        await createTask(payload);
      }
      setModalOpen(false);
      await loadTasks();
    } catch (err) {
      setModalError(getApiErrorMessage(err, 'Unable to save task.'));
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleQuickStatus = async (taskId, nextStatus) => {
    setActionError('');
    try {
      await updateTaskStatus(taskId, nextStatus);
      await loadTasks();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to update task status.'));
    }
  };

  const handleDelete = async (task) => {
    if (!window.confirm(`Delete task "${task.title}"? This cannot be undone.`)) return;
    setActionError('');
    try {
      await deleteTask(task.id);
      await loadTasks();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to delete task.'));
    }
  };

  const clearFilters = () => {
    setSearch('');
    setProjectFilter('');
    setStatusFilter('');
    setPriorityFilter('');
    setStageFilter('');
    setAssigneeFilter('');
    setDueDateFilter('');
    setOverdueOnly(false);
    setPendingOnly(false);
    setSort('newest');
    setPage(1);
  };

  const hasFilters = Boolean(
    search.trim() ||
      projectFilter ||
      statusFilter ||
      priorityFilter ||
      stageFilter ||
      assigneeFilter ||
      dueDateFilter ||
      overdueOnly ||
      pendingOnly
  );

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tasks</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track, filter, prioritize, and assign tasks across your authorized projects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={projectFilter ? `/board?project=${projectFilter}` : '/board'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <KanbanSquare className="h-4 w-4" />
            Board View
          </Link>

          {canCreateTask && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      <section className="mt-6 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => resetFilterPage(setSearch)(e.target.value)}
              placeholder="Search title, details, or tag..."
              aria-label="Search tasks"
              className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setAssigneeFilter('');
              setPage(1);
            }}
            aria-label="Filter by project"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              resetFilterPage(setStatusFilter)(e.target.value);
              if (e.target.value) setPendingOnly(false);
            }}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value="">All Statuses</option>
            {TASK_STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => resetFilterPage(setPriorityFilter)(e.target.value)}
            aria-label="Filter by priority"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value="">All Priorities</option>
            {TASK_PRIORITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={assigneeFilter}
            onChange={(e) => resetFilterPage(setAssigneeFilter)(e.target.value)}
            aria-label="Filter by assignee"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value="">All Assignees</option>
            {assigneeOptions.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => resetFilterPage(setStageFilter)(e.target.value)}
            aria-label="Filter by production stage"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value="">All Stages</option>
            {PRODUCTION_STAGE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dueDateFilter}
            onChange={(e) => resetFilterPage(setDueDateFilter)(e.target.value)}
            aria-label="Filter by due date"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />

          <select
            value={sort}
            onChange={(e) => resetFilterPage(setSort)(e.target.value)}
            aria-label="Sort tasks"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            {TASK_SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                Sort: {o.label}
              </option>
            ))}
          </select>

          <div className="flex items-center justify-between gap-2 px-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => resetFilterPage(setOverdueOnly)(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Overdue only
            </label>
            {pendingOnly && (
              <button
                type="button"
                onClick={() => resetFilterPage(setPendingOnly)(false)}
                className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200 hover:bg-amber-100"
                title="Clear pending filter"
              >
                Pending ×
              </button>
            )}
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {(error || actionError) && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error || actionError}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <Spinner label="Loading tasks..." />
        </div>
      ) : tasks.length === 0 ? (
        <section className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <ListTodo className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {hasFilters ? 'No matching tasks' : 'No tasks yet'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {hasFilters
              ? 'Try adjusting or clearing your filters.'
              : canCreateTask
              ? 'Create your first task to start tracking work.'
              : 'Tasks assigned in your projects will appear here.'}
          </p>
        </section>
      ) : (
        <>
          <div className="mt-6 space-y-3">
            {tasks.map((task) => (
              <article
                key={task.id}
                className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-indigo-200 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/tasks/${task.id}`}
                      className={`text-base font-semibold hover:text-indigo-700 ${
                        task.isCompleted ? 'text-slate-500 line-through' : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </Link>
                    <PriorityBadge priority={task.priority} />
                    {task.stage && <StageBadge stage={task.stage} />}
                    {task.isCompleted && <CompletionBadge />}
                    {task.isOverdue && <OverdueBadge />}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <Link
                      to={`/projects/${task.project?.id}`}
                      className="font-medium text-indigo-600 hover:underline"
                    >
                      {task.project?.title || 'Project'}
                    </Link>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        task.isOverdue ? 'font-medium text-rose-600' : ''
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      {task.dueDate ? `Due ${formatShortDate(task.dueDate)}` : 'No due date'}
                    </span>
                  </div>

                  {task.tags?.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {task.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Assignees avatar stack */}
                  <div className="flex -space-x-2" title={task.assignedUsers.map((u) => u.name).join(', ') || 'Unassigned'}>
                    {task.assignedUsers.length === 0 ? (
                      <span className="text-xs text-slate-400">Unassigned</span>
                    ) : (
                      task.assignedUsers.slice(0, 3).map((assignee) => (
                        <span
                          key={assignee.id}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-semibold text-indigo-700 ring-2 ring-white"
                        >
                          {getInitials(assignee.name)}
                        </span>
                      ))
                    )}
                    {task.assignedUsers.length > 3 && (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-700 ring-2 ring-white">
                        +{task.assignedUsers.length - 3}
                      </span>
                    )}
                  </div>

                  {task.permissions?.canChangeStatus ? (
                    <select
                      value={task.status}
                      onChange={(e) => handleQuickStatus(task.id, e.target.value)}
                      aria-label={`Change status for ${task.title}`}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    >
                      {TASK_STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <StatusBadge status={task.status} />
                  )}

                  <div className="flex items-center gap-1">
                    {task.permissions?.canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditModal(task)}
                        title="Edit task"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-700"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                    )}
                    {task.permissions?.canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(task)}
                        title="Delete task"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <p className="text-slate-600">
                Page <span className="font-semibold text-slate-900">{pagination.page}</span> of{' '}
                <span className="font-semibold text-slate-900">{pagination.totalPages}</span> (
                {pagination.total} total tasks)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <TaskFormModal
        isOpen={modalOpen}
        mode={modalMode}
        initialTask={editingTask}
        projects={projects}
        defaultProjectId={projectFilter}
        defaultStage={stageFilter}
        submitting={modalSubmitting}
        serverError={modalError}
        onClose={() => setModalOpen(false)}
        onSubmit={handleModalSubmit}
      />
    </main>
  );
}

export default TasksPage;
