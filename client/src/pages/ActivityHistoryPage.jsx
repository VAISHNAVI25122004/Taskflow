import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity as ActivityIcon,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Flag,
  FolderKanban,
  ListTodo,
  Loader2,
  MessageSquare,
  RefreshCw,
  Users,
} from 'lucide-react';
import { fetchDashboardActivities } from '../api/dashboard.js';
import { getApiErrorMessage } from '../api/axios.js';
import { formatExactTimestamp, formatRelativeTime } from '../utils/relativeTime.js';
import { Spinner } from '../components/Spinner.jsx';

const FILTER_OPTIONS = Object.freeze([
  { value: '', label: 'All Events' },
  { value: 'PROJECT', label: 'Projects' },
  { value: 'MEMBER', label: 'Members' },
  { value: 'TASK', label: 'Tasks' },
  { value: 'COMMENT', label: 'Comments' },
]);

function getActionIcon(action) {
  switch (action) {
    case 'TASK_COMPLETED':
      return { icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-600 ring-emerald-200' };
    case 'TASK_STATUS_CHANGED':
      return { icon: ArrowRight, cls: 'bg-indigo-50 text-indigo-600 ring-indigo-200' };
    case 'TASK_PRIORITY_CHANGED':
      return { icon: Flag, cls: 'bg-amber-50 text-amber-600 ring-amber-200' };
    case 'COMMENT_ADDED':
    case 'COMMENT_UPDATED':
    case 'COMMENT_DELETED':
      return { icon: MessageSquare, cls: 'bg-violet-50 text-violet-600 ring-violet-200' };
    case 'MEMBER_ADDED':
    case 'MEMBER_ROLE_UPDATED':
    case 'MEMBER_REMOVED':
      return { icon: Users, cls: 'bg-cyan-50 text-cyan-600 ring-cyan-200' };
    case 'TASK_CREATED':
    case 'TASK_UPDATED':
    case 'TASK_ASSIGNED':
    case 'TASK_DELETED':
      return { icon: ListTodo, cls: 'bg-blue-50 text-blue-600 ring-blue-200' };
    default:
      return { icon: FolderKanban, cls: 'bg-slate-100 text-slate-600 ring-slate-200' };
  }
}

function getActivityHref(item) {
  if (item.action === 'TASK_DELETED') return item.project ? `/projects/${item.project}` : null;
  if (item.entityType === 'TASK' && item.entityId) return `/tasks/${item.entityId}`;
  if (item.entityType === 'COMMENT' && item.details?.taskId) return `/tasks/${item.details.taskId}`;
  return item.project ? `/projects/${item.project}` : null;
}

export function ActivityHistoryPage() {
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
        const params = { page, limit: 20 };
        if (entityType) params.entityType = entityType;

        const data = await fetchDashboardActivities(params);
        setActivities((prev) =>
          append ? [...prev, ...(data.activities || [])] : data.activities || []
        );
        setPagination(data.pagination || { page: 1, total: 0, totalPages: 0 });
      } catch (err) {
        setError(getApiErrorMessage(err, 'Unable to load activity history.'));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [entityType]
  );

  useEffect(() => {
    loadActivities({ page: 1, append: false });
  }, [loadActivities]);

  const hasMore = pagination.page < pagination.totalPages;

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Activity History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete audit timeline across all of your authorized projects and tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadActivities({ page: 1, append: false })}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter activity history">
        {FILTER_OPTIONS.map((option) => {
          const active = entityType === option.value;
          return (
            <button
              key={option.label}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setEntityType(option.value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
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
          className="mt-5 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => loadActivities({ page: 1, append: false })}
            className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200"
          >
            Retry
          </button>
        </div>
      )}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner label="Loading activity timeline..." />
          </div>
        ) : activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <ActivityIcon className="h-9 w-9 text-slate-300" />
            <h2 className="mt-3 text-base font-semibold text-slate-800">
              {entityType ? 'No matching events' : 'No activity yet'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {entityType
                ? 'Try selecting a different event filter.'
                : 'Changes to projects, tasks, members, and comments will appear here.'}
            </p>
          </div>
        ) : (
          <>
            <ol className="divide-y divide-slate-100">
              {activities.map((item) => {
                const { icon: Icon, cls } = getActionIcon(item.action);
                const href = getActivityHref(item);
                return (
                  <li key={item.id} className="flex gap-3.5 py-4">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ${cls}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      {href ? (
                        <Link
                          to={href}
                          className="group inline-flex items-start gap-1 text-sm font-medium text-slate-800 hover:text-indigo-700"
                        >
                          <span>{item.summary}</span>
                          <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-indigo-500" />
                        </Link>
                      ) : (
                        <p className="text-sm font-medium text-slate-800">{item.summary}</p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <Link
                          to={`/projects/${item.project}`}
                          className="font-medium text-indigo-600 hover:underline"
                        >
                          {item.projectTitle}
                        </Link>
                        <span title={formatExactTimestamp(item.timestamp || item.createdAt)}>
                          {formatRelativeTime(item.timestamp || item.createdAt)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            {hasMore && (
              <div className="mt-4 border-t border-slate-100 pt-4 text-center">
                <button
                  type="button"
                  onClick={() => loadActivities({ page: pagination.page + 1, append: true })}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Load more ({pagination.total - activities.length} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}

export default ActivityHistoryPage;
