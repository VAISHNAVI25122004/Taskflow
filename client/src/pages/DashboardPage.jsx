import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity as ActivityIcon,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  KanbanSquare,
  ListTodo,
  Plus,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
  fetchDashboardActivities,
  fetchDashboardDeadlines,
  fetchDashboardStats,
} from '../api/dashboard.js';
import { fetchProjects } from '../api/projects.js';
import { getApiErrorMessage } from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_BADGE_CLASSES, ROLE_LABELS, ROLES } from '../constants/roles.js';
import {
  PROJECT_CATEGORY_LABELS,
  PROJECT_STATUS_BADGE_CLASSES,
  PROJECT_STATUS_LABELS,
  formatShortDate,
} from '../constants/projects.js';
import { formatExactTimestamp, formatRelativeTime } from '../utils/relativeTime.js';
import { PriorityBadge } from '../components/TaskBadges.jsx';
import { DashboardTaskExplorer } from '../components/dashboard/DashboardTaskExplorer.jsx';
import { DashboardSkeleton } from '../components/dashboard/DashboardSkeleton.jsx';
import { Spinner } from '../components/Spinner.jsx';

// Code-split Recharts into its own async chunk to keep initial bundle lean.
const TaskDistributionChart = lazy(() =>
  import('../components/dashboard/DashboardCharts.jsx').then((m) => ({
    default: m.TaskDistributionChart,
  }))
);
const PriorityDistributionChart = lazy(() =>
  import('../components/dashboard/DashboardCharts.jsx').then((m) => ({
    default: m.PriorityDistributionChart,
  }))
);
const TeamProductivityChart = lazy(() =>
  import('../components/dashboard/DashboardCharts.jsx').then((m) => ({
    default: m.TeamProductivityChart,
  }))
);

function ChartFallback({ title }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
      <div className="mt-2 h-3 w-52 animate-pulse rounded bg-slate-100" />
      <div className="mt-5 flex h-64 items-center justify-center rounded-xl bg-slate-50">
        <Spinner label={`Loading ${title}...`} />
      </div>
    </section>
  );
}

function StatCard({ label, value, subtext, icon: Icon, tone = 'slate', to }) {
  const toneClasses = {
    slate: 'bg-slate-100 text-slate-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    blue: 'bg-blue-50 text-blue-600',
    violet: 'bg-violet-50 text-violet-600',
  };

  return (
    <Link
      to={to}
      className="group block rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500 group-hover:text-indigo-700">{label}</p>
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            toneClasses[tone] || toneClasses.slate
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
        <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition-colors group-hover:text-indigo-500" />
      </div>
      {subtext && <p className="mt-1 text-[11px] text-slate-500">{subtext}</p>}
    </Link>
  );
}

function getDeadlineUrgency(item) {
  if (item.isOverdue) {
    const overdueDays = Math.abs(item.daysRemaining);
    return {
      text: overdueDays === 0 ? 'Overdue' : `${overdueDays}d overdue`,
      badgeClass: 'bg-rose-600 text-white',
      rowClass: 'border-l-2 border-l-rose-500 pl-3',
    };
  }
  if (item.daysRemaining <= 0) {
    return {
      text: 'Due today',
      badgeClass: 'bg-rose-100 text-rose-800 ring-1 ring-inset ring-rose-200',
      rowClass: 'border-l-2 border-l-rose-400 pl-3',
    };
  }
  if (item.daysRemaining === 1) {
    return {
      text: 'Due tomorrow',
      badgeClass: 'bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-200',
      rowClass: 'border-l-2 border-l-amber-400 pl-3',
    };
  }
  if (item.daysRemaining <= 3) {
    return {
      text: `In ${item.daysRemaining}d`,
      badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
      rowClass: 'border-l-2 border-l-amber-300 pl-3',
    };
  }
  return {
    text: `In ${item.daysRemaining}d`,
    badgeClass: 'bg-slate-100 text-slate-700',
    rowClass: 'pl-3 border-l-2 border-l-transparent',
  };
}

function getActivityTarget(item) {
  if (item.action === 'TASK_DELETED') {
    return item.project ? `/projects/${item.project}` : null;
  }
  if (item.entityType === 'TASK' && item.entityId) {
    return `/tasks/${item.entityId}`;
  }
  if (item.entityType === 'COMMENT' && item.details?.taskId) {
    return `/tasks/${item.details.taskId}`;
  }
  if (item.project) {
    return `/projects/${item.project}`;
  }
  return null;
}

export function DashboardPage() {
  const { user } = useAuth();
  const canCreateProject = [ROLES.ADMIN, ROLES.PROJECT_MANAGER].includes(user?.globalRole);

  const [statsData, setStatsData] = useState(null);
  const [deadlines, setDeadlines] = useState([]);
  const [projects, setProjects] = useState([]);

  const [activities, setActivities] = useState([]);
  const [activityFilter, setActivityFilter] = useState('');
  const activityFilterRef = useRef('');
  const [loadingActivities, setLoadingActivities] = useState(true);
  const [activityError, setActivityError] = useState('');

  useEffect(() => {
    activityFilterRef.current = activityFilter;
  }, [activityFilter]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [refreshSignal, setRefreshSignal] = useState(0);

  const loadActivities = useCallback(async (filterValue) => {
    setLoadingActivities(true);
    setActivityError('');
    try {
      const actRes = await fetchDashboardActivities({
        limit: 10,
        ...(filterValue ? { entityType: filterValue } : {}),
      });
      setActivities(actRes.activities || []);
    } catch (err) {
      setActivityError(getApiErrorMessage(err, 'Unable to load recent activities.'));
    } finally {
      setLoadingActivities(false);
    }
  }, []);

  const loadDashboard = useCallback(async ({ isManualRefresh = false } = {}) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const [statsRes, deadlineRes, projectsRes] = await Promise.all([
        fetchDashboardStats(),
        fetchDashboardDeadlines({ days: 14, limit: 8 }),
        fetchProjects({ sort: 'title' }),
      ]);

      setStatsData(statsRes);
      setDeadlines(deadlineRes.deadlines || []);
      setProjects(projectsRes.projects || []);
      if (isManualRefresh) {
        await loadActivities(activityFilterRef.current);
        setRefreshSignal((s) => s + 1);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load dashboard analytics.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadActivities]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Refetch ONLY recent activities when the activity type filter changes (no full-page skeleton flash).
  useEffect(() => {
    loadActivities(activityFilter);
  }, [activityFilter, loadActivities]);

  const summary = statsData?.summary || {
    totalProjects: 0,
    activeProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    completionPercentage: 0,
  };

  const firstName = (user?.name || '').trim().split(/\s+/)[0] || 'there';

  return (
    <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">
      {/* Welcome header */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-5 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
                Analytics Dashboard
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                  ROLE_BADGE_CLASSES[user?.globalRole] || ROLE_BADGE_CLASSES[ROLES.TEAM_MEMBER]
                }`}
              >
                {ROLE_LABELS[user?.globalRole] || user?.globalRole}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              Welcome back, {firstName}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-indigo-100">
              Live overview of your authorized projects, task completion trends, deadlines, and
              team productivity powered by MongoDB.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadDashboard({ isManualRefresh: true })}
              disabled={loading || refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <Link
              to="/board"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
            >
              <KanbanSquare className="h-3.5 w-3.5" />
              Kanban Board
            </Link>

            {canCreateProject && (
              <Link
                to="/projects/new"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-xs transition-colors hover:bg-indigo-50"
              >
                <Plus className="h-3.5 w-3.5" />
                New Project
              </Link>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => loadDashboard({ isManualRefresh: true })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      <div className="mt-6">
        {loading ? (
          <DashboardSkeleton />
        ) : (
          <div className="space-y-6">
            {/* 7 clickable KPI cards */}
            <section
              aria-label="Key metrics"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-7"
            >
              <StatCard
                label="Total Projects"
                value={summary.totalProjects}
                subtext="View all projects"
                icon={FolderKanban}
                tone="indigo"
                to="/projects"
              />
              <StatCard
                label="Active Projects"
                value={summary.activeProjects}
                subtext="Filter: Active"
                icon={TrendingUp}
                tone="blue"
                to="/projects?status=ACTIVE"
              />
              <StatCard
                label="Total Tasks"
                value={summary.totalTasks}
                subtext="Browse all tasks"
                icon={ListTodo}
                tone="slate"
                to="/tasks"
              />
              <StatCard
                label="Completed"
                value={summary.completedTasks}
                subtext="Filter: Done"
                icon={CheckCircle2}
                tone="emerald"
                to="/tasks?status=DONE"
              />
              <StatCard
                label="Pending"
                value={summary.pendingTasks}
                subtext="Filter: Not Done"
                icon={Clock}
                tone="amber"
                to="/tasks?pending=true"
              />
              <StatCard
                label="Overdue"
                value={summary.overdueTasks}
                subtext="Filter: Overdue"
                icon={AlertTriangle}
                tone="rose"
                to="/tasks?overdue=true"
              />
              <StatCard
                label="Completion Rate"
                value={`${summary.completionPercentage}%`}
                subtext={`${summary.completedTasks}/${summary.totalTasks} · Board`}
                icon={CheckCircle2}
                tone="violet"
                to="/board"
              />
            </section>

            {/* Primary Recharts row (code-split) */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Suspense fallback={<ChartFallback title="task chart" />}>
                <TaskDistributionChart data={statsData?.taskDistribution || []} />
              </Suspense>
              <Suspense fallback={<ChartFallback title="priority chart" />}>
                <PriorityDistributionChart data={statsData?.priorityDistribution || []} />
              </Suspense>
            </div>

            {/* Project progress + Team productivity */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Project Progress</h2>
                    <p className="text-xs text-slate-500">
                      Calculated from actual completed tasks per project
                    </p>
                  </div>
                  <Link
                    to="/projects"
                    className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    View all →
                  </Link>
                </div>

                {!statsData?.projectProgress?.length ? (
                  <div className="mt-5 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
                    <FolderKanban className="h-7 w-7 text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-700">No projects yet</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {canCreateProject
                        ? 'Create a project to monitor completion progress here.'
                        : 'You will see progress once added to a project.'}
                    </p>
                  </div>
                ) : (
                  <ul className="mt-4 space-y-4">
                    {statsData.projectProgress.map((project) => (
                      <li key={project.id} className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              to={`/projects/${project.id}`}
                              className="truncate text-sm font-semibold text-slate-900 hover:text-indigo-700"
                            >
                              {project.title}
                            </Link>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              <span>
                                {PROJECT_CATEGORY_LABELS[project.category] || project.category}
                              </span>
                              <span
                                className={`rounded-full px-1.5 py-0.5 font-medium ring-1 ring-inset ${
                                  PROJECT_STATUS_BADGE_CLASSES[project.status] ||
                                  'bg-slate-100 text-slate-700 ring-slate-200'
                                }`}
                              >
                                {PROJECT_STATUS_LABELS[project.status] || project.status}
                              </span>
                              {project.overdueTasks > 0 && (
                                <span className="font-medium text-rose-600">
                                  · {project.overdueTasks} overdue
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-indigo-700">
                            {project.completedTasks}/{project.totalTasks} ({project.progress}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-600 transition-all"
                            style={{ width: `${project.progress}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <Suspense fallback={<ChartFallback title="productivity chart" />}>
                <TeamProductivityChart data={statsData?.teamProductivity || []} />
              </Suspense>
            </div>

            {/* Deadlines + Recent Activity */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 shrink-0 text-rose-500" />
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Upcoming Deadlines
                      </h2>
                      <p className="text-xs text-slate-500">
                        Overdue tasks and deadlines due within 14 days
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/tasks?sort=deadline"
                    className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    All tasks →
                  </Link>
                </div>

                {deadlines.length === 0 ? (
                  <div className="mt-5 flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
                    <CheckCircle2 className="h-7 w-7 text-emerald-300" />
                    <p className="mt-2 text-sm font-medium text-slate-700">All clear!</p>
                    <p className="mt-1 text-xs text-slate-500">
                      No overdue or upcoming deadlines in the next 14 days.
                    </p>
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100">
                    {deadlines.map((item) => {
                      const urgency = getDeadlineUrgency(item);
                      return (
                        <li
                          key={item.id}
                          className={`flex flex-wrap items-center justify-between gap-3 py-3 ${urgency.rowClass}`}
                        >
                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/tasks/${item.id}`}
                              className="truncate text-sm font-semibold text-slate-900 hover:text-indigo-700"
                            >
                              {item.title}
                            </Link>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {item.project && (
                                <>
                                  <Link
                                    to={`/projects/${item.project.id}`}
                                    className="font-medium text-indigo-600 hover:underline"
                                  >
                                    {item.project.title}
                                  </Link>
                                  {' · '}
                                </>
                              )}
                              Due {formatShortDate(item.dueDate)}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <PriorityBadge priority={item.priority} />
                            <span
                              className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${urgency.badgeClass}`}
                            >
                              {urgency.text}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ActivityIcon className="h-4 w-4 shrink-0 text-indigo-600" />
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">Recent Activities</h2>
                      <p className="text-xs text-slate-500">
                        Latest events across your authorized projects
                      </p>
                    </div>
                  </div>

                  <select
                    value={activityFilter}
                    onChange={(e) => setActivityFilter(e.target.value)}
                    aria-label="Filter recent activities"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">All types</option>
                    <option value="PROJECT">Projects</option>
                    <option value="MEMBER">Members</option>
                    <option value="TASK">Tasks</option>
                    <option value="COMMENT">Comments</option>
                  </select>
                </div>

                {activityError ? (
                  <div
                    role="alert"
                    className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
                  >
                    <span>{activityError}</span>
                    <button
                      type="button"
                      onClick={() => loadActivities(activityFilter)}
                      className="rounded bg-white px-2 py-1 font-semibold text-rose-700 ring-1 ring-inset ring-rose-200"
                    >
                      Retry
                    </button>
                  </div>
                ) : loadingActivities ? (
                  <div className="flex h-48 items-center justify-center">
                    <Spinner label="Loading activities..." />
                  </div>
                ) : activities.length === 0 ? (
                  <div className="mt-5 flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
                    <ActivityIcon className="h-7 w-7 text-slate-300" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      {activityFilter ? 'No matching activities' : 'No recent activity'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {activityFilter
                        ? 'Try choosing another activity type or view all types.'
                        : 'Updates to projects, tasks, and comments will appear here.'}
                    </p>
                    {activityFilter && (
                      <button
                        type="button"
                        onClick={() => setActivityFilter('')}
                        className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Show all types
                      </button>
                    )}
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100">
                    {activities.map((item) => {
                      const targetHref = getActivityTarget(item);
                      return (
                        <li key={item.id} className="py-2.5">
                          {targetHref ? (
                            <Link
                              to={targetHref}
                              className="group inline-flex items-start gap-1 text-xs leading-relaxed text-slate-700 hover:text-indigo-700"
                            >
                              <span>{item.summary}</span>
                              <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 text-slate-300 transition-colors group-hover:text-indigo-500" />
                            </Link>
                          ) : (
                            <p className="text-xs leading-relaxed text-slate-700">{item.summary}</p>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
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
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>

            {/* My Assigned Tasks & Global Search/Filter Explorer */}
            <DashboardTaskExplorer projects={projects} refreshSignal={refreshSignal} />
          </div>
        )}
      </div>
    </main>
  );
}

export default DashboardPage;
