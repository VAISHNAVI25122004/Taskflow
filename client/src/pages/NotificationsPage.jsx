import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  FolderPlus,
  ListTodo,
  MessageSquare,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications.js';
import { getApiErrorMessage } from '../api/axios.js';
import { formatExactTimestamp, formatRelativeTime } from '../utils/relativeTime.js';
import { useToast } from '../components/ui/ToastProvider.jsx';
import { Spinner } from '../components/Spinner.jsx';

function getNotificationMeta(type) {
  switch (type) {
    case 'TASK_ASSIGNED':
      return { icon: ListTodo, cls: 'bg-indigo-50 text-indigo-600 ring-indigo-200', label: 'Assignment' };
    case 'COMMENT_ADDED':
      return { icon: MessageSquare, cls: 'bg-violet-50 text-violet-600 ring-violet-200', label: 'Comment' };
    case 'DEADLINE_APPROACHING':
      return { icon: CalendarClock, cls: 'bg-rose-50 text-rose-600 ring-rose-200', label: 'Deadline' };
    case 'PROJECT_INVITE':
      return { icon: FolderPlus, cls: 'bg-emerald-50 text-emerald-600 ring-emerald-200', label: 'Project Invite' };
    default:
      return { icon: Bell, cls: 'bg-slate-100 text-slate-600 ring-slate-200', label: 'Update' };
  }
}

export function NotificationsPage() {
  const toast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const notifyShell = () => window.dispatchEvent(new Event('taskflow:notifications-updated'));

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchNotifications({ unreadOnly, limit: 50 });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount ?? 0);
      notifyShell();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    setBusyId(id);
    try {
      const data = await markNotificationRead(id);
      setUnreadCount(data.unreadCount ?? 0);
      setNotifications((prev) =>
        unreadOnly
          ? prev.filter((item) => item.id !== id)
          : prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
      );
      notifyShell();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to mark notification as read.'));
    } finally {
      setBusyId('');
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setUnreadCount(0);
      setNotifications((prev) => (unreadOnly ? [] : prev.map((item) => ({ ...item, isRead: true }))));
      toast.success('All notifications marked as read.');
      notifyShell();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to mark all as read.'));
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDelete = async (id) => {
    setBusyId(id);
    try {
      const data = await deleteNotification(id);
      setUnreadCount(data.unreadCount ?? 0);
      setNotifications((prev) => prev.filter((item) => item.id !== id));
      notifyShell();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete notification.'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-600">
            Stay updated on task assignments, comments, project invitations, and deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadNotifications}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={markingAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setUnreadOnly(false)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
            !unreadOnly
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setUnreadOnly(true)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
            unreadOnly
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          Unread ({unreadCount})
        </button>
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
            onClick={loadNotifications}
            className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200"
          >
            Retry
          </button>
        </div>
      )}

      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner label="Loading notifications..." />
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Bell className="h-9 w-9 text-slate-300" />
            <h2 className="mt-3 text-base font-semibold text-slate-800">
              {unreadOnly ? 'All caught up!' : 'No notifications yet'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {unreadOnly
                ? 'You have no unread notifications.'
                : 'Assignments, comments, invitations, and deadline alerts will appear here.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {notifications.map((item) => {
              const meta = getNotificationMeta(item.type);
              const Icon = meta.icon;
              const targetHref = item.relatedTask?.id
                ? `/tasks/${item.relatedTask.id}`
                : item.relatedProject?.id
                ? `/projects/${item.relatedProject.id}`
                : null;
              const isBusy = busyId === item.id;

              return (
                <li
                  key={item.id}
                  className={`flex items-start gap-3.5 px-5 py-4 transition-colors ${
                    item.isRead ? 'bg-white' : 'bg-indigo-50/40'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ${meta.cls}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {meta.label}
                      </span>
                      {!item.isRead && (
                        <span className="h-2 w-2 rounded-full bg-indigo-600" aria-label="Unread" />
                      )}
                      <span
                        title={formatExactTimestamp(item.createdAt)}
                        className="text-[11px] text-slate-400"
                      >
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>

                    {targetHref ? (
                      <Link
                        to={targetHref}
                        onClick={() => !item.isRead && handleMarkRead(item.id)}
                        className="mt-1 block text-sm font-medium text-slate-900 hover:text-indigo-700"
                      >
                        {item.message}
                      </Link>
                    ) : (
                      <p className="mt-1 text-sm text-slate-800">{item.message}</p>
                    )}

                    {item.relatedProject?.title && (
                      <Link
                        to={`/projects/${item.relatedProject.id}`}
                        className="mt-1 inline-block text-xs font-medium text-indigo-600 hover:underline"
                      >
                        {item.relatedProject.title}
                      </Link>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {!item.isRead && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleMarkRead(item.id)}
                        title="Mark as read"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item.id)}
                      title="Delete notification"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

export default NotificationsPage;
