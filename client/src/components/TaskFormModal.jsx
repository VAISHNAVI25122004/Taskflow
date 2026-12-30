import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import {
  PRODUCTION_STAGE_OPTIONS,
  TASK_PRIORITIES,
  TASK_PRIORITY_OPTIONS,
  TASK_STATUSES,
  TASK_STATUS_OPTIONS,
} from '../constants/tasks.js';
import { toDateInputValue } from '../constants/projects.js';
import { AssigneeSelector } from './AssigneeSelector.jsx';
import { TagInput } from './TagInput.jsx';

export function TaskFormModal({
  isOpen,
  mode = 'create',
  initialTask = null,
  projects = [],
  defaultProjectId = '',
  defaultStage = '',
  submitting = false,
  serverError = '',
  onClose,
  onSubmit,
}) {
  const isEdit = mode === 'edit';
  const canManageAllFields = !isEdit || initialTask?.permissions?.canManageAllFields !== false;

  const manageableProjects = useMemo(
    () => projects.filter((p) => p.permissions?.canEdit),
    [projects]
  );

  const [form, setForm] = useState({
    title: '',
    description: '',
    project: '',
    priority: TASK_PRIORITIES.MEDIUM,
    status: TASK_STATUSES.TODO,
    stage: '',
    startDate: '',
    dueDate: '',
    assignedUsers: [],
    tags: [],
  });
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;

    if (isEdit && initialTask) {
      setForm({
        title: initialTask.title || '',
        description: initialTask.description || '',
        project: initialTask.project?.id || '',
        priority: initialTask.priority || TASK_PRIORITIES.MEDIUM,
        status: initialTask.status || TASK_STATUSES.TODO,
        stage: initialTask.stage || '',
        startDate: toDateInputValue(initialTask.startDate),
        dueDate: toDateInputValue(initialTask.dueDate),
        assignedUsers: (initialTask.assignedUsers || []).map((u) => u.id),
        tags: initialTask.tags || [],
      });
    } else {
      const initialProj =
        defaultProjectId && manageableProjects.some((p) => p.id === defaultProjectId)
          ? defaultProjectId
          : manageableProjects[0]?.id || '';
      setForm({
        title: '',
        description: '',
        project: initialProj,
        priority: TASK_PRIORITIES.MEDIUM,
        status: TASK_STATUSES.TODO,
        stage: defaultStage || '',
        startDate: '',
        dueDate: '',
        assignedUsers: [],
        tags: [],
      });
    }
    setFieldErrors({});
  }, [isOpen, isEdit, initialTask, defaultProjectId, defaultStage, manageableProjects]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === form.project) || null,
    [projects, form.project]
  );

  if (!isOpen) return null;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'project' ? { assignedUsers: [] } : {}),
    }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const errors = {};
    if (canManageAllFields) {
      if (form.title.trim().length < 2) {
        errors.title = 'Task title must be at least 2 characters.';
      } else if (form.title.trim().length > 200) {
        errors.title = 'Task title cannot exceed 200 characters.';
      }
      if (!isEdit && !form.project) {
        errors.project = 'Please select a project.';
      }
      if (form.startDate && form.dueDate && form.dueDate < form.startDate) {
        errors.dueDate = 'Due date must be on or after the start date.';
      }
    }
    if (form.description.trim().length > 5000) {
      errors.description = 'Description cannot exceed 5000 characters.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    const payload = canManageAllFields
      ? {
          title: form.title.trim(),
          description: form.description.trim(),
          ...(isEdit ? {} : { project: form.project }),
          priority: form.priority,
          status: form.status,
          stage: form.stage || null,
          startDate: form.startDate || null,
          dueDate: form.dueDate || null,
          assignedUsers: form.assignedUsers,
          tags: form.tags,
        }
      : {
          description: form.description.trim(),
          status: form.status,
          tags: form.tags,
        };

    await onSubmit(payload);
  };

  const inputClass = (hasError) =>
    `block w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 ${
      hasError
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="task-modal-title" className="text-lg font-semibold text-slate-900">
              {isEdit ? 'Edit Task' : 'Create Task'}
            </h2>
            {!canManageAllFields && (
              <p className="text-xs text-slate-500">
                As a Team Member, you can update status, description, and tags.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {!isEdit && (
            <div>
              <label htmlFor="task-project" className="mb-1 block text-sm font-medium text-slate-700">
                Project <span className="text-rose-500">*</span>
              </label>
              <select
                id="task-project"
                name="project"
                value={form.project}
                onChange={handleChange}
                disabled={submitting}
                className={inputClass(Boolean(fieldErrors.project))}
              >
                <option value="">Select a project...</option>
                {manageableProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </select>
              {fieldErrors.project && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.project}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="mb-1 block text-sm font-medium text-slate-700">
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              id="task-title"
              name="title"
              type="text"
              value={form.title}
              onChange={handleChange}
              disabled={submitting || !canManageAllFields}
              placeholder="e.g. Color grade Episode 1 trailer"
              className={inputClass(Boolean(fieldErrors.title))}
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="task-description"
              name="description"
              rows={3}
              value={form.description}
              onChange={handleChange}
              disabled={submitting}
              placeholder="Add acceptance criteria, links, or notes..."
              className={inputClass(Boolean(fieldErrors.description))}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="task-priority"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Priority
              </label>
              <select
                id="task-priority"
                name="priority"
                value={form.priority}
                onChange={handleChange}
                disabled={submitting || !canManageAllFields}
                className={inputClass(false)}
              >
                {TASK_PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-status" className="mb-1 block text-sm font-medium text-slate-700">
                Status
              </label>
              <select
                id="task-status"
                name="status"
                value={form.status}
                onChange={handleChange}
                disabled={submitting}
                className={inputClass(false)}
              >
                {TASK_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-stage" className="mb-1 block text-sm font-medium text-slate-700">
                Stage
              </label>
              <select
                id="task-stage"
                name="stage"
                value={form.stage}
                onChange={handleChange}
                disabled={submitting || !canManageAllFields}
                className={inputClass(false)}
              >
                <option value="">None</option>
                {PRODUCTION_STAGE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-startDate"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Start date
              </label>
              <input
                id="task-startDate"
                name="startDate"
                type="date"
                value={form.startDate}
                onChange={handleChange}
                disabled={submitting || !canManageAllFields}
                className={inputClass(false)}
              />
            </div>

            <div>
              <label
                htmlFor="task-dueDate"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Due date
              </label>
              <input
                id="task-dueDate"
                name="dueDate"
                type="date"
                value={form.dueDate}
                onChange={handleChange}
                disabled={submitting || !canManageAllFields}
                className={inputClass(Boolean(fieldErrors.dueDate))}
              />
              {fieldErrors.dueDate && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.dueDate}</p>
              )}
            </div>
          </div>

          {canManageAllFields && (
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-700">
                Assign team members ({form.assignedUsers.length} selected)
              </span>
              <AssigneeSelector
                members={activeProject?.members || []}
                selectedIds={form.assignedUsers}
                onChange={(ids) => setForm((prev) => ({ ...prev, assignedUsers: ids }))}
                disabled={submitting}
              />
            </div>
          )}

          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700">Tags</span>
            <TagInput
              tags={form.tags}
              onChange={(tags) => setForm((prev) => ({ ...prev, tags }))}
              disabled={submitting}
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 disabled:opacity-70"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default TaskFormModal;
