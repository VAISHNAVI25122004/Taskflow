import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  FolderKanban,
} from 'lucide-react';
import { fetchTeamMemberProfile } from '../api/team.js';
import { getApiErrorMessage } from '../api/axios.js';
import {
  PROJECT_CATEGORY_LABELS,
  PROJECT_STATUS_BADGE_CLASSES,
  PROJECT_STATUS_LABELS,
  formatShortDate,
} from '../constants/projects.js';
import { ROLE_BADGE_CLASSES, ROLE_LABELS, ROLES } from '../constants/roles.js';
import { Spinner } from '../components/Spinner.jsx';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function MemberProfilePage() {
  const { userId } = useParams();
  const [member, setMember] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const data = await fetchTeamMemberProfile(userId);
        if (active) setMember(data);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Unable to load member profile.'));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner label="Loading member profile..." />
      </div>
    );
  }

  if (error || !member) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <section className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">Profile Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error || 'Member not found.'}</p>
          <Link
            to="/team"
            className="mt-5 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Back to Team
          </Link>
        </section>
      </main>
    );
  }

  const stats = member.stats || {};

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      <Link
        to="/team"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Team
      </Link>

      <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-center gap-4">
            {member.avatar ? (
              <img
                src={member.avatar}
                alt={member.name}
                className="h-16 w-16 rounded-full object-cover ring-2 ring-slate-100"
              />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100 text-xl font-semibold text-indigo-700">
                {getInitials(member.name)}
              </span>
            )}
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">{member.name}</h1>
              <p className="text-sm text-slate-600">{member.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
                ROLE_BADGE_CLASSES[member.globalRole] || ROLE_BADGE_CLASSES[ROLES.TEAM_MEMBER]
              }`}
            >
              {ROLE_LABELS[member.globalRole] || member.globalRole}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${
                member.isActive
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : 'bg-rose-50 text-rose-700 ring-rose-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {member.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Assigned Tasks
            </p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalTasks ?? 0}</p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">
              Completed Tasks
            </p>
            <p className="mt-1 text-2xl font-semibold text-emerald-800">
              {stats.completedTasks ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-indigo-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-indigo-700">
              Completion Rate
            </p>
            <p className="mt-1 text-2xl font-semibold text-indigo-800">
              {stats.completionRate ?? 0}%
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 p-4">
            <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              Overdue
            </p>
            <p className="mt-1 text-2xl font-semibold text-amber-800">{stats.overdueTasks ?? 0}</p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900">Workload Breakdown</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-lg font-semibold text-slate-900">{stats.todoTasks ?? 0}</p>
              <p className="text-xs text-slate-500">To Do</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-lg font-semibold text-blue-700">{stats.inProgressTasks ?? 0}</p>
              <p className="text-xs text-slate-500">In Progress</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-lg font-semibold text-amber-700">{stats.inReviewTasks ?? 0}</p>
              <p className="text-xs text-slate-500">In Review</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-lg font-semibold text-emerald-700">
                {stats.completedTasks ?? 0}
              </p>
              <p className="text-xs text-slate-500">Done</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <FolderKanban className="h-4 w-4 text-slate-500" />
          <h2 className="text-lg font-semibold text-slate-900">
            Projects ({member.projects?.length ?? 0})
          </h2>
        </div>

        {!member.projects || member.projects.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Not assigned to any visible projects yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {member.projects.map((project) => (
              <li key={project.id} className="py-4">
                <Link
                  to={`/projects/${project.id}`}
                  className="flex flex-wrap items-center justify-between gap-4 hover:opacity-85"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{project.title}</h3>
                      {project.isOwner && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                          <Crown className="h-2.5 w-2.5" />
                          Owner
                        </span>
                      )}
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                          PROJECT_STATUS_BADGE_CLASSES[project.status] ||
                          'bg-slate-100 text-slate-700 ring-slate-200'
                        }`}
                      >
                        {PROJECT_STATUS_LABELS[project.status] || project.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {PROJECT_CATEGORY_LABELS[project.category] || project.category} · Role:{' '}
                      {ROLE_LABELS[project.projectRole] || project.projectRole} · Deadline:{' '}
                      {formatShortDate(project.deadline)}
                    </p>
                  </div>

                  <div className="w-36">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Progress</span>
                      <span className="font-semibold text-slate-800">{project.progress}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default MemberProfilePage;
