import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Clock,
  Edit3,
  FolderKanban,
  Loader2,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import {
  deleteTask,
  fetchTaskById,
  updateTask,
  updateTaskStatus,
} from '../api/tasks.js';
import { fetchProjectById } from '../api/projects.js';
import { getApiErrorMessage } from '../api/axios.js';
import { formatShortDate } from '../constants/projects.js';
import { TASK_STATUS_OPTIONS } from '../constants/tasks.js';
import {
  CompletionBadge,
  OverdueBadge,
  PriorityBadge,
  StageBadge,
  StatusBadge,
} from '../components/TaskBadges.jsx';
import { TaskFormModal } from '../components/TaskFormModal.jsx';
import { TaskComments } from '../components/TaskComments.jsx';
import { Spinner } from '../components/Spinner.jsx';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function TaskDetailsPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();

  const [task, setTask] = useState(null);
  const [parentProject, setParentProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadTask = useCallback(async () => {
    setError('');
    try {
      const data = await fetchTaskById(taskId);
      setTask(data);
      if (data?.project?.id) {
        try {
          const projectData = await fetchProjectById(data.project.id);
          setParentProject(projectData.project);
        } catch {
          setParentProject(null);
        }
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load task details.'));
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  const handleStatusChange = async (event) => {
    const nextStatus = event.target.value;
    setStatusUpdating(true);
    setActionError('');
    try {
      const updated = await updateTaskStatus(taskId, nextStatus);
      setTask(updated);
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to update task status.'));
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleEditSubmit = async (payload) => {
    setModalSubmitting(true);
    setModalError('');
    try {
      const updated = await updateTask(taskId, payload);
      setTask(updated);
      setModalOpen(false);
    } catch (err) {
      setModalError(getApiErrorMessage(err, 'Unable to update task.'));
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this task? This cannot be undone.')) return;
    setDeleting(true);
    setActionError('');
    try {
      await deleteTask(taskId);
      navigate('/tasks', { replace: true });
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to delete task.'));
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner label="Loading task details..." />
      </div>
    );
  }

  if (error || !task) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <section className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">Task Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error || 'Task not found.'}</p>
          <Link
            to="/tasks"
            className="mt-5 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Back to Tasks
          </Link>
        </section>
      </main>
    );
  }

  const { permissions } = task;

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <Link
        to="/tasks"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Tasks
      </Link>

      {actionError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge priority={task.priority} />
              <StatusBadge status={task.status} />
              {task.stage && <StageBadge stage={task.stage} />}
              {task.isCompleted && <CompletionBadge />}
              {task.isOverdue && <OverdueBadge />}
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
              {task.title}
            </h1>
            <Link
              to={`/projects/${task.project?.id}`}
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline"
            >
              <FolderKanban className="h-4 w-4" />
              {task.project?.title}
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {permissions?.canChangeStatus && (
              <select
                value={task.status}
                onChange={handleStatusChange}
                disabled={statusUpdating}
                aria-label="Update task status"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              >
                {TASK_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}

            {permissions?.canEdit && (
              <button
                type="button"
                onClick={() => {
                  setModalError('');
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </button>
            )}

            {permissions?.canDelete && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Delete
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Description
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {task.description || 'No description provided for this task.'}
              </p>
            </div>

            <div>
              <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Tag className="h-3.5 w-3.5" />
                Tags
              </h2>
              {task.tags?.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {task.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-500">No tags added.</p>
              )}
            </div>

            <div>
              <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Users className="h-3.5 w-3.5" />
                Assigned Team Members ({task.assignedUsers?.length ?? 0})
              </h2>
              {task.assignedUsers?.length ? (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {task.assignedUsers.map((member) => (
                    <li key={member.id}>
                      <Link
                        to={`/team/${member.id}`}
                        className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                          {getInitials(member.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {member.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">{member.email}</p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-slate-500">No one is assigned to this task yet.</p>
              )}
            </div>
          </div>

          <aside className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Start Date
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-slate-800">
                <Calendar className="h-4 w-4 text-slate-400" />
                {task.startDate ? formatShortDate(task.startDate) : 'Not set'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Due Date
              </p>
              <p
                className={`mt-1 inline-flex items-center gap-1.5 ${
                  task.isOverdue ? 'font-semibold text-rose-600' : 'text-slate-800'
                }`}
              >
                <Calendar className="h-4 w-4" />
                {task.dueDate ? formatShortDate(task.dueDate) : 'Not set'}
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Created By
              </p>
              <p className="mt-1 font-medium text-slate-800">{task.createdBy?.name || '—'}</p>
              <p className="text-xs text-slate-500">{task.createdBy?.email || ''}</p>
            </div>
            <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
              <p className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Created: {new Date(task.createdAt).toLocaleString()}
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Updated: {new Date(task.updatedAt).toLocaleString()}
              </p>
            </div>
          </aside>
        </div>
      </section>

      <TaskComments taskId={task.id} />

      <TaskFormModal
        isOpen={modalOpen}
        mode="edit"
        initialTask={task}
        projects={parentProject ? [parentProject] : []}
        submitting={modalSubmitting}
        serverError={modalError}
        onClose={() => setModalOpen(false)}
        onSubmit={handleEditSubmit}
      />
    </main>
  );
}

export default TaskDetailsPage;
