import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  ListTodo,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { fetchDashboardTasks } from '../../api/dashboard.js';
import { fetchProjects } from '../../api/projects.js';
import { getApiErrorMessage } from '../../api/axios.js';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import {
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_OPTIONS,
  TASK_SORT_OPTIONS,
  TASK_STATUS_LABELS,
  TASK_STATUS_OPTIONS,
} from '../../constants/tasks.js';
import {
  PROJECT_STATUS_BADGE_CLASSES,
  PROJECT_STATUS_LABELS,
  formatShortDate,
} from '../../constants/projects.js';
import {
  CompletionBadge,
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from '../TaskBadges.jsx';
import { Spinner } from '../Spinner.jsx';

export function DashboardTaskExplorer({ projects = [], refreshSignal = 0 }) {
  const [scope, setScope] = useState('assigned'); // 'assigned' | 'all'
  const [searchMode, setSearchMode] = useState('tasks'); // 'tasks' | 'projects'

  // Task filters
  const [q, setQ] = useState('');
  const debouncedQ = useDebouncedValue(q, 350);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assignee, setAssignee] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sort, setSort] = useState('deadline');
  const [page, setPage] = useState(1);

  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 6, total: 0, totalPages: 0 });
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [taskError, setTaskError] = useState('');
  const taskReqIdRef = useRef(0);

  // Backend-backed project search
  const [projectQuery, setProjectQuery] = useState('');
  const debouncedProjectQuery = useDebouncedValue(projectQuery, 350);
  const [projectResults, setProjectResults] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [projectError, setProjectError] = useState('');
  const projectReqIdRef = useRef(0);

  const assigneeOptions = useMemo(() => {
    const source = projectId ? projects.filter((p) => p.id === projectId) : projects;
    const map = new Map();
    for (const p of source) {
      for (const member of p.members || []) {
        if (member?.user?.id && !map.has(member.user.id)) {
          map.set(member.user.id, member.user);
        }
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [projects, projectId]);

  const loadTasks = useCallback(async () => {
    const reqId = ++taskReqIdRef.current;
    setLoadingTasks(true);
    setTaskError('');
    try {
      const params = { scope, page, limit: 6, sort };
      if (debouncedQ.trim()) params.q = debouncedQ.trim();
      if (status) params.status = status;
      if (priority) params.priority = priority;
      if (projectId) params.project = projectId;
      if (scope === 'all' && assignee) params.assignee = assignee;
      if (dueDate) params.dueDate = dueDate;
      if (overdueOnly) params.overdue = 'true';

      const data = await fetchDashboardTasks(params);
      if (reqId !== taskReqIdRef.current) return;
      setTasks(data.tasks || []);
      setPagination(data.pagination || { page: 1, limit: 6, total: 0, totalPages: 0 });
    } catch (err) {
      if (reqId !== taskReqIdRef.current) return;
      setTaskError(getApiErrorMessage(err, 'Unable to load dashboard tasks.'));
    } finally {
      if (reqId === taskReqIdRef.current) {
        setLoadingTasks(false);
      }
    }
  }, [scope, page, sort, debouncedQ, status, priority, projectId, assignee, dueDate, overdueOnly]);

  const loadProjectSearch = useCallback(async () => {
    const reqId = ++projectReqIdRef.current;
    setLoadingProjects(true);
    setProjectError('');
    try {
      const params = { sort: 'newest' };
      if (debouncedProjectQuery.trim()) params.q = debouncedProjectQuery.trim();
      const data = await fetchProjects(params);
      if (reqId !== projectReqIdRef.current) return;
      setProjectResults(data.projects || []);
    } catch (err) {
      if (reqId !== projectReqIdRef.current) return;
      setProjectError(getApiErrorMessage(err, 'Unable to search projects.'));
    } finally {
      if (reqId === projectReqIdRef.current) {
        setLoadingProjects(false);
      }
    }
  }, [debouncedProjectQuery]);

  useEffect(() => {
    if (searchMode !== 'tasks') return;
    loadTasks();
  }, [searchMode, loadTasks, refreshSignal]);

  useEffect(() => {
    if (searchMode !== 'projects') return;
    loadProjectSearch();
  }, [searchMode, loadProjectSearch, refreshSignal]);

  // Build visible active filter chips for tasks
  const activeTaskChips = useMemo(() => {
    const chips = [];
    if (q.trim()) {
      chips.push({ key: 'q', label: `Search: "${q.trim()}"`, clear: () => { setQ(''); setPage(1); } });
    }
    if (projectId) {
      const name = projects.find((p) => p.id === projectId)?.title || 'Selected project';
      chips.push({
        key: 'project',
        label: `Project: ${name}`,
        clear: () => { setProjectId(''); setAssignee(''); setPage(1); },
      });
    }
    if (status) {
      chips.push({
        key: 'status',
        label: `Status: ${TASK_STATUS_LABELS[status] || status}`,
        clear: () => { setStatus(''); setPage(1); },
      });
    }
    if (priority) {
      chips.push({
        key: 'priority',
        label: `Priority: ${TASK_PRIORITY_LABELS[priority] || priority}`,
        clear: () => { setPriority(''); setPage(1); },
      });
    }
    if (scope === 'all' && assignee) {
      const name = assigneeOptions.find((u) => u.id === assignee)?.name || 'Member';
      chips.push({
        key: 'assignee',
        label: `Assignee: ${name}`,
        clear: () => { setAssignee(''); setPage(1); },
      });
    }
    if (dueDate) {
      chips.push({
        key: 'dueDate',
        label: `Due: ${dueDate}`,
        clear: () => { setDueDate(''); setPage(1); },
      });
    }
    if (overdueOnly) {
      chips.push({
        key: 'overdue',
        label: 'Overdue only',
        clear: () => { setOverdueOnly(false); setPage(1); },
      });
    }
    if (sort !== 'deadline') {
      const sortLabel = TASK_SORT_OPTIONS.find((s) => s.value === sort)?.label || sort;
      chips.push({
        key: 'sort',
        label: `Sort: ${sortLabel}`,
        clear: () => { setSort('deadline'); setPage(1); },
      });
    }
    return chips;
  }, [q, projectId, projects, status, priority, scope, assignee, assigneeOptions, dueDate, overdueOnly, sort]);

  const hasTaskFilters = activeTaskChips.length > 0;
  const isSearchPending = q !== debouncedQ;
  const isProjectSearchPending = projectQuery !== debouncedProjectQuery;

  const resetTaskFilters = () => {
    setQ('');
    setStatus('');
    setPriority('');
    setProjectId('');
    setAssignee('');
    setDueDate('');
    setOverdueOnly(false);
    setSort('deadline');
    setPage(1);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {searchMode === 'tasks'
              ? scope === 'assigned'
                ? 'My Assigned Tasks'
                : 'Global Task Search'
              : 'Project Search'}
          </h2>
          <p className="text-xs text-slate-500">
            Powered by backend MongoDB queries with debounced search, filters, sorting, and
            pagination
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setSearchMode('tasks');
                setScope('assigned');
                setAssignee('');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                searchMode === 'tasks' && scope === 'assigned'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Tasks
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchMode('tasks');
                setScope('all');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                searchMode === 'tasks' && scope === 'all'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Tasks
            </button>
            <button
              type="button"
              onClick={() => setSearchMode('projects')}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                searchMode === 'projects'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Projects
            </button>
          </div>
        </div>
      </div>

      {searchMode === 'tasks' ? (
        <>
          <div className="mt-4 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search tasks or tags..."
                  aria-label="Global task search"
                  className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => {
                      setQ('');
                      setPage(1);
                    }}
                    aria-label="Clear task search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <select
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setAssignee('');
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
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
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
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value);
                  setPage(1);
                }}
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

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={assignee}
                disabled={scope === 'assigned'}
                onChange={(e) => {
                  setAssignee(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by assignee"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">
                  {scope === 'assigned' ? 'Assigned to: Me' : 'All Assignees'}
                </option>
                {scope === 'all' &&
                  assigneeOptions.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </select>

              <input
                type="date"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by due date"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />

              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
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
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={overdueOnly}
                    onChange={(e) => {
                      setOverdueOnly(e.target.checked);
                      setPage(1);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Overdue only
                </label>

                {isSearchPending && (
                  <span className="text-[11px] font-medium text-indigo-600">Typing…</span>
                )}
              </div>
            </div>

            {/* Active filter chips & Clear all */}
            {hasTaskFilters && (
              <div
                className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2"
                aria-label="Active filters"
              >
                <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                  Active ({activeTaskChips.length}):
                </span>
                {activeTaskChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.clear}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-indigo-800 shadow-2xs ring-1 ring-inset ring-indigo-200 transition-colors hover:bg-indigo-100"
                  >
                    <span>{chip.label}</span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetTaskFilters}
                  className="ml-auto text-xs font-semibold text-indigo-700 underline-offset-2 hover:text-indigo-900 hover:underline"
                >
                  Clear all filters
                </button>
              </div>
            )}
          </div>

          {taskError && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {taskError}
              </span>
              <button
                type="button"
                onClick={loadTasks}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}

          {loadingTasks ? (
            <div className="flex justify-center py-10">
              <Spinner label="Loading tasks..." />
            </div>
          ) : tasks.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
              <ListTodo className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                {hasTaskFilters
                  ? 'No tasks match your filters'
                  : scope === 'assigned'
                  ? 'No tasks assigned to you yet'
                  : 'No tasks available yet'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {hasTaskFilters
                  ? 'Try adjusting or clearing your search and filters.'
                  : 'Tasks across your authorized projects will appear here.'}
              </p>
              {hasTaskFilters && (
                <button
                  type="button"
                  onClick={resetTaskFilters}
                  className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <>
              <ul className="mt-4 divide-y divide-slate-100">
                {tasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/tasks/${task.id}`}
                          className={`truncate text-sm font-semibold hover:text-indigo-700 ${
                            task.isCompleted ? 'text-slate-500 line-through' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </Link>
                        {task.isCompleted && <CompletionBadge />}
                        {task.isOverdue && <OverdueBadge />}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        {task.project && (
                          <Link
                            to={`/projects/${task.project.id}`}
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            {task.project.title}
                          </Link>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 ${
                            task.isOverdue ? 'font-medium text-rose-600' : ''
                          }`}
                        >
                          <Calendar className="h-3 w-3" />
                          {task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} />
                    </div>
                  </li>
                ))}
              </ul>

              {pagination.totalPages > 1 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <span>
                    Page <strong className="text-slate-900">{pagination.page}</strong> of{' '}
                    <strong className="text-slate-900">{pagination.totalPages}</strong> (
                    {pagination.total} tasks)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={projectQuery}
                onChange={(e) => setProjectQuery(e.target.value)}
                placeholder="Search projects by title or description..."
                aria-label="Global project search"
                className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
              {projectQuery && (
                <button
                  type="button"
                  onClick={() => setProjectQuery('')}
                  aria-label="Clear project search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {isProjectSearchPending && (
              <span className="text-[11px] font-medium text-indigo-600">Typing…</span>
            )}
            {projectQuery.trim() && (
              <button
                type="button"
                onClick={() => setProjectQuery('')}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Clear search
              </button>
            )}
          </div>

          {projectError && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              <span>{projectError}</span>
              <button
                type="button"
                onClick={loadProjectSearch}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}

          {loadingProjects ? (
            <div className="flex justify-center py-10">
              <Spinner label="Searching projects..." />
            </div>
          ) : projectResults.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
              <FolderKanban className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">No matching projects found</p>
              {projectQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setProjectQuery('')}
                  className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {projectResults.slice(0, 8).map((project) => (
                <li
                  key={project.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/projects/${project.id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-indigo-700"
                    >
                      {project.title}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {project.description || 'No description'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                        PROJECT_STATUS_BADGE_CLASSES[project.status] ||
                        'bg-slate-100 text-slate-700 ring-slate-200'
                      }`}
                    >
                      {PROJECT_STATUS_LABELS[project.status] || project.status}
                    </span>
                    <span className="w-10 text-right text-xs font-semibold text-indigo-700">
                      {project.progress}%
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export default DashboardTaskExplorer;
