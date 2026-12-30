import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Clapperboard,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { createProject, fetchProjectTemplates } from '../api/projects.js';
import { getApiErrorMessage } from '../api/axios.js';
import {
  PRODUCTION_STAGE_LABELS,
  PRODUCTION_STAGE_OPTIONS,
  TASK_PRIORITIES,
  TASK_PRIORITY_OPTIONS,
} from '../constants/tasks.js';
import { ProjectForm } from '../components/ProjectForm.jsx';
import { useToast } from '../components/ui/ToastProvider.jsx';

export function CreateProjectPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [templates, setTemplates] = useState([]);
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('');
  const [stageTasks, setStageTasks] = useState([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskStage, setNewTaskStage] = useState('PRE_PRODUCTION');
  const [newTaskPriority, setNewTaskPriority] = useState(TASK_PRIORITIES.MEDIUM);

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchProjectTemplates();
        setTemplates(data.templates || []);
      } catch {
        setTemplates([]);
      }
    })();
  }, []);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.key === selectedTemplateKey) || null,
    [templates, selectedTemplateKey]
  );

  const handleSelectTemplate = (key) => {
    setSelectedTemplateKey(key);
    const tpl = templates.find((t) => t.key === key);
    if (!tpl) {
      setStageTasks([]);
      return;
    }
    setStageTasks(
      tpl.suggestedTasks.map((task, idx) => ({
        uid: `${key}-${idx}`,
        enabled: true,
        title: task.title,
        description: task.description || '',
        stage: task.stage,
        priority: task.priority || TASK_PRIORITIES.MEDIUM,
        tags: task.tags || [],
      }))
    );
  };

  const toggleTask = (uid) => {
    setStageTasks((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, enabled: !item.enabled } : item))
    );
  };

  const updateTaskField = (uid, field, value) => {
    setStageTasks((prev) =>
      prev.map((item) => (item.uid === uid ? { ...item, [field]: value } : item))
    );
  };

  const removeCustomTask = (uid) => {
    setStageTasks((prev) => prev.filter((item) => item.uid !== uid));
  };

  const handleAddCustomStageTask = () => {
    const title = newTaskTitle.trim();
    if (title.length < 2) return;
    setStageTasks((prev) => [
      ...prev,
      {
        uid: `custom-${Date.now()}`,
        enabled: true,
        title,
        description: '',
        stage: newTaskStage,
        priority: newTaskPriority,
        tags: [newTaskStage.toLowerCase().replace(/_/g, '-')],
      },
    ]);
    setNewTaskTitle('');
  };

  const enabledTasks = useMemo(
    () => stageTasks.filter((t) => t.enabled && t.title.trim().length >= 2),
    [stageTasks]
  );

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setServerError('');
    try {
      const requestBody = {
        ...payload,
        ...(selectedTemplateKey ? { templateKey: selectedTemplateKey } : {}),
        ...(enabledTasks.length > 0
          ? {
              stageTasks: enabledTasks.map((t) => ({
                title: t.title.trim(),
                description: t.description,
                stage: t.stage,
                priority: t.priority,
                tags: t.tags,
              })),
            }
          : {}),
      };

      const project = await createProject(requestBody);
      toast.success(
        enabledTasks.length > 0
          ? `Project created with ${enabledTasks.length} production tasks.`
          : 'Project created successfully.'
      );
      navigate(`/projects/${project.id}`, { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Unable to create project.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Projects
      </Link>

      {/* Ready-made Creative Production Template Picker */}
      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Start from a Creative Production Template
            </h2>
            <p className="text-xs text-slate-500">
              Optional: seed real tasks across Pre-production, Production, Post-production, and
              Distribution. You can customize every task before creating.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            onClick={() => handleSelectTemplate('')}
            className={`rounded-xl border p-4 text-left transition-all ${
              selectedTemplateKey === ''
                ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-200'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <p className="text-sm font-semibold text-slate-900">Blank Project</p>
            <p className="mt-1 text-xs text-slate-500">Start empty and add tasks manually later.</p>
          </button>

          {templates.map((tpl) => {
            const active = selectedTemplateKey === tpl.key;
            return (
              <button
                key={tpl.key}
                type="button"
                onClick={() => handleSelectTemplate(tpl.key)}
                className={`rounded-xl border p-4 text-left transition-all ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-200'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Clapperboard className="h-4 w-4 text-indigo-600" />
                    {tpl.name}
                  </p>
                  {active && <Check className="h-4 w-4 shrink-0 text-indigo-600" />}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{tpl.description}</p>
                <p className="mt-2 text-[11px] font-medium text-indigo-700">
                  {tpl.suggestedTasks.length} suggested tasks
                </p>
              </button>
            );
          })}
        </div>

        {/* Editable stage-wise tasks preview */}
        {stageTasks.length > 0 && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <p className="text-sm font-semibold text-slate-900">
                Customize Suggested Stage Tasks ({enabledTasks.length} selected)
              </p>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {PRODUCTION_STAGE_OPTIONS.map((stage) => {
                const items = stageTasks.filter((t) => t.stage === stage.value);
                if (!items.length) return null;
                return (
                  <div
                    key={stage.value}
                    className="rounded-xl border border-slate-200 bg-white p-3.5"
                  >
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                      {stage.label} ({items.filter((i) => i.enabled).length}/{items.length})
                    </h3>
                    <ul className="mt-2.5 space-y-2">
                      {items.map((item) => (
                        <li key={item.uid} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={item.enabled}
                            onChange={() => toggleTask(item.uid)}
                            aria-label={`Include ${item.title}`}
                            className="h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600"
                          />
                          <input
                            type="text"
                            value={item.title}
                            disabled={!item.enabled}
                            onChange={(e) => updateTaskField(item.uid, 'title', e.target.value)}
                            className="min-w-0 flex-1 rounded border border-transparent px-1.5 py-0.5 text-xs text-slate-800 hover:border-slate-200 focus:border-indigo-400 focus:outline-none disabled:text-slate-400 disabled:line-through"
                          />
                          <select
                            value={item.priority}
                            disabled={!item.enabled}
                            onChange={(e) => updateTaskField(item.uid, 'priority', e.target.value)}
                            aria-label={`Priority for ${item.title}`}
                            className="rounded border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-medium text-slate-600 disabled:opacity-50"
                          >
                            {TASK_PRIORITY_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => removeCustomTask(item.uid)}
                            title="Remove task"
                            className="rounded p-0.5 text-slate-300 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>

            {/* Add custom task to any stage */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomStageTask();
                  }
                }}
                placeholder="Add another stage task..."
                className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <select
                value={newTaskStage}
                onChange={(e) => setNewTaskStage(e.target.value)}
                aria-label="New task stage"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                {PRODUCTION_STAGE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {PRODUCTION_STAGE_LABELS[o.value]}
                  </option>
                ))}
              </select>
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value)}
                aria-label="New task priority"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                {TASK_PRIORITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddCustomStageTask}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Project Details</h1>
        <p className="mt-1 text-sm text-slate-600">
          {selectedTemplate
            ? `Creating from "${selectedTemplate.name}" — deadlines will be distributed proportionally across stages when a project deadline is set.`
            : 'Set up a new project workspace. You will be assigned as the project owner.'}
        </p>

        <div className="mt-6">
          <ProjectForm
            key={selectedTemplateKey || 'blank'}
            initialValues={
              selectedTemplate
                ? {
                    category: selectedTemplate.category,
                    description: selectedTemplate.description,
                  }
                : null
            }
            submitLabel={
              enabledTasks.length > 0
                ? `Create Project & ${enabledTasks.length} Tasks`
                : 'Create Project'
            }
            submitting={submitting}
            serverError={serverError}
            onSubmit={handleSubmit}
            onCancel={() => navigate('/projects')}
          />
        </div>
      </section>
    </main>
  );
}

export default CreateProjectPage;
