import { useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import {
  PROJECT_CATEGORIES,
  PROJECT_CATEGORY_OPTIONS,
  PROJECT_STATUSES,
  PROJECT_STATUS_OPTIONS,
  toDateInputValue,
} from '../constants/projects.js';

const IMAGE_URL_REGEX = /^(https?:\/\/|\/)/i;

export function ProjectForm({
  initialValues = null,
  submitLabel = 'Save Project',
  submitting = false,
  serverError = '',
  onSubmit,
  onCancel,
}) {
  const [form, setForm] = useState({
    title: initialValues?.title || '',
    description: initialValues?.description || '',
    category: initialValues?.category || PROJECT_CATEGORIES.GENERAL_BUSINESS,
    status: initialValues?.status || PROJECT_STATUSES.PLANNING,
    startDate: toDateInputValue(initialValues?.startDate) || new Date().toISOString().slice(0, 10),
    deadline: toDateInputValue(initialValues?.deadline) || '',
    coverImage: initialValues?.coverImage || '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [previewFailed, setPreviewFailed] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    if (name === 'coverImage') setPreviewFailed(false);
  };

  const validate = () => {
    const errors = {};
    if (form.title.trim().length < 2) {
      errors.title = 'Project title must be at least 2 characters.';
    } else if (form.title.trim().length > 150) {
      errors.title = 'Project title cannot exceed 150 characters.';
    }
    if (form.description.trim().length > 2000) {
      errors.description = 'Description cannot exceed 2000 characters.';
    }
    if (!form.startDate) {
      errors.startDate = 'Start date is required.';
    }
    if (form.startDate && form.deadline && form.deadline < form.startDate) {
      errors.deadline = 'Deadline must be on or after the start date.';
    }
    const imageUrl = form.coverImage.trim();
    if (imageUrl && !IMAGE_URL_REGEX.test(imageUrl)) {
      errors.coverImage = 'Cover image must be a valid HTTP(S) URL or relative path.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    await onSubmit({
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      status: form.status,
      startDate: form.startDate,
      deadline: form.deadline || null,
      coverImage: form.coverImage.trim(),
    });
  };

  const inputClass = (hasError) =>
    `block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 ${
      hasError
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
    }`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <div>
        <label htmlFor="title" className="mb-1.5 block text-sm font-medium text-slate-700">
          Project title <span className="text-rose-500">*</span>
        </label>
        <input
          id="title"
          name="title"
          type="text"
          value={form.title}
          onChange={handleChange}
          disabled={submitting}
          placeholder="e.g. Monsoon Documentary Post-Production"
          className={inputClass(Boolean(fieldErrors.title))}
        />
        {fieldErrors.title && <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.title}</p>}
      </div>

      <div>
        <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-slate-700">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          value={form.description}
          onChange={handleChange}
          disabled={submitting}
          placeholder="Outline project scope, deliverables, and goals..."
          className={inputClass(Boolean(fieldErrors.description))}
        />
        {fieldErrors.description && (
          <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.description}</p>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="category" className="mb-1.5 block text-sm font-medium text-slate-700">
            Category
          </label>
          <select
            id="category"
            name="category"
            value={form.category}
            onChange={handleChange}
            disabled={submitting}
            className={inputClass(false)}
          >
            {PROJECT_CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="status" className="mb-1.5 block text-sm font-medium text-slate-700">
            Status
          </label>
          <select
            id="status"
            name="status"
            value={form.status}
            onChange={handleChange}
            disabled={submitting}
            className={inputClass(false)}
          >
            {PROJECT_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="startDate" className="mb-1.5 block text-sm font-medium text-slate-700">
            Start date <span className="text-rose-500">*</span>
          </label>
          <input
            id="startDate"
            name="startDate"
            type="date"
            value={form.startDate}
            onChange={handleChange}
            disabled={submitting}
            className={inputClass(Boolean(fieldErrors.startDate))}
          />
          {fieldErrors.startDate && (
            <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.startDate}</p>
          )}
        </div>

        <div>
          <label htmlFor="deadline" className="mb-1.5 block text-sm font-medium text-slate-700">
            Deadline
          </label>
          <input
            id="deadline"
            name="deadline"
            type="date"
            value={form.deadline}
            onChange={handleChange}
            disabled={submitting}
            className={inputClass(Boolean(fieldErrors.deadline))}
          />
          {fieldErrors.deadline && (
            <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.deadline}</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="coverImage" className="mb-1.5 block text-sm font-medium text-slate-700">
          Cover image URL
        </label>
        <input
          id="coverImage"
          name="coverImage"
          type="url"
          value={form.coverImage}
          onChange={handleChange}
          disabled={submitting}
          placeholder="https://images.unsplash.com/..."
          className={inputClass(Boolean(fieldErrors.coverImage))}
        />
        {fieldErrors.coverImage && (
          <p className="mt-1.5 text-xs text-rose-600">{fieldErrors.coverImage}</p>
        )}
        {form.coverImage.trim() && IMAGE_URL_REGEX.test(form.coverImage.trim()) && !previewFailed && (
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
            <img
              src={form.coverImage.trim()}
              alt="Cover preview"
              onError={() => setPreviewFailed(true)}
              className="h-40 w-full object-cover"
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}

export default ProjectForm;
