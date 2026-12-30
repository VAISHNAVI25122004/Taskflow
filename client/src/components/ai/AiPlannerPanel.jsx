import { useMemo, useState } from 'react';
import { AlertCircle, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { requestPlan } from '../../api/aiPlanner.js';
import { createTask } from '../../api/tasks.js';
import { getApiErrorMessage } from '../../api/axios.js';
import {
  PRODUCTION_STAGE_LABELS,
  PRODUCTION_STAGE_OPTIONS,
  TASK_PRIORITY_OPTIONS,
  TASK_STATUSES,
} from '../../constants/tasks.js';

function makeLocalTasks(tasks = []) {
  return tasks.map((task, index) => ({
    uid: `${index}-${task.stage}-${task.title}`,
    title: task.title || '',
    description: task.description || '',
    stage: task.stage,
    priority: task.priority || 'MEDIUM',
    dueDate: task.dueDate || '',
    assigneeIds: Array.isArray(task.assigneeIds) ? task.assigneeIds : [],
  }));
}

function getPlannerErrorMessage(error) {
  const status = error.response?.status;
  if (status === 429) {
    const retryAfter = error.response?.headers?.['retry-after']
      ?? error.response?.headers?.['Retry-After']
      ?? error.response?.headers?.get?.('Retry-After');
    const retryAfterSeconds = Number(retryAfter);
    const message = getApiErrorMessage(error, 'Too many AI planner requests.');
    return Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
      ? `${message} Retry in ${retryAfterSeconds} seconds.`
      : message;
  }
  if (status === 502) return 'The AI planner is temporarily unavailable. Please try again later.';
  if (status === 401) return 'Your session has expired. Sign in again to continue.';
  if (status === 403) return 'You do not have permission to generate a plan for this project.';
  return getApiErrorMessage(error, 'Unable to generate a project plan.');
}

export function AiPlannerPanel({ projectId }) {
  const [goal, setGoal] = useState('');
  const [plan, setPlan] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [source, setSource] = useState('mock');
  const [tasks, setTasks] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [creating, setCreating] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState('');
  const [creationFailures, setCreationFailures] = useState([]);

  const groupedTasks = useMemo(() => {
    const grouped = {};
    for (const option of PRODUCTION_STAGE_OPTIONS) grouped[option.value] = [];
    for (const task of tasks) {
      if (!grouped[task.stage]) grouped[task.stage] = [];
      grouped[task.stage].push(task);
    }
    return grouped;
  }, [tasks]);

  const handleGenerate = async (event) => {
    event.preventDefault();
    const trimmedGoal = goal.trim();
    if (trimmedGoal.length < 3) {
      setError('Goal must be at least 3 characters long.');
      return;
    }
    if (trimmedGoal.length > 300) {
      setError('Goal cannot exceed 300 characters.');
      return;
    }

    setGenerating(true);
    setError('');
    setCreationFailures([]);
    try {
      const generated = await requestPlan(projectId, trimmedGoal);
      setPlan(generated.plan);
      setWarnings(Array.isArray(generated.warnings) ? generated.warnings : []);
      setSource(generated.source === 'live' ? 'live' : 'mock');
      setTasks(makeLocalTasks(generated.plan?.tasks || []));
    } catch (err) {
      setPlan(null);
      setWarnings([]);
      setTasks([]);
      setError(getPlannerErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const updateTask = (uid, field, value) => {
    setTasks((current) => current.map((task) => (
      task.uid === uid ? { ...task, [field]: value } : task
    )));
  };

  const removeTask = (uid) => {
    setTasks((current) => current.filter((task) => task.uid !== uid));
  };

  const handleCreateTasks = async () => {
    if (!tasks.length || creating) return;
    setCreating(true);
    setError('');
    setCreationFailures([]);
    const remaining = [];
    const failures = [];
    const snapshot = [...tasks];

    setProgress({ current: 0, total: snapshot.length });

    for (let index = 0; index < snapshot.length; index += 1) {
      const task = snapshot[index];
      if (!task.title.trim()) {
        failures.push({ title: task.title || 'Untitled task', message: 'Task title is required.' });
        remaining.push(task);
      } else {
        try {
          await createTask({
            project: projectId,
            title: task.title.trim(),
            description: task.description.trim(),
            stage: task.stage,
            priority: task.priority,
            status: TASK_STATUSES.TODO,
            dueDate: task.dueDate || null,
            assignedUsers: task.assigneeIds,
            tags: [],
          });
        } catch (err) {
          failures.push({
            title: task.title.trim() || 'Untitled task',
            message: getApiErrorMessage(err, 'Task creation failed.'),
          });
          remaining.push(task);
        }
      }
      setProgress({ current: index + 1, total: snapshot.length });
    }

    setTasks(remaining);
    setCreationFailures(failures);
    setCreating(false);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="ai-plan-title">
      <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <h2 id="ai-plan-title" className="text-base font-semibold text-slate-900">AI-generated plan (draft)</h2>
          <p className="mt-1 text-sm text-slate-600">Describe the project goal to generate an editable draft. No tasks are created until you confirm.</p>
        </div>
      </div>

      <form onSubmit={handleGenerate} className="mt-5">
        <label htmlFor="ai-plan-goal" className="mb-1.5 block text-sm font-medium text-slate-700">Project goal</label>
        <textarea
          id="ai-plan-goal"
          rows={4}
          value={goal}
          onChange={(event) => {
            setGoal(event.target.value);
            if (error) setError('');
          }}
          disabled={generating || creating}
          maxLength={300}
          placeholder="Plan a launch for a documentary campaign..."
          className="block w-full resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100"
        />
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">3–300 characters</p>
          <p className="text-xs tabular-nums text-slate-500" aria-live="polite">{goal.length}/300</p>
        </div>

        {error && !generating && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={generating || creating || goal.trim().length < 3}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {generating ? 'Generating plan...' : 'Generate plan'}
        </button>
      </form>

      {generating ? (
        <div className="mt-6 space-y-3" aria-label="Loading plan" role="status">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="animate-pulse rounded-lg border border-slate-200 p-4">
              <div className="h-4 w-36 rounded bg-slate-100" />
              <div className="mt-3 h-12 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : plan ? (
        <div className="mt-6">
          <div className="mb-4 flex">
            <span className={source === 'live'
              ? 'inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800'
              : 'inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700'}
            >
              {source === 'live' ? 'AI-generated' : 'Sample plan (mock)'}
            </span>
          </div>
          {warnings.length > 0 && (
            <div role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">Plan warnings</p>
              <ul className="mt-1 list-disc pl-5">
                {warnings.map((warning, index) => <li key={`${warning}-${index}`}>{warning}</li>)}
              </ul>
            </div>
          )}
          {tasks.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500">No draft tasks remain.</p>
          ) : (
            PRODUCTION_STAGE_OPTIONS.map((stageOption) => {
              const stageTasks = groupedTasks[stageOption.value] || [];
              if (!stageTasks.length) return null;
              return (
                <section key={stageOption.value} className="mb-5" aria-labelledby={`plan-${stageOption.value}`}>
                  <h3 id={`plan-${stageOption.value}`} className="text-xs font-semibold uppercase tracking-wide text-slate-500">{stageOption.label}</h3>
                  <div className="mt-2 space-y-2">
                    {stageTasks.map((task) => (
                      <div key={task.uid} className="rounded-lg border border-slate-200 p-3">
                        <div className="grid gap-3 sm:grid-cols-[minmax(12rem,1fr)_10rem_9rem_auto] sm:items-center">
                          <label className="block text-xs font-medium text-slate-600">
                            Title
                            <input
                              type="text"
                              value={task.title}
                              onChange={(event) => updateTask(task.uid, 'title', event.target.value)}
                              disabled={creating}
                              maxLength={200}
                              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                            />
                          </label>
                          <label className="block text-xs font-medium text-slate-600">
                            Priority
                            <select
                              value={task.priority}
                              onChange={(event) => updateTask(task.uid, 'priority', event.target.value)}
                              disabled={creating}
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                            >
                              {TASK_PRIORITY_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                              ))}
                            </select>
                          </label>
                          <label className="block text-xs font-medium text-slate-600">
                            Due date
                            <input
                              type="date"
                              value={task.dueDate ? task.dueDate.slice(0, 10) : ''}
                              onChange={(event) => updateTask(task.uid, 'dueDate', event.target.value || null)}
                              disabled={creating}
                              className="mt-1 block w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => removeTask(task.uid)}
                            disabled={creating}
                            aria-label={`Remove ${task.title}`}
                            title="Remove draft task"
                            className="mt-5 inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 sm:mt-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })
          )}

          {tasks.length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              {creating && (
                <p className="mb-3 text-sm text-slate-600" aria-live="polite">
                  Creating task {progress.current} of {progress.total}
                </p>
              )}
              {creationFailures.length > 0 && (
                <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  <p className="font-medium">Some tasks failed to create:</p>
                  <ul className="mt-1 list-disc pl-5">
                    {creationFailures.map((failure, index) => (
                      <li key={`${failure.title}-${index}`}><span className="font-medium">{failure.title}</span>: {failure.message}</li>
                    ))}
                  </ul>
                </div>
              )}
              <button
                type="button"
                onClick={handleCreateTasks}
                disabled={creating || generating}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {creating ? 'Creating tasks...' : `Create ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`}
              </button>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

export default AiPlannerPanel;
