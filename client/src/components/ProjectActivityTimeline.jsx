import { useCallback, useEffect, useState } from 'react';
import {
  Activity as ActivityIcon,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Flag,
  FolderKanban,
  ListTodo,
  Loader2,
  MessageSquare,
  RefreshCw,
  UserPlus,
  Users,
} from 'lucide-react';
import { fetchProjectActivity } from '../api/projects.js';
import { getApiErrorMessage } from '../api/axios.js';
import { formatExactTimestamp, formatRelativeTime } from '../utils/relativeTime.js';
import { Spinner } from './Spinner.jsx';

const FILTER_OPTIONS = Object.freeze([
  { value: '', label: 'All' },
  { value: 'PROJECT', label: 'Project' },
  { value: 'MEMBER', label: 'Members' },
  { value: 'TASK', label: 'Tasks' },
  { value: 'COMMENT', label: 'Comments' },
]);

function getActionMeta(action) {
  switch (action) {
    case 'TASK_COMPLETED':
      return { icon: CheckCircle2, bg: 'bg-emerald-50 text-emerald-600 ring-emerald-200', label: 'Completed' };
    case 'TASK_STATUS_CHANGED':
      return { icon: ArrowRight, bg: 'bg-indigo-50 text-indigo-600 ring-indigo-200', label: 'Status' };
    case 'TASK_PRIORITY_CHANGED':
      return { icon: Flag, bg: 'bg-amber-50 text-amber-600 ring-amber-200', label: 'Priority' };
    case 'TASK_ASSIGNED':
      return { icon: UserPlus, bg: 'bg-sky-50 text-sky-600 ring-sky-200', label: 'Assignment' };
    case 'TASK_CREATED':
    case 'TASK_UPDATED':
    case 'TASK_DELETED':
      return { icon: ListTodo, bg: 'bg-blue-50 text-blue-600 ring-blue-200', label: 'Task' };
    case 'COMMENT_ADDED':
    case 'COMMENT_UPDATED':
    case 'COMMENT_DELETED':
      return { icon: MessageSquare, bg: 'bg-violet-50 text-violet-600 ring-violet-200', label: 'Comment' };
    case 'MEMBER_ADDED':
    case 'MEMBER_ROLE_UPDATED':
    case 'MEMBER_REMOVED':
      return { icon: Users, bg: 'bg-cyan-50 text-cyan-600 ring-cyan-200', label: 'Member' };
    case 'PROJECT_CREATED':
    case 'PROJECT_UPDATED':
    case 'PROJECT_STATUS_CHANGED':
    default:
      return { icon: FolderKanban, bg: 'bg-slate-100 text-slate-600 ring-slate-200', label: 'Project' };
  }
}

function formatValueChip(val) {
  if (val === null || val === undefined) return '';
  if (Array.isArray(val)) return val.length ? val.join(', ') : 'Unassigned';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function ProjectActivityTimeline({ projectId, refreshKey = 0 }) {
  const [activities, setActivities] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [entityType, setEntityType] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const loadActivities = useCallback(
    async ({ page = 1, append = false } = {}) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError('');

      try {
        const params = { page, limit: 15 };
        if (entityType) params.entityType = entityType;

        const data = await fetchProjectActivity(projectId, params);
        setActivities((prev) => (append ? [...prev, ...(data.activities || [])] : data.activities || []));
        setPagination(data.pagination || { page: 1, total: 0, totalPages: 0 });
      } catch (err) {
        setError(getApiErrorMessage(err, 'Unable to load activity history.'));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [projectId, entityType]
  );

  useEffect(() => {
    loadActivities({ page: 1, append: false });
  }, [loadActivities, refreshKey]);

  const hasMore = pagination.page < pagination.totalPages;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ActivityIcon className="h-4 w-4 text-indigo-600" />
          <h2 className="text-lg font-semibold text-slate-900">Activity Timeline</h2>
        </div>

        <button
          type="button"
          onClick={() => loadActivities({ page: 1, append: false })}
          disabled={loading}
          title="Refresh activity"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter activity by type">
        {FILTER_OPTIONS.map((option) => {
          const active = entityType === option.value;
          return (
            <button
              key={option.label}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setEntityType(option.value)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <Spinner label="Loading activity..." />
        </div>
      ) : activities.length === 0 ? (
        <p className="mt-6 text-center text-sm text-slate-500">
          {entityType ? 'No activity found for this filter.' : 'No activity recorded yet.'}
        </p>
      ) : (
        <>
          <ol className="mt-5 space-y-4">
            {activities.map((item) => {
              const meta = getActionMeta(item.action);
              const Icon = meta.icon;
              const showDiff =
                (item.previousValue !== null &&
                  item.previousValue !== undefined &&
                  typeof item.previousValue !== 'object') ||
                (item.newValue !== null &&
                  item.newValue !== undefined &&
                  typeof item.newValue !== 'object') ||
                Array.isArray(item.previousValue) ||
                Array.isArray(item.newValue);

              return (
                <li key={item.id} className="relative flex gap-3">
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ${meta.bg}`}
                    title={meta.label}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed text-slate-700">
                      {item.summary}
                    </p>

                    {showDiff &&
                      (item.previousValue !== null || item.newValue !== null) &&
                      item.action !== 'COMMENT_ADDED' &&
                      item.action !== 'COMMENT_UPDATED' &&
                      item.action !== 'COMMENT_DELETED' && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {item.previousValue !== null && item.previousValue !== undefined && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 line-through">
                              {formatValueChip(item.previousValue)}
                            </span>
                          )}
                          {item.previousValue !== null && item.newValue !== null && (
                            <ArrowRight className="h-3 w-3 text-slate-400" />
                          )}
                          {item.newValue !== null && item.newValue !== undefined && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700">
                              {formatValueChip(item.newValue)}
                            </span>
                          )}
                        </div>
                      )}

                    <p
                      title={formatExactTimestamp(item.timestamp || item.createdAt)}
                      className="mt-1 text-[11px] text-slate-400"
                    >
                      {formatRelativeTime(item.timestamp || item.createdAt)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          {hasMore && (
            <button
              type="button"
              onClick={() => loadActivities({ page: pagination.page + 1, append: true })}
              disabled={loadingMore}
              className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Load more ({pagination.total - activities.length} remaining)
            </button>
          )}
        </>
      )}
    </section>
  );
}

export default ProjectActivityTimeline;
