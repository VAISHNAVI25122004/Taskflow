import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  AlertCircle,
  CheckCircle2,
  ListTodo,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { createTask, fetchTasks, updateTaskStatus } from '../api/tasks.js';
import { fetchProjects } from '../api/projects.js';
import { getApiErrorMessage } from '../api/axios.js';
import {
  TASK_PRIORITY_OPTIONS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
} from '../constants/tasks.js';
import { KanbanColumn } from '../components/kanban/KanbanColumn.jsx';
import { KanbanCardView } from '../components/kanban/KanbanCard.jsx';
import { KanbanSkeleton } from '../components/kanban/KanbanSkeleton.jsx';
import { TaskFormModal } from '../components/TaskFormModal.jsx';

const BOARD_COLUMNS = Object.freeze([
  { id: TASK_STATUSES.TODO, title: 'To Do', dotClass: 'bg-slate-400' },
  { id: TASK_STATUSES.IN_PROGRESS, title: 'In Progress', dotClass: 'bg-indigo-500' },
  { id: TASK_STATUSES.IN_REVIEW, title: 'In Review', dotClass: 'bg-amber-500' },
  { id: TASK_STATUSES.DONE, title: 'Done', dotClass: 'bg-emerald-500' },
]);

const VALID_COLUMN_IDS = new Set(BOARD_COLUMNS.map((col) => col.id));

function columnCollisionDetection(args) {
  const pointerHits = pointerWithin(args);
  if (pointerHits.length > 0) return pointerHits;
  return rectIntersection(args);
}

function deriveTaskFlags(task, nextStatus) {
  const isCompleted = nextStatus === TASK_STATUSES.DONE;
  const dueDate = task.dueDate ? new Date(task.dueDate) : null;
  const isOverdue = Boolean(dueDate && !isCompleted && dueDate < new Date());
  return { status: nextStatus, isCompleted, isOverdue };
}

export function KanbanBoardPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [totalTasks, setTotalTasks] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [projectFilter, setProjectFilter] = useState(searchParams.get('project') || '');
  const [assigneeFilter, setAssigneeFilter] = useState(searchParams.get('assignee') || '');
  const [priorityFilter, setPriorityFilter] = useState(searchParams.get('priority') || '');
  const [search, setSearch] = useState(searchParams.get('q') || '');

  const [activeTask, setActiveTask] = useState(null);
  const [pendingTaskIds, setPendingTaskIds] = useState(() => new Set());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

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

  const loadBoardTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { limit: 100, sort: 'priority' };
      if (projectFilter) params.project = projectFilter;
      if (assigneeFilter) params.assignee = assigneeFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (search.trim()) params.q = search.trim();

      const data = await fetchTasks(params);
      setTasks(data.tasks || []);
      setTotalTasks(data.pagination?.total ?? (data.tasks?.length || 0));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load Kanban board tasks.'));
    } finally {
      setLoading(false);
    }
  }, [projectFilter, assigneeFilter, priorityFilter, search]);

  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (projectFilter) nextParams.set('project', projectFilter);
    if (assigneeFilter) nextParams.set('assignee', assigneeFilter);
    if (priorityFilter) nextParams.set('priority', priorityFilter);
    if (search.trim()) nextParams.set('q', search.trim());
    setSearchParams(nextParams, { replace: true });
  }, [projectFilter, assigneeFilter, priorityFilter, search, setSearchParams]);

  useEffect(() => {
    const timer = setTimeout(loadBoardTasks, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadBoardTasks, search]);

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

  const canCreateTask = useMemo(
    () => projects.some((p) => p.permissions?.canEdit),
    [projects]
  );

  const tasksByColumn = useMemo(() => {
    const grouped = {
      [TASK_STATUSES.TODO]: [],
      [TASK_STATUSES.IN_PROGRESS]: [],
      [TASK_STATUSES.IN_REVIEW]: [],
      [TASK_STATUSES.DONE]: [],
    };
    for (const task of tasks) {
      if (grouped[task.status]) {
        grouped[task.status].push(task);
      }
    }
    return grouped;
  }, [tasks]);

  const handleDragStart = (event) => {
    const dragged = tasks.find((t) => t.id === event.active.id);
    if (dragged) setActiveTask(dragged);
  };

  const handleDragCancel = () => {
    setActiveTask(null);
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    setActiveTask(null);

    if (!over) return;

    const taskId = active.id;
    const destinationStatus = over.id;

    if (!VALID_COLUMN_IDS.has(destinationStatus)) return;

    const movedTask = tasks.find((t) => t.id === taskId);
    if (!movedTask) return;

    const sourceStatus = movedTask.status;
    if (sourceStatus === destinationStatus) return;

    if (pendingTaskIds.has(taskId)) return;

    if (!movedTask.permissions?.canChangeStatus) {
      showToast('error', 'You do not have permission to move this task.');
      return;
    }

    // Snapshot the specific task before optimistic update for targeted rollback on failure.
    const previousTask = movedTask;

    // 1. Optimistically update the board UI.
    setTasks((current) =>
      current.map((item) =>
        item.id === taskId
          ? { ...item, ...deriveTaskFlags(item, destinationStatus) }
          : item
      )
    );
    setPendingTaskIds((prev) => new Set(prev).add(taskId));

    try {
      // 2. Persist status change via the authoritative backend API.
      const updatedTask = await updateTaskStatus(taskId, destinationStatus);

      // 3. Sync card with exact DB response (timestamps, flags, permissions).
      setTasks((current) =>
        current.map((item) => (item.id === taskId ? updatedTask : item))
      );

      showToast(
        'success',
        `Moved "${updatedTask.title}" to ${TASK_STATUS_LABELS[destinationStatus] || destinationStatus}.`
      );
    } catch (err) {
      // 4. Roll back only the failed task if API or permission check fails.
      setTasks((current) =>
        current.map((item) => (item.id === taskId ? previousTask : item))
      );
      showToast(
        'error',
        getApiErrorMessage(err, 'Failed to move task. Changes have been reverted.')
      );
    } finally {
      setPendingTaskIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  };

  const handleCreateTask = async (payload) => {
    setCreating(true);
    setCreateError('');
    try {
      await createTask(payload);
      setCreateOpen(false);
      await loadBoardTasks();
      showToast('success', 'Task created and added to the board.');
    } catch (err) {
      setCreateError(getApiErrorMessage(err, 'Unable to create task.'));
    } finally {
      setCreating(false);
    }
  };

  const hasFilters = Boolean(projectFilter || assigneeFilter || priorityFilter || search.trim());

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Kanban Board</h1>
          <p className="mt-1 text-sm text-slate-600">
            Drag tasks between columns to update status directly in MongoDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={projectFilter ? `/tasks?project=${projectFilter}` : '/tasks'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ListTodo className="h-4 w-4" />
            List View
          </Link>

          <button
            type="button"
            onClick={loadBoardTasks}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {canCreateTask && (
            <button
              type="button"
              onClick={() => {
                setCreateError('');
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      <section className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search board tasks"
            className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <select
          value={projectFilter}
          onChange={(e) => {
            setProjectFilter(e.target.value);
            setAssigneeFilter('');
          }}
          aria-label="Filter board by project"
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
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          aria-label="Filter board by assignee"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        >
          <option value="">All Assignees</option>
          {assigneeOptions.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter board by priority"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value="">All Priorities</option>
            {TASK_PRIORITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setProjectFilter('');
                setAssigneeFilter('');
                setPriorityFilter('');
                setSearch('');
              }}
              className="shrink-0 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              Reset
            </button>
          )}
        </div>
      </section>

      {totalTasks > 100 && (
        <p className="mt-3 text-xs text-amber-700">
          Showing the first 100 of {totalTasks} tasks. Filter by project, assignee, or priority to
          narrow results.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-6">
        {loading ? (
          <KanbanSkeleton />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={columnCollisionDetection}
            onDragStart={handleDragStart}
            onDragCancel={handleDragCancel}
            onDragEnd={handleDragEnd}
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {BOARD_COLUMNS.map((column) => (
                <KanbanColumn
                  key={column.id}
                  column={column}
                  tasks={tasksByColumn[column.id] || []}
                  showProject={!projectFilter}
                  pendingTaskIds={pendingTaskIds}
                />
              ))}
            </div>

            <DragOverlay dropAnimation={{ duration: 180, easing: 'ease-out' }}>
              {activeTask ? (
                <KanbanCardView
                  task={activeTask}
                  showProject={!projectFilter}
                  isOverlay
                />
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </div>

      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="opacity-60 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <TaskFormModal
        isOpen={createOpen}
        mode="create"
        projects={projects}
        defaultProjectId={projectFilter}
        submitting={creating}
        serverError={createError}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateTask}
      />
    </main>
  );
}

export default KanbanBoardPage;
